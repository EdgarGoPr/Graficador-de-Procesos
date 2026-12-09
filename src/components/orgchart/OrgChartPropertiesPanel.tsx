import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ExternalLink,
  Eye,
  GitFork,
  History,
  Lock,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  X
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useOrgChartStore } from '../../store/useOrgChartStore';
import { useProjectStore } from '../../store/useProjectStore';
import { useUiStore } from '../../store/useUiStore';
import {
  canBeParentUnit,
  formatParentOptionLabel,
  getDescendantIds,
  getOrgChartStructureWarnings,
  isStaffNode,
  validateOrgChartUnits,
  wouldCreateOrgChartCycle
} from '../../services/orgChartLayout';
import { OrgChartService } from '../../services/orgChartService';
import {
  canModifyOrgChartContent,
  formatOrgDateTime24h,
  formatOrgVersion,
  hasOrgApproveAccess,
  hasOrgEditAccess,
  isOrgChartLocked,
  type OrgChartRevision,
  type OrgChartStatus,
  type OrgUnitKind
} from '../../types/orgChart';
import { OrgChartRevisionModal } from './OrgChartRevisionModal';
import { OrgChartApproveModal } from './OrgChartApproveModal';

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

const COLOR_LABELS: Record<string, string> = {
  '#0284C7': 'Azul institucional',
  '#10B981': 'Verde esmeralda',
  '#8B5CF6': 'Violeta staff',
  '#F59E0B': 'Ámbar',
  '#EC4899': 'Magenta',
  '#06B6D4': 'Cian',
  '#64748B': 'Gris pizarra'
};

const STATUS_LABELS: Record<OrgChartStatus, string> = {
  DRAFT: 'Borrador',
  IN_REVIEW: 'En Revisión',
  APPROVED: 'Aprobado',
  EFFECTIVE: 'Vigente'
};

export const OrgChartPropertiesPanel: React.FC<OrgChartPropertiesPanelProps> = ({ onCloseMobile }) => {
  const {
    currentOrgChart,
    currentPermission,
    selectedNodeId,
    orgChartList,
    linkedProjects,
    revisions,
    isLoadingRevisions,
    isSaving,
    nodesCacheByChartId,
    setCurrentOrgChart,
    openOrgChart,
    addUnitNode,
    updateUnitNode,
    reparentUnitNode,
    requestDeleteNode,
    pushHistorySnapshot,
    saveManualVersion,
    transitionOrgStatus,
    createNewRevision,
    restoreRevision
  } = useOrgChartStore();
  const { openProject } = useProjectStore();
  const { acquireCanvasLock, currentUser } = useAuthStore();
  const { setActiveView, showNotification } = useUiStore();

  const [activeTab, setActiveTab] = useState<'UNIT' | 'CHART' | 'PROCESSES'>('UNIT');
  const [previewRevision, setPreviewRevision] = useState<OrgChartRevision | null>(null);
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [subOrgNodesMap, setSubOrgNodesMap] = useState<Record<string, typeof currentOrgChart extends null ? never : NonNullable<typeof currentOrgChart>['nodes']>>({});

  // Hidrata caché de nodos de otros organigramas disponibles para detectar ciclos A -> B -> A al instante
  useEffect(() => {
    setSubOrgNodesMap((prev) => ({ ...prev, ...nodesCacheByChartId }));
  }, [nodesCacheByChartId]);

  useEffect(() => {
    if (!currentOrgChart || activeTab !== 'UNIT') return;
    const missingIds = orgChartList
      .map((o) => o.id)
      .filter((id) => id !== currentOrgChart.id && !subOrgNodesMap[id] && !nodesCacheByChartId[id]);
    if (missingIds.length === 0) return;

    let cancelled = false;
    Promise.allSettled(missingIds.map((id) => OrgChartService.get(id))).then((results) => {
      if (cancelled) return;
      const fetched: Record<string, typeof currentOrgChart.nodes> = {};
      results.forEach((res) => {
        if (res.status === 'fulfilled' && res.value?.orgChart) {
          fetched[res.value.orgChart.id] = res.value.orgChart.nodes;
        }
      });
      if (Object.keys(fetched).length > 0) {
        setSubOrgNodesMap((prev) => ({ ...prev, ...fetched }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeTab, currentOrgChart?.id, orgChartList, nodesCacheByChartId]);

  const selectedNode = useMemo(
    () => currentOrgChart?.nodes.find((n) => n.id === selectedNodeId) || null,
    [currentOrgChart, selectedNodeId]
  );

  const selectedIsStaff = selectedNode ? isStaffNode(selectedNode) : false;

  const validParents = useMemo(() => {
    if (!currentOrgChart || !selectedNode) return [];
    const descendants = getDescendantIds(currentOrgChart.nodes, selectedNode.id);
    return currentOrgChart.nodes.filter(
      (n) => n.id !== selectedNode.id && !descendants.has(n.id) && canBeParentUnit(n)
    );
  }, [currentOrgChart, selectedNode]);

  const currentParentNode = useMemo(() => {
    if (!currentOrgChart || !selectedNode?.parentId) return null;
    return currentOrgChart.nodes.find((n) => n.id === selectedNode.parentId) || null;
  }, [currentOrgChart, selectedNode]);

  const isCurrentParentDisallowed = Boolean(
    currentParentNode && !validParents.some((p) => p.id === currentParentNode.id)
  );

  const unitValidation = useMemo(
    () => (currentOrgChart ? validateOrgChartUnits(currentOrgChart.nodes) : { emptyNameIds: [], duplicateCodeIds: [] }),
    [currentOrgChart]
  );

  const structureWarnings = useMemo(
    () => (currentOrgChart ? getOrgChartStructureWarnings(currentOrgChart.nodes) : []),
    [currentOrgChart]
  );

  const linkedForSelected = useMemo(() => {
    if (!selectedNode) return [];
    return linkedProjects.filter((p) => p.linkedLanes.some((l) => l.orgNodeId === selectedNode.id));
  }, [linkedProjects, selectedNode]);

  if (!currentOrgChart) return null;
  const canEditAccess = hasOrgEditAccess(currentPermission);
  const canApprove = hasOrgApproveAccess(currentPermission);
  const isLocked = isOrgChartLocked(currentOrgChart);
  const canEdit = canModifyOrgChartContent(currentPermission, currentOrgChart);

  const isSelectedNameEmpty = Boolean(selectedNode && unitValidation.emptyNameIds.includes(selectedNode.id));
  const isSelectedCodeDuplicate = Boolean(selectedNode && unitValidation.duplicateCodeIds.includes(selectedNode.id));

  const updateChartMeta = (patch: Partial<typeof currentOrgChart>, burstKey: string) => {
    if (!canEdit) return;
    pushHistorySnapshot('Editar ficha del organigrama', burstKey);
    setCurrentOrgChart({ ...currentOrgChart, ...patch });
  };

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
    requestDeleteNode(selectedNode.id);
  };

  const handleSelectLinkedSubOrg = async (nextSubId: string) => {
    if (!selectedNode || !canEdit) return;
    if (!nextSubId) {
      updateUnitNode(selectedNode.id, { linkedOrgChartId: undefined });
      return;
    }
    if (nextSubId === currentOrgChart.id) {
      showNotification('Un organigrama no puede vincularse consigo mismo.', 'warning');
      return;
    }

    let nextMap = { ...subOrgNodesMap, [currentOrgChart.id]: currentOrgChart.nodes };
    if (!nextMap[nextSubId]) {
      try {
        const res = await OrgChartService.get(nextSubId);
        nextMap = { ...nextMap, [nextSubId]: res.orgChart.nodes };
        setSubOrgNodesMap(nextMap);
      } catch {
        // Si falla la carga, se delega igualmente la validación al backend al guardar
      }
    }

    const simulatedCurrentNodes = currentOrgChart.nodes.map((n) =>
      n.id === selectedNode.id ? { ...n, linkedOrgChartId: nextSubId } : n
    );
    nextMap[currentOrgChart.id] = simulatedCurrentNodes;

    if (wouldCreateOrgChartCycle(currentOrgChart.id, nextSubId, nextMap)) {
      showNotification(
        'No podés vincular ese sub-organigrama porque genera una referencia circular (A → B → A).',
        'warning'
      );
      return;
    }

    updateUnitNode(selectedNode.id, { linkedOrgChartId: nextSubId });
  };

  return (
    <div className="flex flex-col h-full bg-theme-surface border-l border-theme-border select-text">
      {/* Tabs */}
      <div className="px-3 py-2 border-b border-theme-border bg-theme-surface-subtle flex items-center justify-between gap-1 shrink-0">
        <div role="tablist" aria-label="Propiedades del organigrama" className="flex items-center gap-1">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'UNIT'}
            aria-label="Pestaña Unidad seleccionada"
            onClick={() => setActiveTab('UNIT')}
            className={`px-2.5 py-1.5 max-lg:min-h-[44px] rounded-lg text-xs font-bold cursor-pointer ${activeTab === 'UNIT'
              ? 'bg-theme-accent/20 text-theme-accent border border-theme-accent/40'
              : 'text-theme-text-muted hover:text-theme-text'
              }`}
          >
            Unidad
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'CHART'}
            aria-label="Pestaña Ficha del organigrama"
            onClick={() => setActiveTab('CHART')}
            className={`px-2.5 py-1.5 max-lg:min-h-[44px] rounded-lg text-xs font-bold cursor-pointer ${activeTab === 'CHART'
              ? 'bg-theme-accent/20 text-theme-accent border border-theme-accent/40'
              : 'text-theme-text-muted hover:text-theme-text'
              }`}
          >
            Ficha
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'PROCESSES'}
            aria-label="Pestaña Procesos vinculados"
            onClick={() => setActiveTab('PROCESSES')}
            className={`px-2.5 py-1.5 max-lg:min-h-[44px] rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1 ${activeTab === 'PROCESSES'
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
            className="p-1.5 max-lg:min-h-[44px] max-lg:min-w-[44px] flex items-center justify-center rounded-lg text-theme-text-muted hover:text-theme-text cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {isLocked && (
          <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 text-xs space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-sky-300">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>
                Solo lectura · Estado {STATUS_LABELS[currentOrgChart.status]} ({formatOrgVersion(currentOrgChart.version)})
              </span>
            </div>
            <p className="text-[11px] text-theme-text-muted leading-snug">
              Los documentos aprobados o vigentes no pueden modificarse directamente (ISO 9001 7.5).
            </p>
            {canEditAccess && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void createNewRevision()}
                  className="px-2.5 py-1.5 rounded-lg bg-theme-accent text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                >
                  Crear nueva revisión
                </button>
                {currentOrgChart.status === 'APPROVED' && canApprove && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => void transitionOrgStatus('EFFECTIVE')}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    Marcar como Vigente
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {structureWarnings.length > 0 && (
          <div
            role="status"
            className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300 space-y-1"
          >
            <div className="flex items-center gap-1.5 font-bold text-amber-400">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Avisos de estructura ({structureWarnings.length})</span>
            </div>
            <ul className="list-disc pl-4 space-y-0.5 text-[10px] leading-snug">
              {structureWarnings.slice(0, 4).map((w, idx) => (
                <li key={`${w.code}_${w.nodeId || idx}`}>{w.message}</li>
              ))}
              {structureWarnings.length > 4 && (
                <li>Y {structureWarnings.length - 4} aviso(s) más…</li>
              )}
            </ul>
          </div>
        )}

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
                      disabled={selectedIsStaff}
                      onClick={() => addUnitNode(selectedNode.id, 'DEPARTMENT', false)}
                      aria-label={`Agregar subordinado a ${selectedNode.code} ${selectedNode.name}`}
                      title={
                        selectedIsStaff
                          ? 'Una unidad Asesoría / Staff no puede tener subordinados de línea'
                          : 'Agregar unidad subordinada'
                      }
                      className="flex items-center justify-center gap-1 px-2.5 py-2 max-lg:min-h-[44px] rounded-xl bg-theme-accent/15 hover:bg-theme-accent/25 text-theme-accent border border-theme-accent/40 text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Subordinado</span>
                    </button>
                    <button
                      type="button"
                      disabled={selectedIsStaff}
                      onClick={() => addUnitNode(selectedNode.id, 'STAFF', true)}
                      aria-label={`Agregar Staff o Asesor a ${selectedNode.code} ${selectedNode.name}`}
                      title={
                        selectedIsStaff
                          ? 'Una unidad Asesoría / Staff no puede tener subordinados'
                          : 'Agregar asesoría / Staff lateral'
                      }
                      className="flex items-center justify-center gap-1 px-2.5 py-2 max-lg:min-h-[44px] rounded-xl bg-purple-500/15 hover:bg-purple-500/25 text-purple-400 border border-purple-500/40 text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Staff / Asesor</span>
                    </button>
                    <button
                      type="button"
                      disabled={selectedIsStaff}
                      onClick={() => addUnitNode(selectedNode.parentId, selectedNode.unitKind, false)}
                      aria-label={`Agregar par al mismo nivel que ${selectedNode.code} ${selectedNode.name}`}
                      title={
                        selectedIsStaff
                          ? 'El botón Par de línea está deshabilitado para unidades Staff'
                          : 'Agregar unidad par al mismo nivel'
                      }
                      className="flex items-center justify-center gap-1 px-2.5 py-2 max-lg:min-h-[44px] rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Par (mismo nivel)</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteNode}
                      aria-label={`Eliminar unidad ${selectedNode.code} ${selectedNode.name}`}
                      className="flex items-center justify-center gap-1 px-2.5 py-2 max-lg:min-h-[44px] rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                )}

                <div>
                  <label htmlFor="org-unit-name" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                    Nombre de Oficina / Unidad *
                  </label>
                  <input
                    id="org-unit-name"
                    type="text"
                    disabled={!canEdit}
                    aria-invalid={isSelectedNameEmpty}
                    aria-describedby={isSelectedNameEmpty ? 'org-unit-name-error' : undefined}
                    value={selectedNode.name}
                    onChange={(e) =>
                      updateUnitNode(selectedNode.id, { name: e.target.value }, `unit_${selectedNode.id}_name`)
                    }
                    className={`w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border text-xs text-theme-text focus:outline-none disabled:opacity-60 ${isSelectedNameEmpty
                      ? 'border-rose-500 focus:border-rose-400'
                      : 'border-theme-border focus:border-theme-accent'
                      }`}
                  />
                  <div className="min-h-[16px] mt-1">
                    {isSelectedNameEmpty && (
                      <p id="org-unit-name-error" className="text-[11px] font-medium text-rose-400">
                        El nombre de la unidad es obligatorio.
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="org-unit-code" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                      Código
                    </label>
                    <input
                      id="org-unit-code"
                      type="text"
                      disabled={!canEdit}
                      aria-invalid={isSelectedCodeDuplicate}
                      aria-describedby={isSelectedCodeDuplicate ? 'org-unit-code-error' : undefined}
                      value={selectedNode.code}
                      onChange={(e) =>
                        updateUnitNode(selectedNode.id, { code: e.target.value }, `unit_${selectedNode.id}_code`)
                      }
                      className={`w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border text-xs font-mono text-theme-text focus:outline-none disabled:opacity-60 ${isSelectedCodeDuplicate
                        ? 'border-rose-500 focus:border-rose-400'
                        : 'border-theme-border focus:border-theme-accent'
                        }`}
                    />
                    <div className="min-h-[16px] mt-1">
                      {isSelectedCodeDuplicate && (
                        <p id="org-unit-code-error" className="text-[10px] font-medium text-rose-400 leading-tight">
                          Código duplicado en este organigrama.
                        </p>
                      )}
                    </div>
                  </div>
                  <div>
                    <label htmlFor="org-unit-headcount" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                      Dotación
                    </label>
                    <input
                      id="org-unit-headcount"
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
                  <label htmlFor="org-unit-kind" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                    Tipo de Unidad
                  </label>
                  <select
                    id="org-unit-kind"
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
                  <label htmlFor="org-unit-role" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                    Cargo / Rol Formal
                  </label>
                  <input
                    id="org-unit-role"
                    type="text"
                    disabled={!canEdit}
                    value={selectedNode.roleTitle || ''}
                    onChange={(e) =>
                      updateUnitNode(selectedNode.id, { roleTitle: e.target.value }, `unit_${selectedNode.id}_role`)
                    }
                    placeholder="Ej: Director Legal / Jefe de Mesa"
                    className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                  />
                </div>

                <div>
                  <label htmlFor="org-unit-holder" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                    Titular / Responsable
                  </label>
                  <input
                    id="org-unit-holder"
                    type="text"
                    disabled={!canEdit}
                    value={selectedNode.holderName || ''}
                    onChange={(e) =>
                      updateUnitNode(selectedNode.id, { holderName: e.target.value }, `unit_${selectedNode.id}_holder`)
                    }
                    placeholder="Nombre del responsable (opcional)"
                    className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                  />
                </div>

                <div>
                  <label htmlFor="org-unit-parent" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                    Depende jerárquicamente de
                  </label>
                  <select
                    id="org-unit-parent"
                    disabled={!canEdit}
                    value={selectedNode.parentId || ''}
                    onChange={(e) => reparentUnitNode(selectedNode.id, e.target.value || null)}
                    className={`w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border text-xs text-theme-text focus:outline-none disabled:opacity-60 ${
                      isCurrentParentDisallowed
                        ? 'border-amber-500/70 focus:border-amber-400'
                        : 'border-theme-border focus:border-theme-accent'
                    }`}
                  >
                    <option value="">(Nivel raíz / sin superior)</option>
                    {isCurrentParentDisallowed && currentParentNode && (
                      <option value={currentParentNode.id}>
                        {formatParentOptionLabel(currentParentNode)} (no recomendado)
                      </option>
                    )}
                    {validParents.map((p) => (
                      <option key={p.id} value={p.id}>
                        {formatParentOptionLabel(p)}
                      </option>
                    ))}
                  </select>
                  {isCurrentParentDisallowed && currentParentNode && (
                    <p className="mt-1 text-[10px] font-medium text-amber-400 leading-tight">
                      Depende de {currentParentNode.code} (Asesoría/Staff o Puesto/Cargo). Conviene reasignarlo a una unidad de línea.
                    </p>
                  )}
                </div>

                <div>
                  <span className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1.5">
                    Color identificador
                  </span>
                  <div role="group" aria-label="Selector de color identificador" className="flex flex-wrap gap-1.5">
                    {COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        disabled={!canEdit}
                        aria-label={`Color identificador ${COLOR_LABELS[hex] || hex}`}
                        aria-pressed={selectedNode.colorHex === hex}
                        onClick={() => updateUnitNode(selectedNode.id, { colorHex: hex })}
                        style={{ backgroundColor: hex }}
                        className={`w-7 h-7 max-lg:w-11 max-lg:h-11 rounded-lg border-2 cursor-pointer ${selectedNode.colorHex === hex ? 'border-white scale-110' : 'border-transparent opacity-80'
                          }`}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="org-unit-desc" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                    Funciones / Descripción
                  </label>
                  <textarea
                    id="org-unit-desc"
                    rows={3}
                    disabled={!canEdit}
                    value={selectedNode.description || ''}
                    onChange={(e) =>
                      updateUnitNode(selectedNode.id, { description: e.target.value }, `unit_${selectedNode.id}_desc`)
                    }
                    placeholder="Misión, funciones o alcance de esta oficina..."
                    className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                  />
                </div>

                <div>
                  <label htmlFor="org-unit-suborg" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                    Sub-organigrama de detalle (opcional)
                  </label>
                  <select
                    id="org-unit-suborg"
                    disabled={!canEdit}
                    value={selectedNode.linkedOrgChartId || ''}
                    onChange={(e) => void handleSelectLinkedSubOrg(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                  >
                    <option value="">Ninguno</option>
                    {orgChartList
                      .filter((o) => o.id !== currentOrgChart.id)
                      .map((o) => {
                        const simulatedNodes = currentOrgChart.nodes.map((n) =>
                          n.id === selectedNode.id ? { ...n, linkedOrgChartId: o.id } : n
                        );
                        const circular = wouldCreateOrgChartCycle(currentOrgChart.id, o.id, {
                          ...subOrgNodesMap,
                          [currentOrgChart.id]: simulatedNodes
                        });
                        return (
                          <option key={o.id} value={o.id} disabled={circular}>
                            {o.code} — {o.title}{circular ? ' (referencia circular)' : ''}
                          </option>
                        );
                      })}
                  </select>
                  {selectedNode.linkedOrgChartId && (
                    <button
                      type="button"
                      onClick={() =>
                        void openOrgChart(selectedNode.linkedOrgChartId!, {
                          viaUnit: { code: selectedNode.code, name: selectedNode.name }
                        })
                      }
                      aria-label={`Ir al sub-organigrama de ${selectedNode.name}`}
                      className="mt-1.5 w-full flex items-center justify-center gap-1.5 py-1.5 max-lg:min-h-[44px] px-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-400 border border-sky-500/30 text-xs font-bold cursor-pointer"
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
              <label htmlFor="org-chart-title" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                Título del Organigrama *
              </label>
              <input
                id="org-chart-title"
                type="text"
                disabled={!canEdit}
                aria-invalid={!currentOrgChart.title.trim()}
                aria-describedby={!currentOrgChart.title.trim() ? 'org-chart-title-error' : undefined}
                value={currentOrgChart.title}
                onChange={(e) => updateChartMeta({ title: e.target.value }, `chart_${currentOrgChart.id}_title`)}
                className={`w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border text-xs text-theme-text focus:outline-none disabled:opacity-60 ${!currentOrgChart.title.trim()
                  ? 'border-rose-500 focus:border-rose-400'
                  : 'border-theme-border focus:border-theme-accent'
                  }`}
              />
              <div className="min-h-[16px] mt-1">
                {!currentOrgChart.title.trim() && (
                  <p id="org-chart-title-error" className="text-[11px] font-medium text-rose-400">
                    El título del organigrama es obligatorio.
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="org-chart-code" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                  Código
                </label>
                <input
                  id="org-chart-code"
                  type="text"
                  disabled={!canEdit}
                  value={currentOrgChart.code}
                  onChange={(e) => updateChartMeta({ code: e.target.value }, `chart_${currentOrgChart.id}_code`)}
                  className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs font-mono text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                />
              </div>
              <div>
                <span className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                  Versión (automática)
                </span>
                <div
                  title="La versión sube automáticamente en Borrador/Revisión (menor) y al Aprobar (mayor)."
                  className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle/70 border border-theme-border text-xs font-mono font-bold text-[#F59E0B]"
                >
                  {formatOrgVersion(currentOrgChart.version)}
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="org-chart-orgname" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                Organización
              </label>
              <input
                id="org-chart-orgname"
                type="text"
                disabled={!canEdit}
                value={currentOrgChart.organizationName}
                onChange={(e) =>
                  updateChartMeta({ organizationName: e.target.value }, `chart_${currentOrgChart.id}_org`)
                }
                className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="org-chart-scope" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                Oficina / Ámbito
              </label>
              <input
                id="org-chart-scope"
                type="text"
                disabled={!canEdit}
                value={currentOrgChart.scopeUnit}
                onChange={(e) =>
                  updateChartMeta({ scopeUnit: e.target.value }, `chart_${currentOrgChart.id}_scope`)
                }
                className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
              />
            </div>

            {/* Flujo de estados ISO 9001 / ISO 45001 */}
            <div className="p-3 rounded-xl bg-theme-surface-subtle border border-theme-border space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono font-bold uppercase text-theme-text-muted">
                  Estado documental
                </span>
                <span className="px-2 py-0.5 rounded-md bg-theme-surface border border-theme-border text-[11px] font-mono font-bold text-theme-accent">
                  {STATUS_LABELS[currentOrgChart.status] || currentOrgChart.status}
                </span>
              </div>

              {canEditAccess && (
                <div className="flex flex-wrap gap-1.5">
                  {currentOrgChart.status === 'DRAFT' && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => void transitionOrgStatus('IN_REVIEW')}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3 h-3" />
                      <span>Enviar a Revisión</span>
                    </button>
                  )}

                  {currentOrgChart.status === 'IN_REVIEW' && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => void transitionOrgStatus('DRAFT')}
                      className="px-2.5 py-1.5 rounded-lg bg-theme-surface hover:bg-theme-surface-hover text-theme-text border border-theme-border text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Volver a Borrador
                    </button>
                  )}

                  {(currentOrgChart.status === 'DRAFT' || currentOrgChart.status === 'IN_REVIEW') && (
                    <button
                      type="button"
                      disabled={isSaving || !canApprove}
                      title={
                        canApprove
                          ? 'Aprobar organigrama (pide motivo y confirmación)'
                          : 'Solo usuarios con rol Revisor/Aprobador o Administrador pueden aprobar'
                      }
                      onClick={() => setIsApproveModalOpen(true)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Aprobar versión</span>
                    </button>
                  )}

                  {currentOrgChart.status === 'APPROVED' && canApprove && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => void transitionOrgStatus('EFFECTIVE')}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Marcar como Vigente</span>
                    </button>
                  )}

                  {isLocked && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => void createNewRevision()}
                      className="px-2.5 py-1.5 rounded-lg bg-theme-accent text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                    >
                      Crear nueva revisión
                    </button>
                  )}
                </div>
              )}

              {!canApprove && canEdit && (
                <p className="text-[10px] text-theme-text-muted leading-snug">
                  Para pasar a <strong>Aprobado</strong> o <strong>Vigente</strong> necesitás rol de Revisor/Aprobador.
                </p>
              )}
            </div>

            {/* Control documental ISO 9001 7.5 */}
            <div className="grid grid-cols-1 gap-2.5">
              <div>
                <label htmlFor="org-chart-prep" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                  Elaborado por
                </label>
                <input
                  id="org-chart-prep"
                  type="text"
                  disabled={!canEdit}
                  value={currentOrgChart.preparedBy ?? currentOrgChart.authorName ?? ''}
                  onChange={(e) =>
                    updateChartMeta({ preparedBy: e.target.value }, `chart_${currentOrgChart.id}_prep`)
                  }
                  placeholder="Responsable de elaboración"
                  className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                />
              </div>

              <div>
                <label htmlFor="org-chart-revby" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                  Revisado por
                </label>
                <input
                  id="org-chart-revby"
                  type="text"
                  disabled={!canEdit}
                  value={currentOrgChart.reviewedBy || ''}
                  onChange={(e) =>
                    updateChartMeta({ reviewedBy: e.target.value }, `chart_${currentOrgChart.id}_rev`)
                  }
                  placeholder="Revisor asignado"
                  className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="org-chart-effdate" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                    Fecha de vigencia
                  </label>
                  <input
                    id="org-chart-effdate"
                    type="date"
                    disabled={!canEdit}
                    value={currentOrgChart.effectiveDate || ''}
                    onChange={(e) =>
                      updateChartMeta({ effectiveDate: e.target.value }, `chart_${currentOrgChart.id}_eff`)
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                  />
                </div>
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                    Aprobado por
                  </span>
                  <div className="px-2.5 py-2 rounded-xl bg-theme-surface-subtle/60 border border-theme-border text-[11px] text-theme-text truncate">
                    {currentOrgChart.approvedBy
                      ? `${currentOrgChart.approvedBy}${
                          currentOrgChart.approvedAt
                            ? ` · ${formatOrgDateTime24h(currentOrgChart.approvedAt)}`
                            : ''
                        }`
                      : currentOrgChart.status === 'APPROVED' || currentOrgChart.status === 'EFFECTIVE'
                      ? 'Sin aprobador registrado'
                      : 'Pendiente'}
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="org-chart-reason" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
                  Motivo del cambio
                </label>
                <textarea
                  id="org-chart-reason"
                  rows={2}
                  disabled={!canEdit}
                  value={currentOrgChart.changeReason || ''}
                  onChange={(e) =>
                    updateChartMeta({ changeReason: e.target.value }, `chart_${currentOrgChart.id}_reason`)
                  }
                  placeholder="Descripción breve de la modificación o emisión..."
                  className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent disabled:opacity-60"
                />
                {canEdit && (
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-theme-text-muted">
                      El autoguardado no genera versiones nuevas.
                    </span>
                    <button
                      type="button"
                      disabled={isSaving || !(currentOrgChart.changeReason || '').trim()}
                      title={
                        (currentOrgChart.changeReason || '').trim()
                          ? 'Registrar versión menor con este motivo en el historial'
                          : 'Completá el motivo del cambio para guardar una versión'
                      }
                      onClick={() => void saveManualVersion(currentOrgChart.changeReason || '')}
                      className="px-2.5 py-1.5 rounded-lg bg-theme-accent/20 hover:bg-theme-accent/30 text-theme-accent border border-theme-accent/40 text-[11px] font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                    >
                      Guardar versión
                    </button>
                  </div>
                )}
              </div>

              {/* Configuración de aprobación ISO 9001 */}
              <div className="p-2.5 rounded-xl bg-theme-surface-subtle border border-theme-border space-y-2 text-[11px]">
                <div className="text-[10px] font-mono font-bold uppercase text-theme-text-muted">
                  Reglas de aprobación
                </div>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={Boolean(currentOrgChart.preventSelfApproval)}
                    onChange={(e) =>
                      updateChartMeta(
                        { preventSelfApproval: e.target.checked },
                        `chart_${currentOrgChart.id}_selfapp`
                      )
                    }
                    className="mt-0.5 rounded border-theme-border accent-theme-accent"
                  />
                  <span className="text-theme-text">Impedir que el autor apruebe su propio documento</span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={Boolean(currentOrgChart.blockApprovalWithWarnings)}
                    onChange={(e) =>
                      updateChartMeta(
                        { blockApprovalWithWarnings: e.target.checked },
                        `chart_${currentOrgChart.id}_blockwarn`
                      )
                    }
                    className="mt-0.5 rounded border-theme-border accent-theme-accent"
                  />
                  <span className="text-theme-text">Bloquear aprobación con avisos de estructura abiertos</span>
                </label>
              </div>
            </div>

            {/* Historial de versiones */}
            <div className="pt-2 border-t border-theme-border space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold uppercase text-theme-text-muted flex items-center gap-1">
                  <History className="w-3.5 h-3.5 text-theme-accent" />
                  <span>Historial de versiones ({revisions.length})</span>
                </span>
              </div>

              {isLoadingRevisions ? (
                <p className="text-xs text-theme-text-muted">Cargando historial...</p>
              ) : revisions.length === 0 ? (
                <p className="text-xs text-theme-text-muted bg-theme-surface-subtle p-3 rounded-xl border border-theme-border">
                  Aún no hay revisiones registradas.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
                  {revisions.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-2.5 rounded-xl bg-theme-surface-subtle border border-theme-border space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono text-[11px] font-bold text-[#F59E0B]">
                            {formatOrgVersion(rev.version)}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-theme-surface border border-theme-border text-theme-text-muted">
                            {STATUS_LABELS[rev.status] || rev.status}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPreviewRevision(rev)}
                          className="flex items-center gap-1 text-[11px] font-bold text-sky-400 hover:underline cursor-pointer shrink-0"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Ver / Restaurar</span>
                        </button>
                      </div>
                      <div className="text-[10px] text-theme-text-muted truncate">
                        {formatOrgDateTime24h(rev.createdAt)} · {rev.approvedBy || rev.authorName || 'Sistema'}
                      </div>
                      {rev.changeReason && (
                        <div className="text-[11px] text-theme-text line-clamp-2">{rev.changeReason}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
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

      <OrgChartRevisionModal
        revision={previewRevision}
        canRestore={canEditAccess}
        onClose={() => setPreviewRevision(null)}
        onRestore={async (revId) => {
          await restoreRevision(revId);
        }}
      />

      <OrgChartApproveModal
        isOpen={isApproveModalOpen}
        orgChart={currentOrgChart}
        currentUserId={currentUser?.id}
        currentUserName={currentUser?.fullName}
        isSubmitting={isSaving}
        onClose={() => setIsApproveModalOpen(false)}
        onConfirm={async ({ changeReason, effectiveDate }) => {
          const ok = await transitionOrgStatus('APPROVED', { changeReason, effectiveDate });
          if (ok) setIsApproveModalOpen(false);
        }}
      />
    </div>
  );
};
