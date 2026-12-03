import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { resolveSheetSnap, SheetSnap, SHEET_SNAP_FRACTIONS } from '../../utils/bottomSheetSnap';

interface BottomSheetProps {
  isOpen: boolean;
  snap: SheetSnap;
  onSnapChange: (snap: SheetSnap) => void;
  onClose: () => void;
  /** Contenido de la cabecera (pestañas, título). El botón Cerrar lo agrega la hoja. */
  header?: React.ReactNode;
  ariaLabel: string;
  closeLabel?: string;
  /** Marca la hoja como panel que tapa la parte inferior del lienzo. */
  obstructsCanvas?: boolean;
  children: React.ReactNode;
}

const DRAG_THRESHOLD_PX = 6;

const getViewportHeight = (): number => window.visualViewport?.height ?? window.innerHeight;

interface DragState {
  pointerId: number;
  startY: number;
  startFraction: number;
  lastY: number;
  lastT: number;
  velocity: number;
  fraction: number;
  active: boolean;
}

/**
 * Hoja inferior deslizable (PST-118): anclajes al 40 % y al 90 % de la altura visible,
 * asa para arrastrar, botón Cerrar siempre visible y cierre con gesto hacia abajo.
 */
export const BottomSheet: React.FC<BottomSheetProps> = ({
  isOpen,
  snap,
  onSnapChange,
  onClose,
  header,
  ariaLabel,
  closeLabel = 'Cerrar',
  obstructsCanvas = true,
  children
}) => {
  const [dragFraction, setDragFraction] = useState<number | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      suppressClickRef.current = false;
      const fraction = SHEET_SNAP_FRACTIONS[snap];
      dragRef.current = {
        pointerId: e.pointerId,
        startY: e.clientY,
        startFraction: fraction,
        lastY: e.clientY,
        lastT: e.timeStamp,
        velocity: 0,
        fraction,
        active: false
      };
    },
    [snap]
  );

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dy = d.startY - e.clientY;
    if (!d.active) {
      if (Math.abs(dy) < DRAG_THRESHOLD_PX) return;
      d.active = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Algunos navegadores no permiten capturar un puntero ya liberado.
      }
    }
    const vh = getViewportHeight();
    const fraction = Math.min(0.95, Math.max(0.05, d.startFraction + dy / vh));
    const dt = (e.timeStamp - d.lastT) / 1000;
    if (dt > 0) {
      d.velocity = (d.lastY - e.clientY) / vh / dt;
    }
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
    d.fraction = fraction;
    setDragFraction(fraction);
  }, []);

  const finishDrag = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const d = dragRef.current;
      if (!d || d.pointerId !== e.pointerId) return;
      dragRef.current = null;
      if (!d.active) return;
      suppressClickRef.current = true;
      // Si el dedo quedó quieto antes de soltar, no cuenta como "lanzamiento".
      const velocity = e.timeStamp - d.lastT > 120 ? 0 : d.velocity;
      const result = resolveSheetSnap(d.fraction, velocity);
      setDragFraction(null);
      if (result === 'closed') {
        onClose();
      } else {
        onSnapChange(result);
      }
    },
    [onClose, onSnapChange]
  );

  const handleClickCapture = useCallback((e: React.MouseEvent) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);

  if (!isOpen) return null;

  const fraction = dragFraction ?? SHEET_SNAP_FRACTIONS[snap];
  const isFull = dragFraction === null && snap === 'full';

  return (
    <>
      {isFull && (
        <div
          className="fixed inset-0 z-40 bg-black/40"
          onClick={() => onSnapChange('peek')}
          aria-hidden="true"
        />
      )}
      <section
        role="dialog"
        aria-modal={isFull}
        aria-label={ariaLabel}
        data-canvas-obstruction={obstructsCanvas ? 'bottom' : undefined}
        style={{
          height: `${fraction * 100}dvh`,
          transition: dragFraction === null ? 'height 220ms cubic-bezier(0.2, 0.8, 0.2, 1)' : 'none'
        }}
        className="fixed inset-x-0 bottom-0 z-40 flex flex-col bg-theme-surface border-t border-theme-border rounded-t-2xl shadow-[0_-8px_30px_rgba(0,0,0,0.35)] pb-safe select-none"
      >
        {/* Asa + cabecera: toda la franja se puede arrastrar */}
        <div
          className="shrink-0 touch-none cursor-grab active:cursor-grabbing"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onClickCapture={handleClickCapture}
        >
          <div className="flex justify-center pt-1.5">
            <button
              type="button"
              onClick={() => onSnapChange(snap === 'full' ? 'peek' : 'full')}
              className="h-6 w-20 flex items-center justify-center"
              aria-label={snap === 'full' ? 'Reducir panel' : 'Expandir panel'}
            >
              <span className="block h-1.5 w-10 rounded-full bg-theme-text-muted/60" />
            </button>
          </div>
          <div className="flex items-center gap-2 px-3 pb-2">
            <div className="flex-1 min-w-0">{header}</div>
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="h-11 w-11 shrink-0 flex items-center justify-center rounded-xl bg-theme-surface-subtle border border-theme-border text-theme-text-muted hover:text-theme-text"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col overflow-hidden border-t border-theme-border">
          {children}
        </div>
      </section>
    </>
  );
};
