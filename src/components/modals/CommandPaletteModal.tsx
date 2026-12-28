import React, { useState, useEffect, useMemo } from 'react';
import { useUiStore } from '../../store/useUiStore';
import { useProjectStore } from '../../store/useProjectStore';
import { useCanvasStore } from '../../store/useCanvasStore';
import { useOrgChartStore } from '../../store/useOrgChartStore';
import { OrgChartService } from '../../services/orgChartService';
import { formatOrgVersion, type OrgChartSearchIndexItem } from '../../types/orgChart';
import { useIsMobile } from '../../hooks/useBreakpoint';
import { autoLayoutProcessCanvas } from '../../services/autoLayoutAndGeneratorService';
import { resolveVersionKindLabel } from '../../services/processVersionManager';
import { hasCustomEdgeTrajectory } from '../../utils/edgeControlPoints';
import { analyzeManualMissingData, exportFullStandardizedManualPdf } from '../../services/pdfFullManualExportService';
import { MissingDataWarningModal } from './MissingDataWarningModal';
import {
  Search,
  Database,
  Wand2,
  Sparkles,
  FileCheck,
  Table,
  Workflow,
  LayoutDashboard,
  GitGraph,
  GraduationCap,
  Download,
  Network,
  Users,
  X,
  ArrowRight,
  Pencil
} from 'lucide-react';
import { PermissionService } from '../../services/permissionService';
import { isProcessReadOnly } from '../../services/processVersionManager';
import { useAuthStore } from '../../store/useAuthStore';

export const CommandPaletteModal: React.FC = () => {
  const {
    isCommandPaletteOpen,
    setCommandPaletteOpen,
    setActiveView,
    setMasterCatalogsModalOpen,
    setTextToDiagramModalOpen,
    setTutorialModalOpen,
    setInteractiveTourActive,
    setExportCenterModalOpen,
    setAutoLayoutPromptOpen,
    setEditProjectModalOpen,
    showNotification
  } = useUiStore();

  const { currentUser } = useAuthStore();
  const { currentProject, projectList, openProject, setProjectData, pushSnapshot } = useProjectStore();
  const { orgChartList, openOrgChart, loadOrgChartList } = useOrgChartStore();
  const [query, setQuery] = useState('');
  const [missingWarning, setMissingWarning] = useState<string[] | null>(null);
  const [orgUnitsIndex, setOrgUnitsIndex] = useState<OrgChartSearchIndexItem[]>([]);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (!isCommandPaletteOpen) return;
    let cancelled = false;
    void loadOrgChartList();
    OrgChartService.getSearchIndex()
      .then((items) => {
        if (!cancelled) setOrgUnitsIndex(items);
      })
      .catch(() => {
        if (!cancelled) setOrgUnitsIndex([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isCommandPaletteOpen, loadOrgChartList]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setCommandPaletteOpen(!isCommandPaletteOpen);
      } else if (e.key === 'Escape' && isCommandPaletteOpen) {
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCommandPaletteOpen, setCommandPaletteOpen]);

  useEffect(() => {
    if (isCommandPaletteOpen) setQuery('');
  }, [isCommandPaletteOpen]);

  const actions = useMemo(() => {
    const baseActions = [
      {
        id: 'act_pdf_manual',
        title: 'Descargar Manual Oficial de Procedimientos en PDF (ISO 9001 Completo)',
        category: 'Documentación & Exportación',
        icon: Download,
        run: async () => {
          if (!currentProject) {
            showNotification('Abre primero un proyecto para descargar su Manual PDF', 'warning');
            return;
          }
          const missing = analyzeManualMissingData(currentProject);
          if (missing.length > 0) {
            setMissingWarning(missing);
            return;
          }
          const fn = await exportFullStandardizedManualPdf(
            currentProject,
            useCanvasStore.getState().measuredNodeSizes
          );
          showNotification(`Manual PDF descargado: ${fn}`, 'success');
        }
      },
      {
        id: 'act_text_to_diagram',
        title: 'Generar Diagrama BPMN desde Texto o Usar Plantilla Pre-Armada',
        category: 'Optimización del Lienzo',
        icon: Wand2,
        run: () => setTextToDiagramModalOpen(true)
      },
      {
        id: 'act_auto_layout',
        title: 'Auto-Ordenar y Alinear el Lienzo Actual (Magic Auto-Layout)',
        category: 'Optimización del Lienzo',
        icon: Sparkles,
        run: () => {
          if (!currentProject) {
            showNotification('Abre primero un proyecto en el lienzo', 'warning');
            return;
          }
          const hasCustom = (currentProject.edges || []).some((e) => hasCustomEdgeTrajectory(e.data));
          if (hasCustom) {
            setAutoLayoutPromptOpen(true);
            return;
          }
          pushSnapshot('Antes de Auto-Ordenar Lienzo');
          const aligned = autoLayoutProcessCanvas(currentProject, useCanvasStore.getState().measuredNodeSizes);
          setProjectData(aligned);
          setActiveView('CANVAS');
          showNotification('✨ Lienzo auto-ordenado y alineado por carril', 'success');
        }
      },
      {
        id: 'act_abm_catalogs',
        title: 'Abrir Centro Maestro de Catálogos y ABMs (Áreas, Roles, Leyes, Sistemas, Riesgos)',
        category: 'Catálogos & ABMs',
        icon: Database,
        run: () => setMasterCatalogsModalOpen(true)
      },
      {
        id: 'act_tutorial_tour',
        title: 'Iniciar Recorrido Guiado Interactivo (Tutorial Paso a Paso)',
        category: 'Ayuda & Capacitación',
        icon: GraduationCap,
        run: () => setInteractiveTourActive(true)
      },
      {
        id: 'act_tutorial_center',
        title: 'Abrir Manual de Uso y Diccionario Visual BPMN',
        category: 'Ayuda & Capacitación',
        icon: GraduationCap,
        run: () => setTutorialModalOpen(true)
      },
      {
        id: 'act_view_report',
        title: 'Ir a Documento del Proceso & Ficha Complementaria PDF',
        category: 'Navegación',
        icon: FileCheck,
        run: () => setActiveView('REPORT')
      },
      {
        id: 'act_view_sipoc',
        title: 'Ir a Matriz SIPOC (Proveedores, Entradas, Proceso, Salidas, Clientes)',
        category: 'Navegación',
        icon: Table,
        run: () => setActiveView('SIPOC')
      },
      {
        id: 'act_view_raci',
        title: 'Ir a Matriz de Responsabilidades RACI',
        category: 'Navegación',
        icon: Workflow,
        run: () => setActiveView('RACI')
      },
      {
        id: 'act_view_canvas',
        title: 'Ir al Lienzo de Trabajo BPMN 2.0',
        category: 'Navegación',
        icon: GitGraph,
        run: () => setActiveView('CANVAS')
      },
      {
        id: 'act_view_dashboard',
        title: 'Ir al Panel Principal de Proyectos (Dashboard)',
        category: 'Navegación',
        icon: LayoutDashboard,
        run: () => {
          void useProjectStore.getState().flushPendingAutoSave();
          setActiveView('DASHBOARD');
        }
      },
      {
        id: 'act_export_center',
        title: 'Abrir Centro de Exportación (PDF, Word, PNG, SVG, BPMN XML)',
        category: 'Documentación & Exportación',
        icon: Download,
        run: () => setExportCenterModalOpen(true)
      },
      ...(currentProject &&
      PermissionService.canUserManageProjectParticipants(currentUser, currentProject.documentControl) &&
      !isProcessReadOnly(currentProject)
        ? [
            {
              id: 'act_edit_project_meta',
              title: 'Editar ficha del proceso actual (Título, código, autor y unidad)',
              category: 'Proyecto',
              icon: Pencil,
              run: () => setEditProjectModalOpen(true)
            }
          ]
        : [])
    ];

    const projectActions = projectList.slice(0, 12).map((p) => {
      const versionKind = resolveVersionKindLabel(p);
      return {
        id: `proj_${p.fileName}`,
        title: `Abrir Proceso: ${p.documentTitle} (${p.documentCode} v${p.version})`,
        keywords: `${p.documentTitle} ${p.documentCode} v${p.version} ${versionKind} ${p.fileName}`,
        badge: {
          label: versionKind,
          isDraft: versionKind === 'Borrador'
        },
        category: 'Proyectos Disponibles',
        icon: GitGraph,
        run: async () => {
          const ok = await openProject(p.fileName);
          if (ok) setActiveView('CANVAS');
        }
      };
    });

    const orgChartActions = orgChartList.slice(0, 15).map((o) => ({
      id: `org_${o.id}`,
      title: `Organigrama: ${o.code} — ${o.title} (${formatOrgVersion(o.version)})`,
      keywords: `${o.organizationName} ${o.scopeUnit} ${o.searchText || ''}`,
      category: 'Organigramas',
      icon: Network,
      run: async () => {
        const ok = await openOrgChart(o.id);
        if (ok) setActiveView('ORG_EDITOR');
      }
    }));

    const orgUnitActions = orgUnitsIndex.map((u) => ({
      id: `orgunit_${u.orgChartId}_${u.nodeId}`,
      title: `${u.nodeCode ? `${u.nodeCode} · ` : ''}${u.unitName}${u.holderName ? ` — ${u.holderName}` : ''}${u.roleTitle ? ` (${u.roleTitle})` : ''}`,
      keywords: `${u.orgCode} ${u.orgTitle} ${u.nodeCode} ${u.unitName} ${u.holderName} ${u.roleTitle}`,
      category: `Unidad en ${u.orgCode} (${u.orgTitle})`,
      icon: Users,
      run: async () => {
        const ok = await openOrgChart(u.orgChartId, { focusNodeId: u.nodeId });
        if (ok) setActiveView('ORG_EDITOR');
      }
    }));

    return [...baseActions, ...projectActions, ...orgChartActions, ...orgUnitActions];
  }, [
    currentProject,
    projectList,
    orgChartList,
    orgUnitsIndex,
    openProject,
    openOrgChart,
    pushSnapshot,
    setActiveView,
    setExportCenterModalOpen,
    setInteractiveTourActive,
    setMasterCatalogsModalOpen,
    setProjectData,
    setTextToDiagramModalOpen,
    setTutorialModalOpen,
    showNotification
  ]);

  if (!isCommandPaletteOpen) {
    return (
      <MissingDataWarningModal
        isOpen={Boolean(missingWarning)}
        targetLabel="Manual PDF"
        missingItems={missingWarning || []}
        onCancel={() => setMissingWarning(null)}
        onConfirm={async () => {
          setMissingWarning(null);
          if (!currentProject) return;
          const fn = await exportFullStandardizedManualPdf(
            currentProject,
            useCanvasStore.getState().measuredNodeSizes
          );
          showNotification(`Manual PDF descargado: ${fn}`, 'success');
        }}
      />
    );
  }

  const q = query.trim().toLowerCase();
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
  const filtered = actions
    .filter((a) => {
      if (tokens.length === 0) return !a.id.startsWith('orgunit_');
      const extra = 'keywords' in a && typeof a.keywords === 'string' ? a.keywords : '';
      const haystack = `${a.title} ${a.category} ${extra}`.toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    })
    .slice(0, 40);

  return (
    <div
      onClick={() => setCommandPaletteOpen(false)}
      className="ps-modal-overlay fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-black/70 backdrop-blur-sm animate-fadeIn select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Paleta de comandos"
        className="ps-modal-panel ps-touch w-full max-w-2xl bg-theme-surface border border-theme-border rounded-2xl shadow-2xl overflow-hidden"
      >
        {/* Search Input */}
        <div className="ps-modal-header px-4 py-3.5 border-b border-theme-border flex items-center space-x-3 bg-theme-surface-subtle">
          <Search className="w-5 h-5 text-theme-accent shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isMobile ? 'Buscar herramientas, procesos u oficinas' : 'Busca herramientas, procesos, organigramas, unidades o titulares... (Ctrl+K)'}
            aria-label="Buscar comandos, procesos u organigramas"
            className="flex-1 min-w-0 bg-transparent text-sm text-theme-text placeholder-theme-text-muted focus:outline-none"
          />
          <button
            onClick={() => setCommandPaletteOpen(false)}
            aria-label="Cerrar"
            className="p-1 rounded-lg text-theme-text-muted hover:text-theme-text cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="ps-modal-body pb-safe max-h-96 overflow-y-auto p-2 divide-y divide-theme-border/40">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-theme-text-muted">
              No se encontraron comandos ni proyectos que coincidan con &quot;{query}&quot;.
            </div>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              const badge =
                'badge' in item ? (item.badge as { label: string; isDraft: boolean } | undefined) : undefined;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setCommandPaletteOpen(false);
                    item.run();
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl hover:bg-theme-surface-subtle flex items-center justify-between text-left transition-colors group cursor-pointer"
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <div className="p-2 rounded-lg bg-theme-surface-subtle border border-theme-border text-theme-accent group-hover:bg-theme-accent group-hover:text-white transition-colors">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div className="text-xs font-bold text-theme-text truncate">{item.title}</div>
                        {badge && (
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold shrink-0 ${
                              badge.isDraft
                                ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                                : 'bg-sky-500/15 border-sky-500/35 text-sky-300'
                            }`}
                          >
                            {badge.label}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-theme-text-muted">{item.category}</div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-theme-text-muted group-hover:text-theme-accent shrink-0" />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

