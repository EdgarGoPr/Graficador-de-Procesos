import React, { useState } from 'react';
import {
  Compass,
  SlidersHorizontal,
  Shapes,
  Undo2,
  Redo2,
  Map as MapIcon,
  Spline,
  MoreHorizontal
} from 'lucide-react';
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
 * Barra flotante del editor por debajo de lg (360 / 390 / 768 px):
 * acciones principales + menú colapsable "⋯" con objetivos táctiles mínimos de 44 px.
 */
export const MobileCanvasToolbar: React.FC<{ mode: LayoutMode; rightOffset?: number }> = ({ rightOffset = 0 }) => {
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
  const [isMenuOpen, setIsMenuOpen] = useState(false);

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
    <div
      data-canvas-mobile-toolbar="true"
      className="absolute top-3 z-30 flex flex-col gap-2 [@media(max-height:520px)]:flex-row"
      style={{ right: rightOffset + 12 }}
      role="toolbar"
      aria-label="Herramientas del lienzo"
    >
      <CanvasToolbarButton label="Deshacer" icon={Undo2} onClick={handleUndo} disabled={!canUndo} />
      <CanvasToolbarButton label="Rehacer" icon={Redo2} onClick={handleRedo} disabled={!canRedo} />
      <CanvasToolbarButton
        label={isPropertiesOpen ? 'Cerrar propiedades' : 'Abrir propiedades'}
        icon={SlidersHorizontal}
        active={isPropertiesOpen}
        onClick={() => toggleTab('PROPERTIES', isPropertiesOpen)}
      />

      <div className="relative">
        <button
          type="button"
          onClick={() => setIsMenuOpen((v) => !v)}
          aria-label="Más herramientas del lienzo"
          aria-expanded={isMenuOpen}
          className={`h-11 w-11 flex items-center justify-center rounded-xl border shadow-lg backdrop-blur-md transition-colors ${
            isMenuOpen
              ? 'bg-theme-accent text-white border-theme-accent'
              : 'bg-theme-surface/95 text-theme-text border-theme-border'
          }`}
        >
          <MoreHorizontal className="w-5 h-5" />
        </button>

        {isMenuOpen && (
          <>
            <div
              onClick={() => setIsMenuOpen(false)}
              className="fixed inset-0 z-30"
              aria-hidden="true"
            />
            <div
              role="menu"
              aria-label="Opciones del lienzo"
              className="absolute right-0 top-12 z-40 w-56 rounded-2xl bg-theme-surface border border-theme-border shadow-2xl p-1.5 space-y-1"
            >
              {currentCanvasPermission !== 'READ_ONLY' && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setPaletteDrawerOpen(!isPaletteDrawerOpen);
                    setIsMenuOpen(false);
                  }}
                  className="w-full min-h-11 px-3 rounded-xl flex items-center gap-2 text-xs font-semibold text-theme-text hover:bg-theme-surface-subtle cursor-pointer"
                >
                  <Shapes className="w-4 h-4 text-sky-400" />
                  <span>{isPaletteDrawerOpen ? 'Cerrar paleta' : 'Paleta de modelado'}</span>
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  toggleTab('NAVIGATOR', isNavigatorOpen);
                  setIsMenuOpen(false);
                }}
                className="w-full min-h-11 px-3 rounded-xl flex items-center gap-2 text-xs font-semibold text-theme-text hover:bg-theme-surface-subtle cursor-pointer"
              >
                <Compass className="w-4 h-4 text-purple-400" />
                <span>{isNavigatorOpen ? 'Cerrar navegador' : 'Navegador jerárquico'}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMinimapVisible(!isMinimapVisible);
                  setIsMenuOpen(false);
                }}
                className="w-full min-h-11 px-3 rounded-xl flex items-center gap-2 text-xs font-semibold text-theme-text hover:bg-theme-surface-subtle cursor-pointer"
              >
                <MapIcon className="w-4 h-4 text-emerald-400" />
                <span>{isMinimapVisible ? 'Ocultar minimapa' : 'Mostrar minimapa'}</span>
              </button>
              {currentCanvasPermission !== 'READ_ONLY' && currentCanvasPermission !== 'COMMENTS' && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    if (!isConnectMode) setPropertiesPanelOpen(false);
                    setConnectMode(!isConnectMode);
                    setIsMenuOpen(false);
                  }}
                  className="w-full min-h-11 px-3 rounded-xl flex items-center gap-2 text-xs font-semibold text-theme-text hover:bg-theme-surface-subtle cursor-pointer"
                >
                  <Spline className="w-4 h-4 text-amber-400" />
                  <span>{isConnectMode ? 'Salir del modo conectar' : 'Modo conectar nodos'}</span>
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
