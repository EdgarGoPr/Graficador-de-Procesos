import type { OrgChartNode } from '../types/orgChart';
import {
  getOrgChartStructureWarnings,
  isStaffNode
} from './orgChartLayout';

export type OrgQualitySeverity = 'error' | 'warning' | 'info';

export type OrgQualityCategory =
  | 'HOLDER_OR_HEADCOUNT'
  | 'DUPLICATE_OR_SPACING'
  | 'ROLE_SPELLING'
  | 'STRUCTURE';

export interface OrgQualityFinding {
  id: string;
  severity: OrgQualitySeverity;
  category: OrgQualityCategory;
  nodeId?: string;
  nodeCode?: string;
  nodeName?: string;
  title: string;
  detail: string;
}

export interface OrgChartQualityReport {
  findings: OrgQualityFinding[];
  counts: {
    error: number;
    warning: number;
    info: number;
  };
}

/** Diccionario básico en español de errores ortográficos / tipeo frecuentes en cargos y unidades. */
const COMMON_SPANISH_FIXES: Array<[RegExp, string]> = [
  [/\bempelad[oa]s?\b/i, 'Empleado/a'],
  [/\bempead[oa]s?\b/i, 'Empleado/a'],
  [/\bempreado\b/i, 'Empleado/a'],
  [/\bdireccion\b/i, 'Dirección'],
  [/\bdirecion\b/i, 'Dirección'],
  [/\bdirccion\b/i, 'Dirección'],
  [/\bdirctor\b/i, 'Director/a'],
  [/\bdirectr\b/i, 'Director/a'],
  [/\bsubdireccion\b/i, 'Subdirección'],
  [/\bgerenica\b/i, 'Gerencia'],
  [/\bgernte\b/i, 'Gerente'],
  [/\bsubgerencia\b/i, 'Subgerencia'],
  [/\bsubecretaria\b/i, 'Subsecretaría'],
  [/\bsubsecretaria\b/i, 'Subsecretaría'],
  [/\bsecretaria\b/i, 'Secretaría'],
  [/\badministracion\b/i, 'Administración'],
  [/\badmnistracion\b/i, 'Administración'],
  [/\badminstrador\b/i, 'Administrador/a'],
  [/\bcoordinacion\b/i, 'Coordinación'],
  [/\bcordinador\b/i, 'Coordinador/a'],
  [/\bcordinacion\b/i, 'Coordinación'],
  [/\bsupervision\b/i, 'Supervisión'],
  [/\btesoreria\b/i, 'Tesorería'],
  [/\bauditoria\b/i, 'Auditoría'],
  [/\blogistica\b/i, 'Logística'],
  [/\binformatica\b/i, 'Informática'],
  [/\binfromatica\b/i, 'Informática'],
  [/\btecnologia\b/i, 'Tecnología'],
  [/\bjuridica\b/i, 'Jurídica'],
  [/\btecnico\b/i, 'Técnico/a'],
  [/\btecnica\b/i, 'Técnica'],
  [/\banalisis\b/i, 'Análisis'],
  [/\bplanificacion\b/i, 'Planificación'],
  [/\bcapacitacion\b/i, 'Capacitación'],
  [/\boperacion\b/i, 'Operación'],
  [/\boperacinoes\b/i, 'Operaciones'],
  [/\bcomunicacion\b/i, 'Comunicación'],
  [/\bgestion\b/i, 'Gestión'],
  [/\bdesarollo\b/i, 'Desarrollo'],
  [/\bofcina\b/i, 'Oficina'],
  [/\brecuros\b/i, 'Recursos'],
  [/\barea\b/i, 'Área'],
  [/\bseccion\b/i, 'Sección'],
  [/\basesoria\b/i, 'Asesoría'],
  [/\bresponsble\b/i, 'Responsable'],
  [/\bencargdo\b/i, 'Encargado/a']
];

function checkDictionarySpelling(text?: string): { wrong: string; suggestion: string } | null {
  const raw = (text || '').trim();
  if (!raw) return null;
  for (const [pattern, replacement] of COMMON_SPANISH_FIXES) {
    const match = pattern.exec(raw);
    if (!match) continue;
    if (match[0].toLowerCase() !== replacement.toLowerCase()) {
      return { wrong: match[0], suggestion: replacement };
    }
  }
  return null;
}

/** Distancia de Levenshtein pura entre dos cadenas. */
export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

function stripAccents(str: string): string {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function isSimpleInflectionPair(a: string, b: string): boolean {
  const na = stripAccents(a.toLowerCase());
  const nb = stripAccents(b.toLowerCase());
  if (na === nb) return true;
  if (na + 's' === nb || nb + 's' === na) return true;
  if (na + 'es' === nb || nb + 'es' === na) return true;
  if (na.slice(0, -1) === nb.slice(0, -1) && /[oa]/.test(na.slice(-1)) && /[oa]/.test(nb.slice(-1))) {
    return true;
  }
  return false;
}

function findLevenshteinPeerSuggestion(
  candidateRaw: string | undefined,
  frequencyMap: Map<string, { display: string; count: number }>
): string | null {
  const raw = (candidateRaw || '').trim().replace(/\s+/g, ' ');
  if (!raw || raw.length < 5 || /\d/.test(raw)) return null;
  const norm = stripAccents(raw.toLowerCase());
  const selfFreq = frequencyMap.get(norm)?.count || 1;

  let bestSuggestion: string | null = null;
  let bestScore = -1;

  for (const [otherNorm, info] of frequencyMap.entries()) {
    if (otherNorm === norm) continue;
    if (/\d/.test(otherNorm)) continue;
    if (Math.abs(otherNorm.length - norm.length) > 2) continue;
    if (isSimpleInflectionPair(norm, otherNorm)) continue;

    const maxDist = Math.max(norm.length, otherNorm.length) >= 7 ? 2 : 1;
    const dist = levenshteinDistance(norm, otherNorm);
    if (dist === 0 || dist > maxDist) continue;

    // Preferimos el término más frecuente o el canónico si la frecuencia empata y el otro tiene menos desvíos
    if (info.count > selfFreq || (info.count === selfFreq && selfFreq === 1 && info.display.localeCompare(raw, 'es') < 0)) {
      const score = info.count * 10 - dist;
      if (score > bestScore) {
        bestScore = score;
        bestSuggestion = info.display;
      }
    }
  }

  return bestSuggestion;
}

/**
 * Audita la calidad de datos y coherencia estructural de un organigrama (PST-137 / PST-139).
 */
export function auditOrgChartQuality(nodes: OrgChartNode[]): OrgChartQualityReport {
  const findings: OrgQualityFinding[] = [];
  let seq = 0;
  const nextId = (prefix: string) => `${prefix}_${++seq}`;

  // 1. Estructurales (más de una raíz, Staff con hijos, niveles mal ordenados)
  const structureWarnings = getOrgChartStructureWarnings(nodes);
  for (const w of structureWarnings) {
    const node = w.nodeId ? nodes.find((n) => n.id === w.nodeId) : undefined;
    findings.push({
      id: nextId('struct'),
      severity: w.code === 'STAFF_WITH_CHILDREN' ? 'error' : 'warning',
      category: 'STRUCTURE',
      nodeId: w.nodeId || nodes[0]?.id,
      nodeCode: node?.code,
      nodeName: node?.name,
      title:
        w.code === 'MULTI_ROOT'
          ? 'Más de una unidad raíz'
          : w.code === 'STAFF_WITH_CHILDREN'
          ? 'Staff con subordinados de línea'
          : 'Niveles jerárquicos desordenados',
      detail: w.message
    });
  }

  // Mapa de frecuencias para comparar cargos y nombres entre unidades con Levenshtein
  const roleFreq = new Map<string, { display: string; count: number }>();
  const unitNameWordFreq = new Map<string, { display: string; count: number }>();

  for (const n of nodes) {
    const role = (n.roleTitle || '').trim().replace(/\s+/g, ' ');
    if (role.length >= 5) {
      const key = stripAccents(role.toLowerCase());
      const prev = roleFreq.get(key);
      roleFreq.set(key, { display: prev?.display || role, count: (prev?.count || 0) + 1 });
    }
    const nameWords = (n.name || '')
      .trim()
      .split(/\s+/)
      .filter((w) => w.length >= 5 && !/\d/.test(w));
    for (const w of nameWords) {
      const key = stripAccents(w.toLowerCase());
      const prev = unitNameWordFreq.get(key);
      unitNameWordFreq.set(key, { display: prev?.display || w, count: (prev?.count || 0) + 1 });
    }
  }

  // 2. Nombres duplicados y espacios de más
  const byNormName = new Map<string, OrgChartNode[]>();
  for (const n of nodes) {
    const rawName = n.name || '';
    const collapsed = rawName.trim().replace(/\s+/g, ' ');
    if (collapsed) {
      const key = collapsed.toLowerCase();
      if (!byNormName.has(key)) byNormName.set(key, []);
      byNormName.get(key)!.push(n);
    }

    const fieldsWithSpacing = [
      { label: 'Nombre', val: n.name },
      { label: 'Cargo', val: n.roleTitle },
      { label: 'Titular', val: n.holderName }
    ].filter((f) => typeof f.val === 'string' && (f.val !== f.val.trim() || /\s{2,}/.test(f.val)));

    if (fieldsWithSpacing.length > 0) {
      findings.push({
        id: nextId('space'),
        severity: 'info',
        category: 'DUPLICATE_OR_SPACING',
        nodeId: n.id,
        nodeCode: n.code,
        nodeName: n.name,
        title: 'Espacios innecesarios o múltiples',
        detail: `${n.code || 'Sin código'} (${collapsed || 'sin nombre'}) tiene espacios extra en: ${fieldsWithSpacing
          .map((f) => f.label)
          .join(', ')}.`
      });
    }
  }

  byNormName.forEach((group) => {
    if (group.length > 1) {
      const codes = group.map((g) => g.code).join(', ');
      findings.push({
        id: nextId('dupname'),
        severity: 'warning',
        category: 'DUPLICATE_OR_SPACING',
        nodeId: group[1].id,
        nodeCode: group[1].code,
        nodeName: group[1].name,
        title: `Nombre de unidad duplicado («${group[0].name.trim()}»)`,
        detail: `Se repite en ${group.length} unidades (${codes}). Conviene diferenciarlas por oficina o ámbito.`
      });
    }
  });

  // 3. Unidades sin titular, sin dotación, y detección ortográfica (diccionario + Levenshtein) en cargos y unidades
  for (const n of nodes) {
    const missingHolder = !n.holderName || !n.holderName.trim();
    const missingHeadcount = !isStaffNode(n) && (typeof n.headcount !== 'number' || n.headcount <= 0);
    if (missingHolder || missingHeadcount) {
      const missingParts = [
        missingHolder ? 'titular / responsable' : '',
        missingHeadcount ? 'dotación (cantidad de personas)' : ''
      ].filter(Boolean);
      findings.push({
        id: nextId('meta'),
        severity: missingHolder ? 'warning' : 'info',
        category: 'HOLDER_OR_HEADCOUNT',
        nodeId: n.id,
        nodeCode: n.code,
        nodeName: n.name,
        title: missingHolder && missingHeadcount ? 'Falta titular y dotación' : missingHolder ? 'Unidad sin titular' : 'Unidad sin dotación asignada',
        detail: `${n.code || 'Unidad'} «${n.name?.trim() || 'Sin nombre'}» no tiene ${missingParts.join(' ni ')}.`
      });
    }

    const roleDict = checkDictionarySpelling(n.roleTitle);
    const rolePeer = !roleDict ? findLevenshteinPeerSuggestion(n.roleTitle, roleFreq) : null;
    if (roleDict) {
      findings.push({
        id: nextId('spell'),
        severity: 'warning',
        category: 'ROLE_SPELLING',
        nodeId: n.id,
        nodeCode: n.code,
        nodeName: n.name,
        title: 'Posible error ortográfico o de tipeo en cargo',
        detail: `En ${n.code || 'Unidad'} el cargo «${n.roleTitle}» podría corregirse usando «${roleDict.suggestion}».`
      });
    } else if (rolePeer) {
      findings.push({
        id: nextId('spell'),
        severity: 'warning',
        category: 'ROLE_SPELLING',
        nodeId: n.id,
        nodeCode: n.code,
        nodeName: n.name,
        title: `Posible error de tipeo en cargo («${n.roleTitle?.trim()}» vs «${rolePeer}»)`,
        detail: `En ${n.code || 'Unidad'} el cargo «${n.roleTitle?.trim()}» es casi idéntico a «${rolePeer}» usado en el organigrama.`
      });
    }

    const unitDict = checkDictionarySpelling(n.name);
    let unitPeerWord: { word: string; peer: string } | null = null;
    if (!unitDict) {
      for (const w of (n.name || '').trim().split(/\s+/)) {
        const peer = findLevenshteinPeerSuggestion(w, unitNameWordFreq);
        if (peer) {
          unitPeerWord = { word: w, peer };
          break;
        }
      }
    }
    if (unitDict) {
      findings.push({
        id: nextId('unitspell'),
        severity: 'warning',
        category: 'ROLE_SPELLING',
        nodeId: n.id,
        nodeCode: n.code,
        nodeName: n.name,
        title: 'Posible error ortográfico en nombre de unidad',
        detail: `En ${n.code || 'Unidad'} el término «${unitDict.wrong}» podría escribirse como «${unitDict.suggestion}».`
      });
    } else if (unitPeerWord) {
      findings.push({
        id: nextId('unitspell'),
        severity: 'warning',
        category: 'ROLE_SPELLING',
        nodeId: n.id,
        nodeCode: n.code,
        nodeName: n.name,
        title: `Posible error de tipeo en unidad («${unitPeerWord.word}» vs «${unitPeerWord.peer}»)`,
        detail: `En ${n.code || 'Unidad'} la palabra «${unitPeerWord.word}» difiere levemente de «${unitPeerWord.peer}» en otras unidades.`
      });
    }
  }

  const counts = {
    error: findings.filter((f) => f.severity === 'error').length,
    warning: findings.filter((f) => f.severity === 'warning').length,
    info: findings.filter((f) => f.severity === 'info').length
  };

  return { findings, counts };
}
