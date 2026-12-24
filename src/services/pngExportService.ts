/**
 * Exportación PNG de alta resolución fiel al lienzo (PST-117).
 *
 * En lugar de redibujar el diagrama con un renderizador paralelo, monta fuera de
 * pantalla los mismos componentes React del lienzo (ExportStage), espera a que
 * estén medidos y pintados, calcula el bounding box real y captura el DOM con
 * html-to-image. Luego agrega el fondo elegido y declara 300 ppp en el PNG.
 */
import React from 'react';
import { createRoot } from 'react-dom/client';
import { toCanvas, getFontEmbedCSS } from 'html-to-image';
import type { Edge, Node } from '@xyflow/react';

import { ExportStage } from '../components/export/ExportStage';
import { prepareGraphForExport } from '../utils/exportGraph';
import { computeSafeScale, expandToIntegerRect, unionRects, type Rect } from '../utils/exportBounds';
import { setPngDpi } from '../utils/pngMetadata';
import {
  resolvePoolLaneColorHex,
  type PosterLaneBandPx
} from '../utils/pdfPosterTiling';
import type { ProjectEdgeStyle } from '../types/project';

export type PngBackground = 'canvas' | 'grid' | 'transparent';

export interface PngExportOptions {
  /** Escala pedida (2, 3 o 4). Puede bajarse si el diagrama no entra en un canvas. */
  scale: number;
  background: PngBackground;
  /** Color de fondo del lienzo del tema activo. */
  canvasBg: string;
  /** Color de la grilla de puntos del tema activo. */
  dotGridColor: string;
  /** Nombre del archivo sin extensión. */
  fileBaseName: string;
  /** Estilo de trazado por defecto del proyecto exportado (curved | orthogonal). */
  edgeStyle?: ProjectEdgeStyle;
  /** Permite forzar paleta clara/oscura en el escenario de exportación sin cambiar el tema de la UI. */
  isDarkThemeOverride?: boolean;
  dpi?: number;
}

export interface PngExportResult {
  fileName: string;
  pixelWidth: number;
  pixelHeight: number;
  scale: number;
  requestedScale: number;
  scaleReduced: boolean;
  dpi: number;
}

export interface RenderedDiagramCanvas {
  canvas: HTMLCanvasElement;
  bounds: Rect;
  scale: number;
  requestedScale: number;
  scaleReduced: boolean;
  pixelWidth: number;
  pixelHeight: number;
  /** Cajas de nodos funcionales en px relativos al canvas renderizado (excluye PoolLane). */
  nodeBoxesPx?: Rect[];
  /** Micro-segmentos reales de conectores + etiquetas en px relativos al canvas (evita falsos positivos de bounding boxes en L, A9). */
  edgeSegmentBoxesPx?: Rect[];
  /** Bandas verticales de carriles horizontales para rotular hojas de continuación en PDF multi-hoja (A9). */
  laneBandsPx?: PosterLaneBandPx[];
  /** Cajas de contenido visible (nodos funcionales, trazos y etiquetas) en px relativos al canvas. */
  contentBoxesPx?: Rect[];
}

const DOT_GAP = 24;
const DOT_SIZE = 1.5;
const READY_TIMEOUT_MS = 20000;

const EXCLUDED_CLASSES = [
  'react-flow__handle',
  'react-flow__resize-control',
  'react-flow__minimap',
  'react-flow__controls',
  'react-flow__panel',
  'react-flow__attribution'
];

function isExcluded(el: Element): boolean {
  return EXCLUDED_CLASSES.some((c) => el.classList.contains(c));
}

/** Rectángulo de un elemento en coordenadas del diagrama (el viewport está a zoom 1, sin traslación). */
function toFlowRect(el: Element, origin: DOMRect): Rect {
  const r = el.getBoundingClientRect();
  return { x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height };
}

/** Bounding box real: nodos (con todo su contenido), trazados de conectores y etiquetas. */
function measureDiagramBounds(viewport: HTMLElement): Rect | null {
  const origin = viewport.getBoundingClientRect();
  const rects: Rect[] = [];

  viewport.querySelectorAll('.react-flow__node').forEach((nodeEl) => {
    rects.push(toFlowRect(nodeEl, origin));
    nodeEl.querySelectorAll('*').forEach((child) => {
      if (child.closest('.react-flow__handle') || isExcluded(child)) return;
      rects.push(toFlowRect(child, origin));
    });
  });
  viewport.querySelectorAll('.react-flow__edge-path').forEach((p) => rects.push(toFlowRect(p, origin)));
  viewport.querySelectorAll('.react-flow__edgelabel-renderer > *').forEach((l) => rects.push(toFlowRect(l, origin)));

  return unionRects(rects);
}

/**
 * Muestrea micro-segmentos reales a lo largo de un SVGGeometryElement (trazo de conector)
 * en px relativos al canvas exportado para evitar que el bounding box rectangular completo
 * de un conector en "L" o retorno marque cuadrantes vacíos como ocupados (A9).
 */
function sampleSvgEdgePathSegmentsPx(
  pathEl: Element,
  origin: DOMRect,
  bounds: Rect,
  scale: number
): Rect[] {
  const geom = pathEl as unknown as SVGGeometryElement;
  if (
    typeof geom.getTotalLength === 'function' &&
    typeof geom.getPointAtLength === 'function' &&
    typeof geom.getScreenCTM === 'function'
  ) {
    try {
      const totalLen = geom.getTotalLength();
      const ctm = geom.getScreenCTM();
      if (ctm && Number.isFinite(totalLen) && totalLen > 0) {
        const steps = Math.max(2, Math.min(200, Math.ceil(totalLen / 24)));
        const pts: Array<{ x: number; y: number }> = [];
        for (let i = 0; i <= steps; i++) {
          const p = geom.getPointAtLength((totalLen * i) / steps);
          const screenX = ctm.a * p.x + ctm.c * p.y + ctm.e;
          const screenY = ctm.b * p.x + ctm.d * p.y + ctm.f;
          pts.push({
            x: (screenX - origin.left - bounds.x) * scale,
            y: (screenY - origin.top - bounds.y) * scale
          });
        }
        const segments: Rect[] = [];
        const pad = Math.max(2, Math.round(2 * scale));
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i];
          const b = pts[i + 1];
          const minX = Math.min(a.x, b.x) - pad;
          const minY = Math.min(a.y, b.y) - pad;
          const maxX = Math.max(a.x, b.x) + pad;
          const maxY = Math.max(a.y, b.y) + pad;
          segments.push({
            x: minX,
            y: minY,
            width: Math.max(1, maxX - minX),
            height: Math.max(1, maxY - minY)
          });
        }
        return segments;
      }
    } catch {
      // Fallback al rectángulo completo si el navegador no soporta getScreenCTM en offscreen
    }
  }

  const r = toFlowRect(pathEl, origin);
  if (r.width <= 0 && r.height <= 0) return [];
  return [
    {
      x: (r.x - bounds.x) * scale,
      y: (r.y - bounds.y) * scale,
      width: Math.max(1, r.width * scale),
      height: Math.max(1, r.height * scale)
    }
  ];
}

/** Cajas de figuras funcionales, segmentos reales de conectores y bandas de carril en píxeles relativos al canvas exportado (A9). */
function measureExportContentBoxes(
  viewport: HTMLElement,
  bounds: Rect,
  scale: number,
  nodes: ReadonlyArray<Node>
): {
  nodeBoxesPx: Rect[];
  edgeSegmentBoxesPx: Rect[];
  laneBandsPx: PosterLaneBandPx[];
  contentBoxesPx: Rect[];
} {
  const origin = viewport.getBoundingClientRect();
  const toRelativePx = (r: Rect): Rect => ({
    x: (r.x - bounds.x) * scale,
    y: (r.y - bounds.y) * scale,
    width: r.width * scale,
    height: r.height * scale
  });

  const laneById = new Map<string, Node>();
  nodes.forEach((n) => {
    if (n.type === 'PoolLane') laneById.set(n.id, n);
  });

  const nodeBoxesPx: Rect[] = [];
  const edgeSegmentBoxesPx: Rect[] = [];
  const laneBandsPx: PosterLaneBandPx[] = [];
  const contentBoxesPx: Rect[] = [];

  viewport.querySelectorAll('.react-flow__node').forEach((nodeEl) => {
    if (nodeEl.classList.contains('react-flow__node-PoolLane')) {
      const laneId = nodeEl.getAttribute('data-id') || '';
      const laneNode = laneById.get(laneId);
      const laneData = (laneNode?.data || {}) as Record<string, unknown>;
      if (laneData.orientation === 'vertical') return;
      const box = toRelativePx(toFlowRect(nodeEl, origin));
      if (box.width > 0 && box.height > 0) {
        laneBandsPx.push({
          id: laneId || `lane_${laneBandsPx.length + 1}`,
          title: String(laneData.title || laneData.name || 'Carril').trim(),
          colorHex: resolvePoolLaneColorHex(laneData),
          y: box.y,
          height: box.height,
          headerRightPx: box.x + 256 * scale
        });
      }
      return;
    }
    const box = toRelativePx(toFlowRect(nodeEl, origin));
    if (box.width > 0 && box.height > 0) {
      nodeBoxesPx.push(box);
      contentBoxesPx.push(box);
    }
  });

  viewport.querySelectorAll('.react-flow__edge-path').forEach((p) => {
    const segs = sampleSvgEdgePathSegmentsPx(p, origin, bounds, scale);
    segs.forEach((seg) => {
      edgeSegmentBoxesPx.push(seg);
      contentBoxesPx.push(seg);
    });
  });

  viewport.querySelectorAll('.react-flow__edgelabel-renderer > *').forEach((l) => {
    const box = toRelativePx(toFlowRect(l, origin));
    if (box.width > 0 && box.height > 0) {
      edgeSegmentBoxesPx.push(box);
      contentBoxesPx.push(box);
    }
  });

  laneBandsPx.sort((a, b) => a.y - b.y);

  return { nodeBoxesPx, edgeSegmentBoxesPx, laneBandsPx, contentBoxesPx };
}

let cachedFontCss: string | null = null;

/** Fondo y grilla debajo del diagrama ya capturado (destination-over: se pinta detrás). */
function paintBackground(
  canvas: HTMLCanvasElement,
  bounds: Rect,
  scale: number,
  options: Pick<PngExportOptions, 'background' | 'canvasBg' | 'dotGridColor'>
): void {
  if (options.background === 'transparent') return;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el canvas 2D.');
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';

  if (options.background === 'grid') {
    ctx.fillStyle = options.dotGridColor;
    const radius = (DOT_SIZE / 2) * scale;
    // Los puntos del lienzo caen en múltiplos de la separación, en coordenadas del diagrama.
    const startX = Math.ceil(bounds.x / DOT_GAP) * DOT_GAP;
    const startY = Math.ceil(bounds.y / DOT_GAP) * DOT_GAP;
    ctx.beginPath();
    for (let fy = startY; fy <= bounds.y + bounds.height; fy += DOT_GAP) {
      const py = (fy - bounds.y) * scale;
      for (let fx = startX; fx <= bounds.x + bounds.width; fx += DOT_GAP) {
        const px = (fx - bounds.x) * scale;
        ctx.moveTo(px + radius, py);
        ctx.arc(px, py, radius, 0, Math.PI * 2);
      }
    }
    ctx.fill();
  }

  ctx.fillStyle = options.canvasBg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('El navegador no pudo codificar el PNG.'))), 'image/png');
  });
}

function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Monta el escenario, espera a que esté listo, ejecuta `work` y desmonta siempre. */
async function withExportStage<T>(
  nodes: Node[],
  edges: Edge[],
  canvasBg: string,
  edgeStyle: ProjectEdgeStyle | undefined,
  isDark: boolean | undefined,
  work: (viewport: HTMLElement) => Promise<T>
): Promise<T> {
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  // Fuera de pantalla pero renderizado (no display:none ni visibility:hidden,
  // porque html-to-image copia los estilos computados y saldría vacío).
  Object.assign(host.style, {
    position: 'fixed',
    left: '-100000px',
    top: '0',
    width: '1600px',
    height: '1000px',
    pointerEvents: 'none',
    overflow: 'hidden'
  });
  document.body.appendChild(host);
  const root = createRoot(host);

  try {
    const viewport = await new Promise<HTMLElement>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('El diagrama tardó demasiado en prepararse para exportar.')), READY_TIMEOUT_MS);
      root.render(
        React.createElement(ExportStage, {
          nodes,
          edges,
          canvasBg,
          edgeStyle,
          isDark,
          onReady: (vp: HTMLElement) => {
            clearTimeout(timer);
            resolve(vp);
          },
          onError: (err: Error) => {
            clearTimeout(timer);
            reject(err);
          }
        })
      );
    });
    return await work(viewport);
  } finally {
    root.unmount();
    host.remove();
  }
}

/**
 * Renderiza el nivel activo del diagrama exactamente igual que en pantalla y
 * devuelve el `<canvas>` de alta resolución listo para exportar a PNG o dividir en PDF.
 */
export async function renderDiagramToCanvas(
  graph: { nodes: ReadonlyArray<Node>; edges: ReadonlyArray<Edge> },
  options: Omit<PngExportOptions, 'fileBaseName' | 'dpi'>
): Promise<RenderedDiagramCanvas> {
  const { nodes, edges } = prepareGraphForExport(graph.nodes, graph.edges);
  if (nodes.length === 0) throw new Error('El diagrama está vacío: no hay elementos para exportar.');

  return withExportStage(nodes, edges, options.canvasBg, options.edgeStyle, options.isDarkThemeOverride, async (viewport) => {
    const measured = measureDiagramBounds(viewport);
    if (!measured) throw new Error('No se pudo medir el diagrama.');
    const bounds = expandToIntegerRect(measured);
    const safe = computeSafeScale(bounds.width, bounds.height, options.scale);
    const { nodeBoxesPx, edgeSegmentBoxesPx, laneBandsPx, contentBoxesPx } = measureExportContentBoxes(
      viewport,
      bounds,
      safe.scale,
      nodes
    );

    if (cachedFontCss === null) {
      cachedFontCss = await getFontEmbedCSS(viewport, { preferredFontFormat: 'woff2' });
    }

    const canvas = await toCanvas(viewport, {
      width: bounds.width,
      height: bounds.height,
      pixelRatio: safe.scale,
      skipAutoScale: true,
      fontEmbedCSS: cachedFontCss,
      preferredFontFormat: 'woff2',
      style: {
        width: `${bounds.width}px`,
        height: `${bounds.height}px`,
        transform: `translate(${-bounds.x}px, ${-bounds.y}px) scale(1)`
      },
      filter: (domNode: HTMLElement) => !(domNode instanceof Element) || !isExcluded(domNode)
    });

    paintBackground(canvas, bounds, safe.scale, options);

    return {
      canvas,
      bounds,
      scale: safe.scale,
      requestedScale: options.scale,
      scaleReduced: safe.reduced,
      pixelWidth: canvas.width,
      pixelHeight: canvas.height,
      nodeBoxesPx,
      edgeSegmentBoxesPx,
      laneBandsPx,
      contentBoxesPx
    };
  });
}

/**
 * Genera y descarga el PNG del nivel activo del diagrama. Devuelve las
 * dimensiones reales para informarlas al usuario.
 */
export async function exportDiagramPng(
  graph: { nodes: ReadonlyArray<Node>; edges: ReadonlyArray<Edge> },
  options: PngExportOptions
): Promise<PngExportResult> {
  const dpi = options.dpi ?? 300;
  const rendered = await renderDiagramToCanvas(graph, options);

  const raw = new Uint8Array(await (await canvasToBlob(rendered.canvas)).arrayBuffer());
  const withDpi = setPngDpi(raw, dpi);
  const fileName = `${options.fileBaseName}.png`;
  triggerDownload(new Blob([withDpi], { type: 'image/png' }), fileName);

  return {
    fileName,
    pixelWidth: rendered.pixelWidth,
    pixelHeight: rendered.pixelHeight,
    scale: rendered.scale,
    requestedScale: rendered.requestedScale,
    scaleReduced: rendered.scaleReduced,
    dpi
  };
}
