import { describe, expect, it } from 'vitest';
import type { Edge, Node } from '@xyflow/react';
import {
  autoLayoutProcessCanvas,
  boxesOverlap,
  CARD_MAX_WIDTH,
  detectLaneIdAtY,
  estimateNodeSize,
  findFreePosition,
  findOverlaps,
  LANE_HEADER_WIDTH_HORIZONTAL,
  NODE_MARGIN,
  placeNodeWithoutOverlap
} from '../src/utils/layoutGeometry';
import { hasExplicitNodeWidth } from '../src/utils/nodeSizing';
import { buildDiagramFromText } from '../src/services/textToBpmn';
import { ALL_CASES } from './fixtures/textToBpmnCases';
import type { BpmnNodeData, SequenceFlowData } from '../src/types/process';
import type { ProcessProjectFile } from '../src/types/project';

function makeNode(
  id: string,
  type: Node<BpmnNodeData>['type'],
  laneId: string,
  x = 0,
  y = 0
): Node<BpmnNodeData> {
  return {
    id,
    type,
    position: { x, y },
    data: {
      standardId: id,
      title: id,
      description: '',
      nodeType: type as BpmnNodeData['nodeType'],
      laneId,
      laneName: laneId,
      roleName: 'Analista',
      itSystem: 'GDE',
      legalFramework: '',
      inputs: [],
      outputs: [],
      operationalRisks: []
    }
  };
}

function makeEdge(source: string, target: string): Edge<SequenceFlowData> {
  const id = `e_${source}_${target}`;
  return {
    id,
    source,
    target,
    type: 'smartStep',
    data: { id, source, target, conditionText: '' }
  };
}

describe('Geometría y Auto-Ordenar del lienzo (PST-114)', () => {
  it('detecta superposiciones y encuentra una posición libre dentro de los límites del carril', () => {
    const size = estimateNodeSize({ type: 'UserTask' });
    const obstacle = { x: 300, y: 80, ...size };
    expect(boxesOverlap(obstacle, { x: 320, y: 100, ...size }, NODE_MARGIN)).toBe(true);

    const free = findFreePosition({ x: 300, y: 80 }, size, [obstacle], { minY: 20, maxY: 300 });
    expect(free.y).toBeGreaterThanOrEqual(20);
    expect(free.y + size.height).toBeLessThanOrEqual(300);
    expect(boxesOverlap({ ...free, ...size }, obstacle, NODE_MARGIN)).toBe(false);
  });

  it('apila nodos de una misma columna y carril sin superposiciones y expande el alto del carril', () => {
    const project: ProcessProjectFile = {
      schemaVersion: '1.0.0',
      documentControl: {
        documentTitle: 'Test Layout',
        documentCode: 'PRC-0002',
        version: 'v1.0',
        authorName: 'Analista',
        organizationUnit: 'Operaciones',
        processObjective: 'Test',
        createdAt: '2026-11-16T00:00:00.000Z',
        updatedAt: '2026-11-16T00:00:00.000Z',
        status: 'DRAFT',
        legalNormativeBasis: [],
        revisionHistory: []
      },
      pools: [
        {
          id: 'pool_1',
          name: 'Test',
          organization: 'Operaciones',
          lanes: [
            { id: 'lane_1', name: 'Área 1', role: 'Rol 1', system: 'GDE', colorHex: '#0284C7', order: 0 },
            { id: 'lane_2', name: 'Área 2', role: 'Rol 2', system: 'GDE', colorHex: '#10B981', order: 1 }
          ]
        }
      ],
      nodes: [
        makeNode('ini', 'StartEvent', 'lane_1'),
        makeNode('gtw', 'ExclusiveGateway', 'lane_1'),
        makeNode('t1', 'UserTask', 'lane_1'),
        makeNode('t2', 'UserTask', 'lane_1'),
        makeNode('t3', 'UserTask', 'lane_1'),
        makeNode('t4', 'SubProcess', 'lane_2'),
        makeNode('fin', 'EndEvent', 'lane_1'),
        makeNode('note', 'StickyNote', 'lane_1', 200, 100)
      ],
      edges: [
        makeEdge('ini', 'gtw'),
        makeEdge('gtw', 't1'),
        makeEdge('gtw', 't2'),
        makeEdge('gtw', 't3'),
        makeEdge('gtw', 't4'),
        makeEdge('t1', 'fin'),
        makeEdge('t2', 'fin'),
        makeEdge('t3', 'fin'),
        makeEdge('t4', 'fin')
      ]
    };

    const laidOut = autoLayoutProcessCanvas(project);
    const nonLaneNodes = laidOut.nodes.filter((n) => n.type !== 'PoolLane');
    expect(findOverlaps(nonLaneNodes, NODE_MARGIN)).toEqual([]);

    const lane1 = laidOut.nodes.find((n) => n.type === 'PoolLane' && n.data.laneId === 'lane_1')!;
    const lane2 = laidOut.nodes.find((n) => n.type === 'PoolLane' && n.data.laneId === 'lane_2')!;
    // 3 tareas apiladas en lane_1 requieren más de los 250 px fijos anteriores
    expect(Number(lane1.style?.height)).toBeGreaterThan(250);
    // lane_2 arranca exactamente donde termina lane_1
    expect(lane2.position.y).toBe(Number(lane1.style?.height));
  });

  it('placeNodeWithoutOverlap evita superposiciones al agregar o conectar dentro del carril', () => {
    const laneNode: Node<BpmnNodeData> = {
      ...makeNode('lane_node_1', 'PoolLane', 'lane_1', 0, 0),
      style: { width: 1800, height: 280 }
    };
    const existingTask = makeNode('tsk_1', 'UserTask', 'lane_1', 300, 60);
    const nodes = [laneNode, existingTask];

    expect(detectLaneIdAtY(nodes, 120)).toBe('lane_1');

    const placed = placeNodeWithoutOverlap({ x: 300, y: 60 }, 'UserTask', nodes, 'lane_1');
    const newNode = makeNode('tsk_2', 'UserTask', 'lane_1', placed.x, placed.y);
    expect(placed.y).toBeGreaterThanOrEqual(12);
    expect(placed.y + estimateNodeSize(newNode).height).toBeLessThanOrEqual(268);
    expect(findOverlaps([existingTask, newNode], NODE_MARGIN)).toEqual([]);
  });

  it('C3 · acota ancho automático a D4 (320 px) respetando tamaños manuales y despeja el encabezado del carril (256 px)', () => {
    const longTask: Node<BpmnNodeData> = {
      ...makeNode('tsk_larga', 'UserTask', 'lane_1'),
      data: {
        ...makeNode('tsk_larga', 'UserTask', 'lane_1').data,
        title: 'Evaluar exhaustivamente la documentación técnica presentada por los oferentes habilitados',
        description: 'Verificar pólizas, certificados impositivos, antecedentes comerciales y cuadro comparativo completo.'
      }
    };
    const estimated = estimateNodeSize(longTask);
    expect(estimated.width).toBeLessThanOrEqual(CARD_MAX_WIDTH);
    expect(estimated.height).toBeGreaterThan(135);

    const manualTask: Node<BpmnNodeData> = { ...longTask, width: 460, height: 220 };
    expect(estimateNodeSize(manualTask)).toEqual({ width: 460, height: 220 });

    const laneNode: Node<BpmnNodeData> = {
      ...makeNode('lane_node_1', 'PoolLane', 'lane_1', 0, 0),
      style: { width: 1800, height: 300 }
    };
    // Si intentan colocar justo encima del banner de 256 px, lo corre a zona libre
    const placed = placeNodeWithoutOverlap({ x: 40, y: 80 }, 'StartEvent', [laneNode], 'lane_1');
    expect(placed.x).toBeGreaterThanOrEqual(LANE_HEADER_WIDTH_HORIZONTAL);
  });

  it('C3 · Auto-Ordenar con dimensiones reales de tarjetas grandes evita encimamientos y mantiene cada nodo en su carril', () => {
    const project: ProcessProjectFile = {
      schemaVersion: '1.0.0',
      documentControl: {
        documentTitle: 'Compras Simulado',
        documentCode: 'PRC-C3',
        version: 'v1.0',
        authorName: 'Analista',
        organizationUnit: 'Compras',
        processObjective: 'Test C3',
        createdAt: '2026-12-21T00:00:00.000Z',
        updatedAt: '2026-12-21T00:00:00.000Z',
        status: 'DRAFT',
        legalNormativeBasis: [],
        revisionHistory: []
      },
      pools: [
        {
          id: 'pool_1',
          name: 'Compras',
          organization: 'Org',
          lanes: [
            { id: 'lane_1', name: 'Solicitante', role: 'Solicitante', system: 'ERP', colorHex: '#0284C7', order: 0 },
            { id: 'lane_2', name: 'Compras', role: 'Comprador', system: 'ERP', colorHex: '#10B981', order: 1 }
          ]
        }
      ],
      nodes: [
        makeNode('INI-01', 'StartEvent', 'lane_1'),
        makeNode('TSK-03', 'UserTask', 'lane_1'),
        makeNode('TSK-04', 'UserTask', 'lane_1'),
        makeNode('TSK-05', 'UserTask', 'lane_1'),
        makeNode('PAR-02', 'ParallelGateway', 'lane_2'),
        makeNode('TSK-10', 'UserTask', 'lane_2'),
        makeNode('TSK-14', 'UserTask', 'lane_2'),
        makeNode('FIN-01', 'EndEvent', 'lane_2')
      ],
      edges: [
        makeEdge('INI-01', 'TSK-03'),
        makeEdge('INI-01', 'TSK-04'),
        makeEdge('TSK-03', 'TSK-05'),
        makeEdge('TSK-04', 'TSK-05'),
        makeEdge('TSK-05', 'PAR-02'),
        makeEdge('PAR-02', 'TSK-10'),
        makeEdge('PAR-02', 'TSK-14'),
        makeEdge('TSK-10', 'FIN-01'),
        makeEdge('TSK-14', 'FIN-01')
      ]
    };

    const measuredSizes = {
      'TSK-03': { width: 320, height: 210 },
      'TSK-04': { width: 320, height: 205 },
      'TSK-05': { width: 315, height: 200 },
      'PAR-02': { width: 150, height: 175 },
      'TSK-10': { width: 320, height: 195 },
      'TSK-14': { width: 320, height: 210 }
    };

    const laidOut = autoLayoutProcessCanvas(project, measuredSizes);
    const workNodes = laidOut.nodes.filter((n) => n.type !== 'PoolLane');
    const nodesWithSizes = workNodes.map((n) => ({
      ...n,
      measured: measuredSizes[n.id as keyof typeof measuredSizes]
    }));

    expect(findOverlaps(nodesWithSizes, NODE_MARGIN)).toEqual([]);

    const startNode = workNodes.find((n) => n.id === 'INI-01')!;
    expect(startNode.position.x).toBeGreaterThanOrEqual(LANE_HEADER_WIDTH_HORIZONTAL);

    const lane1 = laidOut.nodes.find((n) => n.type === 'PoolLane' && n.data.laneId === 'lane_1')!;
    const lane2 = laidOut.nodes.find((n) => n.type === 'PoolLane' && n.data.laneId === 'lane_2')!;
    workNodes.forEach((n) => {
      const lane = n.data.laneId === 'lane_1' ? lane1 : lane2;
      const laneTop = lane.position.y;
      const laneBottom = laneTop + Number(lane.style?.height);
      const h = estimateNodeSize(n, measuredSizes).height;
      expect(n.position.y).toBeGreaterThanOrEqual(laneTop);
      expect(n.position.y + h).toBeLessThanOrEqual(laneBottom);
    });
  });

  it('C3 / D4 · hasExplicitNodeWidth ignora initialWidth/measured y respeta solo anchos fijados por el usuario', () => {
    // Nodo automático en React Flow v12: tiene initialWidth y measured.width, pero NO width ni style.width
    expect(hasExplicitNodeWidth(undefined)).toBe(false);
    expect(hasExplicitNodeWidth({})).toBe(false);
    expect(
      hasExplicitNodeWidth({
        internals: { userNode: { style: {} } }
      })
    ).toBe(false);
    expect(
      hasExplicitNodeWidth({
        style: { width: 'auto' }
      })
    ).toBe(false);

    // Nodo redimensionado manualmente con NodeResizer (fija node.width) o legado con style.width
    expect(hasExplicitNodeWidth({ width: 480 })).toBe(true);
    expect(hasExplicitNodeWidth({ internals: { userNode: { width: 420 } } })).toBe(true);
    expect(hasExplicitNodeWidth({ style: { width: 390 } })).toBe(true);
    expect(hasExplicitNodeWidth({ style: { width: '410px' } })).toBe(true);
  });

  it('C3 / D4 · los diagramas generados desde texto (A.1, A.2, A.5) salen con 0 superposiciones y tarjetas <= 320 px', () => {
    const baseProject: ProcessProjectFile = {
      schemaVersion: '1.0.0',
      documentControl: {
        documentTitle: 'Proyecto Prueba',
        documentCode: 'PRC-GEN',
        version: '1.0',
        authorName: 'Analista',
        organizationUnit: 'Calidad',
        processObjective: '',
        createdAt: '2026-12-24T00:00:00.000Z',
        updatedAt: '2026-12-24T00:00:00.000Z',
        status: 'DRAFT',
        legalNormativeBasis: [],
        revisionHistory: []
      },
      pools: [{ id: 'pool_1', name: 'Prueba', organization: 'Calidad', lanes: [] }],
      nodes: [],
      edges: []
    };

    const a5Text = [
      '1. Mesa de Entradas recibe la solicitud del ciudadano por portal web.',
      '2. Área Técnica evalúa la factibilidad y elabora un informe detallado en un plazo de 3 días hábiles.',
      '3. Dirección aprueba la resolución definitiva y Mesa de Entradas notifica por correo electrónico.',
      '4. Fin: solicitud resuelta.'
    ].join('\n');

    const texts = [...ALL_CASES.map((c) => c.text), a5Text];
    for (const rawText of texts) {
      const built = buildDiagramFromText(rawText);
      expect(built).not.toBeNull();
      const applied = autoLayoutProcessCanvas({
        ...baseProject,
        pools: [{ id: 'pool_1', name: 'Prueba', organization: 'Calidad', lanes: built!.lanes }],
        nodes: built!.nodes,
        edges: built!.edges
      });
      const workNodes = applied.nodes.filter((n) => n.type !== 'PoolLane' && n.type !== 'StickyNote');

      // Ningún nodo generado trae ancho explícito ni supera 320 px
      for (const n of workNodes) {
        expect(hasExplicitNodeWidth(n)).toBe(false);
        expect(estimateNodeSize(n).width).toBeLessThanOrEqual(CARD_MAX_WIDTH);
      }

      // 0 superposiciones recién generado, sin ejecutar Auto-Ordenar aparte
      expect(findOverlaps(workNodes, NODE_MARGIN)).toEqual([]);
    }
  });
});
