import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useProjectStore } from '../../store/useProjectStore';
import { useOrgChartStore } from '../../store/useOrgChartStore';
import { useUiStore } from '../../store/useUiStore';
import { useAuthStore } from '../../store/useAuthStore';
import { StorageService } from '../../services/storageService';
import { AuditLoggerService } from '../../services/auditLoggerService';
import { isProcessReadOnly, resolveIso9001Edition, syncIso9001LegalBasis } from '../../services/processVersionManager';
import type { Iso9001Edition, ProjectEdgeStyle } from '../../types/project';
import {
  applyEdgeStyleToProject,
  edgeStyleToRoutingMode,
  countEdgeStyleExceptions,
  resolveProjectDefaultRoutingMode,
  routingModeToEdgeStyle
} from '../../utils/edgeControlPoints';
import { ApplyEdgeStyleConfirmModal } from './ApplyEdgeStyleConfirmModal';
import {
  X,
  Pencil,
  FileText,
  User,
  Building2,
  Hash,
  Target,
  Save,
  Network
} from 'lucide-react';

export interface ProjectForEdit {
  fileName: string;
  documentTitle?: string;
  documentCode?: string;
  authorName?: string;
  organizationUnit?: string;
  processObjective?: string;
  createdByEmail?: string;
  createdByUserId?: string;
}

interface EditProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectForEdit | null;
}

export const EditProjectModal: React.FC<EditProjectModalProps> = ({
  isOpen,
  onClose,
  project
}) => {
  const { currentProject, refreshProjectList, projectList } = useProjectStore();
  const { orgChartList } = useOrgChartStore();
  const { showNotification } = useUiStore();
  const { currentUser } = useAuthStore();

  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [author, setAuthor] = useState('');
  const [orgUnit, setOrgUnit] = useState('');
  const [objective, setObjective] = useState('');
  const [linkedOrgChartId, setLinkedOrgChartId] = useState('');
  const [iso9001Edition, setIso9001Edition] = useState<Iso9001Edition>('2015');
  const [edgeStyle, setEdgeStyle] = useState<ProjectEdgeStyle>('orthogonal');
  const [isApplyAllConfirmOpen, setIsApplyAllConfirmOpen] = useState(false);
  const [exceptionsCount, setExceptionsCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLockedProject, setIsLockedProject] = useState(false);

  useEffect(() => {
    if (isOpen && project) {
      setTitle(project.documentTitle || '');
      setCode(project.documentCode || '');
      setAuthor(project.authorName || '');
      setOrgUnit(project.organizationUnit || '');
      setObjective(project.processObjective || '');
      setLinkedOrgChartId('');
      setEdgeStyle('curved');
      setExceptionsCount(0);
      setIsLockedProject(false);

      // Load full project to ensure full objective is populated
      setIsLoading(true);
      StorageService.loadProject(project.fileName)
        .then((fullProj) => {
          if (fullProj?.documentControl) {
            setTitle(fullProj.documentControl.documentTitle || '');
            setCode(fullProj.documentControl.documentCode || '');
            setAuthor(fullProj.documentControl.authorName || '');
            setOrgUnit(fullProj.documentControl.organizationUnit || '');
            setObjective(fullProj.documentControl.processObjective || '');
          }
          setLinkedOrgChartId(fullProj?.linkedOrgChartId || '');
          setIso9001Edition(resolveIso9001Edition(fullProj));
          const resolvedMode = resolveProjectDefaultRoutingMode(fullProj);
          setEdgeStyle(routingModeToEdgeStyle(resolvedMode));
          setExceptionsCount(fullProj ? countEdgeStyleExceptions(fullProj) : 0);
          setIsLockedProject(isProcessReadOnly(fullProj));
        })
        .catch((err) => {
          console.warn('Error al cargar datos completos del proyecto para edición:', err);
        })
        .finally(() => {
          setIsLoading(false);
        });
    }
  }, [isOpen, project?.fileName]);

  if (!isOpen || !project) return null;

  // El código documental es único entre proyectos: aviso inmediato (el servidor lo vuelve a validar).
  const editedProjectId = projectList.find((p) => p.fileName === project.fileName)?.projectId;
  const trimmedCode = code.trim();
  const codeOwner = trimmedCode
    ? projectList.find(
        (p) =>
          p.documentCode.trim().toUpperCase() === trimmedCode.toUpperCase() &&
          (p.projectId ? p.projectId !== editedProjectId : p.fileName !== project.fileName)
      )
    : undefined;
  const codeError = !trimmedCode
    ? 'El código documental no puede quedar vacío.'
    : codeOwner
    ? `El código ${trimmedCode} ya pertenece al proyecto «${codeOwner.documentTitle}». Elegí otro código.`
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !project || isLockedProject) return;
    if (codeError) {
      showNotification(codeError, 'warning');
      return;
    }

    setIsSaving(true);
    try {
      const fullProject = await StorageService.loadProject(project.fileName);
      if (!fullProject) {
        showNotification('No se pudo encontrar el archivo del proyecto para guardar cambios.', 'error');
        setIsSaving(false);
        return;
      }
      if (isProcessReadOnly(fullProject)) {
        setIsLockedProject(true);
        showNotification('Este proceso está Aprobado, Vigente o Congelado (solo lectura). Creá una nueva revisión desde el Manual.', 'warning');
        setIsSaving(false);
        return;
      }

      const now = new Date().toISOString();

      // Update document control fields
      fullProject.documentControl.documentTitle = title.trim();
      fullProject.documentControl.documentCode = code.trim() || fullProject.documentControl.documentCode;
      fullProject.documentControl.authorName = author.trim() || fullProject.documentControl.authorName;
      fullProject.documentControl.organizationUnit = orgUnit.trim() || fullProject.documentControl.organizationUnit;
      fullProject.documentControl.processObjective = objective.trim() || fullProject.documentControl.processObjective;
      fullProject.documentControl.iso9001Edition = iso9001Edition;
      fullProject.documentControl.legalNormativeBasis = syncIso9001LegalBasis(
        fullProject.documentControl.legalNormativeBasis,
        iso9001Edition
      );
      fullProject.documentControl.updatedAt = now;
      fullProject.edgeStyle = edgeStyle;
      fullProject.defaultRoutingMode = edgeStyleToRoutingMode(edgeStyle);
      if (linkedOrgChartId) {
        fullProject.linkedOrgChartId = linkedOrgChartId;
      } else {
        delete fullProject.linkedOrgChartId;
      }

      // Synchronize primary pool title and organization
      if (fullProject.pools && fullProject.pools.length > 0) {
        fullProject.pools[0].name = title.trim();
        fullProject.pools[0].organization = orgUnit.trim() || fullProject.pools[0].organization;
      }

      // Add revision history entry
      if (!fullProject.documentControl.revisionHistory) {
        fullProject.documentControl.revisionHistory = [];
      }
      fullProject.documentControl.revisionHistory.push({
        revisionDate: now,
        version: fullProject.documentControl.version,
        author: author.trim() || currentUser?.fullName || 'Analista de Procesos',
        changeDescription: 'Modificación de metadatos de ficha del proyecto'
      });

      // Save project to storage
      await StorageService.saveProject(fullProject);

      // If this is the active project loaded in the canvas, update reactive state
      if (currentProject && currentProject.fileName === project.fileName) {
        useProjectStore.setState({ currentProject: fullProject });
      }

      // Refresh dashboard list
      await refreshProjectList();

      // Audit log
      if (currentUser) {
        await AuditLoggerService.log(
          'PROJECT_METADATA_UPDATED',
          currentUser,
          project.fileName,
          {
            updatedTitle: title.trim(),
            updatedCode: code.trim(),
            updatedAuthor: author.trim(),
            updatedOrgUnit: orgUnit.trim()
          }
        );
      }

      showNotification('✅ Ficha del proyecto actualizada exitosamente', 'success');
      onClose();
    } catch (err: any) {
      console.error('Error al guardar metadatos de proyecto:', err);
      showNotification(err?.message ? `Error al guardar: ${err.message}` : 'Error al guardar los cambios.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return createPortal(
    <div className="ps-modal-overlay fixed inset-0 z-[90] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 overflow-y-auto animate-fadeIn select-none">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Editar ficha del proyecto"
        className="ps-modal-panel ps-touch w-full max-w-lg border border-theme-border rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[calc(100dvh-2rem)] my-auto"
        style={{ backgroundColor: 'var(--theme-surface)' }}
      >
        {/* Header */}
        <div className="ps-modal-header px-6 py-4 bg-theme-surface-subtle border-b border-theme-border flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-xl bg-theme-accent/15 border border-theme-accent/30 text-theme-accent">
              <Pencil className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-theme-text">Editar Ficha del Proyecto</h3>
              <p className="text-xs text-theme-text-muted mt-0.5 font-mono truncate max-w-[55vw] sm:max-w-xs">
                {project.fileName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg hover:bg-theme-surface-hover text-theme-text-muted hover:text-theme-text transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="ps-modal-body p-6 space-y-4 overflow-y-auto flex-1 text-xs">
          {isLockedProject && (
            <div className="p-3 rounded-xl bg-sky-500/15 border border-sky-500/40 text-sky-200 text-[11px]">
              <strong>Solo lectura:</strong> este proceso está Aprobado, Vigente o Congelado y no se puede modificar. Creá una nueva revisión desde el Manual para editarlo.
            </div>
          )}
          {/* Document Title */}
          <div>
            <label className="flex items-center text-[11px] font-bold text-theme-text mb-1">
              <FileText className="w-3.5 h-3.5 mr-1.5 text-theme-accent" />
              Título Formal del Procedimiento *
            </label>
            <input
              type="text"
              required
              disabled={isLoading || isSaving || isLockedProject}
              placeholder="Título del procedimiento o proceso"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-theme-surface-subtle border border-theme-border rounded-xl px-3 py-2 text-theme-text placeholder-theme-text-muted focus:border-theme-accent outline-none text-xs font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Document Code */}
            <div>
              <label className="flex items-center text-[11px] font-bold text-theme-text mb-1">
                <Hash className="w-3.5 h-3.5 mr-1.5 text-sky-400" />
                Código Documental (ISO 9001)
              </label>
              <input
                type="text"
                disabled={isLoading || isSaving}
                placeholder="Ej. PRC-9413"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                aria-invalid={!!codeError}
                className={`w-full bg-theme-surface-subtle border rounded-xl px-3 py-2 text-theme-text placeholder-theme-text-muted outline-none text-xs font-mono font-semibold ${
                  codeError ? 'border-red-500/70 focus:border-red-400' : 'border-theme-border focus:border-sky-400'
                }`}
              />
              {codeError && !isLoading && (
                <p className="mt-1 text-[11px] text-red-400 font-medium">{codeError}</p>
              )}
              {!codeError && (
                <p className="mt-1 text-[10px] text-theme-text-muted">
                  Si lo cambiás, se actualiza en todas las versiones de este proyecto.
                </p>
              )}
            </div>

            {/* Author Name */}
            <div>
              <label className="flex items-center text-[11px] font-bold text-theme-text mb-1">
                <User className="w-3.5 h-3.5 mr-1.5 text-amber-400" />
                Responsable / Autor
              </label>
              <input
                type="text"
                disabled={isLoading || isSaving}
                placeholder="Nombre del responsable"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className="w-full bg-theme-surface-subtle border border-theme-border rounded-xl px-3 py-2 text-theme-text placeholder-theme-text-muted focus:border-amber-400 outline-none text-xs font-medium"
              />
            </div>
          </div>

          {/* Organization Unit */}
          <div>
            <label className="flex items-center text-[11px] font-bold text-theme-text mb-1">
              <Building2 className="w-3.5 h-3.5 mr-1.5 text-emerald-400" />
              Unidad Organizativa / Dependencia
            </label>
            <input
              type="text"
              disabled={isLoading || isSaving}
              placeholder="Área, dirección o dependencia"
              value={orgUnit}
              onChange={(e) => setOrgUnit(e.target.value)}
              className="w-full bg-theme-surface-subtle border border-theme-border rounded-xl px-3 py-2 text-theme-text placeholder-theme-text-muted focus:border-emerald-400 outline-none text-xs font-medium"
            />
          </div>

          {/* Optional Org Chart Link */}
          <div>
            <label className="flex items-center text-[11px] font-bold text-theme-text mb-1">
              <Network className="w-3.5 h-3.5 mr-1.5 text-sky-400" />
              Organigrama de Referencia (Opcional)
            </label>
            <select
              disabled={isLoading || isSaving}
              value={linkedOrgChartId}
              onChange={(e) => setLinkedOrgChartId(e.target.value)}
              className="w-full bg-theme-surface-subtle border border-theme-border rounded-xl px-3 py-2 text-theme-text outline-none text-xs font-medium focus:border-sky-400"
            >
              <option value="">Ninguno (proyecto independiente)</option>
              {orgChartList.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.code} — {o.title}
                </option>
              ))}
            </select>
          </div>

          {/* Default Edge Style */}
          <div>
            <label htmlFor="edit-project-iso-edition" className="flex items-center text-[11px] font-bold text-theme-text mb-1">
              Edición ISO 9001 del Proyecto
            </label>
            <select
              id="edit-project-iso-edition"
              disabled={isLoading || isSaving || isLockedProject}
              value={iso9001Edition}
              onChange={(e) => setIso9001Edition(e.target.value as Iso9001Edition)}
              className="w-full bg-theme-surface-subtle border border-theme-border rounded-xl px-3 py-2 text-theme-text outline-none text-xs font-medium focus:border-sky-400"
            >
              <option value="2015">ISO 9001:2015 (por defecto)</option>
              <option value="2026">ISO 9001:2026 (transición 2015–2029)</option>
            </select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="flex items-center text-[11px] font-bold text-theme-text">
                Estilo predeterminado de conectores
              </label>
              <button
                type="button"
                disabled={isLoading || isSaving}
                onClick={() => setIsApplyAllConfirmOpen(true)}
                className="text-[11px] font-semibold text-sky-400 hover:underline cursor-pointer disabled:opacity-50"
              >
                Aplicar estilo a todos los conectores
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {([
                { value: 'curved' as const, label: 'Curvo' },
                { value: 'orthogonal' as const, label: 'Ortogonal (BPMN)' }
              ]).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  disabled={isLoading || isSaving}
                  onClick={() => setEdgeStyle(opt.value)}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                    edgeStyle === opt.value
                      ? 'bg-sky-500/15 border-sky-500 text-sky-400'
                      : 'bg-theme-surface-subtle border-theme-border text-theme-text-muted hover:text-theme-text'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-theme-text-muted">
              Afecta a los conectores que heredan del proyecto. Los conectores con excepción propia la conservan salvo que apliques a todos.
            </p>
          </div>

          {/* Process Objective */}
          <div>
            <label className="flex items-center text-[11px] font-bold text-theme-text mb-1">
              <Target className="w-3.5 h-3.5 mr-1.5 text-purple-400" />
              Objetivo y Alcance del Proceso
            </label>
            <textarea
              rows={3}
              disabled={isLoading || isSaving}
              placeholder="Describe el objetivo y alcance operativo del proceso..."
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              className="w-full bg-theme-surface-subtle border border-theme-border rounded-xl px-3 py-2 text-theme-text placeholder-theme-text-muted focus:border-purple-400 outline-none text-xs font-medium resize-none"
            />
          </div>

          {/* Actions */}
          <div className="ps-modal-footer pt-3 border-t border-theme-border flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 rounded-xl bg-theme-surface hover:bg-theme-surface-hover border border-theme-border text-xs font-bold text-theme-text transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving || !title.trim() || isLockedProject}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-theme-accent to-blue-600 hover:brightness-110 text-white text-xs font-bold transition-all shadow-md shadow-blue-500/20 flex items-center space-x-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Guardando...' : 'Guardar Cambios'}</span>
            </button>
          </div>
        </form>
      </div>

      <ApplyEdgeStyleConfirmModal
        isOpen={isApplyAllConfirmOpen}
        targetStyle={edgeStyle}
        exceptionsCount={exceptionsCount}
        onCancel={() => setIsApplyAllConfirmOpen(false)}
        onConfirm={async () => {
          setIsApplyAllConfirmOpen(false);
          if (currentProject && currentProject.fileName === project.fileName) {
            useProjectStore.getState().applyEdgeStyleToAll(edgeStyle);
            setExceptionsCount(0);
            showNotification('✅ Estilo aplicado a todos los conectores (podés revertirlo con Deshacer).', 'success');
            return;
          }
          setIsSaving(true);
          try {
            const loaded = await StorageService.loadProject(project.fileName);
            if (loaded) {
              const updated = applyEdgeStyleToProject(loaded, edgeStyle);
              await StorageService.saveProject(updated);
              setExceptionsCount(0);
              showNotification('✅ Estilo aplicado y guardado en todos los conectores del proyecto.', 'success');
            }
          } catch (err: any) {
            showNotification(err?.message || 'Error al aplicar estilo a los conectores.', 'error');
          } finally {
            setIsSaving(false);
          }
        }}
      />
    </div>,
    document.body
  );
};
