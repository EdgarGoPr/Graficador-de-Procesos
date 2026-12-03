import React from 'react';
import { Compass, SlidersHorizontal, Shapes, Undo2, Redo2, Map as MapIcon, Spline } from 'lucide-react';
import { useUiStore } from '../../store/useUiStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useProjectStore } from '../../store/useProjectStore';
import { LayoutMode } from '../../hooks/useBreakpoint';

interface ToolbarButtonProps {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
}

/** Botón de 44×44 px con etiqueta accesible (en táctil no hay tooltips). */
export const CanvasToolbarButton: React.FC<ToolbarButtonProps> = ({ label, icon: Icon, onClick, active, disabled }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    aria-pressed={active}
    className={`h-11 w-11 flex items-center justify-center rounded-xl border shadow-lg backdrop-blur-md transition-colors ${
      active
        ? 'bg-theme-accent text-white border-theme-accent'
        : 'bg-theme-surface/95 text-theme-text border-theme-border'
    } ${disabled ? 'opacity-40' : 'active:scale-95'}`}
  >
    <Icon className="w-5 h-5" />
  </button>
);

/**
 * Barra flotante del editor por debajo de escritorio (PST-118).
 * Columna vertical arriba a la derecha, para no chocar con las migas de pan (arriba a la izquierda).
 */
export const MobileCanvasToolbar: React.FC<{ mode: LayoutMode; rightOffset?: number }> = ({ mode, rightOffset = 0 }) => {
  const {
    isPropertiesPanelOpen,
    setPropertiesPanelOpen,
    activeRightTab,
    setActiveRightTab,
    isPaletteDrawerOpen,
    setPaletteDrawerOpen,
    showNotification,
    isMinimapVisible,
    setMinimapVisible,
    isConnectMode,
    setConnectMode
  } = useUiStore();
  const { currentCanvasPermission } = useAuthStore();
  const { undo, redo, canUndo, canRedo } = useProjectStore();

  // Mismo comportamiento que los botones del header de escritorio.
  const handleUndo = () => {
    if (canUndo && undo()) showNotification('↩️ Acción deshecha', 'info');
  };
  const handleRedo = () => {
    if (canRedo && redo()) showNotification('↪️ Acción rehecha', 'info');
  };

  const isNavigatorOpen = isPropertiesPanelOpen && activeRightTab === 'NAVIGATOR';
  const isPropertiesOpen = isPropertiesPanelOpen && activeRightTab === 'PROPERTIES';

  const toggleTab = (tab: 'NAVIGATOR' | 'PROPERTIES', isOpen: boolean) => {
    if (isOpen) {
      setPropertiesPanelOpen(false);
    } else {
      setActiveRightTab(tab);
    }
  };

  return (
    // En pantallas bajas (celular en horizontal) la barra pasa a ser una fila.
    <div
      className="absolute top-3 z-30 flex flex-col gap-2 [@media(max-height:520px)]:flex-row"
      style={{ right: rightOffset + 12 }}
      role="toolbar"
      aria-label="Herramientas del lienzo"
    >
      {/* En móvil y tablet el header no tiene lugar para Deshacer/Rehacer: van acá (PST-119) */}
      {(mode === 'mobile' || mode === 'tablet') && (
        <>
          <CanvasToolbarButton label="Deshacer" icon={Undo2} onClick={handleUndo} disabled={!canUndo} />
          <CanvasToolbarButton label="Rehacer" icon={Redo2} onClick={handleRedo} disabled={!canRedo} />
        </>
      )}
      {mode === 'tablet' && currentCanvasPermission !== 'READ_ONLY' && (
        <CanvasToolbarButton
          label={isPaletteDrawerOpen ? 'Cerrar paleta de modelado' : 'Abrir paleta de modelado'}
          icon={Shapes}
          active={isPaletteDrawerOpen}
          onClick={() => setPaletteDrawerOpen(!isPaletteDrawerOpen)}
        />
      )}
      <CanvasToolbarButton
        label={isNavigatorOpen ? 'Cerrar navegador de procesos' : 'Abrir navegador de procesos'}
        icon={Compass}
        active={isNavigatorOpen}
        onClick={() => toggleTab('NAVIGATOR', isNavigatorOpen)}
      />
      <CanvasToolbarButton
        label={isPropertiesOpen ? 'Cerrar propiedades' : 'Abrir propiedades'}
        icon={SlidersHorizontal}
        active={isPropertiesOpen}
        onClick={() => toggleTab('PROPERTIES', isPropertiesOpen)}
      />
      <CanvasToolbarButton
        label={isMinimapVisible ? 'Ocultar minimapa' : 'Mostrar minimapa'}
        icon={MapIcon}
        active={isMinimapVisible}
        onClick={() => setMinimapVisible(!isMinimapVisible)}
      />
      {currentCanvasPermission !== 'READ_ONLY' && currentCanvasPermission !== 'COMMENTS' && (
        <CanvasToolbarButton
          label={isConnectMode ? 'Salir del modo conectar' : 'Conectar nodos (tocar origen y destino)'}
          icon={Spline}
          active={isConnectMode}
          onClick={() => {
            if (!isConnectMode) setPropertiesPanelOpen(false);
            setConnectMode(!isConnectMode);
          }}
        />
      )}
    </div>
  );
};
