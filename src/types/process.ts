/**
 * ISO/IEC 19510 (BPMN 2.0) & ISO/IEC 11179 Strict Process Taxonomy & Model
 */

import type { Node, Edge } from '@xyflow/react';

export const BPMN_NODE_TYPES = {
  START_EVENT: 'StartEvent',
  END_EVENT: 'EndEvent',
  USER_TASK: 'UserTask',
  SERVICE_TASK: 'ServiceTask',
  MANUAL_TASK: 'ManualTask',
  EXCLUSIVE_GATEWAY: 'ExclusiveGateway',
  PARALLEL_GATEWAY: 'ParallelGateway',
  QUALITY_CHECKPOINT_EVENT: 'QualityCheckpointEvent',
  TIMER_BOUNDARY_EVENT: 'TimerBoundaryEvent',
  SUB_PROCESS: 'SubProcess',
  POOL_LANE: 'PoolLane',
  STICKY_NOTE: 'StickyNote',
} as const;

export type BpmnNodeType = typeof BPMN_NODE_TYPES[keyof typeof BPMN_NODE_TYPES];

export const TIME_UNIT_TYPES = {
  HOURS: 'HOURS',
  BUSINESS_DAYS: 'BUSINESS_DAYS',
  CALENDAR_DAYS: 'CALENDAR_DAYS',
} as const;

export type TimeUnitType = typeof TIME_UNIT_TYPES[keyof typeof TIME_UNIT_TYPES];

export const GATEWAY_RESOLUTION_TYPES = {
  VOLUNTARY_PAYMENT: 'VOLUNTARY_PAYMENT',
  SENTENCE_FINE: 'SENTENCE_FINE',
  PROBATION: 'PROBATION',
  DISMISSAL_ARCHIVE: 'DISMISSAL_ARCHIVE',
  CUSTOM: 'CUSTOM',
} as const;

export type GatewayResolutionType = typeof GATEWAY_RESOLUTION_TYPES[keyof typeof GATEWAY_RESOLUTION_TYPES];

export interface IsoDuration {
  value: number;
  unit: TimeUnitType;
  iso8601String: string;
  isPeremptory: boolean; // Plazo estricto / prioritario
  enabled?: boolean; // Control de activación / desactivación
}

export interface LaneDefinition {
  id: string;
  name: string;
  role: string;
  system: string;
  colorHex: string;
  order: number;
  /** Vínculo opcional con una oficina o cargo de un Organigrama (PST-131) */
  orgChartId?: string;
  orgNodeId?: string;
  orgNodeCode?: string;
  orgNodeName?: string;
}

export interface PoolDefinition {
  id: string;
  name: string;
  organization: string;
  lanes: LaneDefinition[];
}

export interface QualityCheckpointConfig {
  checkpointCode: string; // e.g. "QC-01"
  inspectionCriteria: string; // Criterio formal de inspección
  severity: 'CRITICAL' | 'MAJOR' | 'MINOR';
  sampleRatePercentage: number; // e.g. 100% o por muestreo
  responsibleRole: string;
  evidenceRequired: string; // Registro o acta de conformidad
}

export interface OperationalRiskConfig {
  riskId: string; // e.g. "RSK-01"
  description: string; // e.g. "Caducidad de plazo por omisión de cédula"
  probability?: 'LOW' | 'MEDIUM' | 'HIGH';
  impact?: 'LOW' | 'MEDIUM' | 'HIGH';
  mitigatingControl: string; // e.g. "Alerta temprana automatizada en bandeja VUPRA"
  controlType: 'PREVENTIVE' | 'DETECTIVE' | 'CORRECTIVE';
}

export interface SubProcessStep {
  id: string;
  stepNumber: number;
  title: string;
  description?: string;
  role: string;
  system: string;
  duration: string;
  inputs?: string[];
  outputs?: string[];
  qualityCheck?: string;
  risk?: string;
}

export interface CompressedNodeSnapshot {
  id: string;
  type?: string;
  relativeX: number;
  relativeY: number;
  width?: number;
  height?: number;
  data: BpmnNodeData;
}

export interface CompressedSubProcessSnapshot {
  nodes: CompressedNodeSnapshot[];
  internalEdges: Array<{
    id: string;
    source: string;
    target: string;
    data: SequenceFlowData;
  }>;
}

export interface SubProcessCanvasData {
  nodes: Node<BpmnNodeData>[];
  edges: Edge<SequenceFlowData>[];
}

export interface BpmnNodeData {
  standardId: string; // e.g. "TSK-01", "GTW-01", "QC-01", "TMR-01", "SUB-01"
  title: string;
  description: string;
  nodeType: BpmnNodeType;
  laneId: string;
  laneName?: string;
  roleName?: string;
  responsible?: string; // Responsable directo de la actividad
  itSystem: string; // Herramienta utilizada (software, planilla o manual)
  legalFramework: string; // Marco normativo, instructivo o procedimiento
  slaDuration?: IsoDuration;
  workTimeHours?: number; // Tiempo real de trabajo activo por caso (horas), independiente del plazo SLA (A11)
  gatewayResolutionType?: GatewayResolutionType;
  conditionLabel?: string;
  link?: string; // Enlace o URL externa asociada a la tarjeta
  processCode?: string; // Código de proceso asignado (e.g. "P01", "P02")
  processLevel?: number; // Nivel jerárquico del proceso (0 = Padre, 1 = N01, 2 = N02, etc.)
  inputs: string[]; // Insumos / Requisitos previos
  outputs: string[]; // Entregables / Salidas formales
  qualityCheckpoint?: QualityCheckpointConfig;
  operationalRisks: OperationalRiskConfig[];
  subProcessSteps?: SubProcessStep[]; // Pasos internos detallados del subproceso
  subProcessCanvas?: SubProcessCanvasData; // Lienzo interactivo interno multinivel (recursivo N niveles)
  compressedSnapshot?: CompressedSubProcessSnapshot;
  customBgColor?: string; // Color personalizado de fondo de la tarjeta (HEX/RGB)
  customBgOpacity?: number; // Nivel de opacidad / transparencia (0 a 100)
  customBorderColor?: string; // Color personalizado de borde de la tarjeta
  customHeaderBgColor?: string; // Color personalizado del recuadro del título / cabecera
  customHeaderTextColor?: string; // Color personalizado del Código/ID en cabecera
  customBadgeTextColor?: string; // Color personalizado de la etiqueta / badge de tipo
  customTitleTextColor?: string; // Color personalizado del título principal
  customDescriptionTextColor?: string; // Color personalizado de la descripción / detalle
  customMetaTextColor?: string; // Color personalizado de metadatos / pie (herramienta, responsable, plazo)
  customTextColor?: string; // Color personalizado general del texto de la tarjeta (legado / maestro)
  customFontSize?: number; // Tamaño de letra personalizado en px (ej: 10, 12, 14, 16, 18)
  displayMode?: 'full' | 'title_only'; // Modo de visualización: 'full' (completo) o 'title_only' (solo título)
  orientation?: 'horizontal' | 'vertical'; // Orientación: 'horizontal' (apaisado) o 'vertical' (columna)
  isLocked?: boolean; // Elemento fijado/bloqueado: no se arrastra y permite desplazar el lienzo al hacer clic y arrastrar sobre él
  presentationOrder?: number; // Orden secuencial manual en modo presentación (opcional)
  presentationDurationSeconds?: number; // Duración en segundos para auto-play en modo presentación (opcional)
  relatedNodeId?: string; // ID de tarjeta vinculada (asociación para StickyNote u otros)
  tags: string[];
  [key: string]: unknown;
}

export type EdgeRoutingMode = 'ORTHOGONAL' | 'CURVED';

export interface RelativeControlPoint {
  /** Progreso normalizado sobre el eje origen -> destino (0 = origen, 1 = destino). */
  t: number;
  /** Desplazamiento perpendicular en px respecto del segmento origen -> destino. */
  offset: number;
  /** Respaldo cuando origen y destino coinciden (dist < 1px). */
  fallbackDx?: number;
  fallbackDy?: number;
}

export interface MigratedEdgeAnchor {
  sourcePos: { x: number; y: number };
  targetPos: { x: number; y: number };
}

export interface SequenceFlowData {
  id: string;
  source: string;
  target: string;
  conditionText?: string;
  strokeColor?: string; // Color personalizado de la conexión
  strokeWidth?: number; // Grosor de línea
  isAnimated?: boolean; // Animación de flujo
  isDefault?: boolean;
  branchProbabilityPercent?: number; // Porcentaje de flujo en compuerta XOR para simulador (0..100, A11)
  isProbationOrAppeal?: boolean;
  isAssociation?: boolean; // Línea de asociación punteada (sin flecha)
  routingMode?: EdgeRoutingMode; // Excepción por conector: 'ORTHOGONAL' o 'CURVED' (si falta, hereda edgeStyle del proyecto)
  controlPointsCount?: number; // Cantidad de puntos de ajuste (1 a 4)
  relativeControlPoints?: RelativeControlPoint[]; // Puntos relativos al conector que acompañan nodos
  migratedAnchor?: MigratedEdgeAnchor; // Posiciones de origen/destino al migrar puntos legados para conservar 0px de desvío
  controlPoints?: Array<{ x: number; y: number }>; // Respaldo legado de coordenadas absolutas
  controlPoint?: { x: number; y: number }; // Punto de control para contracurva (retrocompatibilidad)
  labelPosition?: number; // Posición relativa de la etiqueta a lo largo de la línea (0.05 a 0.95)
  [key: string]: unknown;
}
