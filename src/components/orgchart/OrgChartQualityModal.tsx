import React, { useEffect } from 'react';
import { AlertCircle, AlertTriangle, ArrowRight, CheckCircle2, Info, Sparkles, X } from 'lucide-react';
import type { OrgChartQualityReport, OrgQualityFinding } from '../../services/orgChartQuality';

interface OrgChartQualityModalProps {
  isOpen: boolean;
  report: OrgChartQualityReport | null;
  onClose: () => void;
  onSelectFindingNode: (nodeId: string) => void;
}

export const OrgChartQualityModal: React.FC<OrgChartQualityModalProps> = ({
  isOpen,
  report,
  onClose,
  onSelectFindingNode
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !report) return null;

  const { findings, counts } = report;

  const handleGo = (f: OrgQualityFinding) => {
    if (!f.nodeId) return;
    onSelectFindingNode(f.nodeId);
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md ps-modal-overlay"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Informe de calidad del organigrama"
        onClick={(e) => e.stopPropagation()}
        className="bg-theme-surface border border-theme-border rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[calc(100dvh-2rem)] ps-modal-panel ps-touch"
      >
        <div className="px-6 py-4 border-b border-theme-border bg-theme-surface-subtle flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-theme-text">Validación de Calidad del Organigrama</h2>
              <p className="text-xs text-theme-text-muted">
                Hacé clic en cualquier observación para ir directo al nodo correspondiente.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar informe de validación"
            className="p-2 rounded-lg text-theme-text-muted hover:text-theme-text cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30">
              <div className="text-lg font-mono font-extrabold text-rose-400">{counts.error}</div>
              <div className="text-[11px] text-theme-text-muted">Errores</div>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30">
              <div className="text-lg font-mono font-extrabold text-amber-400">{counts.warning}</div>
              <div className="text-[11px] text-theme-text-muted">Advertencias</div>
            </div>
            <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/30">
              <div className="text-lg font-mono font-extrabold text-sky-400">{counts.info}</div>
              <div className="text-[11px] text-theme-text-muted">Sugerencias</div>
            </div>
          </div>

          {findings.length === 0 ? (
            <div className="p-8 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
              <div className="text-sm font-bold text-theme-text">¡Organigrama consistente y completo!</div>
              <p className="text-xs text-theme-text-muted">
                No se detectaron titulares faltantes, dotaciones vacías, duplicados, errores de jerarquía ni problemas ortográficos frecuentes.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {findings.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  disabled={!f.nodeId}
                  onClick={() => handleGo(f)}
                  className="w-full text-left p-3 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface-hover border border-theme-border flex items-start justify-between gap-3 transition-colors cursor-pointer disabled:cursor-default"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {f.severity === 'error' ? (
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    ) : f.severity === 'warning' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    ) : (
                      <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-bold text-theme-text flex flex-wrap items-center gap-1.5">
                        {f.nodeCode && (
                          <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-theme-surface border border-theme-border text-theme-accent">
                            {f.nodeCode}
                          </span>
                        )}
                        <span>{f.title}</span>
                      </div>
                      <p className="text-[11px] text-theme-text-muted leading-snug">{f.detail}</p>
                    </div>
                  </div>
                  {f.nodeId && <ArrowRight className="w-4 h-4 text-theme-text-muted shrink-0 mt-1" />}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-theme-border bg-theme-surface-subtle flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 min-h-11 rounded-xl bg-theme-surface border border-theme-border text-xs font-semibold text-theme-text cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
