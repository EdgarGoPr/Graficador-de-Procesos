/**
 * Catálogo estructurado de comandos para el generador "Texto a BPMN" (PST-127).
 *
 * Convención de formato:
 *  - Plantillas (`template`): las partes que el usuario debe completar van encerradas entre [ ].
 *  - Ejemplos (`example` y `TEXT_TO_BPMN_FULL_EXAMPLE`): esas mismas partes completadas van entre { }.
 *
 * Al insertar en el editor o analizar con `analyzeText`, `stripExampleBraces` quita las llaves `{ }`
 * para dejar texto natural válido tanto para el analizador local como para la IA integrada (Gemini).
 */
import type { BpmnNodeType } from '../../types/process';

export type CommandCategoryId = 'structure' | 'tasks' | 'flow' | 'attributes';

export interface CommandCategory {
  id: CommandCategoryId;
  label: string;
}

export interface TextToBpmnCommandItem {
  id: string;
  order: number;
  category: CommandCategoryId;
  title: string;
  nodeType?: BpmnNodeType;
  prefix: string;
  summary: string;
  /** Sintaxis con campos a completar entre [ ]. */
  template: string;
  /** Variante alternativa opcional (con [ ]). */
  altTemplate?: string;
  /** Ejemplo del comando con los campos completados entre { }. */
  example: string;
  /** Palabras clave o disparadores reconocidos por el analizador. */
  keywords: string[];
  /** Recomendación breve para el analizador local y la IA. */
  tip: string;
}

export const COMMAND_CATEGORIES: CommandCategory[] = [
  { id: 'structure', label: 'Estructura' },
  { id: 'tasks', label: 'Tareas y Eventos' },
  { id: 'flow', label: 'Decisiones y Flujo' },
  { id: 'attributes', label: 'Atributos (SLA / Sistemas)' }
];

export const TEXT_TO_BPMN_GOLDEN_RULES: string[] = [
  'Escribí un paso por línea y siempre numerado (1., 2., 3.…) para mantener el orden exacto y habilitar bucles seguros con "al paso [N]".',
  'Usá siempre el mismo nombre de rol o área con Mayúscula Inicial (idealmente el nombre exacto del catálogo ABM).',
  'Redactá acciones breves en 3.ª persona ("registra", "aprueba", "emite"): el sistema arma títulos claros en infinitivo de hasta 8 palabras.',
  'Aplicá un solo cambio de flujo por línea: no mezcles una decisión con un bloque en paralelo en la misma oración.',
  'Colocá herramientas/sistemas y plazos (SLA) al final de la acción, antes del punto.'
];

export const TEXT_TO_BPMN_COMMANDS: TextToBpmnCommandItem[] = [
  {
    id: 'start-event',
    order: 1,
    category: 'structure',
    title: 'Inicio del proceso',
    nodeType: 'StartEvent',
    prefix: 'INI',
    summary: 'Define el disparador inicial del proceso. Colocalo siempre en la línea 1 (si se omite, se crea "Inicio del proceso").',
    template: '1. El proceso comienza cuando [evento o acción disparadora].',
    example: '1. El proceso comienza cuando {un cliente envía un pedido de compra por portal web}.',
    keywords: ['El proceso comienza cuando', 'El procedimiento inicia cuando', 'El trámite se inicia con', 'empieza al', 'a partir de'],
    tip: 'El disparador se convierte automáticamente en participio (ej. "Pedido de compra enviado por portal web").'
  },
  {
    id: 'user-task',
    order: 2,
    category: 'tasks',
    title: 'Tarea de usuario',
    nodeType: 'UserTask',
    prefix: 'TSK',
    summary: 'Estructura base para cualquier tarea operativa o administrativa ejecutada por un rol o área.',
    template: '[N]. [Rol o Área]: [verbo en 3.ª persona y objeto].',
    altTemplate: '[N]. [Rol o Área] [verbo en 3.ª persona y objeto].',
    example: '2. {Ventas}: {registra el pedido}.',
    keywords: ['Rol: acción', 'Sujeto en Mayúscula + verbo', 'El cliente / ciudadano / proveedor'],
    tip: 'Si un paso omite el rol, hereda el carril del paso anterior y muestra un aviso de "rol inferido".'
  },
  {
    id: 'sla-and-tool',
    order: 3,
    category: 'attributes',
    title: 'Herramientas / sistemas IT y plazos (SLA)',
    prefix: 'SLA / IT',
    summary: 'Asigna automáticamente el sistema informático y el plazo SLA a cualquier tarea sin ensuciar su título.',
    template: '[N]. [Rol o Área]: [acción] en el sistema [Nombre del Sistema] en un plazo de [cantidad] [horas / días hábiles / días corridos].',
    altTemplate: '[N]. [Rol o Área]: [acción] por [herramienta] dentro de los [cantidad] [días hábiles / días corridos].',
    example: '2. {Ventas}: {registra el pedido} en el sistema {SAP} en un plazo de {24 horas}.',
    keywords: ['SAP', 'GDE', 'ERP', 'Excel', 'correo electrónico', 'portal web', 'WhatsApp', 'en el sistema X', 'en un plazo de', 'dentro de los', 'antes de las'],
    tip: 'Unidades admitidas: horas/hs/h, días/días hábiles, días corridos/calendario, semanas (×5 días hábiles) y meses (×30 días corridos).'
  },
  {
    id: 'quality-checkpoint',
    order: 4,
    category: 'tasks',
    title: 'Punto de control de calidad',
    nodeType: 'QualityCheckpointEvent',
    prefix: 'QCP',
    summary: 'Crea un control de verificación o auditoría cuando la acción comienza con un verbo de control.',
    template: '[N]. [Rol o Área]: verifica [qué se controla o valida].',
    example: '3. {Ventas}: verifica {la documentación del pedido} en un plazo de {24 horas}.',
    keywords: ['controla', 'verifica', 'inspecciona', 'audita', 'valida', 'constata', 'comprueba'],
    tip: 'Podés combinarlo con una condición en el paso siguiente ("Si no está completa...") para modelar rechazos o subsanaciones.'
  },
  {
    id: 'service-task',
    order: 5,
    category: 'tasks',
    title: 'Tarea automática / de sistema',
    nodeType: 'ServiceTask',
    prefix: 'SRV',
    summary: 'Representa ejecuciones automáticas de software, integraciones o notificaciones del sistema.',
    template: '[N]. [Rol o Área]: [acción] automáticamente.',
    altTemplate: '[N]. El sistema [acción automática].',
    example: '9. {Sistemas}: {notifica la orden al proveedor} automáticamente por {correo electrónico}.',
    keywords: ['automáticamente', 'automático', 'automática', 'El sistema ...', 'Un sistema ...'],
    tip: 'Indicar el rol adelante (ej. "Sistemas:") ubica la tarea en un carril específico sin advertencias.'
  },
  {
    id: 'manual-task',
    order: 6,
    category: 'tasks',
    title: 'Tarea manual física',
    nodeType: 'ManualTask',
    prefix: 'MNL',
    summary: 'Se detecta al combinar un verbo físico con un objeto físico, o al aclarar "en papel" / "físicamente".',
    template: '[N]. [Rol o Área]: recibe [objeto físico] y [acción física opcional].',
    altTemplate: '[N]. [Rol o Área]: firma [documento] en papel.',
    example: '11. {Depósito}: recibe {la mercadería} e inspecciona {la calidad}.',
    keywords: ['recibe', 'entrega', 'devuelve', 'traslada', 'despacha', 'mercadería', 'paquetes', 'materiales', 'en papel', 'físicamente'],
    tip: 'Si encadenás un verbo de control con "e" o "y" ("recibe la mercadería e inspecciona la calidad"), crea la tarea manual y luego el punto de control.'
  },
  {
    id: 'subprocess',
    order: 7,
    category: 'tasks',
    title: 'Subproceso',
    nodeType: 'SubProcess',
    prefix: 'SUB',
    summary: 'Encapsula un procedimiento reutilizable o de mayor detalle en un bloque SubProcess.',
    template: '[N]. [Rol o Área]: [acción del subproceso] (subproceso).',
    altTemplate: '[N]. [Rol o Área]: ejecuta el subproceso de [nombre].',
    example: '6. {Compras}: {ejecuta la evaluación de proveedores} (subproceso).',
    keywords: ['(subproceso)', '(sub-proceso)', 'subproceso de', 'se ejecuta el procedimiento'],
    tip: 'La marca "(subproceso)" se quita automáticamente del título del nodo para mantenerlo limpio.'
  },
  {
    id: 'timer-event',
    order: 8,
    category: 'tasks',
    title: 'Temporizador / espera',
    nodeType: 'TimerBoundaryEvent',
    prefix: 'TMR',
    summary: 'Modela esperas obligatorias, vencimientos de plazos o ventanas de recepción.',
    template: '[N]. Se espera [cantidad] [horas / días hábiles / días corridos] para [motivo de la espera].',
    altTemplate: '[N]. Transcurridos [cantidad] [días hábiles / días corridos], [acción siguiente].',
    example: '10. Se espera {5 días corridos} para {recibir el envío}.',
    keywords: ['Se espera', 'Se esperan', 'Aguarda', 'Esperar', 'Transcurridos', 'Transcurridas'],
    tip: 'El plazo indicado se guarda también como duración SLA estructurada en el evento.'
  },
  {
    id: 'xor-binary',
    order: 9,
    category: 'flow',
    title: 'Decisión binaria (2 vías)',
    nodeType: 'ExclusiveGateway',
    prefix: 'GTW',
    summary: 'Divide el flujo en dos caminos etiquetados ("Sí" / "No"). Soporta comparadores numéricos y paso directo.',
    template: '[N]. Si [condición], [Rol A] [acción si cumple]; si no, [Rol B] [acción si no cumple].',
    altTemplate: '[N]. Si [variable] supera [valor], [Rol A] [acción]; si no, pasa directo a [Área o paso siguiente].',
    example: '5. Si {el monto} supera {$500.000}, {Gerencia Financiera} {autoriza el presupuesto} dentro de los {2 días hábiles}; si no, pasa directo a {Compras}.',
    keywords: ['Si ...,', '; si no,', 'caso contrario', 'de lo contrario', 'supera (>)', 'es menor a (<)', 'es igual a (=)', 'pasa directo a'],
    tip: 'Si ambas ramas con tareas continúan el flujo principal, el generador agrega automáticamente la compuerta de unión.'
  },
  {
    id: 'xor-multiway',
    order: 10,
    category: 'flow',
    title: 'Decisión múltiple (N vías)',
    nodeType: 'ExclusiveGateway',
    prefix: 'GTW',
    summary: 'Evalúa una variable con 3 o más valores posibles y crea la compuerta de división y su unión automática.',
    template: '[N]. Si el [variable] es [valor 1], [Rol A] [acción 1]; si es [valor 2], [Rol B] [acción 2]; si es [valor 3], [Rol C] [acción 3].',
    example: '7. Si el {riesgo} es {bajo}, {Compras} {aprueba la orden}; si es {medio}, {Jefatura} {revisa la orden}; si es {alto}, {Dirección} {resuelve la orden}.',
    keywords: ['Si el [variable] es', '; si es', 'bajo / medio / alto / crítico', 'leve / moderado / grave'],
    tip: 'Cuando todos los valores son niveles (bajo, medio, alto, crítico), la compuerta se titula automáticamente "¿Nivel de [variable]?".'
  },
  {
    id: 'loop-return',
    order: 11,
    category: 'flow',
    title: 'Bucle / retorno a un paso anterior',
    prefix: 'LOOP',
    summary: 'Redirige una rama condicional hacia una tarea anterior para reprocesar o subsanar sin crear bucles infinitos.',
    template: '[N]. Si [condición de error o rechazo], [Rol o Área] [acción correctiva] y vuelve al paso [número de paso anterior].',
    altTemplate: '[N]. Si [condición], [Rol o Área] [acción] y vuelve a [verbo y objeto de la tarea anterior].',
    example: '4. Si {la documentación no está completa}, {Ventas} {solicita corrección} por {correo electrónico} y vuelve al paso {2}.',
    keywords: ['vuelve al paso N', 'regresa al paso N', 'retorna al paso N', 'se repite desde el paso N', 'vuelve a [tarea]'],
    tip: 'Escribilo siempre dentro de una condición ("Si...") para que exista una salida válida del ciclo.'
  },
  {
    id: 'parallel-gateway',
    order: 12,
    category: 'flow',
    title: 'Tareas en paralelo (AND)',
    nodeType: 'ParallelGateway',
    prefix: 'PAR',
    summary: 'Ejecuta dos o más actividades al mismo tiempo y sincroniza su finalización con una compuerta de unión.',
    template: '[N]. En paralelo, [Rol A] [acción A] y [Rol B] [acción B].',
    example: '8. En paralelo, {Compras} {emite la orden de compra} y {Tesorería} {reserva los fondos}.',
    keywords: ['En paralelo,', 'Simultáneamente,', 'Al mismo tiempo,', 'Paralelamente,', '[Rol A] ... y [Rol B] ...'],
    tip: 'Se crean automáticamente la compuerta PAR de apertura ("En paralelo") y la compuerta PAR de cierre.'
  },
  {
    id: 'end-event',
    order: 13,
    category: 'structure',
    title: 'Cierre en rama y Fin del proceso',
    nodeType: 'EndEvent',
    prefix: 'FIN',
    summary: 'Cierra una rama alternativa con resultado propio o declara el resultado final del proceso.',
    template: '[N]. Fin: [resultado final del proceso].',
    altTemplate: '[N]. Si [condición de rechazo], [Rol o Área] [acción previa] y el proceso termina como "[Nombre del fin alternativo]".',
    example: '12. Si {la mercadería no cumple}, {Depósito} {devuelve la mercadería} y el proceso termina como "{Compra rechazada}".\n14. Fin: {compra cerrada y abonada}.',
    keywords: ['Fin:', 'Final:', 'Cierre:', 'el proceso termina como "..."', 'finaliza', 'concluye', 'archiva', 'rechaza', 'cancela'],
    tip: 'Si el último paso no declara un fin explícito, el generador crea automáticamente un cierre con el participio de la última tarea.'
  }
];

/**
 * Ejemplo práctico integrador que aplica los 13 comandos con los valores completados entre { }.
 * Al quitar las llaves con `stripExampleBraces`, se analiza con 0 advertencias y cubre los 10 tipos BPMN.
 */
export const TEXT_TO_BPMN_FULL_EXAMPLE_MARKED = [
  '1. El proceso comienza cuando {un cliente envía un pedido de compra por portal web}.',
  '2. {Ventas}: {registra el pedido} en el sistema {SAP}.',
  '3. {Ventas}: verifica {la documentación del pedido} en un plazo de {24 horas}.',
  '4. Si {la documentación no está completa}, {Ventas} {solicita corrección} por {correo electrónico} y vuelve al paso {2}.',
  '5. Si {el monto} supera {$500.000}, {Gerencia Financiera} {autoriza el presupuesto} dentro de los {2 días hábiles}; si no, pasa directo a {Compras}.',
  '6. {Compras}: {ejecuta la evaluación de proveedores} (subproceso).',
  '7. Si el {riesgo} es {bajo}, {Compras} {aprueba la orden}; si es {medio}, {Jefatura} {revisa la orden}; si es {alto}, {Dirección} {resuelve la orden}.',
  '8. En paralelo, {Compras} {emite la orden de compra} y {Tesorería} {reserva los fondos}.',
  '9. {Sistemas}: {notifica la orden al proveedor} automáticamente por {correo electrónico}.',
  '10. Se espera {5 días corridos} para {recibir el envío}.',
  '11. {Depósito}: recibe {la mercadería} e inspecciona {la calidad}.',
  '12. Si {la mercadería no cumple}, {Depósito} {devuelve la mercadería} y el proceso termina como "{Compra rechazada}".',
  '13. {Contaduría}: {registra la factura} en {SAP} y {paga la orden} dentro de los {3 días hábiles}.',
  '14. Fin: {compra cerrada y abonada}.'
].join('\n');

/** Quita las llaves visuales `{ }` de un ejemplo para obtener el texto listo para cargar en el editor. */
export function stripExampleBraces(markedText: string): string {
  return markedText.replace(/\{([^{}]+)\}/g, '$1');
}

export const TEXT_TO_BPMN_FULL_EXAMPLE_CLEAN = stripExampleBraces(TEXT_TO_BPMN_FULL_EXAMPLE_MARKED);
