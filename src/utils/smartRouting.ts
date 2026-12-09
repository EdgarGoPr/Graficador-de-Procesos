import { Node, Edge, Position, getBezierPath, getSmoothStepPath } from '@xyflow/react';
import type { EdgeRoutingMode, SequenceFlowData } from '../types/process';
import type { ProjectEdgeStyle } from '../types/project';
import { estimateEdgeEndpointsFromNodes, resolveEdgeRoutingMode } from './edgeControlPoints';

export interface Point {
  x: number;
  y: number;
}

export interface OrthogonalEdgeLayoutHint {
  sourceOffsetPx: number;
  targetOffsetPx: number;
  channelOffsetPx: number;
}

export interface Box {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface SmartRoutingOptions {
  sourceX: number;
  sourceY: number;
  sourcePosition: Position;
  targetX: number;
  targetY: number;
  targetPosition: Position;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  nodes?: Node<any>[];
  sourceNodeId?: string;
  targetNodeId?: string;
  padding?: number;
  routingMode?: EdgeRoutingMode;
  controlPoint?: Point;
  controlPoints?: Point[];
  controlPointsCount?: number;
  sourceOffsetPx?: number;
  targetOffsetPx?: number;
  channelOffsetPx?: number;
}

function getHandleSideFromId(handleId: string | null | undefined, fallback: 'left' | 'right' | 'top' | 'bottom') {
  const lower = (handleId || '').toLowerCase();
  if (lower.includes('top')) return 'top';
  if (lower.includes('bottom')) return 'bottom';
  if (lower.includes('left')) return 'left';
  if (lower.includes('right')) return 'right';
  return fallback;
}

/**
 * Calcula separaciones determinísticas para conectores ortogonales:
 * - Reparte múltiples salidas o entradas del mismo lado de un nodo en distintos puntos de ese borde.
 * - Separa en pasos de 10 px (rango 8-12 px) los conectores cuyos tramos comparten corredor.
 */
export function computeOrthogonalEdgeLayoutHints(
  edges: Edge<SequenceFlowData>[],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  nodes: Node<any>[],
  projectDefault?: EdgeRoutingMode | ProjectEdgeStyle
): Map<string, OrthogonalEdgeLayoutHint> {
  const hints = new Map<string, OrthogonalEdgeLayoutHint>();
  const orthoEdges = edges.filter(
    (e) => resolveEdgeRoutingMode(e.data, projectDefault) === 'ORTHOGONAL'
  );
  if (orthoEdges.length === 0) return hints;

  for (const e of orthoEdges) {
    hints.set(e.id, { sourceOffsetPx: 0, targetOffsetPx: 0, channelOffsetPx: 0 });
  }

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const nodeCenter = (id: string) => {
    const n = nodeMap.get(id);
    if (!n) return { x: 0, y: 0, w: 220, h: 120 };
    const box = getNodeBox(n, 0);
    return {
      x: (box.minX + box.maxX) / 2,
      y: (box.minY + box.maxY) / 2,
      w: box.maxX - box.minX,
      h: box.maxY - box.minY
    };
  };

  // 1. Reparto de puertos por lado de nodo (salidas y entradas)
  const sourceGroups = new Map<string, Edge<SequenceFlowData>[]>();
  const targetGroups = new Map<string, Edge<SequenceFlowData>[]>();

  for (const e of orthoEdges) {
    const sSide = getHandleSideFromId(e.sourceHandle, 'right');
    const tSide = getHandleSideFromId(e.targetHandle, 'left');
    const sKey = `${e.source}:${sSide}`;
    const tKey = `${e.target}:${tSide}`;
    if (!sourceGroups.has(sKey)) sourceGroups.set(sKey, []);
    if (!targetGroups.has(tKey)) targetGroups.set(tKey, []);
    sourceGroups.get(sKey)!.push(e);
    targetGroups.get(tKey)!.push(e);
  }

  for (const [key, group] of sourceGroups.entries()) {
    if (group.length <= 1) continue;
    const [nodeId, side] = key.split(':');
    const dims = nodeCenter(nodeId);
    const isHorizSide = side === 'left' || side === 'right';
    const sideLen = isHorizSide ? dims.h : dims.w;
    const step = Math.min(16, Math.max(10, Math.floor((sideLen * 0.55) / (group.length - 1))));
    const sorted = [...group].sort((a, b) => {
      const ca = nodeCenter(a.target);
      const cb = nodeCenter(b.target);
      const diff = isHorizSide ? ca.y - cb.y : ca.x - cb.x;
      return Math.abs(diff) > 1 ? diff : a.id.localeCompare(b.id);
    });
    sorted.forEach((edge, idx) => {
      const prev = hints.get(edge.id)!;
      prev.sourceOffsetPx = Math.round((idx - (sorted.length - 1) / 2) * step);
    });
  }

  for (const [key, group] of targetGroups.entries()) {
    if (group.length <= 1) continue;
    const [nodeId, side] = key.split(':');
    const dims = nodeCenter(nodeId);
    const isHorizSide = side === 'left' || side === 'right';
    const sideLen = isHorizSide ? dims.h : dims.w;
    const step = Math.min(16, Math.max(10, Math.floor((sideLen * 0.55) / (group.length - 1))));
    const sorted = [...group].sort((a, b) => {
      const ca = nodeCenter(a.source);
      const cb = nodeCenter(b.source);
      const diff = isHorizSide ? ca.y - cb.y : ca.x - cb.x;
      return Math.abs(diff) > 1 ? diff : a.id.localeCompare(b.id);
    });
    sorted.forEach((edge, idx) => {
      const prev = hints.get(edge.id)!;
      prev.targetOffsetPx = Math.round((idx - (sorted.length - 1) / 2) * step);
    });
  }

  // 2. Separación de tramos ortogonales paralelos en el mismo corredor (10 px, rango 8-12 px)
  const CHANNEL_STEP = 10;
  const forwardCorridors = new Map<string, Array<{ edge: Edge<SequenceFlowData>; src: Point; tgt: Point }>>();
  const backwardCorridors = new Map<string, Array<{ edge: Edge<SequenceFlowData>; src: Point; tgt: Point }>>();

  for (const e of orthoEdges) {
    if (Array.isArray(e.data?.relativeControlPoints) && e.data!.relativeControlPoints!.length > 0) continue;
    if (Array.isArray(e.data?.controlPoints) && e.data!.controlPoints!.length > 0) continue;
    if (e.data?.controlPoint) continue;
    const ep = estimateEdgeEndpointsFromNodes(e, nodes);
    if (!ep) continue;

    if (ep.target.x <= ep.source.x) {
      const band = Math.round(Math.min(ep.source.y, ep.target.y) / 140);
      const bKey = `back:${band}`;
      if (!backwardCorridors.has(bKey)) backwardCorridors.set(bKey, []);
      backwardCorridors.get(bKey)!.push({ edge: e, src: ep.source, tgt: ep.target });
    } else {
      const midBucket = Math.round(((ep.source.x + ep.target.x) / 2) / 48);
      const fKey = `fwd:${midBucket}`;
      if (!forwardCorridors.has(fKey)) forwardCorridors.set(fKey, []);
      forwardCorridors.get(fKey)!.push({ edge: e, src: ep.source, tgt: ep.target });
    }
  }

  for (const list of forwardCorridors.values()) {
    if (list.length <= 1) continue;
    const sorted = [...list].sort((a, b) => {
      const dy = (a.src.y + a.tgt.y) - (b.src.y + b.tgt.y);
      if (Math.abs(dy) > 1) return dy;
      return a.edge.id.localeCompare(b.edge.id);
    });
    sorted.forEach((item, idx) => {
      const offset = Math.round((idx - (sorted.length - 1) / 2) * CHANNEL_STEP);
      const hint = hints.get(item.edge.id)!;
      hint.channelOffsetPx = offset;
      // Si dos tramos horizontales colineales comparten exactamente el mismo Y y ningún puerto fue desplazado, separar en Y también
      if (
        Math.abs(item.src.y - item.tgt.y) < 4 &&
        hint.sourceOffsetPx === 0 &&
        hint.targetOffsetPx === 0 &&
        sorted.some(
          (other) =>
            other.edge.id !== item.edge.id &&
            Math.abs(other.src.y - item.src.y) < 6 &&
            Math.max(item.src.x, other.src.x) < Math.min(item.tgt.x, other.tgt.x)
        )
      ) {
        hint.sourceOffsetPx = offset;
        hint.targetOffsetPx = offset;
      }
    });
  }

  for (const list of backwardCorridors.values()) {
    if (list.length <= 1) continue;
    const sorted = [...list].sort((a, b) => {
      const dx = a.src.x - b.src.x;
      if (Math.abs(dx) > 1) return dx;
      return a.edge.id.localeCompare(b.edge.id);
    });
    sorted.forEach((item, idx) => {
      const hint = hints.get(item.edge.id)!;
      hint.channelOffsetPx = Math.round((idx - (sorted.length - 1) / 2) * CHANNEL_STEP);
    });
  }

  return hints;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getNodeBox(node: Node<any>, padding: number = 0): Box {
  const posX = node.position?.x ?? 0;
  const posY = node.position?.y ?? 0;

  let w = (node.measured?.width ?? node.width) as number;
  let h = (node.measured?.height ?? node.height) as number;

  if (node.type === 'ExclusiveGateway' || node.type === 'ParallelGateway') {
    w = Math.max(w || 0, 130);
    h = Math.max(h || 0, 125);
  } else if (
    node.type === 'StartEvent' ||
    node.type === 'EndEvent' ||
    node.type === 'TimerBoundaryEvent' ||
    node.type === 'QualityCheckpointEvent'
  ) {
    w = Math.max(w || 0, 100);
    h = Math.max(h || 0, 120);
  } else if (node.type === 'StickyNote') {
    w = Math.max(w || 0, 200);
    h = Math.max(h || 0, 150);
  } else {
    w = Math.max(w || 0, 220);
    h = Math.max(h || 0, 140);
  }

  return {
    id: node.id,
    minX: posX - padding,
    maxX: posX + w + padding,
    minY: posY - padding,
    maxY: posY + h + padding,
  };
}

/**
 * Checks if a connection is backward / retrograde
 * (e.g. target is before source in the workflow direction).
 */
export function isBackwardConnection(
  sourceX: number,
  sourceY: number,
  sourcePosition: Position,
  targetX: number,
  targetY: number,
  targetPosition: Position,
  isSelfLoop?: boolean
): boolean {
  if (isSelfLoop) return true;
  const isSourceHorizontal = sourcePosition === Position.Left || sourcePosition === Position.Right;
  const isTargetHorizontal = targetPosition === Position.Left || targetPosition === Position.Right;

  if (isSourceHorizontal && isTargetHorizontal) {
    if (sourcePosition === Position.Right && targetPosition === Position.Left) {
      // True backward only when target is at or to the left of source handle
      return targetX <= sourceX;
    }
    return targetX < sourceX;
  } else if (!isSourceHorizontal && !isTargetHorizontal) {
    if (sourcePosition === Position.Bottom && targetPosition === Position.Top) {
      // True backward only when target is at or above source handle
      return targetY <= sourceY;
    }
    return targetY < sourceY;
  }
  return false;
}

/**
 * Calculates a smooth C1-continuous curve governed by a single manual control point.
 */
export function getControlledEdgePath(
  sourceX: number,
  sourceY: number,
  sourcePosition: Position = Position.Right,
  targetX: number,
  targetY: number,
  targetPosition: Position = Position.Left,
  cp: Point,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  nodes?: Node<any>[]
): [pathString: string, labelX: number, labelY: number] {
  const sx = sourceX;
  const sy = sourceY;
  const tx = targetX;
  const ty = targetY;
  const cx = cp.x;
  const cy = cp.y;

  const isSourceHorizontal = sourcePosition === Position.Left || sourcePosition === Position.Right;
  const isTargetHorizontal = targetPosition === Position.Left || targetPosition === Position.Right;
  const backward = isBackwardConnection(sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition);

  if (backward) {
    if (isSourceHorizontal && isTargetHorizontal) {
      // In a horizontal backward connection (e.g. from right of card to left of card):
      // The curve exits source to the right (+x), loops around through cp (traveling -x, westwards),
      // and enters target from the left (+x).
      let allMaxX = sx;
      let allMinX = tx;
      if (nodes && nodes.length > 0) {
        for (const n of nodes) {
          if (!n || n.hidden || n.type === 'PoolLane') continue;
          const b = getNodeBox(n, 10);
          if (b.maxX >= Math.min(tx, sx) - 20 && b.minX <= Math.max(tx, sx) + 20) {
            allMaxX = Math.max(allMaxX, b.maxX);
            allMinX = Math.min(allMinX, b.minX);
          }
        }
      }

      const rightStubX = Math.max(allMaxX + 35, sx + 45, cx + 35);
      const leftStubX = Math.min(allMinX - 35, tx - 45, cx - 35);

      const cp1x = rightStubX;
      const cp1y = sy;
      const cp2x = rightStubX;
      const cp2y = cy;

      const cp3x = leftStubX;
      const cp3y = cy;
      const cp4x = leftStubX;
      const cp4y = ty;

      const path = `M ${sx} ${sy} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${cx} ${cy} C ${cp3x} ${cp3y}, ${cp4x} ${cp4y}, ${tx} ${ty}`;
      return [path, cx, cy];
    } else {
      // In a vertical backward connection (e.g. from bottom to top):
      let allMaxY = sy;
      let allMinY = ty;
      if (nodes && nodes.length > 0) {
        for (const n of nodes) {
          if (!n || n.hidden || n.type === 'PoolLane') continue;
          const b = getNodeBox(n, 10);
          if (b.maxY >= Math.min(ty, sy) - 20 && b.minY <= Math.max(ty, sy) + 20) {
            allMaxY = Math.max(allMaxY, b.maxY);
            allMinY = Math.min(allMinY, b.minY);
          }
        }
      }

      const bottomStubY = Math.max(allMaxY + 35, sy + 45, cy + 35);
      const topStubY = Math.min(allMinY - 35, ty - 45, cy - 35);

      const cp1x = sx;
      const cp1y = bottomStubY;
      const cp2x = cx;
      const cp2y = bottomStubY;

      const cp3x = cx;
      const cp3y = topStubY;
      const cp4x = tx;
      const cp4y = topStubY;

      const path = `M ${sx} ${sy} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${cx} ${cy} C ${cp3x} ${cp3y}, ${cp4x} ${cp4y}, ${tx} ${ty}`;
      return [path, cx, cy];
    }
  }

  if (isSourceHorizontal && isTargetHorizontal) {
    const dx1 = Math.max(10, Math.abs(cx - sx));
    const dx2 = Math.max(10, Math.abs(tx - cx));

    const secant1 = (cy - sy) / dx1;
    const secant2 = (ty - cy) / dx2;

    let slopeY = 0;
    if (secant1 * secant2 > 0) {
      slopeY = (2 * secant1 * secant2) / (secant1 + secant2);
    } else {
      slopeY = 0;
    }

    const k1 = Math.max(20, Math.min(dx1 * 0.45, 160));
    const k2 = Math.max(20, Math.min(dx2 * 0.45, 160));

    const srcDir = sourcePosition === Position.Right ? 1 : -1;
    const tgtDir = targetPosition === Position.Left ? -1 : 1;

    const cp1x = sx + srcDir * k1;
    const cp1y = sy;
    const cp2x = cx - k1;
    const cp2y = cy - k1 * slopeY;

    const cp3x = cx + k2;
    const cp3y = cy + k2 * slopeY;
    const cp4x = tx + tgtDir * k2;
    const cp4y = ty;

    const path = `M ${sx} ${sy} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${cx} ${cy} C ${cp3x} ${cp3y}, ${cp4x} ${cp4y}, ${tx} ${ty}`;
    return [path, cx, cy];
  } else {
    const dy1 = Math.max(10, Math.abs(cy - sy));
    const dy2 = Math.max(10, Math.abs(ty - cy));

    const secant1 = (cx - sx) / dy1;
    const secant2 = (tx - cx) / dy2;

    let slopeX = 0;
    if (secant1 * secant2 > 0) {
      slopeX = (2 * secant1 * secant2) / (secant1 + secant2);
    } else {
      slopeX = 0;
    }

    const k1 = Math.max(20, Math.min(dy1 * 0.45, 160));
    const k2 = Math.max(20, Math.min(dy2 * 0.45, 160));

    const srcDir = sourcePosition === Position.Bottom ? 1 : -1;
    const tgtDir = targetPosition === Position.Top ? -1 : 1;

    const cp1x = sx;
    const cp1y = sy + srcDir * k1;
    const cp2x = cx - k1 * slopeX;
    const cp2y = cy - k1;

    const cp3x = cx + k2 * slopeX;
    const cp3y = cy + k2;
    const cp4x = tx;
    const cp4y = ty + tgtDir * k2;

    const path = `M ${sx} ${sy} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${cx} ${cy} C ${cp3x} ${cp3y}, ${cp4x} ${cp4y}, ${tx} ${ty}`;
    return [path, cx, cy];
  }
}

/**
 * Calculates a loop-free smooth C1 curve through 1..4 manual control points
 * using Centripetal Catmull-Rom splines (alpha = 0.5), guaranteed never to self-loop or cusp.
 */
export function getCentripetalCatmullRomEdgePath(
  sourceX: number,
  sourceY: number,
  sourcePosition: Position = Position.Right,
  targetX: number,
  targetY: number,
  targetPosition: Position = Position.Left,
  points: Point[]
): [pathString: string, labelX: number, labelY: number] {
  if (!points || points.length === 0) {
    const [path, lx, ly] = getBezierPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition
    });
    return [path, lx, ly];
  }

  const getDir = (pos: Position): Point => {
    switch (pos) {
      case Position.Right: return { x: 1, y: 0 };
      case Position.Left: return { x: -1, y: 0 };
      case Position.Bottom: return { x: 0, y: 1 };
      case Position.Top: return { x: 0, y: -1 };
      default: return { x: 1, y: 0 };
    }
  };

  const srcDir = getDir(sourcePosition);
  const tgtDir = getDir(targetPosition);

  const knots: Point[] = [{ x: sourceX, y: sourceY }, ...points, { x: targetX, y: targetY }];
  const firstStep = Math.max(24, Math.hypot(knots[1].x - knots[0].x, knots[1].y - knots[0].y) * 0.5);
  const lastIdx = knots.length - 1;
  const lastStep = Math.max(24, Math.hypot(knots[lastIdx].x - knots[lastIdx - 1].x, knots[lastIdx].y - knots[lastIdx - 1].y) * 0.5);

  // Nodos fantasma alineados con los handles de salida y entrada para evitar rulos en extremos
  const pPre: Point = {
    x: sourceX - srcDir.x * firstStep,
    y: sourceY - srcDir.y * firstStep
  };
  const pPost: Point = {
    x: targetX - tgtDir.x * lastStep,
    y: targetY - tgtDir.y * lastStep
  };

  const ext = [pPre, ...knots, pPost];
  const alpha = 0.5;
  const dt = (a: Point, b: Point): number => {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    return Math.max(1e-3, Math.pow(d, alpha));
  };

  let path = `M ${Math.round(knots[0].x * 10) / 10} ${Math.round(knots[0].y * 10) / 10}`;

  for (let i = 1; i < ext.length - 2; i++) {
    const p0 = ext[i - 1];
    const p1 = ext[i];
    const p2 = ext[i + 1];
    const p3 = ext[i + 2];

    const t01 = dt(p0, p1);
    const t12 = dt(p1, p2);
    const t23 = dt(p2, p3);

    const m1x =
      ((p1.x - p0.x) / t01 - (p2.x - p0.x) / (t01 + t12) + (p2.x - p1.x) / t12) * t12;
    const m1y =
      ((p1.y - p0.y) / t01 - (p2.y - p0.y) / (t01 + t12) + (p2.y - p1.y) / t12) * t12;

    const m2x =
      ((p2.x - p1.x) / t12 - (p3.x - p1.x) / (t12 + t23) + (p3.x - p2.x) / t23) * t12;
    const m2y =
      ((p2.y - p1.y) / t12 - (p3.y - p1.y) / (t12 + t23) + (p3.y - p2.y) / t23) * t12;

    const c1x = p1.x + m1x / 3;
    const c1y = p1.y + m1y / 3;
    const c2x = p2.x - m2x / 3;
    const c2y = p2.y - m2y / 3;

    path += ` C ${Math.round(c1x * 10) / 10} ${Math.round(c1y * 10) / 10}, ${Math.round(c2x * 10) / 10} ${Math.round(c2y * 10) / 10}, ${Math.round(p2.x * 10) / 10} ${Math.round(p2.y * 10) / 10}`;
  }

  const midIdx = Math.floor(points.length / 2);
  return [path, points[midIdx].x, points[midIdx].y];
}

/** Construye una polilínea ortogonal (solo tramos horizontales/verticales) con esquinas redondeadas. */
export function buildRoundedOrthogonalPath(vertices: Point[], radius = 10): string {
  if (vertices.length === 0) return '';
  const cleaned: Point[] = [];
  for (const v of vertices) {
    const prev = cleaned[cleaned.length - 1];
    if (!prev || Math.hypot(v.x - prev.x, v.y - prev.y) >= 0.5) {
      cleaned.push({ x: Math.round(v.x * 10) / 10, y: Math.round(v.y * 10) / 10 });
    }
  }
  if (cleaned.length === 1) return `M ${cleaned[0].x} ${cleaned[0].y}`;
  if (cleaned.length === 2) return `M ${cleaned[0].x} ${cleaned[0].y} L ${cleaned[1].x} ${cleaned[1].y}`;

  // Eliminar puntos colineales intermedios para que el redondeo no degrade esquinas reales
  const simplified: Point[] = [cleaned[0]];
  for (let i = 1; i < cleaned.length - 1; i++) {
    const a = simplified[simplified.length - 1];
    const b = cleaned[i];
    const c = cleaned[i + 1];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) > 0.5) {
      simplified.push(b);
    }
  }
  simplified.push(cleaned[cleaned.length - 1]);

  let d = `M ${simplified[0].x} ${simplified[0].y}`;
  for (let i = 1; i < simplified.length - 1; i++) {
    const prev = simplified[i - 1];
    const curr = simplified[i];
    const next = simplified[i + 1];
    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const len1 = Math.hypot(dx1, dy1);
    const len2 = Math.hypot(dx2, dy2);
    if (len1 < 1 || len2 < 1) {
      d += ` L ${curr.x} ${curr.y}`;
      continue;
    }
    const r = Math.min(radius, len1 / 2, len2 / 2);
    const inX = Math.round((curr.x - (dx1 / len1) * r) * 10) / 10;
    const inY = Math.round((curr.y - (dy1 / len1) * r) * 10) / 10;
    const outX = Math.round((curr.x + (dx2 / len2) * r) * 10) / 10;
    const outY = Math.round((curr.y + (dy2 / len2) * r) * 10) / 10;
    d += ` L ${inX} ${inY} Q ${curr.x} ${curr.y} ${outX} ${outY}`;
  }
  const last = simplified[simplified.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

/**
 * Traza segmentos estrictamente ortogonales (en ángulo recto con esquinas redondeadas)
 * pasando por cada punto de control en orden desde origen hasta destino.
 */
export function getOrthogonalControlledEdgePath(
  sourceX: number,
  sourceY: number,
  sourcePosition: Position = Position.Right,
  targetX: number,
  targetY: number,
  targetPosition: Position = Position.Left,
  points: Point[]
): [pathString: string, labelX: number, labelY: number] {
  const isHorizontal = (pos: Position) => pos === Position.Left || pos === Position.Right;
  const srcHoriz = isHorizontal(sourcePosition);
  const tgtHoriz = isHorizontal(targetPosition);

  if (!points || points.length === 0) {
    const [path, lx, ly] = getSmoothStepPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
      borderRadius: 10
    });
    return [path, lx, ly];
  }

  const knots: Point[] = [{ x: sourceX, y: sourceY }, ...points, { x: targetX, y: targetY }];
  const vertices: Point[] = [{ x: sourceX, y: sourceY }];

  // Elegir orientación de codo por segmento: primer tramo respeta eje de salida, último respeta eje de entrada
  let preferHorizontal = srcHoriz;
  for (let i = 0; i < knots.length - 1; i++) {
    const a = knots[i];
    const b = knots[i + 1];
    const isLast = i === knots.length - 2;

    let horizFirst = preferHorizontal;
    if (isLast) {
      // Para entrar en el eje del target (horizontal -> último segmento horizontal, es decir vertical primero!)
      horizFirst = !tgtHoriz;
    }

    if (horizFirst) {
      if (Math.abs(b.x - a.x) > 0.5 && Math.abs(b.y - a.y) > 0.5) {
        vertices.push({ x: b.x, y: a.y });
      }
    } else {
      if (Math.abs(b.x - a.x) > 0.5 && Math.abs(b.y - a.y) > 0.5) {
        vertices.push({ x: a.x, y: b.y });
      }
    }
    vertices.push(b);
    preferHorizontal = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
  }

  const path = buildRoundedOrthogonalPath(vertices, 10);
  const midIdx = Math.floor(points.length / 2);
  return [path, points[midIdx].x, points[midIdx].y];
}

export function getMultiControlledEdgePath(
  sourceX: number,
  sourceY: number,
  sourcePosition: Position = Position.Right,
  targetX: number,
  targetY: number,
  targetPosition: Position = Position.Left,
  points: Point[],
  routingMode: EdgeRoutingMode = 'ORTHOGONAL'
): [pathString: string, labelX: number, labelY: number] {
  if (routingMode === 'ORTHOGONAL') {
    return getOrthogonalControlledEdgePath(
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
      points
    );
  }
  return getCentripetalCatmullRomEdgePath(
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    points
  );
}



/**
 * Calculates a clean bypass route that completely surrounds (rodea)
 * the source card, target card, and any cards in between when connecting backward.
 */
export function calculateBackwardLoopBypass(
  src: Point,
  srcPos: Position,
  tgt: Point,
  tgtPos: Position,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  nodes: Node<any>[] = [],
  sourceNodeId?: string,
  targetNodeId?: string,
  routingMode: EdgeRoutingMode = 'CURVED',
  channelOffsetPx = 0
): [string, number, number] {
  const sourceNode = nodes.find((n) => n.id === sourceNodeId);
  const targetNode = nodes.find((n) => n.id === targetNodeId);

  const relevantBoxes: Box[] = [];

  if (sourceNode) {
    relevantBoxes.push(getNodeBox(sourceNode, 10));
  } else {
    relevantBoxes.push({
      id: 'src-default',
      minX: Math.min(src.x - 220, src.x),
      maxX: Math.max(src.x + 20, src.x),
      minY: src.y - 70,
      maxY: src.y + 70,
    });
  }

  if (targetNode) {
    relevantBoxes.push(getNodeBox(targetNode, 10));
  } else {
    relevantBoxes.push({
      id: 'tgt-default',
      minX: Math.min(tgt.x - 20, tgt.x),
      maxX: Math.max(tgt.x + 220, tgt.x),
      minY: tgt.y - 70,
      maxY: tgt.y + 70,
    });
  }

  const minCardX = Math.min(...relevantBoxes.map((b) => b.minX));
  const maxCardX = Math.max(...relevantBoxes.map((b) => b.maxX));

  // Find intermediate nodes that sit in the horizontal span
  for (const node of nodes) {
    if (!node || node.hidden || node.type === 'PoolLane') continue;
    if (node.id === sourceNodeId || node.id === targetNodeId) continue;

    const b = getNodeBox(node, 10);
    if (b.maxX >= minCardX - 20 && b.minX <= maxCardX + 20) {
      relevantBoxes.push(b);
    }
  }

  const allMinX = Math.min(...relevantBoxes.map((b) => b.minX));
  const allMaxX = Math.max(...relevantBoxes.map((b) => b.maxX));
  const allMinY = Math.min(...relevantBoxes.map((b) => b.minY));
  const allMaxY = Math.max(...relevantBoxes.map((b) => b.maxY));

  const isVertical =
    (srcPos === Position.Top || srcPos === Position.Bottom) &&
    (tgtPos === Position.Top || tgtPos === Position.Bottom);

  if (isVertical) {
    const detourX = allMaxX + 50 + channelOffsetPx;
    const bottomStubY = Math.max(src.y + 40, allMaxY + 35) + channelOffsetPx;
    const topStubY = Math.min(tgt.y - 40, allMinY - 35) - channelOffsetPx;

    if (routingMode === 'ORTHOGONAL') {
      const path = buildRoundedOrthogonalPath(
        [
          src,
          { x: src.x, y: bottomStubY },
          { x: detourX, y: bottomStubY },
          { x: detourX, y: topStubY },
          { x: tgt.x, y: topStubY },
          tgt
        ],
        10
      );
      return [path, detourX, (bottomStubY + topStubY) / 2];
    }

    const path = `M ${src.x} ${src.y} C ${src.x} ${bottomStubY}, ${detourX} ${bottomStubY}, ${detourX} ${(bottomStubY + topStubY) / 2} C ${detourX} ${topStubY}, ${tgt.x} ${topStubY}, ${tgt.x} ${tgt.y}`;
    const lx = detourX;
    const ly = (bottomStubY + topStubY) / 2;
    return [path, lx, ly];
  }

  // Horizontal backward loop (e.g. from Right of B to Left of A, where A is before B)
  let routeAbove = true;
  if (srcPos === Position.Bottom || tgtPos === Position.Bottom) {
    routeAbove = false;
  } else if (srcPos === Position.Top || tgtPos === Position.Top) {
    routeAbove = true;
  } else {
    // If there is enough room above, route above. Otherwise route below.
    routeAbove = allMinY - 45 >= 30;
  }

  const detourY = (routeAbove ? allMinY - 45 : allMaxY + 45) + (routeAbove ? -channelOffsetPx : channelOffsetPx);

  const rightStubX = Math.max(src.x + 45, allMaxX + 35) + channelOffsetPx;
  const leftStubX = Math.min(tgt.x - 45, allMinX - 35) - channelOffsetPx;
  const midX = (rightStubX + leftStubX) / 2;

  if (routingMode === 'ORTHOGONAL') {
    const path = buildRoundedOrthogonalPath(
      [
        src,
        { x: rightStubX, y: src.y },
        { x: rightStubX, y: detourY },
        { x: leftStubX, y: detourY },
        { x: leftStubX, y: tgt.y },
        tgt
      ],
      10
    );
    return [path, midX, detourY];
  }

  const path = `M ${src.x} ${src.y} C ${rightStubX} ${src.y}, ${rightStubX} ${detourY}, ${midX} ${detourY} C ${leftStubX} ${detourY}, ${leftStubX} ${tgt.y}, ${tgt.x} ${tgt.y}`;
  const lx = midX;
  const ly = detourY;

  return [path, lx, ly];
}

/**
 * Calculates a clean, natural connection (Orthogonal by default in BPMN, or Centripetal Catmull-Rom Curved),
 * automatically bypasses cards on backward/loop connections,
 * and respects up to 4 manual control points when defined.
 */
export function getSmartEdgePath(options: SmartRoutingOptions): [pathString: string, labelX: number, labelY: number] {
  const {
    sourceX: rawSourceX,
    sourceY: rawSourceY,
    sourcePosition = Position.Right,
    targetX: rawTargetX,
    targetY: rawTargetY,
    targetPosition = Position.Left,
    nodes = [],
    sourceNodeId,
    targetNodeId,
    padding = 16,
    routingMode = 'CURVED',
    controlPoint,
    controlPoints,
    sourceOffsetPx = 0,
    targetOffsetPx = 0,
    channelOffsetPx = 0
  } = options;

  const isSourceHoriz = sourcePosition === Position.Left || sourcePosition === Position.Right;
  const isTargetHoriz = targetPosition === Position.Left || targetPosition === Position.Right;
  const sourceX = routingMode === 'ORTHOGONAL' && !isSourceHoriz ? rawSourceX + sourceOffsetPx : rawSourceX;
  const sourceY = routingMode === 'ORTHOGONAL' && isSourceHoriz ? rawSourceY + sourceOffsetPx : rawSourceY;
  const targetX = routingMode === 'ORTHOGONAL' && !isTargetHoriz ? rawTargetX + targetOffsetPx : rawTargetX;
  const targetY = routingMode === 'ORTHOGONAL' && isTargetHoriz ? rawTargetY + targetOffsetPx : rawTargetY;

  // 0. Manual control points (1 to 4 points)
  const manualPoints = controlPoints && controlPoints.length > 0
    ? controlPoints
    : controlPoint
    ? [controlPoint]
    : [];

  if (manualPoints.length > 0) {
    return getMultiControlledEdgePath(
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
      manualPoints,
      routingMode
    );
  }

  // 1. If this is a backward connection (connecting to a card before it), automatically route around cards
  if (isBackwardConnection(sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition)) {
    return calculateBackwardLoopBypass(
      { x: sourceX, y: sourceY },
      sourcePosition,
      { x: targetX, y: targetY },
      targetPosition,
      nodes,
      sourceNodeId,
      targetNodeId,
      routingMode,
      routingMode === 'ORTHOGONAL' ? channelOffsetPx : 0
    );
  }

  // 2. Collect third-party obstacles (strictly excluding source, target, and swimlanes)
  const obstacles: Box[] = [];

  for (const node of nodes) {
    if (!node || node.id === sourceNodeId || node.id === targetNodeId) continue;
    if (node.type === 'PoolLane' || node.hidden) continue;

    obstacles.push(getNodeBox(node, padding));
  }

  const getDefaultAutoPath = (): [string, number, number] => {
    if (routingMode === 'ORTHOGONAL') {
      const centerX = isSourceHoriz && isTargetHoriz ? Math.round((sourceX + targetX) / 2 + channelOffsetPx) : undefined;
      const centerY = !isSourceHoriz && !isTargetHoriz ? Math.round((sourceY + targetY) / 2 + channelOffsetPx) : undefined;
      const [path, lx, ly] = getSmoothStepPath({
        sourceX,
        sourceY,
        sourcePosition,
        targetX,
        targetY,
        targetPosition,
        borderRadius: 10,
        ...(centerX !== undefined ? { centerX } : {}),
        ...(centerY !== undefined ? { centerY } : {})
      });
      return [path, lx, ly];
    }
    const [path, lx, ly] = getBezierPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition
    });
    return [path, lx, ly];
  };

  // 3. If there are no intermediate obstacles on the canvas, return default path immediately
  if (obstacles.length === 0) {
    return getDefaultAutoPath();
  }

  // 4. Compute Bezier control points and test for collisions with third-party obstacles
  const p0: Point = { x: sourceX, y: sourceY };
  const p3: Point = { x: targetX, y: targetY };
  const [c1, c2] = calculateBezierControlPoints(p0, sourcePosition, p3, targetPosition);

  const collidingObstacles = getCollidingObstacles(p0, c1, c2, p3, obstacles);

  // If no third-party obstacles are in the way, return the natural path
  if (collidingObstacles.length === 0) {
    return getDefaultAutoPath();
  }

  // 5. A third-party obstacle is genuinely blocking the trajectory -> compute clean bypass
  return calculateCleanBypass(
    p0,
    sourcePosition,
    p3,
    targetPosition,
    collidingObstacles,
    routingMode,
    routingMode === 'ORTHOGONAL' ? channelOffsetPx : 0
  );
}

function calculateBezierControlPoints(
  src: Point,
  srcPos: Position,
  tgt: Point,
  tgtPos: Position
): [Point, Point] {
  const dx = Math.abs(tgt.x - src.x);
  const dy = Math.abs(tgt.y - src.y);
  const distance = Math.hypot(dx, dy);
  const offset = Math.max(4, Math.min(distance * 0.45, 140));

  let c1: Point = { ...src };
  switch (srcPos) {
    case Position.Right:
      c1 = { x: src.x + offset, y: src.y };
      break;
    case Position.Left:
      c1 = { x: src.x - offset, y: src.y };
      break;
    case Position.Top:
      c1 = { x: src.x, y: src.y - offset };
      break;
    case Position.Bottom:
      c1 = { x: src.x, y: src.y + offset };
      break;
  }

  let c2: Point = { ...tgt };
  switch (tgtPos) {
    case Position.Right:
      c2 = { x: tgt.x + offset, y: tgt.y };
      break;
    case Position.Left:
      c2 = { x: tgt.x - offset, y: tgt.y };
      break;
    case Position.Top:
      c2 = { x: tgt.x, y: tgt.y - offset };
      break;
    case Position.Bottom:
      c2 = { x: tgt.x, y: tgt.y + offset };
      break;
  }

  return [c1, c2];
}

function sampleBezier(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;

  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y
  };
}

function isSegmentCrossingBox(p1: Point, p2: Point, box: Box): boolean {
  const minX = Math.min(p1.x, p2.x);
  const maxX = Math.max(p1.x, p2.x);
  const minY = Math.min(p1.y, p2.y);
  const maxY = Math.max(p1.y, p2.y);

  if (maxX < box.minX || minX > box.maxX || maxY < box.minY || minY > box.maxY) {
    return false;
  }

  if ((p1.x >= box.minX && p1.x <= box.maxX && p1.y >= box.minY && p1.y <= box.maxY) ||
      (p2.x >= box.minX && p2.x <= box.maxX && p2.y >= box.minY && p2.y <= box.maxY)) {
    return true;
  }

  return true;
}

function getCollidingObstacles(
  p0: Point,
  c1: Point,
  c2: Point,
  p3: Point,
  obstacles: Box[]
): Box[] {
  const SAMPLES = 20;
  const samplePoints: Point[] = [p0];

  for (let i = 1; i < SAMPLES; i++) {
    samplePoints.push(sampleBezier(p0, c1, c2, p3, i / SAMPLES));
  }
  samplePoints.push(p3);

  const collided: Box[] = [];

  for (const box of obstacles) {
    let hasCollision = false;
    for (let i = 0; i < samplePoints.length - 1; i++) {
      if (isSegmentCrossingBox(samplePoints[i], samplePoints[i + 1], box)) {
        hasCollision = true;
        break;
      }
    }
    if (hasCollision) {
      collided.push(box);
    }
  }

  return collided;
}

/**
 * Computes a clean, elegant smooth bypass around forward colliding obstacles.
 */
function calculateCleanBypass(
  src: Point,
  srcPos: Position,
  tgt: Point,
  tgtPos: Position,
  collidingObs: Box[],
  routingMode: EdgeRoutingMode = 'CURVED',
  channelOffsetPx = 0
): [string, number, number] {
  let minObsY = Infinity;
  let maxObsY = -Infinity;

  for (const b of collidingObs) {
    if (b.minY < minObsY) minObsY = b.minY;
    if (b.maxY > maxObsY) maxObsY = b.maxY;
  }

  const midY = (src.y + tgt.y) / 2;
  const distToTop = Math.abs(midY - (minObsY - 30));
  const distToBottom = Math.abs(midY - (maxObsY + 30));

  const routeAbove = (srcPos === Position.Top || tgtPos === Position.Top || distToTop <= distToBottom) && (srcPos !== Position.Bottom && tgtPos !== Position.Bottom);
  const detourY = (routeAbove ? minObsY - 30 : maxObsY + 30) + (routeAbove ? -channelOffsetPx : channelOffsetPx);

  const midX = (src.x + tgt.x) / 2;
  const c1x = srcPos === Position.Right ? src.x + 35 : (srcPos === Position.Left ? src.x - 35 : src.x);
  const c1y = srcPos === Position.Bottom ? src.y + 35 : (srcPos === Position.Top ? src.y - 35 : src.y);

  const c2x = tgtPos === Position.Left ? tgt.x - 35 : (tgtPos === Position.Right ? tgt.x + 35 : tgt.x);
  const c2y = tgtPos === Position.Top ? tgt.y - 35 : (tgtPos === Position.Bottom ? tgt.y + 35 : tgt.y);

  if (routingMode === 'ORTHOGONAL') {
    const exitX = (srcPos === Position.Right ? src.x + 28 : srcPos === Position.Left ? src.x - 28 : src.x) + channelOffsetPx;
    const enterX = (tgtPos === Position.Left ? tgt.x - 28 : tgtPos === Position.Right ? tgt.x + 28 : tgt.x) - channelOffsetPx;
    const path = buildRoundedOrthogonalPath(
      [
        src,
        { x: exitX, y: src.y },
        { x: exitX, y: detourY },
        { x: enterX, y: detourY },
        { x: enterX, y: tgt.y },
        tgt
      ],
      10
    );
    return [path, midX, detourY];
  }

  const path = `M ${src.x} ${src.y} C ${c1x} ${c1y}, ${midX} ${detourY}, ${midX} ${detourY} C ${midX} ${detourY}, ${c2x} ${c2y}, ${tgt.x} ${tgt.y}`;
  const lx = midX;
  const ly = detourY;

  return [path, lx, ly];
}

/**
 * Computes the exact (x, y) coordinates on an SVG path string for a given ratio (0 to 1).
 * Always returns a point that lies strictly on the connection path.
 */
export function getPointOnSvgPath(
  pathD: string,
  ratio: number
): { x: number; y: number } | null {
  if (!pathD) return null;
  const clampedRatio = Math.max(0.02, Math.min(0.98, ratio));

  if (typeof document !== 'undefined') {
    try {
      const pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      pathEl.setAttribute('d', pathD);
      const totalLen = pathEl.getTotalLength();
      if (totalLen && !isNaN(totalLen)) {
        const pt = pathEl.getPointAtLength(clampedRatio * totalLen);
        return { x: Math.round(pt.x), y: Math.round(pt.y) };
      }
    } catch {
      // Fallback to null
    }
  }
  return null;
}

/**
 * Projects a target canvas coordinate (flow position) onto an SVG path string,
 * finding the closest ratio along the path (clamped between 0.05 and 0.95).
 */
export function getClosestRatioOnSvgPath(
  pathD: string,
  target: { x: number; y: number }
): number {
  if (!pathD) return 0.5;

  if (typeof document !== 'undefined') {
    try {
      const pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      pathEl.setAttribute('d', pathD);
      const totalLen = pathEl.getTotalLength();
      if (!totalLen || isNaN(totalLen)) return 0.5;

      const SAMPLES = 80;
      let bestDistSq = Infinity;
      let bestLen = totalLen * 0.5;

      for (let i = 1; i <= SAMPLES; i++) {
        const len = (i / (SAMPLES + 1)) * totalLen;
        const pt = pathEl.getPointAtLength(len);
        const dx = pt.x - target.x;
        const dy = pt.y - target.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestLen = len;
        }
      }

      // Local refinement: search +/- 1 step with 10 fine steps
      const step = totalLen / (SAMPLES + 1);
      const fineStart = Math.max(0.03 * totalLen, bestLen - step);
      const fineEnd = Math.min(0.97 * totalLen, bestLen + step);
      const FINE_SAMPLES = 10;

      for (let j = 0; j <= FINE_SAMPLES; j++) {
        const len = fineStart + (j / FINE_SAMPLES) * (fineEnd - fineStart);
        const pt = pathEl.getPointAtLength(len);
        const dx = pt.x - target.x;
        const dy = pt.y - target.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestLen = len;
        }
      }

      return Math.max(0.05, Math.min(0.95, Math.round((bestLen / totalLen) * 100) / 100));
    } catch {
      return 0.5;
    }
  }

  return 0.5;
}
