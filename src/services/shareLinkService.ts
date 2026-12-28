import { api, ApiError, encodeSegment } from './apiClient';
import type { Edge, Node } from '@xyflow/react';
import type { BpmnNodeData, PoolDefinition, SequenceFlowData } from '../types/process';
import type { ProjectEdgeStyle } from '../types/project';
import { PRESET_THEMES, type ThemeColors } from '../types/theme';

export type PublicShareThemeMode = 'dark' | 'light';
export const PUBLIC_SHARE_THEME_STORAGE_KEY = 'ps_public_share_theme';

export function readPublicShareTheme(storage?: Pick<Storage, 'getItem'> | null): PublicShareThemeMode {
  try {
    const store = storage !== undefined ? storage : typeof window !== 'undefined' ? window.localStorage : null;
    if (!store) return 'dark';
    const raw = store.getItem(PUBLIC_SHARE_THEME_STORAGE_KEY);
    return raw === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function writePublicShareTheme(
  mode: PublicShareThemeMode,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  try {
    const store = storage !== undefined ? storage : typeof window !== 'undefined' ? window.localStorage : null;
    if (!store) return;
    store.setItem(PUBLIC_SHARE_THEME_STORAGE_KEY, mode);
  } catch {
    // Silencioso: no fallar si localStorage no está disponible (incógnito / restricciones)
  }
}

export function getPublicShareThemeColors(mode: PublicShareThemeMode): ThemeColors {
  return mode === 'light' ? PRESET_THEMES['antigravity-light'].colors : PRESET_THEMES['antigravity-dark'].colors;
}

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
  canReveal?: boolean;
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

export interface PublicShareErrorInfo {
  kind: 'unavailable' | 'server_error' | 'rate_limited';
  message: string;
  canRetry: boolean;
}

export const PUBLIC_SHARE_UNAVAILABLE_MSG = 'Este link no está disponible';
export const PUBLIC_SHARE_SERVER_ERROR_MSG = 'No se pudo cargar en este momento. Probá de nuevo.';

export function classifyPublicShareError(status: number, serverMessage?: string): PublicShareErrorInfo {
  if (status === 404) {
    return {
      kind: 'unavailable',
      message: PUBLIC_SHARE_UNAVAILABLE_MSG,
      canRetry: false
    };
  }
  if (status === 429) {
    return {
      kind: 'rate_limited',
      message: serverMessage || 'Demasiados intentos desde esta conexión. Esperá unos minutos y volvé a intentarlo.',
      canRetry: true
    };
  }
  return {
    kind: 'server_error',
    message: PUBLIC_SHARE_SERVER_ERROR_MSG,
    canRetry: true
  };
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

  async getLinkUrl(fileName: string, linkId: string): Promise<{ ok: true; id: string; sharePath: string }> {
    return api<{ ok: true; id: string; sharePath: string }>(
      'GET',
      `/projects/${encodeSegment(fileName)}/share-links/${encodeSegment(linkId)}/url`
    );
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
      throw new ApiError(0, PUBLIC_SHARE_SERVER_ERROR_MSG);
    }

    let data: any = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    if (!res.ok || !data?.ok || !data?.project) {
      const classified = classifyPublicShareError(res.status, typeof data?.error === 'string' ? data.error : undefined);
      throw new ApiError(res.status || 500, classified.message, data);
    }

    return data.project as PublicSharedProject;
  }
};
