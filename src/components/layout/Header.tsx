import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useProjectStore } from '../../store/useProjectStore';
import { useCanvasStore } from '../../store/useCanvasStore';
import { useOrgChartStore } from '../../store/useOrgChartStore';
import { useUiStore } from '../../store/useUiStore';
import { useAuthStore } from '../../store/useAuthStore';
import { hasUserModuleAccess } from '../../types/auth';
import { PermissionService } from '../../services/permissionService';
import { isProcessReadOnly, PROCESS_STATUS_LABELS } from '../../services/processVersionManager';
import {
  autoLayoutProcessCanvas,
  calculateProcessReadinessScore
} from '../../services/autoLayoutAndGeneratorService';
import { LogoPS } from '../common/LogoPS';
import { NewRevisionModal } from '../modals/NewRevisionModal';
import { ProjectParticipantsModal } from '../modals/ProjectParticipantsModal';
import { EditProjectModal } from '../modals/EditProjectModal';
import { ShareProjectModal } from '../modals/ShareProjectModal';
import { AutoLayoutPromptModal } from '../modals/AutoLayoutPromptModal';
import { clearProjectCustomEdgeTrajectories, hasCustomEdgeTrajectory } from '../../utils/edgeControlPoints';
import { UserProfileMenu } from './UserProfileMenu';
import {
  LayoutDashboard,
  GitGraph,
  Workflow,
  Table,
  FileCheck,
  Save,
  Plus,
  Shield,
  Compass,
  Undo2,
  Redo2,
  Flame,
  GitCompare,
  ArrowDownToLine,
  ChevronDown,
  Sparkles,
  Check,
  GitCommit,
  Users,
  Pencil,
  Wand2,
  Search,
  Menu,
  Network,
  Link2,
  FolderGit2
} from 'lucide-react';
import { MobileNavDrawer, NavSection } from './MobileNavDrawer';
import { useLayoutMode } from '../../hooks/useBreakpoint';
import {
  canModifyOrgChartContent,
  formatOrgVersion,
  hasOrgApproveAccess,
  isOrgChartLocked
} from '../../types/orgChart';

interface HeaderProps {
  onOpenNewProjectModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenNewProjectModal }) => {
  const {
    currentProject,
    saveCurrentProject,
    isSaving,
    hasUnsavedChanges,
    undo,
    redo,
    canUndo,
    canRedo,
    setProjectData,
    pushSnapshot
  } = useProjectStore();

  const {
    activeView,
    setActiveView,
    setQualityAuditModalOpen,
    setExportCenterModalOpen,
    setSimulationModalOpen,
    setVersionDiffModalOpen,
    setDocumentationModalOpen,
    setTextToDiagramModalOpen,
    setCommandPaletteOpen,
    showNotification,
    isPropertiesPanelOpen,
    setPropertiesPanelOpen,
    setActiveRightTab,
    isAutoLayoutPromptOpen,
    setAutoLayoutPromptOpen,
    isEditProjectModalOpen: isEditModalOpen,
    setEditProjectModalOpen: setIsEditModalOpen
  } = useUiStore();

  const {
    currentUser,
    currentCanvasPermission,
    releaseCanvasLock
  } = useAuthStore();

  const {
    currentOrgChart,
    currentPermission: orgPermission,
    isSaving: isOrgSaving,
    hasUnsavedChanges: hasOrgUnsavedChanges,
    saveCurrentOrgChart
  } = useOrgChartStore();

  const [isViewsMenuOpen, setIsViewsMenuOpen] = useState(false);
  const [isToolsMenuOpen, setIsToolsMenuOpen] = useState(false);
  const [isProjectMenuOpen, setIsProjectMenuOpen] = useState(false);
  const [isRevisionModalOpen, setIsRevisionModalOpen] = useState(false);
  const [isParticipantsModalOpen, setIsParticipantsModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  const canManageParticipants = currentProject
    ? PermissionService.canUserManageProjectParticipants(currentUser, currentProject.documentControl)
    : false;
  const projectIsReadOnly = Boolean(currentProject && isProcessReadOnly(currentProject));

  // Permisos de módulos por usuario (PST-090)
  const canAccessDashboard = hasUserModuleAccess(currentUser, 'DASHBOARD');
  const canAccessCanvas = hasUserModuleAccess(currentUser, 'CANVAS');
  const canAccessOrgCharts = hasUserModuleAccess(currentUser, 'ORG_CHARTS');
  const canAccessReport = hasUserModuleAccess(currentUser, 'VIEW_REPORT');
  const canAccessSipoc = hasUserModuleAccess(currentUser, 'VIEW_SIPOC');
  const canAccessRaci = hasUserModuleAccess(currentUser, 'VIEW_RACI');
  const canAccessFlowchart = hasUserModuleAccess(currentUser, 'VIEW_FLOWCHART');
  const canAccessAnyAnalyticalView =
    canAccessReport || canAccessSipoc || canAccessRaci || canAccessFlowchart;
  const canAccessToolsMenu = hasUserModuleAccess(currentUser, 'TOOLS_MENU');
  const canAccessExportCenter = hasUserModuleAccess(currentUser, 'EXPORT_CENTER');
  const canCreateProjects = hasUserModuleAccess(currentUser, 'CREATE_PROJECTS');

  const readiness = useMemo(
    () => calculateProcessReadinessScore(currentProject),
    [currentProject]
  );

  const viewsMenuRef = useRef<HTMLDivElement>(null);
  const toolsMenuRef = useRef<HTMLDivElement>(null);
  const projectMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (viewsMenuRef.current && !viewsMenuRef.current.contains(event.target as Node)) {
        setIsViewsMenuOpen(false);
      }
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(event.target as Node)) {
        setIsToolsMenuOpen(false);
      }
      if (projectMenuRef.current && !projectMenuRef.current.contains(event.target as Node)) {
        setIsProjectMenuOpen(false);
      }
    };
    const handleEscapeMenus = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsViewsMenuOpen(false);
        setIsToolsMenuOpen(false);
        setIsProjectMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscapeMenus);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscapeMenus);
    };
  }, []);

  const handleUndo = () => {
    if (canUndo) {
      const ok = undo();
      if (ok) {
        showNotification('↩️ Acción deshecha (Ctrl+Z)', 'info');
      }
    }
  };

  const handleRedo = () => {
    if (canRedo) {
      const ok = redo();
      if (ok) {
        showNotification('↪️ Acción rehecha (Ctrl+Y)', 'info');
      }
    }
  };

  const executeAutoLayout = (mode: 'preserve' | 'reset') => {
    if (!currentProject) return;
    pushSnapshot(
      mode === 'reset'
        ? 'Antes de Auto-Ordenar Lienzo (Restablecer conectores)'
        : 'Antes de Auto-Ordenar Lienzo'
    );
    const sourceProj =
      mode === 'reset' ? clearProjectCustomEdgeTrajectories(currentProject) : currentProject;
    const aligned = autoLayoutProcessCanvas(sourceProj, useCanvasStore.getState().measuredNodeSizes);
    setProjectData(aligned);
    if (canAccessCanvas) {
      setActiveView('CANVAS');
    }
    showNotification(
      mode === 'reset'
        ? '✨ ¡Lienzo auto-ordenado y conectores restablecidos!'
        : '✨ ¡Lienzo auto-ordenado y alineado por carril!',
      'success'
    );
  };

  const customTrajectoryCount = useMemo(() => {
    if (!currentProject) return 0;
    return (currentProject.edges || []).filter((e) => hasCustomEdgeTrajectory(e.data)).length;
  }, [currentProject]);

  const handleAutoLayout = () => {
    if (!currentProject) return;
    if (currentCanvasPermission === 'READ_ONLY' || currentCanvasPermission === 'COMMENTS') {
      showNotification('Se requiere permiso de Editor para auto-ordenar el lienzo.', 'warning');
      return;
    }
    if (customTrajectoryCount > 0) {
      setAutoLayoutPromptOpen(true);
      return;
    }
    executeAutoLayout('preserve');
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        if (
          (e.ctrlKey || e.metaKey) &&
          (e.key === 'z' || e.key === 'Z') &&
          !e.shiftKey &&
          target instanceof HTMLInputElement &&
          target.dataset.nodeTitleInput === 'true' &&
          target.dataset.pristineEmpty === 'true' &&
          target.value === ''
        ) {
          e.preventDefault();
          handleUndo();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z') && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y')) ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'z' || e.key === 'Z'))
      ) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentProject, hasUnsavedChanges, canUndo, canRedo, undo, redo, canAccessToolsMenu]);

  const handleSave = async () => {
    if (activeView === 'ORG_EDITOR') {
      if (!currentOrgChart) return;
      if (!canModifyOrgChartContent(orgPermission, currentOrgChart)) {
        showNotification(
          isOrgChartLocked(currentOrgChart)
            ? 'Este organigrama está Aprobado/Vigente (solo lectura). Creá una nueva revisión para editarlo.'
            : 'Tenés acceso de solo lectura sobre este organigrama.',
          'warning'
        );
        return;
      }
      const ok = await saveCurrentOrgChart();
      if (ok) {
        showNotification(`Organigrama ${currentOrgChart.code} guardado.`, 'success');
      }
      return;
    }

    if (!currentProject) return;
    if (currentCanvasPermission === 'READ_ONLY') {
      showNotification('No puedes guardar cambios en modo Solo Lectura.', 'warning');
      return;
    }
    const ok = await saveCurrentProject();
    if (ok) {
      showNotification(`Proyecto guardado (${currentProject.fileName})`, 'success');
    }
  };

  const handleGoToDashboard = () => {
    if (!canAccessDashboard) return;
    if (currentProject?.fileName) {
      releaseCanvasLock(currentProject.fileName);
    }
    void useProjectStore.getState().flushPendingAutoSave();
    setActiveView('DASHBOARD');
  };

  const isAnalyticalViewActive = ['FLOWCHART', 'SIPOC', 'RACI', 'REPORT'].includes(activeView);

  // ── Menú ☰ de móvil (PST-119): mismas acciones y permisos que el header de escritorio ──
  const layoutMode = useLayoutMode();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const openNavigator = () => {
    setPropertiesPanelOpen(true);
    setActiveRightTab('NAVIGATOR');
  };

  const mobileSections: NavSection[] = [
    {
      title: 'Navegación',
      items: [
        ...(canAccessDashboard
          ? [{ key: 'dashboard', label: 'Proyectos', icon: LayoutDashboard, onClick: handleGoToDashboard, active: activeView === 'DASHBOARD' }]
          : []),
        ...(canAccessOrgCharts
          ? [{ key: 'orgcharts', label: 'Organigramas', icon: Network, onClick: () => setActiveView('ORG_DASHBOARD'), active: activeView === 'ORG_DASHBOARD' || activeView === 'ORG_EDITOR' }]
          : []),
        ...(canAccessCanvas && currentProject
          ? [{ key: 'canvas', label: 'Lienzo', icon: GitGraph, onClick: () => setActiveView('CANVAS'), active: activeView === 'CANVAS' }]
          : []),
        {
          key: 'search',
          label: 'Buscar',
          description: 'Buscador global y comandos',
          icon: Search,
          onClick: () => setCommandPaletteOpen(true)
        }
      ]
    },
    {
      title: 'Vistas',
      items: currentProject
        ? [
          ...(canAccessReport
            ? [{ key: 'report', label: 'Manual PDF', description: `Completitud documental: ${readiness.scorePercentage}%`, icon: FileCheck, iconClass: 'text-amber-400', onClick: () => setActiveView('REPORT'), active: activeView === 'REPORT' }]
            : []),
          ...(canAccessSipoc
            ? [{ key: 'sipoc', label: 'Matriz SIPOC', icon: Table, iconClass: 'text-emerald-400', onClick: () => setActiveView('SIPOC'), active: activeView === 'SIPOC' }]
            : []),
          ...(canAccessRaci
            ? [{ key: 'raci', label: 'Matriz RACI', icon: GitGraph, iconClass: 'text-purple-400', onClick: () => setActiveView('RACI'), active: activeView === 'RACI' }]
            : []),
          ...(canAccessFlowchart
            ? [{ key: 'flowchart', label: 'Flujograma Secuencial', icon: Workflow, iconClass: 'text-sky-400', onClick: () => setActiveView('FLOWCHART'), active: activeView === 'FLOWCHART' }]
            : [])
        ]
        : []
    },
    {
      title: 'Proyecto',
      items: [
        ...(currentProject && canAccessExportCenter
          ? [{ key: 'export', label: 'Exportar', description: 'PDF, PNG, SVG, BPMN XML y Word', icon: ArrowDownToLine, onClick: () => setExportCenterModalOpen(true) }]
          : []),
        ...(currentProject && canManageParticipants
          ? [
            { key: 'participants', label: 'Permisos y participantes', description: 'Accesos de usuarios y equipos', icon: Users, onClick: () => setIsParticipantsModalOpen(true) },
            { key: 'share', label: 'Compartir link', description: 'Enlace público de solo lectura', icon: Link2, iconClass: 'text-sky-400', onClick: () => setIsShareModalOpen(true) },
            ...(projectIsReadOnly
              ? []
              : [{ key: 'edit', label: 'Editar ficha', description: 'Título, código, autor y unidad', icon: Pencil, iconClass: 'text-amber-400', onClick: () => setIsEditModalOpen(true) }])
          ]
          : []),
        ...(currentProject && canAccessCanvas && !projectIsReadOnly
          ? [{ key: 'revision', label: 'Guardar nueva versión', description: 'Versión congelada e inmutable del proceso', icon: GitCommit, onClick: () => setIsRevisionModalOpen(true) }]
          : []),
        ...(canCreateProjects
          ? [{ key: 'new', label: 'Nuevo proyecto', icon: Plus, onClick: onOpenNewProjectModal }]
          : [])
      ]
    },
    {
      title: 'Herramientas',
      items:
        currentProject && canAccessToolsMenu
          ? [
            { key: 'text2bpmn', label: 'Texto a BPMN / Plantillas', icon: Wand2, iconClass: 'text-sky-400', onClick: () => setTextToDiagramModalOpen(true) },
            { key: 'autolayout', label: 'Auto-Ordenar Lienzo', icon: Sparkles, iconClass: 'text-emerald-400', onClick: handleAutoLayout },
            { key: 'vault', label: 'Bóveda Documental IA', icon: Sparkles, iconClass: 'text-violet-400', onClick: () => setDocumentationModalOpen(true) },
            { key: 'audit', label: 'Auditor de Calidad', icon: Shield, iconClass: 'text-emerald-400', onClick: () => setQualityAuditModalOpen(true) },
            { key: 'simulation', label: 'Simulador de Flujos', icon: Flame, iconClass: 'text-amber-400', onClick: () => setSimulationModalOpen(true) },
            { key: 'diff', label: 'Comparar Versiones', icon: GitCompare, iconClass: 'text-sky-400', onClick: () => setVersionDiffModalOpen(true) },
            ...(activeView === 'CANVAS'
              ? [{ key: 'navigator', label: 'Navegador de Jerarquías', icon: Compass, iconClass: 'text-purple-400', onClick: openNavigator }]
              : [])
          ]
          : []
    }
  ];

  const isMobile = layoutMode === 'mobile';
  const isDesktop = layoutMode === 'desktop';
  const hasOpenContext =
    (Boolean(currentProject) && activeView !== 'ORG_DASHBOARD' && activeView !== 'ORG_EDITOR') ||
    (activeView === 'ORG_EDITOR' && Boolean(currentOrgChart));

  return (
    <>
      <header
        style={{ backgroundColor: 'var(--theme-surface)' }}
        className="h-14 border-b border-theme-border bg-theme-surface px-2 md:px-3 lg:px-4 flex items-center justify-between gap-2 z-[45] shrink-0 select-none shadow-sm transition-colors max-w-full overflow-x-clip"
      >
        {/* Left: Logo & Project Details */}
        {/* El contenedor tiene overflow-hidden para que jamás invada el menú central; los textos del menú se compactan antes (PST-207 · 1.1) */}
        <div className="flex items-center space-x-2 lg:space-x-2.5 min-w-0 flex-1 overflow-hidden">
          <button
            type="button"
            onClick={handleGoToDashboard}
            className="cursor-pointer group hover:opacity-90 transition-opacity shrink-0 min-h-11 min-w-11 lg:min-w-0 lg:min-h-0 flex items-center justify-center"
            title="Ir al panel de proyectos"
            aria-label="Ir al panel de proyectos"
          >
            <LogoPS
              size="sm"
              showText={isDesktop}
              textClassName={hasOpenContext ? 'hidden min-[1600px]:flex' : undefined}
              subtitleClassName={hasOpenContext ? 'hidden min-[1760px]:block' : 'hidden xl:block'}
            />
          </button>

          {/* Móvil: título corto del proyecto o de la sección */}
          <div className="md:hidden min-w-0 flex-1">
            <div
              title={
                activeView === 'ORG_EDITOR' && currentOrgChart
                  ? currentOrgChart.title
                  : currentProject && activeView !== 'DASHBOARD' && activeView !== 'ORG_DASHBOARD'
                    ? currentProject.documentControl.documentTitle
                    : undefined
              }
              className="text-sm font-bold text-theme-text truncate leading-tight"
            >
              {activeView === 'ORG_EDITOR' && currentOrgChart
                ? currentOrgChart.title
                : activeView === 'ORG_DASHBOARD'
                  ? 'Organigramas'
                  : currentProject && activeView !== 'DASHBOARD'
                    ? currentProject.documentControl.documentTitle
                    : 'Proyectos'}
            </div>
            {activeView === 'ORG_EDITOR' && currentOrgChart ? (
              <div className="text-xs text-theme-text-muted font-mono truncate leading-tight">
                {currentOrgChart.code} · {formatOrgVersion(currentOrgChart.version)}
              </div>
            ) : currentProject && activeView !== 'DASHBOARD' && activeView !== 'ORG_DASHBOARD' ? (
              <div className="text-xs text-theme-text-muted font-mono truncate leading-tight">
                {currentProject.documentControl.documentCode} · v{currentProject.documentControl.version}
              </div>
            ) : null}
          </div>

          {activeView === 'ORG_EDITOR' && currentOrgChart ? (
            <div className="hidden lg:flex items-center space-x-2 pl-3 border-l border-theme-border min-w-0 flex-1 overflow-hidden">
              <div className="min-w-0 flex-1">
                <div className="flex items-center space-x-1.5 min-w-0">
                  <span
                    title={currentOrgChart.title}
                    className="text-xs font-bold text-theme-text truncate block min-w-0 flex-1"
                  >
                    {currentOrgChart.title}
                  </span>
                  <span
                    title={
                      isOrgChartLocked(currentOrgChart)
                        ? 'Solo lectura (documento Aprobado o Vigente)'
                        : hasOrgApproveAccess(orgPermission)
                          ? 'Rol Revisor / Aprobador'
                          : orgPermission === 'EDITOR'
                            ? 'Rol Editor'
                            : 'Rol Solo Lectura'
                    }
                    className={`text-[9px] font-mono font-bold px-1.5 py-0.2 rounded border shrink-0 max-w-[96px] truncate ${canModifyOrgChartContent(orgPermission, currentOrgChart)
                      ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30'
                      : 'text-sky-400 bg-sky-500/10 border-sky-500/30'
                      }`}
                  >
                    {isOrgChartLocked(currentOrgChart)
                      ? 'Solo Lectura'
                      : hasOrgApproveAccess(orgPermission)
                        ? 'Aprobador'
                        : orgPermission === 'EDITOR'
                          ? 'Editor'
                          : 'Solo Lectura'}
                  </span>
                </div>
                <div className="flex items-center space-x-2 text-[10px] text-theme-text-muted font-mono">
                  <span className="text-theme-accent font-semibold">{currentOrgChart.code}</span>
                  <span>&bull;</span>
                  <span className="text-[#F59E0B] font-semibold">{formatOrgVersion(currentOrgChart.version)}</span>
                  <span>&bull;</span>
                  <span>{currentOrgChart.nodes.length} unidades</span>
                </div>
              </div>
            </div>
          ) : currentProject && activeView !== 'ORG_DASHBOARD' ? (
            <div className="hidden lg:flex items-center pl-2.5 border-l border-theme-border min-w-0 flex-1 overflow-hidden">
              <div className="min-w-0 flex-1 overflow-hidden">
                <div className="flex items-center space-x-1.5 min-w-0">
                  <span
                    title={currentProject.documentControl.documentTitle}
                    className="text-xs font-bold text-theme-text truncate block min-w-[120px] flex-1"
                  >
                    {currentProject.documentControl.documentTitle}
                  </span>
                  {canManageParticipants && !projectIsReadOnly && (
                    <button
                      type="button"
                      onClick={() => setIsEditModalOpen(true)}
                      aria-label="Editar ficha del proceso"
                      title="Editar ficha y metadatos del proyecto"
                      className="p-1 rounded text-theme-text-muted hover:text-amber-400 hover:bg-theme-surface-subtle transition-colors shrink-0 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {currentCanvasPermission && (
                    <span
                      className={`hidden min-[1680px]:inline-flex text-[9px] font-mono font-bold px-1.5 py-0.2 rounded border shrink-0 ${currentCanvasPermission === 'READ_ONLY'
                        ? 'text-sky-400 bg-sky-500/10 border-sky-500/30'
                        : currentCanvasPermission === 'COMMENTS'
                          ? 'text-amber-400 bg-amber-500/10 border-amber-500/30'
                          : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30'
                        }`}
                    >
                      {currentCanvasPermission === 'READ_ONLY' && 'Solo Lectura'}
                      {currentCanvasPermission === 'COMMENTS' && 'Comentarios'}
                      {currentCanvasPermission === 'EDITOR' && 'Editor'}
                    </span>
                  )}
                </div>
                <div className="flex items-center space-x-1.5 text-[10px] text-theme-text-muted font-mono min-w-0 overflow-hidden">
                  <span
                    title={currentProject.documentControl.documentCode}
                    className="text-theme-accent font-semibold shrink-0 whitespace-nowrap"
                  >
                    {currentProject.documentControl.documentCode}
                  </span>
                  <span className="shrink-0">&bull;</span>
                  <span className="text-[#F59E0B] font-semibold shrink-0 whitespace-nowrap">
                    v{currentProject.documentControl.version}
                  </span>
                  {currentProject.documentControl.status && currentProject.documentControl.status !== 'DRAFT' && (
                    <span
                      className={`hidden min-[1680px]:inline-flex px-1.5 py-0.2 rounded border font-bold shrink-0 ${
                        currentProject.documentControl.status === 'EFFECTIVE'
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                          : currentProject.documentControl.status === 'APPROVED'
                          ? 'bg-sky-500/15 border-sky-500/30 text-sky-300'
                          : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                      }`}
                    >
                      {PROCESS_STATUS_LABELS[currentProject.documentControl.status] || currentProject.documentControl.status}
                    </span>
                  )}
                  {currentProject.isFrozenVersion ? (
                    <span className="hidden min-[1680px]:inline-flex px-1.5 py-0.2 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300 font-bold shrink-0">
                      Congelada
                    </span>
                  ) : currentProject.isWorkingDraft ? (
                    <span className="hidden min-[1680px]:inline-flex px-1.5 py-0.2 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold shrink-0">
                      Borrador
                    </span>
                  ) : null}
                  {canAccessReport && (
                    <>
                      <span className="shrink-0">&bull;</span>
                      <button
                        type="button"
                        onClick={() => setActiveView('REPORT')}
                        title={
                          readiness.missingTips.length > 0
                            ? `Completitud documental: ${readiness.scorePercentage}%. Sugerencia: ${readiness.missingTips[0]}`
                            : '¡Proceso 100% completo y listo para descargar Manual PDF!'
                        }
                        className={`px-1.5 py-0.2 rounded font-bold cursor-pointer shrink-0 whitespace-nowrap ${readiness.scorePercentage >= 80
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : readiness.scorePercentage >= 50
                            ? 'bg-amber-500/15 text-amber-400'
                            : 'bg-red-500/15 text-red-400'
                          }`}
                      >
                        Salud PDF: {readiness.scorePercentage}%
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Center: Primary View Options & Dropdowns (Unified "Herramientas" Design) */}
        {/* Con proyecto abierto debajo de 1400 px se dejan solo íconos con tooltip y aria-label para garantizar >= 120 px al título sin solapamiento */}
        <div className="hidden md:flex items-center space-x-1 lg:space-x-1.5 shrink-0">
          {/* Projects Dashboard */}
          {canAccessDashboard && (
            <button
              onClick={handleGoToDashboard}
              title="Proyectos"
              aria-label="Proyectos"
              className={`flex items-center space-x-1.5 px-2.5 py-2 min-h-10 md:min-h-11 md:min-w-11 justify-center lg:min-h-0 lg:min-w-0 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${hasOpenContext ? 'min-[1400px]:px-3' : 'lg:px-3.5'} ${activeView === 'DASHBOARD'
                ? 'bg-theme-accent/20 text-theme-accent border-theme-accent/50 shadow-sm font-bold'
                : 'bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border-theme-border'
                }`}
            >
              <LayoutDashboard className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-theme-accent shrink-0" />
              <span className={hasOpenContext ? 'hidden min-[1400px]:inline' : 'hidden lg:inline'}>Proyectos</span>
            </button>
          )}

          {/* Organigramas (módulo independiente) */}
          {canAccessOrgCharts && (
            <button
              onClick={() => setActiveView('ORG_DASHBOARD')}
              title="Organigramas"
              aria-label="Organigramas"
              className={`flex items-center space-x-1.5 px-2.5 py-2 min-h-10 md:min-h-11 md:min-w-11 justify-center lg:min-h-0 lg:min-w-0 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${hasOpenContext ? 'min-[1400px]:px-3' : 'lg:px-3.5'} ${activeView === 'ORG_DASHBOARD' || activeView === 'ORG_EDITOR'
                ? 'bg-theme-accent/20 text-theme-accent border-theme-accent/50 shadow-sm font-bold'
                : 'bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border-theme-border'
                }`}
            >
              <Network className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-theme-accent shrink-0" />
              <span className={hasOpenContext ? 'hidden min-[1400px]:inline' : 'hidden lg:inline'}>Organigramas</span>
            </button>
          )}

          {/* Lienzo */}
          {canAccessCanvas && (
            <button
              onClick={() => setActiveView('CANVAS')}
              title="Lienzo"
              aria-label="Lienzo"
              className={`flex items-center space-x-1.5 px-2.5 py-2 min-h-10 md:min-h-11 md:min-w-11 justify-center lg:min-h-0 lg:min-w-0 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${hasOpenContext ? 'min-[1400px]:px-3' : 'lg:px-3.5'} ${activeView === 'CANVAS'
                ? 'bg-theme-accent/20 text-theme-accent border-theme-accent/50 shadow-sm font-bold'
                : 'bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border-theme-border'
                }`}
            >
              <GitGraph className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-theme-accent shrink-0" />
              <span className={hasOpenContext ? 'hidden min-[1400px]:inline' : 'hidden lg:inline'}>Lienzo</span>
            </button>
          )}

          {/* Views & Manual PDF Dropdown (Unified with Herramientas style) */}
          {canAccessAnyAnalyticalView && (
            <div ref={viewsMenuRef} className="relative">
              <button
                onClick={() => {
                  setIsViewsMenuOpen((v) => !v);
                  setIsToolsMenuOpen(false);
                  setIsProjectMenuOpen(false);
                }}
                title="Vistas y Manual PDF"
                aria-label="Vistas y Manual PDF"
                aria-expanded={isViewsMenuOpen}
                className={`flex items-center space-x-1.5 px-2.5 py-2 min-h-10 md:min-h-11 md:min-w-11 justify-center lg:min-h-0 lg:min-w-0 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${hasOpenContext ? 'min-[1400px]:px-3' : 'lg:px-3.5'} ${isAnalyticalViewActive || isViewsMenuOpen
                  ? 'bg-theme-accent/20 text-theme-accent border-theme-accent/50 shadow-sm font-bold'
                  : 'bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border-theme-border'
                  }`}
              >
                <Table className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-theme-accent shrink-0" />
                <span className={hasOpenContext ? 'hidden min-[1400px]:inline min-[1720px]:hidden' : 'hidden lg:inline xl:hidden'}>
                  Vistas
                </span>
                <span className={hasOpenContext ? 'hidden min-[1720px]:inline' : 'hidden xl:inline'}>
                  Vistas & Manual PDF
                </span>
                <ChevronDown className={`w-3 h-3 text-theme-text-muted transition-transform ${isViewsMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* Views Dropdown Card (Solid Background, same geometry as Herramientas) */}
              {isViewsMenuOpen && (
                <div
                  style={{ backgroundColor: 'var(--theme-surface)' }}
                  className="absolute top-full mt-1.5 left-0 w-72 max-h-[calc(100dvh-4.5rem)] overflow-y-auto bg-theme-surface border border-theme-border rounded-xl shadow-2xl py-1.5 z-50 animate-in fade-in zoom-in-95"
                >
                  {canAccessReport && (
                    <button
                      onClick={() => {
                        setActiveView('REPORT');
                        setIsViewsMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-theme-surface-subtle transition-colors text-left text-theme-text group cursor-pointer"
                    >
                      <div className="flex items-center space-x-2.5">
                        <FileCheck className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
                        <div>
                          <div className="font-bold text-amber-400">Manual PDF</div>
                          <div className="text-[10px] text-theme-text-muted">Generador automatizado de documento</div>
                        </div>
                      </div>
                      {activeView === 'REPORT' && <Check className="w-3.5 h-3.5 text-theme-accent" />}
                    </button>
                  )}

                  {canAccessSipoc && (
                    <button
                      onClick={() => {
                        setActiveView('SIPOC');
                        setIsViewsMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-theme-surface-subtle transition-colors text-left text-theme-text group cursor-pointer"
                    >
                      <div className="flex items-center space-x-2.5">
                        <Table className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
                        <div>
                          <div className="font-bold text-emerald-400">Matriz SIPOC</div>
                          <div className="text-[10px] text-theme-text-muted">Proveedores, entradas, salidas y clientes</div>
                        </div>
                      </div>
                      {activeView === 'SIPOC' && <Check className="w-3.5 h-3.5 text-theme-accent" />}
                    </button>
                  )}

                  {canAccessRaci && (
                    <button
                      onClick={() => {
                        setActiveView('RACI');
                        setIsViewsMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-theme-surface-subtle transition-colors text-left text-theme-text group cursor-pointer"
                    >
                      <div className="flex items-center space-x-2.5">
                        <GitGraph className="w-4 h-4 text-purple-400 group-hover:scale-110 transition-transform" />
                        <div>
                          <div className="font-bold text-purple-400">Matriz RACI</div>
                          <div className="text-[10px] text-theme-text-muted">Roles y responsabilidades</div>
                        </div>
                      </div>
                      {activeView === 'RACI' && <Check className="w-3.5 h-3.5 text-theme-accent" />}
                    </button>
                  )}

                  {canAccessFlowchart && (
                    <button
                      onClick={() => {
                        setActiveView('FLOWCHART');
                        setIsViewsMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-theme-surface-subtle transition-colors text-left text-theme-text group cursor-pointer"
                    >
                      <div className="flex items-center space-x-2.5">
                        <Workflow className="w-4 h-4 text-sky-400 group-hover:scale-110 transition-transform" />
                        <div>
                          <div className="font-bold text-sky-400">Flujograma Secuencial</div>
                          <div className="text-[10px] text-theme-text-muted">Vista ejecutiva horizontal</div>
                        </div>
                      </div>
                      {activeView === 'FLOWCHART' && <Check className="w-3.5 h-3.5 text-theme-accent" />}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Tools Dropdown Menu (Solid Background, includes Texto a BPMN & Tutorial) */}
          {canAccessToolsMenu && (
            <div ref={toolsMenuRef} className="relative">
              <button
                onClick={() => {
                  setIsToolsMenuOpen((t) => !t);
                  setIsViewsMenuOpen(false);
                  setIsProjectMenuOpen(false);
                }}
                title="Herramientas"
                aria-label="Herramientas"
                aria-expanded={isToolsMenuOpen}
                className={`flex items-center space-x-1.5 px-2.5 py-2 min-h-10 md:min-h-11 md:min-w-11 justify-center lg:min-h-0 lg:min-w-0 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${hasOpenContext ? 'min-[1400px]:px-3' : 'lg:px-3.5'} ${isToolsMenuOpen
                  ? 'bg-theme-accent/20 text-theme-accent border-theme-accent/50 shadow-sm font-bold'
                  : 'bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border-theme-border'
                  }`}
              >
                <Sparkles className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-theme-accent shrink-0" />
                <span className={hasOpenContext ? 'hidden min-[1400px]:inline' : 'hidden lg:inline'}>Herramientas</span>
                <ChevronDown className={`w-3 h-3 text-theme-text-muted transition-transform ${isToolsMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* Tools Dropdown Card (Solid / Less Transparent Background) */}
              {isToolsMenuOpen && (
                <div
                  style={{ backgroundColor: 'var(--theme-surface)' }}
                  className="absolute top-full mt-1.5 left-0 w-72 max-h-[calc(100dvh-4.5rem)] overflow-y-auto bg-theme-surface border border-theme-border rounded-xl shadow-2xl py-1.5 z-50 animate-in fade-in zoom-in-95"
                >
                  {!currentProject && (
                    <div className="px-2 py-1 space-y-0.5">
                      <div className="px-2.5 py-1.5 mb-1 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[11px] font-semibold text-amber-300">
                        Abrí un proyecto para usar estas herramientas.
                      </div>
                      {[
                        { label: 'Texto a BPMN / Plantillas', desc: 'Requiere un proyecto abierto' },
                        { label: 'Auto-Ordenar Lienzo (1-Clic)', desc: 'Requiere un proyecto abierto' },
                        { label: 'Bóveda Documental IA', desc: 'Requiere un proyecto abierto' },
                        { label: 'Auditor de Calidad', desc: 'Requiere un proyecto abierto' },
                        { label: 'Simulador de Flujos', desc: 'Requiere un proyecto abierto' },
                        { label: 'Comparar Versiones', desc: 'Requiere un proyecto abierto' },
                        { label: 'Navegador de Jerarquías', desc: 'Requiere un proyecto abierto' }
                      ].map((tool) => (
                        <button
                          key={tool.label}
                          type="button"
                          disabled
                          title="Abrí un proyecto para habilitar esta herramienta"
                          className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs text-left rounded-lg opacity-55 cursor-not-allowed text-theme-text-muted"
                        >
                          <div>
                            <div className="font-bold text-theme-text">{tool.label}</div>
                            <div className="text-[10px] text-theme-text-muted">{tool.desc}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                  {currentProject && (
                    <>
                      {/* 1. Generador Texto a Diagrama y Plantillas */}
                      <button
                        onClick={() => {
                          setTextToDiagramModalOpen(true);
                          setIsToolsMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-theme-surface-subtle transition-colors text-left text-theme-text group cursor-pointer"
                      >
                        <div className="flex items-center space-x-2.5">
                          <Wand2 className="w-4 h-4 text-sky-400 group-hover:scale-110 transition-transform" />
                          <div>
                            <div className="font-bold text-sky-400">Texto a BPMN / Plantillas</div>
                            <div className="text-[10px] text-theme-text-muted">Crea el diagrama completo en 1 clic</div>
                          </div>
                        </div>
                      </button>

                      {/* 2. Magic Auto-Layout */}
                      <button
                        onClick={() => {
                          handleAutoLayout();
                          setIsToolsMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-theme-surface-subtle transition-colors text-left text-theme-text group cursor-pointer"
                      >
                        <div className="flex items-center space-x-2.5">
                          <Sparkles className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
                          <div>
                            <div className="font-bold text-emerald-400">✨ Auto-Ordenar Lienzo (1-Clic)</div>
                            <div className="text-[10px] text-theme-text-muted">Alinea carriles y figuras sin cruces</div>
                          </div>
                        </div>
                      </button>

                      {/* 3. Bóveda Documental IA */}
                      <button
                        onClick={() => {
                          setDocumentationModalOpen(true);
                          setIsToolsMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-theme-surface-subtle transition-colors text-left text-theme-text group border-t border-theme-border/60 mt-1 pt-1.5 cursor-pointer"
                      >
                        <div className="flex items-center space-x-2.5">
                          <Sparkles className="w-4 h-4 text-violet-400 group-hover:scale-110 transition-transform" />
                          <div>
                            <div className="font-bold flex items-center space-x-1.5 text-violet-400">
                              <span>Bóveda Documental IA</span>
                              <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
                            </div>
                            <div className="text-[10px] text-theme-text-muted">Textos, notas de voz y Gemini AI</div>
                          </div>
                        </div>
                      </button>

                      {/* Quality Audit Linter */}
                      <button
                        onClick={() => {
                          setQualityAuditModalOpen(true);
                          setIsToolsMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-theme-surface-subtle transition-colors text-left text-theme-text group cursor-pointer"
                      >
                        <div className="flex items-center space-x-2.5">
                          <Shield className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
                          <div>
                            <div className="font-semibold">Auditor de Calidad</div>
                            <div className="text-[10px] text-theme-text-muted">Auditoría y Linter BPMN 2.0</div>
                          </div>
                        </div>
                      </button>

                      {/* Simulation */}
                      <button
                        onClick={() => {
                          setSimulationModalOpen(true);
                          setIsToolsMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-theme-surface-subtle transition-colors text-left text-theme-text group cursor-pointer"
                      >
                        <div className="flex items-center space-x-2.5">
                          <Flame className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
                          <div>
                            <div className="font-semibold">Simulador de Flujos</div>
                            <div className="text-[10px] text-theme-text-muted">Detección de cuellos de botella</div>
                          </div>
                        </div>
                      </button>

                      {/* Version Diff */}
                      <button
                        onClick={() => {
                          setVersionDiffModalOpen(true);
                          setIsToolsMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-theme-surface-subtle transition-colors text-left text-theme-text group cursor-pointer"
                      >
                        <div className="flex items-center space-x-2.5">
                          <GitCompare className="w-4 h-4 text-sky-400 group-hover:scale-110 transition-transform" />
                          <div>
                            <div className="font-semibold">Comparar Versiones</div>
                            <div className="text-[10px] text-theme-text-muted">Auditoría visual de JSON diff</div>
                          </div>
                        </div>
                      </button>

                      {/* Subprocess Navigator */}
                      {activeView === 'CANVAS' && (
                        <button
                          onClick={() => {
                            if (isPropertiesPanelOpen) {
                              setActiveRightTab('NAVIGATOR');
                            } else {
                              setPropertiesPanelOpen(true, { persist: true });
                              setActiveRightTab('NAVIGATOR');
                            }
                            setIsToolsMenuOpen(false);
                          }}
                          className="w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-theme-surface-subtle transition-colors text-left text-theme-text border-t border-theme-border/60 mt-1 pt-1.5 group cursor-pointer"
                        >
                          <div className="flex items-center space-x-2.5">
                            <Compass className="w-4 h-4 text-purple-400 group-hover:scale-110 transition-transform" />
                            <div>
                              <div className="font-semibold">Navegador de Jerarquías</div>
                              <div className="text-[10px] text-theme-text-muted">Árbol de macro y subprocesos</div>
                            </div>
                          </div>
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Unified Action Cluster & Integrated User Profile Menu */}
        <div className="flex items-center space-x-1.5 lg:space-x-2 shrink-0">
          {/* Quick Search / Command Palette (Ctrl+K) */}
          <button
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="Buscar"
            className="hidden md:block md:max-lg:h-11 md:max-lg:w-11 md:max-lg:flex md:max-lg:items-center md:max-lg:justify-center p-2 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface border border-theme-border/80 text-theme-text-muted hover:text-theme-accent transition-all cursor-pointer"
            title="Buscador Global y Paleta de Comandos Rápida (Ctrl + K)"
          >
            <Search className="w-3.5 h-3.5" />
          </button>

          {/* OrgChart Save Action (When editing an Org Chart) */}
          {activeView === 'ORG_EDITOR' && currentOrgChart && canModifyOrgChartContent(orgPermission, currentOrgChart) && (
            <button
              onClick={handleSave}
              disabled={isOrgSaving}
              aria-label={isOrgSaving ? 'Guardando organigrama' : hasOrgUnsavedChanges ? 'Guardar organigrama' : 'Organigrama guardado'}
              className={`flex items-center justify-center space-x-1.5 px-3 py-1.5 max-lg:h-11 max-lg:min-w-11 max-lg:px-3 rounded-xl text-sm md:text-xs font-bold transition-all shadow-sm cursor-pointer ${hasOrgUnsavedChanges
                ? 'bg-gradient-to-r from-[#0284C7] to-[#3B82F6] hover:brightness-110 text-white animate-pulse shadow-blue-500/20'
                : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25'
                }`}
              title={isOrgSaving ? 'Guardando cambios...' : hasOrgUnsavedChanges ? 'Guardar cambios (Ctrl+S)' : 'Todos los cambios guardados'}
            >
              <Save className="w-5 h-5 md:w-3.5 md:h-3.5" />
              {(isOrgSaving || hasOrgUnsavedChanges) && (
                <span className="hidden md:inline">{isOrgSaving ? 'Guardando...' : 'Guardar'}</span>
              )}
            </button>
          )}

          {/* Project Actions Cluster (When a Project is Active and not in Org Chart mode) */}
          {currentProject && activeView !== 'ORG_DASHBOARD' && activeView !== 'ORG_EDITOR' && (
            <div className="flex items-center space-x-1.5">
              {/* History Undo / Redo */}
              {/* En móvil y tablet, Deshacer/Rehacer están en la barra del lienzo (PST-119) */}
              {canAccessCanvas && (
                <div className="hidden lg:flex items-center bg-theme-surface-subtle p-0.5 rounded-xl border border-theme-border/80">
                  <button
                    onClick={handleUndo}
                    disabled={!canUndo}
                    className={`md:max-lg:h-11 md:max-lg:w-11 md:max-lg:flex md:max-lg:items-center md:max-lg:justify-center p-1.5 rounded-lg transition-all ${canUndo
                      ? 'text-theme-text hover:text-theme-accent hover:bg-theme-surface cursor-pointer'
                      : 'text-theme-text-muted/40 cursor-not-allowed opacity-40'
                      }`}
                    title={canUndo ? 'Deshacer último cambio (Ctrl+Z)' : 'Nada que deshacer'}
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={handleRedo}
                    disabled={!canRedo}
                    className={`md:max-lg:h-11 md:max-lg:w-11 md:max-lg:flex md:max-lg:items-center md:max-lg:justify-center p-1.5 rounded-lg transition-all ${canRedo
                      ? 'text-theme-text hover:text-theme-accent hover:bg-theme-surface cursor-pointer'
                      : 'text-theme-text-muted/40 cursor-not-allowed opacity-40'
                      }`}
                    title={canRedo ? 'Rehacer cambio (Ctrl+Y)' : 'Nada que rehacer'}
                  >
                    <Redo2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Menú «Proyecto»: acciones agrupadas con ícono, nombre y descripción (PST-207 · 1.2) */}
              {(canAccessExportCenter || canManageParticipants || canAccessCanvas) && (
                <div ref={projectMenuRef} className="relative hidden md:block">
                  <button
                    type="button"
                    onClick={() => {
                      setIsProjectMenuOpen((v) => !v);
                      setIsViewsMenuOpen(false);
                      setIsToolsMenuOpen(false);
                    }}
                    aria-label="Proyecto"
                    aria-expanded={isProjectMenuOpen}
                    title="Acciones del proyecto (Exportar, Participantes, Compartir, Ficha y Versión)"
                    className={`flex items-center space-x-1.5 px-3 py-2 md:max-lg:min-h-11 lg:py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${isProjectMenuOpen
                      ? 'bg-theme-accent/20 text-theme-accent border-theme-accent/50 shadow-sm font-bold'
                      : 'bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border-theme-border/80'
                      }`}
                  >
                    <FolderGit2 className="w-3.5 h-3.5 text-theme-accent shrink-0" />
                    <span>Proyecto</span>
                    <ChevronDown className={`w-3 h-3 text-theme-text-muted transition-transform ${isProjectMenuOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isProjectMenuOpen && (
                    <div
                      style={{ backgroundColor: 'var(--theme-surface)' }}
                      className="absolute top-full mt-1.5 right-0 w-72 max-h-[calc(100dvh-4.5rem)] overflow-y-auto bg-theme-surface border border-theme-border rounded-xl shadow-2xl py-1.5 z-50 animate-in fade-in zoom-in-95"
                    >
                      {canAccessExportCenter && (
                        <button
                          type="button"
                          onClick={() => {
                            setExportCenterModalOpen(true);
                            setIsProjectMenuOpen(false);
                          }}
                          className="w-full flex items-center px-3 py-2 text-xs hover:bg-theme-surface-subtle transition-colors text-left text-theme-text group cursor-pointer"
                        >
                          <div className="flex items-center space-x-2.5">
                            <ArrowDownToLine className="w-4 h-4 text-theme-accent shrink-0 group-hover:scale-110 transition-transform" />
                            <div>
                              <div className="font-bold">Exportar</div>
                              <div className="text-[11px] text-theme-text-muted">PDF, PNG, SVG, BPMN XML y Word</div>
                            </div>
                          </div>
                        </button>
                      )}

                      {canManageParticipants && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setIsParticipantsModalOpen(true);
                              setIsProjectMenuOpen(false);
                            }}
                            className="w-full flex items-center px-3 py-2 text-xs hover:bg-theme-surface-subtle transition-colors text-left text-theme-text group cursor-pointer"
                          >
                            <div className="flex items-center space-x-2.5">
                              <Users className="w-4 h-4 text-indigo-400 shrink-0 group-hover:scale-110 transition-transform" />
                              <div>
                                <div className="font-bold">Permisos y participantes</div>
                                <div className="text-[11px] text-theme-text-muted">Accesos de usuarios y equipos</div>
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIsShareModalOpen(true);
                              setIsProjectMenuOpen(false);
                            }}
                            className="w-full flex items-center px-3 py-2 text-xs hover:bg-theme-surface-subtle transition-colors text-left text-theme-text group cursor-pointer"
                          >
                            <div className="flex items-center space-x-2.5">
                              <Link2 className="w-4 h-4 text-sky-400 shrink-0 group-hover:scale-110 transition-transform" />
                              <div>
                                <div className="font-bold">Compartir link</div>
                                <div className="text-[11px] text-theme-text-muted">Enlace público de solo lectura</div>
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            disabled={projectIsReadOnly}
                            title={
                              projectIsReadOnly
                                ? 'Solo lectura: creá una nueva revisión para modificar la ficha'
                                : 'Editar título, código, autor y unidad'
                            }
                            onClick={() => {
                              setIsEditModalOpen(true);
                              setIsProjectMenuOpen(false);
                            }}
                            className={`w-full flex items-center px-3 py-2 text-xs transition-colors text-left border-t border-theme-border/60 mt-1 pt-1.5 group ${projectIsReadOnly
                              ? 'opacity-50 cursor-not-allowed text-theme-text-muted'
                              : 'hover:bg-theme-surface-subtle text-theme-text cursor-pointer'
                              }`}
                          >
                            <div className="flex items-center space-x-2.5">
                              <Pencil className="w-4 h-4 text-amber-400 shrink-0 group-hover:scale-110 transition-transform" />
                              <div>
                                <div className="font-bold text-amber-400">Editar ficha</div>
                                <div className="text-[11px] text-theme-text-muted">
                                  {projectIsReadOnly
                                    ? 'Solo lectura: creá una revisión'
                                    : 'Título, código, autor y unidad'}
                                </div>
                              </div>
                            </div>
                          </button>
                        </>
                      )}

                      {canAccessCanvas && (
                        <button
                          type="button"
                          disabled={isSaving || projectIsReadOnly}
                          title={
                            projectIsReadOnly
                              ? 'Este proceso está en solo lectura'
                              : 'Guardar versión congelada e inmutable del proceso'
                          }
                          onClick={() => {
                            setIsRevisionModalOpen(true);
                            setIsProjectMenuOpen(false);
                          }}
                          className={`w-full flex items-center px-3 py-2 text-xs transition-colors text-left group ${(isSaving || projectIsReadOnly)
                            ? 'opacity-50 cursor-not-allowed text-theme-text-muted'
                            : 'hover:bg-theme-surface-subtle text-theme-text cursor-pointer'
                            }`}
                        >
                          <div className="flex items-center space-x-2.5">
                            <GitCommit className="w-4 h-4 text-emerald-400 shrink-0 group-hover:scale-110 transition-transform" />
                            <div>
                              <div className="font-bold">Guardar nueva versión</div>
                              <div className="text-[11px] text-theme-text-muted">
                                Versión congelada e inmutable del proceso
                              </div>
                            </div>
                          </div>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Estado / Botón de Guardado siempre visible aparte */}
              {canAccessCanvas && (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={isSaving}
                  aria-label={isSaving ? 'Guardando cambios' : hasUnsavedChanges ? 'Guardar cambios pendientes' : 'Todos los cambios guardados'}
                  className={`flex items-center justify-center space-x-1.5 px-3 py-1.5 max-lg:h-11 max-lg:min-w-11 max-lg:px-3 rounded-xl text-sm md:text-xs font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap ${hasUnsavedChanges
                    ? 'bg-gradient-to-r from-[#0284C7] to-[#3B82F6] hover:brightness-110 text-white animate-pulse shadow-blue-500/20'
                    : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25'
                    }`}
                  title={
                    isSaving
                      ? 'Guardando cambios...'
                      : hasUnsavedChanges
                        ? 'Guardar cambios pendientes (Ctrl+S)'
                        : 'Todos los cambios guardados (Ctrl+S)'
                  }
                >
                  <Save className="w-5 h-5 md:w-3.5 md:h-3.5 shrink-0" />
                  <span className="hidden md:inline">
                    {isSaving ? 'Guardando...' : hasUnsavedChanges ? 'Guardar' : 'Guardado'}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* Global Action: New Project Button */}
          {canCreateProjects && (
            <button
              onClick={onOpenNewProjectModal}
              aria-label="Crear un nuevo proyecto"
              className={`hidden md:flex items-center space-x-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${!currentProject
                ? 'px-3 py-1.5 bg-theme-accent/15 hover:bg-theme-accent hover:text-white border-theme-accent/30 text-theme-accent shadow-sm'
                : 'md:max-lg:h-11 md:max-lg:w-11 md:max-lg:flex md:max-lg:items-center md:max-lg:justify-center p-1.5 bg-theme-surface-subtle hover:bg-theme-surface text-theme-text hover:text-theme-accent border-theme-border/80'
                }`}
              title="Crear un nuevo proyecto"
            >
              <Plus className="w-3.5 h-3.5" />
              {!currentProject && <span className="hidden sm:inline">Nuevo Proyecto</span>}
            </button>
          )}

          {/* Unified User Profile & Preferences Dropdown (en móvil, dentro del menú ☰) */}
          <div className="hidden md:block">
            <UserProfileMenu />
          </div>

          {/* Móvil: menú hamburguesa (PST-119) */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label="Abrir menú"
            aria-expanded={isMobileMenuOpen}
            className="md:hidden h-11 w-11 flex items-center justify-center rounded-xl bg-theme-surface-subtle border border-theme-border text-theme-text"
          >
            <Menu className="w-6 h-6" />
          </button>
        </div>
      </header>

      {isMobile && (
        <MobileNavDrawer
          isOpen={isMobileMenuOpen}
          onClose={() => setIsMobileMenuOpen(false)}
          sections={mobileSections}
        />
      )}

      {/* Modales renderizados FUERA de <header> para evitar recorte en la parte superior */}
      {isRevisionModalOpen && (
        <NewRevisionModal
          isOpen={isRevisionModalOpen}
          onClose={() => setIsRevisionModalOpen(false)}
        />
      )}

      {isParticipantsModalOpen && currentProject && (
        <ProjectParticipantsModal
          isOpen={isParticipantsModalOpen}
          onClose={() => setIsParticipantsModalOpen(false)}
          project={{
            fileName: currentProject.fileName || 'proyecto.json',
            documentTitle: currentProject.documentControl.documentTitle,
            documentCode: currentProject.documentControl.documentCode,
            version: currentProject.documentControl.version,
            authorName: currentProject.documentControl.authorName,
            organizationUnit: currentProject.documentControl.organizationUnit,
            createdByEmail: currentProject.documentControl.createdByEmail,
            createdByUserId: currentProject.documentControl.createdByUserId
          }}
        />
      )}

      {isShareModalOpen && currentProject && (
        <ShareProjectModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          project={{
            fileName: currentProject.fileName || 'proyecto.json',
            documentTitle: currentProject.documentControl.documentTitle,
            documentCode: currentProject.documentControl.documentCode
          }}
        />
      )}

      {isEditModalOpen && currentProject && (
        <EditProjectModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          project={{
            fileName: currentProject.fileName || 'proyecto.json',
            documentTitle: currentProject.documentControl.documentTitle,
            documentCode: currentProject.documentControl.documentCode,
            authorName: currentProject.documentControl.authorName,
            organizationUnit: currentProject.documentControl.organizationUnit,
            processObjective: currentProject.documentControl.processObjective,
            createdByEmail: currentProject.documentControl.createdByEmail,
            createdByUserId: currentProject.documentControl.createdByUserId
          }}
        />
      )}

      {isAutoLayoutPromptOpen && currentProject && (
        <AutoLayoutPromptModal
          isOpen={isAutoLayoutPromptOpen}
          customEdgesCount={customTrajectoryCount}
          onConfirm={(mode) => {
            setAutoLayoutPromptOpen(false);
            executeAutoLayout(mode);
          }}
          onCancel={() => setAutoLayoutPromptOpen(false)}
        />
      )}
    </>
  );
};
