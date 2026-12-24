import { DEFAULT_PAGE_DIMENSIONS, type PageFormat, type PageOrientation } from '../types/printFrame';

export type PosterColumnsOption = 'auto' | number;

export interface PosterRectPx {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PosterLaneBandPx {
  id: string;
  title: string;
  colorHex: string;
  y: number;
  height: number;
  /** Límite derecho (px canvas) del encabezado nativo del carril (w-64 = 256 px * scale). */
  headerRightPx: number;
}

export interface PosterLaneOverlayMm {
  id: string;
  title: string;
  colorHex: string;
  topMm: number;
  heightMm: number;
}

export const DEFAULT_LANE_GUTTER_MM = 8;

/**
 * Resuelve el color real del carril con la misma precedencia que el encabezado nativo
 * de la hoja 1 en `SwimlaneNode.tsx` (customHeaderBgColor -> customBgColor -> customBorderColor).
 */
export function resolvePoolLaneColorHex(laneData: Record<string, unknown> | undefined): string {
  if (!laneData) return '#38BDF8';
  const candidates = [
    laneData.customHeaderBgColor,
    laneData.customBgColor,
    laneData.customBorderColor
  ];
  for (const raw of candidates) {
    if (typeof raw === 'string' && raw.trim().length > 0) {
      return raw.trim();
    }
  }
  return '#38BDF8';
}

export interface PosterLayoutOptions {
  logicalWidth: number;
  logicalHeight: number;
  pixelWidth: number;
  pixelHeight: number;
  format?: PageFormat;
  orientation?: PageOrientation;
  columns?: PosterColumnsOption;
  includeHeaderFooter?: boolean;
  marginMm?: number;
  /** Margen izquierdo dedicado (mm) para etiquetas de carril en hojas de continuación (A9). */
  laneGutterMm?: number;
  /** Cajas de figuras funcionales en píxeles relativos al lienzo exportado (excluye PoolLane). */
  nodeBoxesPx?: PosterRectPx[];
  /** Micro-segmentos reales de conectores + etiquetas en px relativos al lienzo (A9). */
  edgeSegmentBoxesPx?: PosterRectPx[];
  /** Cajas de contenido visible (figuras, conectores y etiquetas) en píxeles relativos al lienzo exportado. */
  contentBoxesPx?: PosterRectPx[];
}

export interface PosterTile {
  pageNumber: number;
  totalPages: number;
  row: number;
  col: number;
  rows: number;
  cols: number;
  /** Rectángulo origen en píxeles reales del canvas renderizado. */
  srcX: number;
  srcY: number;
  srcWidth: number;
  srcHeight: number;
  /** Posición y dimensiones exactas en mm dentro de la página PDF (escala uniforme en todas las hojas). */
  pageWidthMm: number;
  pageHeightMm: number;
  marginMm: number;
  /** Ancho reservado a la izquierda del diagrama en esta hoja para etiquetas de carril (0 en col 1 o 1 hoja). */
  laneGutterMm: number;
  headerHeightMm: number;
  footerHeightMm: number;
  diagramXMm: number;
  diagramYMm: number;
  destWidthMm: number;
  destHeightMm: number;
  slotWidthMm: number;
  slotHeightMm: number;
  /** Lados que continúan en otra hoja al unir el póster impreso. */
  joinLeft: boolean;
  joinRight: boolean;
  joinTop: boolean;
  joinBottom: boolean;
  joinLeftPage?: number;
  joinRightPage?: number;
  joinBottomPage?: number;
}

export interface PosterLayoutResult {
  cols: number;
  rows: number;
  mmPerPixel: number;
  tiles: PosterTile[];
}

const DEFAULT_MARGIN_MM = 8;
const HEADER_HEIGHT_MM = 14;
const FOOTER_HEIGHT_MM = 8;
const TARGET_LOGICAL_WIDTH_PER_SHEET = 980;
const TARGET_LOGICAL_HEIGHT_PER_SHEET = 820;
const NODE_CUT_PADDING_PX = 8;

interface AxisInterval {
  start: number;
  end: number;
}

function toAxisIntervals(boxes: PosterRectPx[] | undefined, axis: 'x' | 'y'): AxisInterval[] {
  if (!boxes || boxes.length === 0) return [];
  return boxes
    .map((b) =>
      axis === 'x'
        ? { start: b.x, end: b.x + b.width }
        : { start: b.y, end: b.y + b.height }
    )
    .filter((iv) => iv.end > iv.start)
    .sort((a, b) => a.start - b.start);
}

function cutInsideInterval(cut: number, iv: AxisInterval, pad: number): boolean {
  return cut > iv.start - pad && cut < iv.end + pad;
}

/**
 * Ajusta una coordenada de corte para evitar partir una figura funcional por la mitad
 * cuando existe espacio libre válido dentro de `[minValidPx, maxValidPx]`.
 */
export function snapCutOutsideIntervals(
  targetPx: number,
  minValidPx: number,
  maxValidPx: number,
  intervals: AxisInterval[],
  pad: number = NODE_CUT_PADDING_PX
): number {
  const clamped = Math.min(maxValidPx, Math.max(minValidPx, Math.round(targetPx)));
  if (intervals.length === 0) return clamped;

  const hitting = intervals.filter((iv) => cutInsideInterval(clamped, iv, pad));
  if (hitting.length === 0) return clamped;

  const rawCandidates: number[] = [];
  for (const iv of intervals) {
    rawCandidates.push(Math.floor(iv.start - pad));
    rawCandidates.push(Math.ceil(iv.end + pad));
  }

  const validCandidates = rawCandidates
    .filter((c) => c > minValidPx && c <= maxValidPx)
    .filter((c) => !intervals.some((iv) => cutInsideInterval(c, iv, Math.max(2, pad - 2))));

  if (validCandidates.length === 0) {
    // Al menos intentar ubicarse justo antes de la primera figura intersectada si entra en rango
    const firstBefore = Math.floor(hitting[0].start - pad);
    if (firstBefore > minValidPx && firstBefore <= maxValidPx) {
      return firstBefore;
    }
    return clamped;
  }

  // Preferir cortes anteriores al límite ideal (dejan la figura entera en la hoja siguiente)
  validCandidates.sort((a, b) => {
    const aDist = Math.abs(a - clamped);
    const bDist = Math.abs(b - clamped);
    const aPenalty = a > clamped ? 50 : 0;
    const bPenalty = b > clamped ? 50 : 0;
    return aDist + aPenalty - (bDist + bPenalty);
  });

  return validCandidates[0];
}

function buildSmartFillCuts(
  totalPx: number,
  maxStepPx: number,
  intervals: AxisInterval[],
  maxContentEdgePx?: number
): number[] {
  const safeTotal = Math.max(1, Math.round(totalPx));
  const safeStep = Math.max(1, Math.floor(maxStepPx));
  const effectiveEnd =
    maxContentEdgePx !== undefined && maxContentEdgePx > 0 && maxContentEdgePx < safeTotal
      ? Math.min(safeTotal, Math.ceil(maxContentEdgePx + 12))
      : safeTotal;

  const cuts = [0];
  let cursor = 0;
  let guard = 0;

  while (cursor < effectiveEnd && guard < 100) {
    guard++;
    if (safeTotal - cursor <= safeStep) {
      cuts.push(safeTotal);
      break;
    }
    const ideal = Math.min(safeTotal, cursor + safeStep);
    const minValid = cursor + Math.max(40, Math.floor(safeStep * 0.25));
    const chosen = snapCutAvoidingOverlap(ideal, minValid, ideal, intervals);
    if (chosen <= cursor) {
      cuts.push(ideal);
      cursor = ideal;
    } else {
      cuts.push(chosen);
      cursor = chosen;
    }
    if (maxContentEdgePx !== undefined && cursor >= effectiveEnd && cursor < safeTotal) {
      // Todo el contenido útil ya quedó cubierto; el resto es margen vacío: extender la última hoja solo si no excede safeStep
      if (safeTotal - cuts[cuts.length - 2] <= safeStep) {
        cuts[cuts.length - 1] = safeTotal;
      }
      break;
    }
  }

  if (cuts[cuts.length - 1] < effectiveEnd) {
    cuts.push(safeTotal);
  }
  return cuts;
}

function snapCutAvoidingOverlap(
  targetPx: number,
  minValidPx: number,
  maxValidPx: number,
  intervals: AxisInterval[]
): number {
  return snapCutOutsideIntervals(targetPx, minValidPx, maxValidPx, intervals, NODE_CUT_PADDING_PX);
}

function buildCuts(
  totalPx: number,
  count: number,
  fillFirstMaxPx?: number,
  intervals: AxisInterval[] = [],
  maxContentEdgePx?: number
): number[] {
  const safeTotal = Math.max(1, Math.round(totalPx));
  const safeCount = Math.max(1, count);

  if (fillFirstMaxPx && fillFirstMaxPx > 0) {
    if (intervals.length > 0) {
      return buildSmartFillCuts(safeTotal, fillFirstMaxPx, intervals, maxContentEdgePx);
    }
    const cuts = [0];
    let cursor = 0;
    for (let i = 0; i < safeCount - 1; i++) {
      cursor = Math.min(safeTotal, cursor + Math.max(1, Math.floor(fillFirstMaxPx)));
      cuts.push(cursor);
    }
    cuts.push(safeTotal);
    return cuts;
  }

  const cuts = [0];
  for (let i = 1; i < safeCount; i++) {
    const ideal = Math.round((safeTotal * i) / safeCount);
    const prev = cuts[cuts.length - 1];
    const remainingSlots = safeCount - i;
    const minValid = prev + 40;
    const maxValid = safeTotal - remainingSlots * 40;
    const cut =
      intervals.length > 0 && maxValid > minValid
        ? snapCutOutsideIntervals(ideal, minValid, maxValid, intervals, NODE_CUT_PADDING_PX)
        : ideal;
    cuts.push(cut);
  }
  cuts.push(safeTotal);
  return cuts;
}

function rectsOverlapPositive(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  b: PosterRectPx
): boolean {
  const bw = Math.max(b.width, 1);
  const bh = Math.max(b.height, 1);
  return ax < b.x + bw && b.x < ax + aw && ay < b.y + bh && b.y < ay + ah;
}

/**
 * Calcula una grilla exacta de teselas (mosaico/póster) sobre la imagen renderizada
 * manteniendo la misma escala física (mm/px) en todas las hojas y sin superposiciones
 * ni huecos, evitando partir figuras funcionales y descartando hojas sin contenido real.
 */
export function computePosterTiles(options: PosterLayoutOptions): PosterLayoutResult {
  const format: PageFormat = options.format ?? 'A4';
  const orientation: PageOrientation = options.orientation ?? 'landscape';
  const includeHeaderFooter = options.includeHeaderFooter ?? true;
  const marginMm = options.marginMm ?? DEFAULT_MARGIN_MM;

  const dim = DEFAULT_PAGE_DIMENSIONS[format][orientation];
  const headerHeightMm = includeHeaderFooter ? HEADER_HEIGHT_MM : 0;
  const footerHeightMm = includeHeaderFooter ? FOOTER_HEIGHT_MM : 0;
  const rawSlotWidthMm = Math.max(20, dim.mmWidth - marginMm * 2);
  const slotHeightMm = Math.max(20, dim.mmHeight - marginMm * 2 - headerHeightMm - footerHeightMm);

  const logicalW = Math.max(1, options.logicalWidth);
  const logicalH = Math.max(1, options.logicalHeight);
  const pixelW = Math.max(1, Math.round(options.pixelWidth));
  const pixelH = Math.max(1, Math.round(options.pixelHeight));
  const scaleY = pixelH / logicalH;

  // Descontar el margen de etiquetas de carril del ancho útil solo cuando hay división horizontal (> 1 columna)
  const requestedLaneGutterMm = Math.max(0, options.laneGutterMm ?? 0);
  let willSplitHorizontally = false;
  if (requestedLaneGutterMm > 0) {
    if (typeof options.columns === 'number' && Number.isFinite(options.columns) && options.columns >= 1) {
      willSplitHorizontally = Math.round(options.columns) > 1;
    } else {
      const singlePageFitsReadably =
        logicalW <= TARGET_LOGICAL_WIDTH_PER_SHEET &&
        logicalH <= TARGET_LOGICAL_HEIGHT_PER_SHEET;
      if (!singlePageFitsReadably) {
        const prelimRows =
          logicalH <= TARGET_LOGICAL_HEIGHT_PER_SHEET
            ? 1
            : Math.max(1, Math.ceil(logicalH / TARGET_LOGICAL_HEIGHT_PER_SHEET));
        const prelimMmPerPixel =
          prelimRows === 1
            ? slotHeightMm / pixelH
            : slotHeightMm / ((logicalH / prelimRows) * scaleY);
        const prelimCols = Math.max(1, Math.ceil((pixelW * prelimMmPerPixel - 0.01) / rawSlotWidthMm));
        willSplitHorizontally = prelimCols > 1;
      }
    }
  }
  const effectiveLaneGutterMm = willSplitHorizontally ? requestedLaneGutterMm : 0;
  const slotWidthMm = Math.max(20, rawSlotWidthMm - effectiveLaneGutterMm);

  let cols = 1;
  let rows = 1;
  let naturalMmPerPixel = Math.min(slotWidthMm / pixelW, slotHeightMm / pixelH);
  let useFillCutsX = false;
  let useFillCutsY = false;

  if (typeof options.columns === 'number' && Number.isFinite(options.columns) && options.columns >= 1) {
    cols = Math.max(1, Math.round(options.columns));
    const fitOneRowMmPerLogical = Math.min((cols * slotWidthMm) / logicalW, slotHeightMm / logicalH);
    const usedColsOneRow = Math.max(1, Math.ceil((logicalW * fitOneRowMmPerLogical - 0.01) / slotWidthMm));

    if (usedColsOneRow >= cols || cols === 1) {
      if (cols === 1) {
        naturalMmPerPixel = slotWidthMm / pixelW;
        rows = Math.max(1, Math.ceil((pixelH * naturalMmPerPixel - 0.01) / slotHeightMm));
        useFillCutsY = rows > 1;
      } else {
        naturalMmPerPixel = Math.min(
          (cols * slotWidthMm) / pixelW,
          slotHeightMm / pixelH
        );
        rows = 1;
        useFillCutsX = (pixelW * naturalMmPerPixel) > (cols - 1) * slotWidthMm + 0.5;
      }
    } else {
      naturalMmPerPixel = (cols * slotWidthMm) / pixelW;
      rows = Math.max(1, Math.ceil((pixelH * naturalMmPerPixel - 0.01) / slotHeightMm));
      useFillCutsX = false;
      useFillCutsY = rows > 1;
    }
  } else {
    const singlePageFitsReadably =
      logicalW <= TARGET_LOGICAL_WIDTH_PER_SHEET &&
      logicalH <= TARGET_LOGICAL_HEIGHT_PER_SHEET;

    if (singlePageFitsReadably) {
      cols = 1;
      rows = 1;
      naturalMmPerPixel = Math.min(slotWidthMm / pixelW, slotHeightMm / pixelH);
    } else if (logicalH <= TARGET_LOGICAL_HEIGHT_PER_SHEET) {
      rows = 1;
      naturalMmPerPixel = slotHeightMm / pixelH;
      cols = Math.max(1, Math.ceil((pixelW * naturalMmPerPixel - 0.01) / slotWidthMm));
      useFillCutsX = cols > 1;
    } else {
      rows = Math.max(1, Math.ceil(logicalH / TARGET_LOGICAL_HEIGHT_PER_SHEET));
      const sliceLogicalH = logicalH / rows;
      naturalMmPerPixel = slotHeightMm / (sliceLogicalH * scaleY);
      cols = Math.max(1, Math.ceil((pixelW * naturalMmPerPixel - 0.01) / slotWidthMm));
      useFillCutsX = cols > 1;
      useFillCutsY = rows > 1;
    }
  }

  const xIntervals = toAxisIntervals(options.nodeBoxesPx, 'x');
  const yIntervals = toAxisIntervals(options.nodeBoxesPx, 'y');
  const nodeBoxes = options.nodeBoxesPx;
  const edgeSegmentBoxes = options.edgeSegmentBoxesPx;
  const effectiveBoxes =
    nodeBoxes && edgeSegmentBoxes
      ? [...nodeBoxes, ...edgeSegmentBoxes]
      : options.contentBoxesPx;
  const maxContentX =
    effectiveBoxes && effectiveBoxes.length > 0
      ? Math.max(...effectiveBoxes.map((b) => b.x + Math.max(b.width, 1)))
      : undefined;
  const maxContentY =
    effectiveBoxes && effectiveBoxes.length > 0
      ? Math.max(...effectiveBoxes.map((b) => b.y + Math.max(b.height, 1)))
      : undefined;

  const maxStepPxX = Math.floor(slotWidthMm / naturalMmPerPixel);
  const maxStepPxY = Math.floor(slotHeightMm / naturalMmPerPixel);
  const xCuts = buildCuts(pixelW, cols, useFillCutsX ? maxStepPxX : undefined, xIntervals, maxContentX);
  const yCuts = buildCuts(pixelH, rows, useFillCutsY ? maxStepPxY : undefined, yIntervals, maxContentY);

  const actualCols = Math.max(1, xCuts.length - 1);
  const actualRows = Math.max(1, yCuts.length - 1);

  let maxSliceW = 1;
  let maxSliceH = 1;
  for (let c = 0; c < actualCols; c++) {
    maxSliceW = Math.max(maxSliceW, xCuts[c + 1] - xCuts[c]);
  }
  for (let r = 0; r < actualRows; r++) {
    maxSliceH = Math.max(maxSliceH, yCuts[r + 1] - yCuts[r]);
  }

  const mmPerPixel = Math.min(
    naturalMmPerPixel,
    slotWidthMm / maxSliceW,
    slotHeightMm / maxSliceH
  );

  const isMultiTile = actualCols > 1 || actualRows > 1;
  const candidates: Array<{ tile: PosterTile; hasFigure: boolean }> = [];

  for (let r = 0; r < actualRows; r++) {
    const srcY = yCuts[r];
    const srcHeight = Math.max(0, yCuts[r + 1] - srcY);
    for (let c = 0; c < actualCols; c++) {
      const srcX = xCuts[c];
      const srcWidth = Math.max(0, xCuts[c + 1] - srcX);
      if (srcWidth <= 0 || srcHeight <= 0) continue;

      let hasFigure = true;
      if (isMultiTile) {
        if (nodeBoxes && edgeSegmentBoxes) {
          hasFigure = nodeBoxes.some((b) => rectsOverlapPositive(srcX, srcY, srcWidth, srcHeight, b));
          const hasConnector = edgeSegmentBoxes.some((b) =>
            rectsOverlapPositive(srcX, srcY, srcWidth, srcHeight, b)
          );
          if (!hasFigure && !hasConnector) continue;
        } else if (effectiveBoxes && effectiveBoxes.length > 0) {
          const hasContent = effectiveBoxes.some((b) =>
            rectsOverlapPositive(srcX, srcY, srcWidth, srcHeight, b)
          );
          if (!hasContent) continue;
          if (nodeBoxes && nodeBoxes.length > 0) {
            hasFigure = nodeBoxes.some((b) => rectsOverlapPositive(srcX, srcY, srcWidth, srcHeight, b));
          }
        }
      }

      const destWidthMm = srcWidth * mmPerPixel;
      const destHeightMm = srcHeight * mmPerPixel;

      const tileLaneGutterMm = isMultiTile && actualCols > 1 && c > 0 ? effectiveLaneGutterMm : 0;
      const diagramXMm = isMultiTile
        ? marginMm + tileLaneGutterMm
        : marginMm + (slotWidthMm - destWidthMm) / 2;
      const diagramYMm = isMultiTile
        ? marginMm + headerHeightMm + (actualRows === 1 ? (slotHeightMm - destHeightMm) / 2 : 0)
        : marginMm + headerHeightMm + (slotHeightMm - destHeightMm) / 2;

      candidates.push({
        hasFigure,
        tile: {
          pageNumber: 0,
          totalPages: 0,
          row: r + 1,
          col: c + 1,
          rows: actualRows,
          cols: actualCols,
          srcX,
          srcY,
          srcWidth,
          srcHeight,
          pageWidthMm: dim.mmWidth,
          pageHeightMm: dim.mmHeight,
          marginMm,
          laneGutterMm: tileLaneGutterMm,
          headerHeightMm,
          footerHeightMm,
          diagramXMm,
          diagramYMm,
          destWidthMm,
          destHeightMm,
          slotWidthMm,
          slotHeightMm,
          joinLeft: false,
          joinRight: false,
          joinTop: false,
          joinBottom: false
        }
      });
    }
  }

  // Poda iterativa de hojas sin figuras que no puentean al menos 2 hojas vecinas (evita hojas vacías/esquinas como H8 y H12, A9)
  let survivingCandidates = candidates;
  if (isMultiTile && nodeBoxes && nodeBoxes.length > 0 && candidates.some((c) => c.hasFigure)) {
    let changed = true;
    while (changed) {
      changed = false;
      const cellSet = new Set(survivingCandidates.map((c) => `${c.tile.row}:${c.tile.col}`));
      const next = survivingCandidates.filter((item) => {
        if (item.hasFigure) return true;
        const { row, col } = item.tile;
        let neighbors = 0;
        if (cellSet.has(`${row}:${col - 1}`)) neighbors++;
        if (cellSet.has(`${row}:${col + 1}`)) neighbors++;
        if (cellSet.has(`${row - 1}:${col}`)) neighbors++;
        if (cellSet.has(`${row + 1}:${col}`)) neighbors++;
        if (neighbors < 2) {
          changed = true;
          return false;
        }
        return true;
      });
      if (next.length > 0) {
        survivingCandidates = next;
      } else {
        break;
      }
    }
  }

  const rawTiles = survivingCandidates.map((c) => c.tile);

  return {
    cols: actualCols,
    rows: actualRows,
    mmPerPixel,
    tiles: relinkPosterTiles(rawTiles)
  };
}

/**
 * Calcula las etiquetas de carril que deben repetirse en el borde izquierdo de una hoja
 * cuando el encabezado nativo del carril quedó fuera del recorte (p. ej. fila 2 desde columna 3, A9).
 */
export function computeTileLaneOverlays(
  tile: Pick<PosterTile, 'srcX' | 'srcY' | 'srcHeight' | 'diagramYMm'>,
  laneBandsPx: PosterLaneBandPx[] | undefined,
  mmPerPixel: number,
  minVisibleHeightMm: number = 12
): PosterLaneOverlayMm[] {
  if (!laneBandsPx || laneBandsPx.length === 0 || mmPerPixel <= 0) return [];
  const overlays: PosterLaneOverlayMm[] = [];
  const tileBottom = tile.srcY + tile.srcHeight;

  for (const lane of laneBandsPx) {
    if (!lane.title) continue;
    // Si el encabezado original del carril ya es visible en esta hoja, no duplicarlo
    if (tile.srcX < lane.headerRightPx - 24) continue;

    const visTop = Math.max(tile.srcY, lane.y);
    const visBottom = Math.min(tileBottom, lane.y + lane.height);
    const visHeightPx = visBottom - visTop;
    if (visHeightPx <= 0) continue;

    const heightMm = visHeightPx * mmPerPixel;
    if (heightMm < minVisibleHeightMm) continue;

    overlays.push({
      id: lane.id,
      title: lane.title,
      colorHex: lane.colorHex,
      topMm: tile.diagramYMm + (visTop - tile.srcY) * mmPerPixel,
      heightMm
    });
  }

  return overlays;
}

/**
 * Recalcula numeración correlativa y enlaces reales entre hojas sobrevivientes tras descartar vacías.
 */
export function relinkPosterTiles(tiles: PosterTile[]): PosterTile[] {
  const totalPages = tiles.length;
  const byCell = new Map<string, number>();
  tiles.forEach((t, idx) => {
    byCell.set(`${t.row}:${t.col}`, idx + 1);
  });

  return tiles.map((t, idx) => {
    const leftPage = byCell.get(`${t.row}:${t.col - 1}`);
    const rightPage = byCell.get(`${t.row}:${t.col + 1}`);
    const topPage = byCell.get(`${t.row - 1}:${t.col}`);
    const bottomPage = byCell.get(`${t.row + 1}:${t.col}`);

    return {
      ...t,
      pageNumber: idx + 1,
      totalPages,
      joinLeft: Boolean(leftPage),
      joinRight: Boolean(rightPage),
      joinTop: Boolean(topPage),
      joinBottom: Boolean(bottomPage),
      joinLeftPage: leftPage,
      joinRightPage: rightPage,
      joinBottomPage: bottomPage
    };
  });
}
