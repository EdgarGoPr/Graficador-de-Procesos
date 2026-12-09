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

export type OrgChartPermission = 'READ_ONLY' | 'EDITOR' | 'APPROVER';

/** Normaliza una versión documental a formato mayor.menor (ej. "1" -> "1.0"). */
export function normalizeOrgVersion(raw?: string | null): string {
  const clean = (raw || '').trim().replace(/^v/i, '');
  const match = /^(\d+)(?:\.(\d+))?$/.exec(clean);
  if (!match) return '1.0';
  return `${parseInt(match[1], 10)}.${parseInt(match[2] || '0', 10)}`;
}

/** Formatea una versión unificada para mostrar en ficha, listado y encabezado (ej. "v1.0"). */
export function formatOrgVersion(raw?: string | null): string {
  return `v${normalizeOrgVersion(raw)}`;
}

/** Formatea una fecha ISO en formato 24 horas legible (DD/MM/AAAA HH:MM). */
export function formatOrgDateTime24h(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('es-AR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}

export function hasOrgEditAccess(perm?: OrgChartPermission | null): boolean {
  return perm === 'EDITOR' || perm === 'APPROVER';
}

export function hasOrgApproveAccess(perm?: OrgChartPermission | null): boolean {
  return perm === 'APPROVER';
}

export function isOrgChartLocked(chart?: Pick<OrgChartFile, 'status'> | null): boolean {
  return chart?.status === 'APPROVED' || chart?.status === 'EFFECTIVE';
}

export function canModifyOrgChartContent(
  perm?: OrgChartPermission | null,
  chart?: Pick<OrgChartFile, 'status'> | null
): boolean {
  return hasOrgEditAccess(perm) && !isOrgChartLocked(chart);
}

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
  /** Control documental ISO 9001 7.5 / ISO 45001 7.5 */
  preparedBy?: string;
  preparedByUserId?: string | null;
  reviewedBy?: string;
  reviewedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  effectiveDate?: string;
  changeReason?: string;
  /** Política configurable: impide que el autor apruebe su propio organigrama. */
  preventSelfApproval?: boolean;
  /** Política configurable: bloquea la aprobación mientras existan avisos de estructura abiertos. */
  blockApprovalWithWarnings?: boolean;
  nodes: OrgChartNode[];
}

export interface OrgChartRevision {
  id: string;
  orgChartId: string;
  version: string;
  status: OrgChartStatus;
  authorName: string;
  reviewedBy: string;
  approvedBy: string;
  approvedAt: string | null;
  effectiveDate: string;
  changeReason: string;
  createdAt: string;
  snapshot?: OrgChartFile;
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
  /** Texto indexado de unidades, titulares y cargos para filtrado rápido en listado. */
  searchText?: string;
  updatedAt: string;
  createdAt: string;
}

export interface OrgChartSearchIndexItem {
  orgChartId: string;
  orgCode: string;
  orgTitle: string;
  nodeId: string;
  nodeCode: string;
  unitName: string;
  holderName: string;
  roleTitle: string;
}

export interface OrgBreadcrumbItem {
  orgChartId: string;
  orgCode: string;
  orgTitle: string;
  viaUnitCode?: string;
  viaUnitName?: string;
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
