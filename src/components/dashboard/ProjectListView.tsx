import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  Copy,
  FolderOpen,
  GitCommit,
  HardDrive,
  Link2,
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
  formatListDateLong,
  formatListDateOnly,
  formatListDateShort,
  getAriaSortValue,
  sortProcessGroups,
  toggleSortState,
  type FloatingMenuRect,
  type ProjectSortKey,
  type SortState
} from '../../utils/dashboardListView';
import { FloatingActionMenu, type FloatingActionMenuItem } from '../common/FloatingActionMenu';

interface ProjectListViewProps {
  groups: ProcessGroupSummary[];
  activeFileName?: string | null;
  onOpen: (fileName: string) => void;
  onDuplicate: (fileName: string) => void;
  onDelete: (fileName: string) => void;
  onManageParticipants?: (group: ProcessGroupSummary) => void;
  onEditMetadata?: (group: ProcessGroupSummary) => void;
  onShareLink?: (group: ProcessGroupSummary) => void;
}

interface OpenMenuState {
  groupKey: string;
  anchorRect: FloatingMenuRect;
  anchorEl: HTMLButtonElement;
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
      <span className={`px-1.5 py-[1px] rounded border text-[10px] leading-tight font-mono font-bold whitespace-nowrap ${cls}`}>
        {label}
      </span>
    );
  }
  if (summary.isFrozenVersion) {
    return (
      <span className="px-1.5 py-[1px] rounded border text-[10px] leading-tight font-mono font-bold whitespace-nowrap text-sky-700 dark:text-sky-300 bg-sky-500/15 border-sky-500/30">
        Congelada
      </span>
    );
  }
  return (
    <span className="px-1.5 py-[1px] rounded border text-[10px] leading-tight font-mono font-bold whitespace-nowrap text-amber-700 dark:text-amber-300 bg-amber-500/15 border-amber-500/30">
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
    <span className={`inline-block px-1.5 py-0.5 rounded-md border text-[10px] leading-tight font-mono font-bold whitespace-nowrap ${cls}`}>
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
  onEditMetadata,
  onShareLink
}) => {
  const { currentUser } = useAuthStore();
  const { showNotification } = useUiStore();
  const [sort, setSort] = useState<SortState<ProjectSortKey>>({ key: null, direction: 'asc' });
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [openMenu, setOpenMenu] = useState<OpenMenuState | null>(null);

  const sortedGroups = useMemo(() => sortProcessGroups(groups, sort), [groups, sort]);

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
    const r = e.currentTarget.getBoundingClientRect();
    setOpenMenu({
      groupKey,
      anchorRect: { top: r.top, bottom: r.bottom, left: r.left, right: r.right },
      anchorEl: e.currentTarget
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
      className={`px-2 py-2 text-left text-[11px] font-mono font-bold uppercase tracking-wider text-theme-text-muted whitespace-nowrap select-none ${className}`}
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
        const verDateShort = formatListDateShort(ver.updatedAt);
        const verDateLong = formatListDateLong(ver.updatedAt);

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
              <span title={verDateLong} className="text-[10px] font-mono text-theme-text-muted whitespace-nowrap">
                {verDateShort}
              </span>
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

  const activeMenuItems: FloatingActionMenuItem[] = useMemo(() => {
    if (!activeMenuGroup) return [];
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

    const raw: Array<FloatingActionMenuItem & { show: boolean }> = [
      {
        key: 'backup',
        show: true,
        label: 'Descargar respaldo JSON',
        icon: HardDrive,
        onSelect: (e) => void handleDownloadBackup(e, latest.fileName)
      },
      {
        key: 'duplicate',
        show: canEdit,
        label: 'Duplicar proyecto',
        icon: Copy,
        onSelect: () => onDuplicate(latest.fileName)
      },
      {
        key: 'edit',
        show: canManageParticipants && Boolean(onEditMetadata),
        label: 'Editar ficha del proyecto',
        icon: Pencil,
        onSelect: () => onEditMetadata?.(activeMenuGroup)
      },
      {
        key: 'participants',
        show: canManageParticipants && Boolean(onManageParticipants),
        label: 'Participantes y permisos',
        icon: Users,
        onSelect: () => onManageParticipants?.(activeMenuGroup)
      },
      {
        key: 'share',
        show: canManageParticipants && Boolean(onShareLink),
        label: 'Compartir link',
        title: 'Compartir link de visualización',
        ariaLabel: 'Compartir link de visualización',
        icon: Link2,
        onSelect: () => onShareLink?.(activeMenuGroup)
      },
      {
        key: 'delete',
        show: canEdit,
        label: 'Eliminar proyecto',
        icon: Trash2,
        danger: true,
        onSelect: () => onDelete(latest.fileName)
      }
    ];
    return raw.filter((a) => a.show);
  }, [activeMenuGroup, currentUser, onDuplicate, onEditMetadata, onManageParticipants, onShareLink, onDelete]);

  return (
    <>
      {/* Vista escritorio y tablet (>= 768 px): 10 columnas sin scroll horizontal a 1149 px y filas <= 56 px */}
      <div className="hidden md:block rounded-2xl border border-theme-border bg-theme-surface shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse table-fixed">
            <thead className="bg-theme-surface-subtle border-b border-theme-border">
              <tr>
                {renderSortableTh('Código', 'code', 'w-[116px] pl-3')}
                {renderSortableTh('Título', 'title')}
                <th
                  scope="col"
                  className="px-2 py-2 text-left text-[11px] font-mono font-bold uppercase tracking-wider text-theme-text-muted whitespace-nowrap w-[124px]"
                >
                  Versión y estado
                </th>
                <th
                  scope="col"
                  className="px-2 py-2 text-left text-[11px] font-mono font-bold uppercase tracking-wider text-theme-text-muted whitespace-nowrap w-[96px]"
                >
                  Mi permiso
                </th>
                {renderSortableTh('Autor', 'author', 'w-[90px]')}
                {renderSortableTh('Nodos', 'nodes', 'w-[62px]')}
                {renderSortableTh('Lead Time', 'leadTime', 'w-[86px]')}
                <th
                  scope="col"
                  className="px-2 py-2 text-left text-[11px] font-mono font-bold uppercase tracking-wider text-theme-text-muted whitespace-nowrap w-[88px]"
                >
                  QC / Riesgos
                </th>
                {renderSortableTh('Última modif.', 'updatedAt', 'w-[114px]')}
                <th
                  scope="col"
                  className="px-2 pr-3 py-2 text-right text-[11px] font-mono font-bold uppercase tracking-wider text-theme-text-muted whitespace-nowrap w-[110px]"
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
                const shortDate = formatListDateShort(latest.updatedAt);
                const longDate = formatListDateLong(latest.updatedAt);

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
                      {/* Código (siempre completo, incluso PRC-001-2026) */}
                      <td className="pl-3 pr-2 py-1 align-middle overflow-hidden">
                        <span
                          title={group.documentCode}
                          className="inline-block whitespace-nowrap text-[11px] font-mono font-bold text-theme-accent bg-theme-surface-subtle px-1.5 py-0.5 rounded-md border border-theme-border"
                        >
                          {group.documentCode}
                        </span>
                      </td>

                      {/* Título + Unidad Organizacional */}
                      <td className="px-2 py-1 align-middle min-w-0 overflow-hidden">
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

                      {/* Versión y estado + indicador N versiones en 2 líneas compactas sin encimar */}
                      <td className="px-2 py-1 align-middle overflow-hidden">
                        <div className="flex flex-col justify-center gap-0.5 min-w-0 leading-tight">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="text-[11px] font-mono font-bold text-theme-text shrink-0">
                              v{latest.version}
                            </span>
                            {renderStatusBadge(latest)}
                          </div>
                          {group.versionCount > 1 && (
                            <div>
                              <button
                                type="button"
                                onClick={(e) => toggleHistory(group.groupKey, e)}
                                aria-expanded={isExpanded}
                                aria-label={`Ver ${group.versionCount} versiones de ${group.documentTitle}`}
                                title={`${group.versionCount} versiones`}
                                className="!min-h-0 inline-flex items-center gap-0.5 px-1.5 py-0 rounded border border-theme-border bg-theme-surface-subtle hover:border-theme-accent/50 text-[10px] leading-[15px] font-mono text-theme-text-muted hover:text-theme-text whitespace-nowrap cursor-pointer"
                              >
                                <span>{group.versionCount} versiones</span>
                                <ChevronDown
                                  className={`w-2.5 h-2.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                                />
                              </button>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Mi permiso */}
                      <td className="px-2 py-1 align-middle overflow-hidden">
                        {renderPermissionBadge(permission)}
                      </td>

                      {/* Autor */}
                      <td className="px-2 py-1 align-middle overflow-hidden">
                        <div title={group.authorName} className="text-xs text-theme-text-muted truncate">
                          {group.authorName}
                        </div>
                      </td>

                      {/* Nodos */}
                      <td className="px-2 py-1 align-middle font-mono text-xs font-semibold text-theme-text whitespace-nowrap">
                        {latest.nodeCount}
                      </td>

                      {/* Lead Time */}
                      <td className="px-2 py-1 align-middle font-mono text-xs font-semibold text-amber-600 dark:text-[#F59E0B] whitespace-nowrap">
                        {formatLeadTimeCompact(latest)}
                      </td>

                      {/* QC / Riesgos */}
                      <td className="px-2 py-1 align-middle font-mono text-[11px] font-semibold text-emerald-700 dark:text-[#10B981] whitespace-nowrap">
                        {latest.checkpointCount} QC / {latest.riskCount} Rsk
                      </td>

                      {/* Última modificación (formato corto completo con fecha larga en title) */}
                      <td
                        title={longDate}
                        className="px-2 py-1 align-middle font-mono text-[11px] text-theme-text-muted whitespace-nowrap"
                      >
                        {shortDate}
                      </td>

                      {/* Acciones (completas dentro del borde derecho) */}
                      <td
                        className="pl-2 pr-3 py-1 align-middle text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpen(latest.fileName);
                            }}
                            className="!min-h-0 inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-gradient-to-r from-theme-accent to-blue-600 hover:brightness-110 text-white text-[11px] font-bold shadow-sm whitespace-nowrap cursor-pointer"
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
                            className="!min-h-0 !min-w-0 p-1.5 rounded-lg bg-theme-surface-subtle hover:bg-theme-surface-hover border border-theme-border text-theme-text-muted hover:text-theme-text shrink-0 cursor-pointer"
                          >
                            <MoreHorizontal className="w-3.5 h-3.5" />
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

      {/* Vista móvil (< 768 px): estrictamente 2 líneas compactas, sin scroll horizontal */}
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
          const shortDate = formatListDateShort(latest.updatedAt);
          const mobileDate =
            group.versionCount > 1 ? formatListDateOnly(latest.updatedAt) : shortDate;
          const longDate = formatListDateLong(latest.updatedAt);

          return (
            <div
              key={group.groupKey}
              className={`rounded-xl border bg-theme-surface overflow-hidden transition-colors ${
                isActive ? 'border-theme-accent ring-1 ring-theme-accent/30' : 'border-theme-border'
              }`}
            >
              <div
                onClick={() => onOpen(latest.fileName)}
                className="px-2.5 py-2 flex items-center justify-between gap-1.5 cursor-pointer"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  {/* Línea 1: código + título */}
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      title={group.documentCode}
                      className="text-[10px] leading-tight font-mono font-bold text-theme-accent bg-theme-surface-subtle px-1.5 py-0.5 rounded border border-theme-border shrink-0 whitespace-nowrap"
                    >
                      {group.documentCode}
                    </span>
                    <span
                      title={group.documentTitle}
                      className="text-xs font-bold text-theme-text truncate min-w-0 flex-1"
                    >
                      {group.documentTitle}
                    </span>
                  </div>

                  {/* Línea 2: versión, estado, fecha completa (DD/MM/AA cuando hay varias versiones) y N v. con área táctil ampliada sin aumentar alto de fila */}
                  <div className="flex items-center gap-1 min-w-0 whitespace-nowrap text-[10px] font-mono text-theme-text-muted">
                    <span className="font-bold text-theme-text shrink-0">v{latest.version}</span>
                    {renderStatusBadge(latest)}
                    <span title={longDate} className="whitespace-nowrap shrink-0">
                      {mobileDate}
                    </span>
                    {group.versionCount > 1 && (
                      <button
                        type="button"
                        onClick={(e) => toggleHistory(group.groupKey, e)}
                        aria-expanded={isExpanded}
                        aria-label={`Ver ${group.versionCount} versiones`}
                        title={`${group.versionCount} versiones`}
                        className="!min-h-[40px] !min-w-0 -mt-[13px] -mb-[9px] pt-[13px] pb-[9px] px-0.5 inline-flex items-center shrink-0 whitespace-nowrap cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-theme-border bg-theme-surface-subtle text-[10px] leading-none text-theme-text">
                          <span>{group.versionCount} v.</span>
                          <ChevronDown className={`w-2.5 h-2.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Acciones a la derecha (área táctil 44 px) */}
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
                    className="min-h-[44px] px-2.5 rounded-lg bg-gradient-to-r from-theme-accent to-blue-600 text-white text-xs font-bold inline-flex items-center justify-center whitespace-nowrap"
                  >
                    Abrir
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleToggleMenu(group.groupKey, e)}
                    aria-label={`Más acciones para ${group.documentTitle}`}
                    aria-haspopup="menu"
                    aria-expanded={openMenu?.groupKey === group.groupKey}
                    className="min-h-[44px] min-w-[44px] rounded-lg bg-theme-surface-subtle border border-theme-border text-theme-text inline-flex items-center justify-center"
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

      {/* Menú flotante renderizado por portal en document.body (margin: 0 garantizado) */}
      {openMenu && activeMenuItems.length > 0 && (
        <FloatingActionMenu
          anchorRect={openMenu.anchorRect}
          anchorEl={openMenu.anchorEl}
          items={activeMenuItems}
          onClose={() => setOpenMenu(null)}
          widthPx={224}
        />
      )}
    </>
  );
};
