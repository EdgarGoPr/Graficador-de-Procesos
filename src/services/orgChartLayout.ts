import type { OrganizationUnitCatalogItem } from '../types/catalogs';
import type { OrgChartLayoutDirection, OrgChartNode, OrgUnitKind } from '../types/orgChart';

/**
 * Motor puro de layout jerárquico y utilidades de árbol para Organigramas (PST-129).
 * Sin dependencias de React ni stores para poder testearlo directamente.
 */

export const ORG_NODE_WIDTH = 240;
export const ORG_NODE_HEIGHT = 124;
const H_GAP = 40;
const V_GAP = 72;
const STAFF_GAP_X = 56;
const STAFF_GAP_Y = 36;
const STAFF_STACK_GAP = 20;
const ROOT_GAP = 84;

/** Orden jerárquico para avisos de estructura (Dirección > Gerencia > Área > Oficina > Puesto). */
export const UNIT_HIERARCHY_RANK: Record<OrgUnitKind, number> = {
  EXECUTIVE: 5,
  MANAGEMENT: 4,
  DEPARTMENT: 3,
  OFFICE: 2,
  POSITION: 1,
  STAFF: 0
};

export const UNIT_KIND_LABELS: Record<OrgUnitKind, string> = {
  EXECUTIVE: 'Dirección',
  MANAGEMENT: 'Gerencia',
  DEPARTMENT: 'Área / Depto.',
  OFFICE: 'Oficina',
  POSITION: 'Puesto / Cargo',
  STAFF: 'Asesoría / Staff'
};

export function isStaffNode(node: Pick<OrgChartNode, 'isStaff' | 'unitKind'>): boolean {
  return Boolean(node.isStaff || node.unitKind === 'STAFF');
}

/** Solo unidades organizativas o Staff (no Puesto/Cargo) pueden tener subordinados. */
export function canBeParentUnit(node: Pick<OrgChartNode, 'isStaff' | 'unitKind'>): boolean {
  return node.unitKind !== 'POSITION';
}

/**
 * Devuelve el nivel jerárquico inmediato inferior recomendado al agregar un subordinado de línea (U7).
 * Mantiene el orden: Dirección > Gerencia > Área / Depto. > Oficina > Puesto / Cargo.
 */
export function getNextSubordinateUnitKind(parentKind?: OrgUnitKind | null): OrgUnitKind {
  switch (parentKind) {
    case 'EXECUTIVE':
      return 'MANAGEMENT';
    case 'MANAGEMENT':
      return 'DEPARTMENT';
    case 'DEPARTMENT':
      return 'OFFICE';
    case 'OFFICE':
      return 'POSITION';
    case 'STAFF':
      return 'DEPARTMENT';
    case 'POSITION':
      return 'POSITION';
    default:
      return 'DEPARTMENT';
  }
}

/** Opción por defecto segura al abrir el modal de eliminación de unidad (U10). */
export function getDefaultOrgDeleteMode(hasDependents: boolean): 'reassign' | 'subtree' {
  return hasDependents ? 'reassign' : 'subtree';
}

export function formatParentOptionLabel(node: OrgChartNode): string {
  const holder = node.holderName?.trim();
  const role = node.roleTitle?.trim();
  const personPart = holder ? ` · ${holder}${role ? ` (${role})` : ''}` : role ? ` (${role})` : '';
  return `${node.code} — ${node.name}${personPart}`;
}

export function unitCodePrefix(unitKind: OrgUnitKind, isStaff = false): 'STF' | 'CRG' | 'UO' {
  return isStaff || unitKind === 'STAFF' ? 'STF' : unitKind === 'POSITION' ? 'CRG' : 'UO';
}

/** Hidrata contadores por prefijo usando el máximo entre lo guardado y los códigos existentes. */
export function seedCodeCounters(
  nodes: OrgChartNode[],
  existing?: Record<string, number>
): Record<string, number> {
  const counters: Record<string, number> = {
    UO: existing?.UO || 0,
    STF: existing?.STF || 0,
    CRG: existing?.CRG || 0
  };
  const re = /^(UO|STF|CRG)-(\d+)$/i;
  for (const n of nodes) {
    const m = re.exec((n.code || '').trim());
    if (m) {
      const p = m[1].toUpperCase();
      const val = parseInt(m[2], 10);
      if (val > (counters[p] || 0)) counters[p] = val;
    }
  }
  return counters;
}

/** Genera el próximo código correlativo por prefijo (UO-01, STF-01, CRG-01) sin reutilizar códigos eliminados. */
export function nextOrgUnitCode(
  nodes: OrgChartNode[],
  unitKind: OrgUnitKind,
  isStaff = false,
  existingCounters?: Record<string, number>
): string {
  const prefix = unitCodePrefix(unitKind, isStaff);
  const seeded = seedCodeCounters(nodes, existingCounters);
  return `${prefix}-${String((seeded[prefix] || 0) + 1).padStart(2, '0')}`;
}

export function bumpCodeCounters(
  nodes: OrgChartNode[],
  code: string,
  existingCounters?: Record<string, number>
): Record<string, number> {
  const counters = seedCodeCounters(nodes, existingCounters);
  const m = /^(UO|STF|CRG)-(\d+)$/i.exec(code.trim());
  if (m) {
    const p = m[1].toUpperCase();
    const val = parseInt(m[2], 10);
    if (val > (counters[p] || 0)) counters[p] = val;
  }
  return counters;
}

export function validateOrgChartUnits(nodes: OrgChartNode[]): {
  emptyNameIds: string[];
  duplicateCodeIds: string[];
} {
  const emptyNameIds: string[] = [];
  const byCode = new Map<string, string[]>();

  for (const n of nodes) {
    if (!n.name || !n.name.trim()) emptyNameIds.push(n.id);
    const normCode = (n.code || '').trim().toUpperCase();
    if (normCode) {
      if (!byCode.has(normCode)) byCode.set(normCode, []);
      byCode.get(normCode)!.push(n.id);
    }
  }

  const duplicateCodeIds: string[] = [];
  byCode.forEach((ids) => {
    if (ids.length > 1) duplicateCodeIds.push(...ids);
  });

  return { emptyNameIds, duplicateCodeIds };
}

export interface OrgStructureWarning {
  code: 'MULTI_ROOT' | 'HIERARCHY_ORDER' | 'STAFF_WITH_CHILDREN';
  nodeId?: string;
  message: string;
}

export function getOrgChartStructureWarnings(nodes: OrgChartNode[]): OrgStructureWarning[] {
  const warnings: OrgStructureWarning[] = [];
  const byId = new Map(nodes.map((n) => [n.id, n]));

  const roots = nodes.filter((n) => !n.parentId || !byId.has(n.parentId));
  if (roots.length > 1) {
    warnings.push({
      code: 'MULTI_ROOT',
      message: `Hay ${roots.length} unidades raíz en este organigrama. Se recomienda mantener una sola raíz principal.`
    });
  }

  for (const n of nodes) {
    if (!n.parentId) continue;
    const parent = byId.get(n.parentId);
    if (!parent) continue;

    if (parent.unitKind === 'POSITION') {
      warnings.push({
        code: 'HIERARCHY_ORDER',
        nodeId: n.id,
        message: `«${n.code} ${n.name}» depende de «${parent.code} ${parent.name}» (Puesto / Cargo).`
      });
      continue;
    }

    if (!isStaffNode(n) && !isStaffNode(parent)) {
      const childRank = UNIT_HIERARCHY_RANK[n.unitKind] || 0;
      const parentRank = UNIT_HIERARCHY_RANK[parent.unitKind] || 0;
      if (childRank >= parentRank) {
        warnings.push({
          code: 'HIERARCHY_ORDER',
          nodeId: n.id,
          message: `«${n.code} ${n.name}» (${UNIT_KIND_LABELS[n.unitKind]}) depende de «${parent.code} ${parent.name}» (${UNIT_KIND_LABELS[parent.unitKind]}), de igual o menor jerarquía.`
        });
      }
    }
  }

  return warnings;
}

/** Impide autorreferencias y ciclos A → B → A entre sub-organigramas. */
export function wouldCreateOrgChartCycle(
  chartId: string,
  targetSubOrgId: string | undefined,
  nodesByChartId: Record<string, OrgChartNode[]>
): boolean {
  if (!targetSubOrgId) return false;
  if (targetSubOrgId === chartId) return true;

  const visited = new Set<string>();
  const stack = [targetSubOrgId];
  while (stack.length > 0) {
    const curr = stack.pop()!;
    if (curr === chartId) return true;
    if (visited.has(curr)) continue;
    visited.add(curr);
    for (const n of nodesByChartId[curr] || []) {
      if (n.linkedOrgChartId) stack.push(n.linkedOrgChartId);
    }
  }
  return false;
}

export function getDescendantIds(nodes: OrgChartNode[], rootId: string): Set<string> {
  const childrenMap = new Map<string, string[]>();
  for (const n of nodes) {
    if (!n.parentId) continue;
    if (!childrenMap.has(n.parentId)) childrenMap.set(n.parentId, []);
    childrenMap.get(n.parentId)!.push(n.id);
  }
  const visited = new Set<string>();
  const stack = [...(childrenMap.get(rootId) || [])];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (visited.has(id)) continue;
    visited.add(id);
    for (const ch of childrenMap.get(id) || []) stack.push(ch);
  }
  return visited;
}

/** Verifica si asignar `newParentId` como padre de `nodeId` produciría un ciclo o auto-referencia. */
export function wouldCreateCycle(nodes: OrgChartNode[], nodeId: string, newParentId: string | null): boolean {
  if (!newParentId) return false;
  if (newParentId === nodeId) return true;
  return getDescendantIds(nodes, nodeId).has(newParentId);
}

interface TreeMetrics {
  width: number;
  height: number;
  staff: OrgChartNode[];
  regular: OrgChartNode[];
  staffSpan: number;
  staffSubW: number;
  childrenSpan: number;
}

/**
 * Calcula posiciones limpias y sin superposiciones para un árbol (o bosque) organizacional.
 * Soporta orientación vertical ('TB') y horizontal ('LR'), ubicando las unidades Staff
 * lateralmente en una banda intermedia bajo su superior.
 */
export function layoutOrgChartNodes(
  nodes: OrgChartNode[],
  direction: OrgChartLayoutDirection = 'TB'
): OrgChartNode[] {
  if (nodes.length === 0) return nodes;

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const childrenMap = new Map<string, OrgChartNode[]>();
  nodes.forEach((n) => childrenMap.set(n.id, []));

  const roots: OrgChartNode[] = [];
  for (const n of nodes) {
    if (n.parentId && byId.has(n.parentId) && n.parentId !== n.id) {
      childrenMap.get(n.parentId)!.push(n);
    } else {
      roots.push(n);
    }
  }

  // Fallback si hubiera un ciclo puro sin raíz explícita
  if (roots.length === 0 && nodes.length > 0) {
    roots.push(nodes[0]);
  }

  const metrics = new Map<string, TreeMetrics>();

  const measure = (nodeId: string, seen: Set<string>): TreeMetrics => {
    if (metrics.has(nodeId)) return metrics.get(nodeId)!;
    const nextSeen = new Set(seen);
    nextSeen.add(nodeId);

    const rawChildren = (childrenMap.get(nodeId) || []).filter((c) => !nextSeen.has(c.id));
    const staff = rawChildren.filter((c) => isStaffNode(c));
    const regular = rawChildren.filter((c) => !isStaffNode(c));

    if (direction === 'TB') {
      const staffMetrics = staff.map((s) => measure(s.id, nextSeen));
      const staffGroupH =
        staffMetrics.length > 0
          ? staffMetrics.reduce((acc, sm) => acc + sm.height, 0) + (staffMetrics.length - 1) * STAFF_STACK_GAP
          : 0;
      const staffSubW =
        staffMetrics.length > 0 ? Math.max(...staffMetrics.map((sm) => sm.width)) : ORG_NODE_WIDTH;
      const staffBlockW = staff.length > 0 ? ORG_NODE_WIDTH + STAFF_GAP_X + staffSubW : ORG_NODE_WIDTH;
      const regularWidths = regular.map((c) => measure(c.id, nextSeen).width);
      const childrenWidth =
        regular.length > 0 ? regularWidths.reduce((a, b) => a + b, 0) + (regular.length - 1) * H_GAP : 0;

      // En TB, el Staff queda lateral a la derecha de su superior y sus subordinados (si existen) debajo del Staff.
      const width = Math.max(ORG_NODE_WIDTH, staffBlockW, childrenWidth);
      const verticalGap = staff.length > 0 ? staffGroupH + STAFF_GAP_Y * 2 : regular.length > 0 ? V_GAP : 0;
      const maxChildH = regular.reduce((m, c) => Math.max(m, measure(c.id, nextSeen).height), 0);
      const height = ORG_NODE_HEIGHT + verticalGap + (regular.length > 0 ? maxChildH : 0);

      const m: TreeMetrics = {
        width,
        height,
        staff,
        regular,
        staffSpan: staffGroupH,
        staffSubW,
        childrenSpan: childrenWidth
      };
      metrics.set(nodeId, m);
      return m;
    } else {
      // Dirección LR (izquierda a derecha): Staff debajo de su superior y a mitad de camino horizontal hacia hijos.
      const staffMetrics = staff.map((s) => measure(s.id, nextSeen));
      const staffGroupH =
        staffMetrics.length > 0
          ? staffMetrics.reduce((acc, sm) => acc + sm.height, 0) + (staffMetrics.length - 1) * STAFF_STACK_GAP
          : 0;
      const staffSubW =
        staffMetrics.length > 0 ? Math.max(...staffMetrics.map((sm) => sm.width)) : ORG_NODE_WIDTH;
      const staffBlockH = staff.length > 0 ? ORG_NODE_HEIGHT + STAFF_GAP_Y + staffGroupH : ORG_NODE_HEIGHT;
      const regularHeights = regular.map((c) => measure(c.id, nextSeen).height);
      const childrenHeight =
        regular.length > 0 ? regularHeights.reduce((a, b) => a + b, 0) + (regular.length - 1) * H_GAP : 0;

      const height = Math.max(ORG_NODE_HEIGHT, staffBlockH, childrenHeight);
      const horizontalGap =
        staff.length > 0 ? staffSubW + STAFF_GAP_X * 2 : regular.length > 0 ? V_GAP : 0;
      const maxChildW = regular.reduce((m, c) => Math.max(m, measure(c.id, nextSeen).width), 0);
      const width = ORG_NODE_WIDTH + horizontalGap + (regular.length > 0 ? maxChildW : 0);

      const m: TreeMetrics = {
        width,
        height,
        staff,
        regular,
        staffSpan: staffGroupH,
        staffSubW,
        childrenSpan: childrenHeight
      };
      metrics.set(nodeId, m);
      return m;
    }
  };

  roots.forEach((r) => measure(r.id, new Set()));

  const positions = new Map<string, { x: number; y: number }>();

  const placeTB = (nodeId: string, boxLeft: number, top: number) => {
    const m = metrics.get(nodeId)!;
    const staffBlockW = m.staff.length > 0 ? ORG_NODE_WIDTH + STAFF_GAP_X + m.staffSubW : ORG_NODE_WIDTH;
    const idealCenteredParentX = boxLeft + (m.width - ORG_NODE_WIDTH) / 2;
    const maxSafeParentX = boxLeft + m.width - staffBlockW;
    const parentX = Math.round(Math.min(idealCenteredParentX, maxSafeParentX));
    positions.set(nodeId, { x: parentX, y: Math.round(top) });

    let childTop = top + ORG_NODE_HEIGHT + V_GAP;

    if (m.staff.length > 0) {
      let staffY = top + ORG_NODE_HEIGHT + STAFF_GAP_Y;
      const staffX = parentX + ORG_NODE_WIDTH + STAFF_GAP_X;
      for (const s of m.staff) {
        const sm = metrics.get(s.id)!;
        placeTB(s.id, staffX, staffY);
        staffY += sm.height + STAFF_STACK_GAP;
      }
      childTop = top + ORG_NODE_HEIGHT + m.staffSpan + STAFF_GAP_Y * 2;
    }

    let cursorX = boxLeft + (m.width - m.childrenSpan) / 2;
    for (const c of m.regular) {
      const cm = metrics.get(c.id)!;
      placeTB(c.id, cursorX, childTop);
      cursorX += cm.width + H_GAP;
    }
  };

  const placeLR = (nodeId: string, left: number, boxTop: number) => {
    const m = metrics.get(nodeId)!;
    const staffBlockH = m.staff.length > 0 ? ORG_NODE_HEIGHT + STAFF_GAP_Y + m.staffSpan : ORG_NODE_HEIGHT;
    const idealCenteredParentY = boxTop + (m.height - ORG_NODE_HEIGHT) / 2;
    const maxSafeParentY = boxTop + m.height - staffBlockH;
    const parentY = Math.round(Math.min(idealCenteredParentY, maxSafeParentY));
    positions.set(nodeId, { x: Math.round(left), y: parentY });

    let childLeft = left + ORG_NODE_WIDTH + V_GAP;

    if (m.staff.length > 0) {
      const staffLeft = left + ORG_NODE_WIDTH + STAFF_GAP_X;
      let staffY = parentY + ORG_NODE_HEIGHT + STAFF_GAP_Y;
      for (const s of m.staff) {
        const sm = metrics.get(s.id)!;
        placeLR(s.id, staffLeft, staffY);
        staffY += sm.height + STAFF_STACK_GAP;
      }
      childLeft = left + ORG_NODE_WIDTH + m.staffSubW + STAFF_GAP_X * 2;
    }

    let cursorY = boxTop + (m.height - m.childrenSpan) / 2;
    for (const c of m.regular) {
      const cm = metrics.get(c.id)!;
      placeLR(c.id, childLeft, cursorY);
      cursorY += cm.height + H_GAP;
    }
  };

  if (direction === 'TB') {
    let cursorX = 60;
    for (const r of roots) {
      const rm = metrics.get(r.id)!;
      placeTB(r.id, cursorX, 40);
      cursorX += rm.width + ROOT_GAP;
    }
  } else {
    let cursorY = 40;
    for (const r of roots) {
      const rm = metrics.get(r.id)!;
      placeLR(r.id, 60, cursorY);
      cursorY += rm.height + ROOT_GAP;
    }
  }

  return nodes.map((n) => ({
    ...n,
    position: positions.get(n.id) || n.position
  }));
}

/** Detecta pares de nodos de organigrama superpuestos (útil para tests). */
export function findOrgNodeOverlaps(nodes: OrgChartNode[], margin = 8): Array<[string, string]> {
  const overlaps: Array<[string, string]> = [];
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i].position;
      const b = nodes[j].position;
      const overlap =
        a.x < b.x + ORG_NODE_WIDTH + margin &&
        b.x < a.x + ORG_NODE_WIDTH + margin &&
        a.y < b.y + ORG_NODE_HEIGHT + margin &&
        b.y < a.y + ORG_NODE_HEIGHT + margin;
      if (overlap) overlaps.push([nodes[i].id, nodes[j].id]);
    }
  }
  return overlaps;
}

/**
 * Construye nodos iniciales para crear un organigrama nuevo:
 * - 'blank': una raíz vacía
 * - 'company': Gerencia General + Asesoría Staff + 3 áreas empresariales
 * - 'standard': Dirección + Asesoría Staff + 3 Departamentos (Organismo Público)
 * - 'catalog': importa unidades activas desde el Catálogo ABM (ORG_UNITS) reconstruyendo jerarquía
 */
export function buildOrgChartTemplateNodes(
  template: 'blank' | 'company' | 'standard' | 'catalog',
  catalogUnits: OrganizationUnitCatalogItem[] = [],
  rootName = 'Dirección General'
): OrgChartNode[] {
  if (template === 'catalog') {
    const active = catalogUnits.filter((u) => u.isActive !== false);
    if (active.length > 0) {
      const byName = new Map<string, string>();
      const raw: OrgChartNode[] = active.map((u, idx) => {
        const id = `org_cat_${u.id || idx + 1}`;
        byName.set(u.name.trim().toLowerCase(), id);
        return {
          id,
          code: u.code || `UO-${String(idx + 1).padStart(2, '0')}`,
          name: u.name,
          roleTitle: u.headName ? `Titular: ${u.headName}` : undefined,
          holderName: u.headName || undefined,
          unitKind: idx === 0 ? 'EXECUTIVE' : 'DEPARTMENT',
          parentId: null,
          colorHex: u.colorHex || '#0284C7',
          description: u.description || '',
          position: { x: 0, y: 0 }
        };
      });

      // Resolver parentId por coincidencia exacta de parentUnit
      const firstId = raw[0]?.id || null;
      active.forEach((u, idx) => {
        const parentKey = (u.parentUnit || '').trim().toLowerCase();
        const candidate = parentKey ? byName.get(parentKey) : undefined;
        if (candidate && candidate !== raw[idx].id) {
          raw[idx].parentId = candidate;
        } else if (idx > 0 && firstId) {
          // Si su superior ("Secretaría General", etc.) no está en el catálogo, cuelga del nodo raíz
          raw[idx].parentId = firstId;
        }
      });

      return layoutOrgChartNodes(raw, 'TB');
    }
  }

  if (template === 'company') {
    const companyRootName =
      rootName && rootName !== 'Dirección General' ? rootName : 'Gerencia General';
    const nodes: OrgChartNode[] = [
      {
        id: 'org_root',
        code: 'UO-01',
        name: companyRootName,
        roleTitle: 'Dirección / Gerencia General',
        unitKind: 'EXECUTIVE',
        parentId: null,
        colorHex: '#0284C7',
        description: 'Conducción estratégica, objetivos del negocio y supervisión general.',
        position: { x: 0, y: 0 }
      },
      {
        id: 'org_staff_1',
        code: 'STF-01',
        name: 'Asesoría Legal y Calidad',
        roleTitle: 'Asesoría Staff',
        unitKind: 'STAFF',
        isStaff: true,
        parentId: 'org_root',
        colorHex: '#8B5CF6',
        description: 'Soporte jurídico, cumplimiento normativo, auditoría interna y mejora continua.',
        position: { x: 0, y: 0 }
      },
      {
        id: 'org_dept_1',
        code: 'UO-02',
        name: 'Comercial y Atención al Cliente',
        roleTitle: 'Gerencia Comercial',
        unitKind: 'DEPARTMENT',
        parentId: 'org_root',
        colorHex: '#10B981',
        description: 'Gestión comercial, presupuestos, ventas y seguimiento posventa.',
        position: { x: 0, y: 0 }
      },
      {
        id: 'org_dept_2',
        code: 'UO-03',
        name: 'Administración y Finanzas',
        roleTitle: 'Jefatura Administrativa',
        unitKind: 'DEPARTMENT',
        parentId: 'org_root',
        colorHex: '#F59E0B',
        description: 'Contabilidad, tesorería, compras, facturación y control presupuestario.',
        position: { x: 0, y: 0 }
      },
      {
        id: 'org_dept_3',
        code: 'UO-04',
        name: 'Operaciones y Producción',
        roleTitle: 'Gerencia de Operaciones',
        unitKind: 'DEPARTMENT',
        parentId: 'org_root',
        colorHex: '#06B6D4',
        description: 'Planificación productiva, logística, ejecución operativa y control de entregas.',
        position: { x: 0, y: 0 }
      }
    ];
    return layoutOrgChartNodes(nodes, 'TB');
  }

  if (template === 'standard') {
    const nodes: OrgChartNode[] = [
      {
        id: 'org_root',
        code: 'UO-01',
        name: rootName,
        roleTitle: 'Titular / Dirección',
        unitKind: 'EXECUTIVE',
        parentId: null,
        colorHex: '#0284C7',
        description: 'Conducción estratégica y coordinación general.',
        position: { x: 0, y: 0 }
      },
      {
        id: 'org_staff_1',
        code: 'STF-01',
        name: 'Asesoría Legal y Calidad',
        roleTitle: 'Asesoría Staff',
        unitKind: 'STAFF',
        isStaff: true,
        parentId: 'org_root',
        colorHex: '#8B5CF6',
        description: 'Soporte normativo, auditoría interna y mejora continua.',
        position: { x: 0, y: 0 }
      },
      {
        id: 'org_dept_1',
        code: 'UO-02',
        name: 'Mesa de Entradas y Atención',
        roleTitle: 'Jefatura de Recepción',
        unitKind: 'DEPARTMENT',
        parentId: 'org_root',
        colorHex: '#10B981',
        description: 'Ingreso, caratulaciones y seguimiento de trámites.',
        position: { x: 0, y: 0 }
      },
      {
        id: 'org_dept_2',
        code: 'UO-03',
        name: 'Administración y Finanzas',
        roleTitle: 'Jefatura Administrativa',
        unitKind: 'DEPARTMENT',
        parentId: 'org_root',
        colorHex: '#F59E0B',
        description: 'Gestión presupuestaria, compras y rendición.',
        position: { x: 0, y: 0 }
      },
      {
        id: 'org_dept_3',
        code: 'UO-04',
        name: 'Operaciones y Despacho',
        roleTitle: 'Coordinación Operativa',
        unitKind: 'DEPARTMENT',
        parentId: 'org_root',
        colorHex: '#06B6D4',
        description: 'Tramitación técnica, resoluciones y notificaciones.',
        position: { x: 0, y: 0 }
      }
    ];
    return layoutOrgChartNodes(nodes, 'TB');
  }

  return layoutOrgChartNodes(
    [
      {
        id: 'org_root',
        code: 'UO-01',
        name: rootName,
        roleTitle: 'Titular de la Unidad',
        unitKind: 'EXECUTIVE',
        parentId: null,
        colorHex: '#0284C7',
        description: '',
        position: { x: 0, y: 0 }
      }
    ],
    'TB'
  );
}
