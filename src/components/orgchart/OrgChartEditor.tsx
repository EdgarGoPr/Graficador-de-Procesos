import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BaseEdge,
  ControlButton,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeChange
} from '@xyflow/react';
import { getFontEmbedCSS, toCanvas } from 'html-to-image';
import {
  ArrowDownUp,
  ArrowLeft,
  ArrowLeftRight,
  ChevronRight,
  Download,
  FileJson,
  Lock,
  Maximize2,
  MoreHorizontal,
  Plus,
  Redo2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Unlock,
  Users,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import { useLayoutMode } from '../../hooks/useBreakpoint';
import {
  canBeParentUnit,
  getNextSubordinateUnitKind,
  isStaffNode,
  ORG_NODE_HEIGHT,
  ORG_NODE_WIDTH,
  wouldCreateCycle
} from '../../services/orgChartLayout';
import {
  buildOrgChartPngHeaderInfo,
  composeOrgChartCanvasWithHeader,
  ensureOrgChartHeaderFontsLoaded
} from '../../utils/orgChartExport';
import { auditOrgChartQuality, type OrgChartQualityReport } from '../../services/orgChartQuality';
import { useAuthStore } from '../../store/useAuthStore';
import { useOrgChartStore } from '../../store/useOrgChartStore';
import { useUiStore } from '../../store/useUiStore';
import { computeSafeScale, expandToIntegerRect, EXPORT_MARGIN, unionRects } from '../../utils/exportBounds';
import { setPngDpi } from '../../utils/pngMetadata';
import type { SheetSnap } from '../../utils/bottomSheetSnap';
import {
  canModifyOrgChartContent,
  hasOrgEditAccess,
  isOrgChartLocked
} from '../../types/orgChart';
import { BottomSheet } from '../common/BottomSheet';
import { OrgChartDeleteModal } from './OrgChartDeleteModal';
import { OrgChartMembersModal } from './OrgChartMembersModal';
import { OrgChartPropertiesPanel } from './OrgChartPropertiesPanel';
import { OrgChartQualityModal } from './OrgChartQualityModal';
import { OrgUnitNode, type OrgUnitFlowNodeData } from './OrgUnitNode';

const ORG_NODE_TYPES = { orgUnit: OrgUnitNode };
let cachedOrgFontCss: string | null = null;

function buildRoundedOrthoPath(points: Array<{ x: number; y: number }>, radius = 8): string {
  if (points.length < 2) return '';
  let d = `M ${points[0].x},${points[0].y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];
    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const len1 = Math.hypot(dx1, dy1);
    const len2 = Math.hypot(dx2, dy2);
    if (len1 < 1 || len2 < 1) {
      d += ` L ${curr.x},${curr.y}`;
      continue;
    }
    const r = Math.min(radius, len1 / 2, len2 / 2);
    const inX = curr.x - (dx1 / len1) * r;
    const inY = curr.y - (dy1 / len1) * r;
    const outX = curr.x + (dx2 / len2) * r;
    const outY = curr.y + (dy2 / len2) * r;
    d += ` L ${inX},${inY} Q ${curr.x},${curr.y} ${outX},${outY}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x},${last.y}`;
  return d;
}

interface OrgConnectorEdgeData extends Record<string, unknown> {
  isStaff: boolean;
  isLR: boolean;
  busCoord?: number;
}

const OrgConnectorEdge: React.FC<EdgeProps> = ({ sourceX, sourceY, targetX, targetY, style, data }) => {
  const edgeData = (data || {}) as OrgConnectorEdgeData;
  const isStaff = Boolean(edgeData.isStaff);
  const isLR = Boolean(edgeData.isLR);

  let points: Array<{ x: number; y: number }>;
  if (isStaff) {
    if (!isLR) {
      // TB: baja por el tronco del superior hasta la altura del Staff y sale horizontal hacia su borde izquierdo
      points = [
        { x: sourceX, y: sourceY },
        { x: sourceX, y: targetY },
        { x: targetX, y: targetY }
      ];
    } else {
      // LR: sale 18px a la derecha del superior, baja al nivel del Staff y entra horizontal por izquierda
      const railX = targetX > sourceX + 20 ? sourceX + 18 : (sourceX + targetX) / 2;
      points = [
        { x: sourceX, y: sourceY },
        { x: railX, y: sourceY },
        { x: railX, y: targetY },
        { x: targetX, y: targetY }
      ];
    }
  } else if (!isLR) {
    const fallbackY = (sourceY + targetY) / 2;
    const busY = typeof edgeData.busCoord === 'number' && edgeData.busCoord > sourceY + 8 ? edgeData.busCoord : fallbackY;
    points = [
      { x: sourceX, y: sourceY },
      { x: sourceX, y: busY },
      { x: targetX, y: busY },
      { x: targetX, y: targetY }
    ];
  } else {
    const fallbackX = (sourceX + targetX) / 2;
    const busX = typeof edgeData.busCoord === 'number' && edgeData.busCoord > sourceX + 8 ? edgeData.busCoord : fallbackX;
    points = [
      { x: sourceX, y: sourceY },
      { x: busX, y: sourceY },
      { x: busX, y: targetY },
      { x: targetX, y: targetY }
    ];
  }

  const edgePath = buildRoundedOrthoPath(points, 8);
  return <BaseEdge path={edgePath} style={style} />;
};

const ORG_EDGE_TYPES = { orgConnector: OrgConnectorEdge };

const OrgChartEditorInner: React.FC = () => {
  const { currentUser } = useAuthStore();
  const {
    currentOrgChart,
    currentPermission,
    isOwner,
    selectedNodeId,
    pendingDeleteNodeId,
    linkedProjects,
    canUndo,
    canRedo,
    fitViewNonce,
    lastCreatedNodeId,
    centerNodeId,
    centerNonce,
    orgBreadcrumbs,
    selectNode,
    clearLastCreatedNodeId,
    clearCenterNode,
    requestCenterNode,
    addUnitNode,
    moveUnitPosition,
    reparentUnitNode,
    pushHistorySnapshot,
    undo,
    redo,
    requestDeleteNode,
    deleteUnitNode,
    applyAutoLayout,
    openOrgChart,
    navigateToBreadcrumb,
    navigateBackOrgChart,
    createNewRevision
  } = useOrgChartStore();
  const { setActiveView, showNotification, theme } = useUiStore();
  const rf = useReactFlow();
  const layoutMode = useLayoutMode();
  const isCompact = layoutMode !== 'desktop';

  const [isMembersOpen, setIsMembersOpen] = useState(false);
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);
  const [mobileSheetSnap, setMobileSheetSnap] = useState<SheetSnap>('peek');
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [isCanvasLocked, setIsCanvasLocked] = useState(false);
  const [isCompactMenuOpen, setIsCompactMenuOpen] = useState(false);
  const [qualityReport, setQualityReport] = useState<OrgChartQualityReport | null>(null);
  const [isQualityOpen, setIsQualityOpen] = useState(false);
  const [pendingDragReparent, setPendingDragReparent] = useState<{
    nodeId: string;
    originPos: { x: number; y: number };
    newParentId: string;
  } | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const dragOriginRef = useRef<{ nodeId: string; pos: { x: number; y: number } } | null>(null);
  const lastQuickAddAtRef = useRef<number>(0);

  const canEditAccess = hasOrgEditAccess(currentPermission);
  const isDocLocked = isOrgChartLocked(currentOrgChart);
  const canEdit = canModifyOrgChartContent(currentPermission, currentOrgChart);
  const canManageMembers = currentUser?.role === 'ADMIN' || isOwner;
  const isLightTheme = theme === 'light';

  const pendingDeleteUnit = useMemo(
    () =>
      pendingDeleteNodeId && currentOrgChart
        ? currentOrgChart.nodes.find((n) => n.id === pendingDeleteNodeId) || null
        : null,
    [currentOrgChart, pendingDeleteNodeId]
  );

  // Atajos globales: Undo/Redo, Delete/Backspace (eliminar), Escape (deseleccionar) y Flechas (navegar árbol)
  useEffect(() => {
    if (!currentOrgChart) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (pendingDeleteNodeId || isMembersOpen || isQualityOpen) return;

      if (pendingDragReparent) {
        if (e.key === 'Escape') {
          e.preventDefault();
          moveUnitPosition(pendingDragReparent.nodeId, pendingDragReparent.originPos, false);
          setPendingDragReparent(null);
        }
        return;
      }

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }

      if (e.key === 'Escape') {
        if (isCompactMenuOpen) {
          setIsCompactMenuOpen(false);
          return;
        }
        if (selectedNodeId) {
          e.preventDefault();
          selectNode(null);
        }
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && canEdit && selectedNodeId) {
        e.preventDefault();
        requestDeleteNode(selectedNodeId);
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      if (mod && canEdit) {
        const key = e.key.toLowerCase();
        if (key === 'z' && !e.shiftKey) {
          e.preventDefault();
          undo();
          return;
        }
        if ((key === 'z' && e.shiftKey) || key === 'y') {
          e.preventDefault();
          redo();
          return;
        }
      }

      // Navegación jerárquica por flechas cuando hay nodos
      if (
        !mod &&
        (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      ) {
        const nodes = currentOrgChart.nodes;
        if (nodes.length === 0) return;
        e.preventDefault();
        if (!selectedNodeId) {
          requestCenterNode(nodes[0].id);
          return;
        }
        const curr = nodes.find((n) => n.id === selectedNodeId);
        if (!curr) return;

        if (e.key === 'ArrowUp' && curr.parentId) {
          requestCenterNode(curr.parentId);
          return;
        }
        if (e.key === 'ArrowDown') {
          const children = nodes
            .filter((n) => n.parentId === curr.id)
            .sort((a, b) => Number(isStaffNode(a)) - Number(isStaffNode(b)) || a.position.x - b.position.x);
          if (children[0]) requestCenterNode(children[0].id);
          return;
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          const isLR = currentOrgChart.layoutDirection === 'LR';
          const siblings = nodes
            .filter((n) => n.parentId === curr.parentId)
            .sort((a, b) => (isLR ? a.position.y - b.position.y : a.position.x - b.position.x));
          const idx = siblings.findIndex((s) => s.id === curr.id);
          if (idx < 0 || siblings.length < 2) return;
          const nextIdx = e.key === 'ArrowRight' ? (idx + 1) % siblings.length : (idx - 1 + siblings.length) % siblings.length;
          requestCenterNode(siblings[nextIdx].id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentOrgChart,
    canEdit,
    selectedNodeId,
    pendingDeleteNodeId,
    isMembersOpen,
    isQualityOpen,
    pendingDragReparent,
    isCompactMenuOpen,
    undo,
    redo,
    selectNode,
    requestDeleteNode,
    requestCenterNode,
    moveUnitPosition
  ]);

  // Ajustar vista (fitView animado) tras Auto-Ordenar, cambio de orientación o Nueva Raíz
  useEffect(() => {
    if (!currentOrgChart || fitViewNonce === 0) return;
    const raf = requestAnimationFrame(() => {
      void rf.fitView({ padding: 0.15, duration: 350 });
    });
    return () => cancelAnimationFrame(raf);
  }, [fitViewNonce, currentOrgChart?.id, rf]);

  // Centrar vista en un nodo específico (búsqueda global, informe de calidad o teclado)
  useEffect(() => {
    if (!currentOrgChart || !centerNodeId) return;
    const target = currentOrgChart.nodes.find((n) => n.id === centerNodeId);
    if (!target) {
      clearCenterNode();
      return;
    }
    let rafId = 0;
    const timer = window.setTimeout(() => {
      clearCenterNode();
      rafId = requestAnimationFrame(() => {
        const vp = rf.getViewport();
        void rf.setCenter(target.position.x + ORG_NODE_WIDTH / 2, target.position.y + ORG_NODE_HEIGHT / 2, {
          zoom: Math.max(vp.zoom || 1, 1.05),
          duration: 350
        });
      });
    }, 110);
    return () => {
      window.clearTimeout(timer);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [centerNodeId, centerNonce, currentOrgChart, rf, clearCenterNode]);

  // Centrar vista en un nodo recién creado si quedó fuera de la pantalla visible
  useEffect(() => {
    if (!currentOrgChart || !lastCreatedNodeId) return;
    const created = currentOrgChart.nodes.find((n) => n.id === lastCreatedNodeId);
    clearLastCreatedNodeId();
    if (!created || !stageRef.current) return;

    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const vp = rf.getViewport();
    const left = created.position.x * vp.zoom + vp.x;
    const top = created.position.y * vp.zoom + vp.y;
    const right = left + ORG_NODE_WIDTH * vp.zoom;
    const bottom = top + ORG_NODE_HEIGHT * vp.zoom;
    const pad = 24;
    const outOfView = left < pad || top < pad || right > rect.width - pad || bottom > rect.height - pad;
    if (outOfView) {
      void rf.setCenter(created.position.x + ORG_NODE_WIDTH / 2, created.position.y + ORG_NODE_HEIGHT / 2, {
        zoom: vp.zoom,
        duration: 350
      });
    }
  }, [lastCreatedNodeId, currentOrgChart, rf, clearLastCreatedNodeId]);

  const linkedCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const proj of linkedProjects) {
      for (const lane of proj.linkedLanes) {
        if (!lane.orgNodeId) continue;
        counts.set(lane.orgNodeId, (counts.get(lane.orgNodeId) || 0) + 1);
      }
    }
    return counts;
  }, [linkedProjects]);

  const flowNodes: Node<OrgUnitFlowNodeData>[] = useMemo(() => {
    if (!currentOrgChart) return [];
    return currentOrgChart.nodes.map((orgNode) => ({
      id: orgNode.id,
      type: 'orgUnit',
      position: orgNode.position,
      width: ORG_NODE_WIDTH,
      height: isExportingPng ? undefined : ORG_NODE_HEIGHT,
      initialWidth: ORG_NODE_WIDTH,
      initialHeight: ORG_NODE_HEIGHT,
      style: isExportingPng ? { width: ORG_NODE_WIDTH } : { width: ORG_NODE_WIDTH, height: ORG_NODE_HEIGHT },
      selected: !isExportingPng && orgNode.id === selectedNodeId,
      draggable: canEdit && !isCanvasLocked,
      data: {
        orgNode,
        direction: currentOrgChart.layoutDirection,
        canEdit,
        exportingPng: isExportingPng,
        linkedProcessCount: linkedCounts.get(orgNode.id) || 0,
        hasLinkedSubOrg: Boolean(orgNode.linkedOrgChartId),
        onAddChild: (id: string) => {
          lastQuickAddAtRef.current = Date.now();
          const parent = currentOrgChart.nodes.find((n) => n.id === id);
          addUnitNode(id, getNextSubordinateUnitKind(parent?.unitKind), false);
        },
        onAddStaff: (id: string) => {
          lastQuickAddAtRef.current = Date.now();
          addUnitNode(id, 'STAFF', true);
        },
        onOpenLinkedSubOrg: (subId: string, viaUnit: { code: string; name: string }) => {
          void openOrgChart(subId, { viaUnit });
        }
      }
    }));
  }, [currentOrgChart, selectedNodeId, canEdit, isCanvasLocked, isExportingPng, linkedCounts, addUnitNode, openOrgChart]);

  const flowEdges: Edge[] = useMemo(() => {
    if (!currentOrgChart) return [];
    const ids = new Set(currentOrgChart.nodes.map((n) => n.id));
    const isLR = currentOrgChart.layoutDirection === 'LR';

    // Para cada padre con hijos regulares, ubicar la barra horizontal/vertical por debajo/derecha de su Staff
    const minRegularByParent = new Map<string, number>();
    for (const n of currentOrgChart.nodes) {
      if (!n.parentId || !ids.has(n.parentId) || isStaffNode(n)) continue;
      const coord = isLR ? n.position.x : n.position.y;
      const prev = minRegularByParent.get(n.parentId);
      if (prev === undefined || coord < prev) minRegularByParent.set(n.parentId, coord);
    }

    return currentOrgChart.nodes
      .filter((n) => n.parentId && ids.has(n.parentId))
      .map((n) => {
        const staff = isStaffNode(n);
        const minChildCoord = !staff ? minRegularByParent.get(n.parentId!) : undefined;
        const busCoord = minChildCoord !== undefined ? minChildCoord - 22 : undefined;
        return {
          id: `org_edge_${n.parentId}_${n.id}`,
          source: n.parentId!,
          target: n.id,
          sourceHandle: 'bottom',
          targetHandle: staff ? 'left' : 'top',
          type: 'orgConnector',
          data: {
            isStaff: staff,
            isLR,
            busCoord
          } satisfies OrgConnectorEdgeData,
          style: {
            stroke: staff ? '#8B5CF6' : '#64748B',
            strokeWidth: 2,
            ...(staff ? { strokeDasharray: '6 4' } : {})
          }
        };
      });
  }, [currentOrgChart]);

  if (!currentOrgChart) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-theme-bg text-theme-text-muted p-6 space-y-3">
        <p className="text-sm">No hay ningún organigrama abierto.</p>
        <button
          type="button"
          onClick={() => setActiveView('ORG_DASHBOARD')}
          className="px-4 py-2 rounded-xl bg-theme-accent text-white text-xs font-bold cursor-pointer"
        >
          Ir a Organigramas
        </button>
      </div>
    );
  }

  const handleNodesChange = (changes: NodeChange[]) => {
    if (!canEdit) return;
    for (const ch of changes) {
      if (ch.type === 'position' && ch.position) {
        moveUnitPosition(ch.id, ch.position, false);
      }
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(currentOrgChart, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentOrgChart.code}_${currentOrgChart.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotification(`Organigrama ${currentOrgChart.code} descargado en JSON.`, 'success');
  };

  const handleExportPng = async () => {
    const viewport = stageRef.current?.querySelector('.react-flow__viewport') as HTMLElement | null;
    if (!viewport || currentOrgChart.nodes.length === 0) return;

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    setIsExportingPng(true);
    try {
      // Esperar 2 frames sin transiciones (.ps-export-stage) para quitar selección, botones "+" y truncamientos antes de capturar (U9)
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );

      const union = unionRects(
        currentOrgChart.nodes.map((n) => {
          const domEl = viewport.querySelector(`[data-id="${CSS.escape(n.id)}"]`) as HTMLElement | null;
          const measuredH = domEl ? Math.max(ORG_NODE_HEIGHT, domEl.offsetHeight) : ORG_NODE_HEIGHT;
          return {
            x: n.position.x,
            y: n.position.y,
            width: ORG_NODE_WIDTH,
            height: measuredH
          };
        })
      );
      if (!union) throw new Error('Sin unidades para exportar.');
      const bounds = expandToIntegerRect(union, EXPORT_MARGIN);
      const safe = computeSafeScale(bounds.width, bounds.height, 3);
      const bg =
        getComputedStyle(document.documentElement).getPropertyValue('--theme-canvas-bg').trim() || '#0f172a';

      if (cachedOrgFontCss === null) {
        try {
          cachedOrgFontCss = await getFontEmbedCSS(viewport, { preferredFontFormat: 'woff2' });
        } catch {
          cachedOrgFontCss = '';
        }
      }

      const diagramCanvas = await toCanvas(viewport, {
        width: bounds.width,
        height: bounds.height,
        pixelRatio: safe.scale,
        skipAutoScale: true,
        preferredFontFormat: 'woff2',
        ...(cachedOrgFontCss ? { fontEmbedCSS: cachedOrgFontCss } : {}),
        backgroundColor: bg,
        style: {
          width: `${bounds.width}px`,
          height: `${bounds.height}px`,
          transform: `translate(${-bounds.x}px, ${-bounds.y}px) scale(1)`
        },
        filter: (el) => {
          if (!(el instanceof HTMLElement)) return true;
          if (el.classList.contains('ps-export-hide') || el.classList.contains('react-flow__handle')) return false;
          return true;
        }
      });

      await ensureOrgChartHeaderFontsLoaded(safe.scale);

      const finalCanvas = composeOrgChartCanvasWithHeader(
        diagramCanvas,
        buildOrgChartPngHeaderInfo(currentOrgChart),
        { backgroundColor: bg, scale: safe.scale }
      );

      const blob = await new Promise<Blob>((resolve, reject) => {
        finalCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo generar el PNG.'))), 'image/png');
      });
      const rawBytes = new Uint8Array(await blob.arrayBuffer());
      const withDpi = setPngDpi(rawBytes, 300);

      const outUrl = URL.createObjectURL(new Blob([withDpi], { type: 'image/png' }));
      const link = document.createElement('a');
      link.href = outUrl;
      link.download = `${currentOrgChart.code}_${currentOrgChart.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
      link.click();
      URL.revokeObjectURL(outUrl);

      showNotification(
        `PNG ${finalCanvas.width} × ${finalCanvas.height} px · 300 ppp exportado con membrete.`,
        'success'
      );
    } catch (err: any) {
      showNotification(err?.message || 'Error al exportar PNG del organigrama.', 'error');
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleRunQualityCheck = () => {
    setIsCompactMenuOpen(false);
    const report = auditOrgChartQuality(currentOrgChart.nodes);
    setQualityReport(report);
    setIsQualityOpen(true);
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-theme-bg">
      {/* Sub-toolbar */}
      <div className="px-3 md:px-4 py-2 border-b border-theme-border bg-theme-surface flex items-center justify-between gap-2 shrink-0 relative">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setActiveView('ORG_DASHBOARD')}
            aria-label="Volver al listado de organigramas"
            className="flex items-center gap-1 px-2.5 py-1.5 min-h-11 lg:min-h-0 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Organigramas</span>
          </button>

          {!canEdit && isDocLocked && canEditAccess && (
            <button
              type="button"
              onClick={() => void createNewRevision()}
              aria-label="Crear nueva revisión en borrador"
              className="flex items-center gap-1 px-2.5 py-1.5 min-h-11 lg:min-h-0 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/40 text-xs font-bold cursor-pointer shrink-0"
              title="Documento aprobado/vigente: crear nueva revisión en borrador para editar"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nueva revisión</span>
            </button>
          )}

          <button
            type="button"
            disabled={!canEdit}
            onClick={() => {
              if (!canEdit) return;
              lastQuickAddAtRef.current = Date.now();
              addUnitNode(null, 'EXECUTIVE', false);
            }}
            aria-label="Agregar nueva unidad raíz"
            title={
              canEdit
                ? 'Agregar nueva unidad raíz'
                : isDocLocked
                  ? 'Solo lectura en Aprobado/Vigente: usá Nueva revisión'
                  : 'Sin permiso de edición'
            }
            className="flex items-center gap-1 px-2.5 py-1.5 min-h-11 lg:min-h-0 rounded-xl bg-theme-accent/15 hover:bg-theme-accent/25 text-theme-accent border border-theme-accent/40 text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Nueva Raíz</span>
          </button>

          {canEdit && (
            <div className="hidden lg:flex items-center gap-1 border-l border-theme-border pl-1.5">
              <button
                type="button"
                onClick={() => undo()}
                disabled={!canUndo}
                title="Deshacer (Ctrl/Cmd+Z)"
                aria-label="Deshacer"
                className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Deshacer</span>
              </button>
              <button
                type="button"
                onClick={() => redo()}
                disabled={!canRedo}
                title="Rehacer (Ctrl/Cmd+Shift+Z)"
                aria-label="Rehacer"
                className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <Redo2 className="w-3.5 h-3.5" />
                <span>Rehacer</span>
              </button>
            </div>
          )}
        </div>

        {/* Desktop full actions (>= lg) */}
        <div className="hidden lg:flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => applyAutoLayout(currentOrgChart.layoutDirection === 'TB' ? 'LR' : 'TB')}
            aria-label={
              currentOrgChart.layoutDirection === 'TB' ? 'Cambiar a vista Horizontal' : 'Cambiar a vista Vertical'
            }
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={canEdit ? 'Alternar orientación Vertical / Horizontal' : 'Deshabilitado en solo lectura'}
          >
            {currentOrgChart.layoutDirection === 'TB' ? (
              <>
                <ArrowLeftRight className="w-3.5 h-3.5 text-sky-400" />
                <span>Horizontal</span>
              </>
            ) : (
              <>
                <ArrowDownUp className="w-3.5 h-3.5 text-sky-400" />
                <span>Vertical</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={!canEdit}
            onClick={() => applyAutoLayout()}
            aria-label="Auto-ordenar organigrama"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={canEdit ? 'Auto-ordenar árbol sin superposiciones' : 'Deshabilitado en solo lectura'}
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            <span>Auto-Ordenar</span>
          </button>

          <button
            type="button"
            onClick={handleRunQualityCheck}
            aria-label="Validar organigrama"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer"
            title="Revisar titulares, dotación, ortografía y estructura"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Validar</span>
          </button>

          {canManageMembers && (
            <button
              type="button"
              onClick={() => setIsMembersOpen(true)}
              aria-label="Gestionar editores y aprobadores"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer"
              title="Gestionar editores y aprobadores del organigrama"
            >
              <Users className="w-3.5 h-3.5 text-amber-400" />
              <span>Editores</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportPng}
            disabled={isExportingPng}
            aria-label="Exportar PNG"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer disabled:opacity-50"
            title="Exportar imagen PNG a 300 ppp"
          >
            <Download className="w-3.5 h-3.5 text-theme-accent" />
            <span>{isExportingPng ? 'Exportando...' : 'PNG'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            aria-label="Exportar JSON"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer"
            title="Descargar respaldo JSON"
          >
            <FileJson className="w-3.5 h-3.5 text-theme-text-muted" />
            <span>JSON</span>
          </button>
        </div>

        {/* Mobile / Tablet compact controls (< lg): min 44px touch targets + "⋯" menu */}
        {isCompact && (
          <div className="flex lg:hidden items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsMobileSheetOpen(true)}
              aria-label="Abrir panel de propiedades"
              className="flex items-center gap-1.5 px-3 min-h-11 rounded-xl bg-theme-accent/15 text-theme-accent border border-theme-accent/40 text-xs font-bold cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Panel</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setIsCompactMenuOpen((v) => !v)}
                aria-label="Más acciones del organigrama"
                aria-expanded={isCompactMenuOpen}
                className="min-h-11 min-w-11 flex items-center justify-center rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border cursor-pointer"
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>

              {isCompactMenuOpen && (
                <>
                  <div
                    onClick={() => setIsCompactMenuOpen(false)}
                    className="fixed inset-0 z-30"
                    aria-hidden="true"
                  />
                  <div
                    role="menu"
                    aria-label="Acciones del organigrama"
                    className="absolute right-0 top-12 z-40 w-56 rounded-2xl bg-theme-surface border border-theme-border shadow-2xl p-1.5 space-y-1"
                  >
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          role="menuitem"
                          disabled={!canUndo}
                          onClick={() => {
                            undo();
                            setIsCompactMenuOpen(false);
                          }}
                          className="w-full min-h-11 px-3 rounded-xl flex items-center gap-2 text-xs font-semibold text-theme-text hover:bg-theme-surface-subtle disabled:opacity-40 cursor-pointer"
                        >
                          <Undo2 className="w-4 h-4" />
                          <span>Deshacer</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          disabled={!canRedo}
                          onClick={() => {
                            redo();
                            setIsCompactMenuOpen(false);
                          }}
                          className="w-full min-h-11 px-3 rounded-xl flex items-center gap-2 text-xs font-semibold text-theme-text hover:bg-theme-surface-subtle disabled:opacity-40 cursor-pointer"
                        >
                          <Redo2 className="w-4 h-4" />
                          <span>Rehacer</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      disabled={!canEdit}
                      onClick={() => {
                        applyAutoLayout(currentOrgChart.layoutDirection === 'TB' ? 'LR' : 'TB');
                        setIsCompactMenuOpen(false);
                      }}
                      className="w-full min-h-11 px-3 rounded-xl flex items-center gap-2 text-xs font-semibold text-theme-text hover:bg-theme-surface-subtle disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {currentOrgChart.layoutDirection === 'TB' ? (
                        <>
                          <ArrowLeftRight className="w-4 h-4 text-sky-400" />
                          <span>Vista Horizontal</span>
                        </>
                      ) : (
                        <>
                          <ArrowDownUp className="w-4 h-4 text-sky-400" />
                          <span>Vista Vertical</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={!canEdit}
                      onClick={() => {
                        applyAutoLayout();
                        setIsCompactMenuOpen(false);
                      }}
                      className="w-full min-h-11 px-3 rounded-xl flex items-center gap-2 text-xs font-semibold text-theme-text hover:bg-theme-surface-subtle disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-emerald-400" />
                      <span>Auto-Ordenar</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleRunQualityCheck}
                      className="w-full min-h-11 px-3 rounded-xl flex items-center gap-2 text-xs font-semibold text-theme-text hover:bg-theme-surface-subtle cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      <span>Validar organigrama</span>
                    </button>
                    {canManageMembers && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsCompactMenuOpen(false);
                          setIsMembersOpen(true);
                        }}
                        className="w-full min-h-11 px-3 rounded-xl flex items-center gap-2 text-xs font-semibold text-theme-text hover:bg-theme-surface-subtle cursor-pointer"
                      >
                        <Users className="w-4 h-4 text-amber-400" />
                        <span>Editores y Aprobadores</span>
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      disabled={isExportingPng}
                      onClick={() => {
                        setIsCompactMenuOpen(false);
                        void handleExportPng();
                      }}
                      className="w-full min-h-11 px-3 rounded-xl flex items-center gap-2 text-xs font-semibold text-theme-text hover:bg-theme-surface-subtle disabled:opacity-50 cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-theme-accent" />
                      <span>Exportar PNG (300 ppp)</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsCompactMenuOpen(false);
                        handleExportJson();
                      }}
                      className="w-full min-h-11 px-3 rounded-xl flex items-center gap-2 text-xs font-semibold text-theme-text hover:bg-theme-surface-subtle cursor-pointer"
                    >
                      <FileJson className="w-4 h-4 text-theme-text-muted" />
                      <span>Descargar JSON</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Ruta de navegación entre sub-organigramas */}
      {orgBreadcrumbs.length > 1 && (
        <div
          aria-label="Ruta de sub-organigramas"
          className="px-3 md:px-4 py-1.5 border-b border-theme-border bg-theme-surface-subtle flex items-center justify-between gap-2 shrink-0 overflow-x-auto breadcrumbs-scrollbar"
        >
          <nav className="flex items-center gap-1 text-xs min-w-0 whitespace-nowrap">
            {orgBreadcrumbs.map((crumb, idx) => {
              const isLast = idx === orgBreadcrumbs.length - 1;
              return (
                <React.Fragment key={`${crumb.orgChartId}_${idx}`}>
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-theme-text-muted shrink-0" />}
                  {crumb.viaUnitCode && (
                    <>
                      <span
                        title={crumb.viaUnitName}
                        className="px-1.5 py-0.5 rounded bg-theme-surface border border-theme-border font-mono text-[10px] text-theme-text-muted"
                      >
                        {crumb.viaUnitCode}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-theme-text-muted shrink-0" />
                    </>
                  )}
                  <button
                    type="button"
                    disabled={isLast}
                    onClick={() => void navigateToBreadcrumb(idx)}
                    title={crumb.orgTitle}
                    className={`px-1.5 py-0.5 rounded font-mono text-[11px] ${isLast
                      ? 'font-bold text-theme-accent cursor-default'
                      : 'text-theme-text hover:text-theme-accent hover:underline cursor-pointer'
                      }`}
                  >
                    {crumb.orgCode}
                  </button>
                </React.Fragment>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => void navigateBackOrgChart()}
            className="px-2.5 py-1 min-h-8 max-lg:min-h-11 rounded-lg bg-theme-surface hover:bg-theme-surface-hover border border-theme-border text-[11px] font-bold text-theme-text cursor-pointer shrink-0 flex items-center gap-1"
          >
            <ArrowLeft className="w-3 h-3" />
            <span>Volver al origen</span>
          </button>
        </div>
      )}

      {/* Main split: Canvas + Right properties */}
      <div className="flex-1 flex overflow-hidden relative">
        <div
          ref={stageRef}
          className={`flex-1 h-full relative ${isExportingPng ? 'ps-export-stage' : ''}`}
          style={{ backgroundColor: 'var(--theme-canvas-bg)' }}
        >
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={ORG_NODE_TYPES}
            edgeTypes={ORG_EDGE_TYPES}
            colorMode={isLightTheme ? 'light' : 'dark'}
            onNodesChange={handleNodesChange}
            onNodeDragStart={(_, node) => {
              if (!canEdit || isCanvasLocked) return;
              dragOriginRef.current = { nodeId: node.id, pos: { x: node.position.x, y: node.position.y } };
              pushHistorySnapshot(`Mover unidad ${node.id}`);
            }}
            onNodeDragStop={(_, node) => {
              const dragMeta = dragOriginRef.current;
              dragOriginRef.current = null;
              if (!canEdit || isCanvasLocked) return;

              const target = currentOrgChart.nodes.find((candidate) => {
                if (candidate.id === node.id) return false;
                return (
                  Math.abs(candidate.position.x - node.position.x) < ORG_NODE_WIDTH * 0.65 &&
                  Math.abs(candidate.position.y - node.position.y) < ORG_NODE_HEIGHT * 0.65
                );
              });
              if (!target) return;

              const originPos = dragMeta?.nodeId === node.id ? dragMeta.pos : node.position;
              const dragged = currentOrgChart.nodes.find((n) => n.id === node.id);
              if (!dragged || dragged.parentId === target.id) return;

              if (!canBeParentUnit(target) || wouldCreateCycle(currentOrgChart.nodes, node.id, target.id)) {
                moveUnitPosition(node.id, originPos, false);
                showNotification(
                  'No podés asignar un Puesto / Cargo o descendiente como superior jerárquico.',
                  'warning'
                );
                return;
              }

              setPendingDragReparent({
                nodeId: node.id,
                originPos,
                newParentId: target.id
              });
            }}
            onNodeClick={(_, n) => {
              if (Date.now() - lastQuickAddAtRef.current < 250) return;
              selectNode(n.id);
              if (isCompact) {
                setMobileSheetSnap('peek');
                setIsMobileSheetOpen(true);
              }
            }}
            onPaneClick={() => selectNode(null)}
            fitView={!centerNodeId}
            fitViewOptions={{ padding: 0.15 }}
            minZoom={0.15}
            maxZoom={2}
            nodesConnectable={false}
          >
            <Background gap={24} size={1} color="rgba(148, 163, 184, 0.15)" />
            <Controls showZoom={false} showFitView={false} showInteractive={false}>
              <ControlButton
                onClick={() => void rf.zoomIn({ duration: 200 })}
                title="Acercar"
                aria-label="Acercar"
              >
                <ZoomIn className="w-4 h-4" />
              </ControlButton>
              <ControlButton
                onClick={() => void rf.zoomOut({ duration: 200 })}
                title="Alejar"
                aria-label="Alejar"
              >
                <ZoomOut className="w-4 h-4" />
              </ControlButton>
              <ControlButton
                onClick={() => void rf.fitView({ padding: 0.15, duration: 350 })}
                title="Ajustar vista"
                aria-label="Ajustar vista"
              >
                <Maximize2 className="w-4 h-4" />
              </ControlButton>
              {canEdit && (
                <ControlButton
                  onClick={() => setIsCanvasLocked((v) => !v)}
                  title={isCanvasLocked ? 'Desbloquear edición' : 'Bloquear edición'}
                  aria-label={isCanvasLocked ? 'Desbloquear edición' : 'Bloquear edición'}
                >
                  {isCanvasLocked ? <Lock className="w-4 h-4 text-amber-400" /> : <Unlock className="w-4 h-4" />}
                </ControlButton>
              )}
            </Controls>
            {!isCompact && (
              <MiniMap
                pannable
                zoomable
                bgColor={isLightTheme ? '#F8FAFC' : '#0F172A'}
                maskColor={isLightTheme ? 'rgba(15, 23, 42, 0.16)' : 'rgba(2, 6, 23, 0.62)'}
                nodeColor={(node) => {
                  const data = node.data as OrgUnitFlowNodeData | undefined;
                  return data?.orgNode?.colorHex || '#0284C7';
                }}
                nodeStrokeColor={(node) => {
                  const data = node.data as OrgUnitFlowNodeData | undefined;
                  return data?.orgNode?.colorHex || '#38BDF8';
                }}
                nodeStrokeWidth={2}
              />
            )}
          </ReactFlow>
        </div>

        {!isCompact && (
          <aside className="hidden lg:block w-80 xl:w-96 shrink-0 h-full overflow-hidden">
            <OrgChartPropertiesPanel />
          </aside>
        )}
      </div>

      {isCompact && (
        <BottomSheet
          isOpen={isMobileSheetOpen}
          snap={mobileSheetSnap}
          onSnapChange={setMobileSheetSnap}
          onClose={() => setIsMobileSheetOpen(false)}
          ariaLabel="Propiedades del organigrama"
          obstructsCanvas={false}
        >
          <OrgChartPropertiesPanel onCloseMobile={() => setIsMobileSheetOpen(false)} />
        </BottomSheet>
      )}

      <OrgChartMembersModal
        isOpen={isMembersOpen}
        onClose={() => setIsMembersOpen(false)}
        orgChartId={currentOrgChart.id}
        orgChartTitle={`${currentOrgChart.code} — ${currentOrgChart.title}`}
        isOwner={isOwner}
      />

      <OrgChartDeleteModal
        isOpen={Boolean(pendingDeleteUnit)}
        unit={pendingDeleteUnit}
        allNodes={currentOrgChart.nodes}
        onClose={() => requestDeleteNode(null)}
        onConfirmDelete={(mode, reassignParentId) => {
          if (!pendingDeleteUnit) return;
          deleteUnitNode(pendingDeleteUnit.id, mode, reassignParentId);
        }}
      />

      <OrgChartQualityModal
        isOpen={isQualityOpen}
        report={qualityReport}
        onClose={() => setIsQualityOpen(false)}
        onSelectFindingNode={(nodeId) => {
          requestCenterNode(nodeId);
          if (isCompact) {
            setMobileSheetSnap('peek');
            setIsMobileSheetOpen(true);
          }
        }}
      />

      {pendingDragReparent && (
        <div
          onClick={() => {
            moveUnitPosition(pendingDragReparent.nodeId, pendingDragReparent.originPos, false);
            setPendingDragReparent(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md ps-modal-overlay"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirmar cambio de dependencia jerárquica"
            onClick={(e) => e.stopPropagation()}
            className="bg-theme-surface border border-theme-border rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-4 ps-modal-panel ps-touch"
          >
            <h2 className="text-base font-bold text-theme-text">Cambiar dependencia jerárquica</h2>
            <p className="text-xs text-theme-text-muted leading-relaxed">
              ¿Querés reasignar{' '}
              <strong className="text-theme-text">
                {currentOrgChart.nodes.find((n) => n.id === pendingDragReparent.nodeId)?.code}{' '}
                {currentOrgChart.nodes.find((n) => n.id === pendingDragReparent.nodeId)?.name}
              </strong>{' '}
              para que dependa de{' '}
              <strong className="text-theme-text">
                {currentOrgChart.nodes.find((n) => n.id === pendingDragReparent.newParentId)?.code}{' '}
                {currentOrgChart.nodes.find((n) => n.id === pendingDragReparent.newParentId)?.name}
              </strong>
              ?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  moveUnitPosition(pendingDragReparent.nodeId, pendingDragReparent.originPos, false);
                  setPendingDragReparent(null);
                }}
                className="px-4 py-2 min-h-11 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs font-semibold text-theme-text cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = pendingDragReparent;
                  setPendingDragReparent(null);
                  reparentUnitNode(target.nodeId, target.newParentId);
                }}
                className="px-4 py-2 min-h-11 rounded-xl bg-theme-accent text-white text-xs font-bold cursor-pointer"
              >
                Confirmar cambio
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const OrgChartEditor: React.FC = () => (
  <ReactFlowProvider>
    <OrgChartEditorInner />
  </ReactFlowProvider>
);
