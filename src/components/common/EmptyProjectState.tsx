import React from 'react';
import { FolderOpen, Plus } from 'lucide-react';
import { useUiStore } from '../../store/useUiStore';
import { useAuthStore } from '../../store/useAuthStore';
import { hasUserModuleAccess } from '../../types/auth';

interface EmptyProjectStateProps {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

/**
 * Estado vacío guiado para Lienzo y Vistas cuando no hay ningún proyecto abierto (PST-207 · 1.6).
 */
export const EmptyProjectState: React.FC<EmptyProjectStateProps> = ({
  title,
  description,
  icon: Icon
}) => {
  const { setActiveView, setNewProjectModalOpen } = useUiStore();
  const { currentUser } = useAuthStore();
  const canCreate = hasUserModuleAccess(currentUser, 'CREATE_PROJECTS');

  return (
    <div className="flex-1 h-full flex items-center justify-center bg-theme-bg p-6 transition-colors">
      <div className="max-w-md w-full rounded-2xl bg-theme-surface border border-theme-border shadow-xl p-6 sm:p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-theme-accent/15 border border-theme-accent/30 text-theme-accent flex items-center justify-center">
          <Icon className="w-7 h-7" />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-lg font-extrabold text-theme-text">{title}</h2>
          <p className="text-sm text-theme-text-muted leading-relaxed">{description}</p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => setActiveView('DASHBOARD')}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-theme-accent hover:bg-theme-accent-hover text-white text-sm font-bold shadow-md transition-colors cursor-pointer"
          >
            <FolderOpen className="w-4 h-4 shrink-0" />
            <span>Elegir proyecto</span>
          </button>

          {canCreate && (
            <button
              type="button"
              onClick={() => setNewProjectModalOpen(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-theme-surface-subtle hover:bg-theme-surface-hover border border-theme-border text-theme-text text-sm font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-theme-accent shrink-0" />
              <span>Nuevo proyecto</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
