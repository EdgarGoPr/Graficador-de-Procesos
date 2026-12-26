import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Clock,
  Copy,
  Eye,
  Link2,
  Loader2,
  Lock,
  RefreshCw,
  ShieldAlert,
  Trash2,
  X
} from 'lucide-react';
import {
  ShareLinkService,
  type FrozenVersionOption,
  type ShareExpiryDays,
  type ShareLinkSummary,
  type ShareMode
} from '../../services/shareLinkService';
import { apiErrorMessage } from '../../services/apiClient';
import { formatListDateShort } from '../../utils/dashboardListView';

export interface ProjectForShare {
  fileName: string;
  documentTitle?: string;
  documentCode?: string;
}

interface ShareProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectForShare | null;
}

const EXPIRY_OPTIONS: Array<{ value: ShareExpiryDays; label: string }> = [
  { value: 7, label: '7 días' },
  { value: 30, label: '30 días' },
  { value: 90, label: '90 días' },
  { value: null, label: 'Sin vencimiento' }
];

function formatExpiryLabel(expiresAt: string | null): string {
  if (!expiresAt) return 'Sin vencimiento';
  return formatListDateShort(expiresAt);
}

function renderLinkStatusBadge(status: ShareLinkSummary['status']) {
  if (status === 'ACTIVE') {
    return (
      <span className="px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 border-emerald-500/30">
        Activo
      </span>
    );
  }
  if (status === 'REVOKED') {
    return (
      <span className="px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold text-rose-700 dark:text-rose-300 bg-rose-500/15 border-rose-500/30">
        Revocado
      </span>
    );
  }
  if (status === 'EXPIRED') {
    return (
      <span className="px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold text-amber-700 dark:text-amber-300 bg-amber-500/15 border-amber-500/30">
        Vencido
      </span>
    );
  }
  return (
    <span className="px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300 bg-slate-500/15 border-slate-500/30">
      No disponible
    </span>
  );
}

export const ShareProjectModal: React.FC<ShareProjectModalProps> = ({ isOpen, onClose, project }) => {
  const [links, setLinks] = useState<ShareLinkSummary[]>([]);
  const [frozenVersions, setFrozenVersions] = useState<FrozenVersionOption[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [shareMode, setShareMode] = useState<ShareMode>('CURRENT');
  const [selectedFrozenFile, setSelectedFrozenFile] = useState<string>('');
  const [expiresInDays, setExpiresInDays] = useState<ShareExpiryDays>(30);

  const [createdLink, setCreatedLink] = useState<{ id: string; url: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const loadLinks = useCallback(async () => {
    if (!project) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await ShareLinkService.listLinks(project.fileName);
      setLinks(res.links || []);
      const frozen = res.frozenVersions || [];
      setFrozenVersions(frozen);
      if (frozen.length > 0) {
        setShareMode('FROZEN');
        setSelectedFrozenFile(frozen[0].fileName);
      } else {
        setShareMode('CURRENT');
        setSelectedFrozenFile('');
      }
    } catch (err) {
      setErrorMsg(apiErrorMessage(err, 'No se pudieron cargar los links compartidos.'));
    } finally {
      setIsLoading(false);
    }
  }, [project]);

  useEffect(() => {
    if (!isOpen || !project) return;
    setCreatedLink(null);
    setCopied(false);
    setExpiresInDays(30);
    void loadLinks();
  }, [isOpen, project, loadLinks]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const canCreate = useMemo(() => {
    if (isCreating || isLoading) return false;
    if (shareMode === 'FROZEN') return Boolean(selectedFrozenFile);
    return true;
  }, [isCreating, isLoading, shareMode, selectedFrozenFile]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !canCreate) return;
    setIsCreating(true);
    setErrorMsg(null);
    setCopied(false);
    try {
      const res = await ShareLinkService.createLink(project.fileName, {
        shareMode,
        ...(shareMode === 'FROZEN' ? { targetFileName: selectedFrozenFile } : {}),
        expiresInDays
      });
      const fullUrl = `${window.location.origin}${res.sharePath}`;
      setCreatedLink({ id: res.link.id, url: fullUrl });
      setLinks((prev) => [res.link, ...prev]);
    } catch (err) {
      setErrorMsg(apiErrorMessage(err, 'No se pudo generar el link de visualización.'));
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopy = async () => {
    if (!createdLink) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(createdLink.url);
      } else {
        const ta = document.createElement('textarea');
        ta.value = createdLink.url;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setErrorMsg('No se pudo copiar automáticamente. Seleccioná y copiá el link manualmente.');
    }
  };

  const handleRevoke = async (linkId: string) => {
    if (!project) return;
    setRevokingId(linkId);
    setErrorMsg(null);
    try {
      const res = await ShareLinkService.revokeLink(project.fileName, linkId);
      setLinks((prev) =>
        prev.map((item) =>
          item.id === linkId ? { ...item, status: 'REVOKED', revokedAt: res.revokedAt } : item
        )
      );
      if (createdLink?.id === linkId) {
        setCreatedLink(null);
      }
    } catch (err) {
      setErrorMsg(apiErrorMessage(err, 'No se pudo revocar el link.'));
    } finally {
      setRevokingId(null);
    }
  };

  if (!isOpen || !project) return null;

  const modalContent = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-project-modal-title"
        onClick={(e) => e.stopPropagation()}
        style={{ backgroundColor: 'var(--theme-surface)' }}
        className="w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-2xl border border-theme-border shadow-2xl overflow-hidden text-theme-text"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-theme-border flex items-center justify-between gap-3 shrink-0 bg-theme-surface-subtle/60">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-theme-accent shrink-0">
              <Link2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 id="share-project-modal-title" className="text-sm sm:text-base font-bold text-theme-text truncate">
                Compartir link de visualización
              </h2>
              <p className="text-[11px] font-mono text-theme-text-muted truncate">
                {project.documentCode ? `${project.documentCode} · ` : ''}
                {project.documentTitle || project.fileName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="p-2 rounded-lg text-theme-text-muted hover:text-theme-text hover:bg-theme-surface transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Newly Created Link (shown ONCE) */}
          {createdLink && (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/35 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <Eye className="w-4 h-4 shrink-0" />
                <span>Link creado — copialo ahora</span>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={createdLink.url}
                  onFocus={(e) => e.currentTarget.select()}
                  aria-label="Link compartido generado"
                  className="flex-1 px-3 py-2 rounded-lg bg-theme-surface border border-theme-border text-xs font-mono text-theme-text select-all"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? '¡Copiado!' : 'Copiar link'}</span>
                </button>
              </div>
              <p className="text-[11px] font-semibold text-theme-text">
                Cualquier persona con este link puede ver el proyecto, sin iniciar sesión.
              </p>
              <p className="text-[11px] text-theme-text-muted">
                Por seguridad, el link completo se muestra una sola vez porque solo guardamos su hash. Si lo perdés, creá otro.
              </p>
            </div>
          )}

          {/* Create Form */}
          <form onSubmit={handleCreate} className="space-y-4 p-4 rounded-xl bg-theme-surface-subtle/60 border border-theme-border">
            <div className="space-y-2">
              <label className="block text-xs font-bold text-theme-text">Qué se comparte</label>

              {/* Option A: Frozen version */}
              <label
                className={`flex items-start gap-2.5 p-3 rounded-xl border transition-colors ${
                  frozenVersions.length === 0
                    ? 'opacity-55 cursor-not-allowed border-theme-border/60 bg-theme-surface/40'
                    : shareMode === 'FROZEN'
                      ? 'border-theme-accent bg-theme-accent/10 cursor-pointer'
                      : 'border-theme-border bg-theme-surface cursor-pointer hover:border-theme-accent/40'
                }`}
              >
                <input
                  type="radio"
                  name="shareMode"
                  value="FROZEN"
                  checked={shareMode === 'FROZEN'}
                  disabled={frozenVersions.length === 0}
                  onChange={() => setShareMode('FROZEN')}
                  className="mt-0.5 accent-sky-500"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="text-xs font-bold text-theme-text flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span>Una versión congelada</span>
                  </div>
                  <p className="text-[11px] text-theme-text-muted leading-snug">
                    Muestra siempre una foto fija de la versión elegida; no cambia si editás el borrador.
                  </p>
                  {frozenVersions.length > 0 ? (
                    shareMode === 'FROZEN' && (
                      <select
                        value={selectedFrozenFile}
                        onChange={(e) => setSelectedFrozenFile(e.target.value)}
                        aria-label="Seleccionar versión congelada"
                        className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-theme-surface border border-theme-border text-xs font-mono text-theme-text focus:outline-none focus:border-theme-accent"
                      >
                        {frozenVersions.map((v) => (
                          <option key={v.fileName} value={v.fileName}>
                            v{v.version} — Congelada ({v.updatedAt ? formatListDateShort(v.updatedAt) : '—'})
                          </option>
                        ))}
                      </select>
                    )
                  ) : (
                    <p className="text-[11px] text-amber-600 dark:text-amber-300">
                      Este proyecto todavía no tiene versiones congeladas guardadas.
                    </p>
                  )}
                </div>
              </label>

              {/* Option B: Always current content */}
              <label
                className={`flex items-start gap-2.5 p-3 rounded-xl border transition-colors cursor-pointer ${
                  shareMode === 'CURRENT'
                    ? 'border-theme-accent bg-theme-accent/10'
                    : 'border-theme-border bg-theme-surface hover:border-theme-accent/40'
                }`}
              >
                <input
                  type="radio"
                  name="shareMode"
                  value="CURRENT"
                  checked={shareMode === 'CURRENT'}
                  onChange={() => setShareMode('CURRENT')}
                  className="mt-0.5 accent-sky-500"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-xs font-bold text-theme-text flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Siempre el contenido actual</span>
                  </div>
                  <p className="text-[11px] text-theme-text-muted leading-snug">
                    Muestra automáticamente lo último guardado del proyecto, incluido el borrador.
                  </p>
                </div>
              </label>
            </div>

            {/* Expiry Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-theme-text">Vencimiento</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {EXPIRY_OPTIONS.map((opt) => {
                  const active = expiresInDays === opt.value;
                  return (
                    <button
                      key={String(opt.value)}
                      type="button"
                      onClick={() => setExpiresInDays(opt.value)}
                      aria-pressed={active}
                      className={`px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-theme-accent text-white border-theme-accent shadow-sm'
                          : 'bg-theme-surface text-theme-text-muted border-theme-border hover:text-theme-text'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
              <p className="text-[11px] text-theme-text-muted">
                Cualquier persona con este link puede ver el proyecto, sin iniciar sesión.
              </p>
              <button
                type="submit"
                disabled={!canCreate}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-theme-accent to-blue-600 hover:brightness-110 disabled:opacity-50 text-white text-xs font-bold shadow-md whitespace-nowrap cursor-pointer"
              >
                {isCreating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Link2 className="w-3.5 h-3.5" />}
                <span>Crear link de visualización</span>
              </button>
            </div>
          </form>

          {/* Existing Share Links */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider font-mono text-theme-text-muted">
                Links creados ({links.length})
              </h3>
              <button
                type="button"
                onClick={() => void loadLinks()}
                disabled={isLoading}
                className="inline-flex items-center gap-1 text-[11px] text-theme-text-muted hover:text-theme-text cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Actualizar</span>
              </button>
            </div>

            {isLoading ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-theme-text-muted">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Cargando links...</span>
              </div>
            ) : links.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-theme-border text-center text-xs text-theme-text-muted">
                Todavía no hay links compartidos para este proyecto.
              </div>
            ) : (
              <div className="space-y-2">
                {links.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl border border-theme-border bg-theme-surface-subtle/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center flex-wrap gap-1.5">
                        {renderLinkStatusBadge(item.status)}
                        <span className="text-xs font-bold text-theme-text">
                          {item.shareMode === 'FROZEN'
                            ? `Versión congelada v${item.targetVersion || '?'}`
                            : 'Siempre el contenido actual'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono text-theme-text-muted">
                        <span>Creado: {item.createdAt ? formatListDateShort(item.createdAt) : '—'}</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>Vence: {formatExpiryLabel(item.expiresAt)}</span>
                        </span>
                      </div>
                    </div>

                    {item.status === 'ACTIVE' && (
                      <button
                        type="button"
                        disabled={revokingId === item.id}
                        onClick={() => void handleRevoke(item.id)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 text-xs font-bold whitespace-nowrap cursor-pointer shrink-0 disabled:opacity-50"
                      >
                        {revokingId === item.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        <span>Revocar</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' && document.body
    ? createPortal(modalContent, document.body)
    : modalContent;
};
