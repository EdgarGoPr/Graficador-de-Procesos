import React, { useState, useMemo } from 'react';
import { useProjectStore } from '../../store/useProjectStore';
import { useCanvasStore } from '../../store/useCanvasStore';
import { useUiStore } from '../../store/useUiStore';
import {
  runProjectQualityAudit,
  type IssueSeverity,
  type QualityIssue
} from '../../services/qualityLinter';
import {
  Shield,
  CheckCircle2,
  X,
  ArrowRight,
  Sparkles,
  Search,
  Layers
} from 'lucide-react';

interface QualityAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QualityAuditModal: React.FC<QualityAuditModalProps> = ({ isOpen, onClose }) => {
  const { currentProject } = useProjectStore();
  const {
    subProcessPath,
    selectNode,
    navigateToSubProcessPath,
    setPendingFocusNodeId
  } = useCanvasStore();
  const { setActiveView, openPropertiesForSelection, showNotification } = useUiStore();
  const [scopeFilter, setScopeFilter] = useState<'ALL_TREE' | 'CURRENT_LEVEL'>('ALL_TREE');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | IssueSeverity>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const report = useMemo(() => {
    if (!currentProject) return null;
    return runProjectQualityAudit(currentProject, subProcessPath);
  }, [currentProject, subProcessPath]);

  if (!isOpen || !currentProject || !report) return null;

  const scopedIssues = report.issues.filter((issue) =>
    scopeFilter === 'ALL_TREE' ? true : Boolean(issue.isCurrentLevel)
  );
  const currentLevelCount = report.issues.filter((issue) => issue.isCurrentLevel).length;
  const scopedCriticalCount = scopedIssues.filter((i) => i.severity === 'CRITICAL').length;
  const scopedWarningCount = scopedIssues.filter((i) => i.severity === 'WARNING').length;
  const scopedSuggestionCount = scopedIssues.filter((i) => i.severity === 'SUGGESTION').length;

  const filteredIssues = scopedIssues.filter((issue) => {
    if (severityFilter !== 'ALL' && issue.severity !== severityFilter) return false;
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      return (
        issue.title.toLowerCase().includes(q) ||
        issue.description.toLowerCase().includes(q) ||
        issue.code.toLowerCase().includes(q) ||
        (issue.levelLabel && issue.levelLabel.toLowerCase().includes(q)) ||
        (issue.nodeTitle && issue.nodeTitle.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const handleFocusNode = (issue: QualityIssue) => {
    if (!issue.nodeId) return;
    const targetPath = issue.subProcessPath || [];
    const currentKey = subProcessPath.map((s) => s.id).join('>');
    const targetKey = targetPath.map((s) => s.id).join('>');

    if (currentKey !== targetKey) {
      navigateToSubProcessPath(targetPath);
    }
    setPendingFocusNodeId(issue.nodeId, 0.9);
    selectNode(issue.nodeId);
    setActiveView('CANVAS');
    openPropertiesForSelection({
      focusField: issue.focusField || 'title',
      returnToQualityAudit: true
    });
    onClose();
    showNotification(
      issue.levelLabel
        ? `Elemento enfocado en ${issue.levelLabel} para corrección`
        : 'Elemento seleccionado y enfocado en el lienzo para corrección',
      'info'
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn">
      <div className="bg-theme-surface border border-theme-border rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden transition-colors">
        {/* Header */}
        <div className="px-6 py-4 border-b border-theme-border flex items-center justify-between bg-theme-surface-subtle shrink-0">
          <div className="flex items-center space-x-3">
            <div
              className="p-2.5 rounded-xl border flex items-center justify-center"
              style={{
                backgroundColor: `${report.gradeColor}15`,
                borderColor: `${report.gradeColor}40`,
                color: report.gradeColor
              }}
            >
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base font-bold text-theme-text">Auditor de Calidad & Normativa BPMN 2.0</h2>
                <span
                  className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold"
                  style={{
                    backgroundColor: `${report.gradeColor}20`,
                    color: report.gradeColor
                  }}
                >
                  Score: {report.healthScore}%
                </span>
              </div>
              <p className="text-xs text-theme-text-muted">
                {report.gradeLabel} &bull; {currentProject.documentControl.documentTitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg text-theme-text-muted hover:text-theme-text hover:bg-theme-surface transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Score & Summary Metrics Bar */}
        <div className="px-6 py-4 bg-theme-surface border-b border-theme-border space-y-2.5 shrink-0">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-theme-surface-subtle border border-theme-border text-center">
              <div className="text-[10px] font-mono uppercase text-theme-text-muted">Puntaje Global</div>
              <div className="text-2xl font-black mt-0.5 font-mono" style={{ color: report.gradeColor }}>
                {report.healthScore}/100
              </div>
            </div>

            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-center">
              <div className="text-[10px] font-mono uppercase text-rose-400 font-bold">Errores Críticos</div>
              <div className="text-2xl font-black text-rose-400 mt-0.5 font-mono">
                {report.criticalCount}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-center">
              <div className="text-[10px] font-mono uppercase text-amber-400 font-bold">Advertencias</div>
              <div className="text-2xl font-black text-amber-400 mt-0.5 font-mono">
                {report.warningCount}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-center">
              <div className="text-[10px] font-mono uppercase text-emerald-400 font-bold">Sugerencias de Mejora</div>
              <div className="text-2xl font-black text-emerald-400 mt-0.5 font-mono">
                {report.suggestionCount}
              </div>
              <div className="text-[10px] text-emerald-300/80 mt-0.5">Opcionales (no restan puntaje)</div>
            </div>
          </div>
          <p className="text-[11px] text-theme-text-muted">
            El puntaje evalúa todo el proceso completo (raíz y subprocesos internos, sin enlaces externos) y no cambia al usar el filtro de nivel.
          </p>
        </div>

        {/* Filter and Search Bar */}
        <div className="px-6 py-3 bg-theme-surface-subtle/50 border-b border-theme-border flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {/* Filtro de alcance: Todo el proceso vs Solo este nivel */}
            <div className="flex items-center bg-theme-surface p-0.5 rounded-lg border border-theme-border">
              <button
                type="button"
                onClick={() => setScopeFilter('ALL_TREE')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  scopeFilter === 'ALL_TREE'
                    ? 'bg-theme-accent text-white shadow-xs font-bold'
                    : 'text-theme-text-muted hover:text-theme-text'
                }`}
              >
                Todo el proceso ({report.issues.length})
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter('CURRENT_LEVEL')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  scopeFilter === 'CURRENT_LEVEL'
                    ? 'bg-theme-accent text-white shadow-xs font-bold'
                    : 'text-theme-text-muted hover:text-theme-text'
                }`}
              >
                Solo este nivel ({currentLevelCount})
              </button>
            </div>

            <div className="flex items-center space-x-1.5 overflow-x-auto">
              <button
                onClick={() => setSeverityFilter('ALL')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  severityFilter === 'ALL'
                    ? 'bg-theme-surface text-theme-accent shadow-xs border border-theme-border'
                    : 'text-theme-text-muted hover:text-theme-text'
                }`}
              >
                Todos ({scopedIssues.length})
              </button>
              <button
                onClick={() => setSeverityFilter('CRITICAL')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  severityFilter === 'CRITICAL'
                    ? 'bg-rose-500/20 text-rose-400 shadow-xs border border-rose-500/40'
                    : 'text-theme-text-muted hover:text-rose-400'
                }`}
              >
                Críticos ({scopedCriticalCount})
              </button>
              <button
                onClick={() => setSeverityFilter('WARNING')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  severityFilter === 'WARNING'
                    ? 'bg-amber-500/20 text-amber-400 shadow-xs border border-amber-500/40'
                    : 'text-theme-text-muted hover:text-amber-400'
                }`}
              >
                Advertencias ({scopedWarningCount})
              </button>
              <button
                onClick={() => setSeverityFilter('SUGGESTION')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  severityFilter === 'SUGGESTION'
                    ? 'bg-emerald-500/20 text-emerald-400 shadow-xs border border-emerald-500/40'
                    : 'text-theme-text-muted hover:text-emerald-400'
                }`}
              >
                Sugerencias ({scopedSuggestionCount})
              </button>
            </div>
          </div>

          <div className="relative min-w-[190px] flex-1 sm:flex-none">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-theme-text-muted" />
            <input
              type="text"
              placeholder="Buscar hallazgo..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1 text-xs rounded-lg bg-theme-surface border border-theme-border text-theme-text focus:outline-none focus:border-theme-accent"
            />
          </div>
        </div>

        {/* Issues List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {filteredIssues.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-[#10B981]">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-theme-text">¡Sin Hallazgos en esta Categoría!</h3>
              <p className="text-xs text-theme-text-muted max-w-md">
                El diagrama cumple satisfactoriamente con los criterios de validación evaluados.
              </p>
            </div>
          ) : (
            filteredIssues.map((issue) => {
              const isCrit = issue.severity === 'CRITICAL';
              const isWarn = issue.severity === 'WARNING';

              const badgeBg = isCrit ? 'bg-rose-500/15 text-rose-400 border-rose-500/30' : isWarn ? 'bg-amber-500/15 text-amber-400 border-amber-500/30' : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
              const borderAccent = isCrit ? 'border-l-rose-500' : isWarn ? 'border-l-amber-500' : 'border-l-emerald-500';

              return (
                <div
                  key={issue.id}
                  className={`p-4 rounded-xl bg-theme-surface-subtle border border-theme-border border-l-4 ${borderAccent} flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-theme-surface-hover/50 transition-colors`}
                >
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex items-center flex-wrap gap-1.5">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${badgeBg}`}>
                        {issue.code}
                      </span>
                      {issue.levelLabel && (
                        <span
                          title={`Nivel: ${issue.levelLabel}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/25 max-w-full truncate"
                        >
                          <Layers className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{issue.levelLabel}</span>
                        </span>
                      )}
                      <span className="text-xs font-bold text-theme-text">{issue.title}</span>
                    </div>
                    <p className="text-xs text-theme-text-muted leading-relaxed">{issue.description}</p>
                    <div className="flex items-center space-x-1 text-[11px] text-[#10B981] font-medium pt-1">
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span>Sugerencia: {issue.suggestion}</span>
                    </div>
                  </div>

                  {issue.nodeId && (
                    <button
                      onClick={() => handleFocusNode(issue)}
                      className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-theme-surface hover:bg-theme-accent hover:text-white border border-theme-border text-xs font-semibold text-theme-text transition-all shrink-0 self-end sm:self-center cursor-pointer"
                      title="Ir al nivel del nodo, acercarlo y abrir el campo en Propiedades"
                    >
                      <span>Corregir</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-theme-border bg-theme-surface-subtle flex items-center justify-between shrink-0">
          <span className="text-xs font-mono text-theme-text-muted">
            {report.stats.totalNodes} elementos BPMN evaluados de {report.stats.projectNodeCount} en el nivel (excluye {report.stats.excludedLaneCount} carril(es) y {report.stats.excludedNoteCount} nota(s)) &bull; {report.stats.totalCheckpoints} checkpoints
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-theme-surface hover:bg-theme-surface-hover text-theme-text rounded-lg text-xs font-semibold border border-theme-border transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
