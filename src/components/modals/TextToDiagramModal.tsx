import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useProjectStore } from '../../store/useProjectStore';
import { useOrgChartStore } from '../../store/useOrgChartStore';
import { useUiStore } from '../../store/useUiStore';
import { OrgChartService } from '../../services/orgChartService';
import { applyGeneratedDiagram, type GeneratedApplyMode } from '../../services/autoLayoutAndGeneratorService';
import { DocumentExtractorService } from '../../services/documentExtractorService';
import { MasterCatalogsService } from '../../services/masterCatalogsService';
import {
  draftToDiagram,
  lintDraft,
  mergeLanes,
  mergePrioritizedRoleCatalog,
  parseToDraft,
  removeDraftStep,
  renameDraftNodeTitle,
  renameLane,
  setNodeLane,
  type DraftDiagram,
  type DraftNode
} from '../../services/textToBpmn';
import { slaLabel } from '../../services/textToBpmn/attributes';
import { TEXT_TO_BPMN_AI_ENABLED, generateDraftWithAi } from '../../services/textToBpmn/ai';
import { hasGeminiAccess } from '../../services/aiRecommendationService';
import type { BpmnNodeType } from '../../types/process';
import {
  Wand2,
  X,
  FileText,
  Upload,
  RefreshCw,
  FileCheck,
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  Play,
  CircleStop,
  User,
  Cpu,
  Hand,
  GitBranch,
  GitFork,
  ShieldCheck,
  Timer,
  Layers,
  Replace,
  SquarePlus,
  Sparkles,
  BookOpen,
  Trash2
} from 'lucide-react';
import { TextToBpmnCommandsView } from './TextToBpmnCommandsView';

/**
 * Generador "Texto a BPMN" (PST-083, PST-112, PST-123, PST-124).
 * Paso 1: texto o documento. Paso 2: vista previa editable con advertencias y
 * "Reemplazar diagrama" / "Agregar al diagrama". Deshacer: una sola instantánea al aplicar.
 */

const TYPE_INFO: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  StartEvent: { label: 'Inicio', icon: Play, color: 'text-emerald-400' },
  EndEvent: { label: 'Fin', icon: CircleStop, color: 'text-red-400' },
  UserTask: { label: 'Tarea de usuario', icon: User, color: 'text-sky-400' },
  ServiceTask: { label: 'Tarea de servicio', icon: Cpu, color: 'text-cyan-400' },
  ManualTask: { label: 'Tarea manual', icon: Hand, color: 'text-amber-400' },
  ExclusiveGateway: { label: 'Decisión (XOR)', icon: GitBranch, color: 'text-yellow-400' },
  ParallelGateway: { label: 'Paralelo (AND)', icon: GitFork, color: 'text-violet-400' },
  QualityCheckpointEvent: { label: 'Punto de control', icon: ShieldCheck, color: 'text-emerald-400' },
  TimerBoundaryEvent: { label: 'Temporizador', icon: Timer, color: 'text-orange-400' },
  SubProcess: { label: 'Subproceso', icon: Layers, color: 'text-indigo-400' }
};

function typeLabel(n: DraftNode): string {
  const info = TYPE_INFO[n.type as BpmnNodeType];
  if (n.type.includes('Gateway') && !n.title) return n.type === 'ParallelGateway' ? 'Unión (AND)' : 'Unión (XOR)';
  return info?.label || n.type;
}

const isTaskLike = (n: DraftNode) => /Task|SubProcess|QualityCheckpoint/.test(n.type);

export function resolveProjectGeneratorKey(
  project: { projectId?: string; fileName?: string; documentControl?: { createdAt?: string } } | null | undefined
): string | null {
  if (!project) return null;
  return project.projectId || project.documentControl?.createdAt || project.fileName || '__project__';
}

export function shouldResetGeneratorForProject(prevKey: string | null, nextKey: string | null): boolean {
  return prevKey !== nextKey;
}

export interface AiFallbackBannerProps {
  error: string;
  isRetrying: boolean;
  onRetry: () => void;
}

export const AiFallbackBanner: React.FC<AiFallbackBannerProps> = ({ error, isRetrying, onRetry }) => (
  <div
    role="alert"
    className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
  >
    <div className="flex items-start gap-2 text-xs text-amber-200">
      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-400" />
      <div>
        <p className="font-bold text-amber-100">La IA no respondió. Se usó el analizador local.</p>
        <p className="text-[11px] text-amber-200/85 mt-0.5">Detalle: {error}</p>
      </div>
    </div>
    <button
      type="button"
      onClick={onRetry}
      disabled={isRetrying}
      className="self-start sm:self-center shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-100 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait"
    >
      <RefreshCw className={`w-3.5 h-3.5 ${isRetrying ? 'animate-spin' : ''}`} />
      <span>{isRetrying ? 'Reintentando…' : 'Reintentar con IA'}</span>
    </button>
  </div>
);

export const TextToDiagramModal: React.FC = () => {
  const { isTextToDiagramModalOpen, setTextToDiagramModalOpen, showNotification, setActiveView } = useUiStore();
  const { currentProject, setProjectData, pushSnapshot } = useProjectStore();

  const [customTitle, setCustomTitle] = useState('');
  const [inputText, setInputText] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [loadedFileName, setLoadedFileName] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftDiagram | null>(null);
  const [showCommandsGuide, setShowCommandsGuide] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  // Modo IA (PST-126): apagado por defecto; solo se ofrece si el servidor tiene la IA configurada.
  const [useAi, setUseAi] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [draftSource, setDraftSource] = useState<'ai' | 'local'>('local');
  const [aiFallbackError, setAiFallbackError] = useState<string | null>(null);
  const aiAvailable = TEXT_TO_BPMN_AI_ENABLED && hasGeminiAccess();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const currentProjectKey = resolveProjectGeneratorKey(currentProject);
  const lastProjectKeyRef = useRef<string | null>(currentProjectKey);
  const projectChanged = shouldResetGeneratorForProject(lastProjectKeyRef.current, currentProjectKey);

  useEffect(() => {
    if (shouldResetGeneratorForProject(lastProjectKeyRef.current, currentProjectKey)) {
      lastProjectKeyRef.current = currentProjectKey;
      setCustomTitle('');
      setInputText('');
      setLoadedFileName(null);
      setDraft(null);
      setDraftSource('local');
      setAiFallbackError(null);
      setShowCommandsGuide(false);
      setConfirmReplace(false);
    }
  }, [currentProjectKey]);

  const lint = useMemo(() => (draft && !projectChanged ? lintDraft(draft) : null), [draft, projectChanged]);
  const warnings = useMemo(() => {
    if (!lint) return [];
    const nodeIds = new Set(lint.draft.nodes.map((n) => n.id));
    return [...lint.draft.warnings.filter((w) => !w.nodeId || nodeIds.has(w.nodeId)), ...lint.warnings];
  }, [lint]);

  if (!isTextToDiagramModalOpen) return null;

  const existingWorkNodes = (currentProject?.nodes || []).filter((n) => n.type !== 'PoolLane' && n.type !== 'StickyNote').length;

  const close = () => {
    setTextToDiagramModalOpen(false);
    setDraft(null);
    setAiFallbackError(null);
    setShowCommandsGuide(false);
    setConfirmReplace(false);
  };

  const handleInsertCommandTemplate = (template: string, commandTitle: string) => {
    setInputText((prev) => {
      const trimmed = prev.trimEnd();
      return trimmed ? `${trimmed}\n${template}` : template;
    });
    showNotification(`Plantilla "${commandTitle}" agregada al editor.`, 'success');
  };

  const handleLoadFullExample = (cleanExample: string) => {
    setInputText(cleanExample);
    setLoadedFileName(null);
    if (!customTitle.trim()) {
      setCustomTitle('Gestión y Aprobación de Pedidos de Compra');
    }
    setShowCommandsGuide(false);
    showNotification('Ejemplo práctico cargado en el editor (sin llaves). Hacé clic en "Analizar texto".', 'success');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsExtracting(true);
    try {
      const extracted = await DocumentExtractorService.extractDocument(file);
      if (!customTitle.trim()) {
        setCustomTitle(extracted.title);
      }
      setInputText(extracted.content);
      setLoadedFileName(file.name);
      showNotification(`Documento "${file.name}" cargado (${extracted.wordCount} palabras).`, 'success');
    } catch (err: any) {
      showNotification(err.message || 'Error al procesar el archivo seleccionado.', 'error');
    } finally {
      setIsExtracting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const runAnalysis = async (retryAi = false) => {
    if (isAnalyzing) return;
    if (!currentProject) {
      showNotification('Abre o crea primero un proyecto para generar el diagrama en el lienzo.', 'warning');
      return;
    }
    if (!inputText.trim()) {
      showNotification('Escribe, pega o carga un documento con la descripción del proceso.', 'warning');
      return;
    }
    const orgChartId = currentProject.linkedOrgChartId;
    let orgChartNodes =
      orgChartId && useOrgChartStore.getState().currentOrgChart?.id === orgChartId
        ? useOrgChartStore.getState().currentOrgChart?.nodes
        : orgChartId
        ? useOrgChartStore.getState().nodesCacheByChartId[orgChartId]
        : undefined;

    if (orgChartId && (!orgChartNodes || orgChartNodes.length === 0)) {
      try {
        const res = await OrgChartService.get(orgChartId);
        orgChartNodes = res.orgChart?.nodes;
      } catch {
        // Sin acceso o desconectado: continúa con carriles del proyecto y catálogo
      }
    }

    const roles = mergePrioritizedRoleCatalog({
      orgChartId: orgChartId || undefined,
      orgChartNodes,
      projectLanes: currentProject.pools[0]?.lanes,
      catalogRoles: MasterCatalogsService.getCatalogsSync().roles
    });

    let aiFailure: string | null = null;
    if ((useAi || retryAi) && aiAvailable) {
      setIsAnalyzing(true);
      const res = await generateDraftWithAi(inputText, roles);
      setIsAnalyzing(false);
      if ('draft' in res) {
        setDraft(res.draft);
        setDraftSource('ai');
        setAiFallbackError(null);
        setConfirmReplace(false);
        return;
      }
      aiFailure = res.error;
      showNotification(`La IA no respondió (${res.error}). Se usó el analizador local.`, 'warning');
    }

    setAiFallbackError(aiFailure);
    if (retryAi && draft) {
      // Ya hay borrador visible en Paso 2 y falló el reintento: actualizar el aviso conservando el texto y ediciones.
      return;
    }

    const parsed = parseToDraft(inputText, roles);
    if (!parsed || parsed.nodes.length === 0) {
      showNotification('No encontré pasos en el texto. Escribí una acción por oración o por línea.', 'warning');
      return;
    }
    setDraft(parsed);
    setDraftSource('local');
    setConfirmReplace(false);
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAnalysis(false);
  };

  const apply = (mode: GeneratedApplyMode) => {
    if (!currentProject || !lint) return;
    if (mode === 'replace' && existingWorkNodes > 0 && !confirmReplace) {
      setConfirmReplace(true);
      return;
    }
    const built = draftToDiagram(lint.draft);
    pushSnapshot(mode === 'replace' ? 'Antes de reemplazar el diagrama desde texto' : 'Antes de agregar un diagrama desde texto');
    const updated = applyGeneratedDiagram(currentProject, built, mode, customTitle.trim() || undefined);
    setProjectData(updated);
    setActiveView('CANVAS');
    close();
    const unlinkedNames = currentProject.linkedOrgChartId
      ? built.lanes.filter((l) => !l.orgNodeId).map((l) => l.name)
      : [];
    const orgUnlinkedNote =
      unlinkedNames.length > 0
        ? ` Sin vincular al organigrama (sin coincidencia exacta): ${unlinkedNames.join(', ')}.`
        : '';
    const pending = warnings.length > 0 && !orgUnlinkedNote ? ` Revisá ${warnings.length} advertencia(s) en la vista previa.` : '';
    const hasWarn = warnings.length > 0 || unlinkedNames.length > 0;
    showNotification(
      `${mode === 'replace' ? 'Diagrama generado' : 'Fragmento agregado'}: ${built.lanes.length} carriles y ${built.nodes.length} elementos.${orgUnlinkedNote}${pending} Ctrl+Z para deshacer.`,
      hasWarn ? 'warning' : 'success'
    );
  };

  const vaultItems = currentProject?.documentationVault?.items || [];
  const view = lint?.draft;
  const laneName = (key: string | null) => view?.lanes.find((l) => l.key === key)?.name || '—';
  const outLabels = (id: string) =>
    (view?.edges || [])
      .filter((e) => e.source === id && e.label)
      .map((e) => e.label)
      .join(' · ');

  return (
    <div className="ps-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn select-none">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Generador de diagramas desde texto"
        className="ps-modal-panel ps-touch bg-theme-surface border border-theme-border rounded-2xl w-full max-w-4xl max-h-[88dvh] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="ps-modal-header px-4 sm:px-6 py-4 border-b border-theme-border bg-theme-surface-subtle flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="hidden sm:block p-2.5 rounded-xl bg-gradient-to-br from-sky-500/20 to-purple-500/20 border border-sky-500/40 text-sky-400">
              <Wand2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-theme-text">
                {showCommandsGuide
                  ? 'Comandos de Carga — Texto a BPMN'
                  : draft
                    ? 'Vista previa del diagrama'
                    : 'Generador de Diagramas BPMN desde Texto'}
              </h2>
              <p className="text-xs text-theme-text-muted">
                {showCommandsGuide
                  ? 'Revisá cada comando soportado, su formato con [ ] y un ejemplo práctico con { }.'
                  : draft
                    ? 'Revisá carriles, pasos y advertencias antes de aplicarlo al lienzo.'
                    : 'Convierte la descripción de un procedimiento en carriles, tareas, decisiones y conectores.'}
              </p>
            </div>
          </div>

          <button
            onClick={close}
            aria-label="Cerrar"
            className="shrink-0 p-2 rounded-xl text-theme-text-muted hover:text-theme-text hover:bg-theme-surface cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {showCommandsGuide ? (
          /* ---------------------- Guía: Comandos de Carga (PST-127) ---------------------- */
          <TextToBpmnCommandsView
            onBack={() => setShowCommandsGuide(false)}
            onInsertTemplate={handleInsertCommandTemplate}
            onLoadFullExample={handleLoadFullExample}
          />
        ) : !draft || !view ? (
          /* ------------------------------ Paso 1: texto ------------------------------ */
          <form onSubmit={handleAnalyze} className="ps-modal-body flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            <div>
              <label className="block text-[11px] font-mono font-bold text-theme-text-muted uppercase mb-1">
                Título del Proceso (Opcional - actualiza la cabecera al reemplazar)
              </label>
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder={currentProject?.documentControl.documentTitle || 'Ej: Procedimiento de Atención y Resolución de Reclamos'}
                className="w-full px-3.5 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:border-theme-accent focus:outline-none"
              />
            </div>

            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-sky-500/10 via-purple-500/10 to-indigo-500/10 border border-sky-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center space-x-1.5 text-xs font-bold text-theme-text">
                  <Upload className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>Cargar documento (.pdf, .docx, .txt, .md)</span>
                </div>
                <p className="text-[11px] text-theme-text-muted truncate">
                  {loadedFileName ? (
                    <span className="text-emerald-400 font-semibold flex items-center gap-1">
                      <FileCheck className="w-3.5 h-3.5" />
                      Documento activo: {loadedFileName}
                    </span>
                  ) : (
                    'Sube una ordenanza, manual, instructivo o descripción y se extraerán las etapas operativas.'
                  )}
                </p>
              </div>

              <div>
                <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".pdf,.docx,.doc,.txt,.md,.json" className="hidden" />
                <button
                  type="button"
                  disabled={isExtracting}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-2 rounded-xl bg-theme-surface hover:bg-sky-500/20 border border-sky-500/40 text-xs font-bold text-sky-400 hover:text-white transition-all flex items-center space-x-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {isExtracting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Extrayendo...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      <span>Examinar Archivo</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {vaultItems.length > 0 && (
              <div className="p-3 rounded-xl bg-theme-surface-subtle border border-theme-border flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-mono text-theme-accent font-bold flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" />
                  Importar desde tu Bóveda Documental:
                </span>
                {vaultItems.map((vi) => (
                  <button
                    key={vi.id}
                    type="button"
                    onClick={() => {
                      setInputText(vi.content);
                      setLoadedFileName(vi.title);
                      if (!customTitle.trim()) setCustomTitle(vi.title);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-theme-surface hover:bg-theme-accent/20 border border-theme-border text-[11px] text-theme-text font-medium cursor-pointer"
                  >
                    {vi.title}
                  </button>
                ))}
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label htmlFor="text2bpmn-input" className="text-[11px] font-mono font-bold text-theme-text-muted uppercase">
                  Describe o edita los pasos del proceso *
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="hidden sm:inline text-[11px] text-emerald-400 font-mono">
                    Roles, decisiones ("si…; si no…"), paralelos, bucles y plazos
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCommandsGuide(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-[11px] font-bold text-sky-400 hover:text-white transition-all cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>Comandos de Carga</span>
                  </button>
                </div>
              </div>
              <textarea
                id="text2bpmn-input"
                rows={10}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                required
                placeholder={
                  'Un paso por línea u oración. Ejemplo:\n' +
                  '1. Mesa de Entradas recibe el expediente.\n' +
                  '2. Mesa de Entradas controla que la documentación esté completa.\n' +
                  '3. Si la documentación no está completa, Mesa de Entradas solicita subsanación y vuelve al paso 1.\n' +
                  '4. Asuntos Jurídicos emite el dictamen dentro de los 5 días hábiles.\n' +
                  '5. Fin: expediente resuelto.'
                }
                className="w-full p-4 rounded-2xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text leading-relaxed focus:border-theme-accent focus:outline-none font-sans select-text"
              />
            </div>

            {aiAvailable && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-theme-surface-subtle border border-theme-border cursor-pointer">
                <input
                  type="checkbox"
                  checked={useAi}
                  onChange={(e) => setUseAi(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-purple-500 cursor-pointer"
                />
                <span className="text-xs text-theme-text">
                  <span className="font-bold flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-purple-400" /> Usar IA (Gemini)
                  </span>
                  <span className="block text-[11px] text-theme-text-muted">
                    Para textos poco estructurados. El resultado se valida y pasa por la misma vista previa; si la IA falla, se usa el analizador local.
                  </span>
                </span>
              </label>
            )}

            <div className="ps-modal-footer flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <p className="text-[11px] text-theme-text-muted">
                Nada cambia en el lienzo hasta que confirmes en la vista previa.
              </p>
              <button
                type="submit"
                disabled={isAnalyzing}
                className="flex items-center justify-center space-x-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#3B82F6] hover:brightness-110 text-white text-xs font-bold shadow-lg shadow-blue-500/25 cursor-pointer disabled:opacity-60 disabled:cursor-wait"
              >
                {isAnalyzing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                <span>{isAnalyzing ? 'Analizando con IA…' : 'Analizar texto'}</span>
              </button>
            </div>
          </form>
        ) : (
          /* --------------------------- Paso 2: vista previa --------------------------- */
          <>
            <div className="ps-modal-body flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 max-md:!pb-4">
              {/* Resumen */}
              <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                <span className="px-2.5 py-1 rounded-lg bg-theme-surface-subtle border border-theme-border text-theme-text">
                  {view.lanes.length} carriles
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-theme-surface-subtle border border-theme-border text-theme-text">
                  {view.nodes.length} elementos · {view.edges.length} conexiones
                </span>
                <span
                  className={`px-2.5 py-1 rounded-lg border ${
                    warnings.length > 0 ? 'bg-amber-500/10 border-amber-500/40 text-amber-400' : 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400'
                  }`}
                >
                  {warnings.length > 0 ? `${warnings.length} advertencia(s)` : 'Sin advertencias'}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-theme-surface-subtle border border-theme-border text-theme-text-muted flex items-center gap-1">
                  {draftSource === 'ai' ? (
                    <>
                      <Sparkles className="w-3 h-3 text-purple-400" /> Generado con IA (Gemini)
                    </>
                  ) : (
                    'Analizador local'
                  )}
                </span>
              </div>

              {aiFallbackError && draftSource === 'local' && (
                <AiFallbackBanner
                  error={aiFallbackError}
                  isRetrying={isAnalyzing}
                  onRetry={() => { void runAnalysis(true); }}
                />
              )}

              {/* Advertencias */}
              {warnings.length > 0 && (
                <section aria-label="Advertencias" className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1.5">
                  {warnings.map((w, i) => (
                    <p key={`${w.code}-${i}`} className="flex items-start gap-2 text-xs text-amber-200">
                      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-400" />
                      <span>{w.message}</span>
                    </p>
                  ))}
                </section>
              )}

              {/* Carriles */}
              <section aria-label="Carriles detectados" className="space-y-2">
                <h3 className="text-[11px] font-mono font-bold uppercase text-theme-text-muted">Carriles detectados</h3>
                <div className="space-y-2">
                  {view.lanes.map((lane, idx) => {
                    const count = view.nodes.filter((n) => n.laneKey === lane.key && isTaskLike(n)).length;
                    return (
                      <div key={lane.key} className="flex flex-wrap items-center gap-2 p-2 rounded-xl bg-theme-surface-subtle border border-theme-border">
                        <span className="text-[11px] font-mono text-theme-text-muted w-6 text-center">{idx + 1}</span>
                        <input
                          key={`${lane.key}-${lane.name}`}
                          type="text"
                          defaultValue={lane.name}
                          aria-label={`Nombre del carril ${idx + 1}`}
                          onBlur={(e) => e.target.value.trim() !== lane.name && setDraft((d) => (d ? renameLane(d, lane.key, e.target.value) : d))}
                          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                          className="flex-1 min-w-[10rem] px-2.5 py-1.5 rounded-lg bg-theme-surface border border-theme-border text-xs font-semibold text-theme-text focus:border-theme-accent outline-none select-text"
                        />
                        <span className="text-[11px] text-theme-text-muted whitespace-nowrap">{count} tarea(s)</span>
                        {view.lanes.length > 1 && (
                          <select
                            value=""
                            aria-label={`Fusionar el carril ${lane.name} con otro`}
                            onChange={(e) => e.target.value && setDraft((d) => (d ? mergeLanes(d, lane.key, e.target.value) : d))}
                            className="px-2 py-1.5 rounded-lg bg-theme-surface border border-theme-border text-[11px] text-theme-text cursor-pointer"
                          >
                            <option value="">Fusionar con…</option>
                            {view.lanes
                              .filter((o) => o.key !== lane.key)
                              .map((o) => (
                                <option key={o.key} value={o.key}>
                                  {o.name}
                                </option>
                              ))}
                          </select>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Pasos */}
              <section aria-label="Pasos detectados" className="space-y-2">
                <h3 className="text-[11px] font-mono font-bold uppercase text-theme-text-muted">Pasos detectados</h3>
                <ol className="space-y-1.5">
                  {view.nodes.map((n) => {
                    const info = TYPE_INFO[n.type as BpmnNodeType];
                    const Icon = info?.icon || FileText;
                    const labels = n.type.includes('Gateway') ? outLabels(n.id) : '';
                    return (
                      <li key={n.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 p-2.5 rounded-xl bg-theme-surface-subtle border border-theme-border">
                        <span className="text-[11px] font-mono text-theme-text-muted w-6 text-center" title="Paso del texto">
                          {n.stepNumber}
                        </span>
                        <span className={`flex items-center gap-1.5 text-[11px] font-bold w-36 shrink-0 ${info?.color || 'text-theme-text-muted'}`}>
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          {typeLabel(n)}
                        </span>
                        <div className="flex-1 min-w-[12rem] space-y-1">
                          {n.type.includes('Gateway') && !n.title ? (
                            <span className="text-xs text-theme-text-muted italic">(unión de ramas)</span>
                          ) : (
                            <input
                              key={`${n.id}-${n.title}`}
                              type="text"
                              defaultValue={n.title}
                              aria-label={`Título del paso ${n.stepNumber}: ${n.title}`}
                              onBlur={(e) =>
                                e.target.value.trim() !== n.title &&
                                setDraft((d) => (d ? renameDraftNodeTitle(d, n.id, e.target.value) : d))
                              }
                              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                              className="w-full px-2.5 py-1 rounded-lg bg-theme-surface border border-theme-border text-xs font-semibold text-theme-text focus:border-theme-accent outline-none select-text"
                            />
                          )}
                          {labels && <span className="block text-[11px] font-normal text-theme-text-muted">Salidas: {labels}</span>}
                        </div>
                        {isTaskLike(n) ? (
                          <select
                            value={n.laneKey || ''}
                            aria-label={`Carril del paso "${n.title}"`}
                            onChange={(e) => setDraft((d) => (d ? setNodeLane(d, n.id, e.target.value) : d))}
                            className={`px-2 py-1.5 rounded-lg bg-theme-surface border text-[11px] text-theme-text cursor-pointer max-w-[12rem] ${
                              n.laneInferred ? 'border-amber-500/60' : 'border-theme-border'
                            }`}
                          >
                            {view.lanes.map((l) => (
                              <option key={l.key} value={l.key}>
                                {l.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-[11px] text-theme-text-muted max-w-[12rem] truncate">{laneName(n.laneKey)}</span>
                        )}
                        {n.laneInferred && isTaskLike(n) && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30">rol inferido</span>
                        )}
                        {n.sla && (
                          <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-theme-surface border border-theme-border text-theme-text">
                            ⏱ {slaLabel(n.sla)}
                          </span>
                        )}
                        {n.tool && (
                          <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-theme-surface border border-theme-border text-sky-300">{n.tool}</span>
                        )}
                        {view.nodes.length > 1 && !(n.type === 'StartEvent' && view.nodes.filter((x) => x.type === 'StartEvent').length <= 1) && (
                          <button
                            type="button"
                            onClick={() => setDraft((d) => (d ? removeDraftStep(d, n.id) : d))}
                            aria-label={`Quitar paso ${n.title || typeLabel(n)}`}
                            title="Quitar este paso manteniendo la continuidad del flujo"
                            className="p-1.5 rounded-lg text-theme-text-muted hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/30 transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </section>

              {confirmReplace && (
                <div ref={(el) => el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })} role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/40 text-xs text-red-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
                  <span>
                    Esto reemplaza las {existingWorkNodes} figuras del lienzo actual por el diagrama nuevo. Podés deshacerlo con Ctrl+Z.
                    Si preferís conservarlas, usá <strong>Agregar al diagrama</strong>.
                  </span>
                </div>
              )}
            </div>

            <div className="ps-modal-footer px-4 sm:px-6 py-3 border-t border-theme-border bg-theme-surface-subtle flex flex-wrap items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setDraft(null);
                  setConfirmReplace(false);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-theme-surface hover:bg-theme-surface-hover border border-theme-border text-xs font-semibold text-theme-text cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Volver a editar</span>
              </button>
              <div className="flex flex-wrap items-center gap-2 max-md:w-full">
                <button
                  type="button"
                  onClick={() => apply('append')}
                  disabled={existingWorkNodes === 0}
                  title={existingWorkNodes === 0 ? 'El lienzo está vacío: usá Reemplazar' : undefined}
                  className="max-md:flex-1 flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-theme-surface hover:bg-theme-surface-hover border border-theme-border text-xs font-semibold text-theme-text cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <SquarePlus className="w-3.5 h-3.5" />
                  <span>Agregar al diagrama</span>
                </button>
                <button
                  type="button"
                  onClick={() => apply('replace')}
                  className={`max-md:flex-1 flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-bold shadow-lg cursor-pointer ${
                    confirmReplace ? 'bg-red-600 hover:bg-red-500' : 'bg-gradient-to-r from-[#0284C7] to-[#3B82F6] hover:brightness-110'
                  }`}
                >
                  {confirmReplace ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Replace className="w-3.5 h-3.5" />}
                  <span>{confirmReplace ? 'Sí, reemplazar' : 'Reemplazar diagrama'}</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
