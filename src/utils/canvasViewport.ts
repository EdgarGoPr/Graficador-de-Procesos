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

export interface ViewportBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Rectángulo en pantalla de la zona libre actual (descuenta paneles superpuestos). */
export function getVisibleCanvasScreenRect(): ScreenRect {
  return computeVisibleCanvasRect(getCanvasScreenRect(), readObstructions());
}

/** Convierte un viewport + dimensiones visibles a rectángulo en coordenadas del flujo. */
export function computeVisibleFlowRect(
  canvasRect: ScreenRect,
  viewport: { x: number; y: number; zoom: number },
  obstructions?: CanvasObstructions
): { minX: number; minY: number; maxX: number; maxY: number } {
  const visible = computeVisibleCanvasRect(canvasRect, obstructions);
  const zoom = viewport.zoom > 0 ? viewport.zoom : 1;
  return {
    minX: (visible.left - canvasRect.left - viewport.x) / zoom,
    minY: (visible.top - canvasRect.top - viewport.y) / zoom,
    maxX: (visible.right - canvasRect.left - viewport.x) / zoom,
    maxY: (visible.bottom - canvasRect.top - viewport.y) / zoom
  };
}

/**
 * Calcula el viewport óptimo al abrir un proyecto o entrar a un subproceso (PST-207 · 1.3):
 * - Descuenta paneles/obstrucciones para medir el espacio libre real;
 * - Mantiene un zoom mínimo legible (`minReadableZoom = 0.6`);
 * - Si el diagrama completo entra a >= 0.6 lo encuadra entero; si no, encuadra el Evento de Inicio
 *   (o nodo más a la izquierda) cómodamente a la izquierda con zoom 0.6.
 */
export function computeProjectOpenViewport(params: {
  nodeBoxes: ViewportBox[];
  startNodeBox?: ViewportBox | null;
  canvasRect: ScreenRect;
  obstructions?: CanvasObstructions;
  minReadableZoom?: number;
  maxZoom?: number;
  padding?: number;
}): { x: number; y: number; zoom: number; framedMode: 'fit_all' | 'start_event' } {
  const {
    nodeBoxes,
    startNodeBox,
    canvasRect,
    obstructions,
    minReadableZoom = 0.6,
    maxZoom = 1,
    padding = 0.1
  } = params;

  const visible = computeVisibleCanvasRect(canvasRect, obstructions);
  const visW = Math.max(120, visible.right - visible.left);
  const visH = Math.max(120, visible.bottom - visible.top);
  const visLocalLeft = visible.left - canvasRect.left;
  const visLocalTop = visible.top - canvasRect.top;

  if (nodeBoxes.length === 0) {
    return { x: visLocalLeft + 40, y: visLocalTop + 40, zoom: Math.min(maxZoom, Math.max(minReadableZoom, 0.85)), framedMode: 'fit_all' };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let leftMost = nodeBoxes[0];

  for (const b of nodeBoxes) {
    if (b.x < minX) minX = b.x;
    if (b.y < minY) minY = b.y;
    if (b.x + b.width > maxX) maxX = b.x + b.width;
    if (b.y + b.height > maxY) maxY = b.y + b.height;
    if (b.x < leftMost.x) leftMost = b;
  }

  const diagW = Math.max(1, maxX - minX);
  const diagH = Math.max(1, maxY - minY);
  const fitZoom = Math.min(
    (visW * (1 - 2 * padding)) / diagW,
    (visH * (1 - 2 * padding)) / diagH,
    maxZoom
  );

  if (fitZoom >= minReadableZoom) {
    const diagramCenterX = (minX + maxX) / 2;
    const diagramCenterY = (minY + maxY) / 2;
    return {
      zoom: fitZoom,
      x: visLocalLeft + visW / 2 - diagramCenterX * fitZoom,
      y: visLocalTop + visH / 2 - diagramCenterY * fitZoom,
      framedMode: 'fit_all'
    };
  }

  const anchor = startNodeBox || leftMost;
  const anchorCenterY = anchor.y + anchor.height / 2;
  const leftMargin = Math.max(40, Math.min(96, visW * 0.08));
  return {
    zoom: minReadableZoom,
    x: visLocalLeft + leftMargin - anchor.x * minReadableZoom,
    y: visLocalTop + visH / 2 - anchorCenterY * minReadableZoom,
    framedMode: 'start_event'
  };
}

/**
 * Punto a pasar a `setCenter` para enfocar `target` cuando el panel de Propiedades está
 * (o se está por abrir) en su posición por defecto: hoja al 40 % en móvil, panel derecho en tablet.
 * En escritorio devuelve `target` sin cambios (porque el panel encoge `.react-flow` en flex).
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
