/**
 * Etapa 3 del generador (PST-123): extracción del rol (carril).
 * Prioridad: "Rol: acción" → catálogo ABM (acentos, alias, fuzzy) → sujeto antes del primer verbo.
 */
import type { FunctionalRoleCatalogItem } from '../../types/catalogs';
import { FUNCTION_WORDS, ROLE_LINKERS, ROLE_STOPWORDS, fold, looksLikeVerb } from './lexicon';

export type RoleCatalogEntry = Pick<FunctionalRoleCatalogItem, 'name' | 'organizationUnit' | 'defaultSystem' | 'colorHex'> & {
  isActive?: boolean;
};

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

export function findInCatalog(candidate: string, catalog: RoleCatalogEntry[]): RoleMatch | null {
  for (const r of catalog) {
    if (r.isActive === false) continue;
    if (r.organizationUnit && sameRole(candidate, r.organizationUnit)) return { name: r.organizationUnit, catalog: r };
    if (r.name && sameRole(candidate, r.name)) return { name: r.name, catalog: r };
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

/** Etapa 3: separa el rol de la acción. */
export function extractRole(clause: string, catalog: RoleCatalogEntry[] = []): RoleSplit {
  const text = clause.trim();

  // (a) "Rol: acción"
  const colon = /^([^:]{2,60}):\s*(.+)$/.exec(text);
  if (colon) {
    const head = colon[1].trim();
    const headWords = head.split(/\s+/);
    if (isCapitalized(head) && !ROLE_STOPWORDS.has(fold(headWords[0])) && headWords.length <= 7) {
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
  for (let n = Math.min(6, words.length - 1); n >= 1; n--) {
    const candidate = words.slice(0, n).join(' ');
    const found = findInCatalog(candidate, catalog);
    if (found && looksLikeVerb(words[n])) return { role: found, action: words.slice(n).join(' ') };
  }

  return { role: null, action: text };
}
