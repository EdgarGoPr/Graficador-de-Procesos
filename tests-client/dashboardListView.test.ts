import { describe, expect, it } from 'vitest';
import {
  computeFloatingMenuPosition,
  formatLeadTimeCompact,
  formatListDateLong,
  formatListDateOnly,
  formatListDateShort,
  getAriaSortValue,
  ORGCHARTS_VIEW_MODE_STORAGE_KEY,
  PROJECTS_VIEW_MODE_STORAGE_KEY,
  readViewModePreference,
  sortOrgCharts,
  sortProcessGroups,
  toggleSortState,
  writeViewModePreference
} from '../src/utils/dashboardListView';
import type { ProcessGroupSummary } from '../src/types/project';
import type { OrgChartSummary } from '../src/types/orgChart';

function makeGroup(overrides: {
  code: string;
  title: string;
  author: string;
  nodeCount: number;
  businessDays?: number;
  hours?: number;
  updatedAt: string;
}): ProcessGroupSummary {
  const latest = {
    fileName: `${overrides.code.toLowerCase()}.json`,
    documentTitle: overrides.title,
    documentCode: overrides.code,
    version: '1.0',
    authorName: overrides.author,
    organizationUnit: 'Gerencia',
    updatedAt: overrides.updatedAt,
    nodeCount: overrides.nodeCount,
    totalLeadTimeBusinessDays: overrides.businessDays ?? 0,
    totalLeadTimeHours: overrides.hours ?? 0,
    riskCount: 1,
    checkpointCount: 2,
    status: 'DRAFT' as const
  };
  return {
    groupKey: overrides.code,
    documentTitle: overrides.title,
    documentCode: overrides.code,
    organizationUnit: 'Gerencia',
    authorName: overrides.author,
    latestVersion: latest,
    versions: [latest],
    versionCount: 1
  };
}

function makeOrg(overrides: {
  code: string;
  title: string;
  status: OrgChartSummary['status'];
  nodeCount: number;
}): OrgChartSummary {
  return {
    id: overrides.code,
    code: overrides.code,
    title: overrides.title,
    organizationName: 'Metalúrgica Andina S.A.',
    scopeUnit: 'General',
    version: '1.0',
    status: overrides.status,
    authorName: 'Ana',
    layoutDirection: 'TB',
    nodeCount: overrides.nodeCount,
    updatedAt: '2026-12-24T12:00:00.000Z',
    isOwner: true,
    myPermission: 'EDITOR'
  };
}

describe('Vista de Lista en Proyectos y Organigramas (Entrega 1 · PST-195)', () => {
  it('recuerda la preferencia en localStorage por sección y vuelve a Tarjetas si localStorage falla', () => {
    const map = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      }
    };

    // Por defecto: Tarjetas
    expect(readViewModePreference(PROJECTS_VIEW_MODE_STORAGE_KEY, fakeStorage)).toBe('cards');
    expect(readViewModePreference(ORGCHARTS_VIEW_MODE_STORAGE_KEY, fakeStorage)).toBe('cards');

    // Secciones independientes
    writeViewModePreference(PROJECTS_VIEW_MODE_STORAGE_KEY, 'list', fakeStorage);
    expect(readViewModePreference(PROJECTS_VIEW_MODE_STORAGE_KEY, fakeStorage)).toBe('list');
    expect(readViewModePreference(ORGCHARTS_VIEW_MODE_STORAGE_KEY, fakeStorage)).toBe('cards');

    // Valor corrupto -> cards
    map.set(ORGCHARTS_VIEW_MODE_STORAGE_KEY, 'invalido');
    expect(readViewModePreference(ORGCHARTS_VIEW_MODE_STORAGE_KEY, fakeStorage)).toBe('cards');

    // localStorage con error -> fallback silencioso sin lanzar excepción
    const brokenStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      }
    };
    expect(readViewModePreference(PROJECTS_VIEW_MODE_STORAGE_KEY, brokenStorage)).toBe('cards');
    expect(() => writeViewModePreference(PROJECTS_VIEW_MODE_STORAGE_KEY, 'list', brokenStorage)).not.toThrow();
  });

  it('ordena Proyectos por código, título, autor, nodos, Lead Time y última modificación manteniendo el orden inicial por defecto', () => {
    const g1 = makeGroup({
      code: 'PRC-0010',
      title: 'Compras',
      author: 'Zulma',
      nodeCount: 21,
      businessDays: 10,
      updatedAt: '2026-12-20T10:00:00.000Z'
    });
    const g2 = makeGroup({
      code: 'PRC-0002',
      title: 'Altas de Personal',
      author: 'Ana',
      nodeCount: 8,
      hours: 4,
      updatedAt: '2026-12-24T10:00:00.000Z'
    });
    const g3 = makeGroup({
      code: 'PRC-0005',
      title: 'No Conformidades',
      author: 'Carlos',
      nodeCount: 11,
      businessDays: 3,
      updatedAt: '2026-12-22T10:00:00.000Z'
    });
    const input = [g1, g2, g3];

    // Orden inicial intacto cuando sort.key es null
    expect(sortProcessGroups(input, { key: null, direction: 'asc' }).map((g) => g.documentCode)).toEqual([
      'PRC-0010',
      'PRC-0002',
      'PRC-0005'
    ]);

    // Código numérico natural
    expect(sortProcessGroups(input, { key: 'code', direction: 'asc' }).map((g) => g.documentCode)).toEqual([
      'PRC-0002',
      'PRC-0005',
      'PRC-0010'
    ]);
    // Título
    expect(sortProcessGroups(input, { key: 'title', direction: 'asc' }).map((g) => g.documentTitle)).toEqual([
      'Altas de Personal',
      'Compras',
      'No Conformidades'
    ]);
    // Autor
    expect(sortProcessGroups(input, { key: 'author', direction: 'desc' }).map((g) => g.authorName)).toEqual([
      'Zulma',
      'Carlos',
      'Ana'
    ]);
    // Nodos
    expect(sortProcessGroups(input, { key: 'nodes', direction: 'asc' }).map((g) => g.latestVersion.nodeCount)).toEqual([
      8, 11, 21
    ]);
    // Lead Time (4h < 3d háb. < 10d háb.)
    expect(
      sortProcessGroups(input, { key: 'leadTime', direction: 'asc' }).map((g) => formatLeadTimeCompact(g.latestVersion))
    ).toEqual(['4h', '3d háb.', '10d háb.']);
    // Última modificación
    expect(sortProcessGroups(input, { key: 'updatedAt', direction: 'desc' }).map((g) => g.documentCode)).toEqual([
      'PRC-0002',
      'PRC-0005',
      'PRC-0010'
    ]);

    // Alternancia de estado y aria-sort
    let s = toggleSortState<{ key: 'code' | 'title'; direction: 'asc' | 'desc' }['key']>(
      { key: null, direction: 'asc' },
      'code'
    );
    expect(s).toEqual({ key: 'code', direction: 'asc' });
    expect(getAriaSortValue(s, 'code')).toBe('ascending');
    expect(getAriaSortValue(s, 'title')).toBe('none');
    s = toggleSortState(s, 'code');
    expect(s).toEqual({ key: 'code', direction: 'desc' });
    expect(getAriaSortValue(s, 'code')).toBe('descending');
  });

  it('ordena Organigramas por código, nombre, estado y unidades conservando exactamente la misma cantidad', () => {
    const o1 = makeOrg({ code: 'ORG-0003', title: 'Metalúrgica Andina', status: 'APPROVED', nodeCount: 8 });
    const o2 = makeOrg({ code: 'ORG-0001', title: 'Administración', status: 'DRAFT', nodeCount: 15 });
    const o3 = makeOrg({ code: 'ORG-0002', title: 'Planta Sur', status: 'EFFECTIVE', nodeCount: 5 });
    const list = [o1, o2, o3];

    expect(sortOrgCharts(list, { key: null, direction: 'asc' })).toHaveLength(3);
    expect(sortOrgCharts(list, { key: 'code', direction: 'asc' }).map((o) => o.code)).toEqual([
      'ORG-0001',
      'ORG-0002',
      'ORG-0003'
    ]);
    expect(sortOrgCharts(list, { key: 'title', direction: 'asc' }).map((o) => o.title)).toEqual([
      'Administración',
      'Metalúrgica Andina',
      'Planta Sur'
    ]);
    expect(sortOrgCharts(list, { key: 'status', direction: 'asc' }).map((o) => o.status)).toEqual([
      'DRAFT',
      'APPROVED',
      'EFFECTIVE'
    ]);
    expect(sortOrgCharts(list, { key: 'units', direction: 'desc' }).map((o) => o.nodeCount)).toEqual([15, 8, 5]);
  });

  it('PST-196: computeFloatingMenuPosition abre hacia arriba en las últimas filas, limita maxHeight si no entra y respeta 8 px de margen', () => {
    // 1) Fila superior a 1149x714 -> abre hacia abajo con margen >= 8 px
    const topRow = computeFloatingMenuPosition({
      anchorRect: { top: 220, bottom: 250, left: 1080, right: 1110 },
      menuWidth: 224,
      menuHeight: 196,
      viewportWidth: 1149,
      viewportHeight: 714
    });
    expect(topRow.direction).toBe('down');
    expect(topRow.top).toBe(256);
    expect(topRow.top + 196).toBeLessThanOrEqual(714 - 8);
    expect(topRow.left + 224).toBeLessThanOrEqual(1149 - 8);

    // 2) Última fila a 1149x714 (antes terminaba en y=823) -> abre hacia arriba dentro de pantalla
    const lastRow = computeFloatingMenuPosition({
      anchorRect: { top: 650, bottom: 680, left: 1090, right: 1120 },
      menuWidth: 224,
      menuHeight: 196,
      viewportWidth: 1149,
      viewportHeight: 714
    });
    expect(lastRow.direction).toBe('up');
    expect(lastRow.top).toBe(650 - 6 - 196);
    expect(lastRow.top).toBeGreaterThanOrEqual(8);
    expect(lastRow.top + 196).toBeLessThanOrEqual(714 - 8);
    expect(lastRow.left).toBeGreaterThanOrEqual(8);
    expect(lastRow.left + 224).toBeLessThanOrEqual(1149 - 8);

    // 3) Pantalla muy baja donde no entra completo ni arriba ni abajo -> limita maxHeight con margen 8 px
    const cramped = computeFloatingMenuPosition({
      anchorRect: { top: 150, bottom: 180, left: 330, right: 374 },
      menuWidth: 224,
      menuHeight: 260,
      viewportWidth: 390,
      viewportHeight: 320
    });
    expect(cramped.top).toBeGreaterThanOrEqual(8);
    expect(cramped.top + Math.min(260, cramped.maxHeight)).toBeLessThanOrEqual(320 - 8);
    expect(cramped.maxHeight).toBeLessThan(260);
    expect(cramped.left).toBeGreaterThanOrEqual(8);
    expect(cramped.left + 224).toBeLessThanOrEqual(390 - 8);
  });

  it('PST-196: formatListDateShort devuelve DD/MM/AA HH:mm completo y formatListDateLong conserva la fecha extensa', () => {
    const sampleIso = '2026-12-24T18:44:00';
    expect(formatListDateShort(sampleIso)).toBe('24/12/26 18:44');
    expect(formatListDateOnly(sampleIso)).toBe('24/12/26');
    expect(formatListDateLong(sampleIso)).toContain('2026');
    expect(formatListDateShort('fecha-invalida')).toBe('—');
    expect(formatListDateOnly('fecha-invalida')).toBe('—');
  });

  it('PST-197: en CUALQUIER fila visible (arriba, medio y abajo) en 1149x714 y 390x844, el menú queda a >= 8 px de todos los bordes y nunca tapa su botón', () => {
    const viewports = [
      { w: 1149, h: 714, btnLeft: 1082, btnRight: 1110, btnHeight: 28, menuWidth: 224, menuHeight: 196 },
      { w: 390, h: 844, btnLeft: 324, btnRight: 368, btnHeight: 44, menuWidth: 224, menuHeight: 196 }
    ];

    for (const vp of viewports) {
      // Barrido exhaustivo cada 17 px desde arriba hasta abajo del viewport (incluyendo y=495..523 de PRC-5353)
      for (let btnTop = 60; btnTop <= vp.h - vp.btnHeight - 8; btnTop += 17) {
        const anchorRect = {
          top: btnTop,
          bottom: btnTop + vp.btnHeight,
          left: vp.btnLeft,
          right: vp.btnRight
        };
        const p = computeFloatingMenuPosition({
          anchorRect,
          menuWidth: vp.menuWidth,
          menuHeight: vp.menuHeight,
          viewportWidth: vp.w,
          viewportHeight: vp.h
        });
        const renderedHeight = Math.min(vp.menuHeight, p.maxHeight);
        // Margen >= 8 px con todos los bordes
        expect(p.top).toBeGreaterThanOrEqual(8);
        expect(p.top + renderedHeight).toBeLessThanOrEqual(vp.h - 8);
        expect(p.left).toBeGreaterThanOrEqual(8);
        expect(p.left + vp.menuWidth).toBeLessThanOrEqual(vp.w - 8);
        // Nunca tapa el botón disparador (respeta separación de 6 px)
        if (p.direction === 'down') {
          expect(p.top).toBeGreaterThanOrEqual(anchorRect.bottom + 6);
        } else {
          expect(p.top + renderedHeight).toBeLessThanOrEqual(anchorRect.top - 6);
        }
      }
    }
  });
});
