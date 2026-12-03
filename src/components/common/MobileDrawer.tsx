import React, { useEffect } from 'react';

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  side: 'left' | 'right';
  ariaLabel: string;
  /**
   * `true`: menú modal a pantalla completa con fondo oscuro (menú del header).
   * `false`: panel superpuesto al lienzo, sin fondo, para seguir tocando nodos (tablet).
   */
  modal?: boolean;
  widthClass?: string;
  children: React.ReactNode;
}

/** Panel lateral superpuesto (PST-118). Nunca empuja ni achica el lienzo. */
export const MobileDrawer: React.FC<MobileDrawerProps> = ({
  isOpen,
  onClose,
  side,
  ariaLabel,
  modal = false,
  widthClass = 'w-[min(360px,88vw)]',
  children
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const position = modal ? 'fixed inset-y-0 z-50 pt-safe pb-safe' : 'absolute inset-y-0 z-30';
  const edge = side === 'left' ? 'left-0 border-r' : 'right-0 border-l';

  return (
    <>
      {modal && <div className="fixed inset-0 z-50 bg-black/50" onClick={onClose} aria-hidden="true" />}
      <aside
        role="dialog"
        aria-modal={modal}
        aria-label={ariaLabel}
        className={`${position} ${edge} ${widthClass} bg-theme-surface border-theme-border shadow-2xl flex flex-col overflow-hidden`}
      >
        {children}
      </aside>
    </>
  );
};
