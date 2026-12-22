import { create } from 'zustand';
import { OrgChartService } from '../services/orgChartService';
import {
  bumpCodeCounters,
  canBeParentUnit,
  getDescendantIds,
  getNextSubordinateUnitKind,
  layoutOrgChartNodes,
  nextOrgUnitCode,
  seedCodeCounters,
  validateOrgChartUnits,
  wouldCreateCycle
} from '../services/orgChartLayout';
import {
  createOrgSnapshot,
  pushOrgHistory,
  type OrgChartSnapshot
} from '../services/orgChartHistory';
import { apiErrorMessage } from '../services/apiClient';
import { useUiStore } from './useUiStore';
import {
  canModifyOrgChartContent,
  hasOrgEditAccess,
  normalizeOrgVersion,
  type OrgBreadcrumbItem,
  type OrgChartFile,
  type OrgChartLayoutDirection,
  type OrgChartLinkedProjectRef,
  type OrgChartNode,
  type OrgChartPermission,
  type OrgChartRevision,
  type OrgChartStatus,
  type OrgChartSummary,
  type OrgUnitKind
} from '../types/orgChart';

let orgAutoSaveTimer: ReturnType<typeof setTimeout> | null = null;
let lastBurstKey = '';
let lastBurstAt = 0;
let localEditEpoch = 0;

export function positionsMapFromNodes(nodes: OrgChartNode[]): Record<string, { x: number; y: number }> {
  const out: Record<string, { x: number; y: number }> = {};
  for (const n of nodes) {
    out[n.id] = { x: n.position.x, y: n.position.y };
  }
  return out;
}

function mergeDirectionPositions(
  existing: OrgChartFile['positionsByDirection'],
  dir: OrgChartLayoutDirection,
  nodes: OrgChartNode[]
): NonNullable<OrgChartFile['positionsByDirection']> {
  return {
    ...(existing || {}),
    [dir]: positionsMapFromNodes(nodes)
  };
}

function trimOrgChartFields(chart: OrgChartFile): OrgChartFile {
  return {
    ...chart,
    code: (chart.code || '').trim(),
    title: (chart.title || '').trim(),
    organizationName: (chart.organizationName || '').trim(),
    scopeUnit: (chart.scopeUnit || '').trim(),
    version: normalizeOrgVersion(chart.version),
    authorName: (chart.authorName || '').trim(),
    preparedBy: chart.preparedBy !== undefined ? chart.preparedBy.trim() : undefined,
    reviewedBy: chart.reviewedBy !== undefined ? chart.reviewedBy.trim() : undefined,
    effectiveDate: chart.effectiveDate !== undefined ? chart.effectiveDate.trim() : undefined,
    changeReason: chart.changeReason !== undefined ? chart.changeReason.trim() : undefined,
    nodes: chart.nodes.map((n) => ({
      ...n,
      code: (n.code || '').trim(),
      name: (n.name || '').trim(),
      roleTitle: n.roleTitle !== undefined ? n.roleTitle.trim() : undefined,
      holderName: n.holderName !== undefined ? n.holderName.trim() : undefined,
      description: n.description !== undefined ? n.description.trim() : undefined
    }))
  };
}

interface OrgChartStoreState {
  orgChartList: OrgChartSummary[];
  currentOrgChart: OrgChartFile | null;
  nodesCacheByChartId: Record<string, OrgChartNode[]>;
  currentPermission: OrgChartPermission;
  isOwner: boolean;
  selectedNodeId: string | null;
  pendingDeleteNodeId: string | null;
  linkedProjects: OrgChartLinkedProjectRef[];
  revisions: OrgChartRevision[];
  isLoadingRevisions: boolean;
  isLoading: boolean;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  lastSavedAt: string | null;

  // Historial Undo / Redo (mínimo 50 pasos)
  past: OrgChartSnapshot[];
  future: OrgChartSnapshot[];
  canUndo: boolean;
  canRedo: boolean;

  // Señales de viewport / cámara y navegación
  fitViewNonce: number;
  lastCreatedNodeId: string | null;
  centerNodeId: string | null;
  centerNonce: number;
  orgBreadcrumbs: OrgBreadcrumbItem[];

  loadOrgChartList: () => Promise<void>;
  openOrgChart: (
    id: string,
    opts?: {
      focusNodeId?: string | null;
      viaUnit?: { code: string; name: string };
      preserveBreadcrumbIndex?: number;
    }
  ) => Promise<boolean>;
  navigateToBreadcrumb: (index: number) => Promise<boolean>;
  navigateBackOrgChart: () => Promise<boolean>;
  requestCenterNode: (nodeId: string) => void;
  clearCenterNode: () => void;
  createOrgChart: (payload: Partial<OrgChartFile>) => Promise<OrgChartFile | null>;
  saveCurrentOrgChart: () => Promise<boolean>;
  saveManualVersion: (changeReason: string) => Promise<boolean>;
  transitionOrgStatus: (
    targetStatus: OrgChartStatus,
    extra?: { reviewedBy?: string; effectiveDate?: string; changeReason?: string }
  ) => Promise<boolean>;
  loadRevisions: (id?: string) => Promise<void>;
  createNewRevision: (changeReason?: string) => Promise<boolean>;
  restoreRevision: (revisionId: string) => Promise<boolean>;
  duplicateOrgChart: (id: string, title?: string) => Promise<string | null>;
  deleteOrgChart: (id: string) => Promise<boolean>;
  refreshLinkedProjects: (id?: string) => Promise<void>;
  setCurrentOrgChart: (chart: OrgChartFile, skipSave?: boolean, snapshotDesc?: string, burstKey?: string) => void;
  clearCurrentOrgChart: () => void;
  selectNode: (nodeId: string | null) => void;
  clearLastCreatedNodeId: () => void;
  requestDeleteNode: (nodeId: string | null) => void;

  // Historial
  pushHistorySnapshot: (description?: string, burstKey?: string) => void;
  undo: () => boolean;
  redo: () => boolean;
  clearHistory: () => void;

  // Edición de unidades del árbol
  addUnitNode: (parentId: string | null, unitKind?: OrgUnitKind, isStaff?: boolean) => string | null;
  updateUnitNode: (nodeId: string, updates: Partial<OrgChartNode>, burstKey?: string) => void;
  moveUnitPosition: (nodeId: string, position: { x: number; y: number }, pushUndo?: boolean) => void;
  reparentUnitNode: (nodeId: string, newParentId: string | null) => boolean;
  deleteUnitNode: (nodeId: string, mode: 'subtree' | 'reassign', reassignParentId?: string | null) => void;
  applyAutoLayout: (direction?: OrgChartLayoutDirection) => void;
}

function notifyErr(err: unknown, fallback: string) {
  useUiStore.getState().showNotification(apiErrorMessage(err, fallback), 'error');
}

function scheduleAutoSave(saveFn: () => Promise<boolean>) {
  if (orgAutoSaveTimer) clearTimeout(orgAutoSaveTimer);
  orgAutoSaveTimer = setTimeout(() => {
    saveFn();
  }, 900);
}

export const useOrgChartStore = create<OrgChartStoreState>((set, get) => ({
  orgChartList: [],
  currentOrgChart: null,
  nodesCacheByChartId: {},
  currentPermission: 'READ_ONLY',
  isOwner: false,
  selectedNodeId: null,
  pendingDeleteNodeId: null,
  linkedProjects: [],
  revisions: [],
  isLoadingRevisions: false,
  isLoading: false,
  isSaving: false,
  hasUnsavedChanges: false,
  lastSavedAt: null,
  past: [],
  future: [],
  canUndo: false,
  canRedo: false,
  fitViewNonce: 0,
  lastCreatedNodeId: null,
  centerNodeId: null,
  centerNonce: 0,
  orgBreadcrumbs: [],

  loadOrgChartList: async () => {
    try {
      const orgCharts = await OrgChartService.list();
      set({ orgChartList: orgCharts });
    } catch {
      set({ orgChartList: [] });
    }
  },

  openOrgChart: async (
    id: string,
    opts?: {
      focusNodeId?: string | null;
      viaUnit?: { code: string; name: string };
      preserveBreadcrumbIndex?: number;
    }
  ) => {
    set({ isLoading: true });
    try {
      const res = await OrgChartService.get(id);
      const rawChart = res.orgChart;
      const chart: OrgChartFile = {
        ...rawChart,
        version: normalizeOrgVersion(rawChart.version),
        codeCounters: seedCodeCounters(rawChart.nodes, rawChart.codeCounters),
        positionsByDirection: rawChart.positionsByDirection || {
          [rawChart.layoutDirection]: positionsMapFromNodes(rawChart.nodes)
        }
      };
      const focusNodeId =
        opts?.focusNodeId && chart.nodes.some((n) => n.id === opts.focusNodeId) ? opts.focusNodeId : null;

      set((s) => {
        let nextBreadcrumbs: OrgBreadcrumbItem[];
        if (typeof opts?.preserveBreadcrumbIndex === 'number') {
          nextBreadcrumbs = s.orgBreadcrumbs.slice(0, opts.preserveBreadcrumbIndex + 1);
        } else if (opts?.viaUnit && s.currentOrgChart) {
          const base =
            s.orgBreadcrumbs.length > 0
              ? s.orgBreadcrumbs
              : [
                {
                  orgChartId: s.currentOrgChart.id,
                  orgCode: s.currentOrgChart.code,
                  orgTitle: s.currentOrgChart.title
                }
              ];
          const existingIdx = base.findIndex((b) => b.orgChartId === chart.id);
          if (existingIdx >= 0) {
            nextBreadcrumbs = base.slice(0, existingIdx + 1);
          } else {
            nextBreadcrumbs = [
              ...base,
              {
                orgChartId: chart.id,
                orgCode: chart.code,
                orgTitle: chart.title,
                viaUnitCode: opts.viaUnit.code,
                viaUnitName: opts.viaUnit.name
              }
            ];
          }
        } else {
          nextBreadcrumbs = [
            {
              orgChartId: chart.id,
              orgCode: chart.code,
              orgTitle: chart.title
            }
          ];
        }

        return {
          currentOrgChart: chart,
          nodesCacheByChartId: { ...s.nodesCacheByChartId, [chart.id]: chart.nodes },
          currentPermission: res.access.permission,
          isOwner: res.access.isOwner,
          // Nunca seleccionar automáticamente la raíz al abrir (salvo foco explícito de búsqueda)
          selectedNodeId: focusNodeId,
          centerNodeId: focusNodeId,
          centerNonce: focusNodeId ? s.centerNonce + 1 : s.centerNonce,
          pendingDeleteNodeId: null,
          orgBreadcrumbs: nextBreadcrumbs,
          hasUnsavedChanges: false,
          isLoading: false,
          past: [],
          future: [],
          canUndo: false,
          canRedo: false,
          lastCreatedNodeId: null
        };
      });
      get().refreshLinkedProjects(id);
      void get().loadRevisions(id);
      return true;
    } catch (err) {
      notifyErr(err, 'No se pudo abrir el organigrama.');
      set({ isLoading: false });
      return false;
    }
  },

  navigateToBreadcrumb: async (index: number) => {
    const { orgBreadcrumbs } = get();
    const target = orgBreadcrumbs[index];
    if (!target) return false;
    return get().openOrgChart(target.orgChartId, { preserveBreadcrumbIndex: index });
  },

  navigateBackOrgChart: async () => {
    const { orgBreadcrumbs } = get();
    if (orgBreadcrumbs.length < 2) return false;
    return get().navigateToBreadcrumb(orgBreadcrumbs.length - 2);
  },

  requestCenterNode: (nodeId: string) =>
    set((s) => ({
      selectedNodeId: nodeId,
      centerNodeId: nodeId,
      centerNonce: s.centerNonce + 1
    })),

  clearCenterNode: () => set({ centerNodeId: null }),

  createOrgChart: async (payload: Partial<OrgChartFile>) => {
    set({ isSaving: true });
    try {
      const initialNodes = payload.nodes || [];
      const res = await OrgChartService.create({
        ...payload,
        codeCounters: seedCodeCounters(initialNodes, payload.codeCounters)
      });
      await get().loadOrgChartList();
      set((s) => ({
        currentOrgChart: res.orgChart,
        nodesCacheByChartId: { ...s.nodesCacheByChartId, [res.orgChart.id]: res.orgChart.nodes },
        currentPermission: 'APPROVER',
        isOwner: true,
        selectedNodeId: res.orgChart.nodes[0]?.id || null,
        pendingDeleteNodeId: null,
        linkedProjects: [],
        hasUnsavedChanges: false,
        lastSavedAt: new Date().toISOString(),
        isSaving: false,
        past: [],
        future: [],
        canUndo: false,
        canRedo: false
      }));
      if (res.codeReassignedFrom) {
        useUiStore
          .getState()
          .showNotification(
            `El código ${res.codeReassignedFrom} ya estaba en uso; se asignó ${res.code}.`,
            'info'
          );
      }
      return res.orgChart;
    } catch (err) {
      notifyErr(err, 'No se pudo crear el organigrama.');
      set({ isSaving: false });
      return null;
    }
  },

  saveCurrentOrgChart: async () => {
    const { currentOrgChart, currentPermission } = get();
    if (!currentOrgChart || !canModifyOrgChartContent(currentPermission, currentOrgChart)) return false;

    const trimmed = trimOrgChartFields(currentOrgChart);
    if (!trimmed.title) {
      useUiStore.getState().showNotification('El título del organigrama no puede estar vacío.', 'warning');
      return false;
    }
    const { emptyNameIds, duplicateCodeIds } = validateOrgChartUnits(trimmed.nodes);
    if (emptyNameIds.length > 0) {
      useUiStore
        .getState()
        .showNotification('Completá el nombre de todas las unidades antes de guardar.', 'warning');
      return false;
    }
    if (duplicateCodeIds.length > 0) {
      useUiStore
        .getState()
        .showNotification('Hay códigos de unidad repetidos. Corregilos antes de guardar.', 'warning');
      return false;
    }

    const epochAtStart = localEditEpoch;
    set({ isSaving: true });
    try {
      const res = await OrgChartService.save(trimmed.id, trimmed, { isAutoSave: true });
      // Importante: nunca borrar past/future ni crear versión al autoguardar (PST-134 / PST-139)
      set((s) => {
        const latest = s.currentOrgChart;
        const noConcurrentEdit = latest && latest.id === res.orgChart.id && localEditEpoch === epochAtStart;
        return {
          currentOrgChart: noConcurrentEdit
            ? res.orgChart
            : latest && latest.id === res.orgChart.id
              ? { ...latest, version: res.orgChart.version, updatedAt: res.orgChart.updatedAt }
              : latest,
          nodesCacheByChartId: { ...s.nodesCacheByChartId, [res.orgChart.id]: res.orgChart.nodes },
          hasUnsavedChanges: !noConcurrentEdit,
          lastSavedAt: new Date().toISOString(),
          isSaving: false
        };
      });
      await get().loadOrgChartList();
      return true;
    } catch (err) {
      notifyErr(err, 'No se pudo guardar el organigrama.');
      set({ isSaving: false });
      return false;
    }
  },

  saveManualVersion: async (changeReason: string) => {
    const { currentOrgChart, currentPermission } = get();
    if (!currentOrgChart || !canModifyOrgChartContent(currentPermission, currentOrgChart)) return false;
    const reason = changeReason.trim();
    if (!reason) {
      useUiStore.getState().showNotification('Ingresá el motivo del cambio para guardar la versión.', 'warning');
      return false;
    }

    const trimmed = trimOrgChartFields({ ...currentOrgChart, changeReason: reason });
    const { emptyNameIds, duplicateCodeIds } = validateOrgChartUnits(trimmed.nodes);
    if (!trimmed.title || emptyNameIds.length > 0 || duplicateCodeIds.length > 0) {
      useUiStore
        .getState()
        .showNotification('Corregí el título, los nombres vacíos y códigos repetidos antes de versionar.', 'warning');
      return false;
    }

    set({ isSaving: true });
    try {
      if (orgAutoSaveTimer) clearTimeout(orgAutoSaveTimer);
      const res = await OrgChartService.save(trimmed.id, trimmed, { saveVersion: true, changeReason: reason });
      localEditEpoch++;
      set((s) => ({
        currentOrgChart: res.orgChart,
        nodesCacheByChartId: { ...s.nodesCacheByChartId, [res.orgChart.id]: res.orgChart.nodes },
        hasUnsavedChanges: false,
        lastSavedAt: new Date().toISOString(),
        isSaving: false
      }));
      await Promise.all([get().loadOrgChartList(), get().loadRevisions(trimmed.id)]);
      useUiStore
        .getState()
        .showNotification(`Versión v${normalizeOrgVersion(res.orgChart.version)} registrada en el historial.`, 'success');
      return true;
    } catch (err) {
      notifyErr(err, 'No se pudo guardar la nueva versión.');
      set({ isSaving: false });
      return false;
    }
  },

  transitionOrgStatus: async (
    targetStatus: OrgChartStatus,
    extra?: { reviewedBy?: string; effectiveDate?: string; changeReason?: string }
  ) => {
    const { currentOrgChart, currentPermission } = get();
    if (!currentOrgChart || !hasOrgEditAccess(currentPermission)) return false;
    const candidate = trimOrgChartFields({
      ...currentOrgChart,
      ...extra,
      status: targetStatus
    });
    const { emptyNameIds, duplicateCodeIds } = validateOrgChartUnits(candidate.nodes);
    if (!candidate.title || emptyNameIds.length > 0 || duplicateCodeIds.length > 0) {
      useUiStore
        .getState()
        .showNotification('Corregí el título y las unidades antes de cambiar el estado documental.', 'warning');
      return false;
    }

    set({ isSaving: true });
    try {
      if (orgAutoSaveTimer) clearTimeout(orgAutoSaveTimer);
      const res = await OrgChartService.save(candidate.id, candidate, { changeReason: extra?.changeReason });
      localEditEpoch++;
      set((s) => ({
        currentOrgChart: res.orgChart,
        nodesCacheByChartId: { ...s.nodesCacheByChartId, [res.orgChart.id]: res.orgChart.nodes },
        hasUnsavedChanges: false,
        lastSavedAt: new Date().toISOString(),
        isSaving: false
      }));
      await Promise.all([get().loadOrgChartList(), get().loadRevisions(candidate.id)]);
      useUiStore
        .getState()
        .showNotification(`Organigrama actualizado a v${normalizeOrgVersion(res.orgChart.version)}.`, 'success');
      return true;
    } catch (err) {
      notifyErr(err, 'No se pudo cambiar el estado del organigrama.');
      set({ isSaving: false });
      return false;
    }
  },

  loadRevisions: async (id?: string) => {
    const targetId = id || get().currentOrgChart?.id;
    if (!targetId) {
      set({ revisions: [], isLoadingRevisions: false });
      return;
    }
    set({ isLoadingRevisions: true });
    try {
      const revisions = await OrgChartService.listRevisions(targetId);
      set({ revisions, isLoadingRevisions: false });
    } catch {
      set({ revisions: [], isLoadingRevisions: false });
    }
  },

  createNewRevision: async (changeReason?: string) => {
    const { currentOrgChart, currentPermission } = get();
    if (!currentOrgChart || !hasOrgEditAccess(currentPermission)) return false;
    set({ isSaving: true });
    try {
      if (orgAutoSaveTimer) clearTimeout(orgAutoSaveTimer);
      const res = await OrgChartService.createRevision(currentOrgChart.id, changeReason);
      localEditEpoch++;
      lastBurstKey = '';
      set((s) => ({
        currentOrgChart: res.orgChart,
        nodesCacheByChartId: { ...s.nodesCacheByChartId, [res.orgChart.id]: res.orgChart.nodes },
        hasUnsavedChanges: false,
        lastSavedAt: new Date().toISOString(),
        isSaving: false,
        past: [],
        future: [],
        canUndo: false,
        canRedo: false
      }));
      await Promise.all([get().loadOrgChartList(), get().loadRevisions(currentOrgChart.id)]);
      useUiStore
        .getState()
        .showNotification(`Nueva revisión v${normalizeOrgVersion(res.orgChart.version)} en Borrador lista para editar.`, 'success');
      return true;
    } catch (err) {
      notifyErr(err, 'No se pudo crear una nueva revisión.');
      set({ isSaving: false });
      return false;
    }
  },

  restoreRevision: async (revisionId: string) => {
    const { currentOrgChart, currentPermission } = get();
    if (!currentOrgChart || !hasOrgEditAccess(currentPermission)) return false;
    set({ isSaving: true });
    try {
      if (orgAutoSaveTimer) clearTimeout(orgAutoSaveTimer);
      const res = await OrgChartService.restoreRevision(currentOrgChart.id, revisionId);
      localEditEpoch++;
      lastBurstKey = '';
      set((s) => ({
        currentOrgChart: res.orgChart,
        nodesCacheByChartId: { ...s.nodesCacheByChartId, [res.orgChart.id]: res.orgChart.nodes },
        selectedNodeId: null,
        hasUnsavedChanges: false,
        lastSavedAt: new Date().toISOString(),
        isSaving: false,
        fitViewNonce: s.fitViewNonce + 1,
        past: [],
        future: [],
        canUndo: false,
        canRedo: false
      }));
      await Promise.all([get().loadOrgChartList(), get().loadRevisions(currentOrgChart.id)]);
      useUiStore
        .getState()
        .showNotification(`Versión restaurada en borrador v${normalizeOrgVersion(res.orgChart.version)}.`, 'success');
      return true;
    } catch (err) {
      notifyErr(err, 'No se pudo restaurar la versión.');
      set({ isSaving: false });
      return false;
    }
  },

  duplicateOrgChart: async (id: string, title?: string) => {
    try {
      const res = await OrgChartService.duplicate(id, title);
      await get().loadOrgChartList();
      useUiStore.getState().showNotification(`Organigrama duplicado como ${res.code}.`, 'success');
      return res.id;
    } catch (err) {
      notifyErr(err, 'No se pudo duplicar el organigrama.');
      return null;
    }
  },

  deleteOrgChart: async (id: string) => {
    try {
      await OrgChartService.remove(id);
      const { currentOrgChart } = get();
      if (currentOrgChart?.id === id) {
        set({
          currentOrgChart: null,
          selectedNodeId: null,
          pendingDeleteNodeId: null,
          linkedProjects: [],
          past: [],
          future: [],
          canUndo: false,
          canRedo: false
        });
      }
      await get().loadOrgChartList();
      useUiStore.getState().showNotification('Organigrama eliminado.', 'info');
      return true;
    } catch (err) {
      notifyErr(err, 'No se pudo eliminar el organigrama.');
      return false;
    }
  },

  refreshLinkedProjects: async (id?: string) => {
    const targetId = id || get().currentOrgChart?.id;
    if (!targetId) {
      set({ linkedProjects: [] });
      return;
    }
    try {
      const linked = await OrgChartService.listLinkedProjects(targetId);
      set({ linkedProjects: linked });
    } catch {
      set({ linkedProjects: [] });
    }
  },

  pushHistorySnapshot: (description = 'Cambio en organigrama', burstKey?: string) => {
    const { currentOrgChart, currentPermission, past } = get();
    if (!currentOrgChart || !canModifyOrgChartContent(currentPermission, currentOrgChart)) return;
    const now = Date.now();
    if (burstKey && burstKey === lastBurstKey && now - lastBurstAt < 800) {
      lastBurstAt = now;
      return;
    }
    lastBurstKey = burstKey || '';
    lastBurstAt = now;
    const nextPast = pushOrgHistory(past, createOrgSnapshot(currentOrgChart, description));
    set({
      past: nextPast,
      future: [],
      canUndo: nextPast.length > 0,
      canRedo: false
    });
  },

  undo: () => {
    const { past, future, currentOrgChart, currentPermission } = get();
    if (!currentOrgChart || !canModifyOrgChartContent(currentPermission, currentOrgChart) || past.length === 0) {
      return false;
    }
    const prev = past[past.length - 1];
    const nextPast = past.slice(0, -1);
    const nextFuture = [createOrgSnapshot(currentOrgChart, prev.description), ...future].slice(0, 50);
    lastBurstKey = '';
    localEditEpoch++;
    set((s) => ({
      currentOrgChart: prev.chart,
      nodesCacheByChartId: { ...s.nodesCacheByChartId, [prev.chart.id]: prev.chart.nodes },
      selectedNodeId:
        s.selectedNodeId && prev.chart.nodes.some((n) => n.id === s.selectedNodeId) ? s.selectedNodeId : null,
      past: nextPast,
      future: nextFuture,
      canUndo: nextPast.length > 0,
      canRedo: nextFuture.length > 0,
      hasUnsavedChanges: true
    }));
    scheduleAutoSave(get().saveCurrentOrgChart);
    return true;
  },

  redo: () => {
    const { past, future, currentOrgChart, currentPermission } = get();
    if (!currentOrgChart || !canModifyOrgChartContent(currentPermission, currentOrgChart) || future.length === 0) {
      return false;
    }
    const nextSnap = future[0];
    const nextFuture = future.slice(1);
    const nextPast = pushOrgHistory(past, createOrgSnapshot(currentOrgChart, nextSnap.description));
    lastBurstKey = '';
    localEditEpoch++;
    set((s) => ({
      currentOrgChart: nextSnap.chart,
      nodesCacheByChartId: { ...s.nodesCacheByChartId, [nextSnap.chart.id]: nextSnap.chart.nodes },
      selectedNodeId:
        s.selectedNodeId && nextSnap.chart.nodes.some((n) => n.id === s.selectedNodeId) ? s.selectedNodeId : null,
      past: nextPast,
      future: nextFuture,
      canUndo: nextPast.length > 0,
      canRedo: nextFuture.length > 0,
      hasUnsavedChanges: true
    }));
    scheduleAutoSave(get().saveCurrentOrgChart);
    return true;
  },

  clearHistory: () => {
    lastBurstKey = '';
    set({ past: [], future: [], canUndo: false, canRedo: false });
  },

  setCurrentOrgChart: (chart: OrgChartFile, skipSave = false, snapshotDesc?: string, burstKey?: string) => {
    const { currentPermission, currentOrgChart } = get();
    const canEdit = canModifyOrgChartContent(currentPermission, currentOrgChart);
    if (!skipSave && !canEdit) return;
    if (canEdit && !skipSave && snapshotDesc) {
      get().pushHistorySnapshot(snapshotDesc, burstKey);
    }
    localEditEpoch++;
    set((s) => ({
      currentOrgChart: chart,
      nodesCacheByChartId: { ...s.nodesCacheByChartId, [chart.id]: chart.nodes },
      hasUnsavedChanges: canEdit && !skipSave
    }));
    if (skipSave || !canEdit) return;
    scheduleAutoSave(get().saveCurrentOrgChart);
  },

  clearCurrentOrgChart: () => {
    if (orgAutoSaveTimer) clearTimeout(orgAutoSaveTimer);
    lastBurstKey = '';
    localEditEpoch++;
    set({
      orgChartList: [],
      currentOrgChart: null,
      nodesCacheByChartId: {},
      currentPermission: 'READ_ONLY',
      isOwner: false,
      selectedNodeId: null,
      pendingDeleteNodeId: null,
      linkedProjects: [],
      revisions: [],
      orgBreadcrumbs: [],
      centerNodeId: null,
      hasUnsavedChanges: false,
      past: [],
      future: [],
      canUndo: false,
      canRedo: false
    });
  },

  selectNode: (nodeId: string | null) => set({ selectedNodeId: nodeId }),

  clearLastCreatedNodeId: () => set({ lastCreatedNodeId: null }),

  requestDeleteNode: (nodeId: string | null) => set({ pendingDeleteNodeId: nodeId }),

  addUnitNode: (parentId: string | null, unitKind?: OrgUnitKind, isStaff = false) => {
    const { currentOrgChart, currentPermission } = get();
    if (!currentOrgChart || !canModifyOrgChartContent(currentPermission, currentOrgChart)) return null;

    let resolvedKind: OrgUnitKind = isStaff ? 'STAFF' : unitKind || 'DEPARTMENT';
    if (parentId) {
      const parent = currentOrgChart.nodes.find((n) => n.id === parentId);
      if (parent && !canBeParentUnit(parent)) {
        useUiStore
          .getState()
          .showNotification('Un Puesto / Cargo no puede tener subordinados de línea.', 'warning');
        return null;
      }
      if (!isStaff && !unitKind && parent) {
        resolvedKind = getNextSubordinateUnitKind(parent.unitKind);
      }
    }

    get().pushHistorySnapshot(isStaff ? 'Agregar unidad Staff' : 'Agregar unidad');

    const effectiveKind: OrgUnitKind = isStaff ? 'STAFF' : resolvedKind;
    const id = `org_unit_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const seeded = seedCodeCounters(currentOrgChart.nodes, currentOrgChart.codeCounters);
    const code = nextOrgUnitCode(currentOrgChart.nodes, effectiveKind, isStaff, seeded);
    const nextCounters = bumpCodeCounters(currentOrgChart.nodes, code, seeded);

    const defaultName = isStaff
      ? 'Nueva Asesoría / Staff'
      : effectiveKind === 'POSITION'
        ? 'Nuevo Puesto / Cargo'
        : effectiveKind === 'OFFICE'
          ? 'Nueva Oficina'
          : effectiveKind === 'MANAGEMENT'
            ? 'Nueva Gerencia'
            : effectiveKind === 'EXECUTIVE'
              ? 'Nueva Dirección'
              : 'Nueva Área / Departamento';

    const newNode: OrgChartNode = {
      id,
      code,
      name: defaultName,
      roleTitle: isStaff
        ? 'Asesor/a'
        : effectiveKind === 'POSITION'
          ? defaultName
          : 'Responsable de Unidad',
      unitKind: effectiveKind,
      isStaff,
      parentId,
      colorHex: isStaff ? '#8B5CF6' : effectiveKind === 'OFFICE' ? '#10B981' : '#0284C7',
      description: '',
      position: { x: 0, y: 0 }
    };

    const laidOut = layoutOrgChartNodes([...currentOrgChart.nodes, newNode], currentOrgChart.layoutDirection);
    const nextChart: OrgChartFile = {
      ...currentOrgChart,
      codeCounters: nextCounters,
      positionsByDirection: mergeDirectionPositions(
        currentOrgChart.positionsByDirection,
        currentOrgChart.layoutDirection,
        laidOut
      ),
      nodes: laidOut
    };

    lastBurstKey = '';
    localEditEpoch++;
    set((s) => ({
      currentOrgChart: nextChart,
      nodesCacheByChartId: { ...s.nodesCacheByChartId, [nextChart.id]: nextChart.nodes },
      selectedNodeId: id,
      lastCreatedNodeId: id,
      fitViewNonce: !parentId ? s.fitViewNonce + 1 : s.fitViewNonce,
      hasUnsavedChanges: true
    }));
    scheduleAutoSave(get().saveCurrentOrgChart);
    return id;
  },

  updateUnitNode: (nodeId: string, updates: Partial<OrgChartNode>, burstKey?: string) => {
    const { currentOrgChart, currentPermission } = get();
    if (!currentOrgChart || !canModifyOrgChartContent(currentPermission, currentOrgChart)) return;

    get().pushHistorySnapshot('Editar unidad', burstKey);
    localEditEpoch++;

    let updatedNodes = currentOrgChart.nodes.map((n) => (n.id === nodeId ? { ...n, ...updates } : n));
    const needsRelayout = updates.isStaff !== undefined || updates.unitKind !== undefined || updates.parentId !== undefined;
    if (needsRelayout) {
      updatedNodes = layoutOrgChartNodes(updatedNodes, currentOrgChart.layoutDirection);
    }

    const nextCounters =
      updates.code !== undefined
        ? bumpCodeCounters(updatedNodes, updates.code, currentOrgChart.codeCounters)
        : currentOrgChart.codeCounters;

    const nextChart: OrgChartFile = {
      ...currentOrgChart,
      codeCounters: nextCounters,
      nodes: updatedNodes
    };

    set((s) => ({
      currentOrgChart: nextChart,
      nodesCacheByChartId: { ...s.nodesCacheByChartId, [nextChart.id]: nextChart.nodes },
      hasUnsavedChanges: true
    }));
    scheduleAutoSave(get().saveCurrentOrgChart);
  },

  moveUnitPosition: (nodeId: string, position: { x: number; y: number }, pushUndo = false) => {
    const { currentOrgChart, currentPermission } = get();
    if (!currentOrgChart || !canModifyOrgChartContent(currentPermission, currentOrgChart)) return;
    if (pushUndo) {
      get().pushHistorySnapshot('Mover unidad');
    }
    localEditEpoch++;
    const nextNodes = currentOrgChart.nodes.map((n) => (n.id === nodeId ? { ...n, position } : n));
    const nextChart: OrgChartFile = {
      ...currentOrgChart,
      positionsByDirection: mergeDirectionPositions(
        currentOrgChart.positionsByDirection,
        currentOrgChart.layoutDirection,
        nextNodes
      ),
      nodes: nextNodes
    };
    set((s) => ({
      currentOrgChart: nextChart,
      nodesCacheByChartId: { ...s.nodesCacheByChartId, [nextChart.id]: nextChart.nodes },
      hasUnsavedChanges: true
    }));
    scheduleAutoSave(get().saveCurrentOrgChart);
  },

  reparentUnitNode: (nodeId: string, newParentId: string | null) => {
    const { currentOrgChart, currentPermission } = get();
    if (!currentOrgChart || !canModifyOrgChartContent(currentPermission, currentOrgChart)) return false;
    if (wouldCreateCycle(currentOrgChart.nodes, nodeId, newParentId)) {
      useUiStore
        .getState()
        .showNotification('No podés mover una unidad debajo de sí misma ni de sus subordinadas.', 'warning');
      return false;
    }
    if (newParentId) {
      const targetParent = currentOrgChart.nodes.find((n) => n.id === newParentId);
      if (targetParent && !canBeParentUnit(targetParent)) {
        useUiStore
          .getState()
          .showNotification('Un Puesto / Cargo no puede tener subordinados.', 'warning');
        return false;
      }
    }

    get().pushHistorySnapshot('Cambiar superior jerárquico');
    localEditEpoch++;
    const updated = currentOrgChart.nodes.map((n) => (n.id === nodeId ? { ...n, parentId: newParentId } : n));
    const laidOut = layoutOrgChartNodes(updated, currentOrgChart.layoutDirection);
    const nextChart: OrgChartFile = { ...currentOrgChart, nodes: laidOut };
    lastBurstKey = '';
    set((s) => ({
      currentOrgChart: nextChart,
      nodesCacheByChartId: { ...s.nodesCacheByChartId, [nextChart.id]: nextChart.nodes },
      hasUnsavedChanges: true
    }));
    scheduleAutoSave(get().saveCurrentOrgChart);
    return true;
  },

  deleteUnitNode: (nodeId: string, mode: 'subtree' | 'reassign', reassignParentId: string | null = null) => {
    const { currentOrgChart, currentPermission } = get();
    if (!currentOrgChart || !canModifyOrgChartContent(currentPermission, currentOrgChart)) return;

    const target = currentOrgChart.nodes.find((n) => n.id === nodeId);
    if (!target) return;

    const seeded = seedCodeCounters(currentOrgChart.nodes, currentOrgChart.codeCounters);
    get().pushHistorySnapshot(mode === 'subtree' ? `Eliminar rama ${target.code}` : `Eliminar ${target.code}`);
    localEditEpoch++;

    let remaining: OrgChartNode[];
    if (mode === 'subtree') {
      const descendants = getDescendantIds(currentOrgChart.nodes, nodeId);
      descendants.add(nodeId);
      remaining = currentOrgChart.nodes.filter((n) => !descendants.has(n.id));
    } else {
      const safeTarget = reassignParentId && reassignParentId !== nodeId ? reassignParentId : null;
      remaining = currentOrgChart.nodes
        .filter((n) => n.id !== nodeId)
        .map((n) => (n.parentId === nodeId ? { ...n, parentId: safeTarget } : n));
    }

    const laidOut = layoutOrgChartNodes(remaining, currentOrgChart.layoutDirection);
    const nextChart: OrgChartFile = {
      ...currentOrgChart,
      codeCounters: seeded,
      nodes: laidOut
    };

    lastBurstKey = '';
    set((s) => ({
      currentOrgChart: nextChart,
      nodesCacheByChartId: { ...s.nodesCacheByChartId, [nextChart.id]: nextChart.nodes },
      // Nunca seleccionar automáticamente otro nodo ni la raíz después de eliminar (PST-134)
      selectedNodeId: null,
      pendingDeleteNodeId: null,
      hasUnsavedChanges: true
    }));
    scheduleAutoSave(get().saveCurrentOrgChart);
  },

  applyAutoLayout: (direction?: OrgChartLayoutDirection) => {
    const { currentOrgChart, currentPermission } = get();
    if (!currentOrgChart) return;
    const canModify = canModifyOrgChartContent(currentPermission, currentOrgChart);
    const prevDir = currentOrgChart.layoutDirection;
    const nextDir = direction || prevDir;
    const isDirectionSwitch = Boolean(direction && direction !== prevDir);

    if (canModify) {
      get().pushHistorySnapshot(direction ? `Cambiar orientación a ${nextDir}` : 'Auto-ordenar organigrama');
    }

    // Preservar posiciones manuales actuales antes de cambiar de orientación
    const savedMap: NonNullable<OrgChartFile['positionsByDirection']> = {
      ...(currentOrgChart.positionsByDirection || {}),
      [prevDir]: positionsMapFromNodes(currentOrgChart.nodes)
    };

    const deterministic = layoutOrgChartNodes(currentOrgChart.nodes, nextDir);
    const storedForNext = savedMap[nextDir];
    const nextNodes =
      isDirectionSwitch && storedForNext
        ? deterministic.map((n) => ({
          ...n,
          position: storedForNext[n.id] ? { ...storedForNext[n.id] } : n.position
        }))
        : deterministic;

    savedMap[nextDir] = positionsMapFromNodes(nextNodes);

    const nextChart: OrgChartFile = {
      ...currentOrgChart,
      layoutDirection: nextDir,
      positionsByDirection: savedMap,
      nodes: nextNodes
    };
    lastBurstKey = '';
    if (canModify) {
      localEditEpoch++;
      set((s) => ({
        currentOrgChart: nextChart,
        nodesCacheByChartId: { ...s.nodesCacheByChartId, [nextChart.id]: nextChart.nodes },
        fitViewNonce: s.fitViewNonce + 1,
        hasUnsavedChanges: true
      }));
      scheduleAutoSave(get().saveCurrentOrgChart);
    } else {
      set((s) => ({ currentOrgChart: nextChart, fitViewNonce: s.fitViewNonce + 1 }));
    }
  }
}));
