import React, { useEffect, useState } from 'react';
import { Position } from '@xyflow/react';
import { useCanvasStore } from '../../store/useCanvasStore';
import { useProjectStore } from '../../store/useProjectStore';
import { useOrgChartStore } from '../../store/useOrgChartStore';
import { useUiStore } from '../../store/useUiStore';
import { useAuthStore } from '../../store/useAuthStore';
import { OrgChartService } from '../../services/orgChartService';
import type { OrgChartNode } from '../../types/orgChart';
import { buildResponsibleSuggestions } from '../../utils/orgChartProjectSuggestions';
import { getNodePropertyVisibility } from '../../utils/nodePropertiesVisibility';
import {
  createOperationalRiskEntry,
  RISK_IMPACT_LABELS,
  RISK_LEVEL_BADGE_CLASSES,
  RISK_LEVEL_LABELS,
  type RiskLevel
} from '../../utils/operationalRiskHelpers';
import {
  X,
  Trash2,
  Plus,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Scale,
  GitBranch,
  Layers,
  FileText,
  Maximize2,
  Compass,
  Palette,
  RotateCcw,
  Sparkles,
  Activity,
  FolderOpen,
  Type,
  Lock,
  Unlock,
  Tv,
  Settings,
  Edit2,
  Check,
  Wrench,
  User,
  Link2,
  ExternalLink,
  Network,
  ArrowLeft,
  Shield
} from 'lucide-react';
import {
  BpmnNodeData,
  LaneDefinition,
  TIME_UNIT_TYPES,
  TimeUnitType
} from '../../types/process';
import { CARD_THEME_PRESETS } from '../../types/theme';
import { buildIsoDurationString } from '../../services/leadTimeCalculator';
import { MasterCatalogsService } from '../../services/masterCatalogsService';
import { getSmartEdgePath, getPointOnSvgPath } from '../../utils/smartRouting';
import {
  resolveEdgeControlPoints,
  resolveEdgeRoutingMode,
  resolveProjectDefaultRoutingMode,
  routingModeToEdgeStyle,
  toRelativeControlPoints,
  distributeControlPointsOnPath,
  estimateEdgeEndpointsFromNodes,
  hasCustomEdgeTrajectory,
  countEdgeStyleExceptions
} from '../../utils/edgeControlPoints';
import { ApplyEdgeStyleConfirmModal } from '../modals/ApplyEdgeStyleConfirmModal';

const CARD_BG_SWATCHES = [
  { label: 'Original', color: '' },
  { label: 'Carbón', color: '#18181B' },
  { label: 'Pizarra', color: '#1E293B' },
  { label: 'Azul Noche', color: '#1E3A8A' },
  { label: 'Verde Salvia', color: '#162522' },
  { label: 'Ámbar Cálido', color: '#231B15' },
  { label: 'Púrpura', color: '#1A162D' },
  { label: 'Gris Perla', color: '#F1F5F9' },
  { label: 'Blanco', color: '#FFFFFF' }
];

const EDGE_COLOR_SWATCHES = [
  { label: 'Cian Acento', color: '#38BDF8' },
  { label: 'Azul Eléctrico', color: '#3B82F6' },
  { label: 'Verde Esmeralda', color: '#10B981' },
  { label: 'Ámbar Alerta', color: '#F59E0B' },
  { label: 'Rojo Peligro', color: '#EF4444' },
  { label: 'Púrpura Neón', color: '#A855F7' },
  { label: 'Gris Pizarra', color: '#64748B' },
  { label: 'Blanco Nítido', color: '#FFFFFF' }
];

const TEXT_COLOR_SWATCHES = [
  { label: 'Blanco Puro', color: '#FFFFFF' },
  { label: 'Gris Perla', color: '#CBD5E1' },
  { label: 'Celeste Cian', color: '#38BDF8' },
  { label: 'Esmeralda', color: '#34D399' },
  { label: 'Ámbar Dorado', color: '#FBBF24' },
  { label: 'Violeta', color: '#A78BFA' },
  { label: 'Rosa Coral', color: '#F472B6' },
  { label: 'Negro Grafito', color: '#0F172A' }
];

interface TextColorPickerRowProps {
  label: string;
  value?: string;
  fallbackColor: string;
  onChange: (color: string | undefined) => void;
}

const TextColorPickerRow: React.FC<TextColorPickerRowProps> = ({
  label,
  value,
  fallbackColor,
  onChange
}) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between">
      <span className="text-[10px] text-theme-text-muted font-medium">{label}:</span>
      {value && (
        <button
          type="button"
          onClick={() => onChange(undefined)}
          className="text-[9px] text-sky-400 hover:underline"
          title="Volver al color automático"
        >
          Auto
        </button>
      )}
    </div>
    <div className="flex flex-wrap gap-1 items-center">
      {TEXT_COLOR_SWATCHES.map((swatch) => (
        <button
          key={swatch.color}
          type="button"
          onClick={() => onChange(swatch.color)}
          title={swatch.label}
          className={`w-5 h-5 rounded border transition-transform ${
            value?.toLowerCase() === swatch.color.toLowerCase()
              ? 'scale-110 ring-2 ring-sky-400 border-white'
              : 'border-theme-border/60 hover:scale-105'
          }`}
          style={{ backgroundColor: swatch.color }}
        />
      ))}
      <input
        type="color"
        value={value || fallbackColor}
        onChange={(e) => onChange(e.target.value)}
        className="w-5 h-5 rounded cursor-pointer border border-theme-border p-0 bg-transparent"
        title={`Elegir color personalizado para ${label}`}
      />
    </div>
  </div>
);

export const PropertiesPanel: React.FC = () => {
  const {
    selectedNodeId,
    selectedEdgeId,
    getActiveGraph,
    updateNodeData,
    applyCardStyleToScope,
    updateEdgeData,
    bulkUpdateEdgeColors,
    decompressSubProcess,
    deleteSelected,
    addLane,
    updateLane,
    setNodeRelatedCard
  } = useCanvasStore();

  const { currentProject, setProjectData, applyEdgeStyleToAll } = useProjectStore();
  const [isApplyEdgeStyleOpen, setIsApplyEdgeStyleOpen] = useState(false);
  const {
    setActiveRightTab,
    openSubProcessDetail,
    showNotification,
    setManageLanesModalOpen,
    pendingFocusField,
    clearPendingFocusField,
    canReturnToQualityAudit,
    setCanReturnToQualityAudit,
    setQualityAuditModalOpen
  } = useUiStore();
  const { currentCanvasPermission } = useAuthStore();
  const isReadOnly = currentCanvasPermission === 'READ_ONLY';
  const isComments = currentCanvasPermission === 'COMMENTS';

  const titleInputRef = React.useRef<HTMLInputElement>(null);
  const laneRoleInputRef = React.useRef<HTMLInputElement>(null);
  const responsibleInputRef = React.useRef<HTMLInputElement>(null);
  const itSystemSelectRef = React.useRef<HTMLSelectElement>(null);
  const slaEnableCheckboxRef = React.useRef<HTMLInputElement>(null);
  const slaValueInputRef = React.useRef<HTMLInputElement>(null);
  const riskMitigationInputRef = React.useRef<HTMLInputElement>(null);
  const edgeConditionInputRef = React.useRef<HTMLInputElement>(null);

  const [activeSection, setActiveSection] = useState<'content' | 'style'>('content');
  const [cardStyleScope, setCardStyleScope] = useState<'single' | 'same_type' | 'all'>('single');
  const [newInputText, setNewInputText] = useState('');
  const [newOutputText, setNewOutputText] = useState('');
  const [newRiskDesc, setNewRiskDesc] = useState('');
  const [newMitigation, setNewMitigation] = useState('');
  const [newRiskProbability, setNewRiskProbability] = useState<RiskLevel | ''>('');
  const [newRiskImpact, setNewRiskImpact] = useState<RiskLevel | ''>('');

  // Process Catalogs Inline Add States (PST-100)
  const [isAddingTool, setIsAddingTool] = useState(false);
  const [newToolInput, setNewToolInput] = useState('');
  const [isAddingResp, setIsAddingResp] = useState(false);
  const [newRespInput, setNewRespInput] = useState('');
  const [isAddingFramework, setIsAddingFramework] = useState(false);
  const [newFrameworkInput, setNewFrameworkInput] = useState('');
  const [isAddingLink, setIsAddingLink] = useState(false);
  const [newLinkNameInput, setNewLinkNameInput] = useState('');
  const [newLinkUrlInput, setNewLinkUrlInput] = useState('');

  // Inline Swimlane Customization State
  const { orgChartList, currentOrgChart, nodesCacheByChartId, loadOrgChartList } = useOrgChartStore();
  const [isInlineLaneEditing, setIsInlineLaneEditing] = useState(false);
  const [isInlineLaneCreating, setIsInlineLaneCreating] = useState(false);
  const [quickOrgChartId, setQuickOrgChartId] = useState('');
  const [quickOrgNodes, setQuickOrgNodes] = useState<OrgChartNode[]>([]);
  const [selectedNewOrgNodeId, setSelectedNewOrgNodeId] = useState('');
  const [linkedProjectOrgNodes, setLinkedProjectOrgNodes] = useState<OrgChartNode[]>([]);
  const [editLaneForm, setEditLaneForm] = useState<{
    name: string;
    role: string;
    system: string;
    colorHex: string;
    orgChartId?: string;
    orgNodeId?: string;
    orgNodeCode?: string;
    orgNodeName?: string;
  }>({ name: '', role: '', system: '', colorHex: '#38bdf8' });
  const [newLaneForm, setNewLaneForm] = useState({ name: '', role: '', system: '', colorHex: '#38bdf8' });

  useEffect(() => {
    if (orgChartList.length === 0) {
      loadOrgChartList().catch(() => undefined);
    }
  }, [orgChartList.length, loadOrgChartList]);

  useEffect(() => {
    const defaultChartId = currentProject?.linkedOrgChartId || orgChartList[0]?.id || '';
    if (!quickOrgChartId && defaultChartId) {
      setQuickOrgChartId(defaultChartId);
    }
  }, [currentProject?.linkedOrgChartId, orgChartList, quickOrgChartId]);

  useEffect(() => {
    const chartId = currentProject?.linkedOrgChartId;
    if (!chartId) {
      setLinkedProjectOrgNodes([]);
      return;
    }
    if (currentOrgChart?.id === chartId && currentOrgChart.nodes?.length) {
      setLinkedProjectOrgNodes(currentOrgChart.nodes);
      return;
    }
    if (nodesCacheByChartId[chartId]?.length) {
      setLinkedProjectOrgNodes(nodesCacheByChartId[chartId]);
      return;
    }
    let cancelled = false;
    OrgChartService.get(chartId)
      .then((res) => {
        if (!cancelled) setLinkedProjectOrgNodes(res.orgChart?.nodes || []);
      })
      .catch(() => {
        if (!cancelled) setLinkedProjectOrgNodes([]);
      });
    return () => {
      cancelled = true;
    };
  }, [currentProject?.linkedOrgChartId, currentOrgChart, nodesCacheByChartId]);

  useEffect(() => {
    if (!quickOrgChartId) {
      setQuickOrgNodes([]);
      return;
    }
    if (currentOrgChart?.id === quickOrgChartId && currentOrgChart.nodes?.length) {
      setQuickOrgNodes(currentOrgChart.nodes);
      return;
    }
    if (nodesCacheByChartId[quickOrgChartId]?.length) {
      setQuickOrgNodes(nodesCacheByChartId[quickOrgChartId]);
      return;
    }
    let cancelled = false;
    OrgChartService.get(quickOrgChartId)
      .then((res) => {
        if (!cancelled) setQuickOrgNodes(res.orgChart?.nodes || []);
      })
      .catch(() => {
        if (!cancelled) setQuickOrgNodes([]);
      });
    return () => {
      cancelled = true;
    };
  }, [quickOrgChartId, currentOrgChart, nodesCacheByChartId]);

  // Enfocar automáticamente el campo indicado al agregar un elemento o pulsar «Corregir» en Auditor (PST-207 · 1.4 / 1.5)
  useEffect(() => {
    if (!pendingFocusField || (!selectedNodeId && !selectedEdgeId)) return;
    setActiveSection('content');
    const timer = window.setTimeout(() => {
      const targetMap: Record<string, HTMLElement | null> = {
        title: titleInputRef.current,
        roleName: responsibleInputRef.current || laneRoleInputRef.current,
        itSystem: itSystemSelectRef.current,
        slaDuration: slaValueInputRef.current || slaEnableCheckboxRef.current,
        riskMitigation: riskMitigationInputRef.current,
        conditionText: edgeConditionInputRef.current
      };
      const el = targetMap[pendingFocusField] || titleInputRef.current || edgeConditionInputRef.current;
      if (el) {
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        el.focus();
        if (el === titleInputRef.current && el instanceof HTMLInputElement && el.value === '') {
          el.dataset.pristineEmpty = 'true';
        }
      }
      clearPendingFocusField();
    }, 90);
    return () => window.clearTimeout(timer);
  }, [pendingFocusField, selectedNodeId, selectedEdgeId, clearPendingFocusField]);

  const auditReturnBanner = canReturnToQualityAudit ? (
    <div className="px-3 py-2 bg-emerald-500/10 border-b border-emerald-500/25 flex items-center justify-between gap-2 shrink-0">
      <button
        type="button"
        onClick={() => {
          setCanReturnToQualityAudit(false);
          setQualityAuditModalOpen(true);
        }}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
        <Shield className="w-3.5 h-3.5 shrink-0" />
        <span>Volver al Auditor de Calidad</span>
      </button>
      <button
        type="button"
        onClick={() => setCanReturnToQualityAudit(false)}
        aria-label="Ocultar aviso para volver al Auditor"
        title="Ocultar"
        className="p-0.5 rounded text-theme-text-muted hover:text-theme-text cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  ) : null;

  if (!currentProject) return null;

  const activeGraph = getActiveGraph();

  // Render Empty State if nothing is selected
  if (!selectedNodeId && !selectedEdgeId) {
    return (
      <div className="flex-1 flex flex-col bg-theme-surface">
        {auditReturnBanner}
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-theme-text-muted space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-theme-surface-subtle border border-theme-border flex items-center justify-center text-theme-text-muted shadow-sm">
          <FileText className="w-6 h-6" />
        </div>
        <div>
          <h4 className="font-bold text-xs text-theme-text">Ningún elemento seleccionado</h4>
          <p className="text-[11px] text-theme-text-muted mt-1 max-w-[200px]">
            Haga clic sobre un nodo o flecha en el lienzo para ver y editar sus propiedades.
          </p>
        </div>
        <button
          onClick={() => setActiveRightTab('NAVIGATOR')}
          className="flex items-center space-x-1.5 px-3 py-1.5 bg-theme-surface-subtle hover:bg-theme-surface text-theme-accent border border-theme-border rounded-lg text-xs font-semibold transition-colors mt-2"
        >
          <Compass className="w-3.5 h-3.5" />
          <span>Ver Navegador de Procesos</span>
        </button>
        </div>
      </div>
    );
  }

  // Render Edge Properties if an Edge is selected
  if (selectedEdgeId) {
    const edge = activeGraph.edges.find((e) => e.id === selectedEdgeId);
    if (!edge) return null;

    const sourceNode = activeGraph.nodes.find((n) => n.id === edge.source);
    const targetNode = activeGraph.nodes.find((n) => n.id === edge.target);

    const currentStroke = edge.data?.strokeColor || '#38BDF8';
    const currentWidth = edge.data?.strokeWidth || 2;
    const isAnimated = edge.data?.isAnimated || false;
    const isEdgeEditable = !isReadOnly && !isComments;

    return (
      <div className="flex-1 h-full bg-theme-surface flex flex-col select-none min-h-0 overflow-hidden transition-colors">
        {auditReturnBanner}
        <div className="p-3 border-b border-theme-border flex items-center justify-between bg-theme-surface-subtle shrink-0">
          <div className="flex items-center space-x-2">
            <div className="p-1 rounded bg-[#0284C7]/15 text-theme-accent">
              <GitBranch className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-theme-text">Secuencia de Flujo</h4>
              <span className="text-[10px] font-mono text-theme-accent">Transición BPMN</span>
            </div>
          </div>
          <div className="flex items-center space-x-1">
            {isEdgeEditable && (
              <button
                onClick={() => deleteSelected()}
                title="Eliminar flujo"
                className="p-1.5 rounded hover:bg-[#EF4444]/15 text-[#EF4444] transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto">
        {!isEdgeEditable && (
          <div className="mx-3 mt-3 p-2.5 rounded-lg bg-sky-500/10 border border-sky-500/25 flex items-center space-x-2 text-sky-400 text-xs">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              {isReadOnly
                ? 'Modo Solo Lectura: Las transiciones están bloqueadas para edición.'
                : 'Modo Comentarios: Las transiciones están bloqueadas para edición.'}
            </span>
          </div>
        )}

        <div className={`p-4 space-y-4 text-xs ${!isEdgeEditable ? 'pointer-events-none opacity-75 cursor-not-allowed select-text' : ''}`}>
          {/* Conexión origen -> destino */}
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-theme-text-muted font-mono">
              Nodos Conectados
            </label>
            <div className="p-2.5 rounded-lg bg-theme-surface-subtle border border-theme-border space-y-2 text-[11px]">
              <div>
                <span className="text-[10px] text-theme-text-muted block">Origen:</span>
                <span className="font-mono text-theme-accent font-semibold">
                  {sourceNode?.data?.standardId || 'Nodo'} - {sourceNode?.data?.title || 'Sin título'}
                </span>
              </div>
              <div className="pt-1.5 border-t border-theme-border">
                <span className="text-[10px] text-theme-text-muted block">Destino:</span>
                <span className="font-mono text-[#3B82F6] font-semibold">
                  {targetNode?.data?.standardId || 'Nodo'} - {targetNode?.data?.title || 'Sin título'}
                </span>
              </div>
            </div>
          </div>

          {/* Condición de bifurcación / Etiqueta */}
          <div className="space-y-2 pt-3 border-t border-theme-border">
            <label className="text-[10px] font-bold uppercase tracking-wider text-theme-text-muted font-mono">
              Condición o Etiqueta del Flujo
            </label>
            <input
              ref={edgeConditionInputRef}
              type="text"
              placeholder="Condición o etiqueta del flujo..."
              value={edge.data?.conditionText || ''}
              onChange={(e) => updateEdgeData(edge.id, { conditionText: e.target.value })}
              className="w-full bg-theme-surface-subtle border border-theme-border rounded px-2 py-1.5 text-theme-accent font-mono text-xs focus:border-theme-accent outline-none mt-0.5"
            />
            <p className="text-[10px] text-theme-text-muted leading-relaxed">
              Este texto se mostrará sobre la flecha en el lienzo BPMN y en la ficha técnica.
            </p>

            {/* Posición de la etiqueta a lo largo de la línea */}
            {edge.data?.conditionText && (
              <div className="space-y-1.5 pt-2 border-t border-theme-border/60">
                <div className="flex items-center justify-between text-[10px] font-mono text-theme-text-muted">
                  <span>Posición en la línea:</span>
                  <div className="flex items-center space-x-1.5">
                    <span className="text-theme-accent font-semibold">
                      {Math.round((edge.data?.labelPosition ?? 0.5) * 100)}%
                    </span>
                    {edge.data?.labelPosition !== undefined && (
                      <button
                        type="button"
                        onClick={() => updateEdgeData(edge.id, { labelPosition: undefined })}
                        className="text-[10px] text-theme-accent hover:underline flex items-center space-x-0.5"
                        title="Restablecer posición al centro (50%)"
                      >
                        <RotateCcw className="w-2.5 h-2.5" />
                        <span>Centrar</span>
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="range"
                  min="5"
                  max="95"
                  step="1"
                  value={Math.round((edge.data?.labelPosition ?? 0.5) * 100)}
                  onChange={(e) => updateEdgeData(edge.id, { labelPosition: Number(e.target.value) / 100 }, false)}
                  className="w-full h-1.5 bg-theme-surface-subtle border border-theme-border rounded-lg appearance-none cursor-pointer accent-theme-accent"
                />
                <div className="grid grid-cols-3 gap-1 pt-0.5">
                  {[
                    { label: 'Inicio', val: 0.2 },
                    { label: 'Centro', val: 0.5 },
                    { label: 'Final', val: 0.8 },
                  ].map((btn) => (
                    <button
                      key={btn.label}
                      type="button"
                      onClick={() => updateEdgeData(edge.id, { labelPosition: btn.val })}
                      className={`py-0.5 text-[9px] font-mono rounded border transition-colors ${
                        Math.abs((edge.data?.labelPosition ?? 0.5) - btn.val) < 0.05
                          ? 'bg-theme-accent text-white border-theme-accent font-bold'
                          : 'bg-theme-surface-subtle border-theme-border text-theme-text-muted hover:text-theme-text'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
                <p className="text-[9px] text-theme-text-muted italic">
                  💡 También puedes arrastrar la etiqueta directamente sobre la línea en el lienzo.
                </p>
              </div>
            )}
          </div>

          {/* Probabilidad de bifurcación XOR para Simulador (A11) */}
          {sourceNode?.type === 'ExclusiveGateway' && (
            <div className="space-y-1.5 pt-3 border-t border-theme-border">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold uppercase tracking-wider text-theme-text-muted font-mono">
                  Porcentaje de Rama (Simulador)
                </label>
                {typeof edge.data?.branchProbabilityPercent === 'number' && (
                  <button
                    type="button"
                    onClick={() => updateEdgeData(edge.id, { branchProbabilityPercent: undefined })}
                    className="text-[10px] text-theme-accent hover:underline"
                  >
                    Restablecer equitativo
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={5}
                  placeholder="Equitativo (automático)"
                  value={edge.data?.branchProbabilityPercent ?? ''}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === '') {
                      updateEdgeData(edge.id, { branchProbabilityPercent: undefined });
                      return;
                    }
                    const clamped = Math.max(0, Math.min(100, Number(raw)));
                    updateEdgeData(edge.id, { branchProbabilityPercent: clamped });
                  }}
                  className="w-36 bg-theme-surface-subtle border border-theme-border rounded px-2 py-1 text-theme-text font-mono text-xs focus:border-theme-accent outline-none"
                />
                <span className="text-[11px] font-mono text-theme-text-muted">%</span>
              </div>
              <p className="text-[10px] text-theme-text-muted leading-snug">
                Opcional: define qué porcentaje de los casos toma esta rama al simular decisiones XOR.
              </p>
            </div>
          )}

          {/* Tipo de trazado + Puntos de Ajuste de la Conexión */}
          {(() => {
            const endpoints = estimateEdgeEndpointsFromNodes(edge, activeGraph.nodes) || {
              source: { x: 0, y: 0 },
              target: { x: 200, y: 0 }
            };
            const { source: srcPt, target: tgtPt } = endpoints;
            const projectDefaultMode = resolveProjectDefaultRoutingMode(currentProject);
            const projectStyleLabel = projectDefaultMode === 'ORTHOGONAL' ? 'Ortogonal' : 'Curvo';
            const activeRoutingMode = resolveEdgeRoutingMode(edge.data, projectDefaultMode);
            const isInherited = !edge.data?.routingMode;
            const currentPoints = resolveEdgeControlPoints(edge.data, srcPt, tgtPt, {
              sourcePos: sourceNode?.position,
              targetPos: targetNode?.position,
            });
            const hasCustom = hasCustomEdgeTrajectory(edge.data);
            const count = Math.max(
              1,
              Math.min(4, edge.data?.controlPointsCount || (currentPoints.length > 0 ? currentPoints.length : 1))
            );
            const [previewPath] = getSmartEdgePath({
              sourceX: srcPt.x,
              sourceY: srcPt.y,
              sourcePosition: Position.Right,
              targetX: tgtPt.x,
              targetY: tgtPt.y,
              targetPosition: Position.Left,
              nodes: activeGraph.nodes,
              sourceNodeId: edge.source,
              targetNodeId: edge.target,
              controlPoints: currentPoints.length > 0 ? currentPoints : undefined,
              routingMode: activeRoutingMode,
            });

            const persistPoints = (nextPts: Array<{ x: number; y: number }>, nextCount?: number) => {
              if (nextPts.length === 0) {
                updateEdgeData(edge.id, {
                  relativeControlPoints: undefined,
                  migratedAnchor: undefined,
                  controlPoints: undefined,
                  controlPoint: undefined,
                  controlPointsCount: nextCount,
                });
                return;
              }
              const rel = toRelativeControlPoints(nextPts, srcPt, tgtPt);
              updateEdgeData(edge.id, {
                relativeControlPoints: rel,
                migratedAnchor: undefined,
                controlPoints: nextPts,
                controlPoint: nextPts[0],
                controlPointsCount: nextCount ?? nextPts.length,
              });
            };

            const targetBulkStyle = routingModeToEdgeStyle(activeRoutingMode);
            const exceptionsCount = currentProject ? countEdgeStyleExceptions(currentProject) : 0;

            return (
              <div className="space-y-3 pt-3 border-t border-theme-border">
                {/* Modo de Trazado */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-theme-text-muted">
                    <span className="font-bold uppercase tracking-wider text-theme-text">Tipo de Trazado</span>
                    <span className={`text-[9px] font-semibold ${isInherited ? 'text-sky-400' : 'text-amber-400'}`}>
                      {isInherited ? `Hereda del proyecto (${projectStyleLabel})` : 'Excepción individual'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-theme-surface-subtle border border-theme-border">
                    {([
                      { id: 'ORTHOGONAL' as const, label: 'Ortogonal' },
                      { id: 'CURVED' as const, label: 'Curvo' }
                    ]).map((modeOpt) => {
                      const isModeActive = activeRoutingMode === modeOpt.id;
                      return (
                        <button
                          key={modeOpt.id}
                          type="button"
                          onClick={() => updateEdgeData(edge.id, { routingMode: modeOpt.id })}
                          className={`py-1 text-center font-mono text-[11px] font-bold rounded transition-all ${
                            isModeActive
                              ? 'bg-theme-accent text-slate-950 shadow-sm'
                              : 'text-theme-text-muted hover:text-theme-text hover:bg-theme-surface'
                          }`}
                        >
                          {modeOpt.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    {!isInherited ? (
                      <button
                        type="button"
                        onClick={() => updateEdgeData(edge.id, { routingMode: undefined })}
                        className="text-[10px] text-sky-400 hover:underline flex items-center space-x-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Volver al del proyecto ({projectStyleLabel})</span>
                      </button>
                    ) : (
                      <span className="text-[10px] text-theme-text-muted">Sin excepción propia</span>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsApplyEdgeStyleOpen(true)}
                      className="text-[10px] font-semibold text-theme-accent hover:underline"
                    >
                      Aplicar estilo a todos los conectores
                    </button>
                  </div>
                </div>

                <ApplyEdgeStyleConfirmModal
                  isOpen={isApplyEdgeStyleOpen}
                  targetStyle={targetBulkStyle}
                  exceptionsCount={exceptionsCount}
                  onCancel={() => setIsApplyEdgeStyleOpen(false)}
                  onConfirm={() => {
                    setIsApplyEdgeStyleOpen(false);
                    applyEdgeStyleToAll(targetBulkStyle);
                    showNotification(
                      `Estilo ${targetBulkStyle === 'orthogonal' ? 'Ortogonal' : 'Curvo'} aplicado a todos los conectores (podés revertir con Ctrl+Z).`,
                      'success'
                    );
                  }}
                />

                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-theme-text font-mono flex items-center space-x-1">
                    <Compass className="w-3.5 h-3.5 text-theme-accent mr-1" />
                    <span>Puntos de Ajuste</span>
                  </label>
                  {hasCustom ? (
                    <button
                      type="button"
                      onClick={() => persistPoints([], undefined)}
                      className="text-[10px] text-theme-accent hover:underline flex items-center space-x-1"
                      title="Restablecer a trazado automático"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Restablecer</span>
                    </button>
                  ) : null}
                </div>

                {/* Selector de cantidad de puntos (1 a 4) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono text-theme-text-muted">
                    <span>Cantidad de Puntos:</span>
                    <span className="text-theme-accent font-semibold">
                      {count} {count === 1 ? 'punto' : 'puntos'}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-theme-surface-subtle border border-theme-border">
                    {[1, 2, 3, 4].map((num) => {
                      const isActive = count === num;
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => {
                            if (currentPoints.length === 0) {
                              updateEdgeData(edge.id, { controlPointsCount: num });
                              return;
                            }
                            const nextPts =
                              currentPoints.length > num
                                ? currentPoints.slice(0, num)
                                : distributeControlPointsOnPath(
                                    currentPoints,
                                    num,
                                    (ratio) =>
                                      getPointOnSvgPath(previewPath, ratio) || {
                                        x: srcPt.x + (tgtPt.x - srcPt.x) * ratio,
                                        y: srcPt.y + (tgtPt.y - srcPt.y) * ratio,
                                      },
                                    srcPt,
                                    tgtPt
                                  );
                            persistPoints(nextPts, num);
                          }}
                          className={`py-1 text-center font-mono text-xs font-bold rounded transition-all ${
                            isActive
                              ? 'bg-theme-accent text-slate-950 shadow-sm'
                              : 'text-theme-text-muted hover:text-theme-text hover:bg-theme-surface'
                          }`}
                        >
                          {num} {num === 1 ? 'Pto' : 'Ptos'}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Listado y estado de cada punto activo */}
                <div className="space-y-1.5 p-2 rounded-lg bg-theme-surface-subtle border border-theme-border text-[11px]">
                  <div className="flex items-center justify-between font-mono text-[10px] text-theme-text-muted pb-1 border-b border-theme-border/50">
                    <span>Estado del Trazado:</span>
                    <span className={`font-semibold ${hasCustom ? 'text-amber-400' : 'text-emerald-400'}`}>
                      {hasCustom ? 'Personalizado (Relativo)' : 'Automático'}
                    </span>
                  </div>
                  {Array.from({ length: count }).map((_, idx) => {
                    const pt = currentPoints[idx];
                    const isCustom = Boolean(pt);
                    return (
                      <div key={idx} className="flex items-center justify-between text-[10px] font-mono py-0.5">
                        <div className="flex items-center space-x-1.5">
                          <span className={`w-4 h-4 rounded flex items-center justify-center font-bold text-[9px] ${
                            isCustom ? 'bg-amber-400/20 text-amber-400 border border-amber-400/40' : 'bg-theme-border/50 text-theme-text-muted'
                          }`}>
                            P{idx + 1}
                          </span>
                          <span className="text-theme-text-muted">
                            {isCustom ? `X: ${Math.round(pt.x)} | Y: ${Math.round(pt.y)}` : 'Automático (sobre el trazado)'}
                          </span>
                        </div>
                        {isCustom && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = currentPoints.filter((_, i) => i !== idx);
                              persistPoints(next, next.length > 0 ? next.length : undefined);
                            }}
                            className="text-[9px] text-theme-text-muted hover:text-red-400 px-1"
                            aria-label={`Quitar punto de ajuste ${idx + 1}`}
                            title="Quitar este punto"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <p className="text-[10px] text-theme-text-muted leading-relaxed">
                  Hacé clic y arrastrá cualquier tramo de la línea o usá hasta <strong>4 puntos de ajuste</strong> relativos. Doble clic sobre un punto para quitarlo.
                </p>
              </div>
            );
          })()}

          {/* Personalización Cromática de la Conexión */}
          <div className="space-y-3 pt-3 border-t border-theme-border">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase tracking-wider text-theme-text font-mono flex items-center space-x-1">
                <Palette className="w-3.5 h-3.5 text-theme-accent mr-1" />
                <span>Color de la Conexión</span>
              </label>
              <button
                onClick={() => updateEdgeData(edge.id, { strokeColor: undefined, strokeWidth: 2, isAnimated: false })}
                className="text-[10px] text-theme-text-muted hover:text-theme-text flex items-center space-x-1"
                title="Restablecer color predeterminado"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Por Defecto</span>
              </button>
            </div>

            {/* Muestras rápidas de color */}
            <div className="grid grid-cols-4 gap-1.5">
              {EDGE_COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch.color}
                  onClick={() => updateEdgeData(edge.id, { strokeColor: swatch.color })}
                  className={`flex items-center space-x-1 p-1.5 rounded-lg border text-[10px] transition-all ${
                    currentStroke.toLowerCase() === swatch.color.toLowerCase()
                      ? 'border-theme-accent bg-theme-surface-subtle font-bold shadow-sm'
                      : 'border-theme-border hover:border-theme-border/80 bg-theme-surface'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full border border-white/20 shrink-0"
                    style={{ backgroundColor: swatch.color }}
                  />
                  <span className="truncate text-theme-text">{swatch.label}</span>
                </button>
              ))}
            </div>

            {/* Selector Hexadecimal de Color */}
            <div className="flex items-center justify-between p-2 rounded-lg bg-theme-surface-subtle border border-theme-border">
              <span className="text-[11px] text-theme-text-muted">Color Libre:</span>
              <div className="flex items-center space-x-2">
                <input
                  type="color"
                  value={currentStroke}
                  onChange={(e) => updateEdgeData(edge.id, { strokeColor: e.target.value })}
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                />
                <input
                  type="text"
                  value={currentStroke}
                  onChange={(e) => updateEdgeData(edge.id, { strokeColor: e.target.value })}
                  className="w-20 px-2 py-0.5 rounded bg-theme-surface border border-theme-border text-xs font-mono text-theme-text uppercase"
                />
              </div>
            </div>

            {/* Grosor de Línea y Animación */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <span className="text-[10px] text-theme-text-muted block mb-1">Grosor:</span>
                <select
                  value={currentWidth}
                  onChange={(e) => updateEdgeData(edge.id, { strokeWidth: Number(e.target.value) })}
                  className="w-full bg-theme-surface-subtle border border-theme-border rounded px-2 py-1 text-xs text-theme-text outline-none"
                >
                  <option value={1.5}>Fino (1.5px)</option>
                  <option value={2}>Normal (2px)</option>
                  <option value={3}>Grueso (3px)</option>
                  <option value={4}>Énfasis (4px)</option>
                </select>
              </div>

              <div>
                <span className="text-[10px] text-theme-text-muted block mb-1">Flujo Animado:</span>
                <button
                  onClick={() => updateEdgeData(edge.id, { isAnimated: !isAnimated })}
                  className={`w-full py-1 px-2 rounded border text-xs font-semibold flex items-center justify-center space-x-1 transition-colors ${
                    isAnimated
                      ? 'bg-theme-accent/20 border-theme-accent text-theme-accent'
                      : 'bg-theme-surface-subtle border-theme-border text-theme-text-muted'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>{isAnimated ? 'Animado' : 'Estático'}</span>
                </button>
              </div>
            </div>

            {/* Botón Masivo Grupal para Conexiones */}
            <button
              onClick={() => {
                bulkUpdateEdgeColors({
                  strokeColor: currentStroke,
                  strokeWidth: currentWidth,
                  isAnimated
                });
                showNotification('Color aplicado a todas las conexiones del proyecto', 'success');
              }}
              className="w-full py-1.5 px-2.5 rounded-lg bg-theme-surface-subtle hover:bg-theme-surface text-theme-accent border border-theme-border hover:border-theme-accent text-xs font-semibold transition-all flex items-center justify-center space-x-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Aplicar a todas las conexiones</span>
            </button>
          </div>
        </div>
        </div>
      </div>
    );
  }

  const node = activeGraph.nodes.find((n) => n.id === selectedNodeId);
  if (!node) return null;

  const data = node.data as BpmnNodeData;
  const pool = currentProject.pools[0];
  const poolLanes = pool?.lanes || [];

  // Gather canvas PoolLane nodes to ensure complete synchronization
  const canvasLaneNodes = (activeGraph.nodes || [])
    .filter((n) => n.type === 'PoolLane')
    .map((n) => ({
      id: n.id,
      name: n.data?.title || (n.data as any)?.laneName || 'Carril en Lienzo',
      role: n.data?.roleName || 'Responsable de Área',
      system: n.data?.itSystem || '',
      colorHex: n.data?.customBorderColor || '#38bdf8',
      order: 999
    }));

  const lanesMap = new Map<string, LaneDefinition>();
  poolLanes.forEach((l) => lanesMap.set(l.id, l));
  canvasLaneNodes.forEach((l) => {
    if (!lanesMap.has(l.id)) {
      lanesMap.set(l.id, l);
    }
  });
  const lanes = Array.from(lanesMap.values());
  const selectedLane = lanes.find((l) => l.id === data.laneId);

  const handleUpdate = (updates: Partial<BpmnNodeData>) => {
    updateNodeData(node.id, updates);
  };

  const handleSaveNewTool = () => {
    if (!currentProject || !newToolInput.trim()) return;
    const name = newToolInput.trim();
    const existing = currentProject.catalogs?.tools || [];
    const updatedTools = Array.from(new Set([...existing, name]));
    const updatedProject = {
      ...currentProject,
      catalogs: {
        ...currentProject.catalogs,
        tools: updatedTools,
      },
    };
    setProjectData(updatedProject);
    handleUpdate({ itSystem: name });
    setNewToolInput('');
    setIsAddingTool(false);
  };

  const handleSaveNewResp = () => {
    if (!currentProject || !newRespInput.trim()) return;
    const name = newRespInput.trim();
    const existing = currentProject.catalogs?.responsibles || [];
    const updatedResp = Array.from(new Set([...existing, name]));
    const updatedProject = {
      ...currentProject,
      catalogs: {
        ...currentProject.catalogs,
        responsibles: updatedResp,
      },
    };
    setProjectData(updatedProject);
    handleUpdate({ responsible: name });
    setNewRespInput('');
    setIsAddingResp(false);
  };

  const handleSaveNewFramework = () => {
    if (!currentProject || !newFrameworkInput.trim()) return;
    const name = newFrameworkInput.trim();
    const existing = currentProject.catalogs?.frameworks || [];
    const updatedFrameworks = Array.from(new Set([...existing, name]));
    const updatedProject = {
      ...currentProject,
      catalogs: {
        ...currentProject.catalogs,
        frameworks: updatedFrameworks,
      },
    };
    setProjectData(updatedProject);
    handleUpdate({ legalFramework: name });
    setNewFrameworkInput('');
    setIsAddingFramework(false);
  };

  const handleSaveNewLink = () => {
    if (!currentProject || !newLinkNameInput.trim() || !newLinkUrlInput.trim()) return;
    const name = newLinkNameInput.trim();
    let url = newLinkUrlInput.trim();
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = `https://${url}`;
    }
    const existing = currentProject.catalogs?.links || [];
    const updatedLinks = [...existing.filter(l => l.name !== name), { name, url }];
    const updatedProject = {
      ...currentProject,
      catalogs: {
        ...currentProject.catalogs,
        links: updatedLinks,
      },
    };
    setProjectData(updatedProject);
    handleUpdate({ link: url });
    setNewLinkNameInput('');
    setNewLinkUrlInput('');
    setIsAddingLink(false);
  };

  const handleSlaChange = (value: number, unit: TimeUnitType, isPeremptory: boolean, enabled: boolean = true) => {
    if (!enabled) {
      handleUpdate({ slaDuration: undefined });
      return;
    }
    const isoString = buildIsoDurationString(value, unit);
    handleUpdate({
      slaDuration: {
        value,
        unit,
        iso8601String: isoString,
        isPeremptory,
        enabled: true
      }
    });
  };

  const handleAddInput = () => {
    if (!newInputText.trim()) return;
    const current = data.inputs || [];
    handleUpdate({ inputs: [...current, newInputText.trim()] });
    setNewInputText('');
  };

  const handleRemoveInput = (idx: number) => {
    const current = [...(data.inputs || [])];
    current.splice(idx, 1);
    handleUpdate({ inputs: current });
  };

  const handleAddOutput = () => {
    if (!newOutputText.trim()) return;
    const current = data.outputs || [];
    handleUpdate({ outputs: [...current, newOutputText.trim()] });
    setNewOutputText('');
  };

  const handleRemoveOutput = (idx: number) => {
    const current = [...(data.outputs || [])];
    current.splice(idx, 1);
    handleUpdate({ outputs: current });
  };

  const handleAddRisk = () => {
    if (!newRiskDesc.trim() || !newMitigation.trim()) return;
    const currentRisks = data.operationalRisks || [];
    const newRisk = createOperationalRiskEntry({
      existingCount: currentRisks.length,
      description: newRiskDesc,
      mitigatingControl: newMitigation,
      probability: newRiskProbability || undefined,
      impact: newRiskImpact || undefined
    });
    handleUpdate({ operationalRisks: [...currentRisks, newRisk] });
    setNewRiskDesc('');
    setNewMitigation('');
    setNewRiskProbability('');
    setNewRiskImpact('');
  };

  const handleUpdateRiskLevel = (idx: number, field: 'probability' | 'impact', val: RiskLevel | '') => {
    const current = [...(data.operationalRisks || [])];
    if (!current[idx]) return;
    const updated = { ...current[idx] };
    if (val) {
      updated[field] = val;
    } else {
      delete updated[field];
    }
    current[idx] = updated;
    handleUpdate({ operationalRisks: current });
  };

  const handleRemoveRisk = (idx: number) => {
    const currentRisks = [...(data.operationalRisks || [])];
    currentRisks.splice(idx, 1);
    handleUpdate({ operationalRisks: currentRisks });
  };

  const isPoolLane = node.type === 'PoolLane' || data.nodeType === 'PoolLane';
  const visibility = getNodePropertyVisibility(isPoolLane ? 'PoolLane' : data.nodeType);
  const { isTerminalEvent } = visibility;
  const isCheckpoint = !isPoolLane && (data.nodeType === 'QualityCheckpointEvent' || !!data.qualityCheckpoint);
  const isSubProcess = !isPoolLane && data.nodeType === 'SubProcess';

  const customBg = data.customBgColor || '';
  const customBorder = data.customBorderColor || '';
  const isNodeEditable = !isReadOnly && (!isComments || node.type === 'StickyNote');

  return (
    <div className="flex-1 h-full bg-theme-surface flex flex-col select-none min-h-0 overflow-hidden transition-colors">
      {auditReturnBanner}
      {/* Header */}
      <div className="p-3 border-b border-theme-border flex items-center justify-between bg-theme-surface-subtle shrink-0">
        <div className="flex items-center space-x-2">
          <div className="p-1 rounded bg-[#3B82F6]/15 text-[#3B82F6]">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-theme-text">
              {isPoolLane ? 'Propiedades del Carril' : 'Propiedades del Nodo'}
            </h4>
            <span className="text-[10px] font-mono text-theme-accent">{data.standardId}</span>
          </div>
        </div>
        <div className="flex items-center space-x-1">
          {isNodeEditable && (
            <button
              onClick={() => deleteSelected()}
              title="Eliminar elemento"
              className="p-1.5 rounded hover:bg-[#EF4444]/15 text-[#EF4444] transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Tab Switcher: Contenido vs Estilo */}
      <div className="flex border-b border-theme-border bg-theme-surface-subtle/60 p-1 gap-1 shrink-0">
        <button
          type="button"
          onClick={() => setActiveSection('content')}
          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center space-x-1.5 transition-all ${
            activeSection === 'content'
              ? 'bg-theme-surface text-theme-accent shadow-sm border border-theme-border'
              : 'text-theme-text-muted hover:text-theme-text hover:bg-theme-surface/50'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Contenido & Datos</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('style')}
          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center space-x-1.5 transition-all ${
            activeSection === 'style'
              ? 'bg-theme-surface text-theme-accent shadow-sm border border-theme-border'
              : 'text-theme-text-muted hover:text-theme-text hover:bg-theme-surface/50'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          <span>Estilo & Apariencia</span>
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
      {!isNodeEditable && (
        <div className="mx-3 mt-3 p-2.5 rounded-lg bg-sky-500/10 border border-sky-500/25 flex items-center space-x-2 text-sky-400 text-xs">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            {isReadOnly
              ? 'Modo Solo Lectura: Las propiedades están bloqueadas para edición.'
              : 'Modo Comentarios: Solo se permite la edición de Notas Adhesivas.'}
          </span>
        </div>
      )}

      {/* Form Content */}
      <div className={`p-4 space-y-4 text-xs ${!isNodeEditable ? 'pointer-events-none opacity-75 cursor-not-allowed select-text' : ''}`}>
        {/* SECCIÓN ESTILO Y APARIENCIA */}
        {activeSection === 'style' && (
          <div className="space-y-4">
            {/* 🎨 PERSONALIZACIÓN VISUAL Y TEMÁTICA DE LA TARJETA */}
            <div className="p-3.5 bg-theme-surface-subtle/70 border border-theme-border rounded-xl space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-theme-text font-mono flex items-center">
                  <Palette className="w-3.5 h-3.5 text-theme-accent mr-1.5" />
                  <span>Estilo y Temática de Tarjeta</span>
                </span>
                {(data.customBgColor ||
                  data.customBorderColor ||
                  data.customHeaderBgColor ||
                  data.customHeaderTextColor ||
                  data.customBadgeTextColor ||
                  data.customTitleTextColor ||
                  data.customDescriptionTextColor ||
                  data.customMetaTextColor ||
                  data.customTextColor ||
                  data.customBgOpacity !== undefined) && (
                  <button
                    onClick={() => {
                      applyCardStyleToScope(node.id, cardStyleScope, {
                        customBgColor: undefined,
                        customBgOpacity: undefined,
                        customBorderColor: undefined,
                        customHeaderBgColor: undefined,
                        customHeaderTextColor: undefined,
                        customBadgeTextColor: undefined,
                        customTitleTextColor: undefined,
                        customDescriptionTextColor: undefined,
                        customMetaTextColor: undefined,
                        customTextColor: undefined
                      });
                      showNotification('Estilo de tarjeta restablecido', 'info');
                    }}
                    className="text-[10px] text-theme-text-muted hover:text-theme-text flex items-center space-x-1"
                    title="Restablecer estilos predeterminados"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Restablecer</span>
                  </button>
                )}
              </div>

              {/* Selector de Orientación */}
              <div className="space-y-1 bg-theme-surface p-2 rounded-lg border border-theme-border/60">
                <span className="text-[9px] font-mono text-theme-text-muted font-bold block uppercase">
                  📐 Orientación de la Tarjeta:
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyCardStyleToScope(node.id, cardStyleScope, { orientation: 'horizontal' })}
                    className={`px-2.5 py-1.5 rounded text-[11px] font-semibold flex items-center justify-center space-x-1 border transition-all ${
                      (data.orientation || 'horizontal') === 'horizontal'
                        ? 'bg-sky-500/20 border-sky-400 text-sky-400 shadow-sm font-bold'
                        : 'bg-theme-surface-subtle border-theme-border text-theme-text-muted hover:text-theme-text'
                    }`}
                  >
                    <span>Horizontal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyCardStyleToScope(node.id, cardStyleScope, { orientation: 'vertical' })}
                    className={`px-2.5 py-1.5 rounded text-[11px] font-semibold flex items-center justify-center space-x-1 border transition-all ${
                      data.orientation === 'vertical'
                        ? 'bg-sky-500/20 border-sky-400 text-sky-400 shadow-sm font-bold'
                        : 'bg-theme-surface-subtle border-theme-border text-theme-text-muted hover:text-theme-text'
                    }`}
                  >
                    <span>Vertical (Torre)</span>
                  </button>
                </div>
              </div>

              {/* Bloqueo de Dimensiones */}
              <div className="flex items-center justify-between p-2 rounded-lg bg-theme-surface border border-theme-border/60">
                <div className="flex flex-col">
                  <span className="text-[10px] font-mono font-bold text-theme-text">Bloquear Dimensiones</span>
                  <span className="text-[9px] text-theme-text-muted">Evita auto-ajuste al editar texto</span>
                </div>
                <button
                  type="button"
                  onClick={() => applyCardStyleToScope(node.id, cardStyleScope, { isDimensionLocked: !data.isDimensionLocked })}
                  className={`p-1.5 rounded-lg border transition-colors ${
                    data.isDimensionLocked
                      ? 'bg-amber-500/20 border-amber-400 text-amber-400'
                      : 'bg-theme-surface-subtle border-theme-border text-theme-text-muted'
                  }`}
                  title={data.isDimensionLocked ? 'Dimensiones fijadas' : 'Auto-ajustable según contenido'}
                >
                  {data.isDimensionLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Ámbito de aplicación del estilo */}
              <div className="space-y-1 bg-theme-surface p-2 rounded-lg border border-theme-border/60">
                <span className="text-[9px] font-mono text-theme-text-muted font-bold block uppercase">
                  🎯 Aplicar cambios a:
                </span>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={() => setCardStyleScope('single')}
                    className={`px-1.5 py-1 rounded text-[10px] font-medium border transition-all ${
                      cardStyleScope === 'single'
                        ? 'bg-sky-500/20 border-sky-400 text-sky-400 font-bold'
                        : 'bg-theme-surface-subtle border-theme-border text-theme-text-muted hover:text-theme-text'
                    }`}
                  >
                    Solo este
                  </button>
                  <button
                    type="button"
                    onClick={() => setCardStyleScope('same_type')}
                    className={`px-1.5 py-1 rounded text-[10px] font-medium border transition-all ${
                      cardStyleScope === 'same_type'
                        ? 'bg-sky-500/20 border-sky-400 text-sky-400 font-bold'
                        : 'bg-theme-surface-subtle border-theme-border text-theme-text-muted hover:text-theme-text'
                    }`}
                  >
                    Mismo tipo
                  </button>
                  <button
                    type="button"
                    onClick={() => setCardStyleScope('all')}
                    className={`px-1.5 py-1 rounded text-[10px] font-medium border transition-all ${
                      cardStyleScope === 'all'
                        ? 'bg-sky-500/20 border-sky-400 text-sky-400 font-bold'
                        : 'bg-theme-surface-subtle border-theme-border text-theme-text-muted hover:text-theme-text'
                    }`}
                  >
                    Todos
                  </button>
                </div>
              </div>

              {/* Paleta Rápida de Temas Predefinidos */}
              <div className="space-y-1.5">
                <span className="text-[10px] text-theme-text-muted block font-semibold">Temas de Tarjeta:</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {CARD_THEME_PRESETS.map((preset) => {
                    const isSelected =
                      data.customBgColor === preset.bgColor &&
                      data.customBorderColor === preset.borderColor &&
                      data.customHeaderBgColor === preset.headerBgColor;

                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          applyCardStyleToScope(node.id, cardStyleScope, {
                            customBgColor: preset.bgColor,
                            customBgOpacity: preset.bgOpacity ? preset.bgOpacity / 100 : undefined,
                            customBorderColor: preset.borderColor,
                            customHeaderBgColor: preset.headerBgColor,
                            customHeaderTextColor: preset.headerTextColor
                          });
                          showNotification(`Tema "${preset.name}" aplicado`, 'success');
                        }}
                        className={`p-1.5 rounded-lg border text-left flex flex-col justify-between transition-all ${
                          isSelected
                            ? 'ring-2 ring-sky-400 border-transparent shadow-md bg-theme-surface-subtle'
                            : 'border-theme-border hover:border-theme-text-muted/50 bg-theme-surface'
                        }`}
                      >
                        <div className="flex items-center space-x-1.5 mb-1">
                          <span
                            className="w-3 h-3 rounded-full border border-white/20 shadow-xs shrink-0"
                            style={{ backgroundColor: preset.borderColor }}
                          />
                          <span className="text-[10px] font-bold text-theme-text truncate">
                            {preset.name}
                          </span>
                        </div>
                        <p className="text-[9px] text-theme-text-muted line-clamp-1">
                          {preset.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Color de Fondo de la Tarjeta */}
              <div className="space-y-1.5 pt-2 border-t border-theme-border/50">
                <span className="text-[10px] text-theme-text-muted block font-semibold">Color de Fondo:</span>
                <div className="flex flex-wrap gap-1.5">
                  {CARD_BG_SWATCHES.map((swatch) => (
                    <button
                      key={swatch.color}
                      type="button"
                      onClick={() => applyCardStyleToScope(node.id, cardStyleScope, { customBgColor: swatch.color || undefined })}
                      title={swatch.label}
                      className={`w-6 h-6 rounded-md border transition-transform ${
                        customBg === swatch.color ? 'scale-110 ring-2 ring-sky-400 border-white' : 'border-theme-border/60 hover:scale-105'
                      } ${!swatch.color ? 'bg-gradient-to-tr from-theme-surface via-theme-border to-theme-surface' : ''}`}
                      style={swatch.color ? { backgroundColor: swatch.color } : {}}
                    />
                  ))}
                  <div className="relative">
                    <input
                      type="color"
                      value={data.customBgColor || '#18181B'}
                      onChange={(e) => applyCardStyleToScope(node.id, cardStyleScope, { customBgColor: e.target.value })}
                      className="w-6 h-6 rounded-md cursor-pointer border border-theme-border p-0 bg-transparent"
                      title="Elegir color personalizado"
                    />
                  </div>
                </div>
              </div>

              {/* Opacidad / Transparencia del Fondo */}
              <div className="space-y-1 pt-2 border-t border-theme-border/50">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-theme-text-muted font-semibold">Opacidad de Fondo:</span>
                  <span className="text-[10px] font-mono text-sky-400">
                    {Math.round((data.customBgOpacity ?? 1) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="1.0"
                  step="0.05"
                  value={data.customBgOpacity ?? 1}
                  onChange={(e) => applyCardStyleToScope(node.id, cardStyleScope, { customBgOpacity: Number(e.target.value) })}
                  className="w-full h-1.5 bg-theme-surface-subtle rounded-lg appearance-none cursor-pointer accent-sky-400"
                />
              </div>

              {/* Color del Borde */}
              <div className="space-y-1.5 pt-2 border-t border-theme-border/50">
                <span className="text-[10px] text-theme-text-muted block font-semibold">Color del Borde:</span>
                <div className="flex flex-wrap gap-1.5">
                  {EDGE_COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch.color}
                      type="button"
                      onClick={() => applyCardStyleToScope(node.id, cardStyleScope, { customBorderColor: swatch.color })}
                      title={swatch.label}
                      className={`w-6 h-6 rounded-md border transition-transform ${
                        customBorder === swatch.color ? 'scale-110 ring-2 ring-sky-400 border-white' : 'border-theme-border/60 hover:scale-105'
                      }`}
                      style={{ backgroundColor: swatch.color }}
                    />
                  ))}
                  <input
                    type="color"
                    value={data.customBorderColor || '#38BDF8'}
                    onChange={(e) => applyCardStyleToScope(node.id, cardStyleScope, { customBorderColor: e.target.value })}
                    className="w-6 h-6 rounded-md cursor-pointer border border-theme-border p-0 bg-transparent"
                    title="Borde personalizado"
                  />
                </div>
              </div>

              {/* Cabecera / Header de la Tarjeta */}
              <div className="space-y-1.5 pt-2 border-t border-theme-border/50">
                <span className="text-[10px] text-theme-text-muted block font-semibold">Color de Encabezado (Header):</span>
                <div className="flex flex-wrap gap-1.5 items-center">
                  {CARD_BG_SWATCHES.slice(1).map((swatch) => (
                    <button
                      key={swatch.color}
                      type="button"
                      onClick={() => applyCardStyleToScope(node.id, cardStyleScope, { customHeaderBgColor: swatch.color })}
                      title={swatch.label}
                      className={`w-6 h-6 rounded-md border transition-transform ${
                        data.customHeaderBgColor === swatch.color ? 'scale-110 ring-2 ring-sky-400 border-white' : 'border-theme-border/60 hover:scale-105'
                      }`}
                      style={{ backgroundColor: swatch.color }}
                    />
                  ))}
                  <input
                    type="color"
                    value={data.customHeaderBgColor || '#1E293B'}
                    onChange={(e) => applyCardStyleToScope(node.id, cardStyleScope, { customHeaderBgColor: e.target.value })}
                    className="w-6 h-6 rounded-md cursor-pointer border border-theme-border p-0 bg-transparent"
                    title="Color de header personalizado"
                  />
                  {data.customHeaderBgColor && (
                    <button
                      type="button"
                      onClick={() => applyCardStyleToScope(node.id, cardStyleScope, { customHeaderBgColor: undefined })}
                      className="text-[10px] text-theme-text-muted hover:text-theme-text ml-auto"
                      title="Usar color automático"
                    >
                      Automático
                    </button>
                  )}
                </div>
              </div>

              {/* Colores de Cada Texto Visible de la Tarjeta (PST-111) */}
              <div className="space-y-2.5 pt-2 border-t border-theme-border/50">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-theme-text font-bold uppercase tracking-wider font-mono">
                    Colores de Textos:
                  </span>
                  {(data.customHeaderTextColor ||
                    data.customBadgeTextColor ||
                    data.customTitleTextColor ||
                    data.customDescriptionTextColor ||
                    data.customMetaTextColor ||
                    data.customTextColor) && (
                    <button
                      type="button"
                      onClick={() =>
                        applyCardStyleToScope(node.id, cardStyleScope, {
                          customHeaderTextColor: undefined,
                          customBadgeTextColor: undefined,
                          customTitleTextColor: undefined,
                          customDescriptionTextColor: undefined,
                          customMetaTextColor: undefined,
                          customTextColor: undefined
                        })
                      }
                      className="text-[9px] text-theme-text-muted hover:text-theme-text"
                      title="Restablecer colores de texto"
                    >
                      Auto (Todos)
                    </button>
                  )}
                </div>

                <div className="p-2 rounded-lg bg-theme-surface border border-theme-border/60 space-y-2.5">
                  <TextColorPickerRow
                    label="Color General (Todos los textos)"
                    value={data.customTextColor}
                    fallbackColor="#FFFFFF"
                    onChange={(color) =>
                      applyCardStyleToScope(node.id, cardStyleScope, {
                        customTextColor: color,
                        customHeaderTextColor: undefined,
                        customBadgeTextColor: undefined,
                        customTitleTextColor: undefined,
                        customDescriptionTextColor: undefined,
                        customMetaTextColor: undefined
                      })
                    }
                  />

                  <div className="pt-2 border-t border-theme-border/40 space-y-2">
                    <TextColorPickerRow
                      label="Código / ID (Cabecera)"
                      value={data.customHeaderTextColor}
                      fallbackColor="#38BDF8"
                      onChange={(color) =>
                        applyCardStyleToScope(node.id, cardStyleScope, { customHeaderTextColor: color })
                      }
                    />

                    {(node.type === 'UserTask' ||
                      node.type === 'ServiceTask' ||
                      node.type === 'ManualTask' ||
                      node.type === 'SubProcess' ||
                      node.type === 'QualityCheckpointEvent' ||
                      node.type === 'TimerBoundaryEvent' ||
                      node.type === 'PoolLane') && (
                      <TextColorPickerRow
                        label={node.type === 'TimerBoundaryEvent' ? 'Etiqueta (ESTRICTO)' : 'Etiqueta de Tipo (Badge)'}
                        value={data.customBadgeTextColor}
                        fallbackColor="#38BDF8"
                        onChange={(color) =>
                          applyCardStyleToScope(node.id, cardStyleScope, { customBadgeTextColor: color })
                        }
                      />
                    )}

                    <TextColorPickerRow
                      label="Título Principal"
                      value={data.customTitleTextColor}
                      fallbackColor="#FFFFFF"
                      onChange={(color) =>
                        applyCardStyleToScope(node.id, cardStyleScope, { customTitleTextColor: color })
                      }
                    />

                    {(node.type === 'UserTask' ||
                      node.type === 'ServiceTask' ||
                      node.type === 'ManualTask' ||
                      node.type === 'SubProcess' ||
                      node.type === 'QualityCheckpointEvent' ||
                      node.type === 'PoolLane' ||
                      node.type === 'StickyNote') && (
                      <TextColorPickerRow
                        label={
                          node.type === 'PoolLane'
                            ? 'Rol / Cargo Responsable'
                            : node.type === 'QualityCheckpointEvent'
                            ? 'Criterio de Aceptación'
                            : node.type === 'StickyNote'
                            ? 'Contenido de la Nota'
                            : 'Descripción / Detalle'
                        }
                        value={data.customDescriptionTextColor}
                        fallbackColor="#CBD5E1"
                        onChange={(color) =>
                          applyCardStyleToScope(node.id, cardStyleScope, { customDescriptionTextColor: color })
                        }
                      />
                    )}

                    {(node.type === 'UserTask' ||
                      node.type === 'ServiceTask' ||
                      node.type === 'ManualTask' ||
                      node.type === 'SubProcess' ||
                      node.type === 'QualityCheckpointEvent' ||
                      node.type === 'PoolLane' ||
                      node.type === 'StickyNote') && (
                      <TextColorPickerRow
                        label={
                          node.type === 'PoolLane'
                            ? 'Herramienta Asociada'
                            : node.type === 'StickyNote'
                            ? 'Responsable (Pie)'
                            : node.type === 'QualityCheckpointEvent'
                            ? 'Registro / Evidencia'
                            : node.type === 'SubProcess'
                            ? 'Indicador de Etapas (Pie)'
                            : 'Pie (Herramienta, Responsable, Plazo)'
                        }
                        value={data.customMetaTextColor}
                        fallbackColor="#94A3B8"
                        onChange={(color) =>
                          applyCardStyleToScope(node.id, cardStyleScope, { customMetaTextColor: color })
                        }
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* Modo de Visualización */}
              <div className="space-y-1.5 pt-2 border-t border-theme-border/50">
                <span className="text-[10px] text-theme-text-muted block font-semibold">Modo de Visualización:</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyCardStyleToScope(node.id, cardStyleScope, { displayMode: 'full' })}
                    className={`px-2 py-1.5 rounded-lg border text-xs font-semibold flex items-center justify-center space-x-1 transition-all ${
                      (data.displayMode || 'full') === 'full'
                        ? 'bg-sky-500/20 border-sky-400 text-sky-400 font-bold'
                        : 'bg-theme-surface-subtle border-theme-border text-theme-text-muted hover:text-theme-text'
                    }`}
                  >
                    <span>Detalle Completo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyCardStyleToScope(node.id, cardStyleScope, { displayMode: 'title_only' })}
                    className={`px-2 py-1.5 rounded-lg border text-xs font-semibold flex items-center justify-center space-x-1 transition-all ${
                      data.displayMode === 'title_only'
                        ? 'bg-sky-500/20 border-sky-400 text-sky-400 font-bold'
                        : 'bg-theme-surface-subtle border-theme-border text-theme-text-muted hover:text-theme-text'
                    }`}
                  >
                    <span>Solo Título</span>
                  </button>
                </div>
              </div>

              {/* Botón Aplicar a Todos */}
              <button
                type="button"
                onClick={() => {
                  applyCardStyleToScope(node.id, 'all', {
                    customBgColor: data.customBgColor,
                    customBgOpacity: data.customBgOpacity,
                    customBorderColor: data.customBorderColor,
                    customHeaderBgColor: data.customHeaderBgColor,
                    customHeaderTextColor: data.customHeaderTextColor,
                    customBadgeTextColor: data.customBadgeTextColor,
                    customTitleTextColor: data.customTitleTextColor,
                    customDescriptionTextColor: data.customDescriptionTextColor,
                    customMetaTextColor: data.customMetaTextColor,
                    customTextColor: data.customTextColor,
                    orientation: data.orientation
                  });
                  showNotification('Estilo de tarjeta aplicado a todos los nodos del proyecto', 'success');
                }}
                className="w-full py-1.5 px-2.5 rounded-lg bg-theme-surface hover:bg-theme-surface-subtle text-theme-accent border border-theme-border hover:border-theme-accent text-xs font-semibold transition-all flex items-center justify-center space-x-1.5 shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Aplicar a todos los nodos</span>
              </button>
            </div>

            {/* Selector de Tamaño de Letra de Tarjeta */}
            <div className="p-3 bg-theme-surface-subtle border border-theme-border rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-theme-text font-mono flex items-center">
                  <Type className="w-3.5 h-3.5 text-theme-accent mr-1.5" />
                  <span>Tamaño de Tipografía</span>
                </span>
                <span className="text-[10px] font-mono text-sky-400 font-bold">
                  {data.customFontSize || 12}px
                </span>
              </div>

              {/* Botones de presets rápidos */}
              <div className="grid grid-cols-4 gap-1">
                {[
                  { label: 'Compacto', size: 10 },
                  { label: 'Normal', size: 12 },
                  { label: 'Mediano', size: 14 },
                  { label: 'Grande', size: 16 }
                ].map((item) => (
                  <button
                    key={item.size}
                    type="button"
                    onClick={() => applyCardStyleToScope(node.id, cardStyleScope, { customFontSize: item.size })}
                    className={`py-1 rounded text-[10px] font-semibold border transition-all ${
                      (data.customFontSize || 12) === item.size
                        ? 'bg-sky-500/20 border-sky-400 text-sky-400 font-bold'
                        : 'bg-theme-surface border-theme-border text-theme-text-muted hover:text-theme-text'
                    }`}
                  >
                    {item.label} ({item.size}px)
                  </button>
                ))}
              </div>

              {/* Slider de ajuste fino */}
              <input
                type="range"
                min="9"
                max="20"
                step="1"
                value={data.customFontSize ?? 12}
                onChange={(e) => applyCardStyleToScope(node.id, cardStyleScope, { customFontSize: Number(e.target.value) })}
                className="w-full h-1.5 bg-theme-surface-subtle rounded-lg appearance-none cursor-pointer accent-sky-400 mt-1"
              />
              <div className="flex justify-between text-[8px] text-theme-text-muted font-mono">
                <span>9px (Mínimo)</span>
                <span>20px (Máximo)</span>
              </div>
            </div>
          </div>
        )}

        {/* SECCIÓN CONTENIDO & DATOS */}
        {activeSection === 'content' && (
          <div className="space-y-4">
            {/* Subprocess Expansion Card if SubProcess */}
            {isSubProcess && (
              <div className="p-3.5 bg-[#3B82F6]/10 border border-[#3B82F6]/30 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#3B82F6] font-mono flex items-center space-x-1">
                    <Layers className="w-3.5 h-3.5 mr-1" />
                    <span>Subproceso Expandible</span>
                  </span>
                  <span className="text-[10px] text-theme-text-muted font-mono font-semibold">
                    {data.subProcessSteps?.length || 0} etapas
                  </span>
                </div>
                <p className="text-[11px] text-theme-text-muted leading-relaxed">
                  Desglose de tareas internas y secuenciación detallada para este subproceso.
                </p>
                <div className="flex flex-col gap-1.5 pt-1">
                  <button
                    onClick={() => openSubProcessDetail(node.id)}
                    className="w-full py-2 bg-gradient-to-r from-[#0284C7] to-[#3B82F6] hover:brightness-110 text-white rounded-lg font-bold text-xs shadow-md flex items-center justify-center space-x-1.5 transition-all"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Ampliar y Editar Detalle</span>
                  </button>

                  {!isReadOnly && !isComments && (
                    <button
                      onClick={() => {
                        if (window.confirm(`¿Desea descomprimir "${data.title}" y desplegar sus etapas individuales en el lienzo?`)) {
                          const result = decompressSubProcess(node.id);
                          if (result.success) {
                            showNotification('Subproceso descomprimido en el lienzo', 'success');
                          } else {
                            showNotification(result.error || 'Error al descomprimir', 'error');
                          }
                        }
                      }}
                      className="w-full py-2 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 rounded-lg font-bold text-xs flex items-center justify-center space-x-1.5 transition-all shadow-xs cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>Descomprimir Subproceso en el Lienzo</span>
                    </button>
                  )}
                </div>
              </div>
            )}

        {/* 🎬 PARÁMETROS DE MODO PRESENTACIÓN (PREZI) */}
        {visibility.showPresentation && (
        <div className="p-3 bg-theme-surface-subtle/70 border border-theme-border rounded-xl space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-theme-accent font-mono flex items-center">
              <Tv className="w-3.5 h-3.5 text-theme-accent mr-1.5" />
              <span>Modo Presentación (Secuencia & Tiempo)</span>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold text-theme-text-muted font-mono block">
                Orden Secuencial
              </label>
              <input
                type="number"
                min="1"
                placeholder="Automático"
                value={data.presentationOrder ?? ''}
                onChange={(e) => {
                  const val = e.target.value === '' ? undefined : parseInt(e.target.value, 10);
                  handleUpdate({ presentationOrder: isNaN(val as number) ? undefined : val });
                }}
                className="w-full bg-theme-surface border border-theme-border rounded px-2 py-1.5 text-theme-text font-mono text-xs focus:border-theme-accent outline-none mt-0.5"
              />
              <span className="text-[9px] text-theme-text-muted block mt-0.5">
                {typeof data.presentationOrder === 'number' ? `Paso #${data.presentationOrder} manual` : 'Por flujo por defecto'}
              </span>
            </div>

            <div>
              <label className="text-[10px] font-bold text-theme-text-muted font-mono block">
                Tiempo Auto-Play
              </label>
              <div className="relative mt-0.5">
                <input
                  type="number"
                  min="1"
                  max="120"
                  placeholder="Global (6s)"
                  value={data.presentationDurationSeconds ?? ''}
                  onChange={(e) => {
                    const val = e.target.value === '' ? undefined : parseInt(e.target.value, 10);
                    handleUpdate({ presentationDurationSeconds: isNaN(val as number) ? undefined : val });
                  }}
                  className="w-full bg-theme-surface border border-theme-border rounded px-2 py-1.5 pr-7 text-theme-text font-mono text-xs focus:border-theme-accent outline-none"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-theme-text-muted font-mono pointer-events-none">
                  seg
                </span>
              </div>
              <span className="text-[9px] text-theme-text-muted block mt-0.5">
                {typeof data.presentationDurationSeconds === 'number' ? `${data.presentationDurationSeconds}s personalizados` : 'Usa tiempo global'}
              </span>
            </div>
          </div>
        </div>
        )}

        {/* Standard ID & Title */}
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-theme-text-muted font-mono">
              ID
            </label>
            <input
              type="text"
              placeholder="ID"
              value={data.standardId || ''}
              onChange={(e) => handleUpdate({ standardId: e.target.value })}
              className="w-full bg-theme-surface-subtle border border-theme-border rounded px-2 py-1.5 text-theme-text font-mono text-xs focus:border-theme-accent outline-none mt-0.5"
            />
          </div>
          <div className="col-span-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-theme-text-muted font-mono">
              {isPoolLane ? 'Título del Carril' : 'Título de la Actividad'}
            </label>
            <input
              ref={titleInputRef}
              data-node-title-input="true"
              type="text"
              placeholder={isPoolLane ? 'Título del carril' : 'Título de la actividad'}
              value={data.title || ''}
              onChange={(e) => {
                e.currentTarget.dataset.pristineEmpty = 'false';
                handleUpdate({ title: e.target.value });
              }}
              onBlur={(e) => {
                e.currentTarget.dataset.pristineEmpty = 'false';
              }}
              className="w-full bg-theme-surface-subtle border border-theme-border rounded px-2 py-1.5 text-theme-text text-xs focus:border-theme-accent outline-none mt-0.5 font-medium"
            />
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="text-[10px] font-bold uppercase tracking-wider text-theme-text-muted font-mono">
            Descripción
          </label>
          <textarea
            rows={3}
            placeholder={isPoolLane ? 'Descripción opcional del carril o área' : 'Descripción de la actividad'}
            value={data.description || ''}
            onChange={(e) => handleUpdate({ description: e.target.value })}
            className="w-full bg-theme-surface-subtle border border-theme-border rounded px-2 py-1.5 text-theme-text text-xs focus:border-theme-accent outline-none mt-0.5 resize-none leading-relaxed"
          />
        </div>

        {/* Datos propios del Carril (U6: solo rol, herramienta y gestión de carriles, sin campos de tareas) */}
        {visibility.showLaneOwnFields && (
          <div className="space-y-3 p-3 rounded-xl bg-theme-surface-subtle border border-theme-border">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-theme-text-muted font-mono flex items-center space-x-1">
                <User className="w-3 h-3 text-[#3B82F6] mr-1" />
                <span>Rol / Cargo Responsable</span>
              </label>
              <input
                ref={laneRoleInputRef}
                type="text"
                disabled={isReadOnly || isComments}
                placeholder="Ej: Jefe de Compras / Responsable de Área"
                value={data.roleName || ''}
                onChange={(e) => handleUpdate({ roleName: e.target.value })}
                className="w-full bg-theme-surface border border-theme-border rounded px-2 py-1.5 text-theme-text text-xs focus:border-theme-accent outline-none mt-0.5 select-text"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-theme-text-muted font-mono flex items-center space-x-1">
                <Wrench className="w-3 h-3 text-theme-accent mr-1" />
                <span>Herramienta / Sistema TI (Opcional)</span>
              </label>
              <input
                type="text"
                disabled={isReadOnly || isComments}
                placeholder="Dejar vacío si no aplica"
                value={data.itSystem || ''}
                onChange={(e) => handleUpdate({ itSystem: e.target.value })}
                className="w-full bg-theme-surface border border-theme-border rounded px-2 py-1.5 text-theme-text text-xs focus:border-theme-accent outline-none mt-0.5 select-text"
              />
            </div>

            <button
              type="button"
              onClick={() => setManageLanesModalOpen(true)}
              className="w-full py-1.5 px-2.5 rounded-lg bg-theme-surface hover:bg-theme-surface-hover text-theme-accent border border-theme-border text-xs font-semibold flex items-center justify-center space-x-1.5 transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Gestionar y reordenar carriles</span>
            </button>
          </div>
        )}

        {/* Vinculación con Tarjeta o Ítem (Específico para Notas Adhesivas) */}
        {node.type === 'StickyNote' && (
          <div className="space-y-2.5 p-3 rounded-xl bg-theme-surface-subtle border border-theme-border">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase tracking-wider text-theme-text font-mono flex items-center space-x-1">
                <Link2 className="w-3.5 h-3.5 text-sky-400 mr-1" />
                <span>Tarjeta o Ítem Relacionado</span>
              </label>
              {data.relatedNodeId && (
                <button
                  type="button"
                  onClick={() => setNodeRelatedCard(node.id, null)}
                  className="text-[10px] text-theme-text-muted hover:text-red-400 flex items-center space-x-0.5"
                  title="Desvincular tarjeta"
                >
                  <X className="w-3 h-3" />
                  <span>Desvincular</span>
                </button>
              )}
            </div>

            <p className="text-[10px] text-theme-text-muted leading-relaxed">
              Asocia esta nota a una tarjeta del proceso. Se mostrará una línea punteada y la nota heredará automáticamente el Responsable de dicha tarjeta (opcional).
            </p>

            <select
              value={data.relatedNodeId || ''}
              onChange={(e) => setNodeRelatedCard(node.id, e.target.value || null)}
              className="w-full bg-theme-surface border border-theme-border rounded px-2.5 py-1.5 text-theme-text text-xs focus:border-theme-accent outline-none"
            >
              <option value="">-- Ninguna (Nota independiente) --</option>
              {activeGraph.nodes
                .filter((n) => n.id !== node.id && n.type !== 'PoolLane' && n.type !== 'StickyNote')
                .map((target) => (
                  <option key={target.id} value={target.id}>
                    {target.data?.standardId ? `[${target.data.standardId}] ` : ''}
                    {target.data?.title || target.type || target.id}
                  </option>
                ))}
            </select>

            {(() => {
              const relatedNode = data.relatedNodeId
                ? activeGraph.nodes.find((n) => n.id === data.relatedNodeId)
                : null;
              const inheritedResp =
                relatedNode?.data?.responsible || relatedNode?.data?.roleName || '';

              if (relatedNode) {
                return (
                  <div className="p-2 rounded bg-sky-500/10 border border-sky-500/30 text-[11px] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono text-sky-400 font-bold flex items-center gap-1">
                        <User className="w-3 h-3" />
                        Responsable Heredado:
                      </span>
                      <span className="font-semibold text-theme-text">
                        {inheritedResp || 'Sin responsable definido en la tarjeta'}
                      </span>
                    </div>
                    <span className="text-[9px] text-theme-text-muted block">
                      Se refleja automáticamente en el pie de la nota adhesiva.
                    </span>
                  </div>
                );
              }
              return null;
            })()}
          </div>
        )}

        {/* Carril / Swimlane Asignado */}
        {visibility.showLaneAssignment && (
        <div className="space-y-1.5 p-2.5 rounded-xl bg-theme-surface-subtle border border-theme-border">
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-bold uppercase tracking-wider text-theme-text-muted font-mono flex items-center gap-1">
              <Layers className="w-3 h-3 text-theme-accent" />
              <span>Carril Organizativo (Swimlane)</span>
            </label>
            <div className="flex items-center gap-1">
              {selectedLane && (
                <button
                  type="button"
                  onClick={() => {
                    setEditLaneForm({
                      name: selectedLane.name,
                      role: selectedLane.role,
                      system: selectedLane.system || '',
                      colorHex: selectedLane.colorHex || '#38bdf8',
                      orgChartId: selectedLane.orgChartId,
                      orgNodeId: selectedLane.orgNodeId,
                      orgNodeCode: selectedLane.orgNodeCode,
                      orgNodeName: selectedLane.orgNodeName
                    });
                    if (selectedLane.orgChartId) setQuickOrgChartId(selectedLane.orgChartId);
                    setIsInlineLaneEditing(!isInlineLaneEditing);
                    setIsInlineLaneCreating(false);
                  }}
                  title="Editar este carril (nombre, rol, sistema, color)"
                  className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors flex items-center gap-1 ${
                    isInlineLaneEditing
                      ? 'bg-theme-accent text-slate-900 font-bold'
                      : 'text-theme-text-muted hover:text-theme-accent hover:bg-theme-surface'
                  }`}
                >
                  <Edit2 className="w-3 h-3" />
                  <span>Editar</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setNewLaneForm({
                    name: `Carril Operativo ${lanes.length + 1}`,
                    role: 'Responsable de Área',
                    system: '',
                    colorHex: '#38bdf8'
                  });
                  setSelectedNewOrgNodeId('');
                  const preferredChartId = currentProject?.linkedOrgChartId || orgChartList[0]?.id || '';
                  if (preferredChartId) setQuickOrgChartId(preferredChartId);
                  setIsInlineLaneCreating(!isInlineLaneCreating);
                  setIsInlineLaneEditing(false);
                }}
                title="Crear nuevo carril"
                className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors flex items-center gap-1 ${
                  isInlineLaneCreating
                    ? 'bg-theme-accent text-slate-900 font-bold'
                    : 'text-theme-text-muted hover:text-theme-accent hover:bg-theme-surface'
                }`}
              >
                <Plus className="w-3 h-3" />
                <span>Nuevo</span>
              </button>
              <button
                type="button"
                onClick={() => setManageLanesModalOpen(true)}
                title="Gestionar todos los carriles (reordenar, eliminar, editar)"
                className="p-1 rounded text-theme-text-muted hover:text-theme-accent hover:bg-theme-surface transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Select Dropdown with custom option triggers */}
          <div className="relative">
            <select
              value={data.laneId || ''}
              onChange={(e) => {
                const val = e.target.value;
                if (val === '__NEW__') {
                  setNewLaneForm({
                    name: `Carril Operativo ${lanes.length + 1}`,
                    role: 'Responsable de Área',
                    system: '',
                    colorHex: '#38bdf8'
                  });
                  setSelectedNewOrgNodeId('');
                  const preferredChartId = currentProject?.linkedOrgChartId || orgChartList[0]?.id || '';
                  if (preferredChartId) setQuickOrgChartId(preferredChartId);
                  setIsInlineLaneCreating(true);
                  setIsInlineLaneEditing(false);
                  return;
                }
                if (val === '__MANAGE__') {
                  setManageLanesModalOpen(true);
                  return;
                }
                const lane = lanes.find((l) => l.id === val);
                handleUpdate({
                  laneId: val,
                  laneName: lane?.name,
                  roleName: lane?.role
                });
                setIsInlineLaneEditing(false);
              }}
              className="w-full bg-theme-surface border border-theme-border rounded-lg px-2.5 py-1.5 text-theme-text text-xs focus:border-theme-accent outline-none font-medium"
            >
              <option value="">-- Sin Carril Asignado --</option>
              {lanes.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.role})
                </option>
              ))}
              <option disabled>──────────────</option>
              <option value="__NEW__">+ Crear nuevo carril...</option>
              <option value="__MANAGE__">⚙ Gestionar y reordenar carriles...</option>
            </select>
          </div>

          {/* Indicator of Selected Lane */}
          {selectedLane && !isInlineLaneEditing && !isInlineLaneCreating && (
            <div className="flex items-center justify-between px-2 py-1 bg-theme-surface rounded-lg border border-theme-border text-[10px]">
              <div className="flex items-center space-x-1.5 overflow-hidden">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: selectedLane.colorHex || '#38bdf8' }}
                />
                <span className="font-semibold text-theme-text truncate">{selectedLane.name}</span>
                <span className="text-theme-text-muted truncate">({selectedLane.role})</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditLaneForm({
                    name: selectedLane.name,
                    role: selectedLane.role,
                    system: selectedLane.system || '',
                    colorHex: selectedLane.colorHex || '#38bdf8',
                    orgChartId: selectedLane.orgChartId,
                    orgNodeId: selectedLane.orgNodeId,
                    orgNodeCode: selectedLane.orgNodeCode,
                    orgNodeName: selectedLane.orgNodeName
                  });
                  if (selectedLane.orgChartId) setQuickOrgChartId(selectedLane.orgChartId);
                  setIsInlineLaneEditing(true);
                }}
                className="text-theme-accent hover:underline text-[9px] shrink-0 ml-1 font-mono"
              >
                Personalizar
              </button>
            </div>
          )}

          {/* Inline Edit Form */}
          {isInlineLaneEditing && selectedLane && (
            <div className="p-2.5 bg-theme-surface rounded-lg border border-theme-accent/50 space-y-2 mt-2 animate-fadeIn text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-theme-accent uppercase font-mono flex items-center gap-1">
                  <Edit2 className="w-3 h-3" />
                  <span>Personalizar Carril Actual</span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsInlineLaneEditing(false)}
                  className="text-theme-text-muted hover:text-theme-text p-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>

              {(orgChartList.length > 0 || Boolean(currentProject.linkedOrgChartId)) && (
                <div className="p-2 rounded bg-theme-surface-subtle border border-theme-border space-y-1.5">
                  <div className="text-[9px] font-mono font-bold uppercase text-sky-400 flex items-center gap-1">
                    <Network className="w-3 h-3" />
                    <span>Vincular desde Organigrama (Opcional)</span>
                  </div>
                  <select
                    aria-label="Organigrama del carril"
                    value={quickOrgChartId}
                    onChange={(e) => {
                      setQuickOrgChartId(e.target.value);
                      setEditLaneForm({
                        ...editLaneForm,
                        orgChartId: undefined,
                        orgNodeId: undefined,
                        orgNodeCode: undefined,
                        orgNodeName: undefined
                      });
                    }}
                    className="w-full bg-theme-surface border border-theme-border rounded px-2 py-1 text-theme-text text-[11px]"
                  >
                    <option value="">Seleccionar organigrama...</option>
                    {orgChartList.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.code} — {o.title}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Unidad del organigrama para este carril"
                    value={editLaneForm.orgNodeId || ''}
                    disabled={quickOrgNodes.length === 0}
                    onChange={(e) => {
                      const uid = e.target.value;
                      if (!uid) {
                        setEditLaneForm({
                          ...editLaneForm,
                          orgChartId: undefined,
                          orgNodeId: undefined,
                          orgNodeCode: undefined,
                          orgNodeName: undefined
                        });
                        return;
                      }
                      const unit = quickOrgNodes.find((u) => u.id === uid);
                      if (!unit) return;
                      setEditLaneForm({
                        ...editLaneForm,
                        name: unit.name,
                        role: unit.roleTitle || unit.holderName || editLaneForm.role,
                        colorHex: unit.colorHex || editLaneForm.colorHex,
                        orgChartId: quickOrgChartId,
                        orgNodeId: unit.id,
                        orgNodeCode: unit.code,
                        orgNodeName: unit.name
                      });
                    }}
                    className="w-full bg-theme-surface border border-theme-border rounded px-2 py-1 text-theme-text text-[11px] disabled:opacity-50"
                  >
                    <option value="">Sin vínculo a unidad...</option>
                    {quickOrgNodes.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.code} — {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-[9px] font-bold uppercase tracking-wider text-theme-text-muted font-mono block mb-0.5">
                  Nombre del Carril
                </label>
                <input
                  type="text"
                  value={editLaneForm.name}
                  onChange={(e) => setEditLaneForm({ ...editLaneForm, name: e.target.value })}
                  className="w-full bg-theme-surface-subtle border border-theme-border rounded px-2 py-1 text-theme-text text-xs focus:border-theme-accent outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[9px] font-bold uppercase tracking-wider text-theme-text-muted font-mono block mb-0.5">
                    Rol Responsable
                  </label>
                  <input
                    type="text"
                    value={editLaneForm.role}
                    onChange={(e) => setEditLaneForm({ ...editLaneForm, role: e.target.value })}
                    className="w-full bg-theme-surface-subtle border border-theme-border rounded px-2 py-1 text-theme-text text-xs focus:border-theme-accent outline-none"
                  />
                </div>
                <div>
                  <label className="text-[9px] font-bold uppercase tracking-wider text-theme-text-muted font-mono block mb-0.5">
                    Sistema TI
                  </label>
                  <input
                    type="text"
                    value={editLaneForm.system}
                    onChange={(e) => setEditLaneForm({ ...editLaneForm, system: e.target.value })}
                    className="w-full bg-theme-surface-subtle border border-theme-border rounded px-2 py-1 text-theme-text text-xs focus:border-theme-accent outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-[9px] font-bold uppercase tracking-wider text-theme-text-muted font-mono block mb-1">
                  Color del Carril
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {['#38bdf8', '#818cf8', '#34d399', '#f59e0b', '#ec4899', '#06b6d4', '#a855f7', '#64748b'].map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setEditLaneForm({ ...editLaneForm, colorHex: color })}
                      className={`w-4 h-4 rounded-full border transition-transform ${
                        editLaneForm.colorHex === color ? 'scale-125 border-white ring-1 ring-sky-400' : 'border-transparent hover:scale-110'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                  <input
                    type="color"
                    value={editLaneForm.colorHex}
                    onChange={(e) => setEditLaneForm({ ...editLaneForm, colorHex: e.target.value })}
                    className="w-4 h-4 bg-transparent border-0 cursor-pointer rounded ml-1"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-1.5 pt-1.5 border-t border-theme-border">
                <button
                  type="button"
                  onClick={() => setIsInlineLaneEditing(false)}
                  className="px-2 py-1 text-[11px] text-theme-text-muted hover:text-theme-text"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!editLaneForm.name.trim()) return;
                    updateLane(selectedLane.id, {
                      name: editLaneForm.name.trim(),
                      role: editLaneForm.role.trim() || 'Responsable',
                      system: editLaneForm.system.trim(),
                      colorHex: editLaneForm.colorHex,
                      orgChartId: editLaneForm.orgNodeId ? editLaneForm.orgChartId : undefined,
                      orgNodeId: editLaneForm.orgNodeId,
                      orgNodeCode: editLaneForm.orgNodeId ? editLaneForm.orgNodeCode : undefined,
                      orgNodeName: editLaneForm.orgNodeId ? editLaneForm.orgNodeName : undefined
                    });
                    handleUpdate({
                      laneName: editLaneForm.name.trim(),
                      roleName: editLaneForm.role.trim() || 'Responsable'
                    });
                    showNotification('Carril actualizado exitosamente', 'success');
                    setIsInlineLaneEditing(false);
                  }}
                  className="px-3 py-1 bg-theme-accent hover:brightness-110 text-slate-900 rounded text-[11px] font-bold shadow flex items-center gap-1"
                >
                  <Check className="w-3 h-3" />
                  <span>Guardar Carril</span>
                </button>
              </div>
            </div>
          )}

          {/* Inline Create Form */}
          {isInlineLaneCreating && (
            <div className="p-2.5 bg-theme-surface rounded-lg border border-theme-accent/50 space-y-2 mt-2 animate-fadeIn text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-theme-accent uppercase font-mono flex items-center gap-1">
                  <Plus className="w-3 h-3" />
                  <span>Nuevo Carril Organizativo</span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsInlineLaneCreating(false)}
                  className="text-theme-text-muted hover:text-theme-text p-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>

              {(orgChartList.length > 0 || Boolean(currentProject.linkedOrgChartId)) && (
                <div className="p-2 rounded bg-theme-surface-subtle border border-theme-border space-y-1.5">
                  <div className="text-[9px] font-mono font-bold uppercase text-sky-400 flex items-center gap-1">
                    <Network className="w-3 h-3" />
                    <span>Vincular desde Organigrama (Opcional)</span>
                  </div>
                  <select
                    aria-label="Organigrama para nuevo carril"
                    value={quickOrgChartId}
                    onChange={(e) => {
                      setQuickOrgChartId(e.target.value);
                      setSelectedNewOrgNodeId('');
                    }}
                    className="w-full bg-theme-surface border border-theme-border rounded px-2 py-1 text-theme-text text-[11px]"
                  >
                    <option value="">Seleccionar organigrama...</option>
                    {orgChartList.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.code} — {o.title}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Elegir oficina o cargo del organigrama"
                    value={selectedNewOrgNodeId}
                    disabled={quickOrgNodes.length === 0}
                    onChange={(e) => {
                      const uid = e.target.value;
                      setSelectedNewOrgNodeId(uid);
                      const unit = quickOrgNodes.find((u) => u.id === uid);
                      if (!unit) return;
                      setNewLaneForm({
                        ...newLaneForm,
                        name: unit.name,
                        role: unit.roleTitle || unit.holderName || unit.name,
                        colorHex: unit.colorHex || newLaneForm.colorHex
                      });
                    }}
                    className="w-full bg-theme-surface border border-theme-border rounded px-2 py-1 text-theme-text text-[11px] disabled:opacity-50"
                  >
                    <option value="">Elegir oficina / cargo...</option>
                    {quickOrgNodes.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.code} — {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-[9px] font-bold uppercase tracking-wider text-theme-text-muted font-mono block mb-0.5">
                  Título del Carril *
                </label>
                <input
                  type="text"
                  placeholder="Título del carril"
                  value={newLaneForm.name}
                  onChange={(e) => setNewLaneForm({ ...newLaneForm, name: e.target.value })}
                  className="w-full bg-theme-surface-subtle border border-theme-border rounded px-2 py-1 text-theme-text text-xs focus:border-theme-accent outline-none"
                  autoFocus
                />
              </div>

              <div>
                <label className="text-[9px] font-bold uppercase tracking-wider text-theme-text-muted font-mono block mb-1">
                  Color del Carril
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {['#38bdf8', '#818cf8', '#34d399', '#f59e0b', '#ec4899', '#06b6d4', '#a855f7', '#64748b'].map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setNewLaneForm({ ...newLaneForm, colorHex: color })}
                      className={`w-4 h-4 rounded-full border transition-transform ${
                        newLaneForm.colorHex === color ? 'scale-125 border-white ring-1 ring-sky-400' : 'border-transparent hover:scale-110'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                  <input
                    type="color"
                    value={newLaneForm.colorHex}
                    onChange={(e) => setNewLaneForm({ ...newLaneForm, colorHex: e.target.value })}
                    className="w-4 h-4 bg-transparent border-0 cursor-pointer rounded ml-1"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-1.5 pt-1.5 border-t border-theme-border">
                <button
                  type="button"
                  onClick={() => setIsInlineLaneCreating(false)}
                  className="px-2 py-1 text-[11px] text-theme-text-muted hover:text-theme-text"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!newLaneForm.name.trim()) {
                      showNotification('Ingrese el título del carril', 'error');
                      return;
                    }
                    const newId = addLane(
                      pool?.id,
                      newLaneForm.name.trim(),
                      newLaneForm.role.trim(),
                      newLaneForm.system.trim(),
                      newLaneForm.colorHex
                    );
                    const linkedUnit = selectedNewOrgNodeId ? quickOrgNodes.find((u) => u.id === selectedNewOrgNodeId) : undefined;
                    if (newId) {
                      if (linkedUnit && quickOrgChartId) {
                        updateLane(newId, {
                          orgChartId: quickOrgChartId,
                          orgNodeId: linkedUnit.id,
                          orgNodeCode: linkedUnit.code,
                          orgNodeName: linkedUnit.name
                        });
                      }
                      handleUpdate({
                        laneId: newId,
                        laneName: newLaneForm.name.trim(),
                        ...(newLaneForm.role.trim() ? { roleName: newLaneForm.role.trim() } : {})
                      });
                      showNotification(`Carril "${newLaneForm.name}" creado y asignado`, 'success');
                    }
                    setSelectedNewOrgNodeId('');
                    setIsInlineLaneCreating(false);
                  }}
                  className="px-3 py-1 bg-theme-accent hover:brightness-110 text-slate-900 rounded text-[11px] font-bold shadow flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>Crear y Asignar</span>
                </button>
              </div>
            </div>
          )}
        </div>
        )}

        {/* Herramienta, Responsable & Marco (ocultos en Inicio/Fin y en Carriles sin borrar datos previos, U6) */}
        {visibility.showActivityMetadata && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {/* Herramienta */}
            {!isTerminalEvent && (
              <div>
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold uppercase tracking-wider text-theme-text-muted font-mono flex items-center space-x-1">
                  <Wrench className="w-3 h-3 text-theme-accent mr-1" />
                  <span>Herramienta</span>
                </label>
                {!isReadOnly && !isComments && (
                  <button
                    type="button"
                    onClick={() => setIsAddingTool(!isAddingTool)}
                    title="Añadir nueva herramienta al proceso"
                    className="p-0.5 rounded text-theme-accent hover:bg-theme-accent/20 transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                )}
              </div>
              {isAddingTool && (
                <div className="flex items-center space-x-1 mt-1 mb-1 bg-theme-surface p-1 rounded-lg border border-theme-accent/40 animate-fadeIn">
                  <input
                    type="text"
                    placeholder="Nueva herramienta..."
                    value={newToolInput}
                    onChange={(e) => setNewToolInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleSaveNewTool(); }}
                    className="w-full bg-transparent px-1.5 py-0.5 text-xs text-theme-text outline-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleSaveNewTool}
                    className="px-2 py-0.5 bg-theme-accent text-white text-[10px] font-bold rounded"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => { setIsAddingTool(false); setNewToolInput(''); }}
                    className="px-1 text-theme-text-muted hover:text-theme-text text-[10px]"
                  >
                    ✕
                  </button>
                </div>
              )}
              <select
                ref={itSystemSelectRef}
                disabled={isReadOnly || isComments}
                value={data.itSystem || ''}
                onChange={(e) => handleUpdate({ itSystem: e.target.value })}
                className="w-full bg-theme-surface-subtle border border-theme-border rounded px-2 py-1 text-theme-text text-xs focus:border-theme-accent outline-none mt-0.5"
              >
                <option value="">- Sin herramienta -</option>
                {data.itSystem && !(currentProject.catalogs?.tools || []).includes(data.itSystem) && (
                  <option value={data.itSystem}>{data.itSystem}</option>
                )}
                {(currentProject.catalogs?.tools || []).map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              </div>
            )}

            {/* Responsable */}
            <div>
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold uppercase tracking-wider text-theme-text-muted font-mono flex items-center space-x-1">
                  <User className="w-3 h-3 text-[#3B82F6] mr-1" />
                  <span>Responsable</span>
                </label>
                {!isReadOnly && !isComments && !(node.type === 'StickyNote' && data.relatedNodeId) && (
                  <button
                    type="button"
                    onClick={() => setIsAddingResp(!isAddingResp)}
                    title="Añadir nuevo responsable al proceso"
                    className="p-0.5 rounded text-[#3B82F6] hover:bg-blue-500/20 transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                )}
              </div>
              {isAddingResp && (
                <div className="flex items-center space-x-1 mt-1 mb-1 bg-theme-surface p-1 rounded-lg border border-blue-500/40 animate-fadeIn">
                  <input
                    type="text"
                    placeholder="Nuevo responsable..."
                    value={newRespInput}
                    onChange={(e) => setNewRespInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleSaveNewResp(); }}
                    className="w-full bg-transparent px-1.5 py-0.5 text-xs text-theme-text outline-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleSaveNewResp}
                    className="px-2 py-0.5 bg-blue-500 text-white text-[10px] font-bold rounded"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => { setIsAddingResp(false); setNewRespInput(''); }}
                    className="px-1 text-theme-text-muted hover:text-theme-text text-[10px]"
                  >
                    ✕
                  </button>
                </div>
              )}
              {(() => {
                if (node.type === 'StickyNote' && data.relatedNodeId) {
                  const relNode = activeGraph.nodes.find((n) => n.id === data.relatedNodeId);
                  const inherited = relNode?.data?.responsible || relNode?.data?.roleName;
                  if (inherited) {
                    return (
                      <input
                        type="text"
                        disabled
                        value={`${inherited} (Heredado)`}
                        title="Heredado automáticamente de la tarjeta vinculada"
                        className="w-full bg-theme-surface border border-sky-500/40 rounded px-2 py-1 text-sky-400 text-xs outline-none mt-0.5 cursor-not-allowed font-medium"
                      />
                    );
                  }
                }
                const respSuggestions = buildResponsibleSuggestions({
                  orgNodes: linkedProjectOrgNodes,
                  linkedOrgNodeId: selectedLane?.orgNodeId,
                  projectResponsibles: currentProject.catalogs?.responsibles || []
                });
                const datalistId = `ps-responsibles-suggestions-${node.id}`;
                return (
                  <>
                    <input
                      ref={responsibleInputRef}
                      type="text"
                      list={datalistId}
                      disabled={isReadOnly || isComments}
                      value={data.responsible || ''}
                      onChange={(e) => handleUpdate({ responsible: e.target.value })}
                      placeholder={
                        respSuggestions.length > 0
                          ? 'Escribir o elegir titular / cargo...'
                          : 'Escribir responsable...'
                      }
                      aria-label="Responsable de la actividad"
                      className="w-full bg-theme-surface-subtle border border-theme-border rounded px-2 py-1 text-theme-text text-xs focus:border-theme-accent outline-none mt-0.5 select-text"
                    />
                    <datalist id={datalistId}>
                      {respSuggestions.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </>
                );
              })()}
            </div>
          </div>

          {/* Marco */}
          {!isTerminalEvent && (
          <div>
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase tracking-wider text-theme-text-muted font-mono flex items-center space-x-1">
                <Scale className="w-3 h-3 text-[#F59E0B] mr-1" />
                <span>Marco</span>
              </label>
              {!isReadOnly && !isComments && (
                <button
                  type="button"
                  onClick={() => setIsAddingFramework(!isAddingFramework)}
                  title="Añadir nuevo marco normativo al proceso"
                  className="p-0.5 rounded text-[#F59E0B] hover:bg-amber-500/20 transition-colors"
                >
                  <Plus className="w-3 h-3" />
                </button>
              )}
            </div>
            {isAddingFramework && (
              <div className="flex items-center space-x-1 mt-1 mb-1 bg-theme-surface p-1 rounded-lg border border-amber-500/40 animate-fadeIn">
                <input
                  type="text"
                  placeholder="Norma o marco..."
                  value={newFrameworkInput}
                  onChange={(e) => setNewFrameworkInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleSaveNewFramework(); }}
                  className="w-full bg-transparent px-1.5 py-0.5 text-xs text-theme-text outline-none"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleSaveNewFramework}
                  className="px-2 py-0.5 bg-amber-500 text-slate-900 text-[10px] font-bold rounded"
                >
                  +
                </button>
                <button
                  type="button"
                  onClick={() => { setIsAddingFramework(false); setNewFrameworkInput(''); }}
                  className="px-1 text-theme-text-muted hover:text-theme-text text-[10px]"
                >
                  ✕
                </button>
              </div>
            )}
            <select
              disabled={isReadOnly || isComments}
              value={data.legalFramework || ''}
              onChange={(e) => handleUpdate({ legalFramework: e.target.value })}
              className="w-full bg-theme-surface-subtle border border-theme-border rounded px-2 py-1 text-theme-text text-xs focus:border-theme-accent outline-none mt-0.5"
            >
              <option value="">- Sin marco normativo -</option>
              {data.legalFramework && !(currentProject.catalogs?.frameworks || []).includes(data.legalFramework) && (
                <option value={data.legalFramework}>{data.legalFramework}</option>
              )}
              {(currentProject.catalogs?.frameworks || []).map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>
          )}

          {/* Link / Enlace Web con selector y botón + */}
          {!isTerminalEvent && (
          <div>
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase tracking-wider text-theme-text-muted font-mono flex items-center space-x-1">
                <Link2 className="w-3 h-3 text-sky-400 mr-1" />
                <span>Link / Enlace Web</span>
              </label>
              {!isReadOnly && !isComments && (
                <button
                  type="button"
                  onClick={() => setIsAddingLink(!isAddingLink)}
                  title="Añadir nuevo link guardado con nombre y URL"
                  className="p-0.5 rounded text-sky-400 hover:bg-sky-400/20 transition-colors"
                >
                  <Plus className="w-3 h-3" />
                </button>
              )}
            </div>

            {isAddingLink && (
              <div className="p-2 mt-1 mb-1.5 bg-theme-surface rounded-xl border border-sky-500/40 space-y-1.5 animate-fadeIn">
                <input
                  type="text"
                  placeholder="Nombre del enlace (ej: Portal Trámites)..."
                  value={newLinkNameInput}
                  onChange={(e) => setNewLinkNameInput(e.target.value)}
                  className="w-full bg-theme-surface-subtle border border-theme-border rounded px-2 py-1 text-xs text-theme-text outline-none focus:border-sky-400"
                  autoFocus
                />
                <input
                  type="text"
                  placeholder="URL (ej: https://...)..."
                  value={newLinkUrlInput}
                  onChange={(e) => setNewLinkUrlInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleSaveNewLink(); }}
                  className="w-full bg-theme-surface-subtle border border-theme-border rounded px-2 py-1 text-xs text-theme-text outline-none focus:border-sky-400"
                />
                <div className="flex justify-end space-x-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => { setIsAddingLink(false); setNewLinkNameInput(''); setNewLinkUrlInput(''); }}
                    className="px-2 py-0.5 text-theme-text-muted hover:text-theme-text text-[11px]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveNewLink}
                    className="px-2.5 py-0.5 bg-sky-500 hover:bg-sky-600 text-white font-bold text-[11px] rounded"
                  >
                    Guardar Link
                  </button>
                </div>
              </div>
            )}

            {/* Selector de links guardados del proceso */}
            <select
              disabled={isReadOnly || isComments}
              value={(currentProject.catalogs?.links || []).find(l => l.url === data.link)?.url || ''}
              onChange={(e) => {
                if (e.target.value) {
                  handleUpdate({ link: e.target.value });
                }
              }}
              className="w-full bg-theme-surface-subtle border border-theme-border rounded px-2 py-1 text-theme-text text-xs focus:border-theme-accent outline-none mt-0.5 mb-1"
            >
              <option value="">- Seleccionar enlace del proceso ({currentProject.catalogs?.links?.length || 0}) -</option>
              {(currentProject.catalogs?.links || []).map((l) => (
                <option key={l.name} value={l.url}>{l.name}</option>
              ))}
            </select>

            <div className="flex items-center space-x-1 mt-0.5">
              <input
                type="text"
                disabled={isReadOnly || isComments}
                placeholder="https://ejemplo.com/recurso"
                value={data.link || ''}
                onChange={(e) => handleUpdate({ link: e.target.value })}
                className="w-full bg-theme-surface-subtle border border-theme-border rounded px-2 py-1 text-theme-text text-xs focus:border-theme-accent outline-none"
              />
              {data.link && (
                <button
                  type="button"
                  onClick={() => {
                    const raw = data.link?.trim() || '';
                    if (!raw) return;
                    const href = raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`;
                    window.open(href, '_blank', 'noopener,noreferrer');
                  }}
                  title="Abrir enlace en navegador"
                  className="p-1.5 bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 border border-sky-500/30 rounded transition-colors shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
          )}
        </div>
        )}

        {/* Plazo de Ejecución (Activable / Desactivable) */}
        {visibility.showSla && (
          <div className="p-3 bg-theme-surface-subtle border border-theme-border rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase tracking-wider text-theme-text font-mono flex items-center space-x-2 cursor-pointer">
                <input
                  ref={slaEnableCheckboxRef}
                  type="checkbox"
                  checked={Boolean(data.slaDuration?.enabled ?? (data.slaDuration && data.slaDuration.value > 0))}
                  onChange={(e) => {
                    const isEnabled = e.target.checked;
                    if (isEnabled) {
                      handleSlaChange(
                        data.slaDuration?.value || 1,
                        data.slaDuration?.unit || 'BUSINESS_DAYS',
                        data.slaDuration?.isPeremptory || false,
                        true
                      );
                    } else {
                      handleUpdate({ slaDuration: undefined });
                    }
                  }}
                  className="rounded text-theme-accent focus:ring-0 bg-theme-surface border-theme-border cursor-pointer"
                />
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>Habilitar Plazo de Ejecución</span>
                </span>
              </label>
              {data.slaDuration && (data.slaDuration.enabled ?? data.slaDuration.value > 0) && (
                <span className="text-[10px] font-mono text-[#F59E0B] font-bold">
                  {data.slaDuration.value} {data.slaDuration.unit === 'BUSINESS_DAYS' ? 'días hábiles' : data.slaDuration.unit === 'CALENDAR_DAYS' ? 'días corridos' : 'horas'}
                </span>
              )}
            </div>

            {Boolean(data.slaDuration?.enabled ?? (data.slaDuration && data.slaDuration.value > 0)) && (
              <div className="space-y-2 pt-1 animate-fadeIn">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-theme-text-muted block mb-0.5">Plazo Numérico:</span>
                    <input
                      ref={slaValueInputRef}
                      type="number"
                      min="1"
                      value={data.slaDuration?.value ?? 1}
                      onChange={(e) =>
                        handleSlaChange(
                          Math.max(1, Number(e.target.value)),
                          data.slaDuration?.unit || 'BUSINESS_DAYS',
                          data.slaDuration?.isPeremptory || false,
                          true
                        )
                      }
                      className="w-full bg-theme-surface border border-theme-border rounded px-2 py-1 text-xs text-theme-text font-mono outline-none"
                    />
                  </div>

                  <div>
                    <span className="text-[10px] text-theme-text-muted block mb-0.5">Unidad de Cómputo:</span>
                    <select
                      value={data.slaDuration?.unit || 'BUSINESS_DAYS'}
                      onChange={(e) =>
                        handleSlaChange(
                          data.slaDuration?.value ?? 1,
                          e.target.value as TimeUnitType,
                          data.slaDuration?.isPeremptory || false,
                          true
                        )
                      }
                      className="w-full bg-theme-surface border border-theme-border rounded px-2 py-1 text-xs text-theme-text outline-none"
                    >
                      <option value={TIME_UNIT_TYPES.BUSINESS_DAYS}>Días Hábiles</option>
                      <option value={TIME_UNIT_TYPES.CALENDAR_DAYS}>Días Corridos</option>
                      <option value={TIME_UNIT_TYPES.HOURS}>Horas Directas</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center space-x-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={data.slaDuration?.isPeremptory || false}
                    onChange={(e) =>
                      handleSlaChange(
                        data.slaDuration?.value ?? 1,
                        data.slaDuration?.unit || 'BUSINESS_DAYS',
                        e.target.checked,
                        true
                      )
                    }
                    className="rounded text-[#F59E0B] focus:ring-0 bg-theme-surface border-theme-border cursor-pointer"
                  />
                  <span className="text-[11px] text-[#F59E0B] font-semibold">
                    Plazo Estricto / Crítico
                  </span>
                </label>
              </div>
            )}
          </div>
        )}

        {/* Tiempo de Trabajo Activo para el Simulador (distinto del plazo SLA, A11) */}
        {visibility.showWorkTime && (
          <div className="p-3 bg-theme-surface-subtle border border-theme-border rounded-xl space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[10px] font-bold uppercase tracking-wider text-theme-text font-mono">
                Tiempo de Trabajo (Simulador)
              </label>
              {typeof data.workTimeHours === 'number' && (
                <button
                  type="button"
                  onClick={() => handleUpdate({ workTimeHours: undefined })}
                  className="text-[10px] text-theme-accent hover:underline"
                >
                  Limpiar
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                step={0.25}
                placeholder="Ej: 1.5 (usa SLA si se deja vacío)"
                value={data.workTimeHours ?? ''}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === '') {
                    handleUpdate({ workTimeHours: undefined });
                    return;
                  }
                  handleUpdate({ workTimeHours: Math.max(0, Number(raw)) });
                }}
                className="w-full bg-theme-surface border border-theme-border rounded px-2 py-1 text-xs text-theme-text font-mono outline-none focus:border-theme-accent"
              />
              <span className="text-[11px] font-mono text-theme-text-muted shrink-0">horas/caso</span>
            </div>
            <p className="text-[10px] text-theme-text-muted leading-snug">
              Dedicación operativa real por expediente, independiente del plazo calendario SLA.
            </p>
          </div>
        )}

        {/* Quality Checkpoint (ISO 9001) */}
        {isCheckpoint && (
          <div className="p-3 bg-[#10B981]/10 border border-[#10B981]/30 rounded-xl space-y-2">
            <div className="flex items-center justify-between text-[#10B981]">
              <span className="text-[10px] font-bold uppercase tracking-wider font-mono flex items-center space-x-1">
                <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                <span>Punto de Control de Calidad</span>
              </span>
            </div>

            <div>
              <label className="text-[10px] text-theme-text-muted block">Criterio de Inspección:</label>
              <input
                type="text"
                placeholder="Criterio de inspección o aceptación..."
                value={data.qualityCheckpoint?.inspectionCriteria || ''}
                onChange={(e) =>
                  handleUpdate({
                    qualityCheckpoint: {
                      checkpointCode: data.qualityCheckpoint?.checkpointCode || data.standardId || 'QC-01',
                      inspectionCriteria: e.target.value,
                      evidenceRequired: data.qualityCheckpoint?.evidenceRequired || 'Acta / Constancia de Inspección',
                      responsibleRole: data.qualityCheckpoint?.responsibleRole || data.roleName || 'Auditor de Calidad',
                      severity: data.qualityCheckpoint?.severity || 'MAJOR',
                      sampleRatePercentage: data.qualityCheckpoint?.sampleRatePercentage ?? 100
                    }
                  })
                }
                className="w-full bg-theme-surface border border-theme-border rounded px-2 py-1 text-xs text-theme-text outline-none mt-0.5"
              />
            </div>
          </div>
        )}

        {/* Insumos & Entregables (SIPOC) */}
        {visibility.showSipoc && (
        <div className="space-y-3 pt-2 border-t border-theme-border">
          <label className="text-[10px] font-bold uppercase tracking-wider text-theme-text-muted font-mono block">
            Matriz SIPOC (Insumos y Entregables)
          </label>

          {/* Inputs */}
          <div>
            <span className="text-[11px] font-semibold text-theme-text block mb-1">Insumos Requeridos (Inputs):</span>
            <div className="space-y-1 mb-1.5">
              {(data.inputs || []).map((inp, idx) => (
                <div key={idx} className="flex items-center justify-between bg-theme-surface-subtle px-2 py-1 rounded text-[11px] border border-theme-border">
                  <span className="truncate">{inp}</span>
                  <button onClick={() => handleRemoveInput(idx)} className="text-red-400 hover:text-red-300 ml-1">
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex space-x-1">
              <input
                type="text"
                list="abm-records-datalist"
                placeholder="Agregar insumo (o elegir de ABM)..."
                value={newInputText}
                onChange={(e) => setNewInputText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddInput()}
                className="flex-1 bg-theme-surface-subtle border border-theme-border rounded px-2 py-1 text-xs text-theme-text outline-none"
              />
              <button
                onClick={handleAddInput}
                className="px-2 bg-theme-surface-subtle hover:bg-theme-surface text-theme-accent border border-theme-border rounded text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Outputs */}
          <div>
            <span className="text-[11px] font-semibold text-theme-text block mb-1">Entregables Formales (Outputs):</span>
            <div className="space-y-1 mb-1.5">
              {(data.outputs || []).map((out, idx) => (
                <div key={idx} className="flex items-center justify-between bg-theme-surface-subtle px-2 py-1 rounded text-[11px] border border-theme-border">
                  <span className="truncate">{out}</span>
                  <button onClick={() => handleRemoveOutput(idx)} className="text-red-400 hover:text-red-300 ml-1">
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex space-x-1">
              <input
                type="text"
                list="abm-records-datalist"
                placeholder="Agregar entregable (o elegir de ABM)..."
                value={newOutputText}
                onChange={(e) => setNewOutputText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddOutput()}
                className="flex-1 bg-theme-surface-subtle border border-theme-border rounded px-2 py-1 text-xs text-theme-text outline-none"
              />
              <button
                onClick={handleAddOutput}
                className="px-2 bg-theme-surface-subtle hover:bg-theme-surface text-theme-accent border border-theme-border rounded text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
        )}

        {/* Operational Risks (ISO 9001 Clause 6.1) */}
        {visibility.showRisks && (
        <div className="space-y-2 pt-3 border-t border-theme-border">
          <label className="text-[10px] font-bold uppercase tracking-wider text-[#EF4444] font-mono flex items-center space-x-1">
            <AlertTriangle className="w-3.5 h-3.5 mr-1" />
            <span>Gestión de Riesgos Operativos</span>
          </label>

          <div className="space-y-1.5 mb-2">
            {(data.operationalRisks || []).map((r, idx) => (
              <div key={idx} className="p-2 bg-[#EF4444]/10 border border-[#EF4444]/20 rounded-lg space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono text-[#EF4444] font-bold">{r.riskId}</span>
                    {r.probability && (
                      <span className={`px-1.5 py-0.2 rounded border text-[9px] font-bold ${RISK_LEVEL_BADGE_CLASSES[r.probability]}`}>
                        Prob: {RISK_LEVEL_LABELS[r.probability]}
                      </span>
                    )}
                    {r.impact && (
                      <span className={`px-1.5 py-0.2 rounded border text-[9px] font-bold ${RISK_LEVEL_BADGE_CLASSES[r.impact]}`}>
                        Imp: {RISK_IMPACT_LABELS[r.impact]}
                      </span>
                    )}
                  </div>
                  <button onClick={() => handleRemoveRisk(idx)} className="text-red-400 hover:text-red-300 shrink-0">
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <div className="text-theme-text font-medium">{r.description}</div>
                <div className="text-[#10B981] text-[10px]">
                  <strong>Control:</strong> {r.mitigatingControl}
                </div>
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <label className="flex flex-col gap-0.5 text-[9px] text-theme-text-muted">
                    <span>Probabilidad</span>
                    <select
                      aria-label={`Probabilidad riesgo ${r.riskId}`}
                      disabled={!isNodeEditable}
                      value={r.probability || ''}
                      onChange={(e) => handleUpdateRiskLevel(idx, 'probability', (e.target.value as RiskLevel | ''))}
                      className="bg-theme-surface border border-theme-border rounded px-1.5 py-0.5 text-[10px] text-theme-text outline-none disabled:opacity-60"
                    >
                      <option value="">Sin definir</option>
                      <option value="LOW">Baja</option>
                      <option value="MEDIUM">Media</option>
                      <option value="HIGH">Alta</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5 text-[9px] text-theme-text-muted">
                    <span>Impacto</span>
                    <select
                      aria-label={`Impacto riesgo ${r.riskId}`}
                      disabled={!isNodeEditable}
                      value={r.impact || ''}
                      onChange={(e) => handleUpdateRiskLevel(idx, 'impact', (e.target.value as RiskLevel | ''))}
                      className="bg-theme-surface border border-theme-border rounded px-1.5 py-0.5 text-[10px] text-theme-text outline-none disabled:opacity-60"
                    >
                      <option value="">Sin definir</option>
                      <option value="LOW">Bajo</option>
                      <option value="MEDIUM">Medio</option>
                      <option value="HIGH">Alto</option>
                    </select>
                  </label>
                </div>
              </div>
            ))}
          </div>

          {/* Add Risk Form */}
          <div className="space-y-1.5 p-2 bg-theme-surface-subtle border border-theme-border rounded-lg">
            <input
              type="text"
              list="abm-risks-datalist"
              placeholder="Descripción del riesgo operativo (ABM)..."
              value={newRiskDesc}
              onChange={(e) => {
                const val = e.target.value;
                setNewRiskDesc(val);
                const matchedRisk = MasterCatalogsService.getCatalogsSync().risksControls.find(
                  (rk) => rk.riskDescription === val || `${rk.code} - ${rk.riskDescription}` === val
                );
                if (matchedRisk && !newMitigation) {
                  setNewMitigation(matchedRisk.mitigatingControl);
                }
              }}
              className="w-full bg-theme-surface-subtle border border-theme-border rounded px-2 py-1 text-xs text-theme-text outline-none"
            />
            <input
              ref={riskMitigationInputRef}
              type="text"
              placeholder="Control mitigante asociado..."
              value={newMitigation}
              onChange={(e) => setNewMitigation(e.target.value)}
              className="w-full bg-theme-surface-subtle border border-theme-border rounded px-2 py-1 text-xs text-[#10B981] outline-none"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <label className="flex flex-col gap-0.5 text-[10px] text-theme-text-muted">
                <span>Probabilidad</span>
                <select
                  aria-label="Probabilidad del nuevo riesgo"
                  value={newRiskProbability}
                  onChange={(e) => setNewRiskProbability((e.target.value as RiskLevel) || '')}
                  className="bg-theme-surface border border-theme-border rounded px-2 py-1 text-xs text-theme-text outline-none"
                >
                  <option value="">Sin definir</option>
                  <option value="LOW">Baja</option>
                  <option value="MEDIUM">Media</option>
                  <option value="HIGH">Alta</option>
                </select>
              </label>
              <label className="flex flex-col gap-0.5 text-[10px] text-theme-text-muted">
                <span>Impacto</span>
                <select
                  aria-label="Impacto del nuevo riesgo"
                  value={newRiskImpact}
                  onChange={(e) => setNewRiskImpact((e.target.value as RiskLevel) || '')}
                  className="bg-theme-surface border border-theme-border rounded px-2 py-1 text-xs text-theme-text outline-none"
                >
                  <option value="">Sin definir</option>
                  <option value="LOW">Bajo</option>
                  <option value="MEDIUM">Medio</option>
                  <option value="HIGH">Alto</option>
                </select>
              </label>
            </div>
            <button
              onClick={handleAddRisk}
              className="w-full py-1 bg-[#EF4444]/15 hover:bg-[#EF4444]/25 text-[#EF4444] rounded border border-[#EF4444]/30 text-[11px] font-semibold flex items-center justify-center space-x-1 transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>Registrar Riesgo y Mitigación</span>
              <datalist id="abm-systems-datalist">
                {MasterCatalogsService.getCatalogsSync().systemsDocs.filter((s) => s.category === 'SISTEMA_IT').map((s) => (
                  <option key={s.id} value={s.name}>{s.code}</option>
                ))}
              </datalist>
              <datalist id="abm-roles-datalist">
                {MasterCatalogsService.getCatalogsSync().roles.map((r) => (
                  <option key={r.id} value={r.name}>{r.code} ({r.organizationUnit})</option>
                ))}
              </datalist>
              <datalist id="abm-normatives-datalist">
                {MasterCatalogsService.getCatalogsSync().normatives.map((n) => (
                  <option key={n.id} value={`${n.code} - ${n.title}`}>{n.category}</option>
                ))}
              </datalist>
              <datalist id="abm-records-datalist">
                {MasterCatalogsService.getCatalogsSync().systemsDocs.filter((s) => s.category !== 'SISTEMA_IT').map((s) => (
                  <option key={s.id} value={`${s.code} ${s.name}`}>{s.category}</option>
                ))}
              </datalist>
              <datalist id="abm-risks-datalist">
                {MasterCatalogsService.getCatalogsSync().risksControls.map((rk) => (
                  <option key={rk.id} value={rk.riskDescription}>{rk.code} - Control: {rk.mitigatingControl}</option>
                ))}
              </datalist>
            </button>
          </div>
        </div>
        )}
      </div>
    )}
      </div>
  </div>
</div>
  );
};
