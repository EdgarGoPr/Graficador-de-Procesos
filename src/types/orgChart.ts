/**
 * ProcesStudio - Tipos del Módulo Independiente de Organigramas (PST-128)
 */

export type OrgUnitKind =
  | 'EXECUTIVE'
  | 'MANAGEMENT'
  | 'DEPARTMENT'
  | 'OFFICE'
  | 'POSITION'
  | 'STAFF';

export type OrgChartStatus = 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'EFFECTIVE';

export type OrgChartLayoutDirection = 'TB' | 'LR';

export type OrgChartPermission = 'READ_ONLY' | 'EDITOR';

export interface OrgChartNode {
  id: string;
  code: string;
  name: string;
  roleTitle?: string;
  holderName?: string;
  unitKind: OrgUnitKind;
  parentId: string | null;
  isStaff?: boolean;
  headcount?: number;
  colorHex?: string;
  description?: string;
  /** Enlace opcional al organigrama detallado de esta oficina/área */
  linkedOrgChartId?: string;
  position: { x: number; y: number };
}

export interface OrgChartFile {
  schemaVersion: '1.0.0';
  id: string;
  code: string;
  title: string;
  organizationName: string;
  scopeUnit: string;
  layoutDirection: OrgChartLayoutDirection;
  version: string;
  status: OrgChartStatus;
  authorName: string;
  ownerUserId?: string | null;
  createdAt: string;
  updatedAt: string;
  /** Último correlativo usado por prefijo (UO, STF, CRG) para no reutilizar códigos borrados. */
  codeCounters?: Record<string, number>;
  /** Posiciones guardadas por orientación (Vertical/Horizontal) para cambio reversible. */
  positionsByDirection?: Partial<Record<OrgChartLayoutDirection, Record<string, { x: number; y: number }>>>;
  nodes: OrgChartNode[];
}

export interface OrgChartSummary {
  id: string;
  code: string;
  title: string;
  organizationName: string;
  scopeUnit: string;
  status: OrgChartStatus;
  version: string;
  nodeCount: number;
  ownerUserId?: string | null;
  authorName: string;
  myPermission: OrgChartPermission;
  isOwner: boolean;
  updatedAt: string;
  createdAt: string;
}

export interface OrgChartMember {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  organizationUnit: string;
  permissionLevel: OrgChartPermission;
  assignedAt: string;
  isOwner: boolean;
}

export interface OrgChartLinkedProjectRef {
  fileName: string;
  projectId: string;
  documentCode: string;
  documentTitle: string;
  version: string;
  updatedAt: string;
  linkedAtProjectLevel: boolean;
  linkedLanes: { laneId: string; laneName: string; orgNodeId?: string }[];
}
