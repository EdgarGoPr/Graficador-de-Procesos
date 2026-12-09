import { create } from 'zustand';
import { OrgChartService } from '../services/orgChartService';
import {
  layoutOrgChartNodes,
  nextOrgUnitCode,
  wouldCreateCycle
} from '../services/orgChartLayout';
import { apiErrorMessage } from '../services/apiClient';
import { useUiStore } from './useUiStore';
import type {
  OrgChartFile,
  OrgChartLayoutDirection,
  OrgChartLinkedProjectRef,
  OrgChartNode,
  OrgChartPermission,
  OrgChartSummary,
  OrgUnitKind
} from '../types/orgChart';

let orgAutoSaveTimer: ReturnType<typeof setTimeout> | null = null;

interface OrgChartStoreState {
  orgChartList: OrgChartSummary[];
  currentOrgChart: OrgChartFile | null;
  currentPermission: OrgChartPermission;
  isOwner: boolean;
  selectedNodeId: string | null;
  linkedProjects: OrgChartLinkedProjectRef[];
  isLoading: boolean;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  lastSavedAt: string | null;

  loadOrgChartList: () => Promise<void>;
  openOrgChart: (id: string) => Promise<boolean>;
  createOrgChart: (payload: Partial<OrgChartFile>) => Promise<OrgChartFile | null>;
  saveCurrentOrgChart: () => Promise<boolean>;
  duplicateOrgChart: (id: string, title?: string) => Promise<string | null>;
  deleteOrgChart: (id: string) => Promise<boolean>;
  refreshLinkedProjects: (id?: string) => Promise<void>;
  setCurrentOrgChart: (chart: OrgChartFile, skipSave?: boolean) => void;
  clearCurrentOrgChart: () => void;
  selectNode: (nodeId: string | null) => void;

  // Edición de unidades del árbol
  addUnitNode: (parentId: string | null, unitKind?: OrgUnitKind, isStaff?: boolean) => string | null;
  updateUnitNode: (nodeId: string, updates: Partial<OrgChartNode>) => void;
  reparentUnitNode: (nodeId: string, newParentId: string | null) => boolean;
  deleteUnitSubtree: (nodeId: string) => void;
  applyAutoLayout: (direction?: OrgChartLayoutDirection) => void;
}

function notifyErr(err: unknown, fallback: string) {
  useUiStore.getState().showNotification(apiErrorMessage(err, fallback), 'error');
}

export const useOrgChartStore = create<OrgChartStoreState>((set, get) => ({
  orgChartList: [],
  currentOrgChart: null,
  currentPermission: 'READ_ONLY',
  isOwner: false,
  selectedNodeId: null,
  linkedProjects: [],
  isLoading: false,
  isSaving: false,
  hasUnsavedChanges: false,
  lastSavedAt: null,

  loadOrgChartList: async () => {
    try {
      const orgCharts = await OrgChartService.list();
      set({ orgChartList: orgCharts });
    } catch {
      set({ orgChartList: [] });
    }
  },

  openOrgChart: async (id: string) => {
    set({ isLoading: true });
    try {
      const res = await OrgChartService.get(id);
      const chart = res.orgChart;
      set({
        currentOrgChart: chart,
        currentPermission: res.access.permission,
        isOwner: res.access.isOwner,
        selectedNodeId: chart.nodes[0]?.id || null,
        hasUnsavedChanges: false,
        isLoading: false
      });
      get().refreshLinkedProjects(id);
      return true;
    } catch (err) {
      notifyErr(err, 'No se pudo abrir el organigrama.');
      set({ isLoading: false });
      return false;
    }
  },

  createOrgChart: async (payload: Partial<OrgChartFile>) => {
    set({ isSaving: true });
    try {
      const res = await OrgChartService.create(payload);
      await get().loadOrgChartList();
      set({
        currentOrgChart: res.orgChart,
        currentPermission: 'EDITOR',
        isOwner: true,
        selectedNodeId: res.orgChart.nodes[0]?.id || null,
        linkedProjects: [],
        hasUnsavedChanges: false,
        lastSavedAt: new Date().toISOString(),
        isSaving: false
      });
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
    if (!currentOrgChart || currentPermission !== 'EDITOR') return false;
    set({ isSaving: true });
    try {
      const res = await OrgChartService.save(currentOrgChart.id, currentOrgChart);
      set({
        currentOrgChart: res.orgChart,
        hasUnsavedChanges: false,
        lastSavedAt: new Date().toISOString(),
        isSaving: false
      });
      await get().loadOrgChartList();
      return true;
    } catch (err) {
      notifyErr(err, 'No se pudo guardar el organigrama.');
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
        set({ currentOrgChart: null, selectedNodeId: null, linkedProjects: [] });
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

  setCurrentOrgChart: (chart: OrgChartFile, skipSave = false) => {
    const canEdit = get().currentPermission === 'EDITOR';
    set({ currentOrgChart: chart, hasUnsavedChanges: canEdit && !skipSave });
    if (skipSave || !canEdit) return;

    if (orgAutoSaveTimer) clearTimeout(orgAutoSaveTimer);
    orgAutoSaveTimer = setTimeout(() => {
      get().saveCurrentOrgChart();
    }, 900);
  },

  clearCurrentOrgChart: () => {
    if (orgAutoSaveTimer) clearTimeout(orgAutoSaveTimer);
    set({
      orgChartList: [],
      currentOrgChart: null,
      currentPermission: 'READ_ONLY',
      isOwner: false,
      selectedNodeId: null,
      linkedProjects: [],
      hasUnsavedChanges: false
    });
  },

  selectNode: (nodeId: string | null) => set({ selectedNodeId: nodeId }),

  addUnitNode: (parentId: string | null, unitKind: OrgUnitKind = 'DEPARTMENT', isStaff = false) => {
    const { currentOrgChart, currentPermission, setCurrentOrgChart } = get();
    if (!currentOrgChart || currentPermission !== 'EDITOR') return null;

    const effectiveKind: OrgUnitKind = isStaff ? 'STAFF' : unitKind;
    const id = `org_unit_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const code = nextOrgUnitCode(currentOrgChart.nodes, effectiveKind, isStaff);
    const defaultName = isStaff
      ? 'Nueva Asesoría / Staff'
      : effectiveKind === 'POSITION'
      ? 'Nuevo Puesto / Cargo'
      : effectiveKind === 'OFFICE'
      ? 'Nueva Oficina'
      : effectiveKind === 'EXECUTIVE'
      ? 'Nueva Dirección'
      : 'Nueva Área / Departamento';

    const newNode: OrgChartNode = {
      id,
      code,
      name: defaultName,
      roleTitle: effectiveKind === 'POSITION' ? defaultName : 'Responsable de Unidad',
      unitKind: effectiveKind,
      isStaff,
      parentId,
      colorHex: isStaff ? '#8B5CF6' : effectiveKind === 'OFFICE' ? '#10B981' : '#0284C7',
      description: '',
      position: { x: 0, y: 0 }
    };

    const laidOut = layoutOrgChartNodes([...currentOrgChart.nodes, newNode], currentOrgChart.layoutDirection);
    setCurrentOrgChart({ ...currentOrgChart, nodes: laidOut });
    set({ selectedNodeId: id });
    return id;
  },

  updateUnitNode: (nodeId: string, updates: Partial<OrgChartNode>) => {
    const { currentOrgChart, currentPermission, setCurrentOrgChart } = get();
    if (!currentOrgChart || currentPermission !== 'EDITOR') return;

    const updatedNodes = currentOrgChart.nodes.map((n) => (n.id === nodeId ? { ...n, ...updates } : n));
    const needsRelayout = updates.isStaff !== undefined || updates.unitKind !== undefined || updates.parentId !== undefined;
    const finalNodes = needsRelayout
      ? layoutOrgChartNodes(updatedNodes, currentOrgChart.layoutDirection)
      : updatedNodes;

    setCurrentOrgChart({ ...currentOrgChart, nodes: finalNodes });
  },

  reparentUnitNode: (nodeId: string, newParentId: string | null) => {
    const { currentOrgChart, currentPermission, setCurrentOrgChart } = get();
    if (!currentOrgChart || currentPermission !== 'EDITOR') return false;
    if (wouldCreateCycle(currentOrgChart.nodes, nodeId, newParentId)) {
      useUiStore
        .getState()
        .showNotification('No podés mover una unidad debajo de sí misma ni de sus subordinadas.', 'warning');
      return false;
    }

    const updated = currentOrgChart.nodes.map((n) => (n.id === nodeId ? { ...n, parentId: newParentId } : n));
    const laidOut = layoutOrgChartNodes(updated, currentOrgChart.layoutDirection);
    setCurrentOrgChart({ ...currentOrgChart, nodes: laidOut });
    return true;
  },

  deleteUnitSubtree: (nodeId: string) => {
    const { currentOrgChart, currentPermission, selectedNodeId, setCurrentOrgChart } = get();
    if (!currentOrgChart || currentPermission !== 'EDITOR') return;

    const toDelete = new Set<string>([nodeId]);
    let added = true;
    while (added) {
      added = false;
      for (const n of currentOrgChart.nodes) {
        if (n.parentId && toDelete.has(n.parentId) && !toDelete.has(n.id)) {
          toDelete.add(n.id);
          added = true;
        }
      }
    }

    const remaining = currentOrgChart.nodes.filter((n) => !toDelete.has(n.id));
    const laidOut = layoutOrgChartNodes(remaining, currentOrgChart.layoutDirection);
    setCurrentOrgChart({ ...currentOrgChart, nodes: laidOut });
    if (selectedNodeId && toDelete.has(selectedNodeId)) {
      set({ selectedNodeId: laidOut[0]?.id || null });
    }
  },

  applyAutoLayout: (direction?: OrgChartLayoutDirection) => {
    const { currentOrgChart, currentPermission, setCurrentOrgChart } = get();
    if (!currentOrgChart) return;
    const nextDir = direction || currentOrgChart.layoutDirection;
    const laidOut = layoutOrgChartNodes(currentOrgChart.nodes, nextDir);
    if (currentPermission === 'EDITOR') {
      setCurrentOrgChart({ ...currentOrgChart, layoutDirection: nextDir, nodes: laidOut });
    } else {
      set({ currentOrgChart: { ...currentOrgChart, layoutDirection: nextDir, nodes: laidOut } });
    }
  }
}));
