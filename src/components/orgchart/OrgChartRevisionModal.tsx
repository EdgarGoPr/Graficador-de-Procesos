import React, { useEffect, useState } from 'react';
import { History, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { formatOrgDateTime24h, formatOrgVersion, type OrgChartRevision, type OrgChartStatus } from '../../types/orgChart';

interface OrgChartRevisionModalProps {
  revision: OrgChartRevision | null;
  canRestore: boolean;
  onClose: () => void;
  onRestore: (revisionId: string) => Promise<void>;
}

const STATUS_LABELS: Record<OrgChartStatus, string> = {
  DRAFT: 'Borrador',
  IN_REVIEW: 'En Revisión',
  APPROVED: 'Aprobado',
  EFFECTIVE: 'Vigente'
};

export const OrgChartRevisionModal: React.FC<OrgChartRevisionModalProps> = ({
  revision,
  canRestore,
  onClose,
  onRestore
}) => {
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  useEffect(() => {
    setConfirmRestore(false);
    setIsRestoring(false);
  }, [revision?.id]);

  useEffect(() => {
    if (!revision) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [revision, onClose]);

  if (!revision) return null;

  const snapshotNodes = revision.snapshot?.nodes || [];
  const byId = new Map(snapshotNodes.map((n) => [n.id, n]));

  const handleConfirm = async () => {
    setIsRestoring(true);
    try {
      await onRestore(revision.id);
      onClose();
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md ps-modal-overlay"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Vista previa de versión ${formatOrgVersion(revision.version)}`}
        onClick={(e) => e.stopPropagation()}
        className="bg-theme-surface border border-theme-border rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[calc(100dvh-2rem)] ps-modal-panel"
      >
        <div className="px-6 py-4 border-b border-theme-border bg-theme-surface-subtle flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-theme-accent/15 border border-theme-accent/30 text-theme-accent shrink-0">
              <History className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-theme-text flex items-center gap-2">
                <span>Versión {formatOrgVersion(revision.version)}</span>
                <span className="px-2 py-0.5 rounded-md bg-theme-surface border border-theme-border text-[10px] font-mono">
                  {STATUS_LABELS[revision.status] || revision.status}
                </span>
              </h2>
              <p className="text-xs text-theme-text-muted truncate">
                {revision.snapshot?.title || 'Sin título'} · {formatOrgDateTime24h(revision.createdAt)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar vista previa"
            className="p-2 rounded-lg text-theme-text-muted hover:text-theme-text cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-theme-surface-subtle p-3.5 rounded-xl border border-theme-border">
            <div>
              <span className="text-[10px] font-mono uppercase text-theme-text-muted block">Elaborado / Autor</span>
              <span className="font-semibold text-theme-text">{revision.authorName || '—'}</span>
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-theme-text-muted block">Revisado por</span>
              <span className="font-semibold text-theme-text">{revision.reviewedBy || '—'}</span>
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-theme-text-muted block">Aprobado por</span>
              <span className="font-semibold text-theme-text">
                {revision.approvedBy
                  ? `${revision.approvedBy}${
                      revision.approvedAt ? ` (${new Date(revision.approvedAt).toLocaleDateString('es-AR')})` : ''
                    }`
                  : 'Pendiente'}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-theme-text-muted block">Vigencia</span>
              <span className="font-semibold text-theme-text">{revision.effectiveDate || '—'}</span>
            </div>
            <div className="sm:col-span-2">
              <span className="text-[10px] font-mono uppercase text-theme-text-muted block">Motivo del cambio</span>
              <span className="text-theme-text">{revision.changeReason || 'Sin detalle registrado.'}</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-mono font-bold uppercase text-theme-text-muted">
              Unidades en esta versión ({snapshotNodes.length})
            </div>
            {snapshotNodes.length === 0 ? (
              <p className="text-xs text-theme-text-muted italic">Esta revisión no contiene unidades.</p>
            ) : (
              <div className="divide-y divide-theme-border rounded-xl border border-theme-border overflow-hidden">
                {snapshotNodes.map((n) => {
                  const parent = n.parentId ? byId.get(n.parentId) : null;
                  return (
                    <div key={n.id} className="px-3 py-2 bg-theme-surface-subtle/60 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-theme-text flex items-center gap-1.5">
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-theme-surface border border-theme-border text-theme-accent">
                            {n.code}
                          </span>
                          <span className="truncate">{n.name}</span>
                          {n.isStaff && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] text-purple-400 font-mono">
                              <ShieldCheck className="w-3 h-3" /> Staff
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-theme-text-muted truncate">
                          {n.holderName || 'Sin titular'}
                          {n.roleTitle ? ` · ${n.roleTitle}` : ''}
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-theme-text-muted shrink-0">
                        {parent ? `↳ ${parent.code}` : 'Raíz'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-theme-border bg-theme-surface-subtle flex flex-wrap items-center justify-between gap-2">
          {canRestore ? (
            confirmRestore ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-amber-300 font-medium">
                  ¿Restaurar como nuevo borrador? Se conservará el historial actual.
                </span>
                <button
                  type="button"
                  disabled={isRestoring}
                  onClick={() => void handleConfirm()}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:brightness-110 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isRestoring ? 'Restaurando...' : 'Confirmar restauración'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRestore(false)}
                  className="px-3 py-1.5 rounded-xl bg-theme-surface border border-theme-border text-xs text-theme-text cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmRestore(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 border border-amber-500/30 text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restaurar esta versión</span>
              </button>
            )
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-theme-surface border border-theme-border text-xs font-semibold text-theme-text cursor-pointer ml-auto"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
