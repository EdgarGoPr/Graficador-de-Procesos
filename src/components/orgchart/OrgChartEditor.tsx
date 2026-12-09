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
import { toCanvas } from 'html-to-image';
import {
  ArrowDownUp,
  ArrowLeft,
  ArrowLeftRight,
  Download,
  FileJson,
  Lock,
  Maximize2,
  Plus,
  Redo2,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Unlock,
  Users,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import { useIsMobile } from '../../hooks/useBreakpoint';
import {
  isStaffNode,
  ORG_NODE_HEIGHT,
  ORG_NODE_WIDTH
} from '../../services/orgChartLayout';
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
import { OrgUnitNode, type OrgUnitFlowNodeData } from './OrgUnitNode';

const ORG_NODE_TYPES = { orgUnit: OrgUnitNode };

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
    selectNode,
    clearLastCreatedNodeId,
    addUnitNode,
    moveUnitPosition,
    pushHistorySnapshot,
    undo,
    redo,
    requestDeleteNode,
    deleteUnitNode,
    applyAutoLayout,
    openOrgChart,
    createNewRevision
  } = useOrgChartStore();
  const { setActiveView, showNotification, theme } = useUiStore();
  const rf = useReactFlow();
  const isMobile = useIsMobile();

  const [isMembersOpen, setIsMembersOpen] = useState(false);
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);
  const [mobileSheetSnap, setMobileSheetSnap] = useState<SheetSnap>('peek');
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [isCanvasLocked, setIsCanvasLocked] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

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

  // Atajos de teclado globales para Undo / Redo en el editor de Organigramas
  useEffect(() => {
    if (!currentOrgChart || !canEdit) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (pendingDeleteNodeId || isMembersOpen) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentOrgChart?.id, canEdit, pendingDeleteNodeId, isMembersOpen, undo, redo]);

  // Ajustar vista (fitView animado) tras Auto-Ordenar, cambio de orientación o Nueva Raíz
  useEffect(() => {
    if (!currentOrgChart || fitViewNonce === 0) return;
    const raf = requestAnimationFrame(() => {
      void rf.fitView({ padding: 0.15, duration: 350 });
    });
    return () => cancelAnimationFrame(raf);
  }, [fitViewNonce, currentOrgChart?.id, rf]);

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
      selected: orgNode.id === selectedNodeId,
      draggable: canEdit && !isCanvasLocked,
      data: {
        orgNode,
        direction: currentOrgChart.layoutDirection,
        canEdit,
        linkedProcessCount: linkedCounts.get(orgNode.id) || 0,
        hasLinkedSubOrg: Boolean(orgNode.linkedOrgChartId),
        onAddChild: (id: string) => addUnitNode(id, 'DEPARTMENT', false),
        onAddStaff: (id: string) => addUnitNode(id, 'STAFF', true),
        onOpenLinkedSubOrg: (subId: string) => openOrgChart(subId)
      }
    }));
  }, [currentOrgChart, selectedNodeId, canEdit, isCanvasLocked, linkedCounts, addUnitNode, openOrgChart]);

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

    setIsExportingPng(true);
    try {
      const union = unionRects(
        currentOrgChart.nodes.map((n) => ({
          x: n.position.x,
          y: n.position.y,
          width: ORG_NODE_WIDTH,
          height: ORG_NODE_HEIGHT
        }))
      );
      if (!union) throw new Error('Sin unidades para exportar.');
      const bounds = expandToIntegerRect(union, EXPORT_MARGIN);
      const safe = computeSafeScale(bounds.width, bounds.height, 3);
      const bg =
        getComputedStyle(document.documentElement).getPropertyValue('--theme-canvas-bg').trim() || '#0f172a';

      const canvas = await toCanvas(viewport, {
        width: bounds.width,
        height: bounds.height,
        pixelRatio: safe.scale,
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

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo generar el PNG.'))), 'image/png');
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
        `PNG ${safe.pixelWidth} × ${safe.pixelHeight} px · 300 ppp exportado.`,
        'success'
      );
    } catch (err: any) {
      showNotification(err?.message || 'Error al exportar PNG del organigrama.', 'error');
    } finally {
      setIsExportingPng(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-theme-bg">
      {/* Sub-toolbar */}
      <div className="px-3 md:px-4 py-2 border-b border-theme-border bg-theme-surface flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveView('ORG_DASHBOARD')}
            className="flex items-center gap-1 px-2.5 py-1.5 min-h-10 md:min-h-0 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Organigramas</span>
          </button>

          {!canEdit && isDocLocked && canEditAccess && (
            <button
              type="button"
              onClick={() => void createNewRevision()}
              className="flex items-center gap-1 px-2.5 py-1.5 min-h-10 md:min-h-0 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/40 text-xs font-bold cursor-pointer"
              title="Documento aprobado/vigente: crear nueva revisión en borrador para editar"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nueva revisión</span>
            </button>
          )}

          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => addUnitNode(null, 'EXECUTIVE', false)}
                className="flex items-center gap-1 px-2.5 py-1.5 min-h-10 md:min-h-0 rounded-xl bg-theme-accent/15 hover:bg-theme-accent/25 text-theme-accent border border-theme-accent/40 text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nueva Raíz</span>
              </button>

              <div className="flex items-center gap-1 border-l border-theme-border pl-1.5">
                <button
                  type="button"
                  onClick={() => undo()}
                  disabled={!canUndo}
                  title="Deshacer (Ctrl/Cmd+Z)"
                  aria-label="Deshacer"
                  className="flex items-center gap-1 px-2 py-1.5 min-h-10 md:min-h-0 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline">Deshacer</span>
                </button>
                <button
                  type="button"
                  onClick={() => redo()}
                  disabled={!canRedo}
                  title="Rehacer (Ctrl/Cmd+Shift+Z)"
                  aria-label="Rehacer"
                  className="flex items-center gap-1 px-2 py-1.5 min-h-10 md:min-h-0 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline">Rehacer</span>
                </button>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              applyAutoLayout(currentOrgChart.layoutDirection === 'TB' ? 'LR' : 'TB')
            }
            className="flex items-center gap-1.5 px-2.5 py-1.5 min-h-10 md:min-h-0 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer"
            title="Alternar orientación Vertical / Horizontal"
          >
            {currentOrgChart.layoutDirection === 'TB' ? (
              <>
                <ArrowLeftRight className="w-3.5 h-3.5 text-sky-400" />
                <span className="hidden sm:inline">Horizontal</span>
              </>
            ) : (
              <>
                <ArrowDownUp className="w-3.5 h-3.5 text-sky-400" />
                <span className="hidden sm:inline">Vertical</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => applyAutoLayout()}
            className="flex items-center gap-1.5 px-2.5 py-1.5 min-h-10 md:min-h-0 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer"
            title="Auto-ordenar árbol sin superposiciones"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">Auto-Ordenar</span>
          </button>

          {canManageMembers && (
            <button
              type="button"
              onClick={() => setIsMembersOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 min-h-10 md:min-h-0 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer"
              title="Gestionar editores del organigrama"
            >
              <Users className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden md:inline">Editores</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportPng}
            disabled={isExportingPng}
            className="flex items-center gap-1.5 px-2.5 py-1.5 min-h-10 md:min-h-0 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer disabled:opacity-50"
            title="Exportar imagen PNG a 300 ppp"
          >
            <Download className="w-3.5 h-3.5 text-theme-accent" />
            <span className="hidden sm:inline">{isExportingPng ? 'Exportando...' : 'PNG'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="flex items-center gap-1.5 px-2.5 py-1.5 min-h-10 md:min-h-0 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer"
            title="Descargar respaldo JSON"
          >
            <FileJson className="w-3.5 h-3.5 text-theme-text-muted" />
            <span className="hidden md:inline">JSON</span>
          </button>

          {isMobile && (
            <button
              type="button"
              onClick={() => setIsMobileSheetOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 min-h-10 rounded-xl bg-theme-accent/15 text-theme-accent border border-theme-accent/40 text-xs font-bold cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Panel</span>
            </button>
          )}
        </div>
      </div>

      {/* Main split: Canvas + Right properties */}
      <div className="flex-1 flex overflow-hidden relative">
        <div ref={stageRef} className="flex-1 h-full relative" style={{ backgroundColor: 'var(--theme-canvas-bg)' }}>
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={ORG_NODE_TYPES}
            edgeTypes={ORG_EDGE_TYPES}
            colorMode={isLightTheme ? 'light' : 'dark'}
            onNodesChange={handleNodesChange}
            onNodeDragStart={(_, node) => {
              if (canEdit && !isCanvasLocked) pushHistorySnapshot(`Mover unidad ${node.id}`);
            }}
            onNodeClick={(_, n) => {
              selectNode(n.id);
              if (isMobile) {
                setMobileSheetSnap('peek');
                setIsMobileSheetOpen(true);
              }
            }}
            onPaneClick={() => selectNode(null)}
            fitView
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
              {!canEdit && isDocLocked && canEditAccess && (
            <button
              type="button"
              onClick={() => void createNewRevision()}
              className="flex items-center gap-1 px-2.5 py-1.5 min-h-10 md:min-h-0 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/40 text-xs font-bold cursor-pointer"
              title="Documento aprobado/vigente: crear nueva revisión en borrador para editar"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nueva revisión</span>
            </button>
          )}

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
            {!isMobile && (
              <MiniMap
                pannable
                zoomable
                bgColor={isLightTheme ? '#F8FAFC' : '#0F172A'}
                maskColor={isLightTheme ? 'rgba(15, 23, 42, 0.16)' : 'rgba(2, 6, 23, 0.62)'}
                nodeColor={(node) => {
                  const data = node.data as OrgUnitFlowNodeData | undefined;
                  return data?.orgNode?.colorHex || '#0284C7';
                }}
              />
            )}
          </ReactFlow>
        </div>

        {!isMobile && (
          <aside className="w-80 xl:w-96 shrink-0 h-full overflow-hidden">
            <OrgChartPropertiesPanel />
          </aside>
        )}
      </div>

      {isMobile && (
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
    </div>
  );
};

export const OrgChartEditor: React.FC = () => (
  <ReactFlowProvider>
    <OrgChartEditorInner />
  </ReactFlowProvider>
);
