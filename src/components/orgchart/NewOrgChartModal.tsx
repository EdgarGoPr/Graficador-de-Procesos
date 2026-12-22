import React, { useState } from 'react';
import { Building2, Network, Sparkles, X, Layers } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useOrgChartStore } from '../../store/useOrgChartStore';
import { useUiStore } from '../../store/useUiStore';
import { MasterCatalogsService } from '../../services/masterCatalogsService';
import { buildOrgChartTemplateNodes } from '../../services/orgChartLayout';

interface NewOrgChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: () => void;
}

export const NewOrgChartModal: React.FC<NewOrgChartModalProps> = ({ isOpen, onClose, onCreated }) => {
  const { currentUser } = useAuthStore();
  const { createOrgChart } = useOrgChartStore();
  const { setActiveView, showNotification } = useUiStore();

  const [title, setTitle] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [scopeUnit, setScopeUnit] = useState('');
  const [template, setTemplate] = useState<'company' | 'standard' | 'catalog' | 'blank'>('company');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const catalogUnits = MasterCatalogsService.getCatalogsSync().orgUnits.filter((u) => u.isActive !== false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showNotification('Ingresá un título para el organigrama.', 'warning');
      return;
    }
    setIsSubmitting(true);
    // A12: nunca usar el ámbito (scopeUnit) como nombre de la unidad raíz
    const defaultRootLabel =
      template === 'company'
        ? 'Gerencia General'
        : template === 'standard'
          ? 'Dirección General'
          : title.trim() || 'Dirección General';
    const nodes = buildOrgChartTemplateNodes(
      template,
      catalogUnits,
      defaultRootLabel
    );
    const created = await createOrgChart({
      title: title.trim(),
      organizationName: organizationName.trim() || currentUser?.organizationUnit || 'Organización',
      scopeUnit: scopeUnit.trim() || title.trim(),
      layoutDirection: 'TB',
      version: '1.0',
      status: 'DRAFT',
      authorName: currentUser?.fullName || 'Analista',
      nodes
    });
    setIsSubmitting(false);

    if (created) {
      setTitle('');
      setOrganizationName('');
      setScopeUnit('');
      onClose();
      setActiveView('ORG_EDITOR');
      onCreated?.();
      showNotification(`Organigrama ${created.code} creado.`, 'success');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn ps-modal-overlay">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Nuevo Organigrama"
        className="bg-theme-surface border border-theme-border rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[calc(100dvh-2rem)] ps-modal-panel ps-touch"
      >
        <div className="px-6 py-4 border-b border-theme-border bg-theme-surface-subtle flex items-center justify-between shrink-0 ps-modal-header">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-xl bg-theme-accent/15 border border-theme-accent/30 text-theme-accent">
              <Network className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-theme-text">Nuevo Organigrama</h2>
              <p className="text-xs text-theme-text-muted">Estructura jerárquica independiente de proyectos</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-1.5 rounded-lg text-theme-text-muted hover:text-theme-text hover:bg-theme-surface cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-6 space-y-4 overflow-y-auto ps-modal-body ps-modal-scroll">
            <div>
              <label htmlFor="new-org-title" className="text-xs font-mono font-bold text-theme-text-muted uppercase block mb-1.5">
                Título del Organigrama *
              </label>
              <input
                id="new-org-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej: Dirección General de Administración"
                className="w-full px-3.5 py-2.5 rounded-xl bg-theme-surface-subtle border border-theme-border text-sm text-theme-text focus:outline-none focus:border-theme-accent"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-org-entity" className="text-xs font-mono font-bold text-theme-text-muted uppercase block mb-1.5">
                  Organización / Entidad
                </label>
                <input
                  id="new-org-entity"
                  type="text"
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="Ej: Ministerio / Empresa"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-theme-surface-subtle border border-theme-border text-sm text-theme-text focus:outline-none focus:border-theme-accent"
                />
              </div>
              <div>
                <label htmlFor="new-org-scope" className="text-xs font-mono font-bold text-theme-text-muted uppercase block mb-1.5">
                  Oficina / Ámbito
                </label>
                <input
                  id="new-org-scope"
                  type="text"
                  value={scopeUnit}
                  onChange={(e) => setScopeUnit(e.target.value)}
                  placeholder="Ej: Secretaría Administrativa"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-theme-surface-subtle border border-theme-border text-sm text-theme-text focus:outline-none focus:border-theme-accent"
                />
              </div>
            </div>

            <div>
              <span className="text-xs font-mono font-bold text-theme-text-muted uppercase block mb-2">
                Estructura inicial
              </span>
              <div className="space-y-2">
                <label
                  className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                    template === 'company'
                      ? 'bg-theme-accent/10 border-theme-accent/50'
                      : 'bg-theme-surface-subtle border-theme-border hover:border-theme-accent/30'
                  }`}
                >
                  <input
                    type="radio"
                    name="orgTemplate"
                    checked={template === 'company'}
                    onChange={() => setTemplate('company')}
                    className="mt-1"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-theme-text flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-theme-accent" />
                      <span>Plantilla de Empresa</span>
                    </div>
                    <p className="text-[11px] text-theme-text-muted mt-0.5">
                      Gerencia general, asesoría Staff, Comercial, Administración/Finanzas y Operaciones.
                    </p>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                    template === 'standard'
                      ? 'bg-theme-accent/10 border-theme-accent/50'
                      : 'bg-theme-surface-subtle border-theme-border hover:border-theme-accent/30'
                  }`}
                >
                  <input
                    type="radio"
                    name="orgTemplate"
                    checked={template === 'standard'}
                    onChange={() => setTemplate('standard')}
                    className="mt-1"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-theme-text flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-sky-400" />
                      <span>Plantilla de Organismo Público</span>
                    </div>
                    <p className="text-[11px] text-theme-text-muted mt-0.5">
                      Dirección general, asesoría Staff, Mesa de Entradas, Administración y Operaciones/Despacho.
                    </p>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                    template === 'catalog'
                      ? 'bg-theme-accent/10 border-theme-accent/50'
                      : 'bg-theme-surface-subtle border-theme-border hover:border-theme-accent/30'
                  } ${catalogUnits.length === 0 ? 'opacity-50 pointer-events-none' : ''}`}
                >
                  <input
                    type="radio"
                    name="orgTemplate"
                    checked={template === 'catalog'}
                    disabled={catalogUnits.length === 0}
                    onChange={() => setTemplate('catalog')}
                    className="mt-1"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-theme-text flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Importar desde Catálogo de Unidades ({catalogUnits.length})</span>
                    </div>
                    <p className="text-[11px] text-theme-text-muted mt-0.5">
                      Copia inicial desacoplada con las unidades activas de Catálogos ABM.
                    </p>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                    template === 'blank'
                      ? 'bg-theme-accent/10 border-theme-accent/50'
                      : 'bg-theme-surface-subtle border-theme-border hover:border-theme-accent/30'
                  }`}
                >
                  <input
                    type="radio"
                    name="orgTemplate"
                    checked={template === 'blank'}
                    onChange={() => setTemplate('blank')}
                    className="mt-1"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-theme-text flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-amber-400" />
                      <span>En blanco (nodo raíz único)</span>
                    </div>
                    <p className="text-[11px] text-theme-text-muted mt-0.5">
                      Arranca con una sola unidad principal para armar el árbol desde cero.
                    </p>
                  </div>
                </label>
              </div>
            </div>
          </div>

          <div className="px-6 py-4 border-t border-theme-border bg-theme-surface-subtle flex items-center justify-end gap-2 shrink-0 ps-modal-footer">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-theme-surface hover:bg-theme-surface-hover text-theme-text text-xs font-semibold border border-theme-border cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#3B82F6] hover:brightness-110 text-white text-xs font-bold shadow-md shadow-blue-500/25 disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'Creando...' : 'Crear Organigrama'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
