/**
 * Etapa 3 del generador (PST-123): extracción del rol (carril).
 * Prioridad: "Rol: acción" → catálogo ABM (acentos, alias, fuzzy) → sujeto antes del primer verbo.
 */
import type { FunctionalRoleCatalogItem } from '../../types/catalogs';
import type { OrgChartNode } from '../../types/orgChart';
import type { LaneDefinition } from '../../types/process';
import { FUNCTION_WORDS, ROLE_LINKERS, ROLE_STOPWORDS, fold, looksLikeVerb } from './lexicon';

export type RoleCatalogEntry = Pick<FunctionalRoleCatalogItem, 'name'> &
  Partial<Pick<FunctionalRoleCatalogItem, 'organizationUnit' | 'defaultSystem' | 'colorHex'>> & {
    isActive?: boolean;
    /** Prioridad menor gana primero (1: organigrama, 2: carriles, 3: catálogo, 4: texto "Área:"). */
    priority?: number;
    /** Referencias de vínculo exacto al organigrama (solo cuando proviene de un organigrama vinculado, A1). */
    orgChartId?: string;
    orgNodeId?: string;
    orgNodeCode?: string;
    orgNodeName?: string;
  };

/** Combina fuentes de áreas respetando la prioridad C7 y conservando metadatos de vínculo exacto (A1). */
export function mergePrioritizedRoleCatalog(sources: {
  orgChartId?: string;
  orgChartNodes?: ReadonlyArray<Pick<OrgChartNode, 'name' | 'roleTitle' | 'holderName' | 'colorHex'> & Partial<Pick<OrgChartNode, 'id' | 'code'>>>;
  projectLanes?: ReadonlyArray<Pick<LaneDefinition, 'name' | 'role' | 'system' | 'colorHex'>>;
  catalogRoles?: ReadonlyArray<RoleCatalogEntry>;
}): RoleCatalogEntry[] {
  const result: RoleCatalogEntry[] = [];

  for (const unit of sources.orgChartNodes || []) {
    const unitName = (unit.name || '').trim();
    if (!unitName) continue;
    result.push({
      name: (unit.roleTitle || '').trim() || unitName,
      organizationUnit: unitName,
      defaultSystem: '',
      colorHex: unit.colorHex || '#0284C7',
      priority: 1,
      ...(unit.id && sources.orgChartId
        ? {
            orgChartId: sources.orgChartId,
            orgNodeId: unit.id,
            orgNodeCode: unit.code,
            orgNodeName: unitName
          }
        : {})
    });
  }

  for (const lane of sources.projectLanes || []) {
    const laneName = (lane.name || '').trim();
    if (!laneName) continue;
    result.push({
      name: (lane.role || '').trim() || laneName,
      organizationUnit: laneName,
      defaultSystem: lane.system || '',
      colorHex: lane.colorHex || '#0284C7',
      priority: 2
    });
  }

  for (const role of sources.catalogRoles || []) {
    if (role.isActive === false) continue;
    result.push({
      ...role,
      priority: role.priority ?? 3
    });
  }

  return result;
}

export interface RoleMatch {
  /** Nombre del carril tal como se mostrará. */
  name: string;
  /** Coincidencia con el catálogo, si la hubo. */
  catalog?: RoleCatalogEntry;
}

export interface RoleSplit {
  role: RoleMatch | null;
  action: string;
}

/** Clave para comparar roles: sin acentos, artículos ni plural simple ("Mesa de entrada" = "Mesa de Entradas"). */
export function roleKey(name: string): string {
  return fold(name)
    .replace(/[^a-zñ0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !['el', 'la', 'los', 'las'].includes(w))
    .map((w) => (w.length > 4 && w.endsWith('es') && !w.endsWith('ces') ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w))
    .join(' ');
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

/** ¿Son el mismo rol? Igualdad de clave o distancia ≤ 20 % (mínimo 1 letra en nombres largos). */
export function sameRole(a: string, b: string): boolean {
  const ka = roleKey(a);
  const kb = roleKey(b);
  if (!ka || !kb) return false;
  if (ka === kb) return true;
  const longest = Math.max(ka.length, kb.length);
  if (longest < 6) return false;
  return levenshtein(ka, kb) / longest <= 0.2;
}

function orderedCatalog(catalog: RoleCatalogEntry[]): RoleCatalogEntry[] {
  return catalog
    .map((entry, idx) => ({ entry, idx }))
    .filter(({ entry }) => entry.isActive !== false)
    .sort((a, b) => (a.entry.priority ?? 3) - (b.entry.priority ?? 3) || a.idx - b.idx)
    .map(({ entry }) => entry);
}

function entryAreaName(r: RoleCatalogEntry): string {
  return (r.organizationUnit || r.name || '').trim();
}

/**
 * Busca coincidencia en catálogo siguiendo prioridad exacta insensible a mayúsculas y tildes (`fold`)
 * antes de recurrir a `sameRole` (alias/singular/Levenshtein).
 */
export function findInCatalog(candidate: string, catalog: RoleCatalogEntry[]): RoleMatch | null {
  const ordered = orderedCatalog(catalog);
  const foldedCandidate = fold(candidate.trim());
  if (!foldedCandidate) return null;

  // 1. Coincidencia exacta insensible a mayúsculas y tildes respetando prioridad
  for (const r of ordered) {
    if (r.organizationUnit && fold(r.organizationUnit) === foldedCandidate) {
      return { name: r.organizationUnit, catalog: r };
    }
    if (r.name && fold(r.name) === foldedCandidate) {
      return { name: r.name, catalog: r };
    }
  }

  // 2. Alias / plural / Levenshtein dentro de tolerancia
  for (const r of ordered) {
    if (r.organizationUnit && sameRole(candidate, r.organizationUnit)) return { name: r.organizationUnit, catalog: r };
    if (r.name && sameRole(candidate, r.name)) return { name: r.name, catalog: r };
  }
  return null;
}

/** Verifica si el texto exacto corresponde (o es prefijo incompleto de palabra) a un área conocida. */
export function isKnownAreaOrFragment(text: string, catalog: RoleCatalogEntry[]): boolean {
  const fText = fold(text.trim().replace(/[.:,;]+$/, ''));
  if (!fText) return false;
  for (const r of orderedCatalog(catalog)) {
    for (const rawName of [r.organizationUnit, r.name]) {
      const fName = fold((rawName || '').trim());
      if (!fName) continue;
      if (fName === fText) return true;
      // Parte izquierda/derecha de una unidad compuesta por "y"/"e" sin verbo (ej. "Compras" o "Administración")
      const splitParts = fName.split(/\s+(?:y|e)\s+/);
      if (splitParts.length > 1 && splitParts.some((p) => p.trim() === fText)) return true;
    }
  }
  return false;
}

/**
 * Busca si un área conocida del catálogo encabeza el texto (por cantidad descendente de palabras,
 * luego prioridad organigrama → carriles → catálogo → texto ":"), ya sea con ":" o seguida de verbo.
 */
function matchKnownRolePrefix(text: string, catalog: RoleCatalogEntry[]): RoleSplit | null {
  const candidates = orderedCatalog(catalog)
    .flatMap((r) => {
      const names = [r.organizationUnit, r.name].filter((n): n is string => Boolean(n && n.trim()));
      return names.map((n) => ({
        entry: r,
        displayName: entryAreaName(r) || n.trim(),
        matchText: n.trim(),
        wordCount: n.trim().split(/\s+/).length,
        priority: r.priority ?? 3
      }));
    })
    .sort((a, b) => b.wordCount - a.wordCount || a.priority - b.priority);

  const words = text.trim().split(/\s+/);
  for (const cand of candidates) {
    if (words.length <= cand.wordCount) continue;
    const slice = words.slice(0, cand.wordCount).join(' ');
    const bareSlice = slice.replace(/[,:]$/, '');
    if (fold(bareSlice) !== fold(cand.matchText)) continue;

    const restWords = words.slice(cand.wordCount);
    const rest = restWords.join(' ').trim();
    if (!rest) continue;

    const hasColon = slice.endsWith(':');
    const firstNextFold = fold((restWords[0] || '').replace(/[,:]$/, ''));
    const secondNext = restWords[1] || '';
    const startsWithVerbOrClitic =
      looksLikeVerb(restWords[0]) ||
      (['se', 'le', 'les', 'lo', 'la', 'los', 'las'].includes(firstNextFold) && Boolean(secondNext) && looksLikeVerb(secondNext));

    if (hasColon || startsWithVerbOrClitic) {
      return {
        role: { name: cand.displayName, catalog: cand.entry },
        action: rest.charAt(0).toLowerCase() + rest.slice(1)
      };
    }
  }
  return null;
}

const isCapitalized = (w: string) => /^[A-ZÁÉÍÓÚÑ]/.test(w);

/** Actores externos que suelen escribirse en minúscula y sí son un carril. */
const EXTERNAL_ACTORS = new Set(
  ['cliente', 'ciudadano', 'ciudadana', 'proveedor', 'solicitante', 'contribuyente', 'usuario', 'usuaria', 'vecino',
    'vecina', 'paciente', 'interesado', 'interesada', 'alumno', 'alumna', 'empleado', 'empleada', 'beneficiario'].map(fold)
);

/**
 * Sujeto al inicio: [artículo] + palabras en mayúscula (con "de/del/la" intermedios) seguidas de un verbo.
 * Devuelve null si la primera palabra es una stopword ("El proceso", "En paralelo", "Se espera").
 */
function leadingSubject(text: string): { subject: string; rest: string } | null {
  const words = text.split(/\s+/);
  // Actor externo en minúscula: "El cliente envía…", "un proveedor entrega…"
  if (
    words.length >= 3 &&
    ['el', 'la', 'un', 'una'].includes(fold(words[0])) &&
    EXTERNAL_ACTORS.has(fold(words[1])) &&
    looksLikeVerb(words[2])
  ) {
    return { subject: words[1].charAt(0).toUpperCase() + words[1].slice(1), rest: words.slice(2).join(' ') };
  }
  let i = 0;
  if (words[0] && ['el', 'la', 'los', 'las'].includes(fold(words[0])) && words[1] && isCapitalized(words[1])) i = 1;
  const first = words[i];
  if (!first || !isCapitalized(first) || ROLE_STOPWORDS.has(fold(first.replace(/[,:]$/, '')))) return null;
  const subject: string[] = [];
  for (; i < words.length; i++) {
    const w = words[i];
    const bare = w.replace(/[,:]$/, '');
    if (isCapitalized(bare) && !(subject.length > 0 && w !== bare)) {
      subject.push(bare);
      if (w !== bare) {
        i++;
        break;
      }
    } else if (ROLE_LINKERS.has(fold(w)) && words[i + 1] && isCapitalized(words[i + 1]) && subject.length > 0) {
      subject.push(w);
    } else if (
      ['y', 'e'].includes(fold(w)) &&
      subject.length > 0 &&
      words[i + 1] &&
      isCapitalized(words[i + 1]) &&
      !looksLikeVerb(words[i + 1]) &&
      words[i + 2]
    ) {
      // Nombre de área compuesta con "y"/"e" sin verbo previo ("Compras y Abastecimiento verifica...", "Administración y Finanzas programa...")
      subject.push(w);
    } else break;
  }
  const rest = words.slice(i).join(' ').trim();
  if (subject.length === 0 || !rest) return null;
  // El sujeto termina donde empieza el verbo conjugado (o un clítico antes del verbo).
  const next = rest.split(/\s+/);
  const verbIdx = ['la', 'lo', 'le', 'les', 'los', 'las', 'se'].includes(fold(next[0])) ? 1 : 0;
  if (!next[verbIdx] || !looksLikeVerb(next[verbIdx])) return null;
  // Una sola palabra en mayúscula que es un verbo ("Recibe el expediente") no es sujeto.
  // ("Tesorería la reserva" sí es sujeto: las terminaciones típicas de sustantivo de área quedan excluidas).
  if (
    subject.length === 1 &&
    looksLikeVerb(subject[0]) &&
    !/(ia|ura|ente|ante|ista|ora|era|ina|ena|ion)$/.test(fold(subject[0])) &&
    FUNCTION_WORDS.has(fold(next[0]))
  ) {
    return null;
  }
  return { subject: subject.join(' '), rest };
}

/**
 * Escanea todas las oraciones recolectando áreas declaradas como "Área: acción" (prioridad 4).
 * Camina hacia atrás desde cada ":" manteniendo solo palabras capitalizadas y conectores internos ("de", "y", "e"...)
 * para no absorber verbos anteriores (ej. "... depósito y Administración y Finanzas:" → "Administración y Finanzas").
 */
export function extractDeclaredColonAreas(sentences: ReadonlyArray<{ text: string }>): RoleCatalogEntry[] {
  const seen = new Set<string>();
  const found: RoleCatalogEntry[] = [];

  for (const s of sentences) {
    const raw = s.text || '';
    let searchFrom = 0;
    while (true) {
      const colonIdx = raw.indexOf(':', searchFrom);
      if (colonIdx <= 0) break;
      searchFrom = colonIdx + 1;

      const beforeColon = raw.slice(0, colonIdx).trimEnd();
      // Cortar en el último delimitador claro (inicio, coma, punto y coma, paréntesis)
      const tailMatch = /(?:^|[;,(])\s*([^;,(]+)$/.exec(beforeColon);
      const fragment = (tailMatch ? tailMatch[1] : beforeColon).trim();
      if (!fragment) continue;

      const words = fragment.split(/\s+/);
      const collected: string[] = [];
      for (let i = words.length - 1; i >= 0; i--) {
        const w = words[i];
        const bare = w.replace(/^[("'«]+|[)"'».,]+$/g, '');
        if (!bare) break;
        const f = fold(bare);
        if (isCapitalized(bare) && !ROLE_STOPWORDS.has(f)) {
          collected.unshift(bare);
          continue;
        }
        const isLinker = ROLE_LINKERS.has(f) || f === 'y' || f === 'e';
        const prevWord = i > 0 ? words[i - 1].replace(/^[("'«]+|[)"'».,]+$/g, '') : '';
        if (isLinker && collected.length > 0 && prevWord && isCapitalized(prevWord) && !ROLE_STOPWORDS.has(fold(prevWord))) {
          collected.unshift(bare);
          continue;
        }
        break;
      }

      if (collected.length > 0 && collected.length <= 8) {
        const candidate = collected.join(' ');
        const key = fold(candidate);
        if (key && !ROLE_STOPWORDS.has(key) && !seen.has(key)) {
          seen.add(key);
          found.push({ name: candidate, priority: 4 });
        }
      }
    }
  }
  return found;
}

/** Etapa 3: separa el rol de la acción siguiendo la prioridad C7. */
export function extractRole(clause: string, catalog: RoleCatalogEntry[] = []): RoleSplit {
  const text = clause.trim();

  // (0) Coincidencia exacta contra áreas conocidas (organigrama → carriles → catálogo → texto ":")
  const knownPrefix = matchKnownRolePrefix(text, catalog);
  if (knownPrefix) {
    return knownPrefix;
  }

  // (a) "Rol: acción"
  const colon = /^([^:]{2,80}):\s*(.+)$/.exec(text);
  if (colon) {
    const head = colon[1].trim();
    const headWords = head.split(/\s+/);
    if (isCapitalized(head) && !ROLE_STOPWORDS.has(fold(headWords[0])) && headWords.length <= 8) {
      const action = colon[2].trim();
      return { role: findInCatalog(head, catalog) || { name: head }, action: action.charAt(0).toLowerCase() + action.slice(1) };
    }
  }

  // (c) sujeto antes del primer verbo, normalizado contra el catálogo (b)
  const lead = leadingSubject(text);
  if (lead) {
    return { role: findInCatalog(lead.subject, catalog) || { name: lead.subject }, action: lead.rest };
  }

  // (b) catálogo al inicio del texto aunque esté en minúscula ("mesa de entradas recibe…")
  const words = text.split(/\s+/);
  for (let n = Math.min(7, words.length - 1); n >= 1; n--) {
    const candidate = words.slice(0, n).join(' ');
    const found = findInCatalog(candidate, catalog);
    if (found && looksLikeVerb(words[n])) return { role: found, action: words.slice(n).join(' ') };
  }

  return { role: null, action: text };
}
