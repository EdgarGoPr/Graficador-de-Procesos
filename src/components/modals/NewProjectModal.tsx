import React, { useState, useEffect } from 'react';
import { useProjectStore } from '../../store/useProjectStore';
import { useOrgChartStore } from '../../store/useOrgChartStore';
import { useUiStore } from '../../store/useUiStore';
import { useAuthStore } from '../../store/useAuthStore';
import { MasterCatalogsService } from '../../services/masterCatalogsService';
import type { Iso9001Edition } from '../../types/project';
import { X, Plus, Shield, Building2, User, FileText, Wand2, Network } from 'lucide-react';

interface NewProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NewProjectModal: React.FC<NewProjectModalProps> = ({ isOpen, onClose }) => {
  const { createNewProject } = useProjectStore();
  const { orgChartList } = useOrgChartStore();
  const { setActiveView, showNotification, setTextToDiagramModalOpen } = useUiStore();
  const { currentUser } = useAuthStore();

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [orgUnit, setOrgUnit] = useState('');
  const [linkedOrgChartId, setLinkedOrgChartId] = useState('');
  const [iso9001Edition, setIso9001Edition] = useState<Iso9001Edition>('2015');
  const [openWizardAfter, setOpenWizardAfter] = useState(false);

  const catalogs = MasterCatalogsService.getCatalogsSync();

  useEffect(() => {
    if (isOpen) {
      if (currentUser?.fullName && !author) {
        setAuthor(currentUser.fullName);
      }
      if (currentUser?.organizationUnit && !orgUnit) {
        setOrgUnit(currentUser.organizationUnit);
      }
    }
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const fileName = await createNewProject(
      title.trim(),
      author.trim() || 'Analista de Procesos',
      orgUnit.trim() || 'Unidad Organizativa',
      iso9001Edition
    );

    if (linkedOrgChartId) {
      const store = useProjectStore.getState();
      if (store.currentProject) {
        store.setProjectData({ ...store.currentProject, linkedOrgChartId });
      }
    }

    showNotification(`Proyecto creado: ${fileName}`, 'success');
    setActiveView('CANVAS');
    onClose();
    if (openWizardAfter) {
      setTimeout(() => setTextToDiagramModalOpen(true), 150);
    }
    setTitle('');
    setAuthor('');
    setOrgUnit('');
    setLinkedOrgChartId('');
    setIso9001Edition('2015');
    setOpenWizardAfter(false);
  };

  return (
    <div className="ps-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 select-none animate-fadeIn">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Crear nuevo proyecto"
        className="ps-modal-panel ps-touch w-full max-w-lg bg-theme-surface border border-theme-border rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[calc(100dvh-2rem)] transition-colors"
      >
        {/* Header */}
        <div className="ps-modal-header px-6 py-4 bg-theme-surface-subtle border-b border-theme-border flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 rounded-lg bg-[#0284C7]/15 text-theme-accent">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-theme-text">Crear Nuevo Proyecto BPMN 2.0</h3>
              <p className="text-[11px] text-theme-text-muted">Conectado a los Catálogos Maestros (ABM)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg hover:bg-theme-surface-hover text-theme-text-muted hover:text-theme-text transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="ps-modal-body ps-modal-scroll p-6 space-y-4 text-xs overflow-y-auto flex-1 min-h-0">
          <div>
            <label className="flex items-center text-[11px] font-bold text-theme-text mb-1">
              <FileText className="w-3.5 h-3.5 mr-1.5 text-theme-accent" />
              Título Formal del Procedimiento *
            </label>
            <input
              type="text"
              required
              placeholder="Ej: Procedimiento de Recepción y Resolución de Reclamos"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-theme-surface-subtle border border-theme-border rounded-xl px-3 py-2 text-theme-text placeholder-theme-text-muted focus:border-theme-accent outline-none text-xs"
            />
          </div>

          <div>
            <label className="flex items-center text-[11px] font-bold text-theme-text mb-1">
              <User className="w-3.5 h-3.5 mr-1.5 text-[#3B82F6]" />
              Responsable / Autor del Modelado
            </label>
            <input
              type="text"
              placeholder="Nombre del responsable o autor"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              className="w-full bg-theme-surface-subtle border border-theme-border rounded-xl px-3 py-2 text-theme-text placeholder-theme-text-muted focus:border-[#3B82F6] outline-none text-xs"
            />
          </div>

          <div>
            <label className="flex items-center justify-between text-[11px] font-bold text-theme-text mb-1">
              <span className="flex items-center">
                <Building2 className="w-3.5 h-3.5 mr-1.5 text-[#F59E0B]" />
                Unidad Organizativa / Dependencia (Catálogo ABM)
              </span>
            </label>
            <input
              type="text"
              list="abm-org-units-new"
              placeholder="Selecciona del catálogo o escribe una unidad..."
              value={orgUnit}
              onChange={(e) => setOrgUnit(e.target.value)}
              className="w-full bg-theme-surface-subtle border border-theme-border rounded-xl px-3 py-2 text-theme-text placeholder-theme-text-muted focus:border-[#F59E0B] outline-none text-xs"
            />
            <datalist id="abm-org-units-new">
              {catalogs.orgUnits.map((u) => (
                <option key={u.id} value={u.name} />
              ))}
            </datalist>
          </div>

          {orgChartList.length > 0 && (
            <div>
              <label className="flex items-center text-[11px] font-bold text-theme-text mb-1">
                <Network className="w-3.5 h-3.5 mr-1.5 text-sky-400" />
                Organigrama de Referencia (Opcional)
              </label>
              <select
                value={linkedOrgChartId}
                onChange={(e) => setLinkedOrgChartId(e.target.value)}
                className="w-full bg-theme-surface-subtle border border-theme-border rounded-xl px-3 py-2 text-theme-text outline-none text-xs"
              >
                <option value="">Ninguno (proyecto independiente)</option>
                {orgChartList.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.code} — {o.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="new-project-iso-edition" className="flex items-center text-[11px] font-bold text-theme-text mb-1">
              <Shield className="w-3.5 h-3.5 mr-1.5 text-emerald-400" />
              Edición ISO 9001
            </label>
            <select
              id="new-project-iso-edition"
              value={iso9001Edition}
              onChange={(e) => setIso9001Edition(e.target.value as Iso9001Edition)}
              className="w-full bg-theme-surface-subtle border border-theme-border rounded-xl px-3 py-2 text-theme-text outline-none text-xs"
            >
              <option value="2015">ISO 9001:2015 (por defecto)</option>
              <option value="2026">ISO 9001:2026 (transición 2015–2029)</option>
            </select>
          </div>

          {/* Option to launch AI / Template Generator immediately */}
          <label className="flex items-center space-x-2.5 p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 cursor-pointer">
            <input
              type="checkbox"
              checked={openWizardAfter}
              onChange={(e) => setOpenWizardAfter(e.target.checked)}
              className="rounded border-theme-border text-theme-accent"
            />
            <Wand2 className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="text-[11px] text-theme-text font-medium">
              Abrir el <strong>Generador desde Texto / Plantillas</strong> al crear para armar el diagrama automáticamente
            </span>
          </label>
          </div>

          <div className="ps-modal-footer px-6 py-4 border-t border-theme-border bg-theme-surface-subtle flex items-center justify-end space-x-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-theme-surface hover:bg-theme-surface-hover border border-theme-border text-theme-text text-xs font-semibold transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex items-center space-x-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#3B82F6] hover:brightness-110 text-white text-xs font-bold shadow-lg shadow-blue-500/20 transition-transform active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Crear Proyecto</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
