import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Position, type Edge, type Node } from '@xyflow/react';

const { showNotificationMock } = vi.hoisted(() => ({
  showNotificationMock: vi.fn()
}));

vi.mock('../src/store/useUiStore', () => ({
  useUiStore: {
    getState: () => ({
      showNotification: showNotificationMock
    })
  }
}));

import {
  clearCustomEdgeTrajectories,
  clearProjectCustomEdgeTrajectories,
  distributeControlPointsOnPath,
  insertOrPickControlPointAt,
  migrateProjectEdgeControlPoints,
  resolveEdgeControlPoints,
  resolveEdgeRoutingMode,
  toRelativeControlPoints
} from '../src/utils/edgeControlPoints';
import { getPointOnSvgPath, getSmartEdgePath } from '../src/utils/smartRouting';
import { autoLayoutProcessCanvas } from '../src/utils/layoutGeometry';
import { useCanvasStore, validateBpmnConnection } from '../src/store/useCanvasStore';
import { useProjectStore } from '../src/store/useProjectStore';
import { useAuthStore } from '../src/store/useAuthStore';
import type { BpmnNodeData, SequenceFlowData } from '../src/types/process';
import type { ProcessProjectFile } from '../src/types/project';

function makeNode(
  id: string,
  type: BpmnNodeData['nodeType'],
  x: number,
  y: number,
  laneId = 'lane_1'
): Node<BpmnNodeData> {
  return {
    id,
    type,
    position: { x, y },
    width: type === 'StartEvent' || type === 'EndEvent' ? 96 : 210,
    height: type === 'StartEvent' || type === 'EndEvent' ? 96 : 120,
    data: {
      standardId: id,
      title: `Título ${id}`,
      description: '',
      nodeType: type,
      laneId,
      laneName: 'Operaciones',
      roleName: 'Analista',
      itSystem: 'GDE',
      legalFramework: '',
      inputs: [],
      outputs: [],
      operationalRisks: []
    }
  };
}

function makeProject(): ProcessProjectFile {
  const n1 = makeNode('n1', 'StartEvent', 120, 40);
  const n2 = makeNode('n2', 'UserTask', 420, 40);
  const n3 = makeNode('n3', 'EndEvent', 760, 40);
  return {
    schemaVersion: '1.0.0',
    fileName: 'proc.json',
    projectId: 'proj-1',
    defaultRoutingMode: 'ORTHOGONAL',
    documentControl: {
      documentTitle: 'Proceso de Prueba',
      documentCode: 'PRC-0001',
      version: '1.0',
      authorName: 'Analista',
      organizationUnit: 'Operaciones',
      processObjective: 'Objetivo',
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
      status: 'DRAFT',
      legalNormativeBasis: [],
      revisionHistory: []
    },
    pools: [
      {
        id: 'pool_1',
        name: 'Pool',
        organization: 'Org',
        lanes: [{ id: 'lane_1', name: 'Operaciones', role: 'Analista' }]
      }
    ],
    nodes: [n1, n2, n3],
    edges: [
      {
        id: 'e12',
        source: 'n1',
        target: 'n2',
        type: 'sequenceFlow',
        data: {
          id: 'e12',
          source: 'n1',
          target: 'n2'
        }
      },
      {
        id: 'e23',
        source: 'n2',
        target: 'n3',
        type: 'sequenceFlow',
        data: {
          id: 'e23',
          source: 'n2',
          target: 'n3'
        }
      }
    ]
  };
}

describe('edgeControlPoints & trayectoria relativa (P0)', () => {
  beforeEach(() => {
    useAuthStore.setState({ currentCanvasPermission: 'EDIT' });
    useProjectStore.setState({
      currentProject: makeProject(),
      hasUnsavedChanges: false,
      past: [],
      future: [],
      canUndo: false,
      canRedo: false
    });
    useCanvasStore.setState({
      selectedNodeId: null,
      selectedNodeIds: [],
      selectedEdgeId: null,
      subProcessPath: [],
      isCanvasLocked: false
    });
  });

  it('convierte ida y vuelta a coordenadas relativas y acompaña movimientos de nodos', () => {
    const srcA = { x: 100, y: 100 };
    const tgtA = { x: 500, y: 100 };
    const customPoints = [
      { x: 220, y: 40 },
      { x: 380, y: 160 }
    ];

    const rel = toRelativeControlPoints(customPoints, srcA, tgtA);
    expect(rel).toHaveLength(2);
    expect(rel[0].t).toBeCloseTo(0.3, 2);
    expect(rel[1].t).toBeCloseTo(0.7, 2);

    // Movemos ambos nodos +200 en X y +150 en Y
    const srcB = { x: 300, y: 250 };
    const tgtB = { x: 700, y: 250 };
    const moved = resolveEdgeControlPoints({ relativeControlPoints: rel }, srcB, tgtB);

    expect(moved[0]).toEqual({ x: 420, y: 190 });
    expect(moved[1]).toEqual({ x: 580, y: 310 });
  });

  it('migra controlPoints absolutos heredados a relativeControlPoints sin romper datos existentes', () => {
    const proj = makeProject();
    proj.edges[0].data = {
      id: 'e12',
      source: 'n1',
      target: 'n2',
      controlPoints: [{ x: 318, y: 38 }],
      controlPoint: { x: 318, y: 38 },
      controlPointsCount: 1
    };

    const migrated = migrateProjectEdgeControlPoints(proj);
    const edgeData = migrated.edges[0].data!;
    expect(edgeData.relativeControlPoints).toHaveLength(1);
    // Vuelve a resolver prácticamente al mismo punto original antes de mover
    const resolved = resolveEdgeControlPoints(edgeData, { x: 216, y: 88 }, { x: 420, y: 100 });
    expect(Math.abs(resolved[0].x - 318)).toBeLessThanOrEqual(1);
    expect(Math.abs(resolved[0].y - 38)).toBeLessThanOrEqual(1);

    // La segunda pasada es idempotente
    const second = migrateProjectEdgeControlPoints(migrated);
    expect(second).toBe(migrated);
  });

  it('inserta punto en pointerdown ordenado de origen a destino y reparte 2, 3 y 4 puntos sin encimar', () => {
    const src = { x: 0, y: 100 };
    const tgt = { x: 600, y: 100 };

    const first = insertOrPickControlPointAt([], { x: 420, y: 40 }, src, tgt);
    expect(first.points).toEqual([{ x: 420, y: 40 }]);
    expect(first.activeIndex).toBe(0);

    const second = insertOrPickControlPointAt(first.points, { x: 150, y: 150 }, src, tgt);
    expect(second.points).toEqual([
      { x: 150, y: 150 },
      { x: 420, y: 40 }
    ]);
    expect(second.activeIndex).toBe(0);

    const sampleLinear = (ratio: number) => ({
      x: Math.round(src.x + (tgt.x - src.x) * ratio),
      y: 100
    });

    for (const count of [2, 3, 4]) {
      const distributed = distributeControlPointsOnPath(
        [{ x: 300, y: 100 }],
        count,
        sampleLinear,
        src,
        tgt,
        22
      );
      expect(distributed).toHaveLength(count);
      // Todos ordenados en X y con separación mínima (ninguno encima de otro)
      for (let i = 1; i < distributed.length; i++) {
        const prev = distributed[i - 1];
        const curr = distributed[i];
        expect(curr.x).toBeGreaterThan(prev.x);
        expect(Math.hypot(curr.x - prev.x, curr.y - prev.y)).toBeGreaterThanOrEqual(22);
      }
    }
  });

  it('genera trazado Ortogonal (BPMN por defecto) y Curvo Catmull-Rom sin rulos', () => {
    expect(resolveEdgeRoutingMode(undefined, undefined)).toBe('ORTHOGONAL');
    expect(resolveEdgeRoutingMode({ routingMode: 'CURVED' }, 'ORTHOGONAL')).toBe('CURVED');

    const [orthoPath] = getSmartEdgePath({
      sourceX: 100,
      sourceY: 100,
      sourcePosition: Position.Right,
      targetX: 500,
      targetY: 220,
      targetPosition: Position.Left,
      nodes: [],
      controlPoints: [
        { x: 220, y: 100 },
        { x: 340, y: 220 }
      ],
      routingMode: 'ORTHOGONAL'
    });
    expect(orthoPath.startsWith('M ')).toBe(true);
    expect(orthoPath).toContain(' L ');
    expect(orthoPath).toContain(' Q ');

    const [curvedPath] = getSmartEdgePath({
      sourceX: 100,
      sourceY: 100,
      sourcePosition: Position.Right,
      targetX: 500,
      targetY: 100,
      targetPosition: Position.Left,
      nodes: [],
      controlPoints: [
        { x: 220, y: 60 },
        { x: 250, y: 60 },
        { x: 380, y: 140 }
      ],
      routingMode: 'CURVED'
    });
    expect(curvedPath).toContain(' C ');
    // Extrae todas las coordenadas generadas en la curva Catmull-Rom centrípeta:
    // ningún punto de control ni vértice debe dispararse fuera de un rango razonable ni hacer rulos
    const nums = (curvedPath.match(/-?\d+(\.\d+)?/g) || []).map(Number);
    for (let i = 0; i < nums.length; i += 2) {
      const x = nums[i];
      const y = nums[i + 1];
      expect(x).toBeGreaterThanOrEqual(80);
      expect(x).toBeLessThanOrEqual(520);
      expect(y).toBeGreaterThanOrEqual(40);
      expect(y).toBeLessThanOrEqual(160);
    }
  });

  it('autoLayoutProcessCanvas ajusta trayectorias relativas si se conservan o las limpia si se restablecen', () => {
    const proj = makeProject();
    proj.edges[0].data = {
      id: 'e12',
      source: 'n1',
      target: 'n2',
      relativeControlPoints: [{ t: 0.5, offset: -40 }],
      controlPoints: [{ x: 318, y: 54 }],
      controlPoint: { x: 318, y: 54 },
      controlPointsCount: 1
    };

    const preserved = autoLayoutProcessCanvas(proj);
    expect(preserved.edges[0].data?.relativeControlPoints).toHaveLength(1);
    expect(preserved.edges[0].data?.controlPoints?.length).toBe(1);

    const resetProj = autoLayoutProcessCanvas(clearProjectCustomEdgeTrajectories(proj));
    expect(resetProj.edges[0].data?.relativeControlPoints).toBeUndefined();
    expect(resetProj.edges[0].data?.controlPoints).toBeUndefined();
    expect(resetProj.edges[0].data?.controlPoint).toBeUndefined();

    const cleared = clearCustomEdgeTrajectories(preserved.edges);
    expect(cleared[0].data?.relativeControlPoints).toBeUndefined();
  });

  it('permite reconectar extremos validando reglas BPMN y registrando 1 paso de deshacer', () => {
    const proj = makeProject();
    const extraTask = makeNode('n4', 'UserTask', 420, 220);
    proj.nodes.push(extraTask);
    useProjectStore.setState({ currentProject: proj, hasUnsavedChanges: false });

    const invalidSelf = useCanvasStore.getState().onReconnect(proj.edges[0], {
      source: 'n1',
      target: 'n1',
      sourceHandle: null,
      targetHandle: null
    });
    expect(invalidSelf.ok).toBe(false);

    const startNode = makeNode('start', 'StartEvent', 0, 0);
    const endNode = makeNode('end', 'EndEvent', 200, 0);
    expect(validateBpmnConnection(endNode, startNode, []).ok).toBe(false);
    expect(validateBpmnConnection(makeNode('t1', 'UserTask', 0, 0), startNode, []).ok).toBe(false);

    const valid = useCanvasStore.getState().onReconnect(proj.edges[0], {
      source: 'n1',
      target: 'n4',
      sourceHandle: null,
      targetHandle: null
    });
    expect(valid.ok).toBe(true);
    expect(useProjectStore.getState().past).toHaveLength(1);
    const reconnected = useProjectStore.getState().currentProject?.edges.find((e) => e.source === 'n1');
    expect(reconnected?.target).toBe('n4');
  });

  it('seleccionar nodos o conectores no marca el proyecto como sin guardar', () => {
    expect(useProjectStore.getState().hasUnsavedChanges).toBe(false);

    useCanvasStore.getState().onNodesChange([
      { id: 'n2', type: 'select', selected: true },
      { id: 'n2', type: 'dimensions', dimensions: { width: 210, height: 120 }, resizing: false }
    ]);
    expect(useCanvasStore.getState().selectedNodeId).toBe('n2');
    expect(useProjectStore.getState().hasUnsavedChanges).toBe(false);

    useCanvasStore.getState().onEdgesChange([
      { id: 'e12', type: 'select', selected: true }
    ]);
    expect(useCanvasStore.getState().selectedEdgeId).toBe('e12');
    expect(useProjectStore.getState().hasUnsavedChanges).toBe(false);

    // Un cambio de posición real SÍ marca cambios pendientes
    useCanvasStore.getState().onNodesChange([
      { id: 'n2', type: 'position', position: { x: 460, y: 60 }, dragging: false }
    ]);
    expect(useProjectStore.getState().hasUnsavedChanges).toBe(true);
  });

  it('eliminar un nodo emite aviso "Nodo eliminado · Deshacer" que restaura el nodo al ejecutarse (PST-140)', () => {
    showNotificationMock.mockClear();
    useCanvasStore.getState().selectNode('n2');
    useCanvasStore.getState().deleteSelected();

    expect(useProjectStore.getState().currentProject?.nodes.some((n) => n.id === 'n2')).toBe(false);
    expect(showNotificationMock).toHaveBeenCalledWith(
      'Nodo eliminado',
      'info',
      expect.objectContaining({ label: 'Deshacer', onClick: expect.any(Function) })
    );

    const action = showNotificationMock.mock.calls[0]?.[2];
    action.onClick();
    expect(useProjectStore.getState().currentProject?.nodes.some((n) => n.id === 'n2')).toBe(true);
  });
});
