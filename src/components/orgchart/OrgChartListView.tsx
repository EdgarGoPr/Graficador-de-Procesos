import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Copy,
  Download,
  FolderOpen,
  MoreHorizontal,
  Trash2
} from 'lucide-react';
import {
  formatOrgVersion,
  hasOrgApproveAccess,
  hasOrgEditAccess,
  type OrgChartStatus,
  type OrgChartSummary
} from '../../types/orgChart';
import { useAuthStore } from '../../store/useAuthStore';
import {
  getAriaSortValue,
  sortOrgCharts,
  toggleSortState,
  type OrgChartSortKey,
  type SortState
} from '../../utils/dashboardListView';

interface OrgChartListViewProps {
  items: OrgChartSummary[];
  canCreate: boolean;
  onOpen: (item: OrgChartSummary) => void;
  onDuplicate: (id: string) => void;
  onExportJson: (item: OrgChartSummary) => void;
  onDelete: (item: OrgChartSummary) => void;
}

const ORG_STATUS_BADGE: Record<OrgChartStatus, { label: string; cls: string }> = {
  DRAFT: {
    label: 'Borrador',
    cls: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30'
  },
  IN_REVIEW: {
    label: 'En Revisión',
    cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30'
  },
  APPROVED: {
    label: 'Aprobado',
    cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/30'
  },
  EFFECTIVE: {
    label: 'Vigente',
    cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
  }
};

interface MenuCoords {
  itemId: string;
  top: number;
  right: number;
  openUp: boolean;
}

export const OrgChartListView: React.FC<OrgChartListViewProps> = ({
  items,
  canCreate,
  onOpen,
  onDuplicate,
  onExportJson,
  onDelete
}) => {
  const { currentUser } = useAuthStore();
  const [sort, setSort] = useState<SortState<OrgChartSortKey>>({ key: null, direction: 'asc' });
  const [openMenu, setOpenMenu] = useState<MenuCoords | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const sortedItems = useMemo(() => sortOrgCharts(items, sort), [items, sort]);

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

  const handleSort = (col: OrgChartSortKey) => {
    setSort((prev) => toggleSortState(prev, col));
  };

  const handleToggleMenu = (itemId: string, e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (openMenu?.itemId === itemId) {
      setOpenMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const estimatedMenuHeight = 160;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedMenuHeight && rect.top > estimatedMenuHeight;
    setOpenMenu({
      itemId,
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      right: Math.max(8, window.innerWidth - rect.right),
      openUp
    });
  };

  const renderSortIcon = (col: OrgChartSortKey) => {
    if (sort.key !== col) return <ArrowUpDown className="w-3 h-3 opacity-45 shrink-0" />;
    return sort.direction === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-theme-accent shrink-0" />
    ) : (
      <ArrowDown className="w-3 h-3 text-theme-accent shrink-0" />
    );
  };

  const renderSortableTh = (label: string, col: OrgChartSortKey, className = '') => (
    <th
      scope="col"
      aria-sort={getAriaSortValue(sort, col)}
      className={`px-3 py-2 text-left text-[11px] font-mono font-bold uppercase tracking-wider text-theme-text-muted whitespace-nowrap select-none ${className}`}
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

  const activeMenuItem = openMenu ? sortedItems.find((i) => i.id === openMenu.itemId) || null : null;

  return (
    <>
      {/* Escritorio y tablet (>= 768 px): tabla densa de 7 columnas, filas <= 56 px */}
      <div className="hidden md:block rounded-2xl border border-theme-border bg-theme-surface shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse table-fixed">
            <thead className="bg-theme-surface-subtle border-b border-theme-border">
              <tr>
                {renderSortableTh('Código', 'code', 'w-[106px]')}
                {renderSortableTh('Nombre', 'title', 'w-[34%]')}
                <th
                  scope="col"
                  className="px-3 py-2 text-left text-[11px] font-mono font-bold uppercase tracking-wider text-theme-text-muted whitespace-nowrap w-[84px]"
                >
                  Versión
                </th>
                {renderSortableTh('Estado', 'status', 'w-[116px]')}
                {renderSortableTh('Unidades', 'units', 'w-[96px]')}
                <th
                  scope="col"
                  className="px-3 py-2 text-left text-[11px] font-mono font-bold uppercase tracking-wider text-theme-text-muted whitespace-nowrap w-[148px]"
                >
                  Mi permiso
                </th>
                <th
                  scope="col"
                  className="px-3 py-2 text-right text-[11px] font-mono font-bold uppercase tracking-wider text-theme-text-muted whitespace-nowrap w-[124px]"
                >
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-theme-border/70">
              {sortedItems.map((item) => {
                const badge = ORG_STATUS_BADGE[item.status] || ORG_STATUS_BADGE.DRAFT;
                const orgLine = [item.organizationName || 'Organización', item.scopeUnit]
                  .filter(Boolean)
                  .join(' · ');
                const permLabel = item.isOwner
                  ? 'Propietario'
                  : hasOrgApproveAccess(item.myPermission)
                    ? 'Revisor / Aprobador'
                    : item.myPermission === 'EDITOR'
                      ? 'Editor'
                      : 'Solo Lectura';

                return (
                  <tr
                    key={item.id}
                    onClick={() => onOpen(item)}
                    className="h-[52px] max-h-[56px] cursor-pointer hover:bg-theme-surface-subtle/70 transition-colors"
                  >
                    {/* Código */}
                    <td className="px-3 py-1.5 align-middle">
                      <span
                        title={item.code}
                        className="inline-block max-w-full truncate px-2 py-0.5 rounded-md bg-theme-accent/15 border border-theme-accent/30 text-theme-accent font-mono text-[11px] font-bold"
                      >
                        {item.code}
                      </span>
                    </td>

                    {/* Nombre + organización y oficina */}
                    <td className="px-3 py-1.5 align-middle min-w-0">
                      <div className="min-w-0 leading-tight">
                        <div
                          title={item.title}
                          className="text-xs font-bold text-theme-text hover:text-theme-accent truncate"
                        >
                          {item.title}
                        </div>
                        <div
                          title={orgLine}
                          className="text-[11px] text-theme-text-muted truncate mt-0.5"
                        >
                          {orgLine}
                        </div>
                      </div>
                    </td>

                    {/* Versión */}
                    <td className="px-3 py-1.5 align-middle font-mono text-xs text-theme-text-muted whitespace-nowrap">
                      {formatOrgVersion(item.version)}
                    </td>

                    {/* Estado */}
                    <td className="px-3 py-1.5 align-middle">
                      <span className={`px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold whitespace-nowrap ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </td>

                    {/* Unidades */}
                    <td className="px-3 py-1.5 align-middle font-mono text-xs font-semibold text-theme-text whitespace-nowrap">
                      {item.nodeCount}
                    </td>

                    {/* Mi permiso */}
                    <td className="px-3 py-1.5 align-middle">
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold whitespace-nowrap ${
                          hasOrgEditAccess(item.myPermission)
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                            : 'bg-sky-500/10 border-sky-500/30 text-sky-700 dark:text-sky-400'
                        }`}
                      >
                        {permLabel}
                      </span>
                    </td>

                    {/* Acciones */}
                    <td
                      className="px-3 py-1.5 align-middle text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpen(item);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-theme-accent/15 hover:bg-theme-accent/25 text-theme-accent border border-theme-accent/40 text-[11px] font-bold cursor-pointer"
                        >
                          <FolderOpen className="w-3 h-3 shrink-0" />
                          <span>Abrir</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleToggleMenu(item.id, e)}
                          aria-label={`Más acciones para ${item.title}`}
                          aria-haspopup="menu"
                          aria-expanded={openMenu?.itemId === item.id}
                          className="p-1.5 rounded-lg bg-theme-surface-subtle hover:bg-theme-surface-hover border border-theme-border text-theme-text-muted hover:text-theme-text cursor-pointer"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Vista móvil (< 768 px): fila compacta de dos líneas sin scroll horizontal */}
      <div className="md:hidden space-y-2">
        {sortedItems.map((item) => {
          const badge = ORG_STATUS_BADGE[item.status] || ORG_STATUS_BADGE.DRAFT;
          return (
            <div
              key={item.id}
              onClick={() => onOpen(item)}
              className="rounded-xl border border-theme-border bg-theme-surface p-3 flex items-center justify-between gap-2 cursor-pointer"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[10px] font-mono font-bold text-theme-accent bg-theme-accent/15 border border-theme-accent/30 px-1.5 py-0.5 rounded shrink-0">
                    {item.code}
                  </span>
                  <span title={item.title} className="text-xs font-bold text-theme-text truncate">
                    {item.title}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-mono text-theme-text-muted flex-wrap">
                  <span>{formatOrgVersion(item.version)}</span>
                  <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${badge.cls}`}>
                    {badge.label}
                  </span>
                  <span>
                    {item.nodeCount} {item.nodeCount === 1 ? 'unidad' : 'unidades'}
                  </span>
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
                    onOpen(item);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-theme-accent/15 text-theme-accent border border-theme-accent/40 text-xs font-bold"
                >
                  Abrir
                </button>
                <button
                  type="button"
                  onClick={(e) => handleToggleMenu(item.id, e)}
                  aria-label={`Más acciones para ${item.title}`}
                  aria-haspopup="menu"
                  aria-expanded={openMenu?.itemId === item.id}
                  className="p-1.5 rounded-lg bg-theme-surface-subtle border border-theme-border text-theme-text"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Menú flotante de acciones "⋯" (mismas acciones y permisos que la tarjeta) */}
      {openMenu && activeMenuItem && (() => {
        const canDelete = currentUser?.role === 'ADMIN' || activeMenuItem.isOwner;
        const actions = [
          {
            key: 'duplicate',
            show: canCreate,
            label: 'Duplicar organigrama',
            icon: Copy,
            danger: false,
            run: () => onDuplicate(activeMenuItem.id)
          },
          {
            key: 'export',
            show: true,
            label: 'Descargar JSON',
            icon: Download,
            danger: false,
            run: () => onExportJson(activeMenuItem)
          },
          {
            key: 'delete',
            show: canDelete,
            label: 'Eliminar organigrama',
            icon: Trash2,
            danger: true,
            run: () => onDelete(activeMenuItem)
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
            className="w-52 z-50 rounded-xl border border-theme-border shadow-2xl p-1.5 animate-fadeIn"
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
                    a.run();
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs font-semibold hover:bg-theme-surface-subtle transition-colors cursor-pointer ${
                    a.danger ? 'text-rose-500 dark:text-rose-400' : 'text-theme-text'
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
