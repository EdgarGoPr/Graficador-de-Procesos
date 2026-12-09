import { describe, expect, it } from 'vitest';
import {
  buildOrgChartTemplateNodes,
  findOrgNodeOverlaps,
  layoutOrgChartNodes,
  nextOrgUnitCode,
  wouldCreateCycle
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
    // Staff debajo de root pero arriba de sus hijos regulares
    const tbMap = new Map(tb.map((n) => [n.id, n.position]));
    expect(tbMap.get('staff_1')!.y).toBeGreaterThan(tbMap.get('root')!.y);
    expect(tbMap.get('d1')!.y).toBeGreaterThan(tbMap.get('staff_1')!.y);

    const lr = layoutOrgChartNodes(nodes, 'LR');
    expect(findOrgNodeOverlaps(lr)).toEqual([]);
    const lrMap = new Map(lr.map((n) => [n.id, n.position]));
    expect(lrMap.get('staff_1')!.x).toBeGreaterThan(lrMap.get('root')!.x);
    expect(lrMap.get('d1')!.x).toBeGreaterThan(lrMap.get('staff_1')!.x);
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
});
