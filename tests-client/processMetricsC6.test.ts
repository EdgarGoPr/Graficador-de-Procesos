import { describe, expect, it } from 'vitest';
import mammoth from 'mammoth';
import type { Edge, Node } from '@xyflow/react';
import { computeUnifiedProcessStats, formatSlaDurationEs } from '../src/services/leadTimeCalculator';
import {
  generateTechnicalReport,
  getJoinGatewayNodeIds,
  resolveProcessNodeDisplayTitle
} from '../src/services/topologicalSort';
import { computeRaciMatrix } from '../src/services/raciCalculator';
import { autoGenerateManualMetadataFromGraph } from '../src/services/pdfFullManualExportService';
import { buildDocxManualPackage } from '../src/services/docxExportService';
import { formatRiskSeverityEs } from '../src/utils/operationalRiskHelpers';
import type { BpmnNodeData, BpmnNodeType, IsoDuration, PoolDefinition, SequenceFlowData } from '../src/types/process';
import type { ProcessProjectFile } from '../src/types/project';

function laneNode(id: string, standardId: string, name: string): Node<BpmnNodeData> {
  return {
    id,
    type: 'PoolLane',
    position: { x: 0, y: 0 },
    data: {
      standardId,
      title: name,
      description: '',
      nodeType: 'PoolLane',
      laneId: id,
      laneName: name,
      roleName: name,
      itSystem: '',
      legalFramework: '',
      inputs: [],
      outputs: [],
      operationalRisks: []
    }
  };
}

function workNode(
  id: string,
  type: BpmnNodeType,
  standardId: string,
  title: string,
  laneId: string,
  x: number,
  slaDuration?: IsoDuration
): Node<BpmnNodeData> {
  return {
    id,
    type,
    position: { x, y: 100 },
    data: {
      standardId,
      title,
      description: '',
      nodeType: type,
      laneId,
      laneName: laneId,
      roleName: laneId,
      itSystem: '',
      legalFramework: '',
      ...(slaDuration ? { slaDuration } : {}),
      inputs: [],
      outputs: [],
      operationalRisks: []
    }
  };
}

function seqEdge(id: string, source: string, target: string, conditionText?: string): Edge<SequenceFlowData> {
  return { id, source, target, type: 'sequenceFlow', data: { id, source, target, conditionText } };
}

describe('Pasos e indicadores unificados — Caso Compras A.3 (C6)', () => {
  const lanes = [
    { id: 'l1', name: 'Producción', role: 'Producción', system: '', colorHex: '#0284C7', order: 0 },
    { id: 'l2', name: 'Compras y Abastecimiento', role: 'Compras y Abastecimiento', system: '', colorHex: '#10B981', order: 1 },
    { id: 'l3', name: 'Gerencia General', role: 'Gerencia General', system: '', colorHex: '#8B5CF6', order: 2 },
    { id: 'l4', name: 'Administración y Finanzas', role: 'Administración y Finanzas', system: '', colorHex: '#F59E0B', order: 3 },
    { id: 'l5', name: 'Calidad', role: 'Calidad', system: '', colorHex: '#EC4899', order: 4 }
  ];
  const pools: PoolDefinition[] = [{ id: 'pool_1', name: 'Compras', organization: 'Org', lanes }];

  const nodes: Node<BpmnNodeData>[] = [
    laneNode('l1', 'CAR-01', 'Producción'),
    laneNode('l2', 'CAR-02', 'Compras y Abastecimiento'),
    laneNode('l3', 'CAR-03', 'Gerencia General'),
    laneNode('l4', 'CAR-04', 'Administración y Finanzas'),
    laneNode('l5', 'CAR-05', 'Calidad'),
    workNode('ini', 'StartEvent', 'INI-01', 'Necesidad de compra', 'l1', 100),
    workNode('t1', 'UserTask', 'TSK-01', 'Registrar solicitud', 'l1', 300, {
      value: 24,
      unit: 'HOURS',
      iso8601String: 'PT24H',
      isPeremptory: false,
      enabled: true
    }),
    workNode('q1', 'QualityCheckpointEvent', 'QCP-01', 'Verificar solicitud completa', 'l2', 500),
    workNode('g1', 'ExclusiveGateway', 'GTW-01', '¿Solicitud completa?', 'l2', 700),
    workNode('t3', 'UserTask', 'TSK-03', 'Devolver solicitud', 'l2', 900),
    workNode('t4', 'UserTask', 'TSK-04', 'Solicitar tres cotizaciones', 'l2', 900, {
      value: 5,
      unit: 'BUSINESS_DAYS',
      iso8601String: 'P5D',
      isPeremptory: false,
      enabled: true
    }),
    workNode('t5', 'UserTask', 'TSK-05', 'Evaluar ofertas', 'l2', 1100),
    workNode('g2', 'ExclusiveGateway', 'GTW-02', '¿Supera $1.000.000?', 'l2', 1300),
    workNode('t6', 'UserTask', 'TSK-06', 'Autorizar compra (Gerencia)', 'l3', 1500),
    workNode('t8', 'UserTask', 'TSK-08', 'Autorizar compra (Admin)', 'l4', 1500),
    workNode('g3', 'ExclusiveGateway', 'GTW-03', '', 'l2', 1700), // Unión de decisión
    workNode('t9', 'UserTask', 'TSK-09', 'Emitir orden de compra', 'l2', 1900),
    workNode('p1', 'ParallelGateway', 'PAR-01', '', 'l2', 2100),
    workNode('t10', 'UserTask', 'TSK-10', 'Preparar depósito', 'l1', 2300),
    workNode('t12', 'UserTask', 'TSK-12', 'Programar pago', 'l4', 2300),
    workNode('p2', 'ParallelGateway', 'PAR-02', '', 'l2', 2500), // Unión paralela
    workNode('q2', 'QualityCheckpointEvent', 'QCP-02', 'Inspeccionar material recibido', 'l5', 2700, {
      value: 2,
      unit: 'BUSINESS_DAYS',
      iso8601String: 'P2D',
      isPeremptory: false,
      enabled: true
    }),
    workNode('g4', 'ExclusiveGateway', 'GTW-04', '¿Cumple especificación?', 'l5', 2900),
    workNode('t13', 'UserTask', 'TSK-13', 'Registrar no conformidad', 'l5', 3100),
    workNode('t14', 'UserTask', 'TSK-14', 'Actualizar evaluación proveedor', 'l2', 3100),
    workNode('fin', 'EndEvent', 'FIN-01', 'Compra cerrada', 'l2', 3300)
  ];

  const edges: Edge<SequenceFlowData>[] = [
    seqEdge('e1', 'ini', 't1'),
    seqEdge('e2', 't1', 'q1'),
    seqEdge('e3', 'q1', 'g1'),
    seqEdge('e4', 'g1', 't3', 'No'),
    seqEdge('e5', 't3', 't1'),
    seqEdge('e6', 'g1', 't4', 'Sí'),
    seqEdge('e7', 't4', 't5'),
    seqEdge('e8', 't5', 'g2'),
    seqEdge('e9', 'g2', 't6', 'Sí'),
    seqEdge('e10', 'g2', 't8', 'No'),
    seqEdge('e11', 't6', 'g3'),
    seqEdge('e12', 't8', 'g3'),
    seqEdge('e13', 'g3', 't9'),
    seqEdge('e14', 't9', 'p1'),
    seqEdge('e15', 'p1', 't10'),
    seqEdge('e16', 'p1', 't12'),
    seqEdge('e17', 't10', 'p2'),
    seqEdge('e18', 't12', 'p2'),
    seqEdge('e19', 'p2', 'q2'),
    seqEdge('e20', 'q2', 'g4'),
    seqEdge('e21', 'g4', 't13', 'No'),
    seqEdge('e22', 't13', 't9'),
    seqEdge('e23', 'g4', 't14', 'Sí'),
    seqEdge('e24', 't14', 'fin')
  ];

  const docControl = {
    documentTitle: 'Compras',
    documentCode: 'PRC-5354',
    version: '1.0',
    status: 'DRAFT' as const,
    authorName: 'Edgar',
    organizationUnit: 'Compras y Abastecimiento',
    updatedAt: '2026-12-21T00:00:00Z',
    processObjective: 'Objetivo',
    legalNormativeBasis: [],
    revisionHistory: []
  };

  it('cuenta exactamente 21 elementos, 19 pasos, 2 controles, 0 riesgos y 10 días hábiles según A.3 y D1', () => {
    const stats = computeUnifiedProcessStats(nodes);
    expect(stats.elementCount).toBe(21);
    expect(stats.checkpointCount).toBe(2);
    expect(stats.riskCount).toBe(0);
    expect(stats.leadTime.totalHours).toBe(80);
    expect(stats.leadTime.businessDays).toBe(10);

    const report = generateTechnicalReport(docControl, nodes, edges, pools);
    expect(report.totalElementsCount).toBe(21);
    expect(report.checkpointCount).toBe(2);
    expect(report.totalDirectCycleTimeHours).toBe(80);
    expect(report.totalDirectCycleTimeDays).toBe(10);

    // 19 pasos sin carriles ni compuertas de unión (GTW-03 y PAR-02)
    expect(report.chronologicalSteps.map((s) => s.standardId)).toEqual([
      'INI-01',
      'TSK-01',
      'QCP-01',
      'GTW-01',
      'TSK-03',
      'TSK-04',
      'TSK-05',
      'GTW-02',
      'TSK-06',
      'TSK-08',
      'TSK-09',
      'PAR-01',
      'TSK-10',
      'TSK-12',
      'QCP-02',
      'GTW-04',
      'TSK-13',
      'TSK-14',
      'FIN-01'
    ]);

    // Plazos en español sin HOURS/BUSINESS_DAYS/(PT24H)
    const stepT1 = report.chronologicalSteps.find((s) => s.standardId === 'TSK-01');
    const stepT4 = report.chronologicalSteps.find((s) => s.standardId === 'TSK-04');
    const stepQ2 = report.chronologicalSteps.find((s) => s.standardId === 'QCP-02');
    expect(stepT1?.sla).toBe('24 horas');
    expect(stepT4?.sla).toBe('5 días hábiles');
    expect(stepQ2?.sla).toBe('2 días hábiles');

    // No lista nombres vacíos en compuertas de decisión ni en políticas automáticas
    expect(report.decisionGateways.map((g) => g.standardId)).toEqual(['GTW-01', 'GTW-02', 'GTW-04']);
    const fakeProj: ProcessProjectFile = {
      formatVersion: '1.0',
      documentControl: docControl,
      pools,
      nodes,
      edges
    };
    const meta = autoGenerateManualMetadataFromGraph(fakeProj);
    const gwPolicy = meta.operationalPolicies?.find((p) => p.includes('compuerta(s) de control'));
    expect(gwPolicy).toContain('3 compuerta(s) de control');
    expect(gwPolicy).not.toContain(', ,');
  });

  it('RACI excluye compuertas paralelas y de unión/sin título dejando 16 filas exactas en Compras', () => {
    const raci = computeRaciMatrix(nodes, edges, pools);
    expect(raci.rows).toHaveLength(16);
    expect(raci.rows.some((r) => r.standardId.startsWith('PAR-'))).toBe(false);
    expect(raci.rows.some((r) => r.standardId === 'GTW-03')).toBe(false);
    expect(raci.rows.filter((r) => r.standardId.startsWith('GTW-')).map((r) => r.standardId)).toEqual([
      'GTW-01',
      'GTW-02',
      'GTW-04'
    ]);
  });

  it('formatea SLAs en español y redondea horas a días hábiles hacia arriba (D1)', () => {
    expect(formatSlaDurationEs({ value: 24, unit: 'HOURS', iso8601String: 'PT24H', isPeremptory: false, enabled: true })).toBe('24 horas');
    expect(formatSlaDurationEs({ value: 1, unit: 'HOURS', iso8601String: 'PT1H', isPeremptory: false, enabled: true })).toBe('1 hora');
    expect(formatSlaDurationEs({ value: 5, unit: 'BUSINESS_DAYS', iso8601String: 'P5D', isPeremptory: false, enabled: true })).toBe('5 días hábiles');
    expect(formatSlaDurationEs({ value: 1, unit: 'BUSINESS_DAYS', iso8601String: 'P1D', isPeremptory: false, enabled: true })).toBe('1 día hábil');
    expect(formatSlaDurationEs({ value: 24, unit: 'HOURS', iso8601String: 'PT24H', isPeremptory: false, enabled: false })).toBeNull();

    const subDayStats = computeUnifiedProcessStats([
      workNode('t_sub', 'UserTask', 'TSK-99', 'Corto', 'l1', 100, {
        value: 4,
        unit: 'HOURS',
        iso8601String: 'PT4H',
        isPeremptory: false,
        enabled: true
      })
    ]);
    expect(subDayStats.leadTime.totalHours).toBe(4);
    expect(subDayStats.leadTime.businessDays).toBe(1);
  });

  it('excluye compuertas de unión (GTW-03 y PAR-02) de fichas, traduce riesgos al español y numera secciones de corrido en Word (Ajuste 6 · C6 · PST-179)', async () => {
    // 1. Identificación exacta de compuertas de unión en Compras
    const joins = getJoinGatewayNodeIds(nodes, edges);
    expect(Array.from(joins).sort()).toEqual(['g3', 'p2']);

    const g3Node = nodes.find((n) => n.id === 'g3')!;
    const p2Node = nodes.find((n) => n.id === 'p2')!;
    expect(resolveProcessNodeDisplayTitle(g3Node, joins.has('g3'))).toBe('Unión');
    expect(resolveProcessNodeDisplayTitle(p2Node, joins.has('p2'))).toBe('Unión');

    // 2. Severidad de riesgos en español
    expect(formatRiskSeverityEs('MEDIUM', 'HIGH')).toBe('Media / Alto');
    expect(formatRiskSeverityEs('LOW', 'MEDIUM')).toBe('Baja / Medio');
    expect(formatRiskSeverityEs('HIGH', 'LOW')).toBe('Alta / Bajo');
    expect(formatRiskSeverityEs(undefined, undefined)).toBe('Sin definir');

    // 3. Word numera de corrido las mismas 8 secciones (1..8) que el Manual PDF (C6 + A7)
    const comprasProject: ProcessProjectFile = {
      formatVersion: '1.0',
      documentControl: docControl,
      pools,
      nodes,
      edges
    };
    const docxBytes = await buildDocxManualPackage(comprasProject);
    const docxHtml = (await mammoth.convertToHtml({ buffer: Buffer.from(docxBytes) })).value;
    expect(docxHtml).toContain('1. Objetivo, Alcance Operativo y Marco Normativo');
    expect(docxHtml).toContain('2. Políticas de Operación, Reglas de Negocio e Indicadores (KPIs)');
    expect(docxHtml).toContain('3. Mapa Gráfico del Proceso (Diagrama BPMN 2.0)');
    expect(docxHtml).toContain('4. Descripción Secuencial Paso a Paso de Actividades del Proceso');
    expect(docxHtml).toContain('5. Matriz SIPOC del Proceso');
    expect(docxHtml).toContain('6. Matriz de Asignación de Responsabilidades (RACI)');
    expect(docxHtml).toContain('7. Matriz de Riesgos Operativos');
    expect(docxHtml).toContain('8. Control de Cambios y Cuadro de Firmas');
    expect(docxHtml).not.toContain('Sin Título');
  });

  it('atraviesa compuertas de unión en precedingConditions (incluyendo cadenas y ciclos sin bucle infinito, Cierre Ajuste 6 · PST-180)', () => {
    // 1. Caso Compras: TSK-09 (tras GTW-03) y QCP-02 (tras PAR-02) nunca citan GTW-03 ni PAR-02
    const report = generateTechnicalReport(docControl, nodes, edges, pools);
    const stepT9 = report.chronologicalSteps.find((s) => s.standardId === 'TSK-09');
    const stepQ2 = report.chronologicalSteps.find((s) => s.standardId === 'QCP-02');
    const stepT4 = report.chronologicalSteps.find((s) => s.standardId === 'TSK-04');

    expect(stepT9?.precedingConditions).toContain('TSK-06 - Autorizar compra (Gerencia)');
    expect(stepT9?.precedingConditions).toContain('TSK-08 - Autorizar compra (Admin)');
    expect(stepT9?.precedingConditions).not.toContain('GTW-03');

    expect(stepQ2?.precedingConditions).toContain('TSK-10 - Preparar depósito');
    expect(stepQ2?.precedingConditions).toContain('TSK-12 - Programar pago');
    expect(stepQ2?.precedingConditions).not.toContain('PAR-02');

    // Condiciones previas que NO son uniones se mantienen intactas
    expect(stepT4?.precedingConditions).toBe('GTW-01 - ¿Solicitud completa? (Sí)');

    // Ningún paso del reporte menciona GTW-03 ni PAR-02 como condición previa
    for (const st of report.chronologicalSteps) {
      expect(st.precedingConditions).not.toContain('GTW-03');
      expect(st.precedingConditions).not.toContain('PAR-02');
    }

    // 2. Cadena de uniones (j1 -> j2 -> t_after) + ciclo entre uniones (j2 -> j1) sin bucle infinito
    const chainNodes: Node<BpmnNodeData>[] = [
      workNode('a1', 'UserTask', 'TSK-A1', 'Actividad A1', 'l1', 100),
      workNode('a2', 'UserTask', 'TSK-A2', 'Actividad A2', 'l1', 100),
      workNode('a3', 'UserTask', 'TSK-A3', 'Actividad A3', 'l1', 200),
      workNode('j1', 'ExclusiveGateway', 'GTW-J1', '', 'l1', 300),
      workNode('j2', 'ParallelGateway', 'PAR-J2', '', 'l1', 400),
      workNode('after', 'UserTask', 'TSK-FIN', 'Cierre final', 'l1', 500)
    ];
    const chainEdges: Edge<SequenceFlowData>[] = [
      seqEdge('ce1', 'a1', 'j1'),
      seqEdge('ce2', 'a2', 'j1'),
      seqEdge('ce3', 'j1', 'j2'),
      seqEdge('ce4', 'a3', 'j2'),
      seqEdge('ce5', 'j2', 'after')
    ];
    const chainReport = generateTechnicalReport(docControl, chainNodes, chainEdges, pools);
    const afterStep = chainReport.chronologicalSteps.find((s) => s.standardId === 'TSK-FIN');
    expect(afterStep?.precedingConditions).toContain('TSK-A1 - Actividad A1');
    expect(afterStep?.precedingConditions).toContain('TSK-A2 - Actividad A2');
    expect(afterStep?.precedingConditions).toContain('TSK-A3 - Actividad A3');
    expect(afterStep?.precedingConditions).not.toContain('GTW-J1');
    expect(afterStep?.precedingConditions).not.toContain('PAR-J2');

    // Ciclo de retorno hacia una unión (after -> j1) termina sin bucle infinito ni auto-referencia
    const cyclicEdges: Edge<SequenceFlowData>[] = [...chainEdges, seqEdge('ce_loop', 'after', 'j1')];
    const cyclicReport = generateTechnicalReport(docControl, chainNodes, cyclicEdges, pools);
    const cyclicAfter = cyclicReport.chronologicalSteps.find((s) => s.standardId === 'TSK-FIN');
    expect(cyclicAfter?.precedingConditions).toContain('TSK-A1 - Actividad A1');
    expect(cyclicAfter?.precedingConditions).not.toContain('TSK-FIN');
    expect(cyclicAfter?.precedingConditions).not.toContain('GTW-J1');
    expect(cyclicAfter?.precedingConditions).not.toContain('PAR-J2');
  });
});
