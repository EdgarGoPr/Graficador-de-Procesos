import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Node
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  Clock,
  Eye,
  Home,
  Layers,
  Maximize2,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  X,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import { EDGE_TYPES, NODE_TYPES, sortNodesByHierarchy } from '../canvas/flowTypes';
import { ExportRenderContext } from '../export/ExportRenderContext';
import {
  classifyPublicShareError,
  getPublicShareThemeColors,
  readPublicShareTheme,
  ShareLinkService,
  writePublicShareTheme,
  type PublicSharedProject,
  type PublicShareErrorInfo,
  type PublicShareThemeMode
} from '../../services/shareLinkService';
import type { BpmnNodeData } from '../../types/process';
import { applyThemeToDocument } from '../../types/theme';
import { formatListDateLong, formatListDateOnly, formatListDateShort } from '../../utils/dashboardListView';
import {
  canOpenSharedSubProcess,
  countSharedSubProcessNodes,
  resolveSharedGraphForPath,
  type SharedSubProcessPathItem
} from '../../utils/sharedSubProcess';

const NODE_TYPE_LABELS_ES: Record<string, string> = {
  StartEvent: 'Evento de Inicio',
  EndEvent: 'Evento de Fin',
  UserTask: 'Tarea de Usuario',
  ServiceTask: 'Tarea de Servicio',
  ManualTask: 'Tarea Manual',
  ExclusiveGateway: 'Compuerta Exclusiva (XOR)',
  ParallelGateway: 'Compuerta Paralela (AND)',
  QualityCheckpointEvent: 'Punto de Control de Calidad',
  TimerBoundaryEvent: 'Evento de Tiempo / Plazo',
  SubProcess: 'Subproceso',
  PoolLane: 'Carril / Área Funcional',
  StickyNote: 'Nota / Comentario'
};

const RISK_LEVEL_ES: Record<string, string> = {
  LOW: 'Baja',
  MEDIUM: 'Media',
  HIGH: 'Alta'
};

const CONTROL_TYPE_ES: Record<string, string> = {
  PREVENTIVE: 'Preventivo',
  DETECTIVE: 'Detectivo',
  CORRECTIVE: 'Correctivo'
};

const SEVERITY_ES: Record<string, string> = {
  CRITICAL: 'Crítica',
  MAJOR: 'Mayor',
  MINOR: 'Menor'
};

function formatStatusLabel(project: PublicSharedProject): { label: string; cls: string } {
  if (project.status === 'EFFECTIVE') {
    return {
      label: 'Vigente',
      cls: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 border-emerald-500/30'
    };
  }
  if (project.status === 'APPROVED') {
    return {
      label: 'Aprobado',
      cls: 'text-sky-700 dark:text-sky-300 bg-sky-500/15 border-sky-500/30'
    };
  }
  if (project.status === 'IN_REVIEW') {
    return {
      label: 'En Revisión',
      cls: 'text-amber-700 dark:text-amber-300 bg-amber-500/15 border-amber-500/30'
    };
  }
  if (project.isFrozenVersion) {
    return {
      label: 'Congelada',
      cls: 'text-sky-700 dark:text-sky-300 bg-sky-500/15 border-sky-500/30'
    };
  }
  return {
    label: 'Borrador',
    cls: 'text-amber-700 dark:text-amber-300 bg-amber-500/15 border-amber-500/30'
  };
}

function formatSlaText(data: BpmnNodeData): string | null {
  const sla = data.slaDuration;
  if (!sla || sla.enabled === false || !sla.value || sla.value <= 0) return null;
  const unit =
    sla.unit === 'HOURS'
      ? sla.value === 1
        ? 'hora'
        : 'horas'
      : sla.unit === 'BUSINESS_DAYS'
        ? sla.value === 1
          ? 'día hábil'
          : 'días hábiles'
        : sla.value === 1
          ? 'día corrido'
          : 'días corridos';
  return `${sla.value} ${unit}${sla.isPeremptory ? ' (Perentorio)' : ''}`;
}

interface ViewerCanvasProps {
  project: PublicSharedProject;
  subProcessPath: SharedSubProcessPathItem[];
  selectedNodeId: string | null;
  isDark: boolean;
  dotGridColor: string;
  onSelectNode: (node: Node<BpmnNodeData> | null) => void;
  onEnterSubProcess: (node: Node<BpmnNodeData>) => void;
  onLeaveSubProcess: () => void;
  onJumpToPathIndex: (index: number) => void;
}

const PublicViewerCanvasInternal: React.FC<ViewerCanvasProps> = ({
  project,
  subProcessPath,
  selectedNodeId,
  isDark,
  dotGridColor,
  onSelectNode,
  onEnterSubProcess,
  onLeaveSubProcess,
  onJumpToPathIndex
}) => {
  const { zoomIn, zoomOut, fitView, setCenter, getViewport } = useReactFlow();
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const activeGraph = useMemo(
    () => resolveSharedGraphForPath(project, subProcessPath),
    [project, subProcessPath]
  );

  const sortedNodes = useMemo(() => {
    const raw = Array.isArray(activeGraph.nodes) ? activeGraph.nodes : [];
    return sortNodesByHierarchy(raw).map((n) => ({
      ...n,
      draggable: false,
      selectable: false,
      connectable: false
    }));
  }, [activeGraph.nodes]);

  const edges = useMemo(() => {
    return (Array.isArray(activeGraph.edges) ? activeGraph.edges : []).map((e) => ({
      ...e,
      selectable: false,
      focusable: false
    }));
  }, [activeGraph.edges]);

  const levelKey = useMemo(
    () => `${project.code || ''}:${subProcessPath.map((p) => p.id).join('>')}`,
    [project.code, subProcessPath]
  );
  const prevLevelKeyRef = useRef<string | null>(null);
  const clickTimerRef = useRef<number | null>(null);
  const breadcrumbsNavRef = useRef<HTMLDivElement | null>(null);

  const clearPendingClickTimer = useCallback(() => {
    if (clickTimerRef.current !== null) {
      window.clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearPendingClickTimer, [clearPendingClickTimer]);

  useEffect(() => {
    if (prevLevelKeyRef.current === levelKey) return;
    prevLevelKeyRef.current = levelKey;
    const t = setTimeout(() => {
      fitView({ padding: 0.12, duration: 220 });
    }, 45);
    return () => clearTimeout(t);
  }, [levelKey, fitView]);

  // En móvil (390 px), desplazar las migas de pan automáticamente hasta el nivel actual (PST-206)
  useEffect(() => {
    if (subProcessPath.length === 0) return;
    const raf = window.requestAnimationFrame(() => {
      const nav = breadcrumbsNavRef.current;
      if (!nav) return;
      const active = nav.querySelector<HTMLElement>('[data-active-crumb="true"]');
      if (active) {
        const targetLeft = Math.max(0, active.offsetLeft + active.offsetWidth - nav.clientWidth + 16);
        nav.scrollTo({ left: targetLeft, behavior: 'smooth' });
      } else {
        nav.scrollTo({ left: nav.scrollWidth, behavior: 'smooth' });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [subProcessPath]);

  // Si el panel lateral cubre el nodo recién seleccionado (por ej. Fin a la derecha o abajo en móvil),
  // desplazar suavemente la vista para que el nodo siga visible y accesible (PST-207 · 1.8)
  useEffect(() => {
    if (!selectedNodeId) return;
    const targetNode = activeGraph.nodes.find((n) => n.id === selectedNodeId);
    if (!targetNode || !wrapperRef.current) return;

    const raf = window.requestAnimationFrame(() => {
      const rect = wrapperRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      const vp = getViewport();
      const zoom = vp.zoom || 1;
      const nodeW = Number(targetNode.measured?.width ?? targetNode.width ?? 180);
      const nodeH = Number(targetNode.measured?.height ?? targetNode.height ?? 100);
      const screenLeft = rect.left + vp.x + targetNode.position.x * zoom;
      const screenTop = rect.top + vp.y + targetNode.position.y * zoom;
      const screenRight = screenLeft + nodeW * zoom;
      const screenBottom = screenTop + nodeH * zoom;

      const isMobile = window.innerWidth < 768;
      const safeBottom = isMobile ? window.innerHeight * 0.35 : rect.bottom;
      const needsRecenter =
        screenLeft < rect.left + 16 ||
        screenRight > rect.right - 16 ||
        screenTop < rect.top + 16 ||
        screenBottom > safeBottom - 12;

      if (needsRecenter) {
        const flowCenterX = targetNode.position.x + nodeW / 2;
        const rawCenterY = targetNode.position.y + nodeH / 2;
        const offsetY = isMobile ? ((rect.bottom - safeBottom) / 2) / zoom : 0;
        setCenter(flowCenterX, rawCenterY + offsetY, { zoom, duration: 240 });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [selectedNodeId, activeGraph.nodes, getViewport, setCenter]);

  const handleNodeClick = useCallback(
    (_e: React.MouseEvent, rawNode: Node) => {
      const node = rawNode as Node<BpmnNodeData>;
      const nodeType = node.data?.nodeType || node.type;
      const needsDoubleClickWindow =
        nodeType === 'SubProcess' || (nodeType === 'EndEvent' && subProcessPath.length > 0);
      clearPendingClickTimer();
      if (needsDoubleClickWindow) {
        // Tolerar doble clic lento (400 ms) sin que el panel tape Fin o Subproceso antes del 2.º clic (PST-207 · 1.8)
        clickTimerRef.current = window.setTimeout(() => {
          clickTimerRef.current = null;
          onSelectNode(node);
        }, 400);
      } else {
        onSelectNode(node);
      }
    },
    [clearPendingClickTimer, onSelectNode, subProcessPath.length]
  );

  const handleNodeDoubleClick = useCallback(
    (_e: React.MouseEvent, rawNode: Node) => {
      clearPendingClickTimer();
      const node = rawNode as Node<BpmnNodeData>;
      const nodeType = node.data?.nodeType || node.type;
      if (nodeType === 'SubProcess') {
        onEnterSubProcess(node);
      } else if (nodeType === 'EndEvent' && subProcessPath.length > 0) {
        onLeaveSubProcess();
      }
    },
    [clearPendingClickTimer, onEnterSubProcess, onLeaveSubProcess, subProcessPath.length]
  );

  const handleOpenSubProcessById = useCallback(
    (nodeId: string) => {
      clearPendingClickTimer();
      const target = activeGraph.nodes.find((n) => n.id === nodeId);
      if (target) onEnterSubProcess(target);
    },
    [activeGraph.nodes, clearPendingClickTimer, onEnterSubProcess]
  );

  const handlePaneClick = useCallback(() => {
    clearPendingClickTimer();
    onSelectNode(null);
  }, [clearPendingClickTimer, onSelectNode]);

  const handleFitView = useCallback(() => {
    fitView({ padding: 0.12, duration: 250 });
  }, [fitView]);

  return (
    <div ref={wrapperRef} className="relative flex-1 h-full w-full overflow-hidden">
      <ExportRenderContext.Provider
        value={{
          isExport: true,
          edgeStyle: project.edgeStyle,
          isDark,
          onOpenSubProcess: handleOpenSubProcessById
        }}
      >
        <ReactFlow
          nodes={sortedNodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          edgeTypes={EDGE_TYPES}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          panOnDrag={true}
          zoomOnScroll={true}
          zoomOnPinch={true}
          zoomOnDoubleClick={false}
          minZoom={0.1}
          maxZoom={2.5}
          fitView
          fitViewOptions={{ padding: 0.12 }}
          onNodeClick={handleNodeClick}
          onNodeDoubleClick={handleNodeDoubleClick}
          onPaneClick={handlePaneClick}
          proOptions={{ hideAttribution: true }}
          className="w-full h-full"
          style={{ backgroundColor: 'var(--theme-canvas-bg)' }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={22}
            size={1.2}
            color={dotGridColor}
          />
        </ReactFlow>
      </ExportRenderContext.Provider>

      {/* Migas de pan solo lectura al navegar dentro de subprocesos ("Volver" fijo a la izquierda, PST-207 · 1.7) */}
      {subProcessPath.length > 0 && (
        <nav
          data-canvas-breadcrumbs="true"
          aria-label="Ruta de subprocesos"
          className="absolute top-3 left-3 right-3 sm:right-auto z-20 flex items-center bg-theme-surface/95 border border-theme-border/80 backdrop-blur-md px-3 py-1.5 rounded-xl shadow-xl gap-1.5 text-xs select-none max-w-[calc(100%-24px)] lg:max-w-[640px]"
        >
          <button
            type="button"
            onClick={onLeaveSubProcess}
            className="flex items-center gap-1 px-2.5 py-1 min-h-[34px] rounded-md border border-theme-border bg-theme-surface-subtle hover:bg-theme-surface-hover text-theme-text hover:text-indigo-500 dark:hover:text-indigo-300 text-[11px] font-bold shrink-0 transition-colors cursor-pointer"
            title="Volver al nivel anterior"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver</span>
          </button>
          <div className="w-[1px] h-4 bg-theme-border/80 mx-0.5 shrink-0" />
          <div
            ref={breadcrumbsNavRef}
            className="relative flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto breadcrumbs-scrollbar"
          >
            <button
              type="button"
              onClick={() => onJumpToPathIndex(-1)}
              className="flex items-center gap-1 px-2 py-1 min-h-[34px] rounded-md text-[11px] font-semibold text-theme-text-muted hover:text-theme-text hover:bg-theme-surface-subtle transition-colors shrink-0 cursor-pointer"
              title={`Volver al proceso principal: ${project.title}`}
            >
              <Home className="w-3 h-3 text-theme-accent shrink-0" />
              <span className="truncate max-w-[140px]">{project.code || 'Inicio'}</span>
            </button>
            {subProcessPath.map((step, idx) => {
              const isLast = idx === subProcessPath.length - 1;
              return (
                <React.Fragment key={step.id}>
                  <ChevronRight className="w-3.5 h-3.5 text-theme-text-muted/60 shrink-0" />
                  <button
                    type="button"
                    disabled={isLast}
                    data-active-crumb={isLast ? 'true' : undefined}
                    onClick={() => {
                      if (!isLast) onJumpToPathIndex(idx);
                    }}
                    title={step.title}
                    className={`flex items-center gap-1 px-2 py-1 min-h-[34px] rounded-md text-[11px] font-semibold max-w-[190px] shrink-0 transition-colors ${
                      isLast
                        ? 'bg-indigo-500/15 border border-indigo-500/35 text-indigo-800 dark:text-indigo-300 font-bold cursor-default'
                        : 'text-theme-text-muted hover:text-theme-text hover:bg-theme-surface-subtle cursor-pointer'
                    }`}
                  >
                    <Layers className="w-3 h-3 shrink-0" />
                    <span className="font-mono text-[10px] shrink-0">{step.standardId}</span>
                    <span className="truncate">{step.title}</span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </nav>
      )}

      {/* Controles de zoom y ajuste a pantalla (área táctil 44 px en móvil) */}
      <div className="absolute bottom-4 left-4 z-20 flex items-center gap-1 p-1 rounded-xl bg-theme-surface/95 border border-theme-border shadow-xl backdrop-blur-sm">
        <button
          type="button"
          onClick={() => zoomIn({ duration: 200 })}
          aria-label="Acercar diagrama"
          title="Acercar"
          className="min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-[34px] rounded-lg flex items-center justify-center text-theme-text hover:bg-theme-surface-subtle transition-colors cursor-pointer"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => zoomOut({ duration: 200 })}
          aria-label="Alejar diagrama"
          title="Alejar"
          className="min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-[34px] rounded-lg flex items-center justify-center text-theme-text hover:bg-theme-surface-subtle transition-colors cursor-pointer"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleFitView}
          aria-label="Ajustar diagrama a pantalla"
          title="Ajustar a pantalla"
          className="min-h-[44px] px-2.5 md:min-h-[34px] md:px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-semibold text-theme-text hover:bg-theme-surface-subtle transition-colors cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Ajustar</span>
        </button>
      </div>
    </div>
  );
};

interface PublicSharedProjectViewProps {
  token: string;
}

export const PublicSharedProjectView: React.FC<PublicSharedProjectViewProps> = ({ token }) => {
  const [project, setProject] = useState<PublicSharedProject | null>(null);
  const [errorInfo, setErrorInfo] = useState<PublicShareErrorInfo | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState<Node<BpmnNodeData> | null>(null);
  const [subProcessPath, setSubProcessPath] = useState<SharedSubProcessPathItem[]>([]);
  const [themeMode, setThemeMode] = useState<PublicShareThemeMode>(() => readPublicShareTheme());
  const isDark = themeMode === 'dark';
  const themeColors = useMemo(() => getPublicShareThemeColors(themeMode), [themeMode]);

  // Aplica el juego completo de variables CSS (--theme-*) antes del primer pintado sin alterar
  // las claves de localStorage de la app principal (PST-200).
  useLayoutEffect(() => {
    applyThemeToDocument(themeColors);
  }, [themeColors]);

  // Meta tags de privacidad y no indexación (noindex + no-referrer)
  useEffect(() => {
    const upsertMeta = (name: string, content: string) => {
      let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.name = name;
        document.head.appendChild(el);
      }
      el.content = content;
    };
    upsertMeta('robots', 'noindex, nofollow, noarchive');
    upsertMeta('referrer', 'no-referrer');
    document.title = 'ProcesStudio | Solo visualización';
  }, []);

  useEffect(() => {
    if (project?.title) {
      document.title = `${project.code ? `${project.code} · ` : ''}${project.title} — Solo visualización`;
    }
  }, [project]);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setErrorInfo(null);
    setProject(null);
    setSelectedNode(null);
    setSubProcessPath([]);

    ShareLinkService.fetchPublicSharedProject(token, controller.signal)
      .then((data) => {
        setProject(data);
        setIsLoading(false);
      })
      .catch((err: any) => {
        if (err?.name === 'AbortError') return;
        const status = typeof err?.status === 'number' ? err.status : 0;
        const serverMsg = typeof err?.message === 'string' ? err.message : undefined;
        setErrorInfo(classifyPublicShareError(status, serverMsg));
        setIsLoading(false);
      });

    return () => controller.abort();
  }, [token, retryTick]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedNode(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const handleEnterSubProcess = useCallback((node: Node<BpmnNodeData>) => {
    if (!canOpenSharedSubProcess(node)) {
      setSelectedNode(node);
      return;
    }
    setSubProcessPath((prev) => [
      ...prev,
      {
        id: node.id,
        standardId: node.data?.standardId || 'SUB',
        title: node.data?.title || 'Subproceso'
      }
    ]);
    setSelectedNode(null);
  }, []);

  const handleLeaveSubProcess = useCallback(() => {
    setSubProcessPath((prev) => (prev.length === 0 ? prev : prev.slice(0, -1)));
    setSelectedNode(null);
  }, []);

  const handleJumpToPathIndex = useCallback((index: number) => {
    setSubProcessPath((prev) => (index < 0 ? [] : prev.slice(0, index + 1)));
    setSelectedNode(null);
  }, []);

  const toggleTheme = () => {
    const nextMode: PublicShareThemeMode = isDark ? 'light' : 'dark';
    setThemeMode(nextMode);
    writePublicShareTheme(nextMode);
  };

  if (isLoading) {
    return (
      <div className="h-dvh w-full bg-theme-bg text-theme-text flex flex-col items-center justify-center px-4 text-center">
        <div className="w-9 h-9 border-4 border-theme-accent border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-mono text-theme-text-muted">Cargando diagrama compartido...</p>
      </div>
    );
  }

  if (errorInfo || !project) {
    const effective = errorInfo || classifyPublicShareError(404);
    return (
      <div className="h-dvh w-full bg-theme-bg text-theme-text flex flex-col items-center justify-center px-4 text-center relative">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          title={isDark ? 'Modo claro' : 'Modo oscuro'}
          className="absolute top-4 right-4 min-h-[38px] min-w-[38px] rounded-xl bg-theme-surface hover:bg-theme-surface-hover border border-theme-border text-theme-text flex items-center justify-center cursor-pointer shadow-sm"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
        <div className="max-w-md w-full p-6 rounded-2xl bg-theme-surface border border-theme-border shadow-xl space-y-3">
          <div className="w-11 h-11 mx-auto rounded-xl bg-theme-surface-subtle border border-theme-border flex items-center justify-center text-theme-text-muted">
            <Eye className="w-5 h-5" />
          </div>
          <h1 className="text-base font-bold text-theme-text">{effective.message}</h1>
          <p className="text-xs text-theme-text-muted">
            {effective.kind === 'unavailable'
              ? 'El enlace puede haber vencido, sido revocado o ya no existir. Solicitá un nuevo enlace al responsable del proceso.'
              : 'Ocurrió un inconveniente temporal al consultar el servidor.'}
          </p>
          {effective.canRetry && (
            <button
              type="button"
              onClick={() => setRetryTick((t) => t + 1)}
              className="mt-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-theme-accent hover:bg-theme-accent-hover text-white text-xs font-bold shadow-sm cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reintentar</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const statusBadge = formatStatusLabel(project);
  const selectedData = selectedNode?.data as BpmnNodeData | undefined;
  const selectedSla = selectedData ? formatSlaText(selectedData) : null;
  const selectedTypeLabel =
    NODE_TYPE_LABELS_ES[String(selectedData?.nodeType || selectedNode?.type || '')] || 'Elemento BPMN';
  const updatedLong = project.updatedAt ? formatListDateLong(project.updatedAt) : undefined;
  const updatedShort = project.updatedAt ? formatListDateShort(project.updatedAt) : null;
  const updatedMobile = project.updatedAt ? formatListDateOnly(project.updatedAt) : null;

  return (
    <div className="h-dvh w-full flex flex-col bg-theme-bg text-theme-text overflow-hidden">
      {/* Encabezado mínimo público: 2 líneas compactas en móvil (incluye fecha DD/MM/AA) y 1 línea en escritorio */}
      <header className="shrink-0 px-3 sm:px-5 py-2 sm:py-2.5 bg-theme-surface border-b border-theme-border flex items-center justify-between gap-2 sm:gap-3 z-30">
        <div className="min-w-0 flex-1 flex flex-col gap-1 sm:flex-row sm:items-center sm:flex-wrap sm:gap-2.5">
          {/* Línea 1 móvil / bloque principal escritorio: código + título */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 sm:order-2">
            {project.code && (
              <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-theme-surface-subtle border border-theme-border text-theme-accent text-[11px] sm:text-xs font-mono font-bold whitespace-nowrap shrink-0">
                {project.code}
              </span>
            )}
            <h1
              title={project.title}
              className="text-sm sm:text-base font-bold text-theme-text truncate min-w-0 flex-1 sm:flex-initial sm:max-w-[420px] md:max-w-[520px]"
            >
              {project.title}
            </h1>
          </div>

          {/* Línea 2 móvil / metadatos escritorio: Solo visualización + versión + estado + fecha visible también a 390 px */}
          <div className="flex items-center gap-1.5 min-w-0 flex-wrap sm:contents">
            <span className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-sky-500/15 border border-sky-500/35 text-sky-700 dark:text-sky-300 text-[10px] sm:text-[11px] font-bold whitespace-nowrap shrink-0 sm:order-1">
              <Eye className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span>Solo visualización</span>
            </span>
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-theme-text-muted sm:order-3">
              <span className="font-bold text-theme-text whitespace-nowrap shrink-0">v{project.version}</span>
              <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold whitespace-nowrap shrink-0 ${statusBadge.cls}`}>
                {statusBadge.label}
              </span>
              {updatedMobile && (
                <span title={updatedLong} className="sm:hidden whitespace-nowrap shrink-0">
                  {updatedMobile}
                </span>
              )}
              {updatedShort && (
                <span title={updatedLong} className="hidden sm:inline whitespace-nowrap shrink-0">
                  {updatedShort}
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          title={isDark ? 'Modo claro' : 'Modo oscuro'}
          className="min-h-[38px] min-w-[38px] rounded-xl bg-theme-surface-subtle hover:bg-theme-surface-hover border border-theme-border text-theme-text flex items-center justify-center shrink-0 cursor-pointer"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      {/* Lienzo + Panel de detalle solo lectura al hacer clic en un nodo */}
      <div className="flex-1 flex overflow-hidden relative">
        <ReactFlowProvider>
          <PublicViewerCanvasInternal
            project={project}
            subProcessPath={subProcessPath}
            selectedNodeId={selectedNode?.id ?? null}
            isDark={isDark}
            dotGridColor={themeColors.dotGridColor}
            onSelectNode={setSelectedNode}
            onEnterSubProcess={handleEnterSubProcess}
            onLeaveSubProcess={handleLeaveSubProcess}
            onJumpToPathIndex={handleJumpToPathIndex}
          />
        </ReactFlowProvider>

        {/* Detalle de nodo (solo lectura, texto plano seguro) */}
        {selectedNode && selectedData && (
          <aside
            aria-label="Detalle del elemento seleccionado"
            style={{ backgroundColor: 'var(--theme-surface)' }}
            className="fixed inset-x-0 bottom-0 max-h-[65dvh] md:static md:inset-auto md:max-h-none md:w-96 shrink-0 z-30 border-t md:border-t-0 md:border-l border-theme-border shadow-2xl flex flex-col overflow-hidden rounded-t-2xl md:rounded-none"
          >
            <div className="px-4 py-3 border-b border-theme-border flex items-start justify-between gap-2 bg-theme-surface-subtle/60 shrink-0">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {selectedData.standardId && (
                    <span className="px-1.5 py-0.5 rounded bg-theme-accent/15 border border-theme-accent/30 text-theme-accent text-[10px] font-mono font-bold">
                      {selectedData.standardId}
                    </span>
                  )}
                  <span className="text-[11px] font-mono text-theme-text-muted">{selectedTypeLabel}</span>
                </div>
                <h2 className="text-sm font-bold text-theme-text break-words">
                  {selectedData.title || 'Sin definir'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNode(null)}
                aria-label="Cerrar detalle"
                className="p-1.5 rounded-lg text-theme-text-muted hover:text-theme-text hover:bg-theme-surface transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs select-text">
              {selectedData.description && (
                <div className="space-y-1">
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-theme-text-muted">
                    Descripción
                  </div>
                  <p className="text-theme-text whitespace-pre-wrap leading-relaxed break-words">
                    {selectedData.description}
                  </p>
                </div>
              )}

              {/* Evento de Fin dentro de un subproceso: acceso directo para volver al padre */}
              {(selectedData.nodeType === 'EndEvent' || selectedNode.type === 'EndEvent') &&
                subProcessPath.length > 0 && (
                  <div className="p-3 rounded-xl bg-theme-surface-subtle border border-theme-border space-y-2">
                    <button
                      type="button"
                      onClick={handleLeaveSubProcess}
                      className="w-full min-h-[38px] px-3 py-2 rounded-lg bg-theme-accent hover:bg-theme-accent-hover text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                      <span>Volver al nivel anterior</span>
                    </button>
                    <p className="text-[11px] text-theme-text-muted leading-snug">
                      También podés hacer doble clic sobre este Evento de Fin para subir al proceso padre.
                    </p>
                  </div>
                )}

              {/* Subproceso: acceso al diagrama interno (o aviso si solo es referencia externa) */}
              {(selectedData.nodeType === 'SubProcess' || selectedNode.type === 'SubProcess') && (
                canOpenSharedSubProcess(selectedNode) ? (
                  <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/30 space-y-2">
                    <button
                      type="button"
                      onClick={() => handleEnterSubProcess(selectedNode)}
                      className="w-full min-h-[38px] px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Abrir subproceso ({countSharedSubProcessNodes(selectedNode)} elementos)
                      </span>
                    </button>
                    <p className="text-[11px] text-indigo-800 dark:text-indigo-200 leading-snug">
                      También podés hacer doble clic sobre la tarjeta del subproceso para navegar su diagrama interno en solo visualización.
                    </p>
                  </div>
                ) : (
                  <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-[11px] text-indigo-800 dark:text-indigo-200 flex items-start gap-2">
                    <Layers className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      {selectedData.hasExternalSubProcessRef
                        ? 'Los subprocesos vinculados a otros proyectos se muestran como referencia y no pueden abrirse desde este link (acceso limitado a un solo proyecto).'
                        : 'Este subproceso no posee un diagrama interno modelado en este nivel.'}
                    </span>
                  </div>
                )
              )}

              {/* Metadatos operativos */}
              <dl className="grid grid-cols-1 gap-2.5">
                {selectedData.laneName && (
                  <div className="p-2.5 rounded-lg bg-theme-surface-subtle border border-theme-border">
                    <dt className="text-[10px] font-mono uppercase text-theme-text-muted">Carril / Área</dt>
                    <dd className="text-theme-text font-semibold mt-0.5 break-words">{selectedData.laneName}</dd>
                  </div>
                )}
                {(selectedData.roleName || selectedData.responsible) && (
                  <div className="p-2.5 rounded-lg bg-theme-surface-subtle border border-theme-border">
                    <dt className="text-[10px] font-mono uppercase text-theme-text-muted">Responsable / Rol</dt>
                    <dd className="text-theme-text font-semibold mt-0.5 break-words">
                      {selectedData.responsible || selectedData.roleName}
                    </dd>
                  </div>
                )}
                {selectedData.itSystem && (
                  <div className="p-2.5 rounded-lg bg-theme-surface-subtle border border-theme-border">
                    <dt className="text-[10px] font-mono uppercase text-theme-text-muted">Sistema / Herramienta</dt>
                    <dd className="text-theme-text font-semibold mt-0.5 break-words">{selectedData.itSystem}</dd>
                  </div>
                )}
                {selectedData.legalFramework && (
                  <div className="p-2.5 rounded-lg bg-theme-surface-subtle border border-theme-border">
                    <dt className="text-[10px] font-mono uppercase text-theme-text-muted">Marco normativo</dt>
                    <dd className="text-theme-text mt-0.5 break-words">{selectedData.legalFramework}</dd>
                  </div>
                )}
                {selectedSla && (
                  <div className="p-2.5 rounded-lg bg-theme-surface-subtle border border-theme-border flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <div>
                      <dt className="text-[10px] font-mono uppercase text-theme-text-muted">Plazo / SLA</dt>
                      <dd className="text-theme-text font-mono font-bold mt-0.5">{selectedSla}</dd>
                    </div>
                  </div>
                )}
              </dl>

              {/* Entradas y salidas */}
              {Array.isArray(selectedData.inputs) && selectedData.inputs.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-theme-text-muted">
                    Entradas / Insumos
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-theme-text">
                    {selectedData.inputs.map((inp, idx) => (
                      <li key={idx} className="break-words">{inp}</li>
                    ))}
                  </ul>
                </div>
              )}

              {Array.isArray(selectedData.outputs) && selectedData.outputs.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-theme-text-muted">
                    Salidas / Entregables
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-theme-text">
                    {selectedData.outputs.map((out, idx) => (
                      <li key={idx} className="break-words">{out}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Control de calidad */}
              {selectedData.qualityCheckpoint && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-bold">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Control de Calidad
                      {selectedData.qualityCheckpoint.checkpointCode
                        ? ` (${selectedData.qualityCheckpoint.checkpointCode})`
                        : ''}
                    </span>
                  </div>
                  {selectedData.qualityCheckpoint.inspectionCriteria && (
                    <p className="text-theme-text break-words">
                      {selectedData.qualityCheckpoint.inspectionCriteria}
                    </p>
                  )}
                  <div className="text-[11px] font-mono text-theme-text-muted">
                    Severidad: {SEVERITY_ES[selectedData.qualityCheckpoint.severity] || selectedData.qualityCheckpoint.severity}
                    {selectedData.qualityCheckpoint.evidenceRequired
                      ? ` · Evidencia: ${selectedData.qualityCheckpoint.evidenceRequired}`
                      : ''}
                  </div>
                </div>
              )}

              {/* Riesgos operativos */}
              {Array.isArray(selectedData.operationalRisks) && selectedData.operationalRisks.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Riesgos Operativos ({selectedData.operationalRisks.length})</span>
                  </div>
                  {selectedData.operationalRisks.map((r, idx) => {
                    const prob = r.probability ? RISK_LEVEL_ES[r.probability] || r.probability : null;
                    const imp = r.impact ? RISK_LEVEL_ES[r.impact] || r.impact : null;
                    const rating = !prob && !imp ? 'Sin definir' : `${prob || 'Sin definir'} / ${imp || 'Sin definir'}`;
                    return (
                      <div key={r.riskId || idx} className="p-2.5 rounded-lg bg-theme-surface-subtle border border-theme-border space-y-1">
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                          <span className="font-bold text-theme-text">{r.riskId || `RSK-${idx + 1}`}</span>
                          <span className="text-theme-text-muted">{rating}</span>
                        </div>
                        <p className="text-theme-text break-words">{r.description}</p>
                        {r.mitigatingControl && (
                          <p className="text-[11px] text-theme-text-muted break-words">
                            Control ({CONTROL_TYPE_ES[r.controlType] || r.controlType}): {r.mitigatingControl}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Etapas internas declaradas del subproceso (solo lectura) */}
              {Array.isArray(selectedData.subProcessSteps) && selectedData.subProcessSteps.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-theme-text-muted">
                    Etapas internas ({selectedData.subProcessSteps.length})
                  </div>
                  <ol className="space-y-1.5">
                    {selectedData.subProcessSteps.map((step, idx) => (
                      <li key={step.id || idx} className="p-2 rounded-lg bg-theme-surface-subtle border border-theme-border">
                        <div className="font-semibold text-theme-text break-words">
                          {step.stepNumber || idx + 1}. {step.title || 'Sin definir'}
                        </div>
                        {(step.role || step.duration) && (
                          <div className="text-[10px] font-mono text-theme-text-muted mt-0.5">
                            {[step.role, step.duration].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
