import jsPDF from 'jspdf';
import type { Edge, Node } from '@xyflow/react';
import { ProcessProjectFile, type ProjectEdgeStyle } from '../types/project';
import { PrintFrame, PageFormat, PageOrientation, DEFAULT_PAGE_DIMENSIONS } from '../types/printFrame';
import { resolveProjectDefaultRoutingMode, routingModeToEdgeStyle } from '../utils/edgeControlPoints';
import {
  computePosterTiles,
  computeTileLaneOverlays,
  relinkPosterTiles,
  type PosterColumnsOption,
  type PosterLaneBandPx,
  type PosterTile
} from '../utils/pdfPosterTiling';
import { sanitizePdfText } from '../utils/pdfTableLayout';
import { formatIso9001Label, resolveIso9001Edition } from './processVersionManager';
import { renderDiagramToCanvas, type PngBackground, type RenderedDiagramCanvas } from './pngExportService';

export type PdfDiagramBackgroundMode = 'white' | 'current';

export interface ExportPdfOptions {
  /** Tema heredado (mantenido por compatibilidad con callers existentes). */
  themeMode?: 'light' | 'dark';
  includeHeaderFooter?: boolean;
  includeCropMarks?: boolean;
  format?: PageFormat;
  orientation?: PageOrientation;
  columns?: PosterColumnsOption;
  /** 'poster' fuerza el mosaico automático; 'frames' usa `frames` si hay recuadros manuales. */
  splitMode?: 'poster' | 'frames';
  /** Fondo del diagrama en PDF Multi-Hoja: 'white' por defecto o 'current' para conservar el tema del lienzo. */
  backgroundMode?: PdfDiagramBackgroundMode;
  background?: PngBackground;
  canvasBg?: string;
  dotGridColor?: string;
  edgeStyle?: ProjectEdgeStyle;
  scale?: number;
  graph?: { nodes: ReadonlyArray<Node>; edges: ReadonlyArray<Edge> };
}

/**
 * Calcula recuadros automáticos contiguos (sin solapes arbitrarios) para la vista previa de "Ajustar Hojas".
 */
export function calculateAutoFrames(
  project: ProcessProjectFile,
  format: PageFormat = 'A4',
  orientation: PageOrientation = 'landscape'
): PrintFrame[] {
  const rawNodes = project.nodes || [];
  const nodes = rawNodes.filter((n) => n.type !== 'StickyNote');
  const dim = DEFAULT_PAGE_DIMENSIONS[format][orientation];

  if (nodes.length === 0) {
    return [
      {
        id: 'frame_1',
        pageNumber: 1,
        format,
        orientation,
        x: 0,
        y: 0,
        width: dim.width,
        height: dim.height
      }
    ];
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  nodes.forEach((n) => {
    const isLane = n.type === 'PoolLane';
    const w = (n.style?.width as number) || ((n.measured?.width || n.width || (isLane ? 2200 : 210)) as number);
    const h = (n.style?.height as number) || ((n.measured?.height || n.height || (isLane ? 160 : 120)) as number);
    minX = Math.min(minX, n.position.x);
    minY = Math.min(minY, n.position.y);
    maxX = Math.max(maxX, n.position.x + w);
    maxY = Math.max(maxY, n.position.y + h);
  });

  const padding = 32;
  minX -= padding;
  minY -= padding;
  maxX += padding;
  maxY += padding;

  const logicalW = Math.max(maxX - minX, 400);
  const logicalH = Math.max(maxY - minY, 300);

  const layout = computePosterTiles({
    logicalWidth: logicalW,
    logicalHeight: logicalH,
    pixelWidth: Math.round(logicalW),
    pixelHeight: Math.round(logicalH),
    format,
    orientation,
    columns: 'auto',
    includeHeaderFooter: true
  });

  return layout.tiles.map((t) => ({
    id: `frame_${t.pageNumber}`,
    pageNumber: t.pageNumber,
    format,
    orientation,
    x: Math.round(minX + t.srcX),
    y: Math.round(minY + t.srcY),
    width: Math.max(200, Math.round(t.srcWidth)),
    height: Math.max(150, Math.round(t.srcHeight))
  }));
}

function sliceCanvasToPngDataUrl(
  sourceCanvas: HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number
): string {
  const slice = document.createElement('canvas');
  slice.width = Math.max(1, Math.round(sw));
  slice.height = Math.max(1, Math.round(sh));
  const ctx = slice.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar contexto Canvas 2D');
  ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, slice.width, slice.height);
  return slice.toDataURL('image/png');
}

function renderCustomFrameSliceToPng(
  rendered: RenderedDiagramCanvas,
  frame: PrintFrame,
  fillBg: string
): { dataUrl: string; destWidthMm: number; destHeightMm: number; diagramXMm: number; diagramYMm: number; pageWidthMm: number; pageHeightMm: number; marginMm: number; headerHeightMm: number; footerHeightMm: number } {
  const marginMm = 8;
  const headerHeightMm = 14;
  const footerHeightMm = 8;
  const dim = DEFAULT_PAGE_DIMENSIONS[frame.format][frame.orientation];
  const slotW = dim.mmWidth - marginMm * 2;
  const slotH = dim.mmHeight - marginMm * 2 - headerHeightMm - footerHeightMm;

  const targetW = Math.max(1, Math.round(frame.width * rendered.scale));
  const targetH = Math.max(1, Math.round(frame.height * rendered.scale));
  const frameCanvas = document.createElement('canvas');
  frameCanvas.width = targetW;
  frameCanvas.height = targetH;
  const ctx = frameCanvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar contexto Canvas 2D');

  if (fillBg !== 'transparent') {
    ctx.fillStyle = fillBg;
    ctx.fillRect(0, 0, targetW, targetH);
  }

  const interLeft = Math.max(frame.x, rendered.bounds.x);
  const interTop = Math.max(frame.y, rendered.bounds.y);
  const interRight = Math.min(frame.x + frame.width, rendered.bounds.x + rendered.bounds.width);
  const interBottom = Math.min(frame.y + frame.height, rendered.bounds.y + rendered.bounds.height);

  if (interRight > interLeft && interBottom > interTop) {
    const sx = Math.max(0, Math.round((interLeft - rendered.bounds.x) * rendered.scale));
    const sy = Math.max(0, Math.round((interTop - rendered.bounds.y) * rendered.scale));
    const sw = Math.min(rendered.canvas.width - sx, Math.round((interRight - interLeft) * rendered.scale));
    const sh = Math.min(rendered.canvas.height - sy, Math.round((interBottom - interTop) * rendered.scale));
    const dx = Math.round((interLeft - frame.x) * rendered.scale);
    const dy = Math.round((interTop - frame.y) * rendered.scale);
    if (sw > 0 && sh > 0) {
      ctx.drawImage(rendered.canvas, sx, sy, sw, sh, dx, dy, sw, sh);
    }
  }

  const fitScale = Math.min(slotW / frame.width, slotH / frame.height);
  const destWidthMm = frame.width * fitScale;
  const destHeightMm = frame.height * fitScale;
  return {
    dataUrl: frameCanvas.toDataURL('image/png'),
    destWidthMm,
    destHeightMm,
    diagramXMm: marginMm + (slotW - destWidthMm) / 2,
    diagramYMm: marginMm + headerHeightMm + (slotH - destHeightMm) / 2,
    pageWidthMm: dim.mmWidth,
    pageHeightMm: dim.mmHeight,
    marginMm,
    headerHeightMm,
    footerHeightMm
  };
}

function drawInstitutionalChrome(
  pdf: jsPDF,
  project: ProcessProjectFile,
  pageIdx: number,
  totalPages: number,
  pageWidthMm: number,
  pageHeightMm: number,
  marginMm: number,
  headerHeightMm: number,
  format: PageFormat,
  orientation: PageOrientation,
  tileMeta?: Pick<PosterTile, 'row' | 'col' | 'rows' | 'cols'>
) {
  const usableWidth = pageWidthMm - marginMm * 2;
  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(203, 213, 225);
  pdf.roundedRect(marginMm, marginMm, usableWidth, headerHeightMm - 2, 2, 2, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.setTextColor(15, 23, 42);
  pdf.text(
    String(project.documentControl.documentTitle || 'Mapa Gráfico del Proceso').substring(0, 75),
    marginMm + 4,
    marginMm + 5.5
  );

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(100, 116, 139);
  const subheader = `CÓDIGO: ${project.documentControl.documentCode || 'S/C'} | VER: ${project.documentControl.version || '1.0'} | ÁREA: ${project.documentControl.organizationUnit || 'General'}`;
  pdf.text(subheader, marginMm + 4, marginMm + 9.5);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(2, 132, 199);
  const gridSuffix =
    tileMeta && tileMeta.rows > 1
      ? ` (F${tileMeta.row}·C${tileMeta.col})`
      : '';
  const pageBadge = `HOJA ${pageIdx + 1} DE ${totalPages}${gridSuffix}`;
  pdf.text(pageBadge, pageWidthMm - marginMm - 4, marginMm + 6.5, { align: 'right' });

  const footerY = pageHeightMm - marginMm - 2;
  const isoLabel = formatIso9001Label(resolveIso9001Edition(project));
  pdf.setFont('helvetica', 'italic');
  pdf.setFontSize(7);
  pdf.setTextColor(148, 163, 184);
  pdf.text(
    `ProcesStudio • Sistema de Gestión de Procesos (${isoLabel} & BPMN 2.0 / ISO 19510)`,
    marginMm,
    footerY
  );

  const dateStr = new Date().toLocaleDateString('es-AR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  pdf.text(
    `Formato: ${format} (${orientation === 'landscape' ? 'Horizontal' : 'Vertical'}) • Generado: ${dateStr}`,
    pageWidthMm - marginMm,
    footerY,
    { align: 'right' }
  );
}

function drawPosterCropAndJoinMarks(
  pdf: jsPDF,
  tile: PosterTile
) {
  const x0 = tile.diagramXMm;
  const y0 = tile.diagramYMm;
  const x1 = x0 + tile.destWidthMm;
  const y1 = y0 + tile.destHeightMm;
  const tickLen = 3;
  const tickGap = 0.6;

  pdf.setDrawColor(100, 116, 139);
  pdf.setLineWidth(0.2);
  pdf.setLineDashPattern([], 0);

  // Marcas de esquina fuera del área de la imagen
  const drawCorner = (cx: number, cy: number, dx: number, dy: number) => {
    pdf.line(cx + dx * tickGap, cy, cx + dx * (tickGap + tickLen), cy);
    pdf.line(cx, cy + dy * tickGap, cx, cy + dy * (tickGap + tickLen));
  };
  drawCorner(x0, y0, -1, -1);
  drawCorner(x1, y0, 1, -1);
  drawCorner(x0, y1, -1, 1);
  drawCorner(x1, y1, 1, 1);

  // Líneas punteadas de recorte e indicación en bordes que continúan en otra hoja
  pdf.setDrawColor(2, 132, 199);
  pdf.setLineDashPattern([1.2, 1.2], 0);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(6);
  pdf.setTextColor(2, 132, 199);

  if (tile.joinLeft) {
    pdf.line(x0, y0, x0, y1);
    pdf.text(`<- Unir con H${tile.joinLeftPage ?? tile.pageNumber - 1}`, x0 + 1, y1 + 3.2);
  }
  if (tile.joinRight) {
    pdf.line(x1, y0, x1, y1);
    pdf.text(`Unir con H${tile.joinRightPage ?? tile.pageNumber + 1} ->`, x1 - 1, y1 + 3.2, { align: 'right' });
  }
  if (tile.joinTop) {
    pdf.line(x0, y0, x1, y0);
  }
  if (tile.joinBottom) {
    pdf.line(x0, y1, x1, y1);
    const downPage = tile.joinBottomPage ?? (tile.pageNumber + tile.cols);
    pdf.text(`v Unir abajo con H${downPage}`, (x0 + x1) / 2, y1 + 3.2, { align: 'center' });
  }
  pdf.setLineDashPattern([], 0);
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (!/^[0-9a-f]{6}$/i.test(full)) return [255, 255, 255];
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function sliceHasVisibleContent(
  canvas: HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  bgHex: string
): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx || sw <= 0 || sh <= 0) return true;
  try {
    const data = ctx.getImageData(sx, sy, sw, sh).data;
    const [bgR, bgG, bgB] = parseHexRgb(bgHex);
    let nonBg = 0;
    const step = 4; // muestreo cada 2x2 aprox para velocidad
    for (let i = 0; i < data.length; i += 4 * step) {
      if (data[i + 3] < 10) continue;
      const diff =
        Math.abs(data[i] - bgR) +
        Math.abs(data[i + 1] - bgG) +
        Math.abs(data[i + 2] - bgB);
      if (diff > 24) {
        nonBg++;
        if (nonBg >= 16) return true;
      }
    }
    return false;
  } catch {
    return true;
  }
}

function fitPdfLabelToMm(pdf: jsPDF, rawText: string, maxMm: number): string {
  const clean = sanitizePdfText(rawText);
  if (!clean || maxMm <= 2) return '';
  if (pdf.getTextWidth(clean) <= maxMm) return clean;
  let out = clean;
  while (out.length > 3 && pdf.getTextWidth(`${out}...`) > maxMm) {
    out = out.slice(0, -1).trimEnd();
  }
  return `${out}...`;
}

/**
 * Repite el nombre de cada carril en el borde izquierdo de las hojas de continuación
 * donde el encabezado nativo del carril quedó fuera del recorte (A9).
 */
function drawTileLaneOverlays(
  pdf: jsPDF,
  tile: PosterTile,
  laneBandsPx: PosterLaneBandPx[] | undefined,
  mmPerPixel: number
) {
  const overlays = computeTileLaneOverlays(tile, laneBandsPx, mmPerPixel);
  if (overlays.length === 0) return;

  for (const ov of overlays) {
    const [r, g, b] = parseHexRgb(ov.colorHex || '#38BDF8');
    const padY = 0.8;
    const y = ov.topMm + padY;
    const h = Math.max(10, ov.heightMm - padY * 2);

    if (h >= 24) {
      // Franja vertical rotada 90° sobre el borde izquierdo del carril
      const stripX = tile.diagramXMm + 0.5;
      const stripW = 5.4;
      pdf.setFillColor(248, 250, 252);
      pdf.setDrawColor(203, 213, 225);
      pdf.setLineWidth(0.2);
      pdf.roundedRect(stripX, y, stripW, h, 0.8, 0.8, 'FD');

      pdf.setFillColor(r, g, b);
      pdf.rect(stripX, y, 1.3, h, 'F');

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(6.2);
      pdf.setTextColor(15, 23, 42);
      const label = fitPdfLabelToMm(pdf, ov.title.toUpperCase(), h - 4);
      if (label) {
        const textW = pdf.getTextWidth(label);
        const textX = stripX + 4.2;
        const textY = y + h / 2 + textW / 2;
        pdf.text(label, textX, textY, { angle: 90 });
      }
    } else {
      // Franja visible baja (< 24 mm): pastilla horizontal compacta arriba a la izquierda del carril
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(6);
      const maxPillW = Math.min(58, Math.max(18, tile.destWidthMm - 4));
      const label = fitPdfLabelToMm(pdf, ov.title.toUpperCase(), maxPillW - 4.5);
      if (!label) continue;
      const pillW = Math.min(maxPillW, pdf.getTextWidth(label) + 4.5);
      const pillH = 4.5;
      const pillX = tile.diagramXMm + 0.8;
      const pillY = y + 0.4;

      pdf.setFillColor(248, 250, 252);
      pdf.setDrawColor(203, 213, 225);
      pdf.setLineWidth(0.2);
      pdf.roundedRect(pillX, pillY, pillW, pillH, 0.8, 0.8, 'FD');

      pdf.setFillColor(r, g, b);
      pdf.rect(pillX, pillY, 1.3, pillH, 'F');

      pdf.setTextColor(15, 23, 42);
      pdf.text(label, pillX + 2.4, pillY + 3.2);
    }
  }
}

/**
 * Exporta el diagrama en PDF multi-hoja usando exactamente la misma imagen renderizada
 * que la exportación PNG, dividida en mosaico uniforme (o según recuadros manuales)
 * para imprimir en varias hojas y unirlas borde con borde.
 */
export async function exportMultiPageDiagramPdf(
  project: ProcessProjectFile,
  frames?: PrintFrame[],
  options: ExportPdfOptions = {}
): Promise<string> {
  const format: PageFormat = options.format ?? 'A4';
  const orientation: PageOrientation = options.orientation ?? 'landscape';
  const includeHeaderFooter = options.includeHeaderFooter ?? true;
  const includeCropMarks = options.includeCropMarks ?? true;
  const backgroundMode: PdfDiagramBackgroundMode = options.backgroundMode ?? 'white';
  const isWhitePaper = backgroundMode === 'white';
  const background: PngBackground = isWhitePaper ? 'canvas' : (options.background ?? 'canvas');
  const canvasBg = isWhitePaper ? '#FFFFFF' : (options.canvasBg ?? (options.themeMode === 'light' ? '#FFFFFF' : '#0F172A'));
  const dotGridColor = isWhitePaper ? '#CBD5E1' : (options.dotGridColor ?? (options.themeMode === 'light' ? '#CBD5E1' : '#334155'));
  const edgeStyle = options.edgeStyle ?? routingModeToEdgeStyle(resolveProjectDefaultRoutingMode(project));

  const graph = options.graph ?? { nodes: project.nodes || [], edges: project.edges || [] };
  const rendered = await renderDiagramToCanvas(graph, {
    scale: options.scale ?? 2,
    background,
    canvasBg,
    dotGridColor,
    edgeStyle,
    isDarkThemeOverride: isWhitePaper ? false : undefined
  });

  const useCustomFrames =
    options.splitMode === 'frames' && Array.isArray(frames) && frames.length > 0;

  if (useCustomFrames) {
    const firstFrame = frames[0];
    const firstDim = DEFAULT_PAGE_DIMENSIONS[firstFrame.format][firstFrame.orientation];
    const pdf = new jsPDF({
      orientation: firstFrame.orientation,
      unit: 'mm',
      format: [firstDim.mmWidth, firstDim.mmHeight],
      compress: true
    });

    for (let index = 0; index < frames.length; index++) {
      const frame = frames[index];
      const dim = DEFAULT_PAGE_DIMENSIONS[frame.format][frame.orientation];
      if (index > 0) {
        pdf.addPage([dim.mmWidth, dim.mmHeight], frame.orientation);
      }

      const slice = renderCustomFrameSliceToPng(rendered, frame, background === 'transparent' ? 'transparent' : canvasBg);
      if (includeHeaderFooter) {
        drawInstitutionalChrome(
          pdf,
          project,
          index,
          frames.length,
          slice.pageWidthMm,
          slice.pageHeightMm,
          slice.marginMm,
          slice.headerHeightMm,
          frame.format,
          frame.orientation
        );
      }

      pdf.addImage(
        slice.dataUrl,
        'PNG',
        slice.diagramXMm,
        slice.diagramYMm,
        slice.destWidthMm,
        slice.destHeightMm,
        undefined,
        'FAST'
      );

      pdf.setDrawColor(203, 213, 225);
      pdf.setLineWidth(0.2);
      pdf.rect(slice.diagramXMm, slice.diagramYMm, slice.destWidthMm, slice.destHeightMm, 'S');
    }

    const fileName = buildPdfFileName(project);
    pdf.save(fileName);
    return fileName;
  }

  const poster = computePosterTiles({
    logicalWidth: rendered.bounds.width,
    logicalHeight: rendered.bounds.height,
    pixelWidth: rendered.pixelWidth,
    pixelHeight: rendered.pixelHeight,
    format,
    orientation,
    columns: options.columns ?? 'auto',
    includeHeaderFooter,
    nodeBoxesPx: rendered.nodeBoxesPx,
    edgeSegmentBoxesPx: rendered.edgeSegmentBoxesPx,
    contentBoxesPx: rendered.contentBoxesPx
  });

  const nonEmptyRasterTiles =
    poster.tiles.length > 1
      ? poster.tiles.filter((tile) =>
          sliceHasVisibleContent(rendered.canvas, tile.srcX, tile.srcY, tile.srcWidth, tile.srcHeight, canvasBg)
        )
      : poster.tiles;
  const survivingTiles =
    nonEmptyRasterTiles.length > 0 ? relinkPosterTiles(nonEmptyRasterTiles) : poster.tiles;

  const firstTile = survivingTiles[0];
  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: [firstTile.pageWidthMm, firstTile.pageHeightMm],
    compress: true
  });

  for (let index = 0; index < survivingTiles.length; index++) {
    const tile = survivingTiles[index];
    if (index > 0) {
      pdf.addPage([tile.pageWidthMm, tile.pageHeightMm], orientation);
    }

    if (includeHeaderFooter) {
      drawInstitutionalChrome(
        pdf,
        project,
        index,
        tile.totalPages,
        tile.pageWidthMm,
        tile.pageHeightMm,
        tile.marginMm,
        tile.headerHeightMm,
        format,
        orientation,
        tile
      );
    }

    const sliceDataUrl = sliceCanvasToPngDataUrl(
      rendered.canvas,
      tile.srcX,
      tile.srcY,
      tile.srcWidth,
      tile.srcHeight
    );

    pdf.addImage(
      sliceDataUrl,
      'PNG',
      tile.diagramXMm,
      tile.diagramYMm,
      tile.destWidthMm,
      tile.destHeightMm,
      undefined,
      'FAST'
    );

    pdf.setDrawColor(203, 213, 225);
    pdf.setLineWidth(0.2);
    pdf.rect(tile.diagramXMm, tile.diagramYMm, tile.destWidthMm, tile.destHeightMm, 'S');

    if (tile.totalPages > 1) {
      drawTileLaneOverlays(pdf, tile, rendered.laneBandsPx, poster.mmPerPixel);
    }

    if (includeCropMarks && tile.totalPages > 1) {
      drawPosterCropAndJoinMarks(pdf, tile);
    }
  }

  const fileName = buildPdfFileName(project);
  pdf.save(fileName);
  return fileName;
}

function buildPdfFileName(project: ProcessProjectFile): string {
  const today = new Date().toISOString().split('T')[0];
  const docCode = (project.documentControl.documentCode || 'PRC')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');
  const titleSlug = (project.documentControl.documentTitle || 'diagrama')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return `${today}_proc-${docCode}_${titleSlug}_diagrama.pdf`;
}
