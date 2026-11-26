/**
 * Geometría de la exportación PNG (PST-117): bounding box real del diagrama y
 * escala segura según los límites del canvas del navegador.
 */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Límites prácticos de un <canvas> en Chrome, Edge, Firefox y Safari. */
export const CANVAS_MAX_SIDE = 16384;
export const CANVAS_MAX_AREA = 120_000_000;

/** Margen uniforme alrededor del diagrama, en píxeles lógicos (zoom 1). */
export const EXPORT_MARGIN = 40;

function isUsable(r: Rect | null | undefined): r is Rect {
  return (
    !!r &&
    Number.isFinite(r.x) &&
    Number.isFinite(r.y) &&
    Number.isFinite(r.width) &&
    Number.isFinite(r.height) &&
    r.width > 0 &&
    r.height > 0
  );
}

/** Unión de rectángulos; ignora los vacíos o inválidos. Devuelve null si no queda ninguno. */
export function unionRects(rects: ReadonlyArray<Rect | null | undefined>): Rect | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of rects) {
    if (!isUsable(r)) continue;
    minX = Math.min(minX, r.x);
    minY = Math.min(minY, r.y);
    maxX = Math.max(maxX, r.x + r.width);
    maxY = Math.max(maxY, r.y + r.height);
  }
  if (minX === Infinity) return null;
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/**
 * Agrega el margen y lleva el rectángulo a píxeles enteros (piso del origen,
 * techo del extremo), para que el PNG mida exactamente tamaño lógico × escala.
 */
export function expandToIntegerRect(rect: Rect, margin: number = EXPORT_MARGIN): Rect {
  const x = Math.floor(rect.x - margin);
  const y = Math.floor(rect.y - margin);
  const right = Math.ceil(rect.x + rect.width + margin);
  const bottom = Math.ceil(rect.y + rect.height + margin);
  return { x, y, width: right - x, height: bottom - y };
}

export interface SafeScale {
  scale: number;
  /** true si la escala pedida no entraba y se bajó. */
  reduced: boolean;
  pixelWidth: number;
  pixelHeight: number;
}

/**
 * Mayor escala ≤ pedida que respeta los límites del canvas. Si hay que bajarla,
 * se redondea hacia abajo a dos decimales.
 */
export function computeSafeScale(
  width: number,
  height: number,
  requested: number,
  limits: { maxSide?: number; maxArea?: number } = {}
): SafeScale {
  const maxSide = limits.maxSide ?? CANVAS_MAX_SIDE;
  const maxArea = limits.maxArea ?? CANVAS_MAX_AREA;
  if (!(width > 0) || !(height > 0)) throw new Error('El diagrama no tiene tamaño exportable.');

  const bySide = Math.min(maxSide / width, maxSide / height);
  const byArea = Math.sqrt(maxArea / (width * height));
  const max = Math.min(bySide, byArea);

  if (requested <= max) {
    return {
      scale: requested,
      reduced: false,
      pixelWidth: Math.round(width * requested),
      pixelHeight: Math.round(height * requested)
    };
  }
  const scale = Math.floor(max * 100) / 100;
  if (scale <= 0) throw new Error('El diagrama es demasiado grande para exportarlo como imagen.');
  return {
    scale,
    reduced: true,
    pixelWidth: Math.floor(width * scale),
    pixelHeight: Math.floor(height * scale)
  };
}
