import { create } from 'zustand';
import { Iso9001Edition, ProcessProjectFile, ProjectEdgeStyle, ProjectSummary } from '../types/project';
import { ProcessDocumentationItem } from '../types/ai';
import { StorageService } from '../services/storageService';
import { CanvasSnapshot, createSnapshot, pushToHistory } from '../services/historyManager';
import {
  bumpVersion,
  canUserApproveProcess,
  formatIso9001Label,
  generateRevisionFilename,
  isProcessReadOnly,
  isProcessStatusLocked,
  PROCESS_STATUS_LABELS,
  ProcessDocStatus,
  syncIso9001LegalBasis,
  validateProcessApproval,
  validateRevisionReason
} from '../services/processVersionManager';
import { PermissionService } from '../services/permissionService';
import { useAuthStore } from './useAuthStore';
import { useUiStore } from './useUiStore';
import { useCanvasStore } from './useCanvasStore';
import { MasterCatalogsService } from '../services/masterCatalogsService';
import { apiErrorMessage } from '../services/apiClient';
import { applyEdgeStyleToProject, migrateProjectEdgeControlPoints } from '../utils/edgeControlPoints';
import { syncProjectSummaryInList } from '../utils/projectSummarySync';

function notifyError(err: unknown, fallback: string): void {
  useUiStore.getState().showNotification(apiErrorMessage(err, fallback), 'error');
}

/** Guardado automático: si el servidor lo rechaza se avisa y los cambios quedan como pendientes. */
async function persistSilently(project: ProcessProjectFile): Promise<boolean> {
  if (isProcessReadOnly(project)) return false;
  // En modo solo lectura no hay nada que guardar (el servidor lo rechazaría igual).
  if (useAuthStore.getState().currentCanvasPermission === 'READ_ONLY') return false;
  try {
    await StorageService.saveProject(project);
    return true;
  } catch (err) {
    notifyError(err, 'No se pudieron guardar los cambios.');
    return false;
  }
}

interface SaveRevisionOptions {
  bumpType?: 'patch' | 'minor' | 'major';
  customTag?: string;
  changeDescription?: string;
}

interface ProjectStoreState {
  currentProject: ProcessProjectFile | null;
  projectList: ProjectSummary[];
  isLoading: boolean;
  isSaving: boolean;
  lastSavedAt: string | null;
  hasUnsavedChanges: boolean;
  /** Instantáneas congeladas recién guardadas por el mismo usuario (evita aviso confuso, Ajuste 13). */
  selfSavedSnapshotFileNames: string[];

  // History (Undo / Redo)
  past: CanvasSnapshot[];
  future: CanvasSnapshot[];
  canUndo: boolean;
  canRedo: boolean;

  // Actions
  initialize: () => Promise<void>;
  refreshProjectList: () => Promise<void>;
  openProject: (fileName: string, options?: { lockAlreadyResolved?: boolean }) => Promise<boolean>;
  createNewProject: (
    title: string,
    authorName: string,
    orgUnit: string,
    iso9001Edition?: Iso9001Edition
  ) => Promise<string>;
  saveCurrentProject: () => Promise<boolean>;
  flushPendingAutoSave: () => Promise<void>;
  saveProjectAsNewRevision: (options?: SaveRevisionOptions) => Promise<string | null>;
  transitionProcessStatus: (options: {
    targetStatus: ProcessDocStatus;
    approvalReason?: string;
    effectiveDate?: string;
    markReviewed?: boolean;
  }) => Promise<boolean>;
  createRevisionFromApproved: (changeReason?: string) => Promise<boolean>;
  duplicateProject: (fileName: string) => Promise<string | null>;
  deleteProject: (fileName: string) => Promise<boolean>;
  restoreProjectFromTrash: (fileName: string) => Promise<boolean>;
  importProjectFromFile: (file: File) => Promise<{ success: boolean; fileName?: string; error?: string }>;
  setProjectData: (project: ProcessProjectFile) => void;
  updateDocumentControl: (updates: Partial<ProcessProjectFile['documentControl']>) => void;
  applyEdgeStyleToAll: (style: ProjectEdgeStyle) => void;
  markUnsavedChanges: () => void;

  // Process Documentation Vault Actions
  addDocumentationItem: (item: Omit<ProcessDocumentationItem, 'id' | 'createdAt'>) => string;
  updateDocumentationItem: (id: string, updates: Partial<ProcessDocumentationItem>) => void;
  removeDocumentationItem: (id: string) => void;
  updateDocumentationGlobalNotes: (notes: string) => void;

  // Undo / Redo Actions
  pushSnapshot: (description?: string, mergeKey?: string) => void;
  undo: () => boolean;
  redo: () => boolean;
  clearHistory: () => void;
}

let autoSaveTimeout: ReturnType<typeof setTimeout> | null = null;
let inFlightAutoSave: Promise<void> | null = null;

async function persistProjectAutoSave(
  project: ProcessProjectFile,
  onSuccess: () => void
): Promise<void> {
  const task = (async () => {
    if (await persistSilently(project)) {
      onSuccess();
    }
  })();
  inFlightAutoSave = task;
  try {
    await task;
  } finally {
    if (inFlightAutoSave === task) {
      inFlightAutoSave = null;
    }
  }
}

export const useProjectStore = create<ProjectStoreState>((set, get) => ({
  currentProject: null,
  projectList: [],
  isLoading: false,
  isSaving: false,
  lastSavedAt: null,
  hasUnsavedChanges: false,
  selfSavedSnapshotFileNames: [],

  past: [],
  future: [],
  canUndo: false,
  canRedo: false,

  initialize: async () => {
    set({ isLoading: true });
    await StorageService.initializeStorage();
    await MasterCatalogsService.initialize();
    await get().refreshProjectList();
    set({ isLoading: false });
  },

  refreshProjectList: async () => {
    const summaries = await StorageService.listProjectSummaries();
    set({ projectList: summaries });
  },

  openProject: async (fileName: string, options?: { lockAlreadyResolved?: boolean }) => {
    // Asegura que cualquier cambio pendiente (timer 800 ms o POST en vuelo) termine antes de releer del servidor
    const hasPendingTimer = Boolean(autoSaveTimeout);
    if (hasPendingTimer || inFlightAutoSave || get().hasUnsavedChanges) {
      await get().flushPendingAutoSave();
    }

    set({ isLoading: true });
    const rawProject = await StorageService.loadProject(fileName);
    if (rawProject) {
      const project = migrateProjectEdgeControlPoints(rawProject);
      const authState = useAuthStore.getState();
      if (isProcessReadOnly(project)) {
        if (authState.activeCanvasLock) {
          try {
            await authState.releaseCanvasLock(authState.activeCanvasLock.projectFileName);
          } catch {
            // No bloquear la apertura en solo lectura si falla liberar el candado anterior
          }
        }
        useAuthStore.setState({
          currentCanvasPermission: 'READ_ONLY',
          activeCanvasLock: null,
          concurrencyConflictNotice: null
        });
      } else if (!options?.lockAlreadyResolved && authState.currentUser) {
        // Restablecer permisos y adquirir candado de edición al abrir borradores desde cualquier vía
        // (aviso "Abrir Borrador", importar JSON, buscador Ctrl+K, tour, etc.)
        const lockResult = await authState.acquireCanvasLock(fileName, {
          ...project.documentControl,
          isFrozenVersion: project.isFrozenVersion,
          status: project.documentControl.status
        });
        if (!lockResult.allowed) {
          useUiStore
            .getState()
            .showNotification(
              lockResult.message || 'No tienes permisos asignados para acceder a este lienzo.',
              'warning'
            );
          set({ isLoading: false });
          return false;
        }
        if (lockResult.message) {
          useUiStore.getState().showNotification(lockResult.message, 'warning');
        }
      }
      useCanvasStore.getState().clearSelection();
      const uiStore = useUiStore.getState();
      uiStore.setCanReturnToQualityAudit?.(false);
      uiStore.clearPendingFocusField?.();
      uiStore.applyUserPanelPreferences?.(authState.currentUser?.id || null);
      set({
        currentProject: project,
        lastSavedAt: project.documentControl.updatedAt,
        hasUnsavedChanges: false,
        selfSavedSnapshotFileNames: [],
        past: [],
        future: [],
        canUndo: false,
        canRedo: false,
        isLoading: false
      });
      return true;
    }
    set({ isLoading: false });
    return false;
  },

  createNewProject: async (
    title: string,
    authorName: string,
    orgUnit: string,
    iso9001Edition: Iso9001Edition = '2015'
  ) => {
    const currentUser = useAuthStore.getState().currentUser;
    const now = new Date().toISOString();
    const effectiveAuthor = authorName || currentUser?.fullName || 'Analista de Procesos';
    const effectiveOrgUnit = orgUnit || currentUser?.organizationUnit || 'Unidad Organizativa';

    const newProject: ProcessProjectFile = {
      schemaVersion: '1.0.0',
      edgeStyle: 'orthogonal',
      defaultRoutingMode: 'ORTHOGONAL',
      documentControl: {
        documentTitle: title,
        documentCode: '', // lo asigna el servidor (correlativo y sin repetir)
        version: '1.0',
        authorName: effectiveAuthor,
        organizationUnit: effectiveOrgUnit,
        processObjective: '',
        createdAt: now,
        updatedAt: now,
        status: 'DRAFT',
        iso9001Edition,
        createdByEmail: currentUser?.email,
        createdByUserId: currentUser?.id,
        legalNormativeBasis: [formatIso9001Label(iso9001Edition), 'ISO/IEC 19510 (BPMN 2.0)'],
        revisionHistory: [
          {
            revisionDate: now,
            version: '1.0',
            author: effectiveAuthor,
            changeDescription: 'Creación inicial del proyecto'
          }
        ]
      },
      pools: [
        {
          id: 'pool_1',
          name: title,
          organization: effectiveOrgUnit,
          lanes: []
        }
      ],
      nodes: [],
      edges: []
    };

    // El servidor registra al usuario en sesión como propietario y asigna identidad y código.
    const saved = await StorageService.saveProjectDetailed(newProject);
    const fileName = saved.fileName;
    newProject.fileName = fileName;
    newProject.projectId = saved.projectId;
    if (saved.documentCode) newProject.documentControl.documentCode = saved.documentCode;

    if (currentUser) {
      await useAuthStore.getState().acquireCanvasLock(fileName, {
        ...newProject.documentControl,
        isFrozenVersion: false,
        status: 'DRAFT'
      });
    }

    useCanvasStore.getState().clearSelection();
    set({
      currentProject: newProject,
      hasUnsavedChanges: false,
      selfSavedSnapshotFileNames: [],
      past: [],
      future: [],
      canUndo: false,
      canRedo: false
    });
    await get().refreshProjectList();
    return fileName;
  },

  saveCurrentProject: async () => {
    if (autoSaveTimeout) {
      clearTimeout(autoSaveTimeout);
      autoSaveTimeout = null;
    }
    if (inFlightAutoSave) {
      await inFlightAutoSave;
    }
    const { currentProject } = get();
    if (!currentProject) return false;
    if (isProcessReadOnly(currentProject)) {
      useUiStore
        .getState()
        .showNotification('Este proceso es de solo lectura (aprobado, vigente o congelado). Creá una nueva revisión para editarlo.', 'warning');
      return false;
    }

    set({ isSaving: true });
    let savedFileName: string;
    try {
      savedFileName = await StorageService.saveProject(currentProject);
    } catch (err) {
      set({ isSaving: false });
      notifyError(err, 'No se pudo guardar el proyecto.');
      return false;
    }
    set({
      currentProject: { ...currentProject, fileName: savedFileName },
      projectList: syncProjectSummaryInList(get().projectList, { ...currentProject, fileName: savedFileName }),
      lastSavedAt: new Date().toISOString(),
      hasUnsavedChanges: false,
      isSaving: false
    });
    await get().refreshProjectList();
    return true;
  },

  flushPendingAutoSave: async () => {
    const hasTimer = Boolean(autoSaveTimeout);
    if (autoSaveTimeout) {
      clearTimeout(autoSaveTimeout);
      autoSaveTimeout = null;
    }
    if (inFlightAutoSave) {
      await inFlightAutoSave;
    }
    const { currentProject, hasUnsavedChanges } = get();
    if (currentProject?.fileName && (hasTimer || hasUnsavedChanges)) {
      const snapshot = currentProject;
      await persistProjectAutoSave(snapshot, () => {
        const latest = get().currentProject;
        set({
          projectList: syncProjectSummaryInList(get().projectList, snapshot),
          lastSavedAt: new Date().toISOString(),
          hasUnsavedChanges: latest === snapshot ? false : get().hasUnsavedChanges
        });
      });
    }
    await get().refreshProjectList();
  },

  saveProjectAsNewRevision: async (options?: SaveRevisionOptions) => {
    const { currentProject } = get();
    if (!currentProject) return null;
    if (isProcessReadOnly(currentProject)) {
      useUiStore.getState().showNotification('Abrí o creá una revisión en borrador para guardar cambios.', 'warning');
      return null;
    }

    const reasonValidation = validateRevisionReason(options?.changeDescription);
    if (!reasonValidation.valid) {
      useUiStore.getState().showNotification(reasonValidation.error, 'warning');
      return null;
    }

    if (autoSaveTimeout) {
      clearTimeout(autoSaveTimeout);
      autoSaveTimeout = null;
    }

    set({ isSaving: true });
    const now = new Date().toISOString();
    const draftUpdatedAt = new Date(Date.now() + 10).toISOString();
    const bumpType = options?.bumpType || 'minor';
    const newVersion = bumpVersion(currentProject.documentControl.version || '1.0', bumpType);
    const changeDesc = reasonValidation.trimmed;

    const updatedRevisions = [
      ...(currentProject.documentControl.revisionHistory || []),
      {
        revisionDate: now,
        version: newVersion,
        author: currentProject.documentControl.authorName || 'Analista de Procesos',
        changeDescription: changeDesc
      }
    ];

    const newFileName = generateRevisionFilename(
      currentProject.documentControl.documentTitle,
      newVersion,
      options?.customTag
    );
    const safeFrozenFileName =
      newFileName === currentProject.fileName
        ? newFileName.replace(/\.json$/i, '-snapshot.json')
        : newFileName;

    const clonedBase = JSON.parse(JSON.stringify(currentProject)) as ProcessProjectFile;
    const frozenSnapshot: ProcessProjectFile = {
      ...clonedBase,
      isFrozenVersion: true,
      isWorkingDraft: false,
      documentControl: {
        ...clonedBase.documentControl,
        version: newVersion,
        updatedAt: now,
        revisionHistory: updatedRevisions
      },
      fileName: safeFrozenFileName
    };

    const updatedDraft: ProcessProjectFile = {
      ...currentProject,
      isFrozenVersion: false,
      isWorkingDraft: true,
      documentControl: {
        ...currentProject.documentControl,
        version: newVersion,
        status: 'DRAFT',
        updatedAt: draftUpdatedAt,
        revisionHistory: updatedRevisions
      }
    };

    try {
      // 1) Guardar instantánea congelada independiente en el servidor.
      await StorageService.saveProject(frozenSnapshot, { sourceFileName: currentProject.fileName });
      // 2) Sincronizar el borrador activo manteniendo al usuario editando sobre el borrador.
      if (updatedDraft.fileName) {
        await StorageService.saveProject(updatedDraft);
      }
    } catch (err) {
      set({ isSaving: false });
      notifyError(err, 'No se pudo guardar la nueva versión.');
      return null;
    }

    set((state) => ({
      currentProject: updatedDraft,
      lastSavedAt: draftUpdatedAt,
      hasUnsavedChanges: false,
      selfSavedSnapshotFileNames: Array.from(
        new Set([...state.selfSavedSnapshotFileNames, safeFrozenFileName])
      ),
      isSaving: false
    }));

    await get().refreshProjectList();

    // Sincronizar updatedAt del borrador con el reloj real del servidor para evitar falsos avisos por desfase horario
    const refreshedDraftSummary = get().projectList.find((p) => p.fileName === updatedDraft.fileName);
    if (refreshedDraftSummary?.updatedAt) {
      set((state) => {
        if (!state.currentProject || state.currentProject.fileName !== updatedDraft.fileName) return state;
        return {
          ...state,
          lastSavedAt: refreshedDraftSummary.updatedAt,
          currentProject: {
            ...state.currentProject,
            documentControl: {
              ...state.currentProject.documentControl,
              updatedAt: refreshedDraftSummary.updatedAt
            }
          }
        };
      });
    }

    return safeFrozenFileName;
  },

  transitionProcessStatus: async ({ targetStatus, approvalReason, effectiveDate, markReviewed }) => {
    const { currentProject } = get();
    if (!currentProject || !currentProject.fileName) return false;

    const authState = useAuthStore.getState();
    const user = authState.currentUser;
    const isOwner = PermissionService.isOwner(user, currentProject.documentControl);
    const effectivePerm = authState.baseCanvasPermission || authState.currentCanvasPermission;
    const canApprove = canUserApproveProcess({
      user,
      isOwner,
      permission: effectivePerm,
      project: currentProject
    });

    if (targetStatus === 'APPROVED' || targetStatus === 'EFFECTIVE') {
      const check = validateProcessApproval({
        project: currentProject,
        targetStatus,
        actorUserId: user?.id,
        actorFullName: user?.fullName,
        canApprove,
        changeReason: approvalReason
      });
      if (!check.valid) {
        useUiStore.getState().showNotification(check.error, 'warning');
        return false;
      }
    }

    if (autoSaveTimeout) {
      clearTimeout(autoSaveTimeout);
      autoSaveTimeout = null;
    }

    set({ isSaving: true });
    const now = new Date().toISOString();
    const prevMeta = currentProject.documentControl.manualMetadata || {};
    const nextMeta = {
      ...prevMeta,
      ...(markReviewed && user
        ? {
            reviewedByName: user.fullName,
            reviewedByUserId: user.id,
            reviewedAt: now
          }
        : {}),
      ...(targetStatus === 'APPROVED'
        ? {
            approvalChangeReason: (approvalReason || '').trim(),
            effectiveDate: effectiveDate || prevMeta.effectiveDate || now.slice(0, 10)
          }
        : {}),
      ...(targetStatus === 'EFFECTIVE' && effectiveDate ? { effectiveDate } : {})
    };

    const payload: ProcessProjectFile = {
      ...currentProject,
      documentControl: {
        ...currentProject.documentControl,
        status: targetStatus,
        updatedAt: now,
        manualMetadata: nextMeta
      }
    };

    try {
      await StorageService.saveProjectDetailed(payload, { approvalReason: (approvalReason || '').trim() || undefined });
      const reloadedRaw = await StorageService.loadProject(currentProject.fileName);
      const nextProject = reloadedRaw ? migrateProjectEdgeControlPoints(reloadedRaw) : payload;
      if (isProcessStatusLocked(targetStatus)) {
        if (authState.activeCanvasLock) {
          await authState.releaseCanvasLock(authState.activeCanvasLock.projectFileName);
        }
        useAuthStore.setState({
          currentCanvasPermission: 'READ_ONLY',
          activeCanvasLock: null,
          concurrencyConflictNotice: null
        });
      }
      set({
        currentProject: nextProject,
        lastSavedAt: now,
        hasUnsavedChanges: false,
        isSaving: false
      });
      await get().refreshProjectList();
      useUiStore
        .getState()
        .showNotification(`Estado documental actualizado a "${PROCESS_STATUS_LABELS[targetStatus]}".`, 'success');
      return true;
    } catch (err) {
      set({ isSaving: false });
      notifyError(err, 'No se pudo cambiar el estado documental del proceso.');
      return false;
    }
  },

  createRevisionFromApproved: async (changeReason?: string) => {
    const { currentProject } = get();
    if (!currentProject || !currentProject.fileName) return false;

    if (autoSaveTimeout) {
      clearTimeout(autoSaveTimeout);
      autoSaveTimeout = null;
    }

    set({ isSaving: true });
    try {
      const res = await StorageService.createApprovedProcessRevision(currentProject.fileName, changeReason);
      const nextProject = migrateProjectEdgeControlPoints(res.project);
      await useAuthStore.getState().acquireCanvasLock(res.fileName, nextProject.documentControl);
      useCanvasStore.getState().clearSelection();
      const uiStore = useUiStore.getState();
      uiStore.setCanReturnToQualityAudit?.(false);
      uiStore.clearPendingFocusField?.();
      uiStore.applyUserPanelPreferences?.(useAuthStore.getState().currentUser?.id || null);
      set({
        currentProject: nextProject,
        lastSavedAt: nextProject.documentControl.updatedAt,
        hasUnsavedChanges: false,
        past: [],
        future: [],
        canUndo: false,
        canRedo: false,
        isSaving: false
      });
      await get().refreshProjectList();
      useUiStore
        .getState()
        .showNotification(`Nueva revisión v${nextProject.documentControl.version} creada en Borrador.`, 'success');
      return true;
    } catch (err) {
      set({ isSaving: false });
      notifyError(err, 'No se pudo crear una nueva revisión del proceso.');
      return false;
    }
  },

  duplicateProject: async (fileName: string) => {
    try {
      const res = await StorageService.duplicateProject(fileName);
      if (!res) return null;
      await get().refreshProjectList();
      useUiStore
        .getState()
        .showNotification(`Copia creada como proyecto independiente con el código ${res.documentCode}.`, 'success');
      return res.fileName;
    } catch (err) {
      notifyError(err, 'No se pudo duplicar el proyecto.');
      return null;
    }
  },

  deleteProject: async (fileName: string) => {
    // El servidor mueve el proyecto a la papelera (solo propietario o Administrador).
    try {
      await StorageService.deleteProject(fileName);
    } catch (err) {
      notifyError(err, 'No se pudo eliminar el proyecto.');
      return false;
    }
    const { currentProject } = get();
    if (currentProject?.fileName === fileName) {
      useCanvasStore.getState().clearSelection();
      const uiStore = useUiStore.getState();
      uiStore.setCanReturnToQualityAudit?.(false);
      uiStore.clearPendingFocusField?.();
      set({ currentProject: null });
    }
    await get().refreshProjectList();
    await MasterCatalogsService.refreshTrash();
    return true;
  },

  restoreProjectFromTrash: async (fileName: string) => {
    const res = await MasterCatalogsService.restoreProjectFromTrash(fileName);
    if (!res.ok) {
      notifyError(new Error(res.error), 'No se pudo restaurar el proyecto.');
      return false;
    }
    await get().refreshProjectList();
    return true;
  },

  importProjectFromFile: async (file: File) => {
    set({ isLoading: true });
    const result = await StorageService.importProjectFromJsonFile(file);
    if (result.success && result.fileName) {
      await get().refreshProjectList();
      if (result.notice) useUiStore.getState().showNotification(result.notice, 'info');
    }
    set({ isLoading: false });
    return result;
  },

  setProjectData: (project: ProcessProjectFile) => {
    if (isProcessReadOnly(get().currentProject)) {
      useUiStore
        .getState()
        .showNotification('Este proceso es de solo lectura (aprobado, vigente o congelado). Creá una nueva revisión para editarlo.', 'warning');
      return;
    }
    set({
      currentProject: project,
      projectList: syncProjectSummaryInList(get().projectList, project),
      hasUnsavedChanges: true
    });

    if (autoSaveTimeout) {
      clearTimeout(autoSaveTimeout);
    }
    autoSaveTimeout = setTimeout(async () => {
      autoSaveTimeout = null;
      const current = get().currentProject;
      if (current && current.fileName) {
        await persistProjectAutoSave(current, () => {
          const latest = get().currentProject;
          set({
            projectList: syncProjectSummaryInList(get().projectList, current),
            lastSavedAt: new Date().toISOString(),
            hasUnsavedChanges: latest === current ? false : get().hasUnsavedChanges
          });
        });
      }
    }, 800);
  },

  updateDocumentControl: (updates: Partial<ProcessProjectFile['documentControl']>) => {
    const { currentProject } = get();
    if (!currentProject) return;

    const syncedBasis =
      updates.iso9001Edition && !updates.legalNormativeBasis
        ? syncIso9001LegalBasis(currentProject.documentControl.legalNormativeBasis, updates.iso9001Edition)
        : undefined;

    const updatedDocControl = {
      ...currentProject.documentControl,
      ...updates,
      ...(syncedBasis ? { legalNormativeBasis: syncedBasis } : {}),
      updatedAt: new Date().toISOString(),
    };

    const updatedProject = {
      ...currentProject,
      documentControl: updatedDocControl
    };

    get().setProjectData(updatedProject);
  },

  applyEdgeStyleToAll: (style: ProjectEdgeStyle) => {
    const { currentProject } = get();
    if (!currentProject) return;
    get().pushSnapshot('Aplicar estilo a todos los conectores');
    const updated = applyEdgeStyleToProject(currentProject, style);
    get().setProjectData(updated);
  },

  markUnsavedChanges: () => {
    set({ hasUnsavedChanges: true });
  },

  addDocumentationItem: (item) => {
    const { currentProject } = get();
    if (!currentProject) return '';

    const newId = `doc_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const newItem: ProcessDocumentationItem = {
      ...item,
      id: newId,
      createdAt: new Date().toISOString()
    };

    const currentVault = currentProject.documentationVault || { items: [] };
    const updatedVault = {
      ...currentVault,
      items: [newItem, ...currentVault.items]
    };

    const updatedProject: ProcessProjectFile = {
      ...currentProject,
      documentationVault: updatedVault,
      documentControl: {
        ...currentProject.documentControl,
        updatedAt: new Date().toISOString()
      }
    };

    get().setProjectData(updatedProject);
    return newId;
  },

  updateDocumentationItem: (id, updates) => {
    const { currentProject } = get();
    if (!currentProject || !currentProject.documentationVault) return;

    const currentVault = currentProject.documentationVault;
    const updatedItems = currentVault.items.map((it) =>
      it.id === id ? { ...it, ...updates, updatedAt: new Date().toISOString() } : it
    );

    const updatedProject: ProcessProjectFile = {
      ...currentProject,
      documentationVault: {
        ...currentVault,
        items: updatedItems
      },
      documentControl: {
        ...currentProject.documentControl,
        updatedAt: new Date().toISOString()
      }
    };

    get().setProjectData(updatedProject);
  },

  removeDocumentationItem: (id) => {
    const { currentProject } = get();
    if (!currentProject || !currentProject.documentationVault) return;

    const currentVault = currentProject.documentationVault;
    const updatedItems = currentVault.items.filter((it) => it.id !== id);

    const updatedProject: ProcessProjectFile = {
      ...currentProject,
      documentationVault: {
        ...currentVault,
        items: updatedItems
      },
      documentControl: {
        ...currentProject.documentControl,
        updatedAt: new Date().toISOString()
      }
    };

    get().setProjectData(updatedProject);
  },

  updateDocumentationGlobalNotes: (notes) => {
    const { currentProject } = get();
    if (!currentProject) return;

    const currentVault = currentProject.documentationVault || { items: [] };
    const updatedProject: ProcessProjectFile = {
      ...currentProject,
      documentationVault: {
        ...currentVault,
        globalNotes: notes
      },
      documentControl: {
        ...currentProject.documentControl,
        updatedAt: new Date().toISOString()
      }
    };

    get().setProjectData(updatedProject);
  },

  pushSnapshot: (description?: string, mergeKey?: string) => {
    const { currentProject, past } = get();
    if (!currentProject) return;

    const snap = createSnapshot(
      currentProject.nodes,
      currentProject.edges,
      currentProject.pools,
      description,
      {
        edgeStyle: currentProject.edgeStyle,
        defaultRoutingMode: currentProject.defaultRoutingMode,
        mergeKey
      }
    );
    const nextPast = pushToHistory(past, snap);

    set({
      past: nextPast,
      future: [],
      canUndo: true,
      canRedo: false
    });
  },

  undo: () => {
    const { currentProject, past, future } = get();
    if (!currentProject || past.length === 0) return false;

    const currentSnap = createSnapshot(
      currentProject.nodes,
      currentProject.edges,
      currentProject.pools,
      'Estado previo a deshacer',
      {
        edgeStyle: currentProject.edgeStyle,
        defaultRoutingMode: currentProject.defaultRoutingMode
      }
    );
    const newFuture = [currentSnap, ...future];

    const targetSnapshot = past[past.length - 1];
    const newPast = past.slice(0, past.length - 1);

    const updatedProject: ProcessProjectFile = {
      ...currentProject,
      ...(targetSnapshot.edgeStyle !== undefined ? { edgeStyle: targetSnapshot.edgeStyle } : {}),
      ...(targetSnapshot.defaultRoutingMode !== undefined
        ? { defaultRoutingMode: targetSnapshot.defaultRoutingMode }
        : {}),
      nodes: JSON.parse(JSON.stringify(targetSnapshot.nodes)),
      edges: JSON.parse(JSON.stringify(targetSnapshot.edges)),
      pools: JSON.parse(JSON.stringify(targetSnapshot.pools)),
      documentControl: {
        ...currentProject.documentControl,
        updatedAt: new Date().toISOString()
      }
    };

    set({
      currentProject: updatedProject,
      projectList: syncProjectSummaryInList(get().projectList, updatedProject),
      past: newPast,
      future: newFuture,
      canUndo: newPast.length > 0,
      canRedo: true,
      hasUnsavedChanges: true
    });

    if (autoSaveTimeout) clearTimeout(autoSaveTimeout);
    autoSaveTimeout = setTimeout(async () => {
      autoSaveTimeout = null;
      if (updatedProject.fileName) {
        if (await persistSilently(updatedProject)) {
          set({
            projectList: syncProjectSummaryInList(get().projectList, updatedProject),
            lastSavedAt: new Date().toISOString(),
            hasUnsavedChanges: false
          });
        }
      }
    }, 800);

    return true;
  },

  redo: () => {
    const { currentProject, past, future } = get();
    if (!currentProject || future.length === 0) return false;

    const currentSnap = createSnapshot(
      currentProject.nodes,
      currentProject.edges,
      currentProject.pools,
      'Estado previo a rehacer',
      {
        edgeStyle: currentProject.edgeStyle,
        defaultRoutingMode: currentProject.defaultRoutingMode
      }
    );
    const newPast = pushToHistory(past, currentSnap);

    const targetSnapshot = future[0];
    const newFuture = future.slice(1);

    const updatedProject: ProcessProjectFile = {
      ...currentProject,
      ...(targetSnapshot.edgeStyle !== undefined ? { edgeStyle: targetSnapshot.edgeStyle } : {}),
      ...(targetSnapshot.defaultRoutingMode !== undefined
        ? { defaultRoutingMode: targetSnapshot.defaultRoutingMode }
        : {}),
      nodes: JSON.parse(JSON.stringify(targetSnapshot.nodes)),
      edges: JSON.parse(JSON.stringify(targetSnapshot.edges)),
      pools: JSON.parse(JSON.stringify(targetSnapshot.pools)),
      documentControl: {
        ...currentProject.documentControl,
        updatedAt: new Date().toISOString()
      }
    };

    set({
      currentProject: updatedProject,
      projectList: syncProjectSummaryInList(get().projectList, updatedProject),
      past: newPast,
      future: newFuture,
      canUndo: true,
      canRedo: newFuture.length > 0,
      hasUnsavedChanges: true
    });

    if (autoSaveTimeout) clearTimeout(autoSaveTimeout);
    autoSaveTimeout = setTimeout(async () => {
      autoSaveTimeout = null;
      if (updatedProject.fileName) {
        if (await persistSilently(updatedProject)) {
          set({
            projectList: syncProjectSummaryInList(get().projectList, updatedProject),
            lastSavedAt: new Date().toISOString(),
            hasUnsavedChanges: false
          });
        }
      }
    }, 800);

    return true;
  },

  clearHistory: () => {
    set({
      past: [],
      future: [],
      canUndo: false,
      canRedo: false
    });
  }
}));
