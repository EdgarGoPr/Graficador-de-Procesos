import { api, ApiError, encodeSegment } from './apiClient';
import type { Edge, Node } from '@xyflow/react';
import type { BpmnNodeData, PoolDefinition, SequenceFlowData } from '../types/process';
import type { ProjectEdgeStyle } from '../types/project';

export type ShareMode = 'FROZEN' | 'CURRENT';
export type ShareLinkStatus = 'ACTIVE' | 'EXPIRED' | 'REVOKED' | 'UNAVAILABLE';
export type ShareExpiryDays = 7 | 30 | 90 | null;

export interface ShareLinkSummary {
  id: string;
  shareMode: ShareMode;
  targetVersion: string | null;
  createdAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  status: ShareLinkStatus;
}

export interface FrozenVersionOption {
  fileName: string;
  version: string;
  status: 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'EFFECTIVE';
  updatedAt: string | null;
}

export interface ListShareLinksResponse {
  ok: true;
  links: ShareLinkSummary[];
  frozenVersions: FrozenVersionOption[];
}

export interface CreateShareLinkResponse {
  ok: true;
  token: string;
  sharePath: string;
  link: ShareLinkSummary;
}

export interface PublicSharedProject {
  code: string;
  title: string;
  version: string;
  status: 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'EFFECTIVE';
  updatedAt: string | null;
  organizationUnit: string;
  processObjective: string;
  iso9001Edition: '2015' | '2026';
  isFrozenVersion: boolean;
  edgeStyle: ProjectEdgeStyle;
  defaultRoutingMode: 'ORTHOGONAL' | 'CURVED';
  pools: PoolDefinition[];
  nodes: Node<BpmnNodeData>[];
  edges: Edge<SequenceFlowData>[];
}

export function extractSharedTokenFromPath(pathname: string): string | null {
  const match = /^\/compartido\/([^/]+)\/?$/.exec(pathname || '');
  if (!match) return null;
  try {
    const decoded = decodeURIComponent(match[1]).trim();
    return decoded || null;
  } catch {
    return match[1].trim() || null;
  }
}

export const ShareLinkService = {
  async listLinks(fileName: string): Promise<ListShareLinksResponse> {
    return api<ListShareLinksResponse>('GET', `/projects/${encodeSegment(fileName)}/share-links`);
  },

  async createLink(
    fileName: string,
    payload: {
      shareMode: ShareMode;
      targetFileName?: string;
      expiresInDays: ShareExpiryDays;
    }
  ): Promise<CreateShareLinkResponse> {
    return api<CreateShareLinkResponse>('POST', `/projects/${encodeSegment(fileName)}/share-links`, {
      body: payload
    });
  },

  async revokeLink(fileName: string, linkId: string): Promise<{ ok: true; id: string; revokedAt: string | null }> {
    return api('DELETE', `/projects/${encodeSegment(fileName)}/share-links/${encodeSegment(linkId)}`);
  },

  /**
   * Consulta pública aislada (solo GET, sin cookies ni cabecera Referer).
   * Nunca dispara lógica de sesión ni interactúa con /api/projects, /api/locks o /api/presence.
   */
  async fetchPublicSharedProject(token: string, signal?: AbortSignal): Promise<PublicSharedProject> {
    let res: Response;
    try {
      res = await fetch(`/api/public/shared/${encodeURIComponent(token)}`, {
        method: 'GET',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal
      });
    } catch (err: any) {
      if (err?.name === 'AbortError') throw err;
      throw new ApiError(0, 'Este link no está disponible');
    }

    let data: any = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    if (!res.ok || !data?.ok || !data?.project) {
      throw new ApiError(res.status, data?.error || 'Este link no está disponible', data);
    }

    return data.project as PublicSharedProject;
  }
};
