import { DEFAULT_PAGE_DIMENSIONS, type PageFormat, type PageOrientation } from '../types/printFrame';

export type PosterColumnsOption = 'auto' | number;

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

function buildCuts(totalPx: number, count: number, fillFirstMaxPx?: number): number[] {
  const safeTotal = Math.max(1, Math.round(totalPx));
  const safeCount = Math.max(1, count);
  const cuts = [0];

  if (fillFirstMaxPx && fillFirstMaxPx > 0) {
    let cursor = 0;
    for (let i = 0; i < safeCount - 1; i++) {
      cursor = Math.min(safeTotal, cursor + Math.max(1, Math.floor(fillFirstMaxPx)));
      cuts.push(cursor);
    }
    cuts.push(safeTotal);
    return cuts;
  }

  for (let i = 1; i < safeCount; i++) {
    cuts.push(Math.round((safeTotal * i) / safeCount));
  }
  cuts.push(safeTotal);
  return cuts;
}

/**
 * Calcula una grilla exacta de teselas (mosaico/póster) sobre la imagen renderizada
 * manteniendo la misma escala física (mm/px) en todas las hojas y sin superposiciones
 * ni huecos, para poder imprimirlas y unirlas borde con borde.
 */
export function computePosterTiles(options: PosterLayoutOptions): PosterLayoutResult {
  const format: PageFormat = options.format ?? 'A4';
  const orientation: PageOrientation = options.orientation ?? 'landscape';
  const includeHeaderFooter = options.includeHeaderFooter ?? true;
  const marginMm = options.marginMm ?? DEFAULT_MARGIN_MM;

  const dim = DEFAULT_PAGE_DIMENSIONS[format][orientation];
  const headerHeightMm = includeHeaderFooter ? HEADER_HEIGHT_MM : 0;
  const footerHeightMm = includeHeaderFooter ? FOOTER_HEIGHT_MM : 0;
  const slotWidthMm = Math.max(20, dim.mmWidth - marginMm * 2);
  const slotHeightMm = Math.max(20, dim.mmHeight - marginMm * 2 - headerHeightMm - footerHeightMm);

  const logicalW = Math.max(1, options.logicalWidth);
  const logicalH = Math.max(1, options.logicalHeight);
  const pixelW = Math.max(1, Math.round(options.pixelWidth));
  const pixelH = Math.max(1, Math.round(options.pixelHeight));
  const scaleY = pixelH / logicalH;

  let cols = 1;
  let rows = 1;
  let naturalMmPerPixel = Math.min(slotWidthMm / pixelW, slotHeightMm / pixelH);
  let useFillCutsX = false;
  let useFillCutsY = false;

  if (typeof options.columns === 'number' && Number.isFinite(options.columns) && options.columns >= 1) {
    cols = Math.max(1, Math.round(options.columns));
    // Primero evaluamos si entra en 1 fila aprovechando las `cols` columnas pedidas (ideal para diagramas horizontales).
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
        // Solo usar fillCuts cuando el último recorte no deja una hoja casi vacía; si alcanza cols exacto,
        // repartimos equitativo o por ancho de hoja consistente.
        useFillCutsX = (pixelW * naturalMmPerPixel) > (cols - 1) * slotWidthMm + 0.5;
      }
    } else {
      // El diagrama es suficientemente alto respecto al ancho como para repartirse en filas usando las `cols` columnas.
      naturalMmPerPixel = (cols * slotWidthMm) / pixelW;
      rows = Math.max(1, Math.ceil((pixelH * naturalMmPerPixel - 0.01) / slotHeightMm));
      useFillCutsX = false;
      useFillCutsY = rows > 1;
    }
  } else {
    // Automático: si supera el ancho o alto legible por hoja, dividimos en mosaico para imprimir y unir sin achicar los textos.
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

  const maxStepPxX = Math.floor(slotWidthMm / naturalMmPerPixel);
  const maxStepPxY = Math.floor(slotHeightMm / naturalMmPerPixel);
  const xCuts = buildCuts(pixelW, cols, useFillCutsX ? maxStepPxX : undefined);
  const yCuts = buildCuts(pixelH, rows, useFillCutsY ? maxStepPxY : undefined);

  // Asegurar que la última fila/columna no queden con 0 px si el corte llenó antes del total
  let maxSliceW = 1;
  let maxSliceH = 1;
  for (let c = 0; c < cols; c++) {
    maxSliceW = Math.max(maxSliceW, xCuts[c + 1] - xCuts[c]);
  }
  for (let r = 0; r < rows; r++) {
    maxSliceH = Math.max(maxSliceH, yCuts[r + 1] - yCuts[r]);
  }

  const mmPerPixel = Math.min(
    naturalMmPerPixel,
    slotWidthMm / maxSliceW,
    slotHeightMm / maxSliceH
  );

  // En diagramas de una sola hoja centrar queda más prolijo; en mosaico múltiple alineamos consistente
  // desde el borde de la celda (o izquierda/arriba) para que los cortes coincidan al unirlas.
  const isMultiTile = cols > 1 || rows > 1;
  const totalPages = cols * rows;
  const tiles: PosterTile[] = [];

  for (let r = 0; r < rows; r++) {
    const srcY = yCuts[r];
    const srcHeight = Math.max(0, yCuts[r + 1] - srcY);
    for (let c = 0; c < cols; c++) {
      const srcX = xCuts[c];
      const srcWidth = Math.max(0, xCuts[c + 1] - srcX);
      const destWidthMm = srcWidth * mmPerPixel;
      const destHeightMm = srcHeight * mmPerPixel;

      const diagramXMm = isMultiTile
        ? marginMm
        : marginMm + (slotWidthMm - destWidthMm) / 2;
      const diagramYMm = isMultiTile
        ? marginMm + headerHeightMm + (rows === 1 ? (slotHeightMm - destHeightMm) / 2 : 0)
        : marginMm + headerHeightMm + (slotHeightMm - destHeightMm) / 2;

      tiles.push({
        pageNumber: r * cols + c + 1,
        totalPages,
        row: r + 1,
        col: c + 1,
        rows,
        cols,
        srcX,
        srcY,
        srcWidth,
        srcHeight,
        pageWidthMm: dim.mmWidth,
        pageHeightMm: dim.mmHeight,
        marginMm,
        headerHeightMm,
        footerHeightMm,
        diagramXMm,
        diagramYMm,
        destWidthMm,
        destHeightMm,
        slotWidthMm,
        slotHeightMm,
        joinLeft: c > 0,
        joinRight: c < cols - 1,
        joinTop: r > 0,
        joinBottom: r < rows - 1
      });
    }
  }

  const nonEmptyTiles = tiles.filter((t) => t.srcWidth > 0 && t.srcHeight > 0);
  const actualTotal = nonEmptyTiles.length;
  return {
    cols,
    rows,
    mmPerPixel,
    tiles: nonEmptyTiles.map((t, idx) => ({
      ...t,
      pageNumber: idx + 1,
      totalPages: actualTotal
    }))
  };
}
