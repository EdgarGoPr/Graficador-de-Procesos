import { describe, expect, it } from 'vitest';
import type { Edge, Node } from '@xyflow/react';
import {
  analyzeText,
  buildDiagramFromText,
  buildTitle,
  conditionToQuestion,
  extractRole,
  extractSla,
  extractTool,
  participlePhrase,
  stripLeadingConnectors,
  toInfinitive,
  toParticiple,
  type TextToBpmnResult
} from '../src/services/textToBpmn';
import { runQualityAudit } from '../src/services/qualityLinter';
import { autoLayoutProcessCanvas, findOverlaps, NODE_MARGIN } from '../src/utils/layoutGeometry';
import type { BpmnNodeData, SequenceFlowData } from '../src/types/process';
import type { ProcessProjectFile } from '../src/types/project';
import { ALL_CASES, CASE_1, CASE_2, CASE_3, type ExpectedCase } from './fixtures/textToBpmnCases';

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

function wrap(built: TextToBpmnResult): ProcessProjectFile {
  const now = '2026-12-03T00:00:00.000Z';
  return {
    schemaVersion: '1.0.0',
    documentControl: {
      documentTitle: 'Prueba',
      documentCode: 'PRC-0001',
      version: 'v1.0',
      authorName: 'Analista',
      organizationUnit: 'Calidad',
      processObjective: 'Objetivo',
      createdAt: now,
      updatedAt: now,
      status: 'DRAFT',
      legalNormativeBasis: [],
      revisionHistory: []
    },
    pools: [{ id: 'pool_1', name: 'Prueba', organization: 'Calidad', lanes: built.lanes }],
    nodes: built.nodes,
    edges: built.edges
  };
}

/** Empareja cada nodo esperado con uno generado (tipo + comienzo del título; '' = título vacío). */
function matchNodes(spec: ExpectedCase, res: TextToBpmnResult) {
  const used = new Set<string>();
  const map = new Map<string, Node<BpmnNodeData>>();
  for (const exp of spec.nodes) {
    const found = res.nodes.find(
      (n) =>
        !used.has(n.id) &&
        n.type === exp.type &&
        (exp.title === '' ? n.data.title === '' : fold(n.data.title).startsWith(fold(exp.title)))
    );
    if (found) {
      used.add(found.id);
      map.set(exp.key, found);
    }
  }
  return map;
}

function measure(spec: ExpectedCase, res: TextToBpmnResult) {
  const laneNames = res.lanes.map((l) => l.name);
  const lanesOk = spec.lanes.filter((l) => laneNames.includes(l)).length;
  const extraLanes = laneNames.filter((l) => !spec.lanes.includes(l)).length;
  const map = matchNodes(spec, res);
  const typesOk = spec.nodes.filter((n) => {
    const m = map.get(n.key);
    return m && (!n.lane || m.data.laneName === n.lane);
  }).length;
  const extraNodes = res.nodes.length - map.size;
  const edgeOf = (a: string, b: string): Edge<SequenceFlowData> | undefined => {
    const s = map.get(a);
    const t = map.get(b);
    return s && t ? res.edges.find((e) => e.source === s.id && e.target === t.id) : undefined;
  };
  const edgesOk = spec.edges.filter(([a, b]) => edgeOf(a, b)).length;
  const labeled = spec.edges.filter(([, , l]) => l);
  const labelsOk = labeled.filter(([a, b, l]) => edgeOf(a, b)?.data?.conditionText === l).length;
  const extraEdges = res.edges.length - edgesOk;
  return { lanesOk, extraLanes, typesOk, extraNodes, edgesOk, extraEdges, labelsOk, labeledTotal: labeled.length, map, edgeOf };
}

describe('Generador Texto a BPMN: casos reales (PST-123)', () => {
  it.each(ALL_CASES.map((c) => [c.name, c] as const))('%s: carriles, tipos, conexiones y etiquetas al 100 %%', (_name, spec) => {
    const res = buildDiagramFromText(spec.text)!;
    const m = measure(spec, res);
    expect(res.lanes.map((l) => l.name)).toEqual(spec.lanes);
    expect(m.typesOk).toBe(spec.nodes.length);
    expect(m.extraNodes).toBe(0);
    expect(m.edgesOk).toBe(spec.edges.length);
    expect(m.extraEdges).toBe(0);
    expect(m.labelsOk).toBe(m.labeledTotal);
  });

  it.each(ALL_CASES.map((c) => [c.name, c] as const))('%s: 0 errores críticos del Auditor y 0 superposiciones', (_name, spec) => {
    const laidOut = autoLayoutProcessCanvas(wrap(buildDiagramFromText(spec.text)!));
    const audit = runQualityAudit(laidOut.nodes, laidOut.edges, laidOut.pools);
    expect(audit.issues.filter((i) => i.severity === 'CRITICAL')).toEqual([]);
    expect(audit.issues.filter((i) => i.severity === 'WARNING')).toEqual([]);
    const work = laidOut.nodes.filter((n) => n.type !== 'PoolLane' && n.type !== 'StickyNote');
    expect(findOverlaps(work, NODE_MARGIN)).toEqual([]);
  });

  it('caso 1: SAP en el paso 1, 48 h en el paso 2 y sin carriles "En" ni "Fin"', () => {
    const res = buildDiagramFromText(CASE_1.text)!;
    const { map } = measure(CASE_1, res);
    expect(map.get('T1')!.data.itSystem).toBe('SAP');
    expect(map.get('T2')!.data.slaDuration).toMatchObject({ value: 48, unit: 'HOURS' });
    expect(res.lanes.map((l) => l.name)).not.toContain('En');
    expect(res.lanes.map((l) => l.name)).not.toContain('Fin');
    // Ninguna herramienta ni responsable inventados
    res.nodes.filter((n) => n.id !== map.get('T1')!.id).forEach((n) => expect(n.data.itSystem).toBe(''));
    res.nodes.forEach((n) => expect(n.data.responsible).toBe(''));
    expect(res.lanes.every((l) => l.role === l.name && l.system === '')).toBe(true);
  });

  it('caso 2: inicio con disparador, SLA de 5 días hábiles, correo electrónico y títulos sin conectores', () => {
    const res = buildDiagramFromText(CASE_2.text)!;
    const { map } = measure(CASE_2, res);
    expect(map.get('S')!.data.title).toBe('Reclamo presentado por la web');
    expect(map.get('T5')!.data.slaDuration).toMatchObject({ value: 5, unit: 'BUSINESS_DAYS' });
    expect(fold(map.get('T7')!.data.itSystem)).toBe('correo electronico');
    res.nodes.forEach((n) => expect(n.data.title).not.toMatch(/^(luego|despu[eé]s|cuando|finalmente)\b/i));
  });

  it('caso 3: temporizador de 10 días corridos y bucle hacia "Recibir expediente"', () => {
    const res = buildDiagramFromText(CASE_3.text)!;
    const { map, edgeOf } = measure(CASE_3, res);
    expect(map.get('TM')!.data.slaDuration).toMatchObject({ value: 10, unit: 'CALENDAR_DAYS' });
    expect(edgeOf('T2', 'T1')).toBeDefined();
    expect(res.lanes).toHaveLength(4);
  });

  it('tabla de precisión (se imprime para el plan de acción)', () => {
    const rows = ALL_CASES.map((spec) => {
      const m = measure(spec, buildDiagramFromText(spec.text)!);
      return {
        caso: spec.name,
        carriles: `${m.lanesOk}/${spec.lanes.length} (+${m.extraLanes})`,
        tipos: `${m.typesOk}/${spec.nodes.length} (+${m.extraNodes})`,
        conexiones: `${m.edgesOk}/${spec.edges.length} (+${m.extraEdges})`,
        etiquetas: `${m.labelsOk}/${m.labeledTotal}`
      };
    });
    console.table(rows);
    expect(rows).toHaveLength(3);
  });
});

describe('Generador Texto a BPMN: etapas (PST-123)', () => {
  it('infinitivo y participio', () => {
    const pairs: Array<[string, string]> = [
      ['recibe', 'recibir'], ['emite', 'emitir'], ['resuelve', 'resolver'], ['devuelve', 'devolver'], ['evalúa', 'evaluar'],
      ['envía', 'enviar'], ['aprueba', 'aprobar'], ['elabora', 'elaborar'], ['ofrece', 'ofrecer'], ['incluye', 'incluir']
    ];
    pairs.forEach(([v, inf]) => expect(toInfinitive(v)).toBe(inf));
    expect(toParticiple('presentar', false, false)).toBe('presentado');
    expect(toParticiple('devolver', true, true)).toBe('devueltas');
  });

  it('conectores iniciales', () => {
    expect(stripLeadingConnectors('Luego, el Área Técnica analiza').text).toBe('el Área Técnica analiza');
    expect(stripLeadingConnectors('Después del informe, Asuntos Jurídicos emite').text).toBe('Asuntos Jurídicos emite');
    expect(stripLeadingConnectors('Cuando el dictamen está listo, la Dirección firma').text).toBe('la Dirección firma');
    expect(stripLeadingConnectors('En paralelo, Compras emite')).toEqual({ text: 'Compras emite', parallel: true });
  });

  it('rol: stopwords, "Rol: acción" y sujeto a mitad de la frase', () => {
    expect(extractRole('El proceso comienza cuando…').role).toBeNull();
    expect(extractRole('En paralelo, Compras emite').role).toBeNull();
    expect(extractRole('Mesa de Entradas: Recibe el expediente')).toMatchObject({ role: { name: 'Mesa de Entradas' }, action: 'recibe el expediente' });
    expect(extractRole('la Dirección firma la resolución').role?.name).toBe('Dirección');
    expect(extractRole('Tesorería la reserva').role?.name).toBe('Tesorería');
  });

  it('SLA y herramienta', () => {
    expect(extractSla('emite un dictamen dentro de los 5 días hábiles').sla).toMatchObject({ value: 5, unit: 'BUSINESS_DAYS' });
    expect(extractSla('se espera 10 días corridos').sla).toMatchObject({ value: 10, unit: 'CALENDAR_DAYS' });
    expect(extractSla('responde antes de las 48 h').sla).toMatchObject({ value: 48, unit: 'HOURS' });
    expect(extractSla('resuelve en dos semanas').sla).toMatchObject({ value: 10, unit: 'BUSINESS_DAYS' });
    expect(extractTool('carga la solicitud en el sistema SAP')).toEqual({ text: 'carga la solicitud', tool: 'SAP' });
    expect(extractTool('notifica por correo electrónico').tool).toBe('Correo electrónico');
    expect(extractTool('registra el pedido').tool).toBeUndefined();
  });

  it('preguntas afirmativas', () => {
    expect(conditionToQuestion('si el monto supera $500.000')).toMatchObject({ question: '¿Monto > $500.000?', negated: false });
    expect(conditionToQuestion('si ninguna cotización cumple')).toMatchObject({ question: '¿Alguna cotización cumple?', negated: true });
    expect(conditionToQuestion('si la documentación no está completa')).toMatchObject({ question: '¿Documentación completa?', negated: true });
    expect(conditionToQuestion('si la mercadería no cumple').question).toBe('¿Mercadería conforme?');
    expect(conditionToQuestion('si el riesgo es bajo')).toMatchObject({ variable: 'riesgo', value: 'bajo' });
  });

  it('títulos', () => {
    expect(buildTitle('notifica al ciudadano el rechazo')).toBe('Notificar rechazo');
    expect(buildTitle('controla que la documentación esté completa')).toBe('Controlar documentación');
    expect(buildTitle('registra el reclamo y le asigna un número de expediente')).toBe('Registrar reclamo y asignar número de expediente');
    expect(participlePhrase('un ciudadano presenta un reclamo por la web')).toBe('Reclamo presentado por la web');
    expect(participlePhrase('se archiva el expediente')).toBe('Expediente archivado');
  });
});

describe('Generador Texto a BPMN: casos borde (PST-123)', () => {
  it('texto vacío o sin contenido → null, sin excepción', () => {
    expect(buildDiagramFromText('')).toBeNull();
    expect(buildDiagramFromText('   \n  \n')).toBeNull();
    expect(buildDiagramFromText('1.\n2.')).toBeNull();
  });

  it('un solo paso → inicio, tarea y fin conectados', () => {
    const res = buildDiagramFromText('Mesa de Entradas recibe la solicitud.')!;
    expect(res.nodes.map((n) => n.type)).toEqual(['StartEvent', 'UserTask', 'EndEvent']);
    expect(res.edges).toHaveLength(2);
    expect(res.nodes[1].data.title).toBe('Recibir solicitud');
    expect(res.nodes[2].data.title).toBe('Solicitud recibida');
  });

  it('paso sin rol → hereda el carril anterior y avisa', () => {
    const analysis = analyzeText(['Compras recibe el pedido.', 'Luego se registra el pedido en el sistema.'].join('\n'))!;
    const res = analysis.diagram;
    expect(res.lanes.map((l) => l.name)).toEqual(['Compras']);
    expect(analysis.warnings.some((w) => w.code === 'ROLE_INFERRED' && w.stepNumber === 2)).toBe(true);
  });

  it('texto sin ningún rol → un carril "Proceso" y un aviso', () => {
    const analysis = analyzeText('Se recibe el pedido. Se registra el pedido.')!;
    expect(analysis.diagram.lanes.map((l) => l.name)).toEqual(['Proceso']);
    expect(analysis.warnings.some((w) => w.code === 'NO_ROLES')).toBe(true);
  });

  it('bucle a un paso inexistente → aviso y la rama continúa', () => {
    const analysis = analyzeText(
      ['1. Compras solicita cotizaciones.', '2. Si ninguna cotización cumple, vuelve al paso 9.', '3. Compras emite la orden.'].join('\n')
    )!;
    expect(analysis.warnings.some((w) => w.code === 'LOOP_TARGET_NOT_FOUND')).toBe(true);
    const res = analysis.diagram;
    const gtw = res.nodes.find((n) => n.type === 'ExclusiveGateway')!;
    const out = res.edges.filter((e) => e.source === gtw.id);
    expect(out.map((e) => e.data?.conditionText).sort()).toEqual(['No', 'Sí']);
    const laidOut = autoLayoutProcessCanvas(wrap(res));
    expect(runQualityAudit(laidOut.nodes, laidOut.edges, laidOut.pools).criticalCount).toBe(0);
  });

  it('"Fin: X" crea un solo fin con ese nombre, sin tarea extra', () => {
    const res = buildDiagramFromText(['Compras emite la orden.', 'Fin: orden emitida.'].join('\n'))!;
    expect(res.nodes.map((n) => n.type)).toEqual(['StartEvent', 'UserTask', 'EndEvent']);
    expect(res.nodes[2].data.title).toBe('Orden emitida');
  });

  it('carriles con alias se fusionan ("Mesa de entrada" = "Mesa de Entradas")', () => {
    const res = buildDiagramFromText(['Mesa de Entradas recibe el expediente.', 'Mesa de entrada registra el expediente.'].join('\n'))!;
    expect(res.lanes.map((l) => l.name)).toEqual(['Mesa de Entradas']);
  });

  it('el catálogo ABM normaliza el nombre y aporta el sistema del carril, no de la tarea', () => {
    const res = buildDiagramFromText('mesa de entradas recibe el expediente.', [
      { name: 'Operador de Recepción', organizationUnit: 'Mesa de Entradas', defaultSystem: 'GDE', colorHex: '#123456' }
    ])!;
    expect(res.lanes[0]).toMatchObject({ name: 'Mesa de Entradas', role: 'Operador de Recepción', system: 'GDE' });
    expect(res.nodes[1].data.itSystem).toBe('');
    expect(res.nodes[1].data.responsible).toBe('Operador de Recepción');
  });

  it('Service Task solo cuando lo hace el sistema; persona + sistema es User Task', () => {
    const res = buildDiagramFromText(
      ['Mesa de Entradas carga el pedido en el sistema SAP.', 'El sistema envía un mail automático al solicitante.'].join('\n')
    )!;
    expect(res.nodes[1].type).toBe('UserTask');
    expect(res.nodes[2].type).toBe('ServiceTask');
  });
});
