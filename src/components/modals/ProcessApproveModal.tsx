import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, ShieldAlert, X } from 'lucide-react';
import { ProcessProjectFile } from '../../types/project';
import { validateProcessApproval } from '../../services/processVersionManager';

interface ProcessApproveModalProps {
  isOpen: boolean;
  project: ProcessProjectFile;
  canApprove: boolean;
  currentUserId?: string;
  currentUserName?: string;
  isSubmitting?: boolean;
  onClose: () => void;
  onConfirm: (payload: { approvalReason: string; effectiveDate?: string }) => Promise<void>;
}

export const ProcessApproveModal: React.FC<ProcessApproveModalProps> = ({
  isOpen,
  project,
  canApprove,
  currentUserId,
  currentUserName,
  isSubmitting = false,
  onClose,
  onConfirm
}) => {
  const savedMeta = project.documentControl.manualMetadata || {};
  const [reason, setReason] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(
    savedMeta.effectiveDate || new Date().toISOString().slice(0, 10)
  );

  useEffect(() => {
    if (!isOpen) return;
    setReason('');
    setEffectiveDate(savedMeta.effectiveDate || new Date().toISOString().slice(0, 10));
  }, [isOpen, savedMeta.effectiveDate]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const check = validateProcessApproval({
    project,
    targetStatus: 'APPROVED',
    actorUserId: currentUserId,
    actorFullName: currentUserName,
    canApprove,
    changeReason: reason.trim() || ' '
  });
  const missingReviewerNotice =
    !savedMeta.requireReviewerDistinctFromAuthor && !(savedMeta.reviewedByName || '').trim();
  const canConfirm = reason.trim().length > 0 && check.valid && !isSubmitting;

  return createPortal(
    <div
      onClick={() => !isSubmitting && onClose()}
      className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md ps-modal-overlay"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="process-approve-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-theme-border bg-theme-surface shadow-2xl overflow-hidden text-theme-text"
      >
        <div className="px-5 py-4 bg-theme-surface-subtle border-b border-theme-border flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h2 id="process-approve-title" className="text-sm font-bold">
                Aprobar Proceso · Control Documental ISO 9001
              </h2>
              <p className="text-[11px] text-theme-text-muted">
                {project.documentControl.documentCode} (v{project.documentControl.version}) pasará a solo lectura
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => !isSubmitting && onClose()}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg text-theme-text-muted hover:text-theme-text cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!canConfirm) return;
            void onConfirm({ approvalReason: reason.trim(), effectiveDate });
          }}
          className="p-5 space-y-4 text-xs"
        >
          {!check.valid && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Aprobación bloqueada</div>
                <div className="text-[11px] opacity-90">{check.error}</div>
              </div>
            </div>
          )}

          {check.valid && missingReviewerNotice && (
            <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="text-[11px]">
                <strong>Sin revisor registrado:</strong> podés continuar igual o registrar un revisor en la ficha antes de aprobar.
              </div>
            </div>
          )}

          <div>
            <label htmlFor="process-approve-date" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
              Fecha de entrada en vigencia
            </label>
            <input
              id="process-approve-date"
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent"
            />
          </div>

          <div>
            <label htmlFor="process-approve-reason" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
              Motivo de aprobación / emisión *
            </label>
            <textarea
              id="process-approve-reason"
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ej: Aprobado formalmente para su implementación operativa..."
              className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent"
            />
            {reason.trim().length === 0 && (
              <p className="mt-1 text-[11px] text-amber-400">
                El motivo es obligatorio para registrar la aprobación en el historial.
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-theme-border">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-3.5 py-2 rounded-xl border border-theme-border text-xs font-semibold text-theme-text hover:bg-theme-surface-subtle cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!canConfirm}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Aprobando...' : 'Confirmar aprobación'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
