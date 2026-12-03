import React from 'react';
import { X, Shield, GraduationCap, Sparkles, Sun, Moon, Palette, LogOut, Check } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useUiStore } from '../../store/useUiStore';
import { MobileDrawer } from '../common/MobileDrawer';
import { LogoPS } from '../common/LogoPS';

export interface NavItem {
  key: string;
  label: string;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
  iconClass?: string;
  onClick: () => void;
  active?: boolean;
  danger?: boolean;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

interface MobileNavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  /** Secciones armadas por el header con sus mismas acciones y permisos. */
  sections: NavSection[];
}

const NavRow: React.FC<{ item: NavItem; onDone: () => void }> = ({ item, onDone }) => {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={() => {
        onDone();
        item.onClick();
      }}
      aria-current={item.active ? 'page' : undefined}
      className={`w-full min-h-12 flex items-center gap-3 px-3 py-2 rounded-xl text-left transition-colors ${
        item.active ? 'bg-theme-accent/15 border border-theme-accent/40' : 'hover:bg-theme-surface-subtle active:bg-theme-surface-subtle'
      }`}
    >
      <span className="h-9 w-9 shrink-0 rounded-lg bg-theme-surface-subtle border border-theme-border/60 flex items-center justify-center">
        <Icon className={`w-5 h-5 ${item.iconClass ?? 'text-theme-accent'}`} />
      </span>
      <span className="flex-1 min-w-0">
        <span className={`block text-sm font-semibold truncate ${item.danger ? 'text-red-400' : 'text-theme-text'}`}>
          {item.label}
        </span>
        {item.description && (
          <span className="block text-xs text-theme-text-muted truncate">{item.description}</span>
        )}
      </span>
      {item.active && <Check className="w-5 h-5 text-theme-accent shrink-0" />}
    </button>
  );
};

/** Menú principal en móvil (PST-119): hoja lateral con todas las acciones del header y del usuario. */
export const MobileNavDrawer: React.FC<MobileNavDrawerProps> = ({ isOpen, onClose, sections }) => {
  const { currentUser, setAdminConsoleOpen, logout } = useAuthStore();
  const { theme, toggleTheme, setThemeModalOpen, setTutorialModalOpen, setInteractiveTourActive } = useUiStore();

  const isAdmin = currentUser?.role === 'ADMIN';
  const userSection: NavSection = {
    title: 'Usuario',
    items: [
      ...(isAdmin
        ? [{
            key: 'admin',
            label: 'Consola de Administración',
            description: 'Usuarios, permisos, catálogos y auditoría',
            icon: Shield,
            onClick: () => setAdminConsoleOpen(true)
          }]
        : []),
      {
        key: 'tutorials',
        label: 'Centro de Tutoriales y Guía',
        icon: GraduationCap,
        iconClass: 'text-emerald-400',
        onClick: () => setTutorialModalOpen(true)
      },
      {
        key: 'tour',
        label: 'Tour Guiado Interactivo',
        icon: Sparkles,
        iconClass: 'text-amber-400',
        onClick: () => setInteractiveTourActive(true)
      },
      {
        key: 'theme',
        label: theme === 'dark' ? 'Cambiar a Modo Claro' : 'Cambiar a Modo Oscuro',
        icon: theme === 'dark' ? Sun : Moon,
        iconClass: theme === 'dark' ? 'text-amber-400' : 'text-theme-accent',
        onClick: toggleTheme
      },
      {
        key: 'palette',
        label: 'Paleta de Colores & Temas',
        icon: Palette,
        iconClass: 'text-purple-400',
        onClick: () => setThemeModalOpen(true)
      },
      {
        key: 'logout',
        label: 'Cerrar Sesión',
        icon: LogOut,
        iconClass: 'text-red-400',
        danger: true,
        onClick: logout
      }
    ]
  };

  const allSections = [...sections.filter((s) => s.items.length > 0), userSection];

  return (
    <MobileDrawer side="right" modal isOpen={isOpen} onClose={onClose} ariaLabel="Menú principal" widthClass="w-[min(360px,92vw)]">
      <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 border-b border-theme-border">
        <LogoPS size="sm" showSubtitle={false} />
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar menú"
          className="h-11 w-11 flex items-center justify-center rounded-xl bg-theme-surface-subtle border border-theme-border text-theme-text-muted"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {currentUser && (
        <div className="shrink-0 flex items-center gap-3 px-4 py-3 border-b border-theme-border bg-theme-surface-subtle/60">
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-theme-accent to-indigo-500 flex items-center justify-center text-white font-bold text-base shrink-0">
            {currentUser.fullName?.charAt(0).toUpperCase() || 'U'}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-theme-text truncate">{currentUser.fullName}</div>
            <div className="text-xs text-theme-text-muted truncate">
              {isAdmin ? 'Administrador' : 'Usuario'}
            </div>
          </div>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto overscroll-contain px-2 py-2 space-y-3">
        {allSections.map((section) => (
          <section key={section.title}>
            <h3 className="px-3 pt-1 pb-1 text-xs font-bold uppercase tracking-wider text-theme-text-muted">
              {section.title}
            </h3>
            <div className="space-y-1">
              {section.items.map((item) => (
                <NavRow key={item.key} item={item} onDone={onClose} />
              ))}
            </div>
          </section>
        ))}
      </nav>
    </MobileDrawer>
  );
};
