import React from 'react';
import { LayoutGrid, List } from 'lucide-react';
import type { DashboardViewMode } from '../../utils/dashboardListView';

interface ViewModeToggleProps {
  mode: DashboardViewMode;
  onChange: (mode: DashboardViewMode) => void;
  ariaLabel?: string;
}

/**
 * Selector accesible "Tarjetas / Lista" para Proyectos y Organigramas (PST-195).
 */
export const ViewModeToggle: React.FC<ViewModeToggleProps> = ({
  mode,
  onChange,
  ariaLabel = 'Cambiar vista de visualización'
}) => {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex items-center p-1 rounded-xl bg-theme-surface border border-theme-border shrink-0"
    >
      <button
        type="button"
        aria-label="Vista de tarjetas"
        aria-pressed={mode === 'cards'}
        onClick={() => onChange('cards')}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-accent ${
          mode === 'cards'
            ? 'bg-theme-accent/15 text-theme-accent border border-theme-accent/40 shadow-xs'
            : 'text-theme-text-muted hover:text-theme-text border border-transparent'
        }`}
      >
        <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
        <span>Tarjetas</span>
      </button>
      <button
        type="button"
        aria-label="Vista de lista"
        aria-pressed={mode === 'list'}
        onClick={() => onChange('list')}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-accent ${
          mode === 'list'
            ? 'bg-theme-accent/15 text-theme-accent border border-theme-accent/40 shadow-xs'
            : 'text-theme-text-muted hover:text-theme-text border border-transparent'
        }`}
      >
        <List className="w-3.5 h-3.5 shrink-0" />
        <span>Lista</span>
      </button>
    </div>
  );
};
