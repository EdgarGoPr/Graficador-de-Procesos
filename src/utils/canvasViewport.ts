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

/** Ancho por defecto del panel derecho abierto y su mini-dock contraído en escritorio. */
export const DESKTOP_RIGHT_PANEL_WIDTH = 360;
export const DESKTOP_RIGHT_DOCK_WIDTH = 48;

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

const toScreenRect = (el: Element | null): ScreenRect | null => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return null;
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
};

export interface CanvasUiOverlays {
  breadcrumbsRect?: ScreenRect | null;
  minimapRect?: ScreenRect | null;
  controlsRect?: ScreenRect | null;
  mobileToolbarRect?: ScreenRect | null;
  toastRect?: ScreenRect | null;
  obstructions?: CanvasObstructions;
}

const readObstructions = (): Required<CanvasObstructions> => ({
  bottomTops: Array.from(document.querySelectorAll('[data-canvas-obstruction="bottom"]')).map(
    (el) => el.getBoundingClientRect().top
  ),
  rightLefts: Array.from(document.querySelectorAll('[data-canvas-obstruction="right"]')).map(
    (el) => el.getBoundingClientRect().left
  )
});

export function readCanvasUiOverlays(): CanvasUiOverlays {
  if (typeof document === 'undefined') return {};
  return {
    breadcrumbsRect: toScreenRect(document.querySelector('[data-canvas-breadcrumbs="true"]')),
    minimapRect: toScreenRect(document.querySelector('.react-flow__minimap')),
    controlsRect: toScreenRect(document.querySelector('.react-flow__controls')),
    mobileToolbarRect: toScreenRect(document.querySelector('[data-canvas-mobile-toolbar="true"]')),
    toastRect: toScreenRect(document.querySelector('[role="status"]')),
    obstructions: readObstructions()
  };
}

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

function screenRectToFlowBox(
  rect: ScreenRect,
  canvasRect: ScreenRect,
  viewport: { x: number; y: number; zoom: number }
): ViewportBox {
  const zoom = viewport.zoom > 0 ? viewport.zoom : 1;
  return {
    x: (rect.left - canvasRect.left - viewport.x) / zoom,
    y: (rect.top - canvasRect.top - viewport.y) / zoom,
    width: Math.max(0, rect.right - rect.left) / zoom,
    height: Math.max(0, rect.bottom - rect.top) / zoom
  };
}

function rectsOverlap(a: ScreenRect, b: ScreenRect, pad = 0): boolean {
  return (
    a.left < b.right + pad &&
    b.left < a.right + pad &&
    a.top < b.bottom + pad &&
    b.top < a.bottom + pad
  );
}

/**
 * Calcula el área visible segura al agregar elementos desde la paleta o móvil,
 * descontando el panel derecho YA abierto (predictivo si todavía está cerrado), migas, minimapa y aviso (PST-207).
 */
export function computeProjectedInsertionArea(params: {
  canvasRect: ScreenRect;
  viewport: { x: number; y: number; zoom: number };
  layoutMode: 'desktop' | 'tablet' | 'mobile';
  isRightPanelOpen: boolean;
  viewportHeight?: number;
  overlays?: CanvasUiOverlays;
}): {
  safeScreenRect: ScreenRect;
  visibleFlowArea: { minX: number; minY: number; maxX: number; maxY: number };
  uiObstaclesFlow: ViewportBox[];
} {
  const {
    canvasRect,
    viewport,
    layoutMode,
    isRightPanelOpen,
    viewportHeight = 800,
    overlays = {}
  } = params;

  const extraRightLefts = [...(overlays.obstructions?.rightLefts ?? [])];
  const extraBottomTops = [...(overlays.obstructions?.bottomTops ?? [])];

  // Si el panel derecho está por abrirse tras el clic, descontar el ancho que va a ocupar
  if (layoutMode === 'desktop' && !isRightPanelOpen) {
    extraRightLefts.push(canvasRect.right - (DESKTOP_RIGHT_PANEL_WIDTH - DESKTOP_RIGHT_DOCK_WIDTH));
  } else if (layoutMode === 'tablet' && !isRightPanelOpen) {
    extraRightLefts.push(canvasRect.right - TABLET_PANEL_WIDTH);
  } else if (layoutMode === 'mobile' && !isRightPanelOpen) {
    extraBottomTops.push(viewportHeight * (1 - SHEET_SNAP_FRACTIONS.peek));
  }

  const baseVisible = computeVisibleCanvasRect(canvasRect, {
    rightLefts: extraRightLefts,
    bottomTops: extraBottomTops
  });

  // Descontar franja superior de migas dentro del canvas
  const crumbsBottom =
    overlays.breadcrumbsRect && overlays.breadcrumbsRect.bottom > baseVisible.top
      ? Math.min(baseVisible.bottom - 80, overlays.breadcrumbsRect.bottom + 10)
      : baseVisible.top + 48;

  const safeScreenRect: ScreenRect = {
    left: baseVisible.left + 8,
    top: Math.max(baseVisible.top + 8, crumbsBottom),
    right: baseVisible.right - 8,
    bottom: baseVisible.bottom - 8
  };

  const visibleFlowArea = computeVisibleFlowRect(canvasRect, viewport, {
    rightLefts: [safeScreenRect.right],
    bottomTops: [safeScreenRect.bottom]
  });
  // Ajustar también minX y minY con safeScreenRect
  const zoom = viewport.zoom > 0 ? viewport.zoom : 1;
  visibleFlowArea.minX = (safeScreenRect.left - canvasRect.left - viewport.x) / zoom;
  visibleFlowArea.minY = (safeScreenRect.top - canvasRect.top - viewport.y) / zoom;

  const uiObstaclesFlow: ViewportBox[] = [];
  if (overlays.minimapRect) {
    // Si el panel derecho va a deslizarse hacia la izquierda (desktop), proyectar también la futura posición del MiniMap
    const shiftX =
      layoutMode === 'desktop' && !isRightPanelOpen
        ? -(DESKTOP_RIGHT_PANEL_WIDTH - DESKTOP_RIGHT_DOCK_WIDTH)
        : 0;
    uiObstaclesFlow.push(
      screenRectToFlowBox(
        {
          left: overlays.minimapRect.left + shiftX,
          top: overlays.minimapRect.top,
          right: overlays.minimapRect.right + shiftX,
          bottom: overlays.minimapRect.bottom
        },
        canvasRect,
        viewport
      )
    );
  }
  if (overlays.controlsRect && rectsOverlap(overlays.controlsRect, safeScreenRect, 8)) {
    uiObstaclesFlow.push(screenRectToFlowBox(overlays.controlsRect, canvasRect, viewport));
  }
  if (overlays.mobileToolbarRect && rectsOverlap(overlays.mobileToolbarRect, safeScreenRect, 8)) {
    uiObstaclesFlow.push(screenRectToFlowBox(overlays.mobileToolbarRect, canvasRect, viewport));
  }
  if (overlays.toastRect && rectsOverlap(overlays.toastRect, safeScreenRect, 8)) {
    uiObstaclesFlow.push(screenRectToFlowBox(overlays.toastRect, canvasRect, viewport));
  }

  return { safeScreenRect, visibleFlowArea, uiObstaclesFlow };
}

/**
 * Comprueba si un nodo nuevo quedó 100 % visible dentro del área segura (sin cubrirlo panel, migas, minimapa, controles ni aviso).
 * Si no se ve completo, devuelve el viewport de paneo mínimo necesario conservando exactamente el zoom actual.
 */
export function computeViewportPanToRevealBox(params: {
  box: ViewportBox;
  canvasRect: ScreenRect;
  viewport: { x: number; y: number; zoom: number };
  overlays?: CanvasUiOverlays;
  paddingPx?: number;
}): { x: number; y: number; zoom: number } | null {
  const { box, canvasRect, viewport, overlays = {}, paddingPx = 20 } = params;
  const zoom = viewport.zoom > 0 ? viewport.zoom : 1;
  const baseVisible = computeVisibleCanvasRect(canvasRect, overlays.obstructions);

  const safeTop =
    overlays.breadcrumbsRect && overlays.breadcrumbsRect.bottom > baseVisible.top
      ? Math.min(baseVisible.bottom - 80, overlays.breadcrumbsRect.bottom + 12)
      : baseVisible.top + paddingPx;

  const safe: ScreenRect = {
    left: baseVisible.left + paddingPx,
    top: safeTop,
    right: baseVisible.right - paddingPx,
    bottom: baseVisible.bottom - paddingPx
  };

  const toScreenBox = (vx: number, vy: number): ScreenRect => ({
    left: canvasRect.left + vx + box.x * zoom,
    top: canvasRect.top + vy + box.y * zoom,
    right: canvasRect.left + vx + (box.x + box.width) * zoom,
    bottom: canvasRect.top + vy + (box.y + box.height) * zoom
  });

  const screenBox = toScreenBox(viewport.x, viewport.y);

  const uiBlockers: ScreenRect[] = [];
  if (overlays.minimapRect) uiBlockers.push(overlays.minimapRect);
  if (overlays.controlsRect) uiBlockers.push(overlays.controlsRect);
  if (overlays.mobileToolbarRect) uiBlockers.push(overlays.mobileToolbarRect);
  if (overlays.toastRect) uiBlockers.push(overlays.toastRect);

  const isInsideSafe = (sb: ScreenRect) =>
    sb.left >= safe.left && sb.right <= safe.right && sb.top >= safe.top && sb.bottom <= safe.bottom;
  const hitsAnyBlocker = (sb: ScreenRect) => uiBlockers.some((b) => rectsOverlap(sb, b, 10));

  if (isInsideSafe(screenBox) && !hitsAnyBlocker(screenBox)) {
    return null;
  }

  let nextX = viewport.x;
  let nextY = viewport.y;

  const safeW = Math.max(40, safe.right - safe.left);
  const safeH = Math.max(40, safe.bottom - safe.top);
  const boxScreenW = box.width * zoom;
  const boxScreenH = box.height * zoom;

  if (boxScreenW >= safeW) {
    nextX = (safe.left + safe.right) / 2 - canvasRect.left - (box.x + box.width / 2) * zoom;
  } else if (screenBox.right > safe.right) {
    nextX -= screenBox.right - safe.right;
  } else if (screenBox.left < safe.left) {
    nextX += safe.left - screenBox.left;
  }

  if (boxScreenH >= safeH) {
    nextY = (safe.top + safe.bottom) / 2 - canvasRect.top - (box.y + box.height / 2) * zoom;
  } else if (screenBox.bottom > safe.bottom) {
    nextY -= screenBox.bottom - safe.bottom;
  } else if (screenBox.top < safe.top) {
    nextY += safe.top - screenBox.top;
  }

  const candidateBox = toScreenBox(nextX, nextY);
  if (hitsAnyBlocker(candidateBox)) {
    // Probar posiciones desplazadas dentro del área segura buscando la de menor movimiento que esquive todos los overlays
    const blockerTop = uiBlockers.reduce((acc, b) => Math.min(acc, b.top - 12), safe.bottom);
    const leftBandRight = overlays.mobileToolbarRect
      ? Math.min(safe.right, overlays.mobileToolbarRect.left - 12)
      : overlays.minimapRect
        ? Math.min(safe.right, overlays.minimapRect.left - 12)
        : safe.right;

    const targetTargets: Array<{ cx: number; cy: number }> = [
      // Centro arriba de los overlays inferiores (controles/minimapa/aviso) y a la izquierda de la barra móvil
      {
        cx: (safe.left + Math.max(safe.left + boxScreenW, leftBandRight)) / 2,
        cy: (safe.top + Math.max(safe.top + boxScreenH, blockerTop)) / 2
      },
      // Esquina superior izquierda segura
      {
        cx: safe.left + boxScreenW / 2,
        cy: safe.top + boxScreenH / 2
      },
      // Centro vertical izquierdo evitando minimapa/barra móvil a la derecha
      {
        cx: safe.left + boxScreenW / 2,
        cy: (safe.top + safe.bottom) / 2
      },
      // Centro general del área segura
      {
        cx: (safe.left + safe.right) / 2,
        cy: (safe.top + safe.bottom) / 2
      }
    ];

    let bestVp: { x: number; y: number } | null = null;
    let bestScore = Infinity;

    for (const target of targetTargets) {
      const candX = target.cx - canvasRect.left - (box.x + box.width / 2) * zoom;
      const candY = target.cy - canvasRect.top - (box.y + box.height / 2) * zoom;
      const sb = toScreenBox(candX, candY);
      const inside = isInsideSafe(sb);
      const hits = hitsAnyBlocker(sb);
      const dist = Math.hypot(candX - viewport.x, candY - viewport.y);
      const score = (inside ? 0 : 100000) + (hits ? 10000 : 0) + dist;
      if (score < bestScore) {
        bestScore = score;
        bestVp = { x: candX, y: candY };
      }
    }

    if (bestVp) {
      nextX = bestVp.x;
      nextY = bestVp.y;
    }
  }

  return { x: nextX, y: nextY, zoom };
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
