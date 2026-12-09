import React, { useMemo, useState } from 'react';
import {
  Building2,
  ExternalLink,
  GitFork,
  Plus,
  ShieldCheck,
  Trash2,
  X
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useOrgChartStore } from '../../store/useOrgChartStore';
import { useProjectStore } from '../../store/useProjectStore';
import { useUiStore } from '../../store/useUiStore';
import { getDescendantIds } from '../../services/orgChartLayout';
import type { OrgChartStatus, OrgUnitKind } from '../../types/orgChart';

interface OrgChartPropertiesPanelProps {
  onCloseMobile?: () => void;
}

const UNIT_KINDS: { value: OrgUnitKind; label: string }[] = [
  { value: 'EXECUTIVE', label: 'Dirección / Conducción' },
  { value: 'MANAGEMENT', label: 'Gerencia / Subsecretaría' },
  { value: 'DEPARTMENT', label: 'Área / Departamento' },
  { value: 'OFFICE', label: 'Oficina / Sección' },
  { value: 'POSITION', label: 'Puesto / Cargo' },
  { value: 'STAFF', label: 'Asesoría / Staff (lateral)' }
];

const COLORS = ['#0284C7', '#10B981', '#8B5CF6', '#F59E0B', '#EC4899', '#06B6D4', '#64748B'];

export const OrgChartPropertiesPanel: React.FC<OrgChartPropertiesPanelProps> = ({ onCloseMobile }) => {
  const {
    currentOrgChart,
    currentPermission,
    selectedNodeId,
    orgChartList,
    linkedProjects,
    setCurrentOrgChart,
    openOrgChart,
    addUnitNode,
    updateUnitNode,
    reparentUnitNode,
    deleteUnitSubtree
  } = useOrgChartStore();
  const { openProject } = useProjectStore();
  const { acquireCanvasLock, currentUser } = useAuthStore();
  const { setActiveView, showNotification } = useUiStore();

  const [activeTab, setActiveTab] = useState<'UNIT' | 'CHART' | 'PROCESSES'>('UNIT');

  const selectedNode = useMemo(
    () => currentOrgChart?.nodes.find((n) => n.id === selectedNodeId) || null,
    [currentOrgChart, selectedNodeId]
  );

  const validParents = useMemo(() => {
    if (!currentOrgChart || !selectedNode) return [];
    const descendants = getDescendantIds(currentOrgChart.nodes, selectedNode.id);
    return currentOrgChart.nodes.filter((n) => n.id !== selectedNode.id && !descendants.has(n.id));
  }, [currentOrgChart, selectedNode]);

  const linkedForSelected = useMemo(() => {
    if (!selectedNode) return [];
    return linkedProjects.filter((p) => p.linkedLanes.some((l) => l.orgNodeId === selectedNode.id));
  }, [linkedProjects, selectedNode]);

  if (!currentOrgChart) return null;
  const canEdit = currentPermission === 'EDITOR';

  const handleOpenLinkedProject = async (fileName: string) => {
    const summary = useProjectStore.getState().projectList.find((p) => p.fileName === fileName);
    const lock = await acquireCanvasLock(fileName, summary);
    if (!lock.allowed) {
      showNotification(lock.message || 'No tenés permiso para abrir este proyecto.', 'warning');
      return;
    }
    const ok = await openProject(fileName);
    if (ok) {
      setActiveView('CANVAS');
      onCloseMobile?.();
    }
  };

  const handleDeleteNode = () => {
    if (!selectedNode || !canEdit) return;
    const hasChildren = currentOrgChart.nodes.some((n) => n.parentId === selectedNode.id);
    if (hasChildren && !window.confirm(`"${selectedNode.name}" tiene unidades dependientes. ¿Eliminar toda la rama?`)) {
      return;
    }
    deleteUnitSubtree(selectedNode.id);
  };

  return (
    <div className="flex flex-col h-full bg-theme-surface border-l border-theme-border select-text">
      {/* Tabs */}
      <div className="px-3 py-2 border-b border-theme-border bg-theme-surface-subtle flex items-center justify-between gap-1 shrink-0">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('UNIT')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              activeTab === 'UNIT'
                ? 'bg-theme-accent/20 text-theme-accent border border-theme-accent/40'
                : 'text-theme-text-muted hover:text-theme-text'
            }`}
          >
            Unidad
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('CHART')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              activeTab === 'CHART'
                ? 'bg-theme-accent/20 text-theme-accent border border-theme-accent/40'
                : 'text-theme-text-muted hover:text-theme-text'
            }`}
          >
            Ficha
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('PROCESSES')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1 ${
              activeTab === 'PROCESSES'
                ? 'bg-theme-accent/20 text-theme-accent border border-theme-accent/40'
                : 'text-theme-text-muted hover:text-theme-text'
            }`}
          >
            <span>Procesos</span>
            {linkedProjects.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-mono">
                {linkedProjects.length}
              </span>
            )}
          </button>
        </div>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Cerrar panel"
            className="p-1.5 rounded-lg text-theme-text-muted hover:text-theme-text cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {activeTab === 'UNIT' && (
          <>
            {!selectedNode ? (
              <div className="py-10 text-center space-y-2 text-xs text-theme-text-muted">
                <Building2 className="w-7 h-7 mx-auto opacity-50" />
                <p>Seleccioná una unidad o cargo del diagrama para ver o editar sus propiedades.</p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {/* Quick tree actions */}
                {canEdit && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => addUnitNode(selectedNode.id, 'DEPARTMENT', false)}
                      className="flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-theme-accent/15 hover:bg-theme-accent/25 text-theme-accent border border-theme-accent/40 text-xs font-bold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Subordinado</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => addUnitNode(selectedNode.id, 'STAFF', true)}
                      className="flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 text-purple-400 border border-purple-500/40 text-xs font-bold cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Staff / Asesor</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => addUnitNode(selectedNode.parentId, selectedNode.unitKind, false)}
                      className="flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Par (mismo nivel)</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteNode}
                      className="flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                )}

                <div>
                  <label className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                    Nombre de Oficina / Unidad *
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={selectedNode.name}
                    onChange={(e) => updateUnitNode(selectedNode.id, { name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                      Código
                    </label>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={selectedNode.code}
                      onChange={(e) => updateUnitNode(selectedNode.id, { code: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs font-mono text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                      Dotación
                    </label>
                    <input
                      type="number"
                      min={0}
                      disabled={!canEdit}
                      value={selectedNode.headcount ?? ''}
                      onChange={(e) =>
                        updateUnitNode(selectedNode.id, {
                          headcount: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value))
                        })
                      }
                      placeholder="Ej: 6"
                      className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs font-mono text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                    Tipo de Unidad
                  </label>
                  <select
                    disabled={!canEdit}
                    value={selectedNode.unitKind}
                    onChange={(e) => {
                      const unitKind = e.target.value as OrgUnitKind;
                      updateUnitNode(selectedNode.id, {
                        unitKind,
                        isStaff: unitKind === 'STAFF'
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                  >
                    {UNIT_KINDS.map((k) => (
                      <option key={k.value} value={k.value}>
                        {k.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                    Cargo / Rol Formal
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={selectedNode.roleTitle || ''}
                    onChange={(e) => updateUnitNode(selectedNode.id, { roleTitle: e.target.value })}
                    placeholder="Ej: Director Legal / Jefe de Mesa"
                    className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                    Titular / Responsable
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={selectedNode.holderName || ''}
                    onChange={(e) => updateUnitNode(selectedNode.id, { holderName: e.target.value })}
                    placeholder="Nombre del responsable (opcional)"
                    className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                    Depende jerárquicamente de
                  </label>
                  <select
                    disabled={!canEdit}
                    value={selectedNode.parentId || ''}
                    onChange={(e) => reparentUnitNode(selectedNode.id, e.target.value || null)}
                    className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                  >
                    <option value="">(Nivel raíz / sin superior)</option>
                    {validParents.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1.5">
                    Color identificador
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        disabled={!canEdit}
                        onClick={() => updateUnitNode(selectedNode.id, { colorHex: hex })}
                        style={{ backgroundColor: hex }}
                        className={`w-6 h-6 rounded-lg border-2 cursor-pointer ${
                          selectedNode.colorHex === hex ? 'border-white scale-110' : 'border-transparent opacity-80'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                    Funciones / Descripción
                  </label>
                  <textarea
                    rows={3}
                    disabled={!canEdit}
                    value={selectedNode.description || ''}
                    onChange={(e) => updateUnitNode(selectedNode.id, { description: e.target.value })}
                    placeholder="Misión, funciones o alcance de esta oficina..."
                    className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                    Sub-organigrama de detalle (opcional)
                  </label>
                  <select
                    disabled={!canEdit}
                    value={selectedNode.linkedOrgChartId || ''}
                    onChange={(e) =>
                      updateUnitNode(selectedNode.id, { linkedOrgChartId: e.target.value || undefined })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                  >
                    <option value="">Ninguno</option>
                    {orgChartList
                      .filter((o) => o.id !== currentOrgChart.id)
                      .map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.code} — {o.title}
                        </option>
                      ))}
                  </select>
                  {selectedNode.linkedOrgChartId && (
                    <button
                      type="button"
                      onClick={() => openOrgChart(selectedNode.linkedOrgChartId!)}
                      className="mt-1.5 w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-400 border border-sky-500/30 text-xs font-bold cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Ir al sub-organigrama</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'CHART' && (
          <div className="space-y-3.5">
            <div>
              <label className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                Título del Organigrama *
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={currentOrgChart.title}
                onChange={(e) => setCurrentOrgChart({ ...currentOrgChart, title: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                  Código
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={currentOrgChart.code}
                  onChange={(e) => setCurrentOrgChart({ ...currentOrgChart, code: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs font-mono text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                />
              </div>
              <div>
                <label className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                  Versión
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={currentOrgChart.version}
                  onChange={(e) => setCurrentOrgChart({ ...currentOrgChart, version: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs font-mono text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                Organización
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={currentOrgChart.organizationName}
                onChange={(e) => setCurrentOrgChart({ ...currentOrgChart, organizationName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
              />
            </div>

            <div>
              <label className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                Oficina / Ámbito
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={currentOrgChart.scopeUnit}
                onChange={(e) => setCurrentOrgChart({ ...currentOrgChart, scopeUnit: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
              />
            </div>

            <div>
              <label className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                Estado
              </label>
              <select
                disabled={!canEdit}
                value={currentOrgChart.status}
                onChange={(e) =>
                  setCurrentOrgChart({ ...currentOrgChart, status: e.target.value as OrgChartStatus })
                }
                className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
              >
                <option value="DRAFT">Borrador</option>
                <option value="IN_REVIEW">En Revisión</option>
                <option value="APPROVED">Aprobado</option>
                <option value="EFFECTIVE">Vigente</option>
              </select>
            </div>
          </div>
        )}

        {activeTab === 'PROCESSES' && (
          <div className="space-y-4">
            {selectedNode && (
              <div className="space-y-2">
                <div className="text-[10px] font-mono font-bold uppercase text-theme-text-muted">
                  Vinculados a {selectedNode.code} ({selectedNode.name})
                </div>
                {linkedForSelected.length === 0 ? (
                  <p className="text-xs text-theme-text-muted bg-theme-surface-subtle p-3 rounded-xl border border-theme-border">
                    Ningún carril de tus procesos está vinculado a esta unidad todavía.
                  </p>
                ) : (
                  linkedForSelected.map((p) => (
                    <div
                      key={p.fileName}
                      className="p-3 rounded-xl bg-theme-surface-subtle border border-theme-border space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono font-bold text-theme-accent">
                          {p.documentCode} · v{p.version}
                        </span>
                        {currentUser && (
                          <button
                            type="button"
                            onClick={() => handleOpenLinkedProject(p.fileName)}
                            className="text-[11px] font-bold text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <span>Abrir</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <div className="text-xs font-bold text-theme-text">{p.documentTitle}</div>
                    </div>
                  ))
                )}
              </div>
            )}

            <div className="space-y-2">
              <div className="text-[10px] font-mono font-bold uppercase text-theme-text-muted">
                Todos los procesos vinculados al organigrama ({linkedProjects.length})
              </div>
              {linkedProjects.length === 0 ? (
                <div className="p-4 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text-muted text-center space-y-1">
                  <GitFork className="w-5 h-5 mx-auto opacity-50" />
                  <p>No hay proyectos vinculados a este organigrama.</p>
                </div>
              ) : (
                linkedProjects.map((p) => (
                  <div
                    key={p.fileName}
                    className="p-3 rounded-xl bg-theme-surface-subtle border border-theme-border space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono font-bold text-theme-accent">
                        {p.documentCode} · v{p.version}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenLinkedProject(p.fileName)}
                        className="text-[11px] font-bold text-sky-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <span>Abrir proceso</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="text-xs font-bold text-theme-text">{p.documentTitle}</div>
                    {p.linkedLanes.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {p.linkedLanes.map((l) => (
                          <span
                            key={l.laneId}
                            className="px-1.5 py-0.5 rounded bg-theme-surface border border-theme-border text-[10px] text-theme-text-muted"
                          >
                            Carril: {l.laneName}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
