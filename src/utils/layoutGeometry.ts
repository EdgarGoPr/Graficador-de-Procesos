import type { Edge, Node } from '@xyflow/react';
import type { BpmnNodeData, SequenceFlowData } from '../types/process';
import type { ProcessProjectFile } from '../types/project';
import {
  migrateGraphEdgesControlPoints,
  syncEdgesControlPointsAfterNodeMove
} from './edgeControlPoints';

/**
 * Geometría del lienzo: tamaños de nodos, superposición y búsqueda de espacio libre.
 * Módulo puro (sin React ni stores) para poder testearlo.
 */

export interface Size {
  width: number;
  height: number;
}

export interface Box extends Size {
  x: number;
  y: number;
}

export interface NodeLike {
  id?: string;
  type?: string;
  position?: { x: number; y: number };
  width?: number;
  height?: number;
  measured?: { width?: number; height?: number };
  style?: { width?: number | string; height?: number | string };
  data?: {
    displayMode?: string;
    orientation?: string;
    nodeType?: string;
    title?: string;
    description?: string;
    itSystem?: string;
    responsible?: string;
    slaDuration?: { value?: number; enabled?: boolean };
    operationalRisks?: unknown[];
    qualityCheckpoint?: unknown;
  };
}

/** Ancho máximo automático por defecto de tarjeta (D4). */
export const CARD_MAX_WIDTH = 320;

/** Ancho real del encabezado lateral de un carril horizontal (`w-64` = 256 px en SwimlaneNode). */
export const LANE_HEADER_WIDTH_HORIZONTAL = 256;

/** Alto real del encabezado superior de un carril vertical (`h-32` = 128 px en SwimlaneNode). */
export const LANE_HEADER_HEIGHT_VERTICAL = 128;

/** Margen mínimo entre dos nodos para que no se toquen. */
export const NODE_MARGIN = 24;

/**
 * Tamaño de un nodo:
 * 1) el tamaño medido por React Flow (`measuredSizes` o `node.measured` / `width` explícito) si existe;
 * 2) si no hay medición DOM todavía, una estimación realista acotada a `CARD_MAX_WIDTH` (320 px)
 *    que contempla saltos de línea según título, descripción, metadatos e insignias (C3).
 */
export function estimateNodeSize(node: NodeLike, measuredSizes?: Record<string, Size>): Size {
  const cached = node.id ? measuredSizes?.[node.id] : undefined;
  if (cached && cached.width > 0 && cached.height > 0) {
    return { width: cached.width, height: cached.height };
  }

  const explicitStyleW = typeof node.style?.width === 'number' ? node.style.width : Number(node.style?.width);
  const explicitStyleH = typeof node.style?.height === 'number' ? node.style.height : Number(node.style?.height);
  const mw = node.measured?.width ?? node.width ?? (Number.isFinite(explicitStyleW) && explicitStyleW > 0 ? explicitStyleW : undefined);
  const mh = node.measured?.height ?? node.height ?? (Number.isFinite(explicitStyleH) && explicitStyleH > 0 ? explicitStyleH : undefined);
  if (typeof mw === 'number' && typeof mh === 'number' && mw > 0 && mh > 0) {
    return { width: mw, height: mh };
  }

  const type = node.type || node.data?.nodeType || '';
  const titleOnly = node.data?.displayMode === 'title_only';
  const vertical = node.data?.orientation === 'vertical';
  const title = (node.data?.title || '').trim();
  const description = (node.data?.description || '').trim();
  const hasSystem = Boolean((node.data?.itSystem || '').trim());
  const hasResponsible = Boolean((node.data?.responsible || '').trim());
  const hasSla = Boolean(node.data?.slaDuration && (node.data.slaDuration.enabled ?? (node.data.slaDuration.value || 0) > 0));
  const hasBadges = Boolean((node.data?.operationalRisks && node.data.operationalRisks.length > 0) || node.data?.qualityCheckpoint);

  switch (type) {
    case 'StartEvent':
    case 'EndEvent':
    case 'TimerBoundaryEvent':
      return { width: 100, height: 110 };
    case 'ExclusiveGateway':
    case 'ParallelGateway': {
      // Rombo (diag ~91 px) + espacio (10 px) + cartel inferior max-w-[130px] con saltos de línea
      const gwTitleLines = title ? Math.max(1, Math.ceil(title.length / 18)) : 1;
      const estimatedH = Math.max(150, 128 + gwTitleLines * 14);
      return { width: 150, height: estimatedH };
    }
    case 'QualityCheckpointEvent': {
      if (titleOnly) return { width: 185, height: 80 };
      const titleLines = Math.max(1, Math.ceil(title.length / 32));
      const estW = title.length > 26 ? Math.min(CARD_MAX_WIDTH, 210 + title.length * 2.5) : 210;
      const estH = Math.max(125, 92 + titleLines * 18 + (node.data?.qualityCheckpoint ? 38 : 0));
      return { width: Math.round(estW), height: Math.round(estH) };
    }
    case 'SubProcess': {
      if (titleOnly) return { width: 200, height: 85 };
      const estW = Math.min(CARD_MAX_WIDTH, Math.max(240, 220 + Math.max(title.length, description.length) * 1.8));
      const titleLines = Math.max(1, Math.ceil(title.length / 36));
      const descLines = description ? Math.ceil(description.length / 42) : 0;
      const estH = Math.max(145, 100 + titleLines * 18 + descLines * 18);
      return { width: Math.round(estW), height: Math.round(estH) };
    }
    case 'StickyNote':
      return { width: 170, height: 120 };
    default: {
      if (vertical) {
        const titleLines = Math.max(1, Math.ceil(title.length / 20));
        return { width: 180, height: Math.max(200, 140 + titleLines * 18) };
      }
      if (titleOnly) {
        const estW = Math.min(280, Math.max(180, 150 + title.length * 4));
        const titleLines = Math.max(1, Math.ceil(title.length / 30));
        return { width: Math.round(estW), height: Math.max(75, 58 + titleLines * 18) };
      }
      const longestSnippet = Math.max(title.length, Math.min(80, description.length));
      const estW = Math.min(CARD_MAX_WIDTH, Math.max(220, 195 + longestSnippet * 2.2));
      const charsPerTitleLine = Math.max(22, Math.floor((estW - 24) / 6.8));
      const charsPerDescLine = Math.max(26, Math.floor((estW - 24) / 6.4));
      const titleLines = Math.max(1, Math.ceil(title.length / charsPerTitleLine));
      const descLines = description ? Math.ceil(description.length / charsPerDescLine) : 0;
      const metaCount = (hasSystem ? 1 : 0) + (hasResponsible ? 1 : 0) + (hasSla ? 1 : 0);
      const estH = Math.max(
        135,
        80 + titleLines * 18 + descLines * 18 + metaCount * 18 + (hasBadges ? 26 : 0)
      );
      return { width: Math.round(estW), height: Math.round(estH) };
    }
  }
}

export function boxOf(node: NodeLike, measuredSizes?: Record<string, Size>): Box {
  const size = estimateNodeSize(node, measuredSizes);
  return { x: node.position?.x ?? 0, y: node.position?.y ?? 0, ...size };
}

export function boxesOverlap(a: Box, b: Box, margin = 0): boolean {
  return (
    a.x < b.x + b.width + margin &&
    b.x < a.x + a.width + margin &&
    a.y < b.y + b.height + margin &&
    b.y < a.y + a.height + margin
  );
}

/** Pares de nodos que se superponen (para tests y verificaciones). */
export function findOverlaps<T extends NodeLike & { id: string }>(nodes: T[], margin = 0): Array<[string, string]> {
  const boxes = nodes.map((n) => ({ id: n.id, box: boxOf(n) }));
  const pairs: Array<[string, string]> = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      if (boxesOverlap(boxes[i].box, boxes[j].box, margin)) pairs.push([boxes[i].id, boxes[j].id]);
    }
  }
  return pairs;
}

const STEP = 20;
const MAX_RADIUS = 1600;
let cachedOffsets: Array<[number, number]> | null = null;

/** Desplazamientos candidatos ordenados por distancia (se calculan una sola vez). */
function searchOffsets(): Array<[number, number]> {
  if (cachedOffsets) return cachedOffsets;
  const offsets: Array<[number, number]> = [];
  const steps = MAX_RADIUS / STEP;
  for (let dx = -steps; dx <= steps; dx++) {
    for (let dy = -steps; dy <= steps; dy++) {
      const ox = dx * STEP;
      const oy = dy * STEP;
      if (ox * ox + oy * oy <= MAX_RADIUS * MAX_RADIUS) offsets.push([ox, oy]);
    }
  }
  // A igual distancia, se prefiere moverse a la derecha y luego hacia abajo (sentido de lectura del flujo).
  offsets.sort((a, b) => a[0] * a[0] + a[1] * a[1] - (b[0] * b[0] + b[1] * b[1]) || b[0] - a[0] || b[1] - a[1]);
  cachedOffsets = offsets;
  return offsets;
}

export interface FreeBounds {
  minX?: number;
  minY?: number;
  maxX?: number;
  maxY?: number;
}

type PolySegment = { a: { x: number; y: number }; b: { x: number; y: number } };

function segmentIntersectsBox(
  a: { x: number; y: number },
  b: { x: number; y: number },
  box: Box,
  margin = 10
): boolean {
  const rxMin = box.x - margin;
  const ryMin = box.y - margin;
  const rxMax = box.x + box.width + margin;
  const ryMax = box.y + box.height + margin;

  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;

  const checks: Array<[number, number]> = [
    [-dx, a.x - rxMin],
    [dx, rxMax - a.x],
    [-dy, a.y - ryMin],
    [dy, ryMax - a.y]
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-6) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1;
}

function buildEdgeSegments(
  edges: Edge<SequenceFlowData>[],
  nodes: Node<BpmnNodeData>[],
  measuredSizes?: Record<string, Size>
): PolySegment[] {
  const boxMap = new Map<string, Box>();
  for (const n of nodes) {
    if (n.type !== 'PoolLane') boxMap.set(n.id, boxOf(n, measuredSizes));
  }

  const segs: PolySegment[] = [];
  for (const e of edges) {
    if (e.source === e.target) continue;
    const s = boxMap.get(e.source);
    const t = boxMap.get(e.target);
    if (!s || !t) continue;

    const pStart = { x: s.x + s.width, y: s.y + s.height / 2 };
    const pEnd = { x: t.x, y: t.y + t.height / 2 };
    const pts: Array<{ x: number; y: number }> = [pStart];

    const customPts = e.data?.controlPoints;
    if (Array.isArray(customPts) && customPts.length > 0) {
      for (const cp of customPts) {
        if (typeof cp?.x === 'number' && typeof cp?.y === 'number') pts.push(cp);
      }
    } else if (t.x >= s.x + s.width - 10) {
      const midX = (pStart.x + pEnd.x) / 2;
      if (Math.abs(pStart.y - pEnd.y) > 4) {
        pts.push({ x: midX, y: pStart.y }, { x: midX, y: pEnd.y });
      }
    }
    pts.push(pEnd);

    for (let i = 0; i < pts.length - 1; i++) {
      segs.push({ a: pts[i], b: pts[i + 1] });
    }
  }
  return segs;
}

/** Margen inferior adicional que proyecta el marcador `[+]` en nodos `SubProcess` (-bottom-3 h-6). */
export function getNodeBottomClearance(nodeType?: string): number {
  return nodeType === 'SubProcess' ? 14 : 0;
}

function scanBoundsForFreePosition(
  desired: { x: number; y: number },
  size: Size,
  obstacles: Box[],
  bounds?: FreeBounds,
  edgeSegments?: PolySegment[]
): { x: number; y: number } | null {
  if (!bounds || bounds.minX === undefined || bounds.maxX === undefined || bounds.minY === undefined || bounds.maxY === undefined) {
    return null;
  }
  const usableMaxX = bounds.maxX - size.width;
  const usableMaxY = bounds.maxY - size.height;
  if (usableMaxX < bounds.minX || usableMaxY < bounds.minY) return null;

  let best: { x: number; y: number } | null = null;
  let bestDistSq = Infinity;
  const stepX = 40;
  const stepY = 30;

  for (let x = bounds.minX; x <= usableMaxX; x += stepX) {
    for (let y = bounds.minY; y <= usableMaxY; y += stepY) {
      const candidate: Box = { x, y, ...size };
      if (obstacles.some((o) => boxesOverlap(candidate, o, NODE_MARGIN))) continue;
      if (edgeSegments && edgeSegments.some((seg) => segmentIntersectsBox(seg.a, seg.b, candidate, 12))) continue;
      const distSq = (x - desired.x) ** 2 + (y - desired.y) ** 2;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        best = { x: Math.round(x), y: Math.round(y) };
      }
    }
  }
  return best;
}

/**
 * Posición libre más cercana a la deseada, sin superponerse con ninguno de los obstáculos ni conectores.
 * Si se indican límites (carril o área visible), el nodo intenta mantenerse dentro de ellos.
 */
export function findFreePosition(
  desired: { x: number; y: number },
  size: Size,
  obstacles: Box[],
  bounds?: FreeBounds,
  edgeSegments?: PolySegment[]
): { x: number; y: number } {
  const found = findFreePositionStrict(desired, size, obstacles, bounds, edgeSegments);
  if (found) return found;

  const scanned = scanBoundsForFreePosition(desired, size, obstacles, bounds, edgeSegments)
    || scanBoundsForFreePosition(desired, size, obstacles, bounds);
  if (scanned) return scanned;

  // Sin lugar libre dentro del área actual del carril: expandir a la derecha de los obstáculos del mismo carril.
  const rightmost = obstacles.reduce((max, o) => Math.max(max, o.x + o.width), desired.x);
  const clampedY =
    bounds?.minY !== undefined && bounds?.maxY !== undefined && bounds.maxY - bounds.minY >= size.height
      ? Math.min(Math.max(desired.y, bounds.minY), bounds.maxY - size.height)
      : bounds?.minY !== undefined
        ? Math.max(desired.y, bounds.minY)
        : desired.y;
  return { x: Math.max(bounds?.minX ?? desired.x, rightmost + NODE_MARGIN * 2), y: clampedY };
}

function findFreePositionStrict(
  desired: { x: number; y: number },
  size: Size,
  obstacles: Box[],
  bounds?: FreeBounds,
  edgeSegments?: PolySegment[]
): { x: number; y: number } | null {
  const minX = bounds?.minX;
  const minY = bounds?.minY;
  const maxX = bounds?.maxX;
  const maxY = bounds?.maxY;
  const fits = (x: number, y: number) => {
    if (minX !== undefined && x < minX) return false;
    if (minY !== undefined && y < minY) return false;
    if (maxX !== undefined && x + size.width > maxX) return false;
    if (maxY !== undefined && y + size.height > maxY) return false;
    const candidate: Box = { x, y, ...size };
    if (obstacles.some((o) => boxesOverlap(candidate, o, NODE_MARGIN))) return false;
    if (edgeSegments && edgeSegments.some((seg) => segmentIntersectsBox(seg.a, seg.b, candidate, 12))) {
      return false;
    }
    return true;
  };
  for (const [ox, oy] of searchOffsets()) {
    const x = desired.x + ox;
    const y = desired.y + oy;
    if (fits(x, y)) return { x, y };
  }
  return null;
}

/** Devuelve el `laneId` del carril (`PoolLane`) que contiene verticalmente la coordenada `y` (o el más cercano si cae fuera). */
export function detectLaneIdAtY(nodes: Node<BpmnNodeData>[], y: number): string | undefined {
  let closestId: string | undefined;
  let closestDist = Infinity;

  for (const n of nodes) {
    if (n.type !== 'PoolLane') continue;
    const top = n.position?.y ?? 0;
    const height = Number(n.style?.height ?? n.measured?.height ?? n.height ?? 250);
    if (y >= top && y <= top + height) {
      return n.data?.laneId || n.id;
    }
    const center = top + height / 2;
    const dist = Math.abs(y - center);
    if (dist < closestDist) {
      closestDist = dist;
      closestId = n.data?.laneId || n.id;
    }
  }
  return closestId;
}

/**
 * Ubica un nodo nuevo en la posición libre más cercana a `desired`,
 * manteniendo al nodo completo dentro del carril asignado y evitando superponerse con nodos y conectores (PST-207 · 1.5 / 6).
 */
export function placeNodeWithoutOverlap(
  desired: { x: number; y: number },
  nodeType: string,
  existingNodes: Node<BpmnNodeData>[],
  laneId?: string,
  measuredSizes?: Record<string, Size>,
  visibleArea?: { minX: number; minY: number; maxX: number; maxY: number },
  existingEdges?: Edge<SequenceFlowData>[],
  extraObstacles?: Box[]
): { x: number; y: number } {
  if (nodeType === 'PoolLane') return desired;

  const baseSize = estimateNodeSize({ type: nodeType });
  const bottomReserve = getNodeBottomClearance(nodeType);
  const size: Size = { width: baseSize.width, height: baseSize.height + bottomReserve };
  const nodeObstacles = existingNodes.filter((n) => n.type !== 'PoolLane').map((n) => boxOf(n, measuredSizes));
  const obstaclesInVisible = extraObstacles && extraObstacles.length > 0
    ? [...nodeObstacles, ...extraObstacles]
    : nodeObstacles;
  const edgeSegments =
    existingEdges && existingEdges.length > 0
      ? buildEdgeSegments(existingEdges, existingNodes, measuredSizes)
      : undefined;

  const laneNode = laneId
    ? existingNodes.find((n) => n.type === 'PoolLane' && (n.data?.laneId === laneId || n.id === laneId))
    : undefined;

  let laneBounds: FreeBounds | undefined;
  let start = desired;

  if (laneNode) {
    const laneX = laneNode.position?.x ?? 0;
    const laneY = laneNode.position?.y ?? 0;
    const laneW = Number(laneNode.style?.width ?? laneNode.measured?.width ?? laneNode.width ?? 2200);
    const laneH = Number(laneNode.style?.height ?? laneNode.measured?.height ?? laneNode.height ?? 250);
    const isVerticalLane = laneNode.data?.orientation === 'vertical';
    const contentMinX = isVerticalLane ? laneX + 16 : laneX + LANE_HEADER_WIDTH_HORIZONTAL + 36;
    const contentMaxX = laneX + laneW - 12;
    const topReserved = isVerticalLane ? LANE_HEADER_HEIGHT_VERTICAL + 20 : 12;
    const bottomPadding = 12;
    const clampXInLane = (x: number) => {
      const upperX = contentMaxX > contentMinX + size.width ? contentMaxX - size.width : Infinity;
      return Math.min(Math.max(x, contentMinX), upperX);
    };

    if (laneH - topReserved >= size.height + bottomPadding) {
      laneBounds = {
        minX: contentMinX,
        maxX: contentMaxX > contentMinX + size.width ? contentMaxX : undefined,
        minY: laneY + topReserved,
        maxY: laneY + laneH - bottomPadding
      };
      start = {
        x: clampXInLane(desired.x),
        y: Math.min(Math.max(desired.y, laneBounds.minY!), laneBounds.maxY! - size.height)
      };
    } else if (laneH >= size.height + 8) {
      laneBounds = {
        minX: contentMinX,
        maxX: contentMaxX > contentMinX + size.width ? contentMaxX : undefined,
        minY: laneY + 4,
        maxY: laneY + laneH - 4
      };
      start = {
        x: clampXInLane(desired.x),
        y: Math.min(Math.max(desired.y, laneBounds.minY!), laneBounds.maxY! - size.height)
      };
    } else {
      laneBounds = {
        minX: contentMinX,
        maxX: contentMaxX > contentMinX + size.width ? contentMaxX : undefined,
        minY: laneY + 4
      };
      start = { x: clampXInLane(desired.x), y: Math.max(desired.y, laneY + 4) };
    }
  }

  const paddedVisible: FreeBounds | undefined = visibleArea
    ? {
        minX: visibleArea.minX + 12,
        minY: visibleArea.minY + 12,
        maxX: visibleArea.maxX - 12,
        maxY: visibleArea.maxY - 12
      }
    : undefined;

  const laneVisibleBounds: FreeBounds | undefined = paddedVisible
    ? {
        minX: Math.max(laneBounds?.minX ?? -Infinity, paddedVisible.minX!),
        minY: Math.max(laneBounds?.minY ?? -Infinity, paddedVisible.minY!),
        maxX: Math.min(laneBounds?.maxX ?? Infinity, paddedVisible.maxX!),
        maxY: Math.min(laneBounds?.maxY ?? Infinity, paddedVisible.maxY!)
      }
    : undefined;

  const hasValidArea = (b?: FreeBounds) =>
    Boolean(
      b &&
        (b.maxX === undefined || b.minX === undefined || b.maxX - b.minX >= size.width) &&
        (b.maxY === undefined || b.minY === undefined || b.maxY - b.minY >= size.height)
    );

  // 1. Prioridad (a): dentro de (carril asignado ∩ área visible), evitando nodos, minimapa/aviso y conectores
  if (hasValidArea(laneVisibleBounds)) {
    const clampedStart = {
      x: Math.min(Math.max(start.x, laneVisibleBounds!.minX!), (laneVisibleBounds!.maxX ?? Infinity) - size.width),
      y: Math.min(Math.max(start.y, laneVisibleBounds!.minY!), (laneVisibleBounds!.maxY ?? Infinity) - size.height)
    };
    const bestClean = findFreePositionStrict(clampedStart, size, obstaclesInVisible, laneVisibleBounds, edgeSegments);
    if (bestClean) return bestClean;

    // 1b. Dentro de (carril ∩ área visible), evitando nodos y minimapa/aviso (si todo cruza un conector)
    const inVisNoNodes = findFreePositionStrict(clampedStart, size, obstaclesInVisible, laneVisibleBounds);
    if (inVisNoNodes) return inVisNoNodes;
  }

  // 2. Prioridad (b): lugar libre más cercano del mismo carril evitando nodos y conectores
  if (edgeSegments && edgeSegments.length > 0) {
    const bestInLaneClean = findFreePositionStrict(start, size, nodeObstacles, laneBounds, edgeSegments);
    if (bestInLaneClean) return bestInLaneClean;
  }

  // 3. Fallback dentro del mismo carril evitando superponer tarjetas
  return findFreePosition(start, size, nodeObstacles, laneBounds);
}

/** Columna (nivel) de cada nodo: camino más largo desde el inicio, ignorando los retornos (ciclos). */
function computeColumns(workNodes: Node<BpmnNodeData>[], edges: Edge<SequenceFlowData>[]): Map<string, number> {
  const ids = new Set(workNodes.map((n) => n.id));
  const adj = new Map<string, string[]>();
  workNodes.forEach((n) => adj.set(n.id, []));
  edges.forEach((e) => {
    if (ids.has(e.source) && ids.has(e.target) && e.source !== e.target) adj.get(e.source)!.push(e.target);
  });

  // Orden topológico por DFS; las aristas hacia un nodo en curso (retornos) se descartan.
  const state = new Map<string, 0 | 1 | 2>();
  const order: string[] = [];
  const forward = new Map<string, string[]>();
  const visit = (id: string) => {
    state.set(id, 1);
    const kept: string[] = [];
    for (const next of adj.get(id) || []) {
      const s = state.get(next) || 0;
      if (s === 1) continue; // retorno
      kept.push(next);
      if (s === 0) visit(next);
    }
    forward.set(id, kept);
    state.set(id, 2);
    order.push(id);
  };
  const roots = workNodes.filter((n) => n.type === 'StartEvent').map((n) => n.id);
  [...roots, ...workNodes.map((n) => n.id)].forEach((id) => {
    if (!state.get(id)) visit(id);
  });
  order.reverse();

  const level = new Map<string, number>();
  order.forEach((id) => {
    if (!level.has(id)) level.set(id, 0);
    for (const next of forward.get(id) || []) {
      level.set(next, Math.max(level.get(next) || 0, (level.get(id) || 0) + 1));
    }
  });
  return level;
}

export const LAYOUT = {
  laneHeaderWidth: LANE_HEADER_WIDTH_HORIZONTAL + 40, // 256 px del banner w-64 + 40 px de margen para INI-01 (C3)
  columnGap: 90,
  stackGap: 50,
  lanePadding: 45,
  minLaneHeight: 250,
  rightPadding: 160
};

/**
 * AUTO-ORDENAR: ubica los nodos por columnas (orden del flujo) y carriles sin superposiciones.
 * Cada columna toma el ancho real de su nodo más ancho, los nodos que comparten carril y columna se
 * apilan con su alto real y cada carril crece lo necesario (PST-083, PST-114, C3).
 */
export function autoLayoutProcessCanvas(
  project: ProcessProjectFile,
  measuredSizes?: Record<string, Size>
): ProcessProjectFile {
  const pool = project.pools[0];
  const lanes = pool?.lanes || [];

  const workNodes = project.nodes.filter((n) => n.type !== 'PoolLane' && n.type !== 'StickyNote');
  const stickyNodes = project.nodes.filter((n) => n.type === 'StickyNote');
  const edges = migrateGraphEdgesControlPoints(project.nodes || [], project.edges || []).edges;

  if (workNodes.length === 0) return project;

  const columnOf = computeColumns(workNodes, edges);
  const laneIndexOf = (n: Node<BpmnNodeData>) => Math.max(0, lanes.findIndex((l) => l.id === n.data?.laneId));
  const sizeOf = new Map(workNodes.map((n) => [n.id, estimateNodeSize(n, measuredSizes)]));
  const maxColumn = Math.max(...workNodes.map((n) => columnOf.get(n.id) || 0));
  const laneCount = Math.max(1, lanes.length);

  // Celdas (carril, columna) con sus nodos, en el orden en que aparecen.
  const cells = new Map<string, Node<BpmnNodeData>[]>();
  workNodes.forEach((n) => {
    const key = `${laneIndexOf(n)}_${columnOf.get(n.id) || 0}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key)!.push(n);
  });
  const cellHeight = (nodes: Node<BpmnNodeData>[]) =>
    nodes.reduce((acc, n) => acc + sizeOf.get(n.id)!.height, 0) + LAYOUT.stackGap * Math.max(0, nodes.length - 1);

  // Ancho de cada columna y su X.
  const columnWidth: number[] = [];
  for (let c = 0; c <= maxColumn; c++) {
    columnWidth[c] = Math.max(
      0,
      ...workNodes.filter((n) => (columnOf.get(n.id) || 0) === c).map((n) => sizeOf.get(n.id)!.width)
    );
  }
  const columnX: number[] = [];
  let cursorX = LAYOUT.laneHeaderWidth;
  for (let c = 0; c <= maxColumn; c++) {
    columnX[c] = cursorX;
    cursorX += columnWidth[c] + (columnWidth[c] > 0 ? LAYOUT.columnGap : 0);
  }

  // Alto de cada carril según su celda más alta, y su Y.
  const laneHeight: number[] = [];
  const laneY: number[] = [];
  let cursorY = 0;
  for (let l = 0; l < laneCount; l++) {
    let tallest = 0;
    for (let c = 0; c <= maxColumn; c++) {
      const cell = cells.get(`${l}_${c}`);
      if (cell) tallest = Math.max(tallest, cellHeight(cell));
    }
    laneHeight[l] = Math.max(LAYOUT.minLaneHeight, tallest + LAYOUT.lanePadding * 2);
    laneY[l] = cursorY;
    cursorY += laneHeight[l];
  }

  const position = new Map<string, { x: number; y: number }>();
  cells.forEach((cellNodes, key) => {
    const [l, c] = key.split('_').map(Number);
    let y = laneY[l] + (laneHeight[l] - cellHeight(cellNodes)) / 2;
    cellNodes.forEach((n) => {
      const size = sizeOf.get(n.id)!;
      position.set(n.id, { x: Math.round(columnX[c] + (columnWidth[c] - size.width) / 2), y: Math.round(y) });
      y += size.height + LAYOUT.stackGap;
    });
  });

  const updatedWorkNodes: Node<BpmnNodeData>[] = workNodes.map((n) => {
    const laneIdx = laneIndexOf(n);
    return {
      ...n,
      position: position.get(n.id)!,
      data: {
        ...n.data,
        laneId: lanes[laneIdx]?.id || n.data.laneId,
        laneName: lanes[laneIdx]?.name || n.data.laneName,
        roleName: n.data.roleName || lanes[laneIdx]?.role || 'Responsable'
      }
    };
  });

  const requiredLaneWidth = Math.max(1600, cursorX + LAYOUT.rightPadding);

  // Notas adhesivas: se conservan donde estaban, salvo que queden encima de un nodo.
  const workBoxes = updatedWorkNodes.map((n) => ({ ...n.position, ...sizeOf.get(n.id)! }));
  const placedSticky: Node<BpmnNodeData>[] = [];
  stickyNodes.forEach((s) => {
    const size = estimateNodeSize(s, measuredSizes);
    const obstacles = [...workBoxes, ...placedSticky.map((p) => ({ ...p.position, ...estimateNodeSize(p, measuredSizes) }))];
    const free = findFreePosition(s.position || { x: LAYOUT.laneHeaderWidth, y: 20 }, size, obstacles, { minX: LAYOUT.laneHeaderWidth });
    placedSticky.push({ ...s, position: free });
  });

  // Reconstruir nodos de carril (PoolLane) alineados con el nuevo alto de cada carril
  const updatedLaneNodes: Node<BpmnNodeData>[] = lanes.map((lane, idx) => {
    const existingLaneNode = project.nodes.find((n) => n.type === 'PoolLane' && n.data?.laneId === lane.id);
    return {
      id: existingLaneNode?.id || `node_${lane.id}`,
      type: 'PoolLane',
      position: { x: 0, y: laneY[idx] },
      style: { width: requiredLaneWidth, height: laneHeight[idx], zIndex: -10 },
      draggable: false,
      selectable: true,
      data: {
        ...(existingLaneNode?.data || {}),
        standardId: existingLaneNode?.data?.standardId || `CAR-0${idx + 1}`,
        // Sin repetir el nombre cuando el rol coincide con el carril ("Compras — Compras") (PST-123)
        title: lane.role && lane.role.trim().toLowerCase() !== lane.name.trim().toLowerCase() ? `${lane.name} — ${lane.role}` : lane.name,
        description: existingLaneNode?.data?.description || '',
        nodeType: 'PoolLane',
        laneId: lane.id,
        laneName: lane.name,
        roleName: lane.role,
        itSystem: lane.system || '',
        legalFramework: '',
        inputs: [],
        outputs: [],
        operationalRisks: [],
        customBgColor: lane.colorHex,
        tags: ['Carril']
      }
    };
  });

  const finalNodes = [...updatedLaneNodes, ...updatedWorkNodes, ...placedSticky];
  const syncedEdges = syncEdgesControlPointsAfterNodeMove(finalNodes, edges);

  return {
    ...project,
    nodes: finalNodes,
    edges: syncedEdges
  };
}
