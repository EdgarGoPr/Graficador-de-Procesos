import React, { useState, useRef, useCallback } from 'react';
import { useUiStore } from '../../store/useUiStore';
import { useCanvasStore } from '../../store/useCanvasStore';
import { useProjectStore } from '../../store/useProjectStore';
import { ProcessHierarchyNavigator } from './ProcessHierarchyNavigator';
import { PropertiesPanel } from './PropertiesPanel';
import {
  Compass,
  SlidersHorizontal,
  PanelRightClose,
  PanelRightOpen,
  X
} from 'lucide-react';

/**
 * Pestañas Navegador / Propiedades. `compact` = barra lateral de escritorio (igual que antes);
 * `touch` = hoja inferior y panel de tablet, con áreas táctiles de 44 px (PST-118).
 */
export const RightPanelTabs: React.FC<{ size?: 'compact' | 'touch' }> = ({ size = 'compact' }) => {
  const { activeRightTab, setActiveRightTab } = useUiStore();
  const { selectedNodeId, selectedEdgeId } = useCanvasStore();
  const hasSelection = Boolean(selectedNodeId || selectedEdgeId);

  const isTouch = size === 'touch';
  const base = isTouch
    ? 'flex-1 flex items-center justify-center space-x-2 min-h-11 px-3 rounded-lg text-sm font-semibold transition-all'
    : 'flex items-center space-x-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all';
  const active = 'bg-gradient-to-r from-[#0284C7] to-[#3B82F6] text-white shadow-sm font-bold';
  const inactive = 'text-theme-text-muted hover:text-theme-text';
  const iconClass = isTouch ? 'w-4 h-4' : 'w-3.5 h-3.5';

  return (
    <div
      role="tablist"
      className={`flex items-center bg-theme-surface p-1 rounded-lg border border-theme-border/60 ${
        isTouch ? 'gap-1 w-full' : 'space-x-1'
      }`}
    >
      <button
        role="tab"
        aria-selected={activeRightTab === 'NAVIGATOR'}
        onClick={() => setActiveRightTab('NAVIGATOR')}
        className={`${base} ${activeRightTab === 'NAVIGATOR' ? active : inactive}`}
        title="Ver jerarquía de Macroprocesos y Subprocesos"
      >
        <Compass className={iconClass} />
        <span>Navegador</span>
      </button>

      <button
        role="tab"
        aria-selected={activeRightTab === 'PROPERTIES'}
        onClick={() => setActiveRightTab('PROPERTIES')}
        className={`${base} ${activeRightTab === 'PROPERTIES' ? active : inactive}`}
        title="Ver y editar propiedades del elemento seleccionado"
      >
        <SlidersHorizontal className={iconClass} />
        <span>Propiedades</span>
        {hasSelection && (
          <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-ping" />
        )}
      </button>
    </div>
  );
};

/** Contenido de la pestaña activa. */
export const RightPanelBody: React.FC = () => {
  const { activeRightTab } = useUiStore();
  return (
    // ps-touch: áreas táctiles de 44 px y texto mínimo de 12 px solo en pantallas táctiles/chicas (PST-121)
    <div className="ps-touch flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden">
      {activeRightTab === 'NAVIGATOR' ? <ProcessHierarchyNavigator /> : <PropertiesPanel />}
    </div>
  );
};

/** Panel derecho como overlay en tablet (PST-118): pestañas + Cerrar siempre visible. */
export const RightPanelOverlayContent: React.FC = () => {
  const { setPropertiesPanelOpen } = useUiStore();
  const { currentProject } = useProjectStore();
  if (!currentProject) return null;

  return (
    <>
      <div className="px-3 py-2 bg-theme-surface-subtle border-b border-theme-border flex items-center gap-2 shrink-0">
        <div className="flex-1 min-w-0">
          <RightPanelTabs size="touch" />
        </div>
        <button
          onClick={() => setPropertiesPanelOpen(false)}
          aria-label="Cerrar panel lateral"
          className="h-11 w-11 shrink-0 flex items-center justify-center rounded-xl bg-theme-surface border border-theme-border text-theme-text-muted hover:text-theme-text"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      <RightPanelBody />
    </>
  );
};

/** Barra lateral derecha de escritorio (expandida o contraída en mini-dock visible para reabrirla). */
export const RightSidebar: React.FC = () => {
  const { isPropertiesPanelOpen, setPropertiesPanelOpen, setActiveRightTab } = useUiStore();
  const { currentProject } = useProjectStore();
  const { selectedNodeId, selectedEdgeId } = useCanvasStore();
  const hasSelection = Boolean(selectedNodeId || selectedEdgeId);

  const [width, setWidth] = useState<number>(360);
  const isResizingRef = useRef<boolean>(false);

  // Mouse Drag Resizing Logic on Left Edge
  const startResizing = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isResizingRef.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (!isResizingRef.current) return;
      const newWidth = Math.max(260, Math.min(680, window.innerWidth - moveEvent.clientX));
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

  if (!currentProject) return null;

  if (!isPropertiesPanelOpen) {
    return (
      <aside
        aria-label="Panel lateral derecho contraído"
        className="hidden lg:flex w-12 h-full bg-theme-surface border-l border-theme-border flex-col items-center py-3 space-y-3 shrink-0 select-none transition-all shadow-lg z-20"
      >
        <button
          type="button"
          onClick={() => setPropertiesPanelOpen(true, { persist: true })}
          aria-label="Abrir panel lateral"
          title="Abrir Panel Lateral (Propiedades y Navegador)"
          className="p-2 rounded-lg bg-theme-surface-subtle hover:bg-theme-surface-hover text-theme-accent border border-theme-border transition-colors shadow-sm cursor-pointer"
        >
          <PanelRightOpen className="w-4 h-4" />
        </button>

        <div className="w-7 h-[1px] bg-theme-border my-1" />

        <button
          type="button"
          onClick={() => setActiveRightTab('PROPERTIES')}
          aria-label="Abrir Propiedades"
          title="Propiedades del elemento seleccionado"
          className="relative p-2 rounded-lg bg-theme-surface-subtle hover:bg-theme-surface-hover text-theme-text border border-theme-border transition-colors cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4 text-theme-accent" />
          {hasSelection && (
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#10B981]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveRightTab('NAVIGATOR')}
          aria-label="Abrir Navegador de Jerarquías"
          title="Navegador de Jerarquías y Subprocesos"
          className="p-2 rounded-lg bg-theme-surface-subtle hover:bg-theme-surface-hover text-theme-text border border-theme-border transition-colors cursor-pointer"
        >
          <Compass className="w-4 h-4 text-purple-400" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      style={{ width: `${width}px` }}
      className="hidden lg:flex relative h-full bg-theme-surface border-l border-theme-border flex-col shrink-0 select-none overflow-hidden transition-colors shadow-2xl z-20 group/rightsidebar"
    >
      {/* Manual Drag Resizer on Left Edge */}
      <div
        onMouseDown={startResizing}
        className="absolute top-0 left-[-3px] w-2 h-full cursor-col-resize hover:bg-theme-accent/50 active:bg-theme-accent transition-colors z-30"
        title="Arrastrar con el ratón para ajustar ancho del panel"
      />

      {/* Top Tab Bar */}
      <div className="h-12 px-3 bg-theme-surface-subtle border-b border-theme-border flex items-center justify-between shrink-0">
        <RightPanelTabs />

        <button
          onClick={() => setPropertiesPanelOpen(false, { persist: true })}
          aria-label="Cerrar panel lateral"
          className="p-1.5 rounded-lg hover:bg-theme-surface text-theme-text-muted hover:text-theme-text transition-colors"
          title="Contraer / Cerrar panel lateral"
        >
          <PanelRightClose className="w-4 h-4" />
        </button>
      </div>

      {/* Panel Content Body */}
      <RightPanelBody />
    </aside>
  );
};
