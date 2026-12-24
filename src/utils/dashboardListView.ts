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

export function formatListDateCompact(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}
