import { describe, expect, it } from 'vitest';
import { Position, type Edge, type Node } from '@xyflow/react';
import {
  generateProcessSvg,
  resolveSvgAnchorPoint,
  resolveSvgGatewayGeometry,
  resolveSvgNodeBox
} from '../src/services/imageExportService';
import { autoLayoutProcessCanvas, estimateNodeSize } from '../src/utils/layoutGeometry';
import { buildDiagramFromText } from '../src/services/textToBpmn';
import { ALL_CASES } from './fixtures/textToBpmnCases';
import type { BpmnNodeData, SequenceFlowData } from '../src/types/process';
import type { ProcessProjectFile } from '../src/types/project';

function makeProject(
  nodes: Node<BpmnNodeData>[],
  edges: Edge<SequenceFlowData>[],
  edgeStyle: 'curved' | 'orthogonal' = 'orthogonal'
): ProcessProjectFile {
  return {
    schemaVersion: '1.0.0',
    edgeStyle,
    documentControl: {
      documentTitle: 'Proceso de Prueba SVG',
      documentCode: 'PRC-TEST',
      version: 'v1.0',
      authorName: 'QA',
      organizationUnit: 'Calidad',
      processObjective: 'Validar geometría SVG',
      createdAt: '2026-12-24T00:00:00.000Z',
      updatedAt: '2026-12-24T00:00:00.000Z',
      status: 'DRAFT',
      legalNormativeBasis: [],
      revisionHistory: []
    },
    pools: [
      {
        id: 'pool_1',
        name: 'Proceso',
        organization: 'Empresa',
        lanes: [
          { id: 'lane_1', name: 'Compras', role: 'Analista', system: 'ERP', colorHex: '#0284C7', order: 0 }
        ]
      }
    ],
    nodes,
    edges
  };
}

function makeNode(
  id: string,
  type: Node<BpmnNodeData>['type'],
  x: number,
  y: number,
  overrides?: Partial<BpmnNodeData>,
  extra?: Partial<Node<BpmnNodeData>>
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
      laneId: 'lane_1',
      laneName: 'Compras',
      roleName: 'Analista',
      itSystem: 'ERP',
      legalFramework: '',
      inputs: [],
      outputs: [],
      operationalRisks: [],
      ...overrides
    },
    ...extra
  };
}

function makeEdge(
  id: string,
  source: string,
  target: string,
  sourceHandle = 'right',
  targetHandle = 'left',
  strokeColor?: string
): Edge<SequenceFlowData> {
  return {
    id,
    source,
    target,
    sourceHandle,
    targetHandle,
    type: 'smartStep',
    data: { id, source, target, conditionText: '', strokeColor }
  };
}

function extractPathEndpoints(svg: string, edgeId: string): { x1: number; y1: number; x2: number; y2: number } {
  const re = new RegExp(`<path\\s+d="([^"]+)"[^>]*data-edge-id="${edgeId}"`);
  const match = svg.match(re);
  if (!match) {
    throw new Error(`No se encontró el path SVG del conector ${edgeId}`);
  }
  const d = match[1].trim();
  const startMatch = d.match(/^M\s*(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)/i);
  if (!startMatch) {
    throw new Error(`No se pudo leer el punto inicial de ${edgeId}: ${d}`);
  }
  const nums = d.match(/-?\d+(?:\.\d+)?/g);
  if (!nums || nums.length < 4) {
    throw new Error(`Path SVG inválido para ${edgeId}: ${d}`);
  }
  return {
    x1: Number(startMatch[1]),
    y1: Number(startMatch[2]),
    x2: Number(nums[nums.length - 2]),
    y2: Number(nums[nums.length - 1])
  };
}

describe('Geometría real y anclajes exactos en SVG / Manual PDF / Word (A6, A7 · PST-175)', () => {
  it('resolveSvgNodeBox prioriza measuredSizes, respeta resize manual y usa estimateNodeSize sin caer en 210x120', () => {
    const longTask = makeNode('tsk_long', 'UserTask', 100, 50, {
      title: 'Revisar documentación legal y técnica de proveedores habilitados',
      description: 'Control completo de requisitos formales, constancias impositivas y referencias comerciales.'
    });

    const est = estimateNodeSize(longTask);
    expect(est.width).toBeGreaterThan(210);

    // 1. Sin mediciones -> usa estimateNodeSize (no 210x120)
    const fromEstimate = resolveSvgNodeBox(longTask);
    expect(fromEstimate.w).toBe(est.width);
    expect(fromEstimate.h).toBe(est.height);

    // 2. Con measuredSizes vivos del lienzo -> usa medida real exacta
    const fromMeasured = resolveSvgNodeBox(longTask, { tsk_long: { width: 318, height: 176 } });
    expect(fromMeasured).toEqual({ x: 100, y: 50, w: 318, h: 176 });

    // 3. Con resize manual solo en style.width -> respeta ancho manual
    const resizedTask = makeNode('tsk_manual', 'UserTask', 100, 50, undefined, { style: { width: 420 } });
    const fromManual = resolveSvgNodeBox(resizedTask);
    expect(fromManual.w).toBe(420);
    expect(fromManual.h).toBeGreaterThan(120);
  });

  it('dibuja tarjetas con sus dimensiones reales, temporizadores como círculo punteado y compuertas contenidas sin invadir vecinas', () => {
    const task = makeNode('TSK-01', 'UserTask', 300, 100, {
      title: 'Evaluar cotizaciones de proveedores',
      description: 'Comparar presupuestos recibidos en planilla técnica y económica.'
    });
    const gw = makeNode('GTW-01', 'ExclusiveGateway', 680, 100, {
      title: '¿Es un producto o servicio?'
    });
    const nextTask = makeNode('TSK-04', 'UserTask', 860, 100, {
      title: 'Emitir orden de compra'
    });
    const timer = makeNode('TMR-01', 'TimerBoundaryEvent', 1240, 100, {
      title: 'Vencimiento de oferta',
      slaDuration: { value: 48, unit: 'HOURS', enabled: true, isPeremptory: true }
    });

    const measuredSizes = {
      'TSK-01': { width: 320, height: 162 },
      'GTW-01': { width: 136, height: 146 },
      'TSK-04': { width: 290, height: 142 },
      'TMR-01': { width: 96, height: 96 }
    };

    const project = makeProject(
      [task, gw, nextTask, timer],
      [
        makeEdge('e1', 'TSK-01', 'GTW-01', 'right', 'left', '#F59E0B'),
        makeEdge('e2', 'GTW-01', 'TSK-04', 'right', 'left'),
        makeEdge('e3', 'TSK-04', 'TMR-01', 'right', 'left')
      ]
    );

    const svg = generateProcessSvg(project, measuredSizes);

    // Tarjeta TSK-01 con ancho y alto reales (320 x 162), no 210 x 120
    expect(svg).toContain('<rect x="300" y="100" width="320" height="162" rx="12"');

    // Temporizador TMR-01 dibujado como círculo punteado (stroke-dasharray) y NO como tarjeta User Task
    const timerGroupMatch = svg.match(/<g id="TMR-01">[\s\S]*?<\/g>/);
    expect(timerGroupMatch).not.toBeNull();
    expect(timerGroupMatch![0]).toContain('<circle ');
    expect(timerGroupMatch![0]).toContain('stroke-dasharray="5,3"');
    expect(timerGroupMatch![0]).toContain('48 hrs');
    expect(timerGroupMatch![0]).not.toContain('User Task');

    // El cartel de GTW-01 queda estrictamente dentro de [680, 680 + 136 = 816], lejos de TSK-04 (x = 860)
    const gwGeom = resolveSvgGatewayGeometry(resolveSvgNodeBox(gw, measuredSizes), true);
    expect(gwGeom.pillX).toBeGreaterThanOrEqual(680);
    expect(gwGeom.pillX + gwGeom.pillW).toBeLessThanOrEqual(680 + 136);
    expect(gwGeom.pillX + gwGeom.pillW).toBeLessThan(860);

    // Marcadores con refX="9" y color propio del conector (#F59E0B)
    expect(svg).toContain('refX="9"');
    expect(svg).toContain('fill="#F59E0B"');
  });

  it('ancla cada conector en el borde exacto de tarjetas, circunferencia de eventos y puntas exactas del rombo en compuertas', () => {
    const start = makeNode('INI-01', 'StartEvent', 80, 140, { title: 'Inicio' });
    const task1 = makeNode('TSK-01', 'UserTask', 260, 110, {
      title: 'Cargar solicitud de compra',
      description: 'Completa formulario con detalle técnico.'
    });
    const gw = makeNode('GTW-01', 'ExclusiveGateway', 640, 120, { title: '¿Requiere licitación?' });
    const task2 = makeNode('TSK-02', 'UserTask', 860, 110, { title: 'Publicar pliego' });
    const end = makeNode('FIN-01', 'EndEvent', 1240, 140, { title: 'Fin' });

    const measuredSizes = {
      'INI-01': { width: 96, height: 96 },
      'TSK-01': { width: 310, height: 156 },
      'GTW-01': { width: 140, height: 150 },
      'TSK-02': { width: 280, height: 148 },
      'FIN-01': { width: 96, height: 96 }
    };

    const nodes = [start, task1, gw, task2, end];
    const edges = [
      makeEdge('e_ini_t1', 'INI-01', 'TSK-01', 'right', 'left'),
      makeEdge('e_t1_gw', 'TSK-01', 'GTW-01', 'right', 'left'),
      makeEdge('e_gw_t2', 'GTW-01', 'TSK-02', 'right', 'left'),
      makeEdge('e_t2_fin', 'TSK-02', 'FIN-01', 'right', 'left')
    ];

    for (const style of ['orthogonal', 'curved'] as const) {
      const svg = generateProcessSvg(makeProject(nodes, edges, style), measuredSizes);

      const startBox = resolveSvgNodeBox(start, measuredSizes);
      const t1Box = resolveSvgNodeBox(task1, measuredSizes);
      const gwBox = resolveSvgNodeBox(gw, measuredSizes);
      const t2Box = resolveSvgNodeBox(task2, measuredSizes);
      const endBox = resolveSvgNodeBox(end, measuredSizes);

      // StartEvent (circunferencia derecha) -> UserTask (borde izquierdo)
      const ep1 = extractPathEndpoints(svg, 'e_ini_t1');
      expect(ep1.x1).toBeCloseTo(resolveSvgAnchorPoint(start, startBox, Position.Right).x, 2);
      expect(ep1.y1).toBeCloseTo(resolveSvgAnchorPoint(start, startBox, Position.Right).y, 2);
      expect(ep1.x2).toBeCloseTo(t1Box.x, 2);
      expect(ep1.y2).toBeCloseTo(t1Box.y + t1Box.h / 2, 2);

      // UserTask (borde derecho) -> Gateway (punta izquierda EXACTA del rombo)
      const ep2 = extractPathEndpoints(svg, 'e_t1_gw');
      const gwLeftTip = resolveSvgAnchorPoint(gw, gwBox, Position.Left);
      expect(ep2.x1).toBeCloseTo(t1Box.x + t1Box.w, 2);
      expect(ep2.x2).toBeCloseTo(gwLeftTip.x, 2);
      expect(ep2.y2).toBeCloseTo(gwLeftTip.y, 2);

      // Gateway (punta derecha EXACTA del rombo) -> UserTask (borde izquierdo)
      const ep3 = extractPathEndpoints(svg, 'e_gw_t2');
      const gwRightTip = resolveSvgAnchorPoint(gw, gwBox, Position.Right);
      expect(ep3.x1).toBeCloseTo(gwRightTip.x, 2);
      expect(ep3.y1).toBeCloseTo(gwRightTip.y, 2);
      expect(ep3.x2).toBeCloseTo(t2Box.x, 2);

      // UserTask (borde derecho) -> EndEvent (circunferencia izquierda)
      const ep4 = extractPathEndpoints(svg, 'e_t2_fin');
      const endLeftRim = resolveSvgAnchorPoint(end, endBox, Position.Left);
      expect(ep4.x1).toBeCloseTo(t2Box.x + t2Box.w, 2);
      expect(ep4.x2).toBeCloseTo(endLeftRim.x, 2);
      expect(ep4.y2).toBeCloseTo(endLeftRim.y, 2);
    }
  });

  it('genera el caso real Compras (A.1) con todos los conectores sobre los bordes reales y sin solapamiento de carteles de compuertas', () => {
    const comprasCase = ALL_CASES[0];
    const generated = buildDiagramFromText(comprasCase.text);
    const project = autoLayoutProcessCanvas(
      makeProject(generated.nodes, generated.edges, 'orthogonal')
    );

    const svg = generateProcessSvg(project);
    const functionalNodes = project.nodes.filter((n) => n.type !== 'PoolLane' && n.type !== 'StickyNote');
    const boxes = new Map(functionalNodes.map((n) => [n.id, resolveSvgNodeBox(n)]));

    // Ningún cartel de compuerta se superpone con otra figura funcional
    for (const node of functionalNodes) {
      if (!node.type?.includes('Gateway')) continue;
      const gwBox = boxes.get(node.id)!;
      const gwGeom = resolveSvgGatewayGeometry(gwBox, Boolean(String(node.data?.title || '').trim()));
      expect(gwGeom.pillX).toBeGreaterThanOrEqual(gwBox.x);
      expect(gwGeom.pillX + gwGeom.pillW).toBeLessThanOrEqual(gwBox.x + gwBox.w);

      for (const other of functionalNodes) {
        if (other.id === node.id) continue;
        const ob = boxes.get(other.id)!;
        const overlapsX = gwGeom.pillX < ob.x + ob.w && ob.x < gwGeom.pillX + gwGeom.pillW;
        const overlapsY = gwGeom.pillY < ob.y + ob.h && ob.y < gwGeom.pillY + gwGeom.pillH;
        expect(overlapsX && overlapsY, `Cartel de ${node.id} se solapa con ${other.id}`).toBe(false);
      }
    }

    // Todos los conectores empiezan y terminan exactamente sobre el borde/punta de su origen y destino
    for (const edge of project.edges) {
      const sNode = functionalNodes.find((n) => n.id === edge.source);
      const tNode = functionalNodes.find((n) => n.id === edge.target);
      if (!sNode || !tNode) continue;

      const sBox = boxes.get(sNode.id)!;
      const tBox = boxes.get(tNode.id)!;
      const ep = extractPathEndpoints(svg, edge.id);

      const onBorder = (pt: { x: number; y: number }, node: Node<BpmnNodeData>, box: ReturnType<typeof resolveSvgNodeBox>) => {
        if (node.type?.includes('Gateway') || node.type === 'StartEvent' || node.type === 'EndEvent' || node.type === 'TimerBoundaryEvent') {
          const candidates = [Position.Left, Position.Right, Position.Top, Position.Bottom].map((side) =>
            resolveSvgAnchorPoint(node, box, side)
          );
          return candidates.some((c) => Math.hypot(c.x - pt.x, c.y - pt.y) < 0.6);
        }
        const onVerticalEdge =
          (Math.abs(pt.x - box.x) < 0.6 || Math.abs(pt.x - (box.x + box.w)) < 0.6) &&
          pt.y >= box.y - 0.6 &&
          pt.y <= box.y + box.h + 0.6;
        const onHorizontalEdge =
          (Math.abs(pt.y - box.y) < 0.6 || Math.abs(pt.y - (box.y + box.h)) < 0.6) &&
          pt.x >= box.x - 0.6 &&
          pt.x <= box.x + box.w + 0.6;
        return onVerticalEdge || onHorizontalEdge;
      };

      expect(onBorder({ x: ep.x1, y: ep.y1 }, sNode, sBox), `Origen fuera de borde en ${edge.id} (${sNode.id})`).toBe(true);
      expect(onBorder({ x: ep.x2, y: ep.y2 }, tNode, tBox), `Destino fuera de borde en ${edge.id} (${tNode.id})`).toBe(true);
    }
  });
});
