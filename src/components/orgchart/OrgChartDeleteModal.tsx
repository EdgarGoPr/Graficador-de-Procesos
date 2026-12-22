import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import {
  canBeParentUnit,
  formatParentOptionLabel,
  getDescendantIds,
  getDefaultOrgDeleteMode
} from '../../services/orgChartLayout';
import type { OrgChartNode } from '../../types/orgChart';

interface OrgChartDeleteModalProps {
  isOpen: boolean;
  unit: OrgChartNode | null;
  allNodes: OrgChartNode[];
  onClose: () => void;
  onConfirmDelete: (mode: 'subtree' | 'reassign', reassignParentId: string | null) => void;
}

export const OrgChartDeleteModal: React.FC<OrgChartDeleteModalProps> = ({
  isOpen,
  unit,
  allNodes,
  onClose,
  onConfirmDelete
}) => {
  const [mode, setMode] = useState<'subtree' | 'reassign'>('subtree');
  const [reassignTargetId, setReassignTargetId] = useState<string>('');
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);

  const descendants = useMemo(() => {
    if (!unit) return new Set<string>();
    return getDescendantIds(allNodes, unit.id);
  }, [allNodes, unit]);

  const directChildrenCount = useMemo(() => {
    if (!unit) return 0;
    return allNodes.filter((n) => n.parentId === unit.id).length;
  }, [allNodes, unit]);

  const validTargets = useMemo(() => {
    if (!unit) return [];
    return allNodes.filter(
      (n) => n.id !== unit.id && !descendants.has(n.id) && canBeParentUnit(n)
    );
  }, [allNodes, unit, descendants]);

  useEffect(() => {
    if (!isOpen || !unit) return;
    setMode(getDefaultOrgDeleteMode(descendants.size > 0));
    setReassignTargetId(unit.parentId || '');
    const t = setTimeout(() => cancelBtnRef.current?.focus(), 20);
    return () => clearTimeout(t);
  }, [isOpen, unit, descendants.size]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen || !unit) return null;

  const hasDependents = descendants.size > 0;
  const totalBranchCount = 1 + descendants.size;

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (hasDependents && mode === 'reassign') {
      onConfirmDelete('reassign', reassignTargetId || null);
    } else {
      onConfirmDelete('subtree', null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm ps-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="org-delete-modal-title"
        className="bg-theme-surface border border-theme-border rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col ps-modal-panel"
      >
        <div className="px-5 py-4 border-b border-theme-border bg-theme-surface-subtle flex items-center justify-between ps-modal-header">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h2 id="org-delete-modal-title" className="text-sm font-bold text-theme-text">
              Confirmar eliminación de unidad
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar confirmación"
            className="p-1.5 min-h-10 min-w-10 flex items-center justify-center rounded-lg text-theme-text-muted hover:text-theme-text cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleConfirm}>
          <div className="p-5 space-y-4 text-xs ps-modal-body">
            <p className="text-theme-text leading-relaxed">
              ¿Querés eliminar la unidad{' '}
              <span className="font-mono font-bold text-theme-accent">{unit.code || 'Sin código'}</span> —{' '}
              <strong>«{unit.name || 'Sin nombre'}»</strong>?
            </p>

            {hasDependents ? (
              <div className="space-y-3 p-3.5 rounded-xl bg-theme-surface-subtle border border-theme-border">
                <p className="text-[11px] font-bold text-amber-400">
                  Esta unidad tiene {descendants.size} {descendants.size === 1 ? 'unidad dependiente' : 'unidades dependientes'} ({directChildrenCount} directa{directChildrenCount === 1 ? '' : 's'}). Elegí qué hacer:
                </p>

                <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-theme-border bg-theme-surface cursor-pointer">
                  <input
                    type="radio"
                    name="deleteMode"
                    checked={mode === 'subtree'}
                    onChange={() => setMode('subtree')}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-bold text-theme-text">
                      Eliminar toda la rama ({totalBranchCount} unidades en total)
                    </div>
                    <div className="text-[11px] text-theme-text-muted">
                      Borra esta unidad y todas las que dependen de ella. Podés deshacer con Ctrl+Z.
                    </div>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-theme-border bg-theme-surface cursor-pointer">
                  <input
                    type="radio"
                    name="deleteMode"
                    checked={mode === 'reassign'}
                    onChange={() => setMode('reassign')}
                    className="mt-0.5"
                  />
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="font-bold text-theme-text">
                      Reasignar dependientes a otra unidad
                    </div>
                    <div className="text-[11px] text-theme-text-muted">
                      Solo se elimina «{unit.name || unit.code}» y sus {directChildrenCount} dependiente(s) directos pasan al superior elegido:
                    </div>
                    {mode === 'reassign' && (
                      <select
                        aria-label="Nueva unidad superior para dependientes"
                        value={reassignTargetId}
                        onChange={(e) => setReassignTargetId(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg bg-theme-surface-subtle border border-theme-border text-xs text-theme-text"
                      >
                        <option value="">(Nivel raíz / sin superior)</option>
                        {validTargets.map((target) => (
                          <option key={target.id} value={target.id}>
                            {formatParentOptionLabel(target)}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </label>
              </div>
            ) : (
              <p className="text-[11px] text-theme-text-muted">
                Esta unidad no tiene dependientes. Podrás revertir esta acción con Deshacer (Ctrl+Z).
              </p>
            )}
          </div>

          <div className="px-5 py-3.5 border-t border-theme-border bg-theme-surface-subtle flex items-center justify-end gap-2 ps-modal-footer">
            <button
              ref={cancelBtnRef}
              type="button"
              onClick={onClose}
              className="px-4 py-2 min-h-10 rounded-xl bg-theme-surface hover:bg-theme-surface-hover text-theme-text border border-theme-border text-xs font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 min-h-10 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {hasDependents && mode === 'subtree'
                  ? `Eliminar ${totalBranchCount} unidades`
                  : 'Confirmar eliminación'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
