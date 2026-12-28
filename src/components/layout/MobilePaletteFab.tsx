import React, { useCallback, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import { Plus, PlusCircle } from 'lucide-react';
import { useCanvasStore } from '../../store/useCanvasStore';
import { useProjectStore } from '../../store/useProjectStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useUiStore } from '../../store/useUiStore';
import { BpmnNodeType } from '../../types/process';
import { getLayoutMode } from '../../hooks/useBreakpoint';
import { BottomSheet } from '../common/BottomSheet';
import { SheetSnap } from '../../utils/bottomSheetSnap';
import {
  computeProjectedInsertionArea,
  getCanvasScreenRect,
  readCanvasUiOverlays
} from '../../utils/canvasViewport';
import { estimateNodeSize } from '../../utils/layoutGeometry';
import { PALETTE_GROUPS, isPaletteItemEnabled } from './paletteItems';

/**
 * Paleta de modelado en móvil (PST-118): botón flotante "+" que abre una hoja inferior con
 * los elementos en grilla. Al tocar uno, el nodo se crea en un espacio libre visible.
 */
export const MobilePaletteFab: React.FC = () => {
  const { addNode, addLane } = useCanvasStore();
  const { currentProject } = useProjectStore();
  const { currentCanvasPermission } = useAuthStore();
  const {
    isPaletteDrawerOpen,
    setPaletteDrawerOpen,
    isPropertiesPanelOpen,
    rightSheetSnap,
    openPropertiesForSelection
  } = useUiStore();
  const { screenToFlowPosition, getViewport } = useReactFlow();
  const [snap, setSnap] = useState<SheetSnap>('full');

  const isReadOnly = currentCanvasPermission === 'READ_ONLY';
  const isCommentsOnly = currentCanvasPermission === 'COMMENTS';
  const handleClose = useCallback(() => setPaletteDrawerOpen(false), [setPaletteDrawerOpen]);

  const handleAdd = (type: BpmnNodeType) => {
    if (!isPaletteItemEnabled(type, currentCanvasPermission)) return;
    setPaletteDrawerOpen(false);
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
    const flowPos = screenToFlowPosition(screenCenter);
    const size = estimateNodeSize({ type });
    addNode(
      type,
      { x: Math.round(flowPos.x - size.width / 2), y: Math.round(flowPos.y - size.height / 2) },
      undefined,
      projected.visibleFlowArea,
      projected.uiObstaclesFlow
    );
    if (type !== 'PoolLane') {
      openPropertiesForSelection({ focusField: 'title' });
    }
  };

  const handleAddLane = () => {
    if (isReadOnly || isCommentsOnly) return;
    const pool = currentProject?.pools[0];
    if (!pool) return;
    addLane(pool.id, `Nuevo Carril ${pool.lanes.length + 1}`, 'Rol Responsable', 'Sistema SAM / VUPRA');
    setPaletteDrawerOpen(false);
  };

  if (!currentProject || isReadOnly) return null;

  // Con la hoja de Propiedades al 40 %, el botón sube por encima de ella; al 90 % se oculta.
  const sheetOpen = isPropertiesPanelOpen;
  const hideFab = isPaletteDrawerOpen || (sheetOpen && rightSheetSnap === 'full');
  const fabBottom = sheetOpen
    ? 'calc(40dvh + 16px)'
    : 'calc(env(safe-area-inset-bottom, 0px) + 16px)';

  return (
    <>
      {!hideFab && (
        <button
          type="button"
          onClick={() => {
            setSnap('full');
            setPaletteDrawerOpen(true);
          }}
          style={{ bottom: fabBottom }}
          className="fixed right-4 z-30 h-14 w-14 rounded-full bg-gradient-to-br from-[#0284C7] to-[#3B82F6] text-white shadow-xl shadow-blue-500/30 flex items-center justify-center active:scale-95 transition-transform"
          aria-label="Agregar elemento al lienzo"
        >
          <Plus className="w-7 h-7" />
        </button>
      )}

      <BottomSheet
        isOpen={isPaletteDrawerOpen}
        snap={snap}
        onSnapChange={setSnap}
        onClose={handleClose}
        obstructsCanvas={false}
        ariaLabel="Paleta de modelado"
        closeLabel="Cerrar paleta"
        header={
          <div className="min-w-0">
            <h2 className="text-base font-bold text-theme-text truncate">Agregar elemento</h2>
            <p className="text-xs text-theme-text-muted truncate">
              {isCommentsOnly ? 'Modo Comentarios: solo notas adhesivas' : 'Se crea en el centro de la vista'}
            </p>
          </div>
        }
      >
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3 space-y-5">
          {PALETTE_GROUPS.map((group) => (
            <section key={group.groupName}>
              <h3 className="text-xs font-bold uppercase tracking-wider text-theme-text-muted mb-2">
                {group.groupName}
              </h3>
              <div className="grid grid-cols-3 min-[400px]:grid-cols-4 gap-2">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const enabled = isPaletteItemEnabled(item.type, currentCanvasPermission);
                  return (
                    <button
                      key={item.type}
                      type="button"
                      data-palette-item={item.type}
                      disabled={!enabled}
                      onClick={() => handleAdd(item.type)}
                      className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border min-h-[88px] text-center transition-colors ${
                        enabled
                          ? `${item.bgClass} ${item.colorClass} active:scale-95`
                          : 'opacity-30 border-theme-border/40 text-theme-text-muted'
                      }`}
                    >
                      <span className="h-12 w-12 shrink-0 rounded-xl bg-theme-surface border border-theme-border/60 flex items-center justify-center shadow-sm">
                        <Icon className="w-6 h-6 text-current" />
                      </span>
                      <span className="text-xs font-semibold leading-tight text-theme-text line-clamp-2">
                        {item.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}

          {!isCommentsOnly && (
            <button
              type="button"
              onClick={handleAddLane}
              className="w-full min-h-12 flex items-center justify-center gap-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-theme-accent text-sm font-semibold"
            >
              <PlusCircle className="w-5 h-5" />
              <span>Agregar Carril (Swimlane)</span>
            </button>
          )}
        </div>
      </BottomSheet>
    </>
  );
};
