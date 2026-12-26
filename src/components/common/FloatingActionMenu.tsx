import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { computeFloatingMenuPosition, type FloatingMenuPlacement, type FloatingMenuRect } from '../../utils/dashboardListView';

export interface FloatingActionMenuItem {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  danger?: boolean;
  onSelect: (e: React.MouseEvent) => void;
}

interface FloatingActionMenuProps {
  anchorRect: FloatingMenuRect;
  items: FloatingActionMenuItem[];
  onClose: () => void;
  widthPx?: number;
}

/**
 * Menú contextual flotante (position: fixed) que mide su alto real tras montarse,
 * abre hacia arriba cuando no entra debajo del botón y aplica max-height + scroll
 * si no cabe completo en ningún lado, respetando 8 px de margen con los bordes (PST-196).
 */
export const FloatingActionMenu: React.FC<FloatingActionMenuProps> = ({
  anchorRect,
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
    const measuredHeight = el.scrollHeight || el.offsetHeight;
    const measuredWidth = el.offsetWidth || widthPx;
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
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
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
  }, [onClose]);

  return (
    <div
      ref={menuRef}
      role="menu"
      style={{
        position: 'fixed',
        top: placement.top,
        left: placement.left,
        width: widthPx,
        maxWidth: 'calc(100vw - 16px)',
        maxHeight: placement.maxHeight,
        backgroundColor: 'var(--theme-surface)'
      }}
      className="z-50 overflow-y-auto rounded-xl border border-theme-border shadow-2xl p-1.5"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.key}
            role="menuitem"
            type="button"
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
};
