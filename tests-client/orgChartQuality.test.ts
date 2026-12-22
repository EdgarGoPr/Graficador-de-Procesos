import { describe, expect, it } from 'vitest';
import { auditOrgChartQuality, levenshteinDistance } from '../src/services/orgChartQuality';
import type { OrgChartNode } from '../src/types/orgChart';

describe('Validador de Calidad de Datos en Organigramas (PST-137)', () => {
  it('detecta titular/dotación faltante, espacios extra, duplicados, ortografía en cargos, jerarquía invertida y múltiples raíces sin marcar Staff con hijos como error (A2)', () => {
    const nodes: OrgChartNode[] = [
      {
        id: 'r1',
        code: 'UO-01',
        name: 'Dirección General',
        holderName: 'F. Martínez',
        roleTitle: 'Direcion General',
        unitKind: 'DEPARTMENT',
        headcount: 10,
        parentId: null,
        position: { x: 0, y: 0 }
      },
      {
        id: 'r2',
        code: 'UO-02',
        name: '  Dirección   General ',
        holderName: '',
        roleTitle: 'Administracion',
        unitKind: 'EXECUTIVE',
        headcount: 0,
        parentId: null,
        position: { x: 300, y: 0 }
      },
      {
        id: 'stf',
        code: 'STF-01',
        name: 'Asesoría Legal',
        holderName: 'Dra. López',
        roleTitle: 'Asesoría',
        unitKind: 'STAFF',
        isStaff: true,
        parentId: 'r1',
        position: { x: 300, y: 120 }
      },
      {
        id: 'sub_bad',
        code: 'UO-03',
        name: 'Oficina Subordinada a Staff',
        holderName: 'Juan Pérez',
        roleTitle: 'Jefatura',
        unitKind: 'MANAGEMENT',
        headcount: 4,
        parentId: 'stf',
        position: { x: 300, y: 260 }
      },
      {
        id: 'inv',
        code: 'UO-04',
        name: 'Gerencia bajo Depto',
        holderName: 'Ana Gómez',
        roleTitle: 'Gerencia',
        unitKind: 'MANAGEMENT',
        headcount: 5,
        parentId: 'r1',
        position: { x: 0, y: 200 }
      }
    ];

    const report = auditOrgChartQuality(nodes);
    const titles = report.findings.map((f) => `${f.title} | ${f.detail}`);

    expect(report.counts.error).toBe(0);
    expect(report.counts.warning).toBeGreaterThanOrEqual(4);
    expect(report.counts.info).toBeGreaterThanOrEqual(1);

    expect(titles.some((t) => t.includes('Más de una unidad raíz'))).toBe(true);
    expect(titles.some((t) => t.includes('Staff con subordinados'))).toBe(false);
    expect(titles.some((t) => t.includes('Niveles jerárquicos desordenados'))).toBe(true);
    expect(titles.some((t) => t.includes('Nombre de unidad duplicado'))).toBe(true);
    expect(titles.some((t) => t.includes('Espacios innecesarios'))).toBe(true);
    expect(titles.some((t) => t.includes('Falta titular y dotación'))).toBe(true);
    expect(titles.some((t) => t.includes('«Dirección»'))).toBe(true);
    expect(titles.some((t) => t.includes('«Administración»'))).toBe(true);
  });

  it('devuelve 0 hallazgos en un organigrama limpio y bien estructurado', () => {
    const clean: OrgChartNode[] = [
      {
        id: 'root',
        code: 'UO-01',
        name: 'Dirección General',
        holderName: 'R. Jabase',
        roleTitle: 'Director General',
        unitKind: 'EXECUTIVE',
        headcount: 2,
        parentId: null,
        position: { x: 0, y: 0 }
      },
      {
        id: 'area',
        code: 'UO-02',
        name: 'Gerencia de Infraestructura',
        holderName: 'L. Díaz',
        roleTitle: 'Gerente de Tecnología',
        unitKind: 'MANAGEMENT',
        headcount: 12,
        parentId: 'root',
        position: { x: 0, y: 180 }
      }
    ];

    const report = auditOrgChartQuality(clean);
    expect(report.findings).toEqual([]);
    expect(report.counts).toEqual({ error: 0, warning: 0, info: 0 });
  });

  it('detecta errores de tipeo en cargos y unidades por diccionario y distancia de Levenshtein (PST-139)', () => {
    expect(levenshteinDistance('Empelado', 'Empleado')).toBe(2);

    const nodes: OrgChartNode[] = [
      {
        id: 'r1',
        code: 'UO-01',
        name: 'Dirección de Sistemas',
        holderName: 'A. Pérez',
        roleTitle: 'Empleado',
        unitKind: 'EXECUTIVE',
        headcount: 1,
        parentId: null,
        position: { x: 0, y: 0 }
      },
      {
        id: 'n2',
        code: 'UO-02',
        name: 'Oficina de Calidad',
        holderName: 'B. Díaz',
        roleTitle: 'Empleado',
        unitKind: 'OFFICE',
        headcount: 2,
        parentId: 'r1',
        position: { x: 0, y: 160 }
      },
      {
        id: 'n3',
        code: 'CRG-01',
        name: 'Oficina de Sistemas',
        holderName: 'C. López',
        roleTitle: 'Operadorr',
        unitKind: 'POSITION',
        headcount: 1,
        parentId: 'n2',
        position: { x: 0, y: 320 }
      },
      {
        id: 'n4',
        code: 'CRG-02',
        name: 'Mesa de Sistemass',
        holderName: 'D. Ruiz',
        roleTitle: 'Operador',
        unitKind: 'POSITION',
        headcount: 1,
        parentId: 'n2',
        position: { x: 260, y: 320 }
      },
      {
        id: 'n5',
        code: 'CRG-03',
        name: 'Oficina Desarollo',
        holderName: 'E. Sosa',
        roleTitle: 'Empelado',
        unitKind: 'POSITION',
        headcount: 1,
        parentId: 'n2',
        position: { x: 520, y: 320 }
      },
      {
        id: 'n6',
        code: 'CRG-04',
        name: 'Puesto Base',
        holderName: 'F. Vera',
        roleTitle: 'Operador',
        unitKind: 'POSITION',
        headcount: 1,
        parentId: 'n2',
        position: { x: 780, y: 320 }
      }
    ];

    const report = auditOrgChartQuality(nodes);
    const messages = report.findings.map((f) => `${f.title} | ${f.detail}`);
    expect(messages.some((m) => m.includes('Empelado') && m.includes('Empleado'))).toBe(true);
    expect(messages.some((m) => m.includes('Operadorr') && m.includes('Operador'))).toBe(true);
    expect(messages.some((m) => m.includes('Desarollo') && m.includes('Desarrollo'))).toBe(true);
  });
});
