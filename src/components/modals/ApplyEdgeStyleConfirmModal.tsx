import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { GitBranch, X } from 'lucide-react';
import type { ProjectEdgeStyle } from '../../types/project';

interface ApplyEdgeStyleConfirmModalProps {
  isOpen: boolean;
  targetStyle: ProjectEdgeStyle;
  exceptionsCount?: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ApplyEdgeStyleConfirmModal: React.FC<ApplyEdgeStyleConfirmModalProps> = ({
  isOpen,
  targetStyle,
  exceptionsCount = 0,
  onConfirm,
  onCancel
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const styleLabel = targetStyle === 'orthogonal' ? 'Ortogonal (ángulos rectos)' : 'Curvo';

  return createPortal(
    <div
      className="ps-modal-overlay fixed inset-0 z-[110] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="apply-edge-style-title"
        className="w-full max-w-md rounded-2xl border border-theme-border bg-theme-surface shadow-2xl overflow-hidden text-theme-text"
      >
        <div className="px-5 py-4 bg-theme-surface-subtle border-b border-theme-border flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-sky-500/15 text-sky-400">
              <GitBranch className="w-4 h-4" />
            </div>
            <h3 id="apply-edge-style-title" className="text-sm font-bold">
              Aplicar estilo a todos los conectores
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg text-theme-text-muted hover:text-theme-text hover:bg-theme-surface transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs text-theme-text-muted leading-relaxed">
          <p>
            ¿Querés fijar el estilo <strong className="text-theme-text">{styleLabel}</strong> para el proyecto y
            aplicarlo a <strong className="text-theme-text">todos los conectores</strong> del diagrama y sus subprocesos?
          </p>
          {exceptionsCount > 0 && (
            <p className="text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
              Esto quitará {exceptionsCount === 1 ? '1 excepción individual' : `${exceptionsCount} excepciones individuales`} para que todos hereden el mismo estilo.
            </p>
          )}
          <p className="text-[11px]">
            Vas a poder revertir este cambio en un paso con <strong>Deshacer (Ctrl+Z)</strong>.
          </p>
        </div>

        <div className="px-5 py-3 bg-theme-surface-subtle border-t border-theme-border flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-1.5 rounded-lg border border-theme-border text-xs font-semibold text-theme-text-muted hover:text-theme-text hover:bg-theme-surface transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors"
          >
            Aplicar a todos
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
