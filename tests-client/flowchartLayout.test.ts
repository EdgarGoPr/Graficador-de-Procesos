import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { Edge, Node } from '@xyflow/react';
import { computeFlowchartLayout } from '../src/services/flowchartLayout';
import type { BpmnNodeData, BpmnNodeType, SequenceFlowData } from '../src/types/process';

function fcNode(id: string, type: BpmnNodeType, standardId: string, title: string): Node<BpmnNodeData> {
  return {
    id,
    type,
    position: { x: 0, y: 0 },
    data: {
      standardId,
      title,
      description: '',
      nodeType: type,
      laneId: 'lane_1',
      laneName: 'Área',
      roleName: 'Rol',
      itSystem: '',
      legalFramework: '',
      inputs: [],
      outputs: [],
      operationalRisks: []
    }
  };
}

function fcEdge(id: string, source: string, target: string, conditionText?: string): Edge<SequenceFlowData> {
  return {
    id,
    source,
    target,
    type: 'sequenceFlow',
    data: { id, source, target, conditionText }
  };
}

describe('Flujograma secuencial con retornos (C1)', () => {
  it('No Conformidades (A.4): mantiene el orden exacto y deja TSK-05 y FIN-01 en el último nivel', () => {
    const nodes = [
      fcNode('lane_1', 'PoolLane', 'CAR-01', 'Producción'),
      fcNode('ini', 'StartEvent', 'INI-01', 'Detectar desvío'),
      fcNode('t1', 'UserTask', 'TSK-01', 'Registrar no conformidad'),
      fcNode('t2', 'UserTask', 'TSK-02', 'Analizar causa raíz'),
      fcNode('t3', 'UserTask', 'TSK-03', 'Definir acción correctiva'),
      fcNode('t4', 'UserTask', 'TSK-04', 'Implementar acción'),
      fcNode('q1', 'QualityCheckpointEvent', 'QCP-01', 'Verificar eficacia'),
      fcNode('g1', 'ExclusiveGateway', 'GTW-01', '¿Eficaz?'),
      fcNode('t5', 'UserTask', 'TSK-05', 'Documentar desvío'),
      fcNode('fin', 'EndEvent', 'FIN-01', 'No conformidad cerrada')
    ];
    const edges = [
      fcEdge('e1', 'ini', 't1'),
      fcEdge('e2', 't1', 't2'),
      fcEdge('e3', 't2', 't3'),
      fcEdge('e4', 't3', 't4'),
      fcEdge('e5', 't4', 'q1'),
      fcEdge('e6', 'q1', 'g1'),
      fcEdge('e7', 'g1', 't5', 'No'),
      fcEdge('e8', 't5', 't2'), // Retorno al paso 3 (TSK-02)
      fcEdge('e9', 'g1', 'fin', 'Sí')
    ];

    const res = computeFlowchartLayout(nodes, edges);

    expect(res.backEdgeIds.has('e8')).toBe(true);
    expect(res.backEdgeIds.size).toBe(1);
    expect(res.layers).toEqual([
      ['ini'],
      ['t1'],
      ['t2'],
      ['t3'],
      ['t4'],
      ['q1'],
      ['g1'],
      ['t5', 'fin']
    ]);

    const returnEdge = res.edges.find((e) => e.id === 'fc_edge_e8');
    expect(returnEdge?.style?.stroke).toBe('#F59E0B');
    expect(returnEdge?.style?.strokeDasharray).toBe('5,5');
    expect(returnEdge?.sourceHandle).toMatch(/^return-/);
    expect(returnEdge?.targetHandle).toMatch(/^return-/);
  });

  it('Compras (A.3): ubica los 2 retornos y mantiene FIN-01 al final sin actividades posteriores', () => {
    const nodes = [
      fcNode('ini', 'StartEvent', 'INI-01', 'Necesidad de compra'),
      fcNode('t1', 'UserTask', 'TSK-01', 'Registrar solicitud'),
      fcNode('q1', 'QualityCheckpointEvent', 'QCP-01', 'Verificar solicitud'),
      fcNode('g1', 'ExclusiveGateway', 'GTW-01', '¿Completa?'),
      fcNode('t3', 'UserTask', 'TSK-03', 'Devolver solicitud'),
      fcNode('t4', 'UserTask', 'TSK-04', 'Solicitar tres cotizaciones'),
      fcNode('t5', 'UserTask', 'TSK-05', 'Evaluar ofertas'),
      fcNode('g2', 'ExclusiveGateway', 'GTW-02', '¿Supera monto?'),
      fcNode('t6', 'UserTask', 'TSK-06', 'Gerencia autoriza'),
      fcNode('t8', 'UserTask', 'TSK-08', 'Admin autoriza'),
      fcNode('g3', 'ExclusiveGateway', 'GTW-03', 'Unión'),
      fcNode('t9', 'UserTask', 'TSK-09', 'Emitir orden de compra'),
      fcNode('p1', 'ParallelGateway', 'PAR-01', 'Inicio paralelo'),
      fcNode('t10', 'UserTask', 'TSK-10', 'Preparar depósito'),
      fcNode('t12', 'UserTask', 'TSK-12', 'Programar pago'),
      fcNode('p2', 'ParallelGateway', 'PAR-02', 'Cierre paralelo'),
      fcNode('q2', 'QualityCheckpointEvent', 'QCP-02', 'Inspeccionar material'),
      fcNode('g4', 'ExclusiveGateway', 'GTW-04', '¿Cumple?'),
      fcNode('t13', 'UserTask', 'TSK-13', 'Registrar no conformidad'),
      fcNode('t14', 'UserTask', 'TSK-14', 'Actualizar evaluación'),
      fcNode('fin', 'EndEvent', 'FIN-01', 'Compra cerrada')
    ];
    const edges = [
      fcEdge('e1', 'ini', 't1'),
      fcEdge('e2', 't1', 'q1'),
      fcEdge('e3', 'q1', 'g1'),
      fcEdge('e4', 'g1', 't3', 'No'),
      fcEdge('e5', 't3', 't1'), // Retorno 1: Devolver solicitud -> Registrar solicitud
      fcEdge('e6', 'g1', 't4', 'Sí'),
      fcEdge('e7', 't4', 't5'),
      fcEdge('e8', 't5', 'g2'),
      fcEdge('e9', 'g2', 't6', 'Sí'),
      fcEdge('e10', 'g2', 't8', 'No'),
      fcEdge('e11', 't6', 'g3'),
      fcEdge('e12', 't8', 'g3'),
      fcEdge('e13', 'g3', 't9'),
      fcEdge('e14', 't9', 'p1'),
      fcEdge('e15', 'p1', 't10'),
      fcEdge('e16', 'p1', 't12'),
      fcEdge('e17', 't10', 'p2'),
      fcEdge('e18', 't12', 'p2'),
      fcEdge('e19', 'p2', 'q2'),
      fcEdge('e20', 'q2', 'g4'),
      fcEdge('e21', 'g4', 't13', 'No'),
      fcEdge('e22', 't13', 't9'), // Retorno 2: Registrar NC -> Emitir orden de compra
      fcEdge('e23', 'g4', 't14', 'Sí'),
      fcEdge('e24', 't14', 'fin')
    ];

    const res = computeFlowchartLayout(nodes, edges);

    expect(Array.from(res.backEdgeIds).sort()).toEqual(['e22', 'e5']);
    expect(res.layers[0]).toEqual(['ini']);
    expect(res.layers[res.layers.length - 1]).toEqual(['fin']);

    const layerOf = (id: string) => res.layers.findIndex((l) => l.includes(id));
    expect(layerOf('ini')).toBeLessThan(layerOf('p1'));
    expect(layerOf('t3')).toBeGreaterThan(layerOf('t1'));
    expect(layerOf('t13')).toBeGreaterThan(layerOf('t9'));
    expect(layerOf('fin')).toBe(res.layers.length - 1);
  });

  it('Control sin retornos (A.5): conserva la misma jerarquía intacta y cero retornos', () => {
    const nodes = [
      fcNode('ini', 'StartEvent', 'INI-01', 'Inicio'),
      fcNode('t1', 'UserTask', 'TSK-01', 'Registrar NC'),
      fcNode('t2', 'UserTask', 'TSK-02', 'Analizar causa raíz'),
      fcNode('g1', 'ExclusiveGateway', 'GTW-01', '¿Es sistémica?'),
      fcNode('t3', 'UserTask', 'TSK-03', 'Definir acción correctiva'),
      fcNode('t4', 'UserTask', 'TSK-04', 'Aplicar corrección inmediata'),
      fcNode('q1', 'QualityCheckpointEvent', 'QCP-01', 'Verificar eficacia'),
      fcNode('fin', 'EndEvent', 'FIN-01', 'NC cerrada')
    ];
    const edges = [
      fcEdge('e1', 'ini', 't1'),
      fcEdge('e2', 't1', 't2'),
      fcEdge('e3', 't2', 'g1'),
      fcEdge('e4', 'g1', 't3', 'Sí'),
      fcEdge('e5', 'g1', 't4', 'No'),
      fcEdge('e6', 't3', 'q1'),
      fcEdge('e7', 't4', 'q1'),
      fcEdge('e8', 'q1', 'fin')
    ];

    const res = computeFlowchartLayout(nodes, edges);
    expect(res.backEdgeIds.size).toBe(0);
    expect(res.layers).toEqual([
      ['ini'],
      ['t1'],
      ['t2'],
      ['g1'],
      ['t3', 't4'],
      ['q1'],
      ['fin']
    ]);
    expect(res.edges.every((e) => e.sourceHandle === 'bottom' && e.targetHandle === 'top')).toBe(true);
  });

  it('FlowchartPrintDocument usa computeFlowchartLayout e indica texto "Vuelve a ..." para retornos', () => {
    const printDoc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/flowchart/FlowchartPrintDocument.tsx'),
      'utf8'
    );
    expect(printDoc).toContain('computeFlowchartLayout');
    expect(printDoc).toContain('Vuelve a ');
  });

  it('muestra "Unión" en compuertas de unión sin título (GTW-03 y PAR-02) sin usar "Sin Título" (C6)', () => {
    const nodes = [
      fcNode('ini', 'StartEvent', 'INI-01', 'Inicio'),
      fcNode('g1', 'ExclusiveGateway', 'GTW-01', '¿Aprobado?'),
      fcNode('t1', 'UserTask', 'TSK-01', 'Opción A'),
      fcNode('t2', 'UserTask', 'TSK-02', 'Opción B'),
      fcNode('g3', 'ExclusiveGateway', 'GTW-03', ''),
      fcNode('p1', 'ParallelGateway', 'PAR-01', ''),
      fcNode('t3', 'UserTask', 'TSK-03', 'Paralelo 1'),
      fcNode('t4', 'UserTask', 'TSK-04', 'Paralelo 2'),
      fcNode('p2', 'ParallelGateway', 'PAR-02', ''),
      fcNode('fin', 'EndEvent', 'FIN-01', 'Fin')
    ];
    const edges = [
      fcEdge('e1', 'ini', 'g1'),
      fcEdge('e2', 'g1', 't1', 'Sí'),
      fcEdge('e3', 'g1', 't2', 'No'),
      fcEdge('e4', 't1', 'g3'),
      fcEdge('e5', 't2', 'g3'),
      fcEdge('e6', 'g3', 'p1'),
      fcEdge('e7', 'p1', 't3'),
      fcEdge('e8', 'p1', 't4'),
      fcEdge('e9', 't3', 'p2'),
      fcEdge('e10', 't4', 'p2'),
      fcEdge('e11', 'p2', 'fin')
    ];

    const res = computeFlowchartLayout(nodes, edges);
    const g3 = res.nodes.find((n) => n.id === 'g3')?.data as Record<string, unknown>;
    const p2 = res.nodes.find((n) => n.id === 'p2')?.data as Record<string, unknown>;
    const p1 = res.nodes.find((n) => n.id === 'p1')?.data as Record<string, unknown>;

    expect(g3.displayTitle).toBe('Unión');
    expect(p2.displayTitle).toBe('Unión');
    expect(p1.displayTitle).toBe('Bifurcación en paralelo');
  });
});
