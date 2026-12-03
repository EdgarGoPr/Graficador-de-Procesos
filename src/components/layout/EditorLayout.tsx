import React, { useCallback } from 'react';
import { useUiStore } from '../../store/useUiStore';
import { useLayoutMode } from '../../hooks/useBreakpoint';
import { ProcessCanvas } from '../canvas/ProcessCanvas';
import { MobileCanvasToolbar } from '../canvas/MobileCanvasToolbar';
import { SidebarPalette } from './SidebarPalette';
import { RightSidebar, RightPanelOverlayContent } from './RightSidebar';
import { RightPanelSheet } from './RightPanelSheet';
import { MobilePaletteFab } from './MobilePaletteFab';
import { MobileDrawer } from '../common/MobileDrawer';
import { TABLET_PANEL_WIDTH } from '../../utils/canvasViewport';

/**
 * Estructura del editor según el tamaño de pantalla (PST-118):
 * - escritorio: paleta + lienzo + panel derecho en fila (igual que antes);
 * - tablet: lienzo a pantalla completa, con un solo panel superpuesto a la vez;
 * - móvil: lienzo a pantalla completa, botón "+" y hoja inferior de Propiedades/Navegador.
 */
export const EditorLayout: React.FC = () => {
  const mode = useLayoutMode();
  const {
    isPropertiesPanelOpen,
    setPropertiesPanelOpen,
    isPaletteDrawerOpen,
    setPaletteDrawerOpen
  } = useUiStore();

  const closePalette = useCallback(() => setPaletteDrawerOpen(false), [setPaletteDrawerOpen]);
  const closeRightPanel = useCallback(() => setPropertiesPanelOpen(false), [setPropertiesPanelOpen]);

  if (mode === 'desktop') {
    return (
      <div className="flex-1 flex w-full h-full overflow-hidden">
        <SidebarPalette />
        <ProcessCanvas />
        {isPropertiesPanelOpen && <RightSidebar />}
      </div>
    );
  }

  return (
    <div className="flex-1 flex w-full h-full min-w-0 overflow-hidden relative">
      <ProcessCanvas />
      <MobileCanvasToolbar
        mode={mode}
        rightOffset={mode === 'tablet' && isPropertiesPanelOpen ? TABLET_PANEL_WIDTH : 0}
      />

      {mode === 'tablet' ? (
        <>
          <MobileDrawer
            side="left"
            isOpen={isPaletteDrawerOpen}
            onClose={closePalette}
            ariaLabel="Paleta de modelado"
            widthClass="w-[300px]"
          >
            <SidebarPalette variant="drawer" onClose={closePalette} />
          </MobileDrawer>
          <MobileDrawer
            side="right"
            isOpen={isPropertiesPanelOpen}
            onClose={closeRightPanel}
            ariaLabel="Panel de propiedades y navegador de procesos"
            widthClass="w-[380px]" /* = TABLET_PANEL_WIDTH (Tailwind necesita el literal) */
          >
            <div className="flex-1 min-h-0 flex flex-col" data-canvas-obstruction="right">
              <RightPanelOverlayContent />
            </div>
          </MobileDrawer>
        </>
      ) : (
        <>
          <MobilePaletteFab />
          <RightPanelSheet />
        </>
      )}
    </div>
  );
};
