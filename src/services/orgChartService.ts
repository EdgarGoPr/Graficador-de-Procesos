import { api } from './apiClient';
import type {
  OrgChartFile,
  OrgChartLinkedProjectRef,
  OrgChartMember,
  OrgChartPermission,
  OrgChartRevision,
  OrgChartSearchIndexItem,
  OrgChartSummary
} from '../types/orgChart';

export const OrgChartService = {
  async list(): Promise<OrgChartSummary[]> {
    const res = await api<{ orgCharts: OrgChartSummary[] }>('GET', '/org-charts');
    return res.orgCharts || [];
  },

  async getSearchIndex(): Promise<OrgChartSearchIndexItem[]> {
    const res = await api<{ items: OrgChartSearchIndexItem[] }>('GET', '/org-charts/search-index');
    return res.items || [];
  },

  async get(id: string): Promise<{
    orgChart: OrgChartFile;
    access: { permission: OrgChartPermission; isOwner: boolean; ownerUserId: string | null };
  }> {
    return api('GET', `/org-charts/${encodeURIComponent(id)}`);
  },

  async create(orgChart: Partial<OrgChartFile>): Promise<{
    id: string;
    code: string;
    orgChart: OrgChartFile;
    codeReassignedFrom: string | null;
  }> {
    return api('POST', '/org-charts', { body: { orgChart } });
  },

  async save(
    id: string,
    orgChart: OrgChartFile,
    opts?: { changeReason?: string; saveVersion?: boolean; isAutoSave?: boolean }
  ): Promise<{ id: string; code: string; orgChart: OrgChartFile }> {
    return api('PUT', `/org-charts/${encodeURIComponent(id)}`, {
      body: {
        orgChart,
        ...(opts?.changeReason ? { changeReason: opts.changeReason } : {}),
        ...(opts?.saveVersion ? { saveVersion: true } : {}),
        ...(opts?.isAutoSave ? { isAutoSave: true } : {})
      }
    });
  },

  async listRevisions(id: string): Promise<OrgChartRevision[]> {
    const res = await api<{ revisions: OrgChartRevision[] }>('GET', `/org-charts/${encodeURIComponent(id)}/revisions`);
    return res.revisions || [];
  },

  async createRevision(id: string, changeReason?: string): Promise<{ orgChart: OrgChartFile }> {
    return api('POST', `/org-charts/${encodeURIComponent(id)}/revisions`, {
      body: changeReason ? { changeReason } : {}
    });
  },

  async restoreRevision(
    id: string,
    revisionId: string
  ): Promise<{ orgChart: OrgChartFile }> {
    return api('POST', `/org-charts/${encodeURIComponent(id)}/revisions/${encodeURIComponent(revisionId)}/restore`, {
      body: {}
    });
  },

  async duplicate(id: string, title?: string): Promise<{ id: string; code: string; orgChart: OrgChartFile }> {
    return api('POST', `/org-charts/${encodeURIComponent(id)}/duplicate`, { body: title ? { title } : {} });
  },

  async remove(id: string): Promise<void> {
    await api('DELETE', `/org-charts/${encodeURIComponent(id)}`);
  },

  async listMembers(id: string): Promise<{
    orgChartId: string;
    ownerUserId: string | null;
    members: OrgChartMember[];
  }> {
    return api('GET', `/org-charts/${encodeURIComponent(id)}/members`);
  },

  async setMemberPermission(id: string, userId: string, permissionLevel: OrgChartPermission): Promise<void> {
    await api('PUT', `/org-charts/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`, {
      body: { permissionLevel }
    });
  },

  async removeMember(id: string, userId: string): Promise<void> {
    await api('DELETE', `/org-charts/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`);
  },

  async listLinkedProjects(id: string): Promise<OrgChartLinkedProjectRef[]> {
    const res = await api<{ linkedProjects: OrgChartLinkedProjectRef[] }>(
      'GET',
      `/org-charts/${encodeURIComponent(id)}/linked-projects`
    );
    return res.linkedProjects || [];
  }
};
