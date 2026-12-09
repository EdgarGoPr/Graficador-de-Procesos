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

/** Diccionario de errores ortográficos / omisión de tildes frecuentes en cargos en español. */
const COMMON_ROLE_FIXES: Array<[RegExp, string]> = [
  [/\bdireccion\b/i, 'Dirección'],
  [/\bdirecion\b/i, 'Dirección'],
  [/\bsubdireccion\b/i, 'Subdirección'],
  [/\bgerenica\b/i, 'Gerencia'],
  [/\bsubgerencia\b/i, 'Subgerencia'],
  [/\bsubecretaria\b/i, 'Subsecretaría'],
  [/\bsubsecretaria\b/i, 'Subsecretaría'],
  [/\bsecretaria\b/i, 'Secretaría'],
  [/\badministracion\b/i, 'Administración'],
  [/\badmnistracion\b/i, 'Administración'],
  [/\bcoordinacion\b/i, 'Coordinación'],
  [/\bcordinador\b/i, 'Coordinador/a'],
  [/\bcordinacion\b/i, 'Coordinación'],
  [/\bsupervision\b/i, 'Supervisión'],
  [/\btesoreria\b/i, 'Tesorería'],
  [/\bauditoria\b/i, 'Auditoría'],
  [/\blogistica\b/i, 'Logística'],
  [/\binformatica\b/i, 'Informática'],
  [/\binfromatica\b/i, 'Informática'],
  [/\bjuridica\b/i, 'Jurídica'],
  [/\btecnico\b/i, 'Técnico/a'],
  [/\btecnica\b/i, 'Técnica'],
  [/\banalisis\b/i, 'Análisis'],
  [/\bplanificacion\b/i, 'Planificación'],
  [/\bcapacitacion\b/i, 'Capacitación'],
  [/\boperacion\b/i, 'Operación'],
  [/\bcomunicacion\b/i, 'Comunicación'],
  [/\bgestion\b/i, 'Gestión'],
  [/\barea\b/i, 'Área'],
  [/\bseccion\b/i, 'Sección'],
  [/\basesoria\b/i, 'Asesoría'],
  [/\bresponsble\b/i, 'Responsable'],
  [/\bencargdo\b/i, 'Encargado/a']
];

function checkRoleSpelling(roleTitle?: string): string | null {
  const raw = (roleTitle || '').trim();
  if (!raw) return null;
  for (const [pattern, replacement] of COMMON_ROLE_FIXES) {
    const match = pattern.exec(raw);
    if (!match) continue;
    // Comparar manteniendo sensibilidad a tildes: si difiere del término sugerido correcto, avisar.
    if (match[0].toLowerCase() !== replacement.toLowerCase()) {
      return replacement;
    }
  }
  return null;
}

/**
 * Audita la calidad de datos y coherencia estructural de un organigrama (PST-137).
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

  // 3. Unidades sin titular, sin dotación y ortografía en cargos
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

    const suggestion = checkRoleSpelling(n.roleTitle);
    if (suggestion) {
      findings.push({
        id: nextId('spell'),
        severity: 'info',
        category: 'ROLE_SPELLING',
        nodeId: n.id,
        nodeCode: n.code,
        nodeName: n.name,
        title: `Posible error ortográfico o falta de tilde en cargo`,
        detail: `En ${n.code || 'Unidad'} el cargo «${n.roleTitle}» podría corregirse usando «${suggestion}».`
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
