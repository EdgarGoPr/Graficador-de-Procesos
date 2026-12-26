import React, { useEffect, useState, useRef } from 'react';
import { useProjectStore } from '../../store/useProjectStore';
import { useUiStore } from '../../store/useUiStore';
import { groupProjectsByProcess } from '../../services/processVersionManager';
import { ProcessGroupSummary } from '../../types/project';
import { ProjectCard } from './ProjectCard';
import { ProjectListView } from './ProjectListView';
import { ViewModeToggle } from '../common/ViewModeToggle';
import {
  PROJECTS_VIEW_MODE_STORAGE_KEY,
  readViewModePreference,
  writeViewModePreference,
  type DashboardViewMode
} from '../../utils/dashboardListView';
import { FolderGit2, Plus, Search, RefreshCw, Layers, Upload } from 'lucide-react';
import { ProjectParticipantsModal } from '../modals/ProjectParticipantsModal';
import { EditProjectModal } from '../modals/EditProjectModal';
import { ShareProjectModal } from '../modals/ShareProjectModal';
import { useAuthStore } from '../../store/useAuthStore';
import { PermissionService } from '../../services/permissionService';
import { hasUserModuleAccess } from '../../types/auth';

interface ProjectDashboardProps {
  onOpenNewModal: () => void;
}

export const ProjectDashboard: React.FC<ProjectDashboardProps> = ({ onOpenNewModal }) => {
  const {
    projectList,
    currentProject,
    openProject,
    duplicateProject,
    deleteProject,
    importProjectFromFile,
    refreshProjectList,
    isLoading
  } = useProjectStore();

  useEffect(() => {
    void refreshProjectList();
  }, [refreshProjectList]);

  const { currentUser, acquireCanvasLock } = useAuthStore();
  const { setActiveView, showNotification } = useUiStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<DashboardViewMode>(() =>
    readViewModePreference(PROJECTS_VIEW_MODE_STORAGE_KEY)
  );
  const [selectedGroupForParticipants, setSelectedGroupForParticipants] = useState<ProcessGroupSummary | null>(null);
  const [isParticipantsModalOpen, setIsParticipantsModalOpen] = useState(false);
  const [selectedGroupForEdit, setSelectedGroupForEdit] = useState<ProcessGroupSummary | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedGroupForShare, setSelectedGroupForShare] = useState<ProcessGroupSummary | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleChangeViewMode = (nextMode: DashboardViewMode) => {
    setViewMode(nextMode);
    writeViewModePreference(PROJECTS_VIEW_MODE_STORAGE_KEY, nextMode);
  };

  // El servidor ya devuelve solo los proyectos propios o asignados al usuario.
  const visibleProjects = currentUser ? projectList : [];

  const processGroups = groupProjectsByProcess(visibleProjects);

  const filteredGroups = processGroups.filter((g) => {
    const term = searchTerm.toLowerCase();
    const matchesGroup =
      g.documentTitle.toLowerCase().includes(term) ||
      g.documentCode.toLowerCase().includes(term) ||
      g.authorName.toLowerCase().includes(term) ||
      g.organizationUnit.toLowerCase().includes(term);

    const matchesAnyFile = g.versions.some((v) =>
      v.fileName.toLowerCase().includes(term) || v.version.toLowerCase().includes(term)
    );

    return matchesGroup || matchesAnyFile;
  });

  const handleOpen = async (fileName: string) => {
    const summary = projectList.find(p => p.fileName === fileName);
    // Acquire canvas lock and check assigned permissions
    const lockResult = await acquireCanvasLock(fileName, summary);
    if (!lockResult.allowed) {
      showNotification(lockResult.message || 'No tienes permisos asignados para acceder a este lienzo.', 'warning');
      return;
    }

    const ok = await openProject(fileName, { lockAlreadyResolved: true });
    if (ok) {
      if (hasUserModuleAccess(currentUser, 'CANVAS')) {
        setActiveView('CANVAS');
      } else if (hasUserModuleAccess(currentUser, 'VIEW_REPORT')) {
        setActiveView('REPORT');
      } else if (hasUserModuleAccess(currentUser, 'VIEW_FLOWCHART')) {
        setActiveView('FLOWCHART');
      } else if (hasUserModuleAccess(currentUser, 'VIEW_SIPOC')) {
        setActiveView('SIPOC');
      } else if (hasUserModuleAccess(currentUser, 'VIEW_RACI')) {
        setActiveView('RACI');
      }
      if (lockResult.message) {
        showNotification(lockResult.message, 'warning');
      } else {
        showNotification(`Proyecto ${fileName} cargado (${lockResult.permission})`, 'info');
      }
    }
  };

  const handleDuplicate = async (fileName: string) => {
    const perm = PermissionService.getUserPermissionForProject(currentUser, fileName);
    if (currentUser?.role !== 'ADMIN' && perm !== 'EDITOR') {
      showNotification('Permiso insuficiente. Solo el Administrador o editores pueden duplicar proyectos.', 'warning');
      return;
    }

    // El aviso con el código asignado lo muestra el store.
    await duplicateProject(fileName);
  };

  const handleDelete = async (fileName: string) => {
    const summary = projectList.find((p) => p.fileName === fileName);
    const isOwner = !!summary?.ownerUserId && summary.ownerUserId === currentUser?.id;
    if (currentUser?.role !== 'ADMIN' && !isOwner) {
      showNotification('Permiso insuficiente. Solo el Administrador o el propietario del proyecto pueden eliminarlo.', 'warning');
      return;
    }

    if (window.confirm(`¿Está seguro de eliminar el archivo "${fileName}" de la carpeta de proyectos?`)) {
      const ok = await deleteProject(fileName);
      if (ok) {
        showNotification(`Archivo ${fileName} eliminado`, 'info');
      }
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const result = await importProjectFromFile(file);
    if (result.success && result.fileName) {
      showNotification(`✅ Proyecto "${result.fileName}" importado con éxito`, 'success');
      // If desired, open the imported project immediately
      const ok = await openProject(result.fileName);
      if (ok) {
        if (hasUserModuleAccess(currentUser, 'CANVAS')) {
          setActiveView('CANVAS');
        } else if (hasUserModuleAccess(currentUser, 'VIEW_REPORT')) {
          setActiveView('REPORT');
        }
      }
    } else {
      showNotification(`❌ Error al importar: ${result.error || 'Archivo inválido'}`, 'error');
    }

    // Reset input so the same file can be selected again
    e.target.value = '';
  };

  return (
    <div
      className={`ps-touch flex-1 h-full overflow-y-auto bg-theme-bg pb-safe select-none transition-colors ${
        viewMode === 'list' ? 'p-3 sm:p-5 md:px-6 md:py-5' : 'p-3 sm:p-6 md:p-10'
      }`}
    >
      <div className={`max-w-7xl mx-auto ${viewMode === 'list' ? 'space-y-4' : 'space-y-4 sm:space-y-8'}`}>
        {/* Banner */}
        <div
          className={`flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl bg-theme-surface border border-theme-border shadow-xl ${
            viewMode === 'list' ? 'p-4 sm:px-5 sm:py-4' : 'p-4 sm:p-6'
          }`}
        >
          <div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-theme-text tracking-tight">
              Gestor de Proyectos de Procesos
            </h1>
            <p className="text-sm text-theme-text-muted mt-1 max-w-2xl">
              Modelado, visualización y auditoría de procesos
            </p>
          </div>

          {/* Móvil: acciones a ancho completo, "Nuevo Proyecto" como acción principal (PST-121) */}
          <div className="flex items-center flex-wrap gap-2.5">
            <button
              onClick={() => refreshProjectList()}
              className="p-2.5 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border transition-colors"
              title="Actualizar listado de archivos"
              aria-label="Actualizar listado de proyectos"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>

            {/* Hidden File Input for JSON import */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleFileInputChange}
            />

            {/* Import JSON button */}
            {currentUser && hasUserModuleAccess(currentUser, 'CREATE_PROJECTS') && (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 sm:flex-none justify-center flex items-center space-x-2 px-3.5 py-2.5 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-sm font-semibold transition-colors hover:border-emerald-500/50"
                title="Importar un archivo de proyecto .json"
              >
                <Upload className="w-4 h-4 text-emerald-400" />
                <span>Importar JSON</span>
              </button>
            )}

            {currentUser && hasUserModuleAccess(currentUser, 'CREATE_PROJECTS') && (
              <button
                onClick={onOpenNewModal}
                className="order-first sm:order-none basis-full sm:basis-auto justify-center flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#3B82F6] hover:brightness-110 text-white text-sm font-bold shadow-lg shadow-blue-500/20 transition-all hover:scale-[1.02]"
              >
                <Plus className="w-4 h-4" />
                <span>Nuevo Proyecto</span>
              </button>
            )}
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 flex-1 flex-wrap sm:flex-nowrap">
            <div className="relative flex-1 min-w-[200px] sm:max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-theme-text-muted" />
              <input
                type="search"
                placeholder="Buscar proyectos"
                aria-label="Buscar proyectos por título, código, autor o archivo"
                title="Buscar por título, código, autor o archivo"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 sm:py-2 bg-theme-surface border border-theme-border rounded-xl text-sm sm:text-xs text-theme-text placeholder-theme-text-muted focus:border-theme-accent outline-none"
              />
            </div>

            <ViewModeToggle
              mode={viewMode}
              onChange={handleChangeViewMode}
              ariaLabel="Modo de vista de proyectos"
            />
          </div>

          <div className="flex items-center space-x-2 text-xs text-theme-text-muted font-mono">
            <Layers className="w-3.5 h-3.5 text-theme-accent" />
            <span>
              {`${filteredGroups.length} proyecto${filteredGroups.length === 1 ? '' : 's'} disponible${filteredGroups.length === 1 ? '' : 's'}`}
            </span>
          </div>
        </div>

        {/* Project Grid */}
        {filteredGroups.length === 0 ? (
          <div className="p-12 text-center border-2 border-dashed border-theme-border rounded-2xl bg-theme-surface/50">
            <FolderGit2 className="w-12 h-12 text-theme-text-muted mx-auto mb-3" />
            <h3 className="text-base font-bold text-theme-text">
              {currentUser?.role === 'USER' ? 'No tienes lienzos de procesos asignados o creados' : 'No se encontraron proyectos'}
            </h3>
            <p className="text-xs text-theme-text-muted mt-1 max-w-md mx-auto">
              {currentUser?.role === 'USER'
                ? 'Puedes crear un nuevo proyecto propio con el botón inferior o solicitar al Administrador la asignación de lienzos existentes.'
                : 'Creá un nuevo proyecto o verificá los archivos JSON en tu almacenamiento.'}
            </p>
            {currentUser && hasUserModuleAccess(currentUser, 'CREATE_PROJECTS') && (
              <button
                onClick={onOpenNewModal}
                className="mt-4 px-4 py-2 rounded-lg bg-theme-accent text-white text-xs font-semibold hover:bg-theme-accent-hover inline-flex items-center space-x-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Crear Primer Proyecto</span>
              </button>
            )}
          </div>
        ) : viewMode === 'list' ? (
          <ProjectListView
            groups={filteredGroups}
            activeFileName={currentProject?.fileName}
            onOpen={handleOpen}
            onDuplicate={handleDuplicate}
            onDelete={handleDelete}
            onManageParticipants={(grp) => {
              setSelectedGroupForParticipants(grp);
              setIsParticipantsModalOpen(true);
            }}
            onEditMetadata={(grp) => {
              setSelectedGroupForEdit(grp);
              setIsEditModalOpen(true);
            }}
            onShareLink={(grp) => {
              setSelectedGroupForShare(grp);
              setIsShareModalOpen(true);
            }}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
            {filteredGroups.map((group) => (
              <ProjectCard
                key={group.groupKey}
                group={group}
                activeFileName={currentProject?.fileName}
                onOpen={handleOpen}
                onDuplicate={handleDuplicate}
                onDelete={handleDelete}
                onManageParticipants={(grp) => {
                  setSelectedGroupForParticipants(grp);
                  setIsParticipantsModalOpen(true);
                }}
                onEditMetadata={(grp) => {
                  setSelectedGroupForEdit(grp);
                  setIsEditModalOpen(true);
                }}
                onShareLink={(grp) => {
                  setSelectedGroupForShare(grp);
                  setIsShareModalOpen(true);
                }}
              />
            ))}
          </div>
        )}

        {/* Project Participants and Permissions Modal */}
        <ProjectParticipantsModal
          isOpen={isParticipantsModalOpen}
          onClose={() => {
            setIsParticipantsModalOpen(false);
            setSelectedGroupForParticipants(null);
          }}
          project={
            selectedGroupForParticipants
              ? {
                  fileName: selectedGroupForParticipants.latestVersion.fileName,
                  documentTitle: selectedGroupForParticipants.documentTitle,
                  documentCode: selectedGroupForParticipants.documentCode,
                  version: selectedGroupForParticipants.latestVersion.version,
                  authorName: selectedGroupForParticipants.authorName,
                  organizationUnit: selectedGroupForParticipants.organizationUnit,
                  createdByEmail: selectedGroupForParticipants.createdByEmail,
                  createdByUserId: selectedGroupForParticipants.createdByUserId
                }
              : null
          }
        />

        {/* Edit Project Metadata Modal */}
        <EditProjectModal
          isOpen={isEditModalOpen}
          onClose={() => {
            setIsEditModalOpen(false);
            setSelectedGroupForEdit(null);
          }}
          project={
            selectedGroupForEdit
              ? {
                  fileName: selectedGroupForEdit.latestVersion.fileName,
                  documentTitle: selectedGroupForEdit.documentTitle,
                  documentCode: selectedGroupForEdit.documentCode,
                  authorName: selectedGroupForEdit.authorName,
                  organizationUnit: selectedGroupForEdit.organizationUnit,
                  createdByEmail: selectedGroupForEdit.createdByEmail,
                  createdByUserId: selectedGroupForEdit.createdByUserId
                }
              : null
          }
        />

        {/* Share Public View-Only Link Modal */}
        <ShareProjectModal
          isOpen={isShareModalOpen}
          onClose={() => {
            setIsShareModalOpen(false);
            setSelectedGroupForShare(null);
          }}
          project={
            selectedGroupForShare
              ? {
                  fileName: selectedGroupForShare.latestVersion.fileName,
                  documentTitle: selectedGroupForShare.documentTitle,
                  documentCode: selectedGroupForShare.documentCode
                }
              : null
          }
        />
      </div>
    </div>
  );
};
