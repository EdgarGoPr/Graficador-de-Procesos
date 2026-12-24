import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  Copy,
  FolderOpen,
  GitCommit,
  HardDrive,
  MoreHorizontal,
  Pencil,
  Trash2,
  Users
} from 'lucide-react';
import type { ProcessGroupSummary, ProjectSummary } from '../../types/project';
import { StorageService } from '../../services/storageService';
import { PermissionService } from '../../services/permissionService';
import { useAuthStore } from '../../store/useAuthStore';
import { useUiStore } from '../../store/useUiStore';
import {
  formatLeadTimeCompact,
  formatListDateCompact,
  getAriaSortValue,
  sortProcessGroups,
  toggleSortState,
  type ProjectSortKey,
  type SortState
} from '../../utils/dashboardListView';

interface ProjectListViewProps {
  groups: ProcessGroupSummary[];
  activeFileName?: string | null;
  onOpen: (fileName: string) => void;
  onDuplicate: (fileName: string) => void;
  onDelete: (fileName: string) => void;
  onManageParticipants?: (group: ProcessGroupSummary) => void;
  onEditMetadata?: (group: ProcessGroupSummary) => void;
}

interface MenuCoords {
  groupKey: string;
  top: number;
  right: number;
  openUp: boolean;
}

function renderStatusBadge(summary: ProjectSummary) {
  if (summary.status && summary.status !== 'DRAFT') {
    const cls =
      summary.status === 'EFFECTIVE'
        ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 border-emerald-500/30'
        : summary.status === 'APPROVED'
          ? 'text-sky-700 dark:text-sky-300 bg-sky-500/15 border-sky-500/30'
          : 'text-amber-700 dark:text-amber-300 bg-amber-500/15 border-amber-500/30';
    const label =
      summary.status === 'EFFECTIVE'
        ? 'Vigente'
        : summary.status === 'APPROVED'
          ? 'Aprobado'
          : 'En Revisión';
    return (
      <span className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold whitespace-nowrap ${cls}`}>
        {label}
      </span>
    );
  }
  if (summary.isFrozenVersion) {
    return (
      <span className="px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold whitespace-nowrap text-sky-700 dark:text-sky-300 bg-sky-500/15 border-sky-500/30">
        Congelada
      </span>
    );
  }
  return (
    <span className="px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold whitespace-nowrap text-amber-700 dark:text-amber-300 bg-amber-500/15 border-amber-500/30">
      Borrador
    </span>
  );
}

function renderPermissionBadge(permission: 'READ_ONLY' | 'COMMENTS' | 'EDITOR' | null) {
  if (!permission) return <span className="text-xs text-theme-text-muted">—</span>;
  const cls =
    permission === 'READ_ONLY'
      ? 'text-sky-700 dark:text-sky-400 bg-sky-500/10 border-sky-500/30'
      : permission === 'COMMENTS'
        ? 'text-amber-700 dark:text-amber-400 bg-amber-500/10 border-amber-500/30'
        : 'text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
  const label =
    permission === 'READ_ONLY' ? 'Solo Lectura' : permission === 'COMMENTS' ? 'Comentarios' : 'Editor';
  return (
    <span className={`px-1.5 py-0.5 rounded-md border text-[10px] font-mono font-bold whitespace-nowrap ${cls}`}>
      {label}
    </span>
  );
}

export const ProjectListView: React.FC<ProjectListViewProps> = ({
  groups,
  activeFileName,
  onOpen,
  onDuplicate,
  onDelete,
  onManageParticipants,
  onEditMetadata
}) => {
  const { currentUser } = useAuthStore();
  const { showNotification } = useUiStore();
  const [sort, setSort] = useState<SortState<ProjectSortKey>>({ key: null, direction: 'asc' });
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [openMenu, setOpenMenu] = useState<MenuCoords | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const sortedGroups = useMemo(() => sortProcessGroups(groups, sort), [groups, sort]);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    const onScrollOrResize = () => setOpenMenu(null);
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [openMenu]);

  const handleSort = (column: ProjectSortKey) => {
    setSort((prev) => toggleSortState(prev, column));
  };

  const toggleHistory = (groupKey: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };

  const handleDownloadBackup = async (e: React.MouseEvent, fileName: string) => {
    e.stopPropagation();
    const fullProj = await StorageService.loadProject(fileName);
    if (fullProj) {
      StorageService.exportProjectToJsonFile(fullProj);
      showNotification('Respaldo JSON descargado a tu equipo', 'info');
    }
  };

  const handleToggleMenu = (groupKey: string, e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (openMenu?.groupKey === groupKey) {
      setOpenMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const estimatedMenuHeight = 220;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedMenuHeight && rect.top > estimatedMenuHeight;
    setOpenMenu({
      groupKey,
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      right: Math.max(8, window.innerWidth - rect.right),
      openUp
    });
  };

  const renderSortIcon = (col: ProjectSortKey) => {
    if (sort.key !== col) return <ArrowUpDown className="w-3 h-3 opacity-45 shrink-0" />;
    return sort.direction === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-theme-accent shrink-0" />
    ) : (
      <ArrowDown className="w-3 h-3 text-theme-accent shrink-0" />
    );
  };

  const renderSortableTh = (label: string, col: ProjectSortKey, className = '') => (
    <th
      scope="col"
      aria-sort={getAriaSortValue(sort, col)}
      className={`px-2.5 py-2 text-left text-[11px] font-mono font-bold uppercase tracking-wider text-theme-text-muted whitespace-nowrap select-none ${className}`}
    >
      <button
        type="button"
        onClick={() => handleSort(col)}
        className="inline-flex items-center gap-1 hover:text-theme-text transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-accent rounded"
      >
        <span>{label}</span>
        {renderSortIcon(col)}
      </button>
    </th>
  );

  const renderHistoryItems = (group: ProcessGroupSummary, canEdit: boolean) => (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-theme-text-muted mb-1">
        <GitCommit className="w-3.5 h-3.5 text-theme-accent" />
        <span>Historial de versiones y copias ({group.versionCount})</span>
      </div>
      {group.versions.map((ver, idx) => {
        const isLatest = idx === 0;
        const isVerActive = activeFileName === ver.fileName;
        const verDate = formatListDateCompact(ver.updatedAt);

        return (
          <div
            key={ver.fileName}
            onClick={(e) => e.stopPropagation()}
            className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs border transition-colors ${
              isVerActive
                ? 'bg-theme-accent/15 border-theme-accent/40'
                : 'bg-theme-surface hover:bg-theme-surface-subtle border-theme-border/60'
            }`}
          >
            <div className="min-w-0 flex-1 flex items-center gap-2 flex-wrap">
              <span className="font-mono font-bold text-theme-accent">v{ver.version}</span>
              {ver.status && ver.status !== 'DRAFT' && (
                <span
                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                    ver.status === 'EFFECTIVE'
                      ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 border-emerald-500/30'
                      : ver.status === 'APPROVED'
                        ? 'text-sky-700 dark:text-sky-300 bg-sky-500/15 border-sky-500/30'
                        : 'text-amber-700 dark:text-amber-300 bg-amber-500/15 border-amber-500/30'
                  }`}
                >
                  {ver.status === 'EFFECTIVE' ? 'VIGENTE' : ver.status === 'APPROVED' ? 'APROBADO' : 'EN REVISIÓN'}
                </span>
              )}
              {ver.isFrozenVersion ? (
                <span className="text-[9px] font-bold text-sky-700 dark:text-sky-300 bg-sky-500/15 border border-sky-500/30 px-1.5 py-0.5 rounded">
                  CONGELADA
                </span>
              ) : ver.isWorkingDraft ? (
                <span className="text-[9px] font-bold text-amber-700 dark:text-amber-300 bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.5 rounded">
                  BORRADOR
                </span>
              ) : isLatest ? (
                <span className="text-[9px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                  MÁS RECIENTE
                </span>
              ) : null}
              <span className="text-[10px] font-mono text-theme-text-muted">{verDate}</span>
              <span className="hidden sm:inline text-[10px] font-mono text-theme-text-muted truncate max-w-[260px]" title={ver.fileName}>
                {ver.fileName}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={(e) => handleDownloadBackup(e, ver.fileName)}
                title="Descargar respaldo JSON"
                aria-label={`Descargar respaldo JSON de versión ${ver.version}`}
                className="p-1.5 rounded text-theme-text-muted hover:text-theme-accent hover:bg-theme-surface-subtle transition-colors cursor-pointer"
              >
                <HardDrive className="w-3.5 h-3.5" />
              </button>
              {canEdit && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDuplicate(ver.fileName);
                    }}
                    title="Duplicar esta versión"
                    aria-label={`Duplicar versión ${ver.version}`}
                    className="p-1.5 rounded text-theme-text-muted hover:text-theme-text hover:bg-theme-surface-subtle transition-colors cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(ver.fileName);
                    }}
                    title="Eliminar este archivo"
                    aria-label={`Eliminar versión ${ver.version}`}
                    className="p-1.5 rounded text-theme-text-muted hover:text-[#EF4444] hover:bg-[#EF4444]/15 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpen(ver.fileName);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  isLatest
                    ? 'bg-theme-accent text-white hover:bg-theme-accent-hover'
                    : 'bg-theme-surface-subtle text-theme-text hover:bg-theme-surface-hover border border-theme-border'
                }`}
              >
                Cargar
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );

  const activeMenuGroup = openMenu
    ? sortedGroups.find((g) => g.groupKey === openMenu.groupKey) || null
    : null;

  return (
    <>
      {/* Vista escritorio y tablet (>= 768 px): tabla densa con filas <= 56 px */}
      <div className="hidden md:block rounded-2xl border border-theme-border bg-theme-surface shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse table-fixed">
            <thead className="bg-theme-surface-subtle border-b border-theme-border">
              <tr>
                {renderSortableTh('Código', 'code', 'w-[86px]')}
                {renderSortableTh('Título', 'title', 'w-[22%]')}
                <th
                  scope="col"
                  className="px-2.5 py-2 text-left text-[11px] font-mono font-bold uppercase tracking-wider text-theme-text-muted whitespace-nowrap w-[18%]"
                >
                  Versión y estado
                </th>
                <th
                  scope="col"
                  className="px-2.5 py-2 text-left text-[11px] font-mono font-bold uppercase tracking-wider text-theme-text-muted whitespace-nowrap w-[92px]"
                >
                  Mi permiso
                </th>
                {renderSortableTh('Autor', 'author', 'w-[10%]')}
                {renderSortableTh('Nodos', 'nodes', 'w-[62px]')}
                {renderSortableTh('Lead Time', 'leadTime', 'w-[82px]')}
                <th
                  scope="col"
                  className="px-2.5 py-2 text-left text-[11px] font-mono font-bold uppercase tracking-wider text-theme-text-muted whitespace-nowrap w-[88px]"
                >
                  QC / Riesgos
                </th>
                {renderSortableTh('Última modif.', 'updatedAt', 'w-[116px]')}
                <th
                  scope="col"
                  className="px-2.5 py-2 text-right text-[11px] font-mono font-bold uppercase tracking-wider text-theme-text-muted whitespace-nowrap w-[104px]"
                >
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-theme-border/70">
              {sortedGroups.map((group) => {
                const latest = group.latestVersion;
                const isActive = group.versions.some((v) => v.fileName === activeFileName);
                const isExpanded = Boolean(expandedGroups[group.groupKey]);
                const permission = PermissionService.getUserPermissionForProject(
                  currentUser,
                  latest.fileName,
                  group
                );
                const canManageParticipants = PermissionService.canUserManageProjectParticipants(
                  currentUser,
                  group
                );
                const canEdit =
                  !currentUser ||
                  currentUser.role === 'ADMIN' ||
                  permission === 'EDITOR' ||
                  canManageParticipants;
                const formattedDate = formatListDateCompact(latest.updatedAt);

                return (
                  <React.Fragment key={group.groupKey}>
                    <tr
                      onClick={() => onOpen(latest.fileName)}
                      className={`h-[52px] max-h-[56px] cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-theme-accent/10 hover:bg-theme-accent/15'
                          : 'hover:bg-theme-surface-subtle/70'
                      }`}
                    >
                      {/* Código */}
                      <td className="px-2.5 py-1.5 align-middle">
                        <span
                          title={group.documentCode}
                          className="inline-block max-w-full truncate text-[11px] font-mono font-bold text-theme-accent bg-theme-surface-subtle px-1.5 py-0.5 rounded-md border border-theme-border"
                        >
                          {group.documentCode}
                        </span>
                      </td>

                      {/* Título + Unidad Organizacional */}
                      <td className="px-2.5 py-1.5 align-middle min-w-0">
                        <div className="min-w-0 leading-tight">
                          <div
                            title={group.documentTitle}
                            className="text-xs font-bold text-theme-text hover:text-theme-accent truncate"
                          >
                            {group.documentTitle}
                          </div>
                          <div
                            title={group.organizationUnit}
                            className="text-[11px] text-theme-text-muted truncate mt-0.5"
                          >
                            {group.organizationUnit || '—'}
                          </div>
                        </div>
                      </td>

                      {/* Versión y estado + indicador N versiones */}
                      <td className="px-2.5 py-1.5 align-middle">
                        <div className="flex items-center gap-1 flex-nowrap min-w-0">
                          <span className="text-[11px] font-mono font-bold text-theme-text shrink-0">
                            v{latest.version}
                          </span>
                          {renderStatusBadge(latest)}
                          {group.versionCount > 1 && (
                            <button
                              type="button"
                              onClick={(e) => toggleHistory(group.groupKey, e)}
                              aria-expanded={isExpanded}
                              aria-label={`Ver ${group.versionCount} versiones de ${group.documentTitle}`}
                              title={`${group.versionCount} versiones`}
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-theme-border bg-theme-surface-subtle hover:border-theme-accent/50 text-[10px] font-mono text-theme-text-muted hover:text-theme-text shrink-0 whitespace-nowrap cursor-pointer"
                            >
                              <span>{group.versionCount} versiones</span>
                              <ChevronDown
                                className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                              />
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Mi permiso */}
                      <td className="px-2.5 py-1.5 align-middle">
                        {renderPermissionBadge(permission)}
                      </td>

                      {/* Autor */}
                      <td className="px-2.5 py-1.5 align-middle">
                        <div title={group.authorName} className="text-xs text-theme-text-muted truncate">
                          {group.authorName}
                        </div>
                      </td>

                      {/* Nodos */}
                      <td className="px-2.5 py-1.5 align-middle font-mono text-xs font-semibold text-theme-text">
                        {latest.nodeCount}
                      </td>

                      {/* Lead Time */}
                      <td className="px-2.5 py-1.5 align-middle font-mono text-xs font-semibold text-amber-600 dark:text-[#F59E0B] whitespace-nowrap">
                        {formatLeadTimeCompact(latest)}
                      </td>

                      {/* QC / Riesgos */}
                      <td className="px-2.5 py-1.5 align-middle font-mono text-[11px] font-semibold text-emerald-700 dark:text-[#10B981] whitespace-nowrap">
                        {latest.checkpointCount} QC / {latest.riskCount} Rsk
                      </td>

                      {/* Última modificación */}
                      <td
                        title={formattedDate}
                        className="px-2.5 py-1.5 align-middle font-mono text-[11px] text-theme-text-muted whitespace-nowrap truncate"
                      >
                        {formattedDate}
                      </td>

                      {/* Acciones */}
                      <td
                        className="px-2.5 py-1.5 align-middle text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpen(latest.fileName);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-theme-accent to-blue-600 hover:brightness-110 text-white text-[11px] font-bold shadow-sm cursor-pointer"
                          >
                            <FolderOpen className="w-3 h-3 shrink-0" />
                            <span>Abrir</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleToggleMenu(group.groupKey, e)}
                            aria-label={`Más acciones para ${group.documentTitle}`}
                            aria-haspopup="menu"
                            aria-expanded={openMenu?.groupKey === group.groupKey}
                            className="p-1.5 rounded-lg bg-theme-surface-subtle hover:bg-theme-surface-hover border border-theme-border text-theme-text-muted hover:text-theme-text cursor-pointer"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {isExpanded && group.versionCount > 1 && (
                      <tr className="bg-theme-surface-subtle/50">
                        <td colSpan={10} className="px-4 py-2.5 border-t border-theme-border/60">
                          {renderHistoryItems(group, canEdit)}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Vista móvil (< 768 px): fila compacta de dos líneas sin desplazamiento horizontal */}
      <div className="md:hidden space-y-2">
        {sortedGroups.map((group) => {
          const latest = group.latestVersion;
          const isActive = group.versions.some((v) => v.fileName === activeFileName);
          const isExpanded = Boolean(expandedGroups[group.groupKey]);
          const permission = PermissionService.getUserPermissionForProject(
            currentUser,
            latest.fileName,
            group
          );
          const canManageParticipants = PermissionService.canUserManageProjectParticipants(
            currentUser,
            group
          );
          const canEdit =
            !currentUser ||
            currentUser.role === 'ADMIN' ||
            permission === 'EDITOR' ||
            canManageParticipants;
          const formattedDate = formatListDateCompact(latest.updatedAt);

          return (
            <div
              key={group.groupKey}
              className={`rounded-xl border bg-theme-surface overflow-hidden transition-colors ${
                isActive ? 'border-theme-accent ring-1 ring-theme-accent/30' : 'border-theme-border'
              }`}
            >
              <div
                onClick={() => onOpen(latest.fileName)}
                className="p-3 flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[10px] font-mono font-bold text-theme-accent bg-theme-surface-subtle px-1.5 py-0.5 rounded border border-theme-border shrink-0">
                      {group.documentCode}
                    </span>
                    <span
                      title={group.documentTitle}
                      className="text-xs font-bold text-theme-text truncate"
                    >
                      {group.documentTitle}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] font-mono text-theme-text-muted flex-wrap">
                    <span className="font-bold text-theme-text">v{latest.version}</span>
                    {renderStatusBadge(latest)}
                    <span className="truncate">{formattedDate}</span>
                    {group.versionCount > 1 && (
                      <button
                        type="button"
                        onClick={(e) => toggleHistory(group.groupKey, e)}
                        aria-expanded={isExpanded}
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-theme-border bg-theme-surface-subtle text-[10px] text-theme-text"
                      >
                        <span>{group.versionCount} versiones</span>
                        <ChevronDown className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                      </button>
                    )}
                  </div>
                </div>

                <div
                  className="flex items-center gap-1.5 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpen(latest.fileName);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-theme-accent to-blue-600 text-white text-xs font-bold"
                  >
                    Abrir
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleToggleMenu(group.groupKey, e)}
                    aria-label={`Más acciones para ${group.documentTitle}`}
                    aria-haspopup="menu"
                    aria-expanded={openMenu?.groupKey === group.groupKey}
                    className="p-1.5 rounded-lg bg-theme-surface-subtle border border-theme-border text-theme-text"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {isExpanded && group.versionCount > 1 && (
                <div className="px-3 py-2.5 bg-theme-surface-subtle/50 border-t border-theme-border/60">
                  {renderHistoryItems(group, canEdit)}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Menú flotante de acciones "⋯" (idéntico al de ProjectCard, sin recortarse en ninguna fila) */}
      {openMenu && activeMenuGroup && (() => {
        const latest = activeMenuGroup.latestVersion;
        const permission = PermissionService.getUserPermissionForProject(
          currentUser,
          latest.fileName,
          activeMenuGroup
        );
        const canManageParticipants = PermissionService.canUserManageProjectParticipants(
          currentUser,
          activeMenuGroup
        );
        const canEdit =
          !currentUser ||
          currentUser.role === 'ADMIN' ||
          permission === 'EDITOR' ||
          canManageParticipants;

        const actions = [
          {
            key: 'backup',
            show: true,
            label: 'Descargar respaldo JSON',
            icon: HardDrive,
            danger: false,
            run: (e: React.MouseEvent) => void handleDownloadBackup(e, latest.fileName)
          },
          {
            key: 'duplicate',
            show: canEdit,
            label: 'Duplicar proyecto',
            icon: Copy,
            danger: false,
            run: () => onDuplicate(latest.fileName)
          },
          {
            key: 'edit',
            show: canManageParticipants && Boolean(onEditMetadata),
            label: 'Editar ficha del proyecto',
            icon: Pencil,
            danger: false,
            run: () => onEditMetadata?.(activeMenuGroup)
          },
          {
            key: 'participants',
            show: canManageParticipants && Boolean(onManageParticipants),
            label: 'Participantes y permisos',
            icon: Users,
            danger: false,
            run: () => onManageParticipants?.(activeMenuGroup)
          },
          {
            key: 'delete',
            show: canEdit,
            label: 'Eliminar proyecto',
            icon: Trash2,
            danger: true,
            run: () => onDelete(latest.fileName)
          }
        ].filter((a) => a.show);

        return (
          <div
            ref={menuRef}
            role="menu"
            style={{
              position: 'fixed',
              top: openMenu.top,
              right: openMenu.right,
              transform: openMenu.openUp ? 'translateY(-100%)' : undefined,
              backgroundColor: 'var(--theme-surface)'
            }}
            className="w-56 z-50 rounded-xl border border-theme-border shadow-2xl p-1.5 animate-fadeIn"
          >
            {actions.map((a) => {
              const Icon = a.icon;
              return (
                <button
                  key={a.key}
                  role="menuitem"
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenMenu(null);
                    a.run(e);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs font-semibold hover:bg-theme-surface-subtle transition-colors cursor-pointer ${
                    a.danger ? 'text-red-500 dark:text-red-400' : 'text-theme-text'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{a.label}</span>
                </button>
              );
            })}
          </div>
        );
      })()}
    </>
  );
};
