import React, { useState, useRef, useEffect } from 'react';
import { ProcessGroupSummary } from '../../types/project';
import { StorageService } from '../../services/storageService';
import { useUiStore } from '../../store/useUiStore';
import { useAuthStore } from '../../store/useAuthStore';
import { PermissionService } from '../../services/permissionService';
import {
  FolderOpen,
  Copy,
  Trash2,
  Clock,
  Layers,
  ShieldCheck,
  Calendar,
  User,
  Users,
  Pencil,
  HardDrive,
  ChevronDown,
  Sparkles,
  GitCommit,
  MoreHorizontal,
  Link2
} from 'lucide-react';

interface ProjectCardProps {
  group: ProcessGroupSummary;
  activeFileName?: string | null;
  onOpen: (fileName: string) => void;
  onDuplicate: (fileName: string) => void;
  onDelete: (fileName: string) => void;
  onManageParticipants?: (group: ProcessGroupSummary) => void;
  onEditMetadata?: (group: ProcessGroupSummary) => void;
  onShareLink?: (group: ProcessGroupSummary) => void;
}

export const ProjectCard: React.FC<ProjectCardProps> = ({
  group,
  activeFileName,
  onOpen,
  onDuplicate,
  onDelete,
  onManageParticipants,
  onEditMetadata,
  onShareLink
}) => {
  const { showNotification } = useUiStore();
  const { currentUser } = useAuthStore();
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  // Cierra el menú "⋯" al tocar fuera de él (PST-121)
  useEffect(() => {
    if (!isMoreOpen) return;
    const onDown = (e: PointerEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) setIsMoreOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMoreOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [isMoreOpen]);

  const latest = group.latestVersion;
  const isCurrentlyActive = group.versions.some(v => v.fileName === activeFileName);

  const permission = PermissionService.getUserPermissionForProject(currentUser, latest.fileName, group);
  const canManageParticipants = PermissionService.canUserManageProjectParticipants(currentUser, group);
  const canEdit = !currentUser || currentUser.role === 'ADMIN' || permission === 'EDITOR' || canManageParticipants;

  const formattedLatestDate = new Date(latest.updatedAt).toLocaleDateString('es-AR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const handleDownloadBackup = async (e: React.MouseEvent, fileName: string) => {
    e.stopPropagation();
    const fullProj = await StorageService.loadProject(fileName);
    if (fullProj) {
      StorageService.exportProjectToJsonFile(fullProj);
      showNotification('Respaldo JSON descargado a tu equipo', 'info');
    }
  };

  return (
    <div
      className={`group relative rounded-2xl bg-theme-surface border transition-all duration-300 p-4 sm:p-5 flex flex-col justify-between shadow-xl ${
        isCurrentlyActive
          ? 'border-theme-accent ring-2 ring-theme-accent/25 shadow-2xl'
          : 'border-theme-border hover:border-theme-accent/60 hover:shadow-2xl'
      }`}
    >
      {/* Top Badges & Process Identity */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
            <span className="text-[10px] font-mono font-bold text-theme-accent bg-theme-surface-subtle px-2 py-0.5 rounded-lg border border-theme-border">
              {group.documentCode}
            </span>
            <span className="text-[10px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-lg border border-emerald-500/30 flex items-center space-x-1">
              <Sparkles className="w-2.5 h-2.5" />
              <span>v{latest.version} (Última)</span>
            </span>
            {permission && (
              <span
                className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg border ${
                  permission === 'READ_ONLY'
                    ? 'text-sky-400 bg-sky-500/10 border-sky-500/30'
                    : permission === 'COMMENTS'
                    ? 'text-amber-400 bg-amber-500/10 border-amber-500/30'
                    : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30'
                }`}
              >
                {permission === 'READ_ONLY' && '👁️ Solo Lectura'}
                {permission === 'COMMENTS' && '💬 Comentarios'}
                {permission === 'EDITOR' && '✏️ Editor'}
              </span>
            )}
            {group.versionCount > 1 && (
              <span className="text-[10px] font-mono text-theme-text-muted bg-theme-surface-subtle px-1.5 py-0.5 rounded-lg border border-theme-border">
                {group.versionCount} versiones
              </span>
            )}
          </div>

          <button
            onClick={(e) => handleDownloadBackup(e, latest.fileName)}
            title="Descargar respaldo JSON"
            className="flex items-center space-x-1 text-[10px] font-mono text-theme-text-muted hover:text-theme-accent truncate max-w-[130px] transition-colors"
          >
            <HardDrive className="w-3 h-3 shrink-0" />
            <span className="truncate">{latest.fileName}</span>
          </button>
        </div>

        <div className="flex items-start justify-between gap-1 mb-2">
          <h3 onClick={() => onOpen(latest.fileName)} title={`Abrir proyecto ${group.documentTitle}`} className="text-base font-bold text-theme-text hover:text-theme-accent hover:underline transition-colors line-clamp-2 leading-snug flex-1 cursor-pointer">
            {group.documentTitle}
          </h3>
          {canManageParticipants && onEditMetadata && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEditMetadata(group);
              }}
              title="Editar ficha y metadatos del proyecto"
              className="p-1 rounded-lg text-theme-text-muted hover:text-amber-400 hover:bg-theme-surface-subtle transition-colors shrink-0 opacity-70 group-hover:opacity-100"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="space-y-1 text-xs text-theme-text-muted">
          <div className="flex items-center truncate">
            <User className="w-3.5 h-3.5 mr-1.5 text-theme-text-muted shrink-0" />
            <span className="truncate">{group.authorName}</span>
          </div>
          <div className="text-[11px] text-theme-text-muted truncate pl-5">
            {group.organizationUnit}
          </div>
        </div>
      </div>

      {/* Metrics of the Latest Version */}
      <div className="my-4 pt-3 border-t border-theme-border grid grid-cols-3 gap-2 text-center">
        <div className="bg-theme-surface-subtle p-2 rounded-xl border border-theme-border">
          <div className="flex items-center justify-center text-theme-text-muted mb-0.5">
            <Layers className="w-3 h-3 mr-1" />
            <span className="text-[10px]">Nodos</span>
          </div>
          <span className="text-xs font-bold text-theme-text font-mono">
            {latest.nodeCount}
          </span>
        </div>

        <div className="bg-theme-surface-subtle p-2 rounded-xl border border-theme-border">
          <div className="flex items-center justify-center text-[#F59E0B] mb-0.5">
            <Clock className="w-3 h-3 mr-1" />
            <span className="text-[10px]">Lead Time</span>
          </div>
          <span className="text-xs font-bold text-[#F59E0B] font-mono">
            {latest.totalLeadTimeBusinessDays > 0 ? `${latest.totalLeadTimeBusinessDays}d háb.` : `${latest.totalLeadTimeHours}h`}
          </span>
        </div>

        <div className="bg-theme-surface-subtle p-2 rounded-xl border border-theme-border">
          <div className="flex items-center justify-center text-[#10B981] mb-0.5">
            <ShieldCheck className="w-3 h-3 mr-1" />
            <span className="text-[10px]">ISO 9001:{latest.iso9001Edition === '2026' ? '2026' : '2015'}</span>
          </div>
          <span className="text-xs font-bold text-[#10B981] font-mono">
            {latest.checkpointCount} QC / {latest.riskCount} Rsk
          </span>
        </div>
      </div>

      {/* Version History Accordion if multiple versions exist */}
      {group.versionCount > 1 && (
        <div className="mb-3 border border-theme-border/70 rounded-xl overflow-hidden bg-theme-surface-subtle/50">
          <button
            onClick={() => setIsHistoryOpen(!isHistoryOpen)}
            className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-theme-text-muted hover:text-theme-text hover:bg-theme-surface-subtle transition-colors"
          >
            <div className="flex items-center space-x-1.5">
              <GitCommit className="w-3.5 h-3.5 text-theme-accent" />
              <span>Historial de versiones y copias ({group.versionCount})</span>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isHistoryOpen ? 'rotate-180' : ''}`} />
          </button>

          {isHistoryOpen && (
            <div className="p-2 space-y-1.5 border-t border-theme-border/70 max-h-48 overflow-y-auto">
              {group.versions.map((ver, idx) => {
                const isLatest = idx === 0;
                const isVerActive = activeFileName === ver.fileName;
                const verDate = new Date(ver.updatedAt).toLocaleDateString('es-AR', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                });

                return (
                  <div
                    key={ver.fileName}
                    className={`flex items-center justify-between p-2 rounded-lg text-xs transition-colors ${
                      isVerActive
                        ? 'bg-theme-accent/15 border border-theme-accent/40'
                        : 'bg-theme-surface hover:bg-theme-surface-subtle border border-theme-border/50'
                    }`}
                  >
                    <div className="min-w-0 flex-1 pr-2">
                      <div className="flex items-center space-x-1.5 font-medium text-theme-text">
                        <span className="font-mono font-bold text-theme-accent">v{ver.version}</span>
                        {ver.status && ver.status !== 'DRAFT' && (
                          <span
                            className={`text-[9px] font-bold px-1 py-0.2 rounded border ${
                              ver.status === 'EFFECTIVE'
                                ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30'
                                : ver.status === 'APPROVED'
                                ? 'text-sky-300 bg-sky-500/15 border-sky-500/30'
                                : 'text-amber-300 bg-amber-500/15 border-amber-500/30'
                            }`}
                          >
                            {ver.status === 'EFFECTIVE' ? 'VIGENTE' : ver.status === 'APPROVED' ? 'APROBADO' : 'EN REVISIÓN'}
                          </span>
                        )}
                        {ver.isFrozenVersion ? (
                          <span className="text-[9px] font-bold text-sky-300 bg-sky-500/15 border border-sky-500/30 px-1 py-0.2 rounded">
                            CONGELADA
                          </span>
                        ) : ver.isWorkingDraft ? (
                          <span className="text-[9px] font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-1 py-0.2 rounded">
                            BORRADOR
                          </span>
                        ) : isLatest ? (
                          <span className="text-[9px] font-bold text-emerald-400 bg-emerald-500/10 px-1 py-0.2 rounded">
                            MÁS RECIENTE
                          </span>
                        ) : null}
                        <span className="text-[10px] text-theme-text-muted truncate">({verDate})</span>
                      </div>
                      <div className="text-[10px] text-theme-text-muted font-mono truncate" title={ver.fileName}>
                        {ver.fileName}
                      </div>
                    </div>

                    <div className="flex items-center space-x-1 shrink-0">
                      <button
                        onClick={(e) => handleDownloadBackup(e, ver.fileName)}
                        title="Descargar respaldo JSON"
                        className="p-1 rounded text-theme-text-muted hover:text-theme-accent hover:bg-theme-surface transition-colors"
                      >
                        <HardDrive className="w-3 h-3" />
                      </button>
                      {canEdit && (
                        <>
                          <button
                            onClick={() => onDuplicate(ver.fileName)}
                            title="Duplicar esta versión"
                            className="p-1 rounded text-theme-text-muted hover:text-theme-text hover:bg-theme-surface transition-colors"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => onDelete(ver.fileName)}
                            title="Eliminar este archivo"
                            className="p-1 rounded text-theme-text-muted hover:text-[#EF4444] hover:bg-[#EF4444]/15 transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => onOpen(ver.fileName)}
                        className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                          isLatest
                            ? 'bg-theme-accent text-white hover:bg-theme-accent-hover'
                            : 'bg-theme-surface-subtle text-theme-text hover:bg-theme-surface border border-theme-border'
                        }`}
                      >
                        Cargar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Móvil (PST-121): "Abrir" grande + menú "⋯" con las acciones secundarias */}
      <div className="md:hidden pt-3 border-t border-theme-border space-y-2">
        <div className="flex items-center text-xs text-theme-text-muted font-mono">
          <Calendar className="w-3.5 h-3.5 mr-1.5 text-theme-text-muted" />
          <span>{formattedLatestDate}</span>
        </div>
        <div className="flex items-stretch gap-2">
          <button
            onClick={() => onOpen(latest.fileName)}
            className="flex-1 min-h-12 flex items-center justify-center gap-2 px-4 rounded-xl bg-gradient-to-r from-theme-accent to-blue-600 text-white text-base font-bold shadow-md shadow-blue-500/20 active:scale-[0.98] transition-transform"
          >
            <FolderOpen className="w-5 h-5" />
            <span>{group.versionCount > 1 ? 'Abrir última versión' : 'Abrir'}</span>
          </button>
          <div ref={moreMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setIsMoreOpen((v) => !v)}
              aria-label="Más acciones del proyecto"
              aria-haspopup="menu"
              aria-expanded={isMoreOpen}
              className="h-12 w-12 flex items-center justify-center rounded-xl bg-theme-surface-subtle border border-theme-border text-theme-text"
            >
              <MoreHorizontal className="w-6 h-6" />
            </button>
            {isMoreOpen && (
              <div
                role="menu"
                style={{ backgroundColor: 'var(--theme-surface)' }}
                className="absolute right-0 bottom-full mb-2 w-64 max-w-[calc(100vw-2rem)] z-30 rounded-2xl border border-theme-border shadow-2xl p-1.5"
              >
                {[
                  { key: 'backup', show: true, label: 'Descargar respaldo JSON', icon: HardDrive, run: (e: React.MouseEvent) => handleDownloadBackup(e, latest.fileName) },
                  { key: 'duplicate', show: canEdit, label: 'Duplicar proyecto', icon: Copy, run: () => onDuplicate(latest.fileName) },
                  { key: 'edit', show: canManageParticipants && !!onEditMetadata, label: 'Editar ficha del proyecto', icon: Pencil, run: () => onEditMetadata?.(group) },
                  { key: 'participants', show: canManageParticipants && !!onManageParticipants, label: 'Participantes y permisos', icon: Users, run: () => onManageParticipants?.(group) },
                  { key: 'share', show: canManageParticipants && !!onShareLink, label: 'Compartir link de visualización', icon: Link2, run: () => onShareLink?.(group) },
                  { key: 'delete', show: canEdit, label: 'Eliminar proyecto', icon: Trash2, danger: true, run: () => onDelete(latest.fileName) }
                ]
                  .filter((a) => a.show)
                  .map((a) => {
                    const Icon = a.icon;
                    return (
                      <button
                        key={a.key}
                        role="menuitem"
                        type="button"
                        onClick={(e) => {
                          setIsMoreOpen(false);
                          a.run(e);
                        }}
                        className={`w-full min-h-12 flex items-center gap-3 px-3 rounded-xl text-left text-sm font-semibold hover:bg-theme-surface-subtle ${
                          a.danger ? 'text-red-400' : 'text-theme-text'
                        }`}
                      >
                        <Icon className="w-5 h-5 shrink-0" />
                        <span>{a.label}</span>
                      </button>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer & Primary Actions (tablet y escritorio, sin cambios) */}
      <div className="hidden md:flex pt-2 border-t border-theme-border items-center justify-between">
        <div className="flex items-center text-[10px] text-theme-text-muted font-mono">
          <Calendar className="w-3 h-3 mr-1 text-theme-text-muted" />
          <span>{formattedLatestDate}</span>
        </div>

        <div className="flex items-center space-x-1.5">
          <button
            onClick={(e) => handleDownloadBackup(e, latest.fileName)}
            title="Descargar respaldo JSON"
            className="p-1.5 rounded-lg bg-theme-surface-subtle hover:bg-theme-surface border border-theme-border text-theme-text-muted hover:text-theme-accent transition-colors"
          >
            <HardDrive className="w-3.5 h-3.5" />
          </button>
          {canEdit && (
            <>
              <button
                onClick={() => onDuplicate(latest.fileName)}
                title="Duplicar proyecto"
                className="p-1.5 rounded-lg bg-theme-surface-subtle hover:bg-theme-surface border border-theme-border text-theme-text transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onDelete(latest.fileName)}
                title="Eliminar proyecto"
                className="p-1.5 rounded-lg bg-theme-surface-subtle hover:bg-[#EF4444]/15 border border-theme-border text-theme-text-muted hover:text-[#EF4444] transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          {canManageParticipants && onEditMetadata && (
            <button
              onClick={() => onEditMetadata(group)}
              title="Editar ficha y metadatos del proyecto"
              className="p-1.5 rounded-lg bg-theme-surface-subtle hover:bg-theme-surface border border-theme-border text-theme-text-muted hover:text-amber-400 transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
          {canManageParticipants && onManageParticipants && (
            <button
              onClick={() => onManageParticipants(group)}
              title="Gestionar participantes y permisos del proyecto"
              className="p-1.5 rounded-lg bg-theme-surface-subtle hover:bg-theme-accent/20 border border-theme-border text-theme-text-muted hover:text-theme-accent transition-colors"
            >
              <Users className="w-3.5 h-3.5 text-theme-accent" />
            </button>
          )}
          {canManageParticipants && onShareLink && (
            <button
              onClick={() => onShareLink(group)}
              title="Compartir link de visualización"
              aria-label="Compartir link de visualización"
              className="p-1.5 rounded-lg bg-theme-surface-subtle hover:bg-sky-500/20 border border-theme-border text-theme-text-muted hover:text-sky-400 transition-colors"
            >
              <Link2 className="w-3.5 h-3.5 text-sky-400" />
            </button>
          )}
          <button
            onClick={() => onOpen(latest.fileName)}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-theme-accent to-blue-600 hover:brightness-110 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all hover:scale-105"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>{group.versionCount > 1 ? 'Abrir Última Versión' : 'Abrir'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
