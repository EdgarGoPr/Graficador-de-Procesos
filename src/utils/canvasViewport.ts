import { getLayoutMode } from '../hooks/useBreakpoint';
import { SHEET_SNAP_FRACTIONS } from './bottomSheetSnap';

/**
 * Utilidades de viewport del lienzo para pantallas chicas (PST-118).
 *
 * Los paneles superpuestos se marcan con `data-canvas-obstruction="bottom"` (hoja inferior)
 * o `"right"` (panel lateral en tablet): la "zona visible" del lienzo es el rectángulo del
 * contenedor de React Flow menos lo que tapan esos paneles.
 */

/** Ancho del panel derecho superpuesto en tablet. */
export const TABLET_PANEL_WIDTH = 380;

export interface ScreenRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface CanvasObstructions {
  /** Borde superior (en pantalla) de cada panel que tapa la parte inferior. */
  bottomTops?: number[];
  /** Borde izquierdo (en pantalla) de cada panel que tapa la parte derecha. */
  rightLefts?: number[];
}

/** Función pura: recorta el rectángulo del lienzo con los paneles que lo tapan. Siempre deja al menos un 20 %. */
export function computeVisibleCanvasRect(canvas: ScreenRect, obstructions: CanvasObstructions = {}): ScreenRect {
  const minTop = (obstructions.bottomTops ?? []).reduce((acc, t) => Math.min(acc, t), canvas.bottom);
  const minLeft = (obstructions.rightLefts ?? []).reduce((acc, l) => Math.min(acc, l), canvas.right);
  const minBottom = canvas.top + (canvas.bottom - canvas.top) * 0.2;
  const minRight = canvas.left + (canvas.right - canvas.left) * 0.2;
  return {
    ...canvas,
    bottom: Math.max(minBottom, Math.min(canvas.bottom, minTop)),
    right: Math.max(minRight, Math.min(canvas.right, minLeft))
  };
}

/**
 * Función pura: punto del flujo que hay que pasar a `setCenter` para que el punto `target`
 * (coordenadas de flujo) quede en el centro de la zona visible y no en el centro del contenedor.
 */
export function centerTargetForVisibleArea(
  target: { x: number; y: number },
  canvas: ScreenRect,
  visible: ScreenRect,
  zoom: number
): { x: number; y: number } {
  const z = zoom > 0 ? zoom : 1;
  const dx = (canvas.left + canvas.right) / 2 - (visible.left + visible.right) / 2;
  const dy = (canvas.top + canvas.bottom) / 2 - (visible.top + visible.bottom) / 2;
  return { x: target.x + dx / z, y: target.y + dy / z };
}

/** Rectángulo en pantalla del contenedor de React Flow, o la ventana si todavía no está montado. */
export function getCanvasScreenRect(): ScreenRect {
  const el = document.querySelector('.react-flow');
  if (el) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    }
  }
  return { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
}

const readObstructions = (): Required<CanvasObstructions> => ({
  bottomTops: Array.from(document.querySelectorAll('[data-canvas-obstruction="bottom"]')).map(
    (el) => el.getBoundingClientRect().top
  ),
  rightLefts: Array.from(document.querySelectorAll('[data-canvas-obstruction="right"]')).map(
    (el) => el.getBoundingClientRect().left
  )
});

/** Centro en pantalla de la zona del lienzo que hoy se ve (descuenta los paneles abiertos). */
export function getVisibleCanvasCenter(): { x: number; y: number } {
  const r = computeVisibleCanvasRect(getCanvasScreenRect(), readObstructions());
  return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
}

/**
 * Punto a pasar a `setCenter` para enfocar `target` cuando el panel de Propiedades está
 * (o se está por abrir) en su posición por defecto: hoja al 40 % en móvil, panel derecho en tablet.
 * En escritorio devuelve `target` sin cambios.
 */
export function getFocusCenterWithPanelOpen(target: { x: number; y: number }, zoom: number): { x: number; y: number } {
  const mode = getLayoutMode();
  if (mode === 'desktop') return target;
  const canvas = getCanvasScreenRect();
  const vh = window.visualViewport?.height ?? window.innerHeight;
  const obstructions: CanvasObstructions =
    mode === 'mobile'
      ? { bottomTops: [vh * (1 - SHEET_SNAP_FRACTIONS.peek)] }
      : { rightLefts: [canvas.right - TABLET_PANEL_WIDTH] };
  return centerTargetForVisibleArea(target, canvas, computeVisibleCanvasRect(canvas, obstructions), zoom);
}
