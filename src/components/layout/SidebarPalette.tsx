import React, { useState, useRef, useCallback } from 'react';
import { BpmnNodeType } from '../../types/process';
import {
  X,
  HelpCircle,
  PlusCircle,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';
import { useCanvasStore } from '../../store/useCanvasStore';
import { useProjectStore } from '../../store/useProjectStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useUiStore } from '../../store/useUiStore';
import { useReactFlow } from '@xyflow/react';
import { getLayoutMode } from '../../hooks/useBreakpoint';
import { PALETTE_GROUPS, isPaletteItemEnabled } from './paletteItems';
import {
  computeProjectedInsertionArea,
  getCanvasScreenRect,
  readCanvasUiOverlays
} from '../../utils/canvasViewport';
import { estimateNodeSize } from '../../utils/layoutGeometry';

interface SidebarPaletteProps {
  /**
   * `sidebar`: barra lateral de escritorio (igual que antes).
   * `drawer`: panel superpuesto en tablet, ancho completo del contenedor y botón Cerrar (PST-118).
   */
  variant?: 'sidebar' | 'drawer';
  onClose?: () => void;
}

export const SidebarPalette: React.FC<SidebarPaletteProps> = ({ variant = 'sidebar', onClose }) => {
  const { addNode, addLane } = useCanvasStore();
  const { currentProject } = useProjectStore();
  const { currentCanvasPermission } = useAuthStore();
  const {
    isPaletteCollapsed: isCollapsed,
    setPaletteCollapsed: setIsCollapsed,
    isPropertiesPanelOpen,
    openPropertiesForSelection
  } = useUiStore();
  const { screenToFlowPosition, getViewport } = useReactFlow();

  const isReadOnly = currentCanvasPermission === 'READ_ONLY';
  const isCommentsOnly = currentCanvasPermission === 'COMMENTS';
  const isDrawer = variant === 'drawer';

  const isItemEnabled = useCallback(
    (type: BpmnNodeType) => isPaletteItemEnabled(type, currentCanvasPermission),
    [currentCanvasPermission]
  );

  const [width, setWidth] = useState<number>(260);
  const isResizingRef = useRef<boolean>(false);

  // Centro y área libre proyectada del lienzo (descuenta panel derecho abierto, migas, minimapa y aviso)
  const getVisiblePlacementContext = useCallback(
    (type: BpmnNodeType) => {
      try {
        const size = estimateNodeSize({ type });
        const canvasRect = getCanvasScreenRect();
        const viewport = getViewport();
        const projected = computeProjectedInsertionArea({
          canvasRect,
          viewport,
          layoutMode: getLayoutMode(),
          isRightPanelOpen: isPropertiesPanelOpen,
          viewportHeight: typeof window !== 'undefined' ? window.innerHeight : 800,
          overlays: readCanvasUiOverlays()
        });
        const screenCenter = {
          x: (projected.safeScreenRect.left + projected.safeScreenRect.right) / 2,
          y: (projected.safeScreenRect.top + projected.safeScreenRect.bottom) / 2
        };
        const flowCenter = screenToFlowPosition(screenCenter);
        return {
          desired: {
            x: Math.round(flowCenter.x - size.width / 2),
            y: Math.round(flowCenter.y - size.height / 2)
          },
          visibleArea: projected.visibleFlowArea,
          extraObstacles: projected.uiObstaclesFlow
        };
      } catch {
        return { desired: { x: 245, y: 120 }, visibleArea: undefined, extraObstacles: undefined };
      }
    },
    [screenToFlowPosition, getViewport, isPropertiesPanelOpen]
  );

  const handleDragStart = (e: React.DragEvent, nodeType: BpmnNodeType) => {
    if (!isItemEnabled(nodeType)) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('application/reactflow-nodetype', nodeType);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleAddLaneClick = () => {
    if (isReadOnly || isCommentsOnly) return;
    const pool = currentProject?.pools[0];
    if (pool) {
      addLane(
        pool.id,
        `Nuevo Carril ${pool.lanes.length + 1}`,
        'Rol Responsable',
        'Sistema SAM / VUPRA'
      );
    }
  };

  // Mouse Drag Resizing Logic
  const startResizing = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isResizingRef.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (!isResizingRef.current) return;
      const newWidth = Math.max(180, Math.min(460, moveEvent.clientX));
      setWidth(newWidth);
    };

    const onMouseUp = () => {
      isResizingRef.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  }, []);

  const handleItemClick = (type: BpmnNodeType) => {
    if (!isItemEnabled(type)) return;
    const { desired, visibleArea, extraObstacles } = getVisiblePlacementContext(type);
    addNode(type, desired, undefined, visibleArea, extraObstacles);
    if (type !== 'PoolLane') {
      openPropertiesForSelection({ focusField: 'title' });
    }
    // En tablet el panel tapa el lienzo: se cierra para ver el nodo nuevo.
    if (isDrawer) onClose?.();
  };

  // Render Mini-Dock when collapsed (solo escritorio)
  if (isCollapsed && !isDrawer) {
    return (
      <aside className="w-14 h-full bg-theme-surface border-r border-theme-border flex flex-col items-center py-3 space-y-3 shrink-0 select-none transition-all shadow-lg z-20">
        <button
          onClick={() => setIsCollapsed(false)}
          aria-label="Expandir Paleta de Modelado"
          className="p-2 rounded-lg bg-theme-surface-subtle hover:bg-theme-surface-hover text-theme-accent border border-theme-border transition-colors shadow-sm"
          title="Expandir Paleta de Modelado"
        >
          <PanelLeftOpen className="w-4 h-4" />
        </button>

        <div className="w-8 h-[1px] bg-theme-border my-1" />

        <div className="flex-1 flex flex-col space-y-2 overflow-y-auto overflow-x-hidden px-1">
          {PALETTE_GROUPS.flatMap((g) => g.items).map((item) => {
            const Icon = item.icon;
            const enabled = isItemEnabled(item.type);
            return (
              <div
                key={item.type}
                draggable={enabled}
                onDragStart={(e) => handleDragStart(e, item.type)}
                onClick={() => handleItemClick(item.type)}
                className={`p-2 rounded-lg border transition-transform ${
                  enabled
                    ? `cursor-grab active:cursor-grabbing hover:scale-110 ${item.bgClass} ${item.colorClass}`
                    : 'opacity-25 cursor-not-allowed bg-theme-surface border-theme-border/30 text-theme-text-muted/40 pointer-events-none'
                }`}
                title={
                  enabled
                    ? `${item.title} (${item.subtitle}) - Arrastrar al lienzo`
                    : `${item.title} - Deshabilitado en este modo`
                }
              >
                <Icon className="w-4 h-4 text-current" />
              </div>
            );
          })}
        </div>
      </aside>
    );
  }

  return (
    <aside
      style={isDrawer ? undefined : { width: `${width}px` }}
      className={`relative h-full bg-theme-surface flex flex-col select-none transition-colors group/sidebar ${
        isDrawer ? 'w-full' : 'border-r border-theme-border shrink-0 shadow-lg z-20'
      }`}
    >
      {/* Header */}
      <div className="p-3 border-b border-theme-border flex items-center justify-between bg-theme-surface-subtle/50">
        <div className="flex items-center space-x-2 truncate">
          <div className="w-2 h-2 rounded-full bg-theme-accent animate-ping shrink-0" />
          <span className={`${isDrawer ? 'text-sm' : 'text-xs'} font-bold text-theme-text uppercase tracking-wider truncate`}>
            Paleta de Modelado
          </span>
        </div>
        <div className="flex items-center space-x-1 shrink-0">
          <span className={`${isDrawer ? 'text-xs' : 'text-[10px]'} text-theme-accent font-mono bg-theme-surface-subtle px-1.5 py-0.5 rounded border border-theme-border`}>
            BPMN 2.0
          </span>
          {isDrawer ? (
            <button
              onClick={onClose}
              aria-label="Cerrar paleta"
              className="h-11 w-11 flex items-center justify-center rounded-xl bg-theme-surface border border-theme-border text-theme-text-muted hover:text-theme-text"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            <button
              onClick={() => setIsCollapsed(true)}
              className="p-1 rounded-md hover:bg-theme-surface text-theme-text-muted hover:text-theme-text transition-colors"
              title="Colapsar barra lateral"
            >
              <PanelLeftClose className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Subtitle instructions */}
      <div className={`px-3 py-2 bg-theme-surface border-b border-theme-border flex items-center space-x-1.5 ${isDrawer ? 'text-xs' : 'text-[11px]'} text-theme-text-muted`}>
        <HelpCircle className="w-3.5 h-3.5 shrink-0 text-theme-accent" />
        <span className="truncate">{isDrawer ? 'Tocá un elemento para agregarlo.' : 'Haz clic o arrastra para agregar.'}</span>
      </div>

      {/* Items List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {PALETTE_GROUPS.map((group) => (
          <div key={group.groupName}>
            <h5 className="text-[10px] font-bold font-mono uppercase text-theme-text-muted tracking-wider mb-2">
              {group.groupName}
            </h5>
            <div className="space-y-1.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const enabled = isItemEnabled(item.type);
                return (
                  <div
                    key={item.type}
                    data-palette-item={item.type}
                    draggable={enabled}
                    onDragStart={(e) => handleDragStart(e, item.type)}
                    onClick={() => handleItemClick(item.type)}
                    className={`flex items-center ${isDrawer ? 'p-2.5 min-h-12' : 'p-2'} rounded-lg border transition-all ${
                      enabled
                        ? `cursor-grab active:cursor-grabbing shadow-sm hover:shadow-md ${item.bgClass} ${item.colorClass}`
                        : 'opacity-25 cursor-not-allowed bg-theme-surface border-theme-border/30 text-theme-text-muted/40 pointer-events-none'
                    }`}
                  >
                    <div className="p-1.5 rounded-md bg-theme-surface mr-2.5 shrink-0 shadow-sm border border-theme-border/50">
                      <Icon className="w-4 h-4 text-current" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className={`${isDrawer ? 'text-sm' : 'text-xs'} font-semibold text-theme-text truncate`}>
                        {item.title}
                      </div>
                      <div className={`${isDrawer ? 'text-xs' : 'text-[10px]'} text-theme-text-muted truncate`}>
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {/* Add Swimlane Button (Enabled only for Editor / Admin) */}
        {!isReadOnly && !isCommentsOnly && (
          <div className="pt-2 border-t border-theme-border">
            <button
              onClick={() => {
                handleAddLaneClick();
                if (isDrawer) onClose?.();
              }}
              className="w-full flex items-center justify-center space-x-2 py-2 px-3 min-h-11 lg:min-h-0 rounded-lg bg-theme-surface-subtle hover:bg-theme-surface text-theme-accent text-xs font-medium border border-theme-border transition-colors shadow-sm"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Agregar Carril (Swimlane)</span>
            </button>
          </div>
        )}
      </div>

      {/* Manual Drag Resizer on Right Edge (solo escritorio) */}
      {!isDrawer && (
        <div
          onMouseDown={startResizing}
          className="absolute top-0 right-[-3px] w-2 h-full cursor-col-resize hover:bg-theme-accent/50 active:bg-theme-accent transition-colors z-30"
          title="Arrastrar con el ratón para ajustar ancho de la paleta"
        />
      )}
    </aside>
  );
};
