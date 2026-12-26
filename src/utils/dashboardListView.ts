import type { ProcessGroupSummary, ProjectSummary } from '../types/project';
import type { OrgChartStatus, OrgChartSummary } from '../types/orgChart';

export type DashboardViewMode = 'cards' | 'list';
export type SortDirection = 'asc' | 'desc';

export const PROJECTS_VIEW_MODE_STORAGE_KEY = 'ps_projects_view_mode';
export const ORGCHARTS_VIEW_MODE_STORAGE_KEY = 'ps_orgcharts_view_mode';

export type ProjectSortKey = 'code' | 'title' | 'author' | 'nodes' | 'leadTime' | 'updatedAt';
export type OrgChartSortKey = 'code' | 'title' | 'status' | 'units';

export interface SortState<K extends string> {
  key: K | null;
  direction: SortDirection;
}

/**
 * Lee el modo de vista guardado en localStorage.
 * Ante cualquier error o valor inválido devuelve 'cards' sin lanzar excepciones.
 */
export function readViewModePreference(
  storageKey: string,
  storage?: Pick<Storage, 'getItem'> | null
): DashboardViewMode {
  try {
    const store = storage !== undefined ? storage : typeof window !== 'undefined' ? window.localStorage : null;
    if (!store) return 'cards';
    const raw = store.getItem(storageKey);
    return raw === 'list' ? 'list' : 'cards';
  } catch {
    return 'cards';
  }
}

/**
 * Guarda el modo de vista en localStorage ignorando errores de cuota o privacidad.
 */
export function writeViewModePreference(
  storageKey: string,
  mode: DashboardViewMode,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  try {
    const store = storage !== undefined ? storage : typeof window !== 'undefined' ? window.localStorage : null;
    if (!store) return;
    store.setItem(storageKey, mode);
  } catch {
    // Silencioso: no mostrar error al usuario si localStorage falla
  }
}

export function toggleSortState<K extends string>(prev: SortState<K>, clickedKey: K): SortState<K> {
  if (prev.key === clickedKey) {
    return {
      key: clickedKey,
      direction: prev.direction === 'asc' ? 'desc' : 'asc'
    };
  }
  return {
    key: clickedKey,
    direction: 'asc'
  };
}

export function getAriaSortValue<K extends string>(
  state: SortState<K>,
  columnKey: K
): 'ascending' | 'descending' | 'none' {
  if (state.key !== columnKey) return 'none';
  return state.direction === 'asc' ? 'ascending' : 'descending';
}

function compareStringsEs(a: string, b: string): number {
  return a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });
}

export function computeLeadTimeScoreHours(summary: Pick<ProjectSummary, 'totalLeadTimeBusinessDays' | 'totalLeadTimeHours'>): number {
  if (summary.totalLeadTimeBusinessDays > 0) {
    return summary.totalLeadTimeBusinessDays * 8;
  }
  return summary.totalLeadTimeHours || 0;
}

export function formatLeadTimeCompact(summary: Pick<ProjectSummary, 'totalLeadTimeBusinessDays' | 'totalLeadTimeHours'>): string {
  return summary.totalLeadTimeBusinessDays > 0
    ? `${summary.totalLeadTimeBusinessDays}d háb.`
    : `${summary.totalLeadTimeHours}h`;
}

export function sortProcessGroups(
  groups: ReadonlyArray<ProcessGroupSummary>,
  sort: SortState<ProjectSortKey>
): ProcessGroupSummary[] {
  if (!sort.key) return [...groups];
  const factor = sort.direction === 'asc' ? 1 : -1;
  const key = sort.key;

  return [...groups].sort((a, b) => {
    let cmp = 0;
    switch (key) {
      case 'code':
        cmp = compareStringsEs(a.documentCode || '', b.documentCode || '');
        break;
      case 'title':
        cmp = compareStringsEs(a.documentTitle || '', b.documentTitle || '');
        break;
      case 'author':
        cmp = compareStringsEs(a.authorName || '', b.authorName || '');
        break;
      case 'nodes':
        cmp = (a.latestVersion.nodeCount || 0) - (b.latestVersion.nodeCount || 0);
        break;
      case 'leadTime':
        cmp = computeLeadTimeScoreHours(a.latestVersion) - computeLeadTimeScoreHours(b.latestVersion);
        break;
      case 'updatedAt':
        cmp =
          new Date(a.latestVersion.updatedAt).getTime() -
          new Date(b.latestVersion.updatedAt).getTime();
        break;
    }
    if (cmp !== 0) return cmp * factor;
    return compareStringsEs(a.documentCode || '', b.documentCode || '');
  });
}

const ORG_STATUS_ORDER: Record<OrgChartStatus, number> = {
  DRAFT: 0,
  IN_REVIEW: 1,
  APPROVED: 2,
  EFFECTIVE: 3
};

export function sortOrgCharts(
  items: ReadonlyArray<OrgChartSummary>,
  sort: SortState<OrgChartSortKey>
): OrgChartSummary[] {
  if (!sort.key) return [...items];
  const factor = sort.direction === 'asc' ? 1 : -1;
  const key = sort.key;

  return [...items].sort((a, b) => {
    let cmp = 0;
    switch (key) {
      case 'code':
        cmp = compareStringsEs(a.code || '', b.code || '');
        break;
      case 'title':
        cmp = compareStringsEs(a.title || '', b.title || '');
        break;
      case 'status':
        cmp = (ORG_STATUS_ORDER[a.status] ?? 0) - (ORG_STATUS_ORDER[b.status] ?? 0);
        break;
      case 'units':
        cmp = (a.nodeCount || 0) - (b.nodeCount || 0);
        break;
    }
    if (cmp !== 0) return cmp * factor;
    return compareStringsEs(a.code || '', b.code || '');
  });
}

export function formatListDateShort(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yy = String(date.getFullYear()).slice(-2);
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yy} ${hh}:${min}`;
}

export function formatListDateOnly(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yy = String(date.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

export function formatListDateLong(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('es-AR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatListDateCompact(isoDate: string): string {
  return formatListDateShort(isoDate);
}

export interface FloatingMenuRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface FloatingMenuPlacement {
  top: number;
  left: number;
  maxHeight: number;
  direction: 'down' | 'up';
}

/**
 * Calcula la posición fija exacta de un menú desplegable midiendo su alto real (PST-196 / PST-197):
 * - Abre hacia abajo si entra con margen de 8 px sin tapar el botón.
 * - Si no entra abajo, abre hacia arriba si entra sin tapar el botón.
 * - Si no entra completo en ningún lado, elige el lado con mayor espacio y limita maxHeight con scroll interno.
 */
export function computeFloatingMenuPosition(params: {
  anchorRect: FloatingMenuRect;
  menuWidth: number;
  menuHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  margin?: number;
  gap?: number;
}): FloatingMenuPlacement {
  const margin = params.margin ?? 8;
  const gap = params.gap ?? 6;
  const { anchorRect, menuWidth, menuHeight, viewportWidth, viewportHeight } = params;

  const safeWidth = Math.max(120, Math.min(Math.ceil(menuWidth), viewportWidth - margin * 2));
  const left = Math.min(
    Math.floor(viewportWidth - margin - safeWidth),
    Math.max(margin, Math.floor(anchorRect.right - safeWidth))
  );

  const effectiveHeight = Math.ceil(menuHeight);
  const topDown = Math.ceil(anchorRect.bottom + gap);
  const spaceBelow = Math.max(0, Math.floor(viewportHeight - margin - topDown));
  const bottomUp = Math.floor(anchorRect.top - gap);
  const spaceAbove = Math.max(0, Math.floor(bottomUp - margin));

  if (effectiveHeight <= spaceBelow) {
    return {
      top: topDown,
      left,
      maxHeight: spaceBelow,
      direction: 'down'
    };
  }

  if (effectiveHeight <= spaceAbove) {
    return {
      top: Math.max(margin, bottomUp - effectiveHeight),
      left,
      maxHeight: spaceAbove,
      direction: 'up'
    };
  }

  if (spaceAbove > spaceBelow) {
    const maxHeight = Math.max(48, spaceAbove);
    const clampedHeight = Math.min(effectiveHeight, maxHeight);
    return {
      top: Math.max(margin, bottomUp - clampedHeight),
      left,
      maxHeight,
      direction: 'up'
    };
  }

  const maxHeight = Math.max(48, spaceBelow);
  return {
    top: Math.min(Math.max(margin, viewportHeight - margin - maxHeight), topDown),
    left,
    maxHeight,
    direction: 'down'
  };
}
