import type { OrgChartFile } from '../types/orgChart';

export interface OrgChartSnapshot {
  chart: OrgChartFile;
  description: string;
  timestamp: number;
}

export const MAX_ORG_HISTORY = 50;

export function createOrgSnapshot(chart: OrgChartFile, description = 'Cambio en organigrama'): OrgChartSnapshot {
  return {
    chart: JSON.parse(JSON.stringify(chart)) as OrgChartFile,
    description,
    timestamp: Date.now()
  };
}

export function pushOrgHistory(history: OrgChartSnapshot[], snapshot: OrgChartSnapshot): OrgChartSnapshot[] {
  const next = [...history, snapshot];
  if (next.length > MAX_ORG_HISTORY) {
    return next.slice(next.length - MAX_ORG_HISTORY);
  }
  return next;
}
