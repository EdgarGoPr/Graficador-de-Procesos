/**
 * Fixtures del generador "Texto a BPMN" (PST-123): los 3 textos de prueba reales y el grafo esperado.
 * Un nodo esperado se identifica por tipo + comienzo del título (sin acentos ni mayúsculas);
 * las uniones se identifican por tipo y título vacío.
 */
import type { BpmnNodeType } from '../../src/types/process';

export interface ExpectedNode {
  key: string;
  type: BpmnNodeType;
  title: string;
  lane?: string;
}

export interface ExpectedCase {
  name: string;
  text: string;
  lanes: string[];
  nodes: ExpectedNode[];
  /** [desde, hasta, etiqueta?] */
  edges: Array<[string, string, string?]>;
}

export const CASE_1: ExpectedCase = {
  name: 'Caso 1 (numerado)',
  text: [
    '1. Solicitante del Área Requirente carga la solicitud de compra en el sistema SAP.',
    '2. Jefe de Área revisa y aprueba la solicitud en un plazo de 48 horas.',
    '3. Si el monto supera $500.000, Gerencia Financiera autoriza la compra; si no, pasa directo a Compras.',
    '4. Compras solicita tres cotizaciones a proveedores.',
    '5. Compras compara las cotizaciones y selecciona al proveedor.',
    '6. Si ninguna cotización cumple, vuelve al paso 4.',
    '7. En paralelo, Compras emite la orden de compra y Tesorería reserva los fondos.',
    '8. Depósito recibe la mercadería e inspecciona la calidad.',
    '9. Si la mercadería no cumple, Depósito la devuelve al proveedor y el proceso termina como "Compra rechazada".',
    '10. Contaduría registra la factura y paga al proveedor.',
    '11. Fin: compra cerrada.'
  ].join('\n'),
  lanes: ['Solicitante del Área Requirente', 'Jefe de Área', 'Gerencia Financiera', 'Compras', 'Tesorería', 'Depósito', 'Contaduría'],
  nodes: [
    { key: 'S', type: 'StartEvent', title: 'Inicio' },
    { key: 'T1', type: 'UserTask', title: 'Cargar solicitud de compra', lane: 'Solicitante del Área Requirente' },
    { key: 'T2', type: 'UserTask', title: 'Revisar y aprobar solicitud', lane: 'Jefe de Área' },
    { key: 'G1', type: 'ExclusiveGateway', title: '¿Monto > $500.000?' },
    { key: 'T3', type: 'UserTask', title: 'Autorizar compra', lane: 'Gerencia Financiera' },
    { key: 'T4', type: 'UserTask', title: 'Solicitar', lane: 'Compras' },
    { key: 'T5', type: 'UserTask', title: 'Comparar cotizaciones', lane: 'Compras' },
    { key: 'G2', type: 'ExclusiveGateway', title: '¿Alguna cotización cumple?' },
    { key: 'P1', type: 'ParallelGateway', title: 'En paralelo' },
    { key: 'T6', type: 'UserTask', title: 'Emitir orden de compra', lane: 'Compras' },
    { key: 'T7', type: 'UserTask', title: 'Reservar fondos', lane: 'Tesorería' },
    { key: 'P2', type: 'ParallelGateway', title: '' },
    { key: 'T8', type: 'ManualTask', title: 'Recibir mercadería', lane: 'Depósito' },
    { key: 'Q1', type: 'QualityCheckpointEvent', title: 'Inspeccionar calidad', lane: 'Depósito' },
    { key: 'G3', type: 'ExclusiveGateway', title: '¿Mercadería conforme?' },
    { key: 'T9', type: 'ManualTask', title: 'Devolver al proveedor', lane: 'Depósito' },
    { key: 'E1', type: 'EndEvent', title: 'Compra rechazada' },
    { key: 'T10', type: 'UserTask', title: 'Registrar factura y pagar', lane: 'Contaduría' },
    { key: 'E2', type: 'EndEvent', title: 'Compra cerrada' }
  ],
  edges: [
    ['S', 'T1'], ['T1', 'T2'], ['T2', 'G1'], ['G1', 'T3', 'Sí'], ['G1', 'T4', 'No'], ['T3', 'T4'], ['T4', 'T5'],
    ['T5', 'G2'], ['G2', 'T4', 'No'], ['G2', 'P1', 'Sí'], ['P1', 'T6'], ['P1', 'T7'], ['T6', 'P2'], ['T7', 'P2'],
    ['P2', 'T8'], ['T8', 'Q1'], ['Q1', 'G3'], ['G3', 'T9', 'No'], ['T9', 'E1'], ['G3', 'T10', 'Sí'], ['T10', 'E2']
  ]
};

export const CASE_2: ExpectedCase = {
  name: 'Caso 2 (prosa)',
  text:
    'El proceso comienza cuando un ciudadano presenta un reclamo por la web. La Mesa de Entradas registra el reclamo y le ' +
    'asigna un número de expediente. Luego, el Área Técnica analiza el reclamo. Si el reclamo es procedente, el Área ' +
    'Técnica elabora un informe; caso contrario, Mesa de Entradas notifica al ciudadano el rechazo y se archiva el ' +
    'expediente. Después del informe, Asuntos Jurídicos emite un dictamen dentro de los 5 días hábiles. Cuando el ' +
    'dictamen está listo, la Dirección firma la resolución. Finalmente, Mesa de Entradas notifica la resolución al ' +
    'ciudadano por correo electrónico.',
  lanes: ['Mesa de Entradas', 'Área Técnica', 'Asuntos Jurídicos', 'Dirección'],
  nodes: [
    { key: 'S', type: 'StartEvent', title: 'Reclamo presentado por la web' },
    { key: 'T1', type: 'UserTask', title: 'Registrar reclamo', lane: 'Mesa de Entradas' },
    { key: 'T2', type: 'UserTask', title: 'Analizar reclamo', lane: 'Área Técnica' },
    { key: 'G1', type: 'ExclusiveGateway', title: '¿Reclamo procedente?' },
    { key: 'T3', type: 'UserTask', title: 'Elaborar informe', lane: 'Área Técnica' },
    { key: 'T4', type: 'UserTask', title: 'Notificar rechazo', lane: 'Mesa de Entradas' },
    { key: 'E1', type: 'EndEvent', title: 'Expediente archivado' },
    { key: 'T5', type: 'UserTask', title: 'Emitir dictamen', lane: 'Asuntos Jurídicos' },
    { key: 'T6', type: 'UserTask', title: 'Firmar resolución', lane: 'Dirección' },
    { key: 'T7', type: 'UserTask', title: 'Notificar resolución', lane: 'Mesa de Entradas' },
    { key: 'E2', type: 'EndEvent', title: 'Resolución notificada' }
  ],
  edges: [
    ['S', 'T1'], ['T1', 'T2'], ['T2', 'G1'], ['G1', 'T3', 'Sí'], ['G1', 'T4', 'No'], ['T4', 'E1'], ['T3', 'T5'],
    ['T5', 'T6'], ['T6', 'T7'], ['T7', 'E2']
  ]
};

export const CASE_3: ExpectedCase = {
  name: 'Caso 3 (Rol: tarea)',
  text: [
    'Mesa de Entradas: Recibe el expediente.',
    'Mesa de Entradas: Controla que la documentación esté completa.',
    'Si la documentación no está completa, Mesa de Entradas solicita subsanación al presentante y vuelve a recibir el expediente.',
    'Área Técnica: Realiza la inspección en campo (subproceso).',
    'Área Técnica: Clasifica el riesgo como bajo, medio o alto.',
    'Si el riesgo es bajo, Área Técnica aprueba directamente; si es medio, Jefatura revisa el caso; si es alto, Dirección resuelve.',
    'Se espera 10 días corridos para recibir observaciones.',
    'Mesa de Entradas: Notifica la resolución y archiva el expediente.'
  ].join('\n'),
  lanes: ['Mesa de Entradas', 'Área Técnica', 'Jefatura', 'Dirección'],
  nodes: [
    { key: 'S', type: 'StartEvent', title: 'Inicio' },
    { key: 'T1', type: 'UserTask', title: 'Recibir expediente', lane: 'Mesa de Entradas' },
    { key: 'Q1', type: 'QualityCheckpointEvent', title: 'Controlar documentación', lane: 'Mesa de Entradas' },
    { key: 'G1', type: 'ExclusiveGateway', title: '¿Documentación completa?' },
    { key: 'T2', type: 'UserTask', title: 'Solicitar subsanación', lane: 'Mesa de Entradas' },
    { key: 'SP', type: 'SubProcess', title: 'Realizar inspección en campo', lane: 'Área Técnica' },
    { key: 'T3', type: 'UserTask', title: 'Clasificar riesgo', lane: 'Área Técnica' },
    { key: 'G2', type: 'ExclusiveGateway', title: '¿Nivel de riesgo?' },
    { key: 'T4', type: 'UserTask', title: 'Aprobar', lane: 'Área Técnica' },
    { key: 'T5', type: 'UserTask', title: 'Revisar caso', lane: 'Jefatura' },
    { key: 'T6', type: 'UserTask', title: 'Resolver', lane: 'Dirección' },
    { key: 'J', type: 'ExclusiveGateway', title: '' },
    { key: 'TM', type: 'TimerBoundaryEvent', title: 'Esperar 10 días corridos' },
    { key: 'T7', type: 'UserTask', title: 'Notificar resolución', lane: 'Mesa de Entradas' },
    { key: 'E1', type: 'EndEvent', title: 'Expediente archivado' }
  ],
  edges: [
    ['S', 'T1'], ['T1', 'Q1'], ['Q1', 'G1'], ['G1', 'T2', 'No'], ['T2', 'T1'], ['G1', 'SP', 'Sí'], ['SP', 'T3'],
    ['T3', 'G2'], ['G2', 'T4', 'Bajo'], ['G2', 'T5', 'Medio'], ['G2', 'T6', 'Alto'], ['T4', 'J'], ['T5', 'J'],
    ['T6', 'J'], ['J', 'TM'], ['TM', 'T7'], ['T7', 'E1']
  ]
};

export const ALL_CASES = [CASE_1, CASE_2, CASE_3];
