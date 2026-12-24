import React, { useRef, useState } from 'react';
import {
  Building2,
  Copy,
  Download,
  FolderOpen,
  Network,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useOrgChartStore } from '../../store/useOrgChartStore';
import { useUiStore } from '../../store/useUiStore';
import { hasUserModuleAccess } from '../../types/auth';
import {
  formatOrgVersion,
  hasOrgApproveAccess,
  hasOrgEditAccess,
  type OrgChartStatus,
  type OrgChartSummary
} from '../../types/orgChart';
import { NewOrgChartModal } from './NewOrgChartModal';
import { OrgChartListView } from './OrgChartListView';
import { ViewModeToggle } from '../common/ViewModeToggle';
import {
  ORGCHARTS_VIEW_MODE_STORAGE_KEY,
  readViewModePreference,
  writeViewModePreference,
  type DashboardViewMode
} from '../../utils/dashboardListView';

const STATUS_BADGE: Record<OrgChartStatus, { label: string; cls: string }> = {
  DRAFT: { label: 'Borrador', cls: 'bg-slate-500/15 text-slate-300 border-slate-500/30' },
  IN_REVIEW: { label: 'En Revisión', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
  APPROVED: { label: 'Aprobado', cls: 'bg-sky-500/15 text-sky-400 border-sky-500/30' },
  EFFECTIVE: { label: 'Vigente', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' }
};

export const OrgChartDashboard: React.FC = () => {
  const { currentUser } = useAuthStore();
  const {
    orgChartList,
    openOrgChart,
    createOrgChart,
    duplicateOrgChart,
    deleteOrgChart,
    loadOrgChartList,
    isLoading
  } = useOrgChartStore();
  const { setActiveView, showNotification } = useUiStore();

  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<DashboardViewMode>(() =>
    readViewModePreference(ORGCHARTS_VIEW_MODE_STORAGE_KEY)
  );
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleChangeViewMode = (nextMode: DashboardViewMode) => {
    setViewMode(nextMode);
    writeViewModePreference(ORGCHARTS_VIEW_MODE_STORAGE_KEY, nextMode);
  };

  const canCreate = hasUserModuleAccess(currentUser, 'ORG_CHARTS');

  const filtered = orgChartList.filter((item) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.code.toLowerCase().includes(q) ||
      item.organizationName.toLowerCase().includes(q) ||
      item.scopeUnit.toLowerCase().includes(q) ||
      item.authorName.toLowerCase().includes(q) ||
      (item.searchText || '').toLowerCase().includes(q)
    );
  });

  const handleOpen = async (item: OrgChartSummary) => {
    const ok = await openOrgChart(item.id);
    if (ok) {
      setActiveView('ORG_EDITOR');
    }
  };

  const handleExportJson = async (item: OrgChartSummary) => {
    const ok = await openOrgChart(item.id);
    if (!ok) return;
    const chart = useOrgChartStore.getState().currentOrgChart;
    if (!chart) return;
    const blob = new Blob([JSON.stringify(chart, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${chart.code}_${chart.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotification(`Organigrama ${chart.code} exportado en JSON.`, 'success');
  };

  const handleDelete = async (item: OrgChartSummary) => {
    if (!window.confirm(`¿Eliminar el organigrama "${item.title}" (${item.code})? Esta acción no se puede deshacer.`)) {
      return;
    }
    await deleteOrgChart(item.id);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.nodes) || !parsed.title) {
        showNotification('El archivo JSON no tiene un formato de organigrama válido.', 'error');
        return;
      }
      const created = await createOrgChart({
        ...parsed,
        id: undefined,
        ownerUserId: undefined,
        authorName: currentUser?.fullName || parsed.authorName
      });
      if (created) {
        setActiveView('ORG_EDITOR');
        showNotification(`Organigrama importado como ${created.code}.`, 'success');
      }
    } catch {
      showNotification('No se pudo leer el archivo JSON seleccionado.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-theme-bg p-4 md:p-8 select-text">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header banner */}
        <div className="bg-theme-surface border border-theme-border rounded-2xl p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-2xl bg-gradient-to-br from-sky-500/20 to-indigo-500/20 border border-sky-500/30 text-theme-accent shrink-0">
              <Network className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-extrabold text-theme-text">
                Organigramas Organizacionales
              </h1>
              <p className="text-xs md:text-sm text-theme-text-muted mt-1">
                Modelá la estructura jerárquica de distintas oficinas y áreas de tu organización de forma independiente, y conectalos opcionalmente con tus procesos.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => loadOrgChartList()}
              disabled={isLoading}
              className="flex items-center space-x-1.5 px-3 py-2 min-h-11 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer"
              title="Actualizar listado"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Actualizar</span>
            </button>

            {canCreate && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={handleImportFile}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center space-x-1.5 px-3.5 py-2 min-h-11 rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border border-theme-border text-xs font-semibold cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-theme-accent" />
                  <span>Importar JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(true)}
                  className="flex items-center space-x-1.5 px-4 py-2 min-h-11 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#3B82F6] hover:brightness-110 text-white text-xs font-bold shadow-lg shadow-blue-500/25 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Nuevo Organigrama</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Search & View Mode Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-theme-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por organigrama, oficina, unidad o titular..."
              aria-label="Buscar organigramas por título, código, unidad o titular"
              className="w-full pl-10 pr-4 py-2.5 min-h-11 rounded-xl bg-theme-surface border border-theme-border text-sm text-theme-text focus:outline-none focus:border-theme-accent"
            />
          </div>

          <ViewModeToggle
            mode={viewMode}
            onChange={handleChangeViewMode}
            ariaLabel="Modo de vista de organigramas"
          />
        </div>

        {/* Grid */}
        {filtered.length === 0 ? (
          <div className="bg-theme-surface border border-theme-border rounded-2xl p-12 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-theme-surface-subtle border border-theme-border flex items-center justify-center text-theme-text-muted">
              <Building2 className="w-7 h-7" />
            </div>
            <h2 className="text-base font-bold text-theme-text">
              {orgChartList.length === 0 ? 'Todavía no hay organigramas creados' : 'Sin resultados para tu búsqueda'}
            </h2>
            <p className="text-xs text-theme-text-muted max-w-md mx-auto">
              Podés crear organigramas por oficina o dirección desde una plantilla estándar, desde tu catálogo de unidades o desde cero.
            </p>
            {canCreate && orgChartList.length === 0 && (
              <button
                type="button"
                onClick={() => setIsNewModalOpen(true)}
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-theme-accent text-white text-xs font-bold cursor-pointer mt-2"
              >
                <Plus className="w-4 h-4" />
                <span>Crear primer organigrama</span>
              </button>
            )}
          </div>
        ) : viewMode === 'list' ? (
          <OrgChartListView
            items={filtered}
            canCreate={canCreate}
            onOpen={handleOpen}
            onDuplicate={duplicateOrgChart}
            onExportJson={handleExportJson}
            onDelete={handleDelete}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((item) => {
              const badge = STATUS_BADGE[item.status] || STATUS_BADGE.DRAFT;
              const canDelete = currentUser?.role === 'ADMIN' || item.isOwner;
              return (
                <div
                  key={item.id}
                  className="bg-theme-surface border border-theme-border rounded-2xl p-5 shadow-lg hover:border-theme-accent/40 transition-all flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-theme-accent/15 border border-theme-accent/30 text-theme-accent font-mono text-[11px] font-bold">
                        {item.code}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold ${badge.cls}`}>
                          {badge.label}
                        </span>
                        <span className="px-2 py-0.5 rounded-md border border-theme-border bg-theme-surface-subtle text-[10px] font-mono text-theme-text-muted">
                          {formatOrgVersion(item.version)}
                        </span>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-theme-text line-clamp-2">{item.title}</h3>
                      <p className="text-xs text-theme-text-muted mt-1 truncate">
                        {item.organizationName || 'Organización'}
                        {item.scopeUnit ? ` · ${item.scopeUnit}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-theme-text-muted pt-1">
                      <span className="px-2 py-1 rounded-lg bg-theme-surface-subtle border border-theme-border">
                        {item.nodeCount} {item.nodeCount === 1 ? 'unidad' : 'unidades'}
                      </span>
                      <span
                        className={`px-2 py-1 rounded-lg border ${
                          hasOrgEditAccess(item.myPermission)
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                            : 'bg-sky-500/10 border-sky-500/30 text-sky-400'
                        }`}
                      >
                        {item.isOwner
                          ? 'Propietario'
                          : hasOrgApproveAccess(item.myPermission)
                          ? 'Revisor / Aprobador'
                          : item.myPermission === 'EDITOR'
                          ? 'Editor'
                          : 'Solo Lectura'}
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-theme-border flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpen(item)}
                      className="flex-1 flex items-center justify-center space-x-1.5 px-3 py-2 min-h-10 rounded-xl bg-theme-accent/15 hover:bg-theme-accent/25 text-theme-accent border border-theme-accent/40 text-xs font-bold cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>Abrir</span>
                    </button>

                    {canCreate && (
                      <button
                        type="button"
                        onClick={() => duplicateOrgChart(item.id)}
                        title="Duplicar organigrama"
                        aria-label="Duplicar organigrama"
                        className="p-2 min-h-10 min-w-10 flex items-center justify-center rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text-muted hover:text-theme-text border border-theme-border cursor-pointer"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleExportJson(item)}
                      title="Descargar JSON"
                      aria-label="Descargar JSON"
                      className="p-2 min-h-10 min-w-10 flex items-center justify-center rounded-xl bg-theme-surface-subtle hover:bg-theme-surface text-theme-text-muted hover:text-theme-text border border-theme-border cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                    </button>

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        title="Eliminar organigrama"
                        aria-label="Eliminar organigrama"
                        className="p-2 min-h-10 min-w-10 flex items-center justify-center rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <NewOrgChartModal isOpen={isNewModalOpen} onClose={() => setIsNewModalOpen(false)} />
    </div>
  );
};
