import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  type Edge,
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
  Plus,
  Redo2,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Users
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
import { BottomSheet } from '../common/BottomSheet';
import { OrgChartDeleteModal } from './OrgChartDeleteModal';
import { OrgChartMembersModal } from './OrgChartMembersModal';
import { OrgChartPropertiesPanel } from './OrgChartPropertiesPanel';
import { OrgUnitNode, type OrgUnitFlowNodeData } from './OrgUnitNode';

const ORG_NODE_TYPES = { orgUnit: OrgUnitNode };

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
    selectNode,
    addUnitNode,
    moveUnitPosition,
    pushHistorySnapshot,
    undo,
    redo,
    requestDeleteNode,
    deleteUnitNode,
    applyAutoLayout,
    openOrgChart
  } = useOrgChartStore();
  const { setActiveView, showNotification } = useUiStore();
  const isMobile = useIsMobile();

  const [isMembersOpen, setIsMembersOpen] = useState(false);
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);
  const [mobileSheetSnap, setMobileSheetSnap] = useState<SheetSnap>('peek');
  const [isExportingPng, setIsExportingPng] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const canEdit = currentPermission === 'EDITOR';
  const canManageMembers = currentUser?.role === 'ADMIN' || isOwner;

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
      draggable: canEdit,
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
  }, [currentOrgChart, selectedNodeId, canEdit, linkedCounts, addUnitNode, openOrgChart]);

  const flowEdges: Edge[] = useMemo(() => {
    if (!currentOrgChart) return [];
    const ids = new Set(currentOrgChart.nodes.map((n) => n.id));
    const isLR = currentOrgChart.layoutDirection === 'LR';

    return currentOrgChart.nodes
      .filter((n) => n.parentId && ids.has(n.parentId))
      .map((n) => {
        const staff = isStaffNode(n);
        return {
          id: `org_edge_${n.parentId}_${n.id}`,
          source: n.parentId!,
          target: n.id,
          sourceHandle: isLR ? 'right' : 'bottom',
          targetHandle: staff ? (isLR ? 'top' : 'left') : 'top',
          type: 'smoothstep',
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
            onNodesChange={handleNodesChange}
            onNodeDragStart={(_, node) => {
              if (canEdit) pushHistorySnapshot(`Mover unidad ${node.id}`);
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
            minZoom={0.15}
            maxZoom={2}
            nodesConnectable={false}
          >
            <Background gap={24} size={1} color="rgba(148, 163, 184, 0.15)" />
            <Controls />
            {!isMobile && <MiniMap pannable zoomable />}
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
