import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { computeFloatingMenuPosition, type FloatingMenuPlacement, type FloatingMenuRect } from '../../utils/dashboardListView';

export interface FloatingActionMenuItem {
  key: string;
  label: string;
  title?: string;
  ariaLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  danger?: boolean;
  onSelect: (e: React.MouseEvent) => void;
}

interface FloatingActionMenuProps {
  anchorRect: FloatingMenuRect;
  anchorEl?: HTMLElement | null;
  items: FloatingActionMenuItem[];
  onClose: () => void;
  widthPx?: number;
}

/**
 * Menú contextual flotante renderizado por portal en document.body (margin: 0 garantizado,
 * sin heredar space-y-* del contenedor padre). Mide su alto real (incluidos bordes) con
 * useLayoutEffect, abre hacia arriba cuando no cabe debajo del botón sin taparlo, aplica
 * max-height + scroll si no cabe en ningún lado y respeta 8 px de margen (PST-196 / PST-197).
 */
export const FloatingActionMenu: React.FC<FloatingActionMenuProps> = ({
  anchorRect,
  anchorEl,
  items,
  onClose,
  widthPx = 224
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<FloatingMenuPlacement>(() =>
    computeFloatingMenuPosition({
      anchorRect,
      menuWidth: widthPx,
      menuHeight: Math.max(48, items.length * 36 + 16),
      viewportWidth: typeof window !== 'undefined' ? window.innerWidth : 1200,
      viewportHeight: typeof window !== 'undefined' ? window.innerHeight : 800
    })
  );

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const cs = window.getComputedStyle(el);
    const borderY = (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
    const rect = el.getBoundingClientRect();
    const measuredHeight = Math.ceil(Math.max(rect.height, el.scrollHeight + borderY));
    const measuredWidth = Math.ceil(rect.width || el.offsetWidth || widthPx);
    setPlacement(
      computeFloatingMenuPosition({
        anchorRect,
        menuWidth: measuredWidth,
        menuHeight: measuredHeight,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight
      })
    );
  }, [anchorRect, items.length, widthPx]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (menuRef.current && menuRef.current.contains(target)) return;
      // Permitir que el botón disparador haga su propio toggle limpio sin cerrar-y-reabrir
      if (anchorEl && anchorEl.contains(target)) return;
      onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onResize = () => onClose();
    const onScroll = (e: Event) => {
      // No cerrar si el desplazamiento ocurre dentro del propio menú cuando tiene max-height
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      onClose();
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [onClose, anchorEl]);

  const menuNode = (
    <div
      ref={menuRef}
      role="menu"
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        top: placement.top,
        left: placement.left,
        margin: 0,
        width: widthPx,
        maxWidth: 'calc(100vw - 16px)',
        maxHeight: placement.maxHeight,
        backgroundColor: 'var(--theme-surface)'
      }}
      className="!m-0 z-[9999] overflow-y-auto rounded-xl border border-theme-border shadow-2xl p-1.5"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.key}
            role="menuitem"
            type="button"
            title={item.title}
            aria-label={item.ariaLabel}
            onClick={(e) => {
              e.stopPropagation();
              onClose();
              item.onSelect(e);
            }}
            className={`w-full !min-h-0 flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs font-semibold hover:bg-theme-surface-subtle transition-colors cursor-pointer ${
              item.danger ? 'text-rose-500 dark:text-rose-400' : 'text-theme-text'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
    </div>
  );

  if (typeof document === 'undefined' || !document.body) {
    return menuNode;
  }
  return createPortal(menuNode, document.body);
};
