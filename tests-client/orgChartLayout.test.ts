import { describe, expect, it } from 'vitest';
import {
  buildOrgChartTemplateNodes,
  canBeParentUnit,
  findOrgNodeOverlaps,
  formatParentOptionLabel,
  getDefaultOrgDeleteMode,
  getNextSubordinateUnitKind,
  getOrgChartStructureWarnings,
  layoutOrgChartNodes,
  nextOrgUnitCode,
  seedCodeCounters,
  validateOrgChartUnits,
  wouldCreateCycle,
  wouldCreateOrgChartCycle
} from '../src/services/orgChartLayout';
import type { OrganizationUnitCatalogItem } from '../src/types/catalogs';
import type { OrgChartNode } from '../src/types/orgChart';

function unit(
  id: string,
  code: string,
  parentId: string | null,
  isStaff = false
): OrgChartNode {
  return {
    id,
    code,
    name: id,
    unitKind: isStaff ? 'STAFF' : 'DEPARTMENT',
    isStaff,
    parentId,
    position: { x: 0, y: 0 }
  };
}

describe('Motor de Layout de Organigramas (PST-129)', () => {
  it('ubica árbol profundo con unidades Staff en TB y LR sin superposiciones', () => {
    const nodes: OrgChartNode[] = [
      unit('root', 'UO-01', null),
      unit('staff_1', 'STF-01', 'root', true),
      unit('staff_2', 'STF-02', 'root', true),
      unit('d1', 'UO-02', 'root'),
      unit('d2', 'UO-03', 'root'),
      unit('d3', 'UO-04', 'root'),
      unit('o1', 'UO-05', 'd1'),
      unit('o2', 'UO-06', 'd1'),
      unit('o3', 'UO-07', 'd2'),
      unit('staff_d2', 'STF-03', 'd2', true),
      unit('o4', 'UO-08', 'd3')
    ];

    const tb = layoutOrgChartNodes(nodes, 'TB');
    expect(findOrgNodeOverlaps(tb)).toEqual([]);
    // En TB: Staff a la derecha del superior y a mitad de camino vertical hacia el siguiente nivel
    const tbMap = new Map(tb.map((n) => [n.id, n.position]));
    expect(tbMap.get('staff_1')!.x).toBeGreaterThanOrEqual(tbMap.get('root')!.x + 240);
    expect(tbMap.get('staff_1')!.y).toBeGreaterThan(tbMap.get('root')!.y + 124);
    expect(tbMap.get('d1')!.y).toBeGreaterThan(tbMap.get('staff_1')!.y + 124);

    const lr = layoutOrgChartNodes(nodes, 'LR');
    expect(findOrgNodeOverlaps(lr)).toEqual([]);
    // En LR: Staff debajo del superior y entre superior y siguiente nivel sin cruzar la línea principal
    const lrMap = new Map(lr.map((n) => [n.id, n.position]));
    expect(lrMap.get('staff_1')!.y).toBeGreaterThanOrEqual(lrMap.get('root')!.y + 124);
    expect(lrMap.get('staff_1')!.x).toBeGreaterThanOrEqual(lrMap.get('root')!.x + 240);
    expect(lrMap.get('d1')!.x).toBeGreaterThanOrEqual(lrMap.get('staff_1')!.x + 240);
  });

  it('soporta múltiples raíces sin superposición', () => {
    const nodes = [
      unit('r1', 'UO-01', null),
      unit('c1', 'UO-02', 'r1'),
      unit('r2', 'UO-03', null),
      unit('c2', 'UO-04', 'r2')
    ];
    expect(findOrgNodeOverlaps(layoutOrgChartNodes(nodes, 'TB'))).toEqual([]);
    expect(findOrgNodeOverlaps(layoutOrgChartNodes(nodes, 'LR'))).toEqual([]);
  });

  it('detecta ciclos al reasignar superior', () => {
    const nodes = [unit('a', 'UO-01', null), unit('b', 'UO-02', 'a'), unit('c', 'UO-03', 'b')];
    expect(wouldCreateCycle(nodes, 'a', 'a')).toBe(true);
    expect(wouldCreateCycle(nodes, 'a', 'c')).toBe(true);
    expect(wouldCreateCycle(nodes, 'c', 'a')).toBe(false);
    expect(wouldCreateCycle(nodes, 'b', null)).toBe(false);
  });

  it('genera códigos correlativos por prefijo tomando mayor existente + 1', () => {
    const nodes = [unit('a', 'UO-01', null), unit('b', 'UO-03', 'a'), unit('s', 'STF-02', 'a', true)];
    expect(nextOrgUnitCode(nodes, 'DEPARTMENT')).toBe('UO-04');
    expect(nextOrgUnitCode(nodes, 'STAFF', true)).toBe('STF-03');
    expect(nextOrgUnitCode(nodes, 'POSITION')).toBe('CRG-01');
  });

  it('construye organigrama desde Catálogo de Unidades reconstruyendo jerarquía por parentUnit', () => {
    const catalog: OrganizationUnitCatalogItem[] = [
      {
        id: '1',
        code: 'UO-001',
        name: 'Dirección General',
        parentUnit: 'Secretaría',
        headName: 'Juan Pérez',
        colorHex: '#0284C7',
        description: '',
        isActive: true,
        createdAt: '',
        updatedAt: ''
      },
      {
        id: '2',
        code: 'UO-002',
        name: 'Mesa de Entradas',
        parentUnit: 'Dirección General',
        headName: 'Ana Gómez',
        colorHex: '#10B981',
        description: '',
        isActive: true,
        createdAt: '',
        updatedAt: ''
      }
    ];
    const built = buildOrgChartTemplateNodes('catalog', catalog);
    expect(built).toHaveLength(2);
    expect(built[1].parentId).toBe(built[0].id);
    expect(findOrgNodeOverlaps(built)).toEqual([]);
  });

  it('valida nombres obligatorios, códigos únicos, contadores sin reutilización y reglas estructurales (PST-134)', () => {
    const nodes: OrgChartNode[] = [
      { ...unit('r1', 'UO-01', null), unitKind: 'OFFICE' },
      { ...unit('r2', 'UO-05', null), unitKind: 'EXECUTIVE' },
      { ...unit('d1', 'UO-05', 'r1'), name: '   ', unitKind: 'DEPARTMENT' },
      unit('stf', 'STF-01', 'r2', true),
      { ...unit('pos', 'CRG-01', 'r2'), unitKind: 'POSITION', holderName: 'F. Martínez', roleTitle: 'Empleado' }
    ];

    const validation = validateOrgChartUnits(nodes);
    expect(validation.emptyNameIds).toContain('d1');
    expect(validation.duplicateCodeIds).toEqual(expect.arrayContaining(['r2', 'd1']));

    // Contadores preservados impiden reutilizar UO-02 aunque no esté en nodes
    const counters = seedCodeCounters(nodes, { UO: 7 });
    expect(nextOrgUnitCode(nodes, 'DEPARTMENT', false, counters)).toBe('UO-08');

    // A2: Staff admite subordinados (Puesto/Cargo sigue bloqueado) + etiqueta enriquecida
    expect(canBeParentUnit(nodes[3])).toBe(true);
    expect(canBeParentUnit(nodes[4])).toBe(false);
    expect(canBeParentUnit(nodes[0])).toBe(true);
    expect(formatParentOptionLabel(nodes[4])).toBe('CRG-01 — pos · F. Martínez (Empleado)');

    // Avisos no bloqueantes: múltiples raíces y jerarquía invertida
    const warnings = getOrgChartStructureWarnings(nodes);
    expect(warnings.some((w) => w.code === 'MULTI_ROOT')).toBe(true);
    expect(warnings.some((w) => w.code === 'HIERARCHY_ORDER')).toBe(true);

    // Prevención de ciclos entre organigramas A -> B -> A
    const chartMap: Record<string, OrgChartNode[]> = {
      A: [{ ...unit('a1', 'UO-01', null), linkedOrgChartId: 'B' }],
      B: [{ ...unit('b1', 'UO-01', null), linkedOrgChartId: 'C' }],
      C: [unit('c1', 'UO-01', null)]
    };
    expect(wouldCreateOrgChartCycle('A', 'A', chartMap)).toBe(true);
    expect(wouldCreateOrgChartCycle('C', 'A', chartMap)).toBe(true);
    expect(wouldCreateOrgChartCycle('A', 'C', chartMap)).toBe(false);
  });

  it('A2: STF-01 conserva su posición lateral y ubica dos subordinados sin superposición en TB y LR', () => {
    const withoutKids: OrgChartNode[] = [
      unit('root', 'UO-01', null),
      unit('stf', 'STF-01', 'root', true),
      unit('d1', 'UO-02', 'root')
    ];
    const baselineTB = layoutOrgChartNodes(withoutKids, 'TB');

    const withKids: OrgChartNode[] = [
      unit('root', 'UO-01', null),
      unit('stf', 'STF-01', 'root', true),
      unit('stf_sub1', 'UO-05', 'stf', false),
      unit('stf_sub2', 'UO-06', 'stf', false),
      unit('d1', 'UO-02', 'root'),
      unit('d2', 'UO-03', 'root')
    ];

    const tb = layoutOrgChartNodes(withKids, 'TB');
    expect(findOrgNodeOverlaps(tb)).toEqual([]);
    const tbMap = new Map(tb.map((n) => [n.id, n.position]));
    expect(tbMap.get('stf')!.x).toBeGreaterThanOrEqual(tbMap.get('root')!.x + 240);
    expect(tbMap.get('stf_sub1')!.y).toBeGreaterThan(tbMap.get('stf')!.y + 124);
    expect(tbMap.get('stf_sub2')!.y).toBeGreaterThan(tbMap.get('stf')!.y + 124);
    expect(tbMap.get('d1')!.y).toBeGreaterThan(tbMap.get('stf_sub1')!.y + 124);
    expect(getOrgChartStructureWarnings(withKids).some((w) => w.code === 'STAFF_WITH_CHILDREN')).toBe(false);

    // Regresion Cero: sin hijos en Staff, el layout no cambia
    expect(findOrgNodeOverlaps(baselineTB)).toEqual([]);

    const lr = layoutOrgChartNodes(withKids, 'LR');
    expect(findOrgNodeOverlaps(lr)).toEqual([]);
    const lrMap = new Map(lr.map((n) => [n.id, n.position]));
    expect(lrMap.get('stf')!.y).toBeGreaterThanOrEqual(lrMap.get('root')!.y + 124);
    expect(lrMap.get('stf_sub1')!.x).toBeGreaterThanOrEqual(lrMap.get('stf')!.x + 240);
    expect(lrMap.get('d1')!.x).toBeGreaterThanOrEqual(lrMap.get('stf_sub1')!.x + 240);
  });

  it('A12: genera plantilla de empresa sin términos estatales y conserva intacta la plantilla pública', () => {
    const companyNodes = buildOrgChartTemplateNodes('company', [], 'Gerencia General');
    expect(companyNodes.length).toBe(5);
    expect(findOrgNodeOverlaps(companyNodes)).toEqual([]);
    const allCompanyText = companyNodes
      .map((n) => `${n.name} ${n.roleTitle || ''} ${n.description || ''}`)
      .join(' ')
      .toLowerCase();
    expect(allCompanyText).not.toContain('mesa de entradas');
    expect(allCompanyText).not.toContain('trámite');
    expect(allCompanyText).not.toContain('resoluci');

    const publicNodes = buildOrgChartTemplateNodes('standard', [], 'Dirección General');
    const allPublicText = publicNodes.map((n) => `${n.name} ${n.description || ''}`).join(' ').toLowerCase();
    expect(allPublicText).toContain('mesa de entradas');
    expect(allPublicText).toContain('resoluciones');
  });

  it('U7 & U10: propone el nivel jerárquico inmediato inferior sin avisos y preselecciona reasignar al eliminar con dependientes', () => {
    expect(getNextSubordinateUnitKind('EXECUTIVE')).toBe('MANAGEMENT');
    expect(getNextSubordinateUnitKind('MANAGEMENT')).toBe('DEPARTMENT');
    expect(getNextSubordinateUnitKind('DEPARTMENT')).toBe('OFFICE');
    expect(getNextSubordinateUnitKind('OFFICE')).toBe('POSITION');
    expect(getNextSubordinateUnitKind('STAFF')).toBe('DEPARTMENT');

    const chain: OrgChartNode[] = [
      { id: '1', code: 'UO-01', name: 'Dir', unitKind: 'EXECUTIVE', parentId: null, position: { x: 0, y: 0 } },
      { id: '2', code: 'UO-02', name: 'Ger', unitKind: getNextSubordinateUnitKind('EXECUTIVE'), parentId: '1', position: { x: 0, y: 0 } },
      { id: '3', code: 'UO-03', name: 'Área', unitKind: getNextSubordinateUnitKind('MANAGEMENT'), parentId: '2', position: { x: 0, y: 0 } },
      { id: '4', code: 'UO-04', name: 'Ofi', unitKind: getNextSubordinateUnitKind('DEPARTMENT'), parentId: '3', position: { x: 0, y: 0 } },
      { id: '5', code: 'CRG-01', name: 'Puesto', unitKind: getNextSubordinateUnitKind('OFFICE'), parentId: '4', position: { x: 0, y: 0 } }
    ];
    expect(getOrgChartStructureWarnings(chain)).toEqual([]);

    expect(getDefaultOrgDeleteMode(true)).toBe('reassign');
    expect(getDefaultOrgDeleteMode(false)).toBe('subtree');
  });
});
