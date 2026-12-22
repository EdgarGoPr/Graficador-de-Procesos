import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {}
  });
});

vi.mock('../src/store/useUiStore', () => ({
  useUiStore: Object.assign(() => ({ showNotification: vi.fn() }), {
    getState: () => ({ showNotification: vi.fn() })
  }),
  useIsDarkTheme: () => true
}));

import {
  canUserApproveProcess,
  isProcessReadOnly,
  isProcessStatusLocked,
  validateProcessApproval
} from '../src/services/processVersionManager';
import { StorageService } from '../src/services/storageService';
import { useAuthStore } from '../src/store/useAuthStore';
import { useProjectStore } from '../src/store/useProjectStore';
import type { ProcessProjectFile } from '../src/types/project';

function makeProject(overrides?: Partial<ProcessProjectFile['documentControl']>): ProcessProjectFile {
  return {
    schemaVersion: '1.0.0',
    projectId: 'proj-a3',
    fileName: 'proc-compras-v1.0.json',
    documentControl: {
      documentTitle: 'Compras',
      documentCode: 'PRC-0001',
      version: '1.0',
      authorName: 'Ana Elaboradora',
      createdByUserId: 'u-ana',
      organizationUnit: 'Compras',
      processObjective: 'Objetivo',
      createdAt: '2026-12-22T09:00:00.000Z',
      updatedAt: '2026-12-22T09:00:00.000Z',
      status: 'DRAFT',
      revisionHistory: [],
      ...overrides
    },
    pools: [],
    nodes: [],
    edges: []
  };
}

describe('A3 — Circuito de aprobación de procesos, permisos y regla D2', () => {
  it('canUserApproveProcess respeta permisos, propietarios, administradores y aprobadores designados', () => {
    const proj = makeProject({
      manualMetadata: {
        approverUserIds: ['u-aprobador']
      }
    });

    expect(canUserApproveProcess({ user: { id: 'u-lector', role: 'USER' }, isOwner: false, permission: 'READ_ONLY', project: proj })).toBe(false);
    expect(canUserApproveProcess({ user: { id: 'u-coment', role: 'USER' }, isOwner: false, permission: 'COMMENTS', project: proj })).toBe(false);
    expect(canUserApproveProcess({ user: { id: 'u-editor', role: 'USER' }, isOwner: false, permission: 'EDITOR', project: proj })).toBe(false);

    expect(canUserApproveProcess({ user: { id: 'u-aprobador', role: 'USER' }, isOwner: false, permission: 'EDITOR', project: proj })).toBe(true);
    expect(canUserApproveProcess({ user: { id: 'u-ana', role: 'USER' }, isOwner: true, permission: 'EDITOR', project: proj })).toBe(true);
    expect(canUserApproveProcess({ user: { id: 'u-admin', role: 'ADMIN' }, isOwner: false, permission: 'EDITOR', project: proj })).toBe(true);
  });

  it('validateProcessApproval bloquea atajos, autoaprobación opcional y aplica D2 (revisor distinto del autor)', () => {
    const draft = makeProject({ status: 'DRAFT' });
    expect(
      validateProcessApproval({
        project: draft,
        targetStatus: 'EFFECTIVE',
        canApprove: true,
        changeReason: 'Pasar directo'
      }).valid
    ).toBe(false);

    const withD2InReviewSameAuthor = makeProject({
      status: 'IN_REVIEW',
      manualMetadata: {
        requireReviewerDistinctFromAuthor: true,
        reviewedByName: 'Ana Elaboradora',
        reviewedByUserId: 'u-ana'
      }
    });
    const d2FailSameAuthor = validateProcessApproval({
      project: withD2InReviewSameAuthor,
      targetStatus: 'APPROVED',
      actorUserId: 'u-admin',
      actorFullName: 'Admin',
      canApprove: true,
      changeReason: 'Aprobar'
    });
    expect(d2FailSameAuthor.valid).toBe(false);

    const withD2DistinctReviewer = makeProject({
      status: 'IN_REVIEW',
      manualMetadata: {
        requireReviewerDistinctFromAuthor: true,
        reviewedByName: 'Carlos Revisor',
        reviewedByUserId: 'u-carlos'
      }
    });
    const d2Ok = validateProcessApproval({
      project: withD2DistinctReviewer,
      targetStatus: 'APPROVED',
      actorUserId: 'u-admin',
      actorFullName: 'Admin',
      canApprove: true,
      changeReason: 'Aprobación conforme ISO 9001'
    });
    expect(d2Ok.valid).toBe(true);

    const selfAppBlocked = makeProject({
      status: 'IN_REVIEW',
      manualMetadata: { preventSelfApproval: true }
    });
    const selfFail = validateProcessApproval({
      project: selfAppBlocked,
      targetStatus: 'APPROVED',
      actorUserId: 'u-ana',
      actorFullName: 'Ana Elaboradora',
      canApprove: true,
      changeReason: 'Autoaprobación'
    });
    expect(selfFail.valid).toBe(false);
  });

  it('isProcessStatusLocked y useProjectStore dejan el proceso aprobado en solo lectura hasta crear nueva revisión', async () => {
    const approvedProj = makeProject({ status: 'APPROVED' });
    expect(isProcessStatusLocked('APPROVED')).toBe(true);
    expect(isProcessStatusLocked('EFFECTIVE')).toBe(true);
    expect(isProcessReadOnly(approvedProj)).toBe(true);

    useAuthStore.setState({ currentCanvasPermission: 'EDITOR', baseCanvasPermission: 'EDITOR' });
    useProjectStore.setState({ currentProject: approvedProj });
    const saveSpy = vi.spyOn(StorageService, 'saveProject').mockResolvedValue('x.json');

    useProjectStore.getState().setProjectData({
      ...approvedProj,
      documentControl: { ...approvedProj.documentControl, documentTitle: 'Alterado en UI' }
    });
    expect(useProjectStore.getState().currentProject?.documentControl.documentTitle).toBe('Compras');
    const manualSaveOk = await useProjectStore.getState().saveCurrentProject();
    expect(manualSaveOk).toBe(false);
    expect(saveSpy).not.toHaveBeenCalled();

    vi.restoreAllMocks();
  });
});
