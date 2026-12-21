import React, { useEffect, useRef, useState } from 'react';
import { useProjectStore } from '../../store/useProjectStore';
import { useUiStore } from '../../store/useUiStore';
import {
  bumpVersion,
  generateRevisionFilename,
  validateRevisionReason
} from '../../services/processVersionManager';
import {
  GitCommit,
  FileCode2,
  X,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

interface NewRevisionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export interface NewRevisionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  documentTitle: string;
  currentVersion: string;
  isSaving: boolean;
  onSaveRevision: (options: {
    bumpType: 'minor' | 'patch' | 'major';
    changeDescription: string;
  }) => Promise<string | null>;
  onSaved?: (fileName: string) => void;
  onSaveFailed?: () => void;
}

export const NewRevisionDialog: React.FC<NewRevisionDialogProps> = ({
  isOpen,
  onClose,
  documentTitle,
  currentVersion,
  isSaving,
  onSaveRevision,
  onSaved,
  onSaveFailed
}) => {
  const [bumpType, setBumpType] = useState<'minor' | 'patch' | 'major'>('minor');
  const [changeDescription, setChangeDescription] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const reasonInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        setChangeDescription('');
        setReasonError(null);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) return null;

  const normalizedVersion = currentVersion || '1.0';
  const nextVersion = bumpVersion(normalizedVersion, bumpType);
  const previewFilename = generateRevisionFilename(documentTitle, nextVersion);

  const handleClose = () => {
    setChangeDescription('');
    setReasonError(null);
    onClose();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateRevisionReason(changeDescription);
    if (!validation.valid) {
      setReasonError(validation.error);
      reasonInputRef.current?.focus();
      return;
    }

    const fileName = await onSaveRevision({
      bumpType,
      changeDescription: validation.trimmed
    });

    if (fileName) {
      onSaved?.(fileName);
      handleClose();
    } else {
      onSaveFailed?.();
    }
  };

  return (
    <div className="ps-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div role="dialog" aria-modal="true" aria-label="Guardar nueva versión" className="ps-modal-panel ps-touch relative w-full max-w-lg rounded-2xl bg-theme-surface border border-theme-border p-6 max-md:p-0 shadow-2xl space-y-6 max-md:space-y-0">
        {/* Header */}
        <div className="ps-modal-header flex items-center justify-between border-b border-theme-border pb-4 max-md:px-4 max-md:pb-3">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-theme-accent/15 text-theme-accent border border-theme-accent/30">
              <GitCommit className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-theme-text">
                Guardar Nueva Versión
              </h2>
              <p className="text-xs text-theme-text-muted">
                Genera una versión inmutable del proceso y registra el motivo en el control de cambios.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar"
            className="p-1 rounded-lg hover:bg-theme-surface-subtle text-theme-text-muted hover:text-theme-text transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleSave} className="ps-modal-body space-y-4 max-md:px-4 max-md:pt-4 [--ps-modal-pad:1rem]">
          {/* Version Increment */}
          <div>
            <label className="block text-xs font-semibold text-theme-text mb-2">
              Tipo de Incremento de Versión
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setBumpType('minor')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  bumpType === 'minor'
                    ? 'border-theme-accent bg-theme-accent/10 ring-1 ring-theme-accent text-theme-text'
                    : 'border-theme-border bg-theme-surface-subtle hover:bg-theme-surface text-theme-text-muted'
                }`}
              >
                <div className="text-xs font-bold flex items-center justify-between">
                  <span>Menor (+0.1)</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-theme-surface border border-theme-border">
                    v{bumpVersion(normalizedVersion, 'minor')}
                  </span>
                </div>
                <div className="text-[10px] mt-1 text-theme-text-muted">Edición de flujo estándar</div>
              </button>

              <button
                type="button"
                onClick={() => setBumpType('patch')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  bumpType === 'patch'
                    ? 'border-theme-accent bg-theme-accent/10 ring-1 ring-theme-accent text-theme-text'
                    : 'border-theme-border bg-theme-surface-subtle hover:bg-theme-surface text-theme-text-muted'
                }`}
              >
                <div className="text-xs font-bold flex items-center justify-between">
                  <span>Parche (+0.0.1)</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-theme-surface border border-theme-border">
                    v{bumpVersion(normalizedVersion, 'patch')}
                  </span>
                </div>
                <div className="text-[10px] mt-1 text-theme-text-muted">Ajuste menor / texto</div>
              </button>

              <button
                type="button"
                onClick={() => setBumpType('major')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  bumpType === 'major'
                    ? 'border-theme-accent bg-theme-accent/10 ring-1 ring-theme-accent text-theme-text'
                    : 'border-theme-border bg-theme-surface-subtle hover:bg-theme-surface text-theme-text-muted'
                }`}
              >
                <div className="text-xs font-bold flex items-center justify-between">
                  <span>Mayor (+1.0)</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-theme-surface border border-theme-border">
                    v{bumpVersion(normalizedVersion, 'major')}
                  </span>
                </div>
                <div className="text-[10px] mt-1 text-theme-text-muted">Reestructuración total</div>
              </button>
            </div>
          </div>

          {/* Mandatory Change Reason */}
          <div>
            <label htmlFor="revision-change-reason" className="block text-xs font-semibold text-theme-text mb-1">
              Motivo del cambio (Control de Cambios) *
            </label>
            <input
              ref={reasonInputRef}
              id="revision-change-reason"
              type="text"
              required
              aria-invalid={Boolean(reasonError)}
              aria-describedby={reasonError ? 'revision-change-reason-error' : undefined}
              value={changeDescription}
              onChange={(e) => {
                setChangeDescription(e.target.value);
                if (reasonError && e.target.value.trim()) {
                  setReasonError(null);
                }
              }}
              placeholder="Describí brevemente qué cambió en esta versión..."
              className={`w-full px-3 py-2 rounded-xl bg-theme-surface-subtle border text-xs text-theme-text focus:outline-none focus:ring-2 ${
                reasonError
                  ? 'border-red-500 focus:ring-red-500/40'
                  : 'border-theme-border focus:ring-theme-accent'
              }`}
            />
            <div className="min-h-[18px] mt-1">
              {reasonError && (
                <p id="revision-change-reason-error" role="alert" className="text-[11px] text-red-400 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{reasonError}</span>
                </p>
              )}
            </div>
          </div>

          {/* Live File Preview */}
          <div className="p-3 rounded-xl bg-theme-surface-subtle border border-theme-border space-y-1.5">
            <div className="flex items-center space-x-1.5 text-[11px] font-semibold text-theme-text">
              <FileCode2 className="w-3.5 h-3.5 text-theme-accent" />
              <span>Identificador de la nueva versión:</span>
            </div>
            <div className="font-mono text-xs text-theme-accent break-all bg-theme-surface p-2 rounded-lg border border-theme-border">
              {previewFilename}
            </div>
            <div className="text-[10px] text-theme-text-muted flex items-center space-x-1">
              <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
              <span>La versión anterior se conserva intacta en el historial del proceso.</span>
            </div>
          </div>

          {/* Actions */}
          <div className="ps-modal-footer flex items-center justify-end space-x-3 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl border border-theme-border text-xs font-semibold text-theme-text hover:bg-theme-surface-subtle transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center space-x-2 px-5 py-2 rounded-xl bg-theme-accent hover:bg-theme-accent-hover text-white text-xs font-bold shadow-lg transition-all disabled:opacity-60"
            >
              <GitCommit className="w-4 h-4" />
              <span>{isSaving ? 'Guardando...' : 'Guardar Nueva Versión'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const NewRevisionModal: React.FC<NewRevisionModalProps> = ({ isOpen, onClose }) => {
  const { currentProject, saveProjectAsNewRevision, isSaving } = useProjectStore();
  const { showNotification } = useUiStore();

  if (!isOpen || !currentProject) return null;

  return (
    <NewRevisionDialog
      isOpen={isOpen}
      onClose={onClose}
      documentTitle={currentProject.documentControl.documentTitle}
      currentVersion={currentProject.documentControl.version || '1.0'}
      isSaving={isSaving}
      onSaveRevision={(options) => saveProjectAsNewRevision(options)}
      onSaved={(fileName) => showNotification(`Nueva versión guardada: ${fileName}`, 'success')}
      onSaveFailed={() => showNotification('No se pudo guardar la nueva versión.', 'error')}
    />
  );
};
