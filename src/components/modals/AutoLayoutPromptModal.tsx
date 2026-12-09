import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, X, GitBranch, RotateCcw } from 'lucide-react';

interface AutoLayoutPromptModalProps {
  isOpen: boolean;
  customEdgesCount: number;
  onConfirm: (mode: 'preserve' | 'reset') => void;
  onCancel: () => void;
}

export const AutoLayoutPromptModal: React.FC<AutoLayoutPromptModalProps> = ({
  isOpen,
  customEdgesCount,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="ps-modal-overlay fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auto-layout-prompt-title"
        className="w-full max-w-md rounded-2xl border border-theme-border bg-theme-surface shadow-2xl overflow-hidden text-theme-text"
      >
        <div className="px-5 py-4 bg-theme-surface-subtle border-b border-theme-border flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-sky-500/15 text-sky-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 id="auto-layout-prompt-title" className="text-sm font-bold">
                Auto-Ordenar Lienzo
              </h3>
              <p className="text-[11px] text-theme-text-muted">
                {customEdgesCount === 1
                  ? 'Hay 1 conector con trayectoria personalizada'
                  : `Hay ${customEdgesCount} conectores con trayectoria personalizada`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cerrar diálogo de auto-ordenar"
            className="p-1.5 rounded-lg text-theme-text-muted hover:text-theme-text hover:bg-theme-surface transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs leading-relaxed text-theme-text-muted">
          <p>
            Al reubicar las tarjetas y carriles, ¿qué querés hacer con los puntos de ajuste de los conectores que moldeaste a mano?
          </p>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={() => onConfirm('preserve')}
              className="w-full text-left p-3 rounded-xl border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/15 transition-colors flex items-start space-x-3"
            >
              <GitBranch className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-theme-text">
                  Conservar trayectorias personalizadas (ajustadas a la nueva posición)
                </div>
                <div className="text-[11px] text-theme-text-muted mt-0.5">
                  Recalcula los puntos en forma relativa a las nuevas posiciones de origen y destino.
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onConfirm('reset')}
              className="w-full text-left p-3 rounded-xl border border-theme-border bg-theme-surface-subtle hover:bg-theme-surface-hover transition-colors flex items-start space-x-3"
            >
              <RotateCcw className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-theme-text">
                  Restablecer todas a automático
                </div>
                <div className="text-[11px] text-theme-text-muted mt-0.5">
                  Limpia los quiebres manuales y deja que el enrutador inteligente trace cada flujo desde cero.
                </div>
              </div>
            </button>
          </div>
        </div>

        <div className="px-5 py-3 bg-theme-surface-subtle border-t border-theme-border flex justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-1.5 rounded-lg border border-theme-border text-xs font-semibold text-theme-text-muted hover:text-theme-text hover:bg-theme-surface transition-colors"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
