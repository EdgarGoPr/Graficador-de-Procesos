import { api } from './apiClient';
import type {
  OrgChartFile,
  OrgChartLinkedProjectRef,
  OrgChartMember,
  OrgChartPermission,
  OrgChartSummary
} from '../types/orgChart';

export const OrgChartService = {
  async list(): Promise<OrgChartSummary[]> {
    const res = await api<{ orgCharts: OrgChartSummary[] }>('GET', '/org-charts');
    return res.orgCharts || [];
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

  async save(id: string, orgChart: OrgChartFile): Promise<{ id: string; code: string; orgChart: OrgChartFile }> {
    return api('PUT', `/org-charts/${encodeURIComponent(id)}`, { body: { orgChart } });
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
