import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, ShieldAlert, X } from 'lucide-react';
import { formatOrgVersion, type OrgChartFile } from '../../types/orgChart';
import { getOrgChartStructureWarnings } from '../../services/orgChartLayout';

interface OrgChartApproveModalProps {
  isOpen: boolean;
  orgChart: OrgChartFile;
  currentUserId?: string;
  currentUserName?: string;
  isSubmitting?: boolean;
  onClose: () => void;
  onConfirm: (payload: { changeReason: string; effectiveDate?: string }) => Promise<void>;
}

export const OrgChartApproveModal: React.FC<OrgChartApproveModalProps> = ({
  isOpen,
  orgChart,
  currentUserId,
  currentUserName,
  isSubmitting = false,
  onClose,
  onConfirm
}) => {
  const [reason, setReason] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(orgChart.effectiveDate || new Date().toISOString().slice(0, 10));

  useEffect(() => {
    if (!isOpen) return;
    setReason(orgChart.changeReason || '');
    setEffectiveDate(orgChart.effectiveDate || new Date().toISOString().slice(0, 10));
  }, [isOpen, orgChart.changeReason, orgChart.effectiveDate]);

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

  const structureWarnings = getOrgChartStructureWarnings(orgChart.nodes);
  const preparedUid = orgChart.preparedByUserId || orgChart.ownerUserId;
  const preparedName = (orgChart.preparedBy || orgChart.authorName || '').trim().toLowerCase();
  const isSelfAuthor = Boolean(
    (preparedUid && currentUserId && preparedUid === currentUserId) ||
      (preparedName && currentUserName && preparedName === currentUserName.trim().toLowerCase())
  );
  const blockedBySelfApproval = Boolean(orgChart.preventSelfApproval && isSelfAuthor);
  const blockedByWarnings = Boolean(orgChart.blockApprovalWithWarnings && structureWarnings.length > 0);
  const canConfirm = reason.trim().length > 0 && !blockedBySelfApproval && !blockedByWarnings && !isSubmitting;

  return createPortal(
    <div
      onClick={() => !isSubmitting && onClose()}
      className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md ps-modal-overlay"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="org-approve-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-theme-border bg-theme-surface shadow-2xl overflow-hidden text-theme-text"
      >
        <div className="px-5 py-4 bg-theme-surface-subtle border-b border-theme-border flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h2 id="org-approve-title" className="text-sm font-bold">
                Aprobar Organigrama · ISO 9001 7.5
              </h2>
              <p className="text-[11px] text-theme-text-muted">
                {orgChart.code} ({formatOrgVersion(orgChart.version)}) pasará a solo lectura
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
            void onConfirm({ changeReason: reason.trim(), effectiveDate });
          }}
          className="p-5 space-y-4 text-xs"
        >
          {blockedBySelfApproval && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Autoaprobación bloqueada</div>
                <div className="text-[11px] opacity-90">
                  La configuración de este organigrama impide que quien lo elaboró apruebe su propia versión.
                </div>
              </div>
            </div>
          )}

          {structureWarnings.length > 0 && (
            <div
              className={`p-3 rounded-xl border flex items-start gap-2 ${
                blockedByWarnings
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold">
                  {blockedByWarnings
                    ? `Aprobación bloqueada: hay ${structureWarnings.length} aviso(s) de estructura`
                    : `Atención: hay ${structureWarnings.length} aviso(s) de estructura abierto(s)`}
                </div>
                <ul className="list-disc pl-4 text-[11px] space-y-0.5">
                  {structureWarnings.slice(0, 4).map((w, idx) => (
                    <li key={idx}>{w.message}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="org-approve-date" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
              Fecha de vigencia
            </label>
            <input
              id="org-approve-date"
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent"
            />
          </div>

          <div>
            <label htmlFor="org-approve-reason" className="text-[10px] font-mono font-bold uppercase text-theme-text-muted block mb-1">
              Motivo de aprobación / emisión *
            </label>
            <textarea
              id="org-approve-reason"
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ej: Aprobación formal según revisión de Gerencia General..."
              className="w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border border-theme-border text-xs text-theme-text focus:outline-none focus:border-theme-accent"
            />
            {reason.trim().length === 0 && (
              <p className="mt-1 text-[11px] text-amber-400">
                El motivo es obligatorio para registrar la aprobación en el historial.
              </p>
            )}
          </div>

          <div className="pt-2 border-t border-theme-border flex justify-end gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-theme-border text-xs font-semibold text-theme-text hover:bg-theme-surface-subtle cursor-pointer"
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
