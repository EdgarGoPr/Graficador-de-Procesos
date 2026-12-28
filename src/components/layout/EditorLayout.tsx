import React from 'react';
import { GitGraph } from 'lucide-react';
import { useUiStore } from '../../store/useUiStore';
import { useProjectStore } from '../../store/useProjectStore';
import { useLayoutMode } from '../../hooks/useBreakpoint';
import { ProcessCanvas } from '../canvas/ProcessCanvas';
import { MobileCanvasToolbar } from '../canvas/MobileCanvasToolbar';
import { SidebarPalette } from './SidebarPalette';
import { RightSidebar } from './RightSidebar';
import { RightPanelSheet } from './RightPanelSheet';
import { MobilePaletteFab } from './MobilePaletteFab';
import { EmptyProjectState } from '../common/EmptyProjectState';

/**
 * Estructura del editor según el tamaño de pantalla (PST-118 / PST-139 / PST-207):
 * - sin proyecto abierto: guía con "Elegir proyecto" / "Nuevo proyecto" y paleta oculta;
 * - escritorio (>= lg): paleta + lienzo + panel derecho en fila;
 * - por debajo de lg (360 / 390 / 768 px): lienzo a ancho completo, botón "+" / paleta en hoja inferior,
 *   barra compacta con menú "⋯" y hoja inferior deslizable de Propiedades/Navegador.
 */
export const EditorLayout: React.FC = () => {
  const mode = useLayoutMode();
  const { isPropertiesPanelOpen } = useUiStore();
  const { currentProject } = useProjectStore();

  if (!currentProject) {
    return (
      <EmptyProjectState
        icon={GitGraph}
        title="Todavía no hay ningún proyecto abierto"
        description="Elegí un proceso existente desde el panel o creá uno nuevo para comenzar a modelar en el lienzo BPMN."
      />
    );
  }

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
      <MobileCanvasToolbar mode={mode} rightOffset={0} />
      <MobilePaletteFab />
      <RightPanelSheet />
    </div>
  );
};
