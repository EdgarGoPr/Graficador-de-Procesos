import { Node, Edge } from '@xyflow/react';
import { BpmnNodeData, EdgeRoutingMode, SequenceFlowData, PoolDefinition } from './process';

export type ProjectEdgeStyle = 'curved' | 'orthogonal';
export type Iso9001Edition = '2015' | '2026';
import { PrintFrame } from './printFrame';
import { ProcessDocumentationVault } from './ai';
import type { RaciRoleType } from './raci';

/**
 * ISO/IEC 11179 & ISO 9001:2015 Document Control and Project Schema
 */

export interface DocumentRevision {
  revisionDate: string; // ISO 8601 UTC timestamp: "YYYY-MM-DDTHH:mm:ssZ"
  version: string; // e.g. "v1.0", "v1.1"
  author: string;
  changeDescription: string;
}

export interface ProcessKpiDefinition {
  id: string;
  name: string;
  formula: string;
  target: string;
  frequency: string;
  responsible: string;
}

export interface ProcessGlossaryTerm {
  id: string;
  term: string;
  definition: string;
}

export interface ProcessManualMetadata {
  detailedScope?: string; // Alcance detallado: inicio y fin operativo
  operationalPolicies?: string[]; // Políticas y reglas de negocio del procedimiento
  glossary?: ProcessGlossaryTerm[]; // Glosario de términos y siglas
  kpis?: ProcessKpiDefinition[]; // Indicadores clave de desempeño (KPIs)
  associatedRecords?: string[]; // Formularios, registros y anexos vinculados
  preparedByRole?: string; // Cargo de quien elaboró
  reviewedByName?: string; // Nombre de quien revisó
  reviewedByRole?: string; // Cargo de quien revisó
  reviewedByUserId?: string; // Usuario que registró la revisión (A3)
  reviewedAt?: string; // Fecha/hora ISO de revisión (A3)
  approvedByName?: string; // Nombre de quien aprobó
  approvedByRole?: string; // Cargo de quien aprobó
  approvedByUserId?: string; // Usuario que aprobó (A3)
  approvedAt?: string; // Fecha/hora ISO de aprobación (A3)
  approvalChangeReason?: string; // Motivo de emisión/aprobación (A3)
  /** D2: exigir revisor distinto del autor antes de aprobar (desactivado por defecto en existentes). */
  requireReviewerDistinctFromAuthor?: boolean;
  /** Impedir que el propio autor apruebe el proceso. */
  preventSelfApproval?: boolean;
  /** Participantes con permiso EDITOR habilitados además como aprobadores del proceso (A3). */
  approverUserIds?: string[];
  effectiveDate?: string; // Fecha de entrada en vigencia
  additionalObservations?: string; // Notas o consideraciones adicionales para el PDF
  /** E1: marca explícita de que el usuario revisó/confirmó el objetivo del proceso (para distinguir textos automáticos heredados). */
  objectiveConfirmed?: boolean;
}

export interface ProjectDocumentControl {
  documentTitle: string;
  documentCode: string; // e.g. "PRC-TF-2026-001"
  version: string;
  authorName: string;
  createdByEmail?: string;
  createdByUserId?: string;
  organizationUnit: string; // e.g. "Tribunal Administrativo de Faltas - Secretaría General"
  processObjective: string;
  createdAt: string; // ISO 8601 UTC
  updatedAt: string; // ISO 8601 UTC
  status: 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'EFFECTIVE';
  /** Edición de ISO 9001 elegida para este proyecto (D3: 2015 por defecto, opcional 2026). */
  iso9001Edition?: Iso9001Edition;
  legalNormativeBasis: string[]; // Leyes, ordenanzas y decretos base
  revisionHistory: DocumentRevision[];
  manualMetadata?: ProcessManualMetadata;
}

export interface ProcessCatalogItemLink {
  name: string;
  url: string;
}

export interface ProcessCatalogs {
  tools?: string[];
  responsibles?: string[];
  frameworks?: string[];
  links?: ProcessCatalogItemLink[];
}

export interface ProcessProjectFile {
  schemaVersion: '1.0.0';
  /** Identificador estable del proyecto (lo asigna el servidor; compartido por todas sus versiones). */
  projectId?: string;
  documentControl: ProjectDocumentControl;
  pools: PoolDefinition[];
  nodes: Node<BpmnNodeData>[];
  edges: Edge<SequenceFlowData>[];
  printFrames?: PrintFrame[];
  documentationVault?: ProcessDocumentationVault;
  catalogs?: ProcessCatalogs;
  /** Ediciones manuales de la matriz RACI por nodo y rol (PST-115). */
  raciOverrides?: Record<string, Record<string, RaciRoleType>>;
  /** Organigrama organizacional de referencia vinculado opcionalmente (PST-131). */
  linkedOrgChartId?: string;
  /** Estilo de trazado por defecto del proyecto: 'curved' para legados, 'orthogonal' para nuevos (PST-141). */
  edgeStyle?: ProjectEdgeStyle;
  /** Alias interno sincronizado con edgeStyle (PST-138). */
  defaultRoutingMode?: EdgeRoutingMode;
  /** Versión congelada/inmutable guardada manualmente: no admite ediciones ni autoguardado (A5). */
  isFrozenVersion?: boolean;
  /** Marca el borrador editable activo vinculado a versiones congeladas (A5). */
  isWorkingDraft?: boolean;
  fileName?: string; // e.g. "2026-09-01_proc-tribunal-faltas-v1.json"
}

export interface ProjectSummary {
  fileName: string;
  documentTitle: string;
  documentCode: string;
  version: string;
  authorName: string;
  createdByEmail?: string;
  createdByUserId?: string;
  /** Identificador estable del proyecto: todas sus versiones comparten este valor. */
  projectId?: string;
  /** Propietario registrado en el servidor y permiso efectivo del usuario actual. */
  ownerUserId?: string | null;
  myPermission?: 'READ_ONLY' | 'COMMENTS' | 'EDITOR' | null;
  organizationUnit: string;
  updatedAt: string;
  nodeCount: number;
  totalLeadTimeHours: number;
  totalLeadTimeBusinessDays: number;
  riskCount: number;
  checkpointCount: number;
  status?: 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'EFFECTIVE';
  iso9001Edition?: Iso9001Edition;
  isFrozenVersion?: boolean;
  isWorkingDraft?: boolean;
}

export interface ProcessGroupSummary {
  groupKey: string;
  documentTitle: string;
  documentCode: string;
  organizationUnit: string;
  authorName: string;
  createdByEmail?: string;
  createdByUserId?: string;
  latestVersion: ProjectSummary;
  versions: ProjectSummary[];
  versionCount: number;
}
