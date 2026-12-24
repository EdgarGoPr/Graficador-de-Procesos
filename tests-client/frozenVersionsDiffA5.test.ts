import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { Edge, Node } from '@xyflow/react';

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

import { compareProjects } from '../src/services/projectDiffService';
import {
  compareVersionStrings,
  detectNewerVersionAvailable,
  groupProjectsByProcess,
  resolveVersionKindLabel
} from '../src/services/processVersionManager';
import { StorageService } from '../src/services/storageService';
import { ConcurrencyLockService } from '../src/services/concurrencyLockService';
import { PermissionService } from '../src/services/permissionService';
import { PresenceService } from '../src/services/presenceService';
import { useAuthStore } from '../src/store/useAuthStore';
import { useProjectStore } from '../src/store/useProjectStore';
import { VersionDiffReportBody } from '../src/components/diff/VersionDiffModal';
import type { ProcessProjectFile } from '../src/types/project';
import type { BpmnNodeData, SequenceFlowData } from '../src/types/process';

function makeNode(id: string, standardId: string, title: string, laneId = 'lane-1'): Node<BpmnNodeData> {
  return {
    id,
    type: 'UserTask',
    position: { x: 100, y: 100 },
    data: {
      standardId,
      title,
      description: '',
      nodeType: 'UserTask',
      laneId,
      itSystem: '',
      legalFramework: '',
      inputs: [],
      outputs: [],
      operationalRisks: [],
      tags: []
    }
  };
}

function makeEdge(id: string, source: string, target: string, conditionText?: string): Edge<SequenceFlowData> {
  return {
    id,
    source,
    target,
    type: 'sequenceFlow',
    data: { id, source, target, conditionText }
  };
}

function makeBaseProject(): ProcessProjectFile {
  return {
    schemaVersion: '1.0.0',
    projectId: 'proj-a5',
    fileName: 'proc-compras-borrador.json',
    documentControl: {
      documentTitle: 'Compras',
      documentCode: 'PRC-0001',
      version: '1.0',
      authorName: 'Ana',
      organizationUnit: 'Compras',
      processObjective: 'Objetivo',
      createdAt: '2026-12-21T10:00:00.000Z',
      updatedAt: '2026-12-21T10:00:00.000Z',
      status: 'DRAFT',
      revisionHistory: []
    },
    pools: [
      {
        id: 'pool-1',
        name: 'Compras',
        organization: 'Org',
        lanes: [
          { id: 'lane-1', name: 'Compras', role: 'Comprador', system: 'ERP', colorHex: '#3B82F6', order: 0 }
        ]
      }
    ],
    nodes: [
      makeNode('n1', 'TSK-01', 'Recibir pedido', 'lane-1'),
      makeNode('n2', 'TSK-02', 'Evaluar oferta', 'lane-1'),
      makeNode('n3', 'TSK-03', 'Emitir orden', 'lane-1')
    ],
    edges: [
      makeEdge('e1', 'n1', 'n2', 'Completa'),
      makeEdge('e2', 'n2', 'n3')
    ]
  };
}

describe('A5 — Versiones congeladas separadas del borrador y comparador completo', () => {
  it('saveProjectAsNewRevision congela v1.1 sin mover la edición del borrador y bloquea sobrescritura', async () => {
    const savedPayloads: Array<{ fileName?: string; project: ProcessProjectFile }> = [];
    vi.spyOn(StorageService, 'saveProject').mockImplementation(async (proj) => {
      savedPayloads.push({ fileName: proj.fileName, project: JSON.parse(JSON.stringify(proj)) });
      return proj.fileName || 'saved.json';
    });
    vi.spyOn(StorageService, 'listProjectSummaries').mockResolvedValue([]);
    vi.spyOn(StorageService, 'loadProject').mockImplementation(async (fileName) => {
      const match = [...savedPayloads].reverse().find((s) => s.fileName === fileName);
      return match ? JSON.parse(JSON.stringify(match.project)) : null;
    });

    const initialDraft = makeBaseProject();
    useAuthStore.setState({ currentCanvasPermission: 'EDITOR' });
    useProjectStore.setState({ currentProject: initialDraft, hasUnsavedChanges: false });

    const frozenFileName = await useProjectStore.getState().saveProjectAsNewRevision({
      bumpType: 'minor',
      changeDescription: 'Cierre v1.1 antes de refactorizar'
    });

    expect(frozenFileName).toBeTruthy();
    expect(frozenFileName).not.toBe(initialDraft.fileName);

    const frozenSaved = savedPayloads.find((s) => s.fileName === frozenFileName)?.project;
    expect(frozenSaved?.isFrozenVersion).toBe(true);
    expect(frozenSaved?.documentControl.version).toBe('1.1');
    expect(frozenSaved?.nodes).toHaveLength(3);

    // El lienzo continúa sobre el borrador identificado como tal, nunca sobre el archivo congelado
    const activeAfterSave = useProjectStore.getState().currentProject!;
    expect(activeAfterSave.fileName).toBe(initialDraft.fileName);
    expect(activeAfterSave.isWorkingDraft).toBe(true);
    expect(activeAfterSave.isFrozenVersion).toBe(false);

    // Editar el borrador modifica al borrador, jamás a la versión congelada
    useProjectStore.getState().setProjectData({
      ...activeAfterSave,
      nodes: [...activeAfterSave.nodes, makeNode('n4', 'TSK-04', 'Archivar legajo')]
    });
    expect(useProjectStore.getState().currentProject?.nodes).toHaveLength(4);
    expect(frozenSaved?.nodes).toHaveLength(3);

    // Abrir la versión congelada pasa a Solo Lectura e impide mutaciones
    const opened = await useProjectStore.getState().openProject(frozenFileName!);
    expect(opened).toBe(true);
    expect(useAuthStore.getState().currentCanvasPermission).toBe('READ_ONLY');

    const countBeforeRejectedEdit = useProjectStore.getState().currentProject!.nodes.length;
    useProjectStore.getState().setProjectData({
      ...useProjectStore.getState().currentProject!,
      nodes: []
    });
    expect(useProjectStore.getState().currentProject!.nodes).toHaveLength(countBeforeRejectedEdit);

    // groupProjectsByProcess prioriza el borrador ante igual fecha frente a congeladas
    const groups = groupProjectsByProcess([
      {
        fileName: frozenFileName!,
        projectId: 'proj-a5',
        documentTitle: 'Compras',
        documentCode: 'PRC-0001',
        version: '1.1',
        authorName: 'Ana',
        organizationUnit: 'Compras',
        updatedAt: '2026-12-21T12:00:00.000Z',
        nodeCount: 3,
        totalLeadTimeHours: 0,
        totalLeadTimeBusinessDays: 0,
        riskCount: 0,
        checkpointCount: 0,
        isFrozenVersion: true
      },
      {
        fileName: initialDraft.fileName!,
        projectId: 'proj-a5',
        documentTitle: 'Compras',
        documentCode: 'PRC-0001',
        version: '1.1',
        authorName: 'Ana',
        organizationUnit: 'Compras',
        updatedAt: '2026-12-21T12:00:00.000Z',
        nodeCount: 4,
        totalLeadTimeHours: 0,
        totalLeadTimeBusinessDays: 0,
        riskCount: 0,
        checkpointCount: 0,
        isWorkingDraft: true
      }
    ]);
    expect(groups[0].latestVersion.fileName).toBe(initialDraft.fileName);

    vi.restoreAllMocks();
  });

  it('compareProjects y VersionDiffReportBody informan conectores agregados/eliminados, etiquetas modificadas, carriles y RACI', () => {
    const base = makeBaseProject();
    const target: ProcessProjectFile = {
      ...JSON.parse(JSON.stringify(base)),
      pools: [
        {
          id: 'pool-1',
          name: 'Compras',
          organization: 'Org',
          lanes: [
            { id: 'lane-1', name: 'Compras y Abastecimiento', role: 'Comprador', system: 'ERP', colorHex: '#3B82F6', order: 0 },
            { id: 'lane-2', name: 'Calidad', role: 'Inspector', system: 'QMS', colorHex: '#10B981', order: 1 }
          ]
        }
      ],
      edges: [
        makeEdge('e1', 'n1', 'n2', 'Validada'), // etiqueta modificada: Completa -> Validada
        makeEdge('e3', 'n1', 'n3', 'Urgente') // e2 eliminado, e3 agregado
      ],
      raciOverrides: {
        n1: { 'lane-2': 'C' }
      }
    };

    const diff = compareProjects(base, target);

    expect(diff.summary.addedEdgesCount).toBe(1);
    expect(diff.summary.removedEdgesCount).toBe(1);
    expect(diff.summary.modifiedEdgesCount).toBe(1);
    expect(diff.edgeDiffs.find((e) => e.edgeId === 'e1')?.changes?.[0]).toEqual({
      field: 'Etiqueta',
      oldValue: 'Completa',
      newValue: 'Validada'
    });

    expect(diff.summary.addedLanesCount).toBe(1);
    expect(diff.summary.modifiedLanesCount).toBe(1);
    expect(diff.raciDiffs.some((r) => r.taskId === 'n1' && r.laneId === 'lane-2' && r.newRole === 'C')).toBe(true);
    expect(diff.summary.hasChanges).toBe(true);

    const html = renderToStaticMarkup(
      React.createElement(VersionDiffReportBody, { diffResult: diff, isLoading: false })
    );
    expect(html).toContain('Conectores y Etiquetas');
    expect(html).toContain('Carriles / Áreas');
    expect(html).toContain('Matriz RACI');
    expect(html).toContain('Completa');
    expect(html).toContain('Validada');
    expect(html).toContain('Calidad');
  });

  it('Ajuste 13 (PST-190): no muestra aviso confuso al guardar versión propia en borrador e identifica Borrador vs Congelada', () => {
    const draftV11: ProcessProjectFile = {
      ...makeBaseProject(),
      isFrozenVersion: false,
      isWorkingDraft: true,
      documentControl: {
        ...makeBaseProject().documentControl,
        version: '1.1',
        updatedAt: '2026-12-24T15:00:00.000Z'
      }
    };

    const frozenV11Summary = {
      projectId: 'proj-a5',
      fileName: '2026-12-24_proc-compras-v1.1.json',
      documentTitle: 'Compras',
      documentCode: 'PRC-0001',
      version: '1.1',
      authorName: 'Ana',
      organizationUnit: 'Compras',
      nodeCount: 3,
      updatedAt: '2026-12-24T15:00:05.000Z', // 5 s adelante por desfase de reloj del servidor
      isFrozenVersion: true,
      isWorkingDraft: false
    };

    // 1) En borrador v1.1, una foto congelada v1.1 NO dispara "Versión más reciente"
    expect(detectNewerVersionAvailable(draftV11, [frozenV11Summary])).toBeNull();

    // 2) Incluso si aparece una foto v1.2 guardada por el mismo usuario, suppressedFileNames la ignora
    const selfSavedV12 = {
      ...frozenV11Summary,
      fileName: '2026-12-24_proc-compras-v1.2.json',
      version: '1.2'
    };
    expect(
      detectNewerVersionAvailable(draftV11, [selfSavedV12], {
        suppressedFileNames: [selfSavedV12.fileName]
      })
    ).toBeNull();

    // 3) Si otro usuario guardó v1.2 congelada, sí se detecta y se identifica como "Congelada"
    const detectedFrozen = detectNewerVersionAvailable(draftV11, [selfSavedV12]);
    expect(detectedFrozen?.fileName).toBe(selfSavedV12.fileName);
    expect(resolveVersionKindLabel(detectedFrozen!)).toBe('Congelada');

    // 4) Si el usuario abre una versión congelada v1.0 y existe un borrador v1.1 más nuevo, se identifica como "Borrador"
    const frozenV10Project: ProcessProjectFile = {
      ...makeBaseProject(),
      fileName: '2026-12-21_proc-compras-v1.0.json',
      isFrozenVersion: true,
      isWorkingDraft: false,
      documentControl: {
        ...makeBaseProject().documentControl,
        version: '1.0',
        updatedAt: '2026-12-21T10:00:00.000Z'
      }
    };
    const draftSummary = {
      ...frozenV11Summary,
      fileName: 'proc-compras-borrador.json',
      isFrozenVersion: false,
      isWorkingDraft: true
    };
    const detectedDraft = detectNewerVersionAvailable(frozenV10Project, [draftSummary]);
    expect(detectedDraft?.fileName).toBe(draftSummary.fileName);
    expect(resolveVersionKindLabel(detectedDraft!)).toBe('Borrador');

    expect(compareVersionStrings('1.10', '1.2')).toBe(1);
    expect(compareVersionStrings('1.1', '1.1')).toBe(0);
    expect(compareVersionStrings('1.0', '1.1')).toBe(-1);
  });

  it('Cierre Ajuste 13 (PST-191): tras abrir una versión congelada, openProject y createNewProject restablecen EDITOR con candado y respetan conflictos de otro editor', async () => {
    const fakeUser = {
      id: 'user-1',
      email: 'ana@empresa.com',
      fullName: 'Ana',
      role: 'EDITOR' as const,
      organizationUnit: 'Compras'
    };

    const frozenProject: ProcessProjectFile = {
      ...makeBaseProject(),
      fileName: 'proc-compras-v1.1.json',
      isFrozenVersion: true,
      isWorkingDraft: false,
      documentControl: {
        ...makeBaseProject().documentControl,
        version: '1.1'
      }
    };
    const draftProject: ProcessProjectFile = {
      ...makeBaseProject(),
      fileName: 'proc-compras-borrador.json',
      isFrozenVersion: false,
      isWorkingDraft: true,
      documentControl: {
        ...makeBaseProject().documentControl,
        version: '1.1'
      }
    };

    vi.spyOn(StorageService, 'loadProject').mockImplementation(async (fileName) => {
      if (fileName === frozenProject.fileName) return JSON.parse(JSON.stringify(frozenProject));
      if (fileName === draftProject.fileName) return JSON.parse(JSON.stringify(draftProject));
      return null;
    });
    vi.spyOn(StorageService, 'saveProjectDetailed').mockResolvedValue({
      ok: true,
      fileName: 'proc-nuevo-v1.0.json',
      projectId: 'proj-new',
      documentCode: 'PRC-9999',
      updatedAt: '2026-12-24T16:00:00.000Z',
      created: true
    });
    vi.spyOn(StorageService, 'listProjectSummaries').mockResolvedValue([]);

    const acquireMock = vi.fn().mockImplementation(async (targetFile: string) => {
      useAuthStore.setState({
        currentCanvasPermission: 'EDITOR',
        activeCanvasLock: {
          projectFileName: targetFile,
          userId: fakeUser.id,
          userName: fakeUser.fullName,
          acquiredAt: '2026-12-24T16:00:00.000Z',
          expiresAt: '2026-12-24T16:15:00.000Z'
        },
        concurrencyConflictNotice: null
      });
      return { allowed: true, permission: 'EDITOR' as const };
    });

    const prevAcquire = useAuthStore.getState().acquireCanvasLock;
    const prevRelease = useAuthStore.getState().releaseCanvasLock;
    const releaseMock = vi.fn().mockImplementation(async () => {
      useAuthStore.setState({ activeCanvasLock: null });
    });
    useAuthStore.setState({
      currentUser: fakeUser as any,
      currentCanvasPermission: 'EDITOR',
      activeCanvasLock: null,
      concurrencyConflictNotice: null,
      acquireCanvasLock: acquireMock,
      releaseCanvasLock: releaseMock
    });

    try {
      // 1) Abrir versión congelada degrada a READ_ONLY
      const openedFrozen = await useProjectStore.getState().openProject(frozenProject.fileName);
      expect(openedFrozen).toBe(true);
      expect(useAuthStore.getState().currentCanvasPermission).toBe('READ_ONLY');

      // 2) Caso 1: Abrir Borrador (como hace el aviso, importar JSON o buscador) adquiere candado y vuelve a EDITOR
      const openedDraft = await useProjectStore.getState().openProject(draftProject.fileName);
      expect(openedDraft).toBe(true);
      expect(acquireMock).toHaveBeenCalledWith(
        draftProject.fileName,
        expect.objectContaining({ isFrozenVersion: false, status: 'DRAFT' })
      );
      expect(useAuthStore.getState().currentCanvasPermission).toBe('EDITOR');
      expect(useAuthStore.getState().activeCanvasLock?.projectFileName).toBe(draftProject.fileName);

      // 3) Caso 1 con conflicto de otro editor: mantiene READ_ONLY y conserva el aviso de conflicto
      await useProjectStore.getState().openProject(frozenProject.fileName);
      expect(useAuthStore.getState().currentCanvasPermission).toBe('READ_ONLY');

      acquireMock.mockImplementationOnce(async () => {
        const notice = '⚠️ Lienzo en edición activa por "Carlos".';
        useAuthStore.setState({
          currentCanvasPermission: 'READ_ONLY',
          activeCanvasLock: null,
          concurrencyConflictNotice: notice
        });
        return { allowed: true, permission: 'READ_ONLY' as const, message: notice };
      });
      const openedConflicted = await useProjectStore.getState().openProject(draftProject.fileName);
      expect(openedConflicted).toBe(true);
      expect(useAuthStore.getState().currentCanvasPermission).toBe('READ_ONLY');
      expect(useAuthStore.getState().concurrencyConflictNotice).toContain('Carlos');

      // 4) Caso 2: Tras abrir versión congelada, crear un proyecto nuevo adquiere candado y restaura EDITOR
      await useProjectStore.getState().openProject(frozenProject.fileName);
      expect(useAuthStore.getState().currentCanvasPermission).toBe('READ_ONLY');

      const createdFile = await useProjectStore.getState().createNewProject('Nuevo Prueba', 'Ana', 'Compras');
      expect(createdFile).toBe('proc-nuevo-v1.0.json');
      expect(acquireMock).toHaveBeenCalledWith(
        'proc-nuevo-v1.0.json',
        expect.objectContaining({ isFrozenVersion: false, status: 'DRAFT' })
      );
      expect(useAuthStore.getState().currentCanvasPermission).toBe('EDITOR');
      expect(useAuthStore.getState().activeCanvasLock?.projectFileName).toBe('proc-nuevo-v1.0.json');
    } finally {
      useAuthStore.setState({
        currentUser: null,
        currentCanvasPermission: 'EDITOR',
        activeCanvasLock: null,
        concurrencyConflictNotice: null,
        acquireCanvasLock: prevAcquire,
        releaseCanvasLock: prevRelease
      });
    }
  });

  it('PST-192: enviar exactamente 1 POST /api/locks al abrir proyecto y 1 DELETE /api/locks al cambiar a versión congelada', async () => {
    const fakeUser = {
      id: 'user-1',
      email: 'ana@empresa.com',
      fullName: 'Ana',
      role: 'EDITOR' as const,
      organizationUnit: 'Compras'
    };

    const draftFile = 'proc-compras-borrador.json';
    const frozenFile = 'proc-compras-v1.1.json';

    const permSpy = vi.spyOn(PermissionService, 'getEffectivePermission').mockResolvedValue('EDITOR');
    const acquireLockSpy = vi.spyOn(ConcurrencyLockService, 'acquireLock').mockResolvedValue({
      ok: true,
      lock: {
        projectFileName: draftFile,
        userId: fakeUser.id,
        userName: fakeUser.fullName,
        acquiredAt: '2026-12-24T16:00:00.000Z',
        expiresAt: '2026-12-24T16:15:00.000Z'
      }
    });
    const releaseLockSpy = vi.spyOn(ConcurrencyLockService, 'releaseLock').mockResolvedValue(undefined);

    PresenceService.syncLockState(null);
    PresenceService.setLockEligibility(false);
    PresenceService.recordActivity();
    useAuthStore.setState({
      currentUser: fakeUser as any,
      currentCanvasPermission: null,
      activeCanvasLock: null,
      concurrencyConflictNotice: null
    });

    try {
      // 1) Abrir proyecto editable adquiere candado y sincroniza PresenceService
      const res = await useAuthStore.getState().acquireCanvasLock(draftFile, {
        isFrozenVersion: false,
        status: 'DRAFT'
      });
      expect(res.permission).toBe('EDITOR');
      expect(PresenceService.getSyncedLockedProjectFileName()).toBe(draftFile);

      // 2) Efecto de App.tsx dispara startPresenceHeartbeat -> NO debe repetir POST /api/locks
      PresenceService.startPresenceHeartbeat(fakeUser as any, draftFile, 'Compras');
      await Promise.resolve();
      expect(acquireLockSpy).toHaveBeenCalledTimes(1);

      // 3) Cambiar a versión congelada: releaseCanvasLock + cleanup del efecto + nuevo startPresenceHeartbeat
      //    Debe enviar exactamente 1 DELETE /api/locks (no 3)
      await useAuthStore.getState().releaseCanvasLock(draftFile);
      const cleanupPromise = PresenceService.stopPresenceHeartbeat(fakeUser as any, draftFile);
      PresenceService.startPresenceHeartbeat(fakeUser as any, frozenFile, 'Compras');
      await cleanupPromise;

      expect(releaseLockSpy).toHaveBeenCalledTimes(1);
      expect(releaseLockSpy).toHaveBeenCalledWith(draftFile, fakeUser);
      expect(acquireLockSpy).toHaveBeenCalledTimes(1);
    } finally {
      await PresenceService.stopPresenceHeartbeat();
      PresenceService.syncLockState(null);
      PresenceService.setLockEligibility(false);
      useAuthStore.setState({
        currentUser: null,
        currentCanvasPermission: null,
        activeCanvasLock: null,
        concurrencyConflictNotice: null
      });
      permSpy.mockRestore();
      acquireLockSpy.mockRestore();
      releaseLockSpy.mockRestore();
    }
  });

  it('PST-193: abrir desde el listado (cleanup previo con null) envía 1 solo POST y 0 DELETE; salir al listado o cerrar pestaña envía 1 DELETE', async () => {
    const fakeUser = {
      id: 'user-1',
      email: 'ana@empresa.com',
      fullName: 'Ana',
      role: 'EDITOR' as const,
      organizationUnit: 'Compras'
    };

    const fileA = 'proc-compras-borrador.json';
    const fileB = 'proc-ventas-borrador.json';

    const permSpy = vi.spyOn(PermissionService, 'getEffectivePermission').mockResolvedValue('EDITOR');
    const acquireLockSpy = vi.spyOn(ConcurrencyLockService, 'acquireLock').mockImplementation(async (fn) => ({
      ok: true,
      lock: {
        projectFileName: fn,
        userId: fakeUser.id,
        userName: fakeUser.fullName,
        acquiredAt: '2026-12-24T17:00:00.000Z',
        expiresAt: '2026-12-24T17:15:00.000Z'
      }
    }));
    const releaseLockSpy = vi.spyOn(ConcurrencyLockService, 'releaseLock').mockResolvedValue(undefined);

    PresenceService.syncLockState(null);
    PresenceService.setLockEligibility(false);
    PresenceService.recordActivity();
    useAuthStore.setState({
      currentUser: fakeUser as any,
      currentCanvasPermission: null,
      activeCanvasLock: null,
      concurrencyConflictNotice: null
    });

    try {
      // 0) Usuario parado en el listado (activeProjectFileName = null)
      PresenceService.startPresenceHeartbeat(fakeUser as any, null, null);

      // 1) Abrir proyecto A desde el listado ("Cargar", clic en tarjeta o "Nuevo Proyecto"):
      //    acquireCanvasLock -> POST #1, luego cleanup del listado (null) + nuevo efecto (fileA)
      await useAuthStore.getState().acquireCanvasLock(fileA, { isFrozenVersion: false, status: 'DRAFT' });
      await PresenceService.stopPresenceHeartbeat(fakeUser as any, null);
      PresenceService.startPresenceHeartbeat(fakeUser as any, fileA, 'Compras');
      await Promise.resolve();

      expect(acquireLockSpy).toHaveBeenCalledTimes(1);
      expect(acquireLockSpy).toHaveBeenCalledWith(fileA, fakeUser);
      expect(releaseLockSpy).toHaveBeenCalledTimes(0);
      expect(PresenceService.getSyncedLockedProjectFileName()).toBe(fileA);

      // 2) Pasar directamente de proyecto A a proyecto B -> exactamente 1 DELETE (A) y 1 POST (B)
      await useAuthStore.getState().acquireCanvasLock(fileB, { isFrozenVersion: false, status: 'DRAFT' });
      await PresenceService.stopPresenceHeartbeat(fakeUser as any, fileA);
      PresenceService.startPresenceHeartbeat(fakeUser as any, fileB, 'Ventas');
      await Promise.resolve();

      expect(releaseLockSpy).toHaveBeenCalledTimes(1);
      expect(releaseLockSpy).toHaveBeenCalledWith(fileA, fakeUser);
      expect(acquireLockSpy).toHaveBeenCalledTimes(2);
      expect(acquireLockSpy).toHaveBeenLastCalledWith(fileB, fakeUser);

      // 3) Salir al listado / cerrar pestaña (beforeunload + pagehide sobre fileB) -> exactamente 1 DELETE (B)
      await PresenceService.stopPresenceHeartbeat(fakeUser as any, fileB);
      await PresenceService.stopPresenceHeartbeat(fakeUser as any, fileB);

      expect(releaseLockSpy).toHaveBeenCalledTimes(2);
      expect(releaseLockSpy).toHaveBeenLastCalledWith(fileB, fakeUser);
    } finally {
      await PresenceService.stopPresenceHeartbeat();
      PresenceService.syncLockState(null);
      PresenceService.setLockEligibility(false);
      useAuthStore.setState({
        currentUser: null,
        currentCanvasPermission: null,
        activeCanvasLock: null,
        concurrencyConflictNotice: null
      });
      permSpy.mockRestore();
      acquireLockSpy.mockRestore();
      releaseLockSpy.mockRestore();
    }
  });

  it('PST-194: secuencia completa abrir A -> listado -> abrir B -> listado -> crear C -> Ctrl+K a A con 1 POST/0 DELETE al abrir y sin re-adquirir C', async () => {
    const fakeUser = {
      id: 'user-1',
      email: 'ana@empresa.com',
      fullName: 'Ana',
      role: 'EDITOR' as const,
      organizationUnit: 'Compras'
    };

    const fileA = 'proc-a-borrador.json';
    const fileB = 'proc-b-borrador.json';
    const fileC = 'proc-c-borrador.json';

    let pendingPermResolve: ((p: 'EDITOR') => void) | null = null;
    const permSpy = vi.spyOn(PermissionService, 'getEffectivePermission').mockImplementation(async (u, fn) => {
      // Simular latencia de red en la transición Ctrl+K C -> A para probar que un latido en medio no re-adquiere C
      if (fn === fileA && pendingPermResolve === null && useAuthStore.getState().activeCanvasLock?.projectFileName === fileC) {
        return await new Promise<'EDITOR'>((resolve) => {
          pendingPermResolve = resolve;
        });
      }
      return u ? 'EDITOR' : null;
    });

    const acquired: string[] = [];
    const released: string[] = [];
    const acquireLockSpy = vi.spyOn(ConcurrencyLockService, 'acquireLock').mockImplementation(async (fn) => {
      acquired.push(fn);
      return {
        ok: true,
        lock: {
          projectFileName: fn,
          userId: fakeUser.id,
          userName: fakeUser.fullName,
          acquiredAt: '2026-12-24T18:00:00.000Z',
          expiresAt: '2026-12-24T18:15:00.000Z'
        }
      };
    });
    const releaseLockSpy = vi.spyOn(ConcurrencyLockService, 'releaseLock').mockImplementation(async (fn) => {
      released.push(fn);
    });

    PresenceService.syncLockState(null);
    PresenceService.setLockEligibility(false);
    PresenceService.recordActivity();
    useAuthStore.setState({
      currentUser: fakeUser as any,
      currentCanvasPermission: null,
      activeCanvasLock: null,
      concurrencyConflictNotice: null
    });

    try {
      // Inicio en listado
      PresenceService.startPresenceHeartbeat(fakeUser as any, null, null);

      // 1) Abrir A desde listado -> 1 POST(A), 0 DELETE
      await useAuthStore.getState().acquireCanvasLock(fileA, { isFrozenVersion: false, status: 'DRAFT' });
      // Simular incluso un render intermedio con null mientras activeView pasa a CANVAS
      PresenceService.startPresenceHeartbeat(fakeUser as any, null, null);
      await PresenceService.stopPresenceHeartbeat(fakeUser as any, null);
      PresenceService.startPresenceHeartbeat(fakeUser as any, fileA, 'Proceso A');
      await Promise.resolve();
      expect(acquired).toEqual([fileA]);
      expect(released).toEqual([]);

      // 2) Volver al listado -> 1 DELETE(A)
      await useAuthStore.getState().releaseCanvasLock(fileA);
      await PresenceService.stopPresenceHeartbeat(fakeUser as any, fileA);
      PresenceService.startPresenceHeartbeat(fakeUser as any, null, null);
      await Promise.resolve();
      expect(acquired).toEqual([fileA]);
      expect(released).toEqual([fileA]);

      // 3) Abrir B (proyecto distinto de A) desde listado -> 1 POST(B), 0 DELETE
      await useAuthStore.getState().acquireCanvasLock(fileB, { isFrozenVersion: false, status: 'DRAFT' });
      PresenceService.startPresenceHeartbeat(fakeUser as any, null, null);
      await PresenceService.stopPresenceHeartbeat(fakeUser as any, null);
      PresenceService.startPresenceHeartbeat(fakeUser as any, fileB, 'Proceso B');
      await Promise.resolve();
      expect(acquired).toEqual([fileA, fileB]);
      expect(released).toEqual([fileA]);

      // 4) Volver al listado -> 1 DELETE(B)
      await useAuthStore.getState().releaseCanvasLock(fileB);
      await PresenceService.stopPresenceHeartbeat(fakeUser as any, fileB);
      PresenceService.startPresenceHeartbeat(fakeUser as any, null, null);
      await Promise.resolve();
      expect(acquired).toEqual([fileA, fileB]);
      expect(released).toEqual([fileA, fileB]);

      // 5) Crear C desde listado -> 1 POST(C), 0 DELETE (aun con render intermedio antes de CANVAS)
      await useAuthStore.getState().acquireCanvasLock(fileC, { isFrozenVersion: false, status: 'DRAFT' });
      PresenceService.startPresenceHeartbeat(fakeUser as any, null, null);
      await PresenceService.stopPresenceHeartbeat(fakeUser as any, null);
      PresenceService.startPresenceHeartbeat(fakeUser as any, fileC, 'Proceso C');
      await Promise.resolve();
      expect(acquired).toEqual([fileA, fileB, fileC]);
      expect(released).toEqual([fileA, fileB]);

      // 6) Ctrl+K desde C hacia A, disparando un ping de presencia sobre C en medio de la transición:
      //    debe enviar exactamente 1 DELETE(C), 0 POST(C) extra y 1 POST(A)
      const switchPromise = useAuthStore.getState().acquireCanvasLock(fileA, { isFrozenVersion: false, status: 'DRAFT' });
      await Promise.resolve();
      await Promise.resolve();
      // Dispara un latido de presencia sobre C mientras se resuelve el permiso de A
      PresenceService.startPresenceHeartbeat(fakeUser as any, fileC, 'Proceso C');
      await Promise.resolve();
      expect(acquired).toEqual([fileA, fileB, fileC]); // nunca re-adquirió C!

      (pendingPermResolve as ((p: 'EDITOR') => void) | null)?.('EDITOR');
      await switchPromise;
      await PresenceService.stopPresenceHeartbeat(fakeUser as any, fileC);
      PresenceService.startPresenceHeartbeat(fakeUser as any, fileA, 'Proceso A');
      await Promise.resolve();

      expect(released).toEqual([fileA, fileB, fileC]);
      expect(acquired).toEqual([fileA, fileB, fileC, fileA]);
      expect(PresenceService.getSyncedLockedProjectFileName()).toBe(fileA);
    } finally {
      await PresenceService.stopPresenceHeartbeat();
      PresenceService.syncLockState(null);
      PresenceService.setLockEligibility(false);
      useAuthStore.setState({
        currentUser: null,
        currentCanvasPermission: null,
        activeCanvasLock: null,
        concurrencyConflictNotice: null
      });
      permSpy.mockRestore();
      acquireLockSpy.mockRestore();
      releaseLockSpy.mockRestore();
    }
  });
});
