import { create } from 'zustand';
import { AppThemeId, ThemeColors, PRESET_THEMES, applyThemeToDocument } from '../types/theme';
import { useExportIsDark } from '../components/export/ExportRenderContext';
import { getLayoutMode } from '../hooks/useBreakpoint';
import { SheetSnap } from '../utils/bottomSheetSnap';
import { readPanelPreferences, writePanelPreferences } from '../utils/panelPreferences';

export type ActiveView = 'DASHBOARD' | 'CANVAS' | 'FLOWCHART' | 'SIPOC' | 'RACI' | 'REPORT' | 'ORG_DASHBOARD' | 'ORG_EDITOR';
export type ThemeMode = 'dark' | 'light';
export type RightPanelTab = 'PROPERTIES' | 'NAVIGATOR';
export type AuditFocusField = 'title' | 'roleName' | 'itSystem' | 'slaDuration' | 'riskMitigation' | 'conditionText';

interface UiStoreState {
  activeView: ActiveView;
  theme: ThemeMode;
  currentThemeId: AppThemeId;
  baseThemeId: AppThemeId; // Temática base activa sobre la cual se aplican personalizaciones
  customThemeColors: ThemeColors;
  isPropertiesPanelOpen: boolean;
  isPaletteCollapsed: boolean;
  preferencesUserId: string | null;
  activeRightTab: RightPanelTab;
  pendingFocusField: AuditFocusField | null;
  canReturnToQualityAudit: boolean;
  /** Altura de la hoja inferior de Propiedades/Navegador en móvil (PST-118). */
  rightSheetSnap: SheetSnap;
  /** Paleta de modelado abierta como hoja (móvil) o panel superpuesto (tablet) (PST-118). */
  isPaletteDrawerOpen: boolean;
  /** Minimapa visible por debajo de escritorio (en escritorio siempre se muestra) (PST-120). */
  isMinimapVisible: boolean;
  /** Modo "Conectar" táctil: tocar origen → tocar destino (PST-120). */
  isConnectMode: boolean;
  connectSourceId: string | null;
  activeSubProcessNodeId: string | null;
  activeNotification: {
    message: string;
    type: 'success' | 'info' | 'error' | 'warning';
    action?: { label: string; onClick: () => void };
    secondaryAction?: { label: string; onClick: () => void };
  } | null;
  isNewProjectModalOpen: boolean;
  isEditProjectModalOpen: boolean;
  isThemeModalOpen: boolean;
  isQualityAuditModalOpen: boolean;
  isExportCenterModalOpen: boolean;
  isSimulationModalOpen: boolean;
  isVersionDiffModalOpen: boolean;
  isPresentationModalOpen: boolean;
  isManageLanesModalOpen: boolean;
  isDocumentationModalOpen: boolean;
  isMasterCatalogsModalOpen: boolean;
  isTextToDiagramModalOpen: boolean;
  isTemplatesModalOpen: boolean;
  isCommandPaletteOpen: boolean;
  isTutorialModalOpen: boolean;
  isInteractiveTourActive: boolean;
  isAutoLayoutPromptOpen: boolean;

  setActiveView: (view: ActiveView) => void;
  setTheme: (theme: ThemeMode) => void;
  setAppTheme: (themeId: AppThemeId) => void;
  updateCustomTheme: (updates: Partial<ThemeColors>) => void;
  setCanvasBgColor: (color: string) => void;
  setNewProjectModalOpen: (open: boolean) => void;
  setEditProjectModalOpen: (open: boolean) => void;
  setThemeModalOpen: (open: boolean) => void;
  setQualityAuditModalOpen: (open: boolean) => void;
  setExportCenterModalOpen: (open: boolean) => void;
  setSimulationModalOpen: (open: boolean) => void;
  setVersionDiffModalOpen: (open: boolean) => void;
  setPresentationModalOpen: (open: boolean) => void;
  setManageLanesModalOpen: (open: boolean) => void;
  setDocumentationModalOpen: (open: boolean) => void;
  setMasterCatalogsModalOpen: (open: boolean) => void;
  setTextToDiagramModalOpen: (open: boolean) => void;
  setTemplatesModalOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setTutorialModalOpen: (open: boolean) => void;
  setInteractiveTourActive: (active: boolean) => void;
  setAutoLayoutPromptOpen: (open: boolean) => void;
  toggleTheme: () => void;
  togglePropertiesPanel: () => void;
  setPropertiesPanelOpen: (open: boolean, options?: { persist?: boolean }) => void;
  setPaletteCollapsed: (collapsed: boolean, options?: { persist?: boolean }) => void;
  applyUserPanelPreferences: (userId?: string | null) => void;
  setActiveRightTab: (tab: RightPanelTab) => void;
  setRightSheetSnap: (snap: SheetSnap) => void;
  setPaletteDrawerOpen: (open: boolean) => void;
  /** Al seleccionar un nodo o conector: pestaña Propiedades, panel abierto y hoja al 40 %. */
  openPropertiesForSelection: (options?: { focusField?: AuditFocusField; returnToQualityAudit?: boolean }) => void;
  clearPendingFocusField: () => void;
  setCanReturnToQualityAudit: (value: boolean) => void;
  setMinimapVisible: (visible: boolean) => void;
  setConnectMode: (active: boolean) => void;
  setConnectSource: (nodeId: string | null) => void;
  openSubProcessDetail: (nodeId: string) => void;
  closeSubProcessDetail: () => void;
  showNotification: (
    message: string,
    type?: 'success' | 'info' | 'error' | 'warning',
    action?: { label: string; onClick: () => void },
    secondaryAction?: { label: string; onClick: () => void }
  ) => void;
  clearNotification: () => void;
}

const getInitialBaseThemeId = (): AppThemeId => {
  const savedBase = localStorage.getItem('procesos_base_theme_id') as AppThemeId;
  if (savedBase && PRESET_THEMES[savedBase] && savedBase !== 'custom') {
    return savedBase;
  }
  return 'antigravity-dark';
};

const getInitialThemeId = (): AppThemeId => {
  const savedId = localStorage.getItem('procesos_theme_id') as AppThemeId;
  if (savedId && PRESET_THEMES[savedId]) {
    return savedId;
  }
  return 'antigravity-dark';
};

const getInitialCustomTheme = (baseId: AppThemeId): ThemeColors => {
  const saved = localStorage.getItem('procesos_custom_theme');
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      // fallback
    }
  }
  const basePreset = PRESET_THEMES[baseId] || PRESET_THEMES['antigravity-dark'];
  return { ...basePreset.colors };
};

const initStore = () => {
  const baseId = getInitialBaseThemeId();
  const themeId = getInitialThemeId();
  const customColors = getInitialCustomTheme(baseId);
  const colors = themeId === 'custom' ? customColors : (PRESET_THEMES[themeId]?.colors || customColors);
  applyThemeToDocument(colors);
  return {
    baseId,
    themeId,
    customColors,
    themeMode: colors.isDark ? ('dark' as ThemeMode) : ('light' as ThemeMode)
  };
};

const initialData = initStore();

export const useUiStore = create<UiStoreState>((set, get) => ({
  activeView: 'DASHBOARD',
  theme: initialData.themeMode,
  currentThemeId: initialData.themeId,
  baseThemeId: initialData.baseId,
  customThemeColors: initialData.customColors,
  // Panel derecho cerrado por defecto al abrir proyectos; recuerda la preferencia del usuario (PST-207 · 1.3).
  isPropertiesPanelOpen: false,
  isPaletteCollapsed: false,
  preferencesUserId: null,
  activeRightTab: 'PROPERTIES',
  pendingFocusField: null,
  canReturnToQualityAudit: false,
  rightSheetSnap: 'peek',
  isPaletteDrawerOpen: false,
  isMinimapVisible: false,
  isConnectMode: false,
  connectSourceId: null,
  activeSubProcessNodeId: null,
  activeNotification: null,
  isNewProjectModalOpen: false,
  isEditProjectModalOpen: false,
  isThemeModalOpen: false,
  isQualityAuditModalOpen: false,
  isExportCenterModalOpen: false,
  isSimulationModalOpen: false,
  isVersionDiffModalOpen: false,
  isPresentationModalOpen: false,
  isManageLanesModalOpen: false,
  isDocumentationModalOpen: false,
  isMasterCatalogsModalOpen: false,
  isTextToDiagramModalOpen: false,
  isTemplatesModalOpen: false,
  isCommandPaletteOpen: false,
  isTutorialModalOpen: false,
  isInteractiveTourActive: false,
  isAutoLayoutPromptOpen: false,

  setActiveView: (view) => set({ activeView: view }),

  setTheme: (theme) => {
    const targetThemeId = theme === 'dark' ? 'antigravity-dark' : 'antigravity-light';
    get().setAppTheme(targetThemeId);
  },

  setAppTheme: (themeId) => {
    localStorage.setItem('procesos_theme_id', themeId);
    
    if (themeId !== 'custom') {
      const presetColors = PRESET_THEMES[themeId].colors;
      localStorage.setItem('procesos_base_theme_id', themeId);
      localStorage.setItem('procesos_custom_theme', JSON.stringify(presetColors));
      applyThemeToDocument(presetColors);
      set({
        baseThemeId: themeId,
        currentThemeId: themeId,
        customThemeColors: { ...presetColors },
        theme: presetColors.isDark ? 'dark' : 'light'
      });
    } else {
      const currentCustom = get().customThemeColors;
      applyThemeToDocument(currentCustom);
      set({
        currentThemeId: 'custom',
        theme: currentCustom.isDark ? 'dark' : 'light'
      });
    }
  },

  updateCustomTheme: (updates) => {
    const baseId = get().baseThemeId;
    const baseColors = PRESET_THEMES[baseId]?.colors || get().customThemeColors;
    
    const nextCustom: ThemeColors = {
      ...baseColors,
      ...get().customThemeColors,
      ...updates
    };

    localStorage.setItem('procesos_custom_theme', JSON.stringify(nextCustom));
    localStorage.setItem('procesos_theme_id', 'custom');
    applyThemeToDocument(nextCustom);
    
    set({
      currentThemeId: 'custom',
      customThemeColors: nextCustom,
      theme: nextCustom.isDark ? 'dark' : 'light'
    });
  },

  setCanvasBgColor: (color) => {
    get().updateCustomTheme({ canvasBg: color });
  },

  setNewProjectModalOpen: (open) => set({ isNewProjectModalOpen: open }),
  setEditProjectModalOpen: (open) => set({ isEditProjectModalOpen: open }),
  setThemeModalOpen: (open) => set({ isThemeModalOpen: open }),
  setQualityAuditModalOpen: (open) => set({ isQualityAuditModalOpen: open }),
  setExportCenterModalOpen: (open) => set({ isExportCenterModalOpen: open }),
  setSimulationModalOpen: (open) => set({ isSimulationModalOpen: open }),
  setVersionDiffModalOpen: (open) => set({ isVersionDiffModalOpen: open }),
  setPresentationModalOpen: (open) => set({ isPresentationModalOpen: open }),
  setManageLanesModalOpen: (open) => set({ isManageLanesModalOpen: open }),
  setDocumentationModalOpen: (open) => set({ isDocumentationModalOpen: open }),
  setMasterCatalogsModalOpen: (open) => set({ isMasterCatalogsModalOpen: open }),
  setTextToDiagramModalOpen: (open) => set({ isTextToDiagramModalOpen: open }),
  setTemplatesModalOpen: (open) => set({ isTemplatesModalOpen: open }),
  setCommandPaletteOpen: (open) => set({ isCommandPaletteOpen: open }),
  setTutorialModalOpen: (open) => set({ isTutorialModalOpen: open }),
  setInteractiveTourActive: (active) => set({ isInteractiveTourActive: active }),
  setAutoLayoutPromptOpen: (open) => set({ isAutoLayoutPromptOpen: open }),

  toggleTheme: () => {
    const isCurrentlyDark = get().theme === 'dark';
    const nextId = isCurrentlyDark ? 'antigravity-light' : 'antigravity-dark';
    get().setAppTheme(nextId);
  },

  // Por debajo de escritorio nunca hay dos paneles a la vez: abrir uno cierra la paleta (PST-118).
  togglePropertiesPanel: () =>
    set((state) => {
      const open = !state.isPropertiesPanelOpen;
      if (getLayoutMode() === 'desktop') {
        writePanelPreferences(state.preferencesUserId, { rightPanelOpen: open });
      }
      return open && getLayoutMode() !== 'desktop'
        ? { isPropertiesPanelOpen: true, isPaletteDrawerOpen: false }
        : { isPropertiesPanelOpen: open };
    }),
  setPropertiesPanelOpen: (open, options) => {
    const { preferencesUserId } = get();
    if (options?.persist && getLayoutMode() === 'desktop') {
      writePanelPreferences(preferencesUserId, { rightPanelOpen: open });
    }
    set(
      open && getLayoutMode() !== 'desktop'
        ? { isPropertiesPanelOpen: true, isPaletteDrawerOpen: false }
        : { isPropertiesPanelOpen: open }
    );
  },
  setPaletteCollapsed: (collapsed, options) => {
    const { preferencesUserId } = get();
    if (options?.persist !== false && getLayoutMode() === 'desktop') {
      writePanelPreferences(preferencesUserId, { paletteCollapsed: collapsed });
    }
    set({ isPaletteCollapsed: collapsed });
  },
  applyUserPanelPreferences: (userId) => {
    const effectiveUserId = userId ?? get().preferencesUserId ?? null;
    const prefs = readPanelPreferences(effectiveUserId);
    const isDesktop = getLayoutMode() === 'desktop';
    set({
      preferencesUserId: effectiveUserId,
      isPropertiesPanelOpen: isDesktop ? (prefs.rightPanelOpen ?? false) : false,
      isPaletteCollapsed: isDesktop ? (prefs.paletteCollapsed ?? false) : false
    });
  },
  setActiveRightTab: (tab) =>
    set((state) => {
      if (getLayoutMode() === 'desktop') {
        writePanelPreferences(state.preferencesUserId, { rightPanelOpen: true });
      }
      return getLayoutMode() !== 'desktop'
        ? { activeRightTab: tab, isPropertiesPanelOpen: true, isPaletteDrawerOpen: false }
        : { activeRightTab: tab, isPropertiesPanelOpen: true };
    }),
  setRightSheetSnap: (snap) => set({ rightSheetSnap: snap }),
  setPaletteDrawerOpen: (open) =>
    set(
      open && getLayoutMode() !== 'desktop'
        ? { isPaletteDrawerOpen: true, isPropertiesPanelOpen: false }
        : { isPaletteDrawerOpen: open }
    ),
  openPropertiesForSelection: (options) =>
    set((state) => ({
      activeRightTab: 'PROPERTIES',
      isPropertiesPanelOpen: true,
      ...(getLayoutMode() !== 'desktop'
        ? { isPaletteDrawerOpen: false, rightSheetSnap: 'peek' as const }
        : {}),
      pendingFocusField: options?.focusField ?? state.pendingFocusField,
      canReturnToQualityAudit:
        options?.returnToQualityAudit !== undefined
          ? options.returnToQualityAudit
          : state.canReturnToQualityAudit
    })),
  clearPendingFocusField: () => set({ pendingFocusField: null }),
  setCanReturnToQualityAudit: (value) => set({ canReturnToQualityAudit: value }),
  setMinimapVisible: (visible) => set({ isMinimapVisible: visible }),
  setConnectMode: (active) => set({ isConnectMode: active, connectSourceId: null }),
  setConnectSource: (nodeId) => set({ connectSourceId: nodeId }),
  openSubProcessDetail: (nodeId) => set({ activeSubProcessNodeId: nodeId }),
  closeSubProcessDetail: () => set({ activeSubProcessNodeId: null }),
  showNotification: (message, type = 'success', action, secondaryAction) => {
    set({ activeNotification: { message, type, action, secondaryAction } });
    setTimeout(() => {
      set({ activeNotification: null });
    }, 5500);
  },
  clearNotification: () => set({ activeNotification: null })
}));

/**
 * Selector optimizado para determinar si el tema activo en la UI es oscuro
 */
export const useIsDarkTheme = (): boolean => {
  const storeIsDark = useUiStore((s) =>
    s.currentThemeId === 'custom'
      ? s.customThemeColors.isDark
      : (PRESET_THEMES[s.currentThemeId]?.colors.isDark ?? s.theme === 'dark')
  );
  const exportIsDark = useExportIsDark();
  return exportIsDark !== undefined ? exportIsDark : storeIsDark;
};
