import React, { useEffect } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { useProjectStore } from './store/useProjectStore';
import { useOrgChartStore } from './store/useOrgChartStore';
import { useUiStore } from './store/useUiStore';
import { useAuthStore } from './store/useAuthStore';
import { Header } from './components/layout/Header';
import { EditorLayout } from './components/layout/EditorLayout';
import { ProjectDashboard } from './components/dashboard/ProjectDashboard';
import { OrgChartDashboard } from './components/orgchart/OrgChartDashboard';
import { OrgChartEditor } from './components/orgchart/OrgChartEditor';
import { SipocMatrixView } from './components/sipoc/SipocMatrixView';
import { RaciMatrixView } from './components/raci/RaciMatrixView';
import { FlowchartView } from './components/flowchart/FlowchartView';
import { TechnicalReportView } from './components/report/TechnicalReportView';
import { NewProjectModal } from './components/modals/NewProjectModal';
import { SubProcessDetailModal } from './components/modals/SubProcessDetailModal';
import { ThemeCustomizationModal } from './components/modals/ThemeCustomizationModal';
import { CompressSubProcessModal } from './components/modals/CompressSubProcessModal';
import { QualityAuditModal } from './components/quality/QualityAuditModal';
import { ExportCenterModal } from './components/export/ExportCenterModal';
import { SimulationModal } from './components/simulation/SimulationModal';
import { VersionDiffModal } from './components/diff/VersionDiffModal';
import { ManageLanesModal } from './components/modals/ManageLanesModal';
import { ProcessDocumentationModal } from './components/documentation/ProcessDocumentationModal';
import { MasterCatalogsModal } from './components/catalogs/MasterCatalogsModal';
import { TextToDiagramModal } from './components/modals/TextToDiagramModal';
import { CommandPaletteModal } from './components/modals/CommandPaletteModal';
import { TutorialCenterModal } from './components/tutorial/TutorialCenterModal';
import { InteractiveTourOverlay } from './components/tutorial/InteractiveTourOverlay';
import { AuthModal } from './components/auth/AuthModal';
import { AdminConsoleModal } from './components/admin/AdminConsoleModal';
import { IdleLockOverlay } from './components/auth/IdleLockOverlay';
import { IdleWarningToast } from './components/auth/IdleWarningToast';
import { PermissionService } from './services/permissionService';
import { PresenceService } from './services/presenceService';
import { hasUserModuleAccess } from './types/auth';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { VersionBadge } from './components/common/VersionBadge';
import { PublicSharedProjectView } from './components/share/PublicSharedProjectView';
import { extractSharedTokenFromPath } from './services/shareLinkService';
import { CheckCircle2, Info, AlertCircle, AlertTriangle, X } from 'lucide-react';

const AuthenticatedApp: React.FC = () => {
  const { initialize, isLoading, currentProject } = useProjectStore();
  const { initializeAuth, currentUser, isLoading: isAuthLoading } = useAuthStore();
  const {
    activeView,
    setActiveView,
    showNotification,
    activeSubProcessNodeId,
    closeSubProcessDetail,
    activeNotification,
    clearNotification,
    isQualityAuditModalOpen,
    setQualityAuditModalOpen,
    isExportCenterModalOpen,
    setExportCenterModalOpen,
    isSimulationModalOpen,
    setSimulationModalOpen,
    isVersionDiffModalOpen,
    setVersionDiffModalOpen,
    isNewProjectModalOpen,
    setNewProjectModalOpen,
    applyUserPanelPreferences
  } = useUiStore();

  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  // Los datos se piden al servidor recién cuando hay una sesión válida.
  const sessionUserId = currentUser?.id || null;
  useEffect(() => {
    applyUserPanelPreferences(sessionUserId);
    if (sessionUserId) {
      initialize();
      useOrgChartStore.getState().loadOrgChartList();
    } else {
      useProjectStore.setState({ currentProject: null, projectList: [] });
      useOrgChartStore.getState().clearCurrentOrgChart();
    }
  }, [sessionUserId, initialize, applyUserPanelPreferences]);

  // Guard de visualización estricta de lienzos y módulos habilitados para usuarios regulares
  useEffect(() => {
    if (!currentUser) return;

    const viewModuleMap: Record<string, Parameters<typeof hasUserModuleAccess>[1]> = {
      DASHBOARD: 'DASHBOARD',
      CANVAS: 'CANVAS',
      ORG_DASHBOARD: 'ORG_CHARTS',
      ORG_EDITOR: 'ORG_CHARTS',
      REPORT: 'VIEW_REPORT',
      SIPOC: 'VIEW_SIPOC',
      RACI: 'VIEW_RACI',
      FLOWCHART: 'VIEW_FLOWCHART'
    };

    const requiredModule = viewModuleMap[activeView];
    if (requiredModule && !hasUserModuleAccess(currentUser, requiredModule)) {
      const fallbackOrder: Array<{ view: typeof activeView; mod: Parameters<typeof hasUserModuleAccess>[1] }> = [
        { view: 'DASHBOARD', mod: 'DASHBOARD' },
        { view: 'ORG_DASHBOARD', mod: 'ORG_CHARTS' },
        { view: 'CANVAS', mod: 'CANVAS' },
        { view: 'REPORT', mod: 'VIEW_REPORT' },
        { view: 'FLOWCHART', mod: 'VIEW_FLOWCHART' },
        { view: 'SIPOC', mod: 'VIEW_SIPOC' },
        { view: 'RACI', mod: 'VIEW_RACI' }
      ];
      const allowedFallback = fallbackOrder.find(item => hasUserModuleAccess(currentUser, item.mod));
      if (allowedFallback && allowedFallback.view !== activeView) {
        setActiveView(allowedFallback.view);
        return;
      }
    }

    if (currentUser.role === 'USER' && activeView === 'CANVAS' && currentProject?.fileName) {
      const perm = PermissionService.getUserPermissionForProject(currentUser, currentProject.fileName);
      if (!perm) {
        showNotification('Acceso denegado: este lienzo no está asignado a tu usuario.', 'warning');
        setActiveView('DASHBOARD');
      }
    }
  }, [currentUser, activeView, currentProject, setActiveView, showNotification]);

  const activePresenceProjectFileName = activeView === 'CANVAS' ? (currentProject?.fileName || null) : null;
  const activePresenceProjectTitle =
    activeView === 'CANVAS' ? (currentProject?.documentControl.documentTitle || null) : null;

  // Latido de Presencia de Usuarios y Control Dinámico de Candados (PST-100 / PST-194)
  useEffect(() => {
    if (!currentUser) {
      PresenceService.stopPresenceHeartbeat();
      return;
    }

    PresenceService.startPresenceHeartbeat(currentUser, activePresenceProjectFileName, activePresenceProjectTitle);

    return () => {
      PresenceService.stopPresenceHeartbeat(currentUser, activePresenceProjectFileName);
    };
  }, [currentUser, activePresenceProjectFileName, activePresenceProjectTitle]);

  if (isLoading || isAuthLoading) {
    return (
      <div className="h-dvh w-full bg-theme-bg flex flex-col items-center justify-center text-theme-text px-4 text-center">
        <div className="w-10 h-10 border-4 border-theme-accent border-t-transparent rounded-full animate-spin mb-4" />
        <h2 className="text-sm font-bold tracking-wider font-mono">
          CARGANDO PROCESSTUDIO WEB...
        </h2>
        <p className="text-xs text-theme-text-muted mt-1 font-mono">
          Inicializando persistencia, catálogos ABM y seguridad relacional
        </p>
      </div>
    );
  }

  // Auth Gatekeeper Obligatorio: Si no hay usuario autenticado, no se muestra el espacio de trabajo
  if (!currentUser) {
    return (
      <ErrorBoundary>
        <div className="h-dvh w-full flex flex-col items-center justify-center bg-slate-950 text-slate-100 overflow-hidden select-none relative">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-900/20 via-slate-950 to-slate-950 pointer-events-none" />
          <AuthModal isGatekeeper={true} />
          <VersionBadge />
        </div>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="h-dvh w-full flex flex-col bg-theme-bg text-theme-text overflow-hidden select-none transition-colors">
        {/* Top Header */}
        <Header onOpenNewProjectModal={() => setNewProjectModalOpen(true)} />

        {/* Main Workspace Area */}
        <main className="flex-1 flex overflow-hidden relative">
          {activeView === 'DASHBOARD' && (
            <ProjectDashboard onOpenNewModal={() => setNewProjectModalOpen(true)} />
          )}

          {activeView === 'ORG_DASHBOARD' && <OrgChartDashboard />}

          {activeView === 'ORG_EDITOR' && <OrgChartEditor />}

          {activeView === 'CANVAS' && (
            <ReactFlowProvider>
              <EditorLayout />
            </ReactFlowProvider>
          )}

          {activeView === 'FLOWCHART' && <FlowchartView />}

          {activeView === 'SIPOC' && <SipocMatrixView />}

          {activeView === 'RACI' && <RaciMatrixView />}

          {activeView === 'REPORT' && <TechnicalReportView />}
        </main>

        {/* SubProcess Detail Expansion Modal */}
        {activeSubProcessNodeId && (
          <SubProcessDetailModal
            nodeId={activeSubProcessNodeId}
            onClose={closeSubProcessDetail}
          />
        )}

        {/* Notification Toast */}
        {activeNotification && (
          // Móvil: arriba debajo del header; escritorio: centrado abajo para no tapar el panel derecho ni la versión (PST-135 / PST-207)
          <div
            role="status"
            className="fixed max-md:top-[4.25rem] md:bottom-4 left-3 right-3 md:left-1/2 md:-translate-x-1/2 md:right-auto md:max-w-lg z-50 flex items-center space-x-3 px-4 py-3 rounded-xl bg-theme-surface border border-theme-border shadow-2xl animate-slideUp text-sm md:text-xs"
          >
            {activeNotification.type === 'success' && (
              <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
            )}
            {activeNotification.type === 'info' && (
              <Info className="w-4 h-4 text-[#3B82F6] shrink-0" />
            )}
            {activeNotification.type === 'error' && (
              <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0" />
            )}
            {activeNotification.type === 'warning' && (
              <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" />
            )}
            <span className="flex-1 min-w-0 text-theme-text font-medium break-words">
              {activeNotification.message}
              {activeNotification.action && (
                <>
                  {' '}
                  <span className="text-theme-text-muted">·</span>{' '}
                  <button
                    type="button"
                    onClick={() => {
                      activeNotification.action?.onClick();
                      clearNotification();
                    }}
                    className="font-bold text-theme-accent hover:underline cursor-pointer"
                  >
                    {activeNotification.action.label}
                  </button>
                </>
              )}
              {activeNotification.secondaryAction && (
                <>
                  {' '}
                  <span className="text-theme-text-muted">·</span>{' '}
                  <button
                    type="button"
                    onClick={() => {
                      activeNotification.secondaryAction?.onClick();
                      clearNotification();
                    }}
                    className="font-bold text-emerald-400 hover:underline cursor-pointer"
                  >
                    {activeNotification.secondaryAction.label}
                  </button>
                </>
              )}
            </span>
            <button
              onClick={clearNotification}
              aria-label="Cerrar aviso"
              className="text-theme-text-muted hover:text-theme-text p-0.5 max-md:h-11 max-md:w-11 max-md:-my-2 max-md:-mr-2 flex items-center justify-center shrink-0"
            >
              <X className="w-3.5 h-3.5 max-md:w-5 max-md:h-5" />
            </button>
          </div>
        )}

        {/* New Project Modal */}
        <NewProjectModal
          isOpen={isNewProjectModalOpen}
          onClose={() => setNewProjectModalOpen(false)}
        />

        {/* Theme & Palette Customization Modal */}
        <ThemeCustomizationModal />

        {/* Compress Selection to SubProcess Modal */}
        <CompressSubProcessModal />

        {/* Quality Audit Modal */}
        <QualityAuditModal
          isOpen={isQualityAuditModalOpen}
          onClose={() => setQualityAuditModalOpen(false)}
        />

        {/* Export Center Modal */}
        <ExportCenterModal
          isOpen={isExportCenterModalOpen}
          onClose={() => setExportCenterModalOpen(false)}
        />

        {/* Process Simulation Modal */}
        <SimulationModal
          isOpen={isSimulationModalOpen}
          onClose={() => setSimulationModalOpen(false)}
        />

        {/* Project Version Diff Modal */}
        <VersionDiffModal
          isOpen={isVersionDiffModalOpen}
          onClose={() => setVersionDiffModalOpen(false)}
        />

        {/* Manage Lanes (Swimlanes) Modal */}
        <ManageLanesModal />

        {/* Process Documentation & AI Context Modal */}
        <ProcessDocumentationModal />

        {/* v2.0 Modals: Master Catalogs ABMs, Text-to-Diagram, Command Palette, Tutorial & Interactive Tour */}
        <MasterCatalogsModal />
        <TextToDiagramModal />
        <CommandPaletteModal />
        <TutorialCenterModal />
        <InteractiveTourOverlay />

        {/* Modales de Autenticación, Gobernanza y Seguridad */}
        <AuthModal />
        <AdminConsoleModal />
        <IdleLockOverlay />
        <IdleWarningToast />

        {/* Indicador Global de Versión en Esquina Inferior Derecha */}
        <VersionBadge />
      </div>
    </ErrorBoundary>
  );
};

export const App: React.FC = () => {
  const sharedToken =
    typeof window !== 'undefined' ? extractSharedTokenFromPath(window.location.pathname) : null;
  if (sharedToken) {
    return (
      <ErrorBoundary>
        <PublicSharedProjectView token={sharedToken} />
      </ErrorBoundary>
    );
  }
  return <AuthenticatedApp />;
};

export default App;
