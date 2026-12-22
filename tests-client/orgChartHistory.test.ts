import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_ORG_HISTORY, createOrgSnapshot, pushOrgHistory } from '../src/services/orgChartHistory';
import { formatOrgDateTime24h, type OrgChartFile } from '../src/types/orgChart';

const { getMock } = vi.hoisted(() => ({
  getMock: vi.fn()
}));

vi.mock('../src/services/orgChartService', () => ({
  OrgChartService: {
    list: vi.fn(async () => []),
    get: getMock,
    create: vi.fn(),
    save: vi.fn(async (_id: string, chart: OrgChartFile) => ({
      id: chart.id,
      code: chart.code,
      orgChart: { ...chart, updatedAt: '2026-12-09T12:00:00.000Z' }
    })),
    duplicate: vi.fn(),
    remove: vi.fn(),
    listMembers: vi.fn(),
    setMemberPermission: vi.fn(),
    removeMember: vi.fn(),
    listLinkedProjects: vi.fn(async () => []),
    listRevisions: vi.fn(async () => []),
    createRevision: vi.fn(),
    restoreRevision: vi.fn()
  }
}));

vi.mock('../src/store/useUiStore', () => ({
  useUiStore: {
    getState: () => ({
      showNotification: vi.fn()
    })
  }
}));

import { useOrgChartStore } from '../src/store/useOrgChartStore';

function makeChart(): OrgChartFile {
  return {
    schemaVersion: '1.0.0',
    id: 'chart-1',
    code: 'ORG-0001',
    title: 'Organigrama QA',
    organizationName: 'Organización Test',
    scopeUnit: 'General',
    layoutDirection: 'TB',
    version: '1.0',
    status: 'DRAFT',
    authorName: 'QA',
    codeCounters: { UO: 1, STF: 0, CRG: 0 },
    createdAt: '2026-12-09T10:00:00.000Z',
    updatedAt: '2026-12-09T10:00:00.000Z',
    nodes: [
      {
        id: 'org_root',
        code: 'UO-01',
        name: 'Dirección General',
        roleTitle: 'Director/a',
        holderName: 'R. Jabase',
        unitKind: 'EXECUTIVE',
        parentId: null,
        colorHex: '#0284C7',
        position: { x: 0, y: 0 }
      }
    ]
  };
}

describe('Historial Undo/Redo y Reglas de Store en Organigramas (PST-134)', () => {
  beforeEach(() => {
    const initial = makeChart();
    useOrgChartStore.setState({
      currentOrgChart: initial,
      nodesCacheByChartId: { [initial.id]: initial.nodes },
      currentPermission: 'EDITOR',
      isOwner: true,
      selectedNodeId: 'org_root',
      pendingDeleteNodeId: null,
      past: [],
      future: [],
      canUndo: false,
      canRedo: false,
      hasUnsavedChanges: false
    });
  });

  it('conserva al menos 50 pasos clonados de forma inmutable en orgChartHistory', () => {
    let history: ReturnType<typeof pushOrgHistory> = [];
    const base = makeChart();
    for (let i = 1; i <= 55; i++) {
      history = pushOrgHistory(history, createOrgSnapshot({ ...base, title: `Paso ${i}` }, `Paso ${i}`));
    }
    expect(history).toHaveLength(MAX_ORG_HISTORY);
    expect(MAX_ORG_HISTORY).toBeGreaterThanOrEqual(50);
    expect(history[0].chart.title).toBe('Paso 6');
    expect(history[history.length - 1].chart.title).toBe('Paso 55');
  });

  it('cubre crear, editar, mover, reparentar, eliminar, orientación y no pierde undo tras guardar', async () => {
    const store = useOrgChartStore.getState();

    // 1. Crear unidad subordinada UO-02 y Staff STF-01 (con cargo "Asesor/a")
    const deptId = store.addUnitNode('org_root', 'DEPARTMENT', false);
    expect(deptId).toBeTruthy();
    const dept = useOrgChartStore.getState().currentOrgChart!.nodes.find((n) => n.id === deptId);
    expect(dept?.code).toBe('UO-02');

    const staffId = useOrgChartStore.getState().addUnitNode('org_root', 'STAFF', true);
    expect(staffId).toBeTruthy();
    const staff = useOrgChartStore.getState().currentOrgChart!.nodes.find((n) => n.id === staffId);
    expect(staff?.code).toBe('STF-01');
    expect(staff?.roleTitle).toBe('Asesor/a');

    // Regla A2: Puesto/Cargo no puede tener subordinados ni usarse como superior; Staff sí puede
    const posId = useOrgChartStore.getState().addUnitNode('org_root', 'POSITION', false);
    expect(posId).toBeTruthy();
    expect(useOrgChartStore.getState().addUnitNode(posId!, 'DEPARTMENT', false)).toBeNull();
    expect(useOrgChartStore.getState().reparentUnitNode(dept!.id, posId!)).toBe(false);
    expect(useOrgChartStore.getState().reparentUnitNode(dept!.id, staff!.id)).toBe(true);
    expect(useOrgChartStore.getState().reparentUnitNode(dept!.id, 'org_root')).toBe(true);

    // 2. Editar, mover, cambiar orientación
    useOrgChartStore.getState().updateUnitNode(dept!.id, { name: 'Gerencia de Datos' }, 'edit-dept');
    useOrgChartStore.getState().moveUnitPosition(dept!.id, { x: 420, y: 260 }, true);
    useOrgChartStore.getState().applyAutoLayout('LR');
    expect(useOrgChartStore.getState().currentOrgChart!.layoutDirection).toBe('LR');

    // 3. Guardado automático NO debe limpiar historial de Undo
    const saved = await useOrgChartStore.getState().saveCurrentOrgChart();
    expect(saved).toBe(true);
    expect(useOrgChartStore.getState().canUndo).toBe(true);

    // 4. Eliminar rama/nodo SIEMPRE deja selectedNodeId en null y no reutiliza UO-02
    useOrgChartStore.getState().selectNode(dept!.id);
    useOrgChartStore.getState().deleteUnitNode(dept!.id, 'subtree');
    expect(useOrgChartStore.getState().selectedNodeId).toBeNull();
    expect(useOrgChartStore.getState().currentOrgChart!.nodes.some((n) => n.id === dept!.id)).toBe(false);

    const nextDeptId = useOrgChartStore.getState().addUnitNode('org_root', 'DEPARTMENT', false);
    const nextDept = useOrgChartStore.getState().currentOrgChart!.nodes.find((n) => n.id === nextDeptId);
    expect(nextDept?.code).toBe('UO-03');

    // 5. Deshacer recupera el estado previo paso a paso
    expect(useOrgChartStore.getState().undo()).toBe(true); // quita UO-03
    expect(useOrgChartStore.getState().undo()).toBe(true); // restaura UO-02 eliminada
    expect(useOrgChartStore.getState().currentOrgChart!.nodes.some((n) => n.id === dept!.id)).toBe(true);
    expect(useOrgChartStore.getState().redo()).toBe(true); // vuelve a eliminar UO-02
  });

  it('conserva posiciones manuales por orientación (TB ↔ LR reversible) y dispara fitViewNonce (PST-135)', () => {
    const store = useOrgChartStore.getState();
    const deptId = store.addUnitNode('org_root', 'DEPARTMENT', false)!;
    useOrgChartStore.getState().moveUnitPosition(deptId, { x: 515, y: 333 }, true);
    const beforeSwitch = useOrgChartStore.getState().currentOrgChart!.nodes.find((n) => n.id === deptId)!.position;
    expect(beforeSwitch).toEqual({ x: 515, y: 333 });

    const nonce0 = useOrgChartStore.getState().fitViewNonce;
    useOrgChartStore.getState().applyAutoLayout('LR');
    expect(useOrgChartStore.getState().currentOrgChart!.layoutDirection).toBe('LR');
    expect(useOrgChartStore.getState().fitViewNonce).toBeGreaterThan(nonce0);

    // Al volver a Vertical (TB), debe restaurar exactamente la posición manual previa
    useOrgChartStore.getState().applyAutoLayout('TB');
    expect(useOrgChartStore.getState().currentOrgChart!.layoutDirection).toBe('TB');
    const restored = useOrgChartStore.getState().currentOrgChart!.nodes.find((n) => n.id === deptId)!.position;
    expect(restored).toEqual({ x: 515, y: 333 });

    // Nueva Raíz también solicita fitView
    const nonceBeforeRoot = useOrgChartStore.getState().fitViewNonce;
    useOrgChartStore.getState().addUnitNode(null, 'EXECUTIVE', false);
    expect(useOrgChartStore.getState().fitViewNonce).toBeGreaterThan(nonceBeforeRoot);
  });

  it('al abrir no autoselecciona raíz, gestiona breadcrumbs de sub-organigramas y centra nodo por búsqueda (PST-137)', async () => {
    const parentChart = makeChart();
    const subChart: OrgChartFile = {
      ...makeChart(),
      id: 'chart-2',
      code: 'ORG-0002',
      title: 'Sub-organigrama Datos',
      nodes: [
        {
          id: 'sub_root',
          code: 'UO-01',
          name: 'Dirección de Datos',
          unitKind: 'EXECUTIVE',
          parentId: null,
          position: { x: 0, y: 0 }
        },
        {
          id: 'sub_child',
          code: 'UO-02',
          name: 'Oficina de Calidad',
          unitKind: 'OFFICE',
          parentId: 'sub_root',
          position: { x: 0, y: 180 }
        }
      ]
    };

    getMock.mockImplementation(async (id: string) => ({
      orgChart: id === 'chart-2' ? subChart : parentChart,
      access: { permission: 'APPROVER', isOwner: true, ownerUserId: 'u1' }
    }));

    // 1. Abrir organigrama principal: nunca autoselecciona la raíz
    await useOrgChartStore.getState().openOrgChart('chart-1');
    expect(useOrgChartStore.getState().selectedNodeId).toBeNull();
    expect(useOrgChartStore.getState().orgBreadcrumbs).toHaveLength(1);

    // 2. Navegar a sub-organigrama vía unidad UO-01 -> agrega breadcrumb y deja selectedNodeId null
    await useOrgChartStore.getState().openOrgChart('chart-2', {
      viaUnit: { code: 'UO-01', name: 'Dirección General' }
    });
    expect(useOrgChartStore.getState().selectedNodeId).toBeNull();
    expect(useOrgChartStore.getState().orgBreadcrumbs).toHaveLength(2);
    expect(useOrgChartStore.getState().orgBreadcrumbs[1].viaUnitCode).toBe('UO-01');

    // 3. Volver al origen via breadcrumb
    await useOrgChartStore.getState().navigateBackOrgChart();
    expect(useOrgChartStore.getState().currentOrgChart?.id).toBe('chart-1');
    expect(useOrgChartStore.getState().orgBreadcrumbs).toHaveLength(1);

    // 4. Abrir directo a un nodo encontrado por búsqueda global (focusNodeId)
    await useOrgChartStore.getState().openOrgChart('chart-2', { focusNodeId: 'sub_child' });
    expect(useOrgChartStore.getState().selectedNodeId).toBe('sub_child');
    expect(useOrgChartStore.getState().centerNodeId).toBe('sub_child');

    // 5. Formato 24 h sin am/pm
    const formatted = formatOrgDateTime24h('2026-12-09T17:45:00.000Z');
    expect(formatted).toMatch(/\d{2}:\d{2}/);
    expect(formatted.toLowerCase()).not.toContain('p.');
  });
});
