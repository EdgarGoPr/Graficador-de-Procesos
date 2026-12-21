import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface MissingDataWarningModalProps {
  isOpen: boolean;
  targetLabel: string;
  missingItems: string[];
  onCancel: () => void;
  onConfirm: () => void;
}

export const MissingDataWarningModal: React.FC<MissingDataWarningModalProps> = ({
  isOpen,
  targetLabel,
  missingItems,
  onCancel,
  onConfirm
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

  return (
    <div
      className="ps-modal-overlay fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Aviso de datos faltantes antes de exportar"
        onClick={(e) => e.stopPropagation()}
        className="ps-modal-panel bg-theme-surface border border-theme-border rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden text-theme-text"
      >
        <div className="px-5 py-4 border-b border-theme-border bg-amber-500/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            <h3 className="text-sm font-bold text-theme-text">
              Datos sin cargar antes de exportar ({targetLabel})
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cerrar"
            className="p-1 rounded-lg text-theme-text-muted hover:text-theme-text hover:bg-theme-surface transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <p className="text-theme-text-muted leading-relaxed">
            Faltan datos operativos o documentales. Podés continuar igual (lo no cargado aparecerá como <strong>«Sin definir»</strong>) o volver para completarlos.
          </p>
          <ul className="max-h-56 overflow-y-auto space-y-1.5 rounded-xl bg-theme-surface-subtle border border-theme-border p-3 list-disc list-inside text-theme-text">
            {missingItems.map((item, idx) => (
              <li key={idx} className="leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="px-5 py-3.5 border-t border-theme-border bg-theme-surface-subtle flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-1.5 rounded-lg border border-theme-border bg-theme-surface hover:bg-theme-surface-hover text-xs font-semibold text-theme-text cursor-pointer"
          >
            Volver a completar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-1.5 rounded-lg bg-theme-accent hover:opacity-95 text-xs font-bold text-white shadow-sm cursor-pointer"
          >
            Exportar de todos modos
          </button>
        </div>
      </div>
    </div>
  );
};
