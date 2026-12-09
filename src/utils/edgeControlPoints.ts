import type { Edge, Node } from '@xyflow/react';
import type {
  BpmnNodeData,
  EdgeRoutingMode,
  RelativeControlPoint,
  SequenceFlowData
} from '../types/process';
import type { ProcessProjectFile } from '../types/project';

export interface CanvasPoint {
  x: number;
  y: number;
}

export const DEFAULT_BPMN_ROUTING_MODE: EdgeRoutingMode = 'ORTHOGONAL';

export function resolveEdgeRoutingMode(
  edgeData?: Partial<SequenceFlowData>,
  projectDefault?: EdgeRoutingMode
): EdgeRoutingMode {
  if (edgeData?.routingMode === 'CURVED' || edgeData?.routingMode === 'ORTHOGONAL') {
    return edgeData.routingMode;
  }
  if (projectDefault === 'CURVED' || projectDefault === 'ORTHOGONAL') {
    return projectDefault;
  }
  return DEFAULT_BPMN_ROUTING_MODE;
}

/** Convierte un punto absoluto del lienzo en coordenadas relativas al eje origen -> destino. */
export function toRelativeControlPoint(
  point: CanvasPoint,
  source: CanvasPoint,
  target: CanvasPoint
): RelativeControlPoint {
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const len = Math.hypot(dx, dy);

  if (len < 1) {
    return {
      t: 0.5,
      offset: 0,
      fallbackDx: Math.round((point.x - source.x) * 100) / 100,
      fallbackDy: Math.round((point.y - source.y) * 100) / 100
    };
  }

  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const rx = point.x - source.x;
  const ry = point.y - source.y;

  const t = (rx * ux + ry * uy) / len;
  const offset = rx * nx + ry * ny;

  return {
    t: Math.round(t * 10000) / 10000,
    offset: Math.round(offset * 100) / 100
  };
}

/** Proyecta un punto relativo al segmento actual (source, target) en coordenadas absolutas del lienzo. */
export function toAbsoluteControlPoint(
  rel: RelativeControlPoint,
  source: CanvasPoint,
  target: CanvasPoint
): CanvasPoint {
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const len = Math.hypot(dx, dy);

  if (len < 1) {
    return {
      x: Math.round(source.x + (rel.fallbackDx ?? 0)),
      y: Math.round(source.y + (rel.fallbackDy ?? 0))
    };
  }

  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  return {
    x: Math.round(source.x + rel.t * dx + rel.offset * nx),
    y: Math.round(source.y + rel.t * dy + rel.offset * ny)
  };
}

/** Ordena puntos de control de origen a destino según su proyección sobre el eje (source -> target). */
export function sortControlPointsAlongEdge(
  points: CanvasPoint[],
  source: CanvasPoint,
  target: CanvasPoint
): CanvasPoint[] {
  if (points.length <= 1) return points.map((p) => ({ x: p.x, y: p.y }));
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const lenSq = dx * dx + dy * dy;

  if (lenSq < 1) {
    return [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  }

  return [...points].sort((a, b) => {
    const ta = ((a.x - source.x) * dx + (a.y - source.y) * dy) / lenSq;
    const tb = ((b.x - source.x) * dx + (b.y - source.y) * dy) / lenSq;
    return ta - tb;
  });
}

export function toRelativeControlPoints(
  points: CanvasPoint[],
  source: CanvasPoint,
  target: CanvasPoint
): RelativeControlPoint[] {
  const ordered = sortControlPointsAlongEdge(points, source, target);
  return ordered.map((p) => toRelativeControlPoint(p, source, target));
}

/** Resuelve los puntos absolutos activos de un conector priorizando relativeControlPoints. */
export function resolveEdgeControlPoints(
  data: Partial<SequenceFlowData> | undefined,
  source: CanvasPoint,
  target: CanvasPoint
): CanvasPoint[] {
  if (!data) return [];

  if (Array.isArray(data.relativeControlPoints) && data.relativeControlPoints.length > 0) {
    const maxCount =
      typeof data.controlPointsCount === 'number' && data.controlPointsCount > 0
        ? Math.min(4, data.controlPointsCount)
        : Math.min(4, data.relativeControlPoints.length);
    const resolved = data.relativeControlPoints
      .slice(0, maxCount)
      .map((r) => toAbsoluteControlPoint(r, source, target));
    return sortControlPointsAlongEdge(resolved, source, target);
  }

  if (Array.isArray(data.controlPoints) && data.controlPoints.length > 0) {
    const maxCount =
      typeof data.controlPointsCount === 'number' && data.controlPointsCount > 0
        ? Math.min(4, data.controlPointsCount)
        : Math.min(4, data.controlPoints.length);
    return sortControlPointsAlongEdge(data.controlPoints.slice(0, maxCount), source, target);
  }

  if (data.controlPoint) {
    return [{ ...data.controlPoint }];
  }

  return [];
}

export function hasCustomEdgeTrajectory(data?: Partial<SequenceFlowData>): boolean {
  if (!data) return false;
  if (Array.isArray(data.relativeControlPoints) && data.relativeControlPoints.length > 0) return true;
  if (Array.isArray(data.controlPoints) && data.controlPoints.length > 0) return true;
  return Boolean(data.controlPoint);
}

/**
 * Reparte nuevos puntos de control sobre la trayectoria actual (a 1/(n+1), 2/(n+1)...)
 * sin encimarlos con puntos existentes ni entre sí, ordenados de origen a destino.
 */
export function distributeControlPointsOnPath(
  existing: CanvasPoint[],
  desiredCount: number,
  sampleAtRatio: (ratio: number) => CanvasPoint,
  source: CanvasPoint,
  target: CanvasPoint,
  minDistancePx = 22
): CanvasPoint[] {
  const clampedCount = Math.max(1, Math.min(4, Math.round(desiredCount)));
  const orderedExisting = sortControlPointsAlongEdge(existing, source, target);

  if (orderedExisting.length >= clampedCount) {
    return orderedExisting.slice(0, clampedCount);
  }

  const result = orderedExisting.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));
  const idealRatios: number[] = [];
  for (let i = 1; i <= clampedCount; i++) {
    idealRatios.push(i / (clampedCount + 1));
  }
  const candidateRatios = [
    ...idealRatios,
    0.15, 0.35, 0.5, 0.65, 0.85, 0.25, 0.75, 0.1, 0.9, 0.42, 0.58
  ];

  const isFarEnough = (pt: CanvasPoint, list: CanvasPoint[], threshold: number): boolean => {
    if (Math.hypot(pt.x - source.x, pt.y - source.y) < 12) return false;
    if (Math.hypot(pt.x - target.x, pt.y - target.y) < 12) return false;
    return list.every((other) => Math.hypot(pt.x - other.x, pt.y - other.y) >= threshold);
  };

  while (result.length < clampedCount) {
    let chosen: CanvasPoint | null = null;
    for (const threshold of [minDistancePx, 10, 4]) {
      for (const ratio of candidateRatios) {
        const candidate = sampleAtRatio(ratio);
        if (isFarEnough(candidate, result, threshold)) {
          chosen = { x: Math.round(candidate.x), y: Math.round(candidate.y) };
          break;
        }
      }
      if (chosen) break;
    }

    if (!chosen) {
      // Fallback extremo para conectores muy cortos: elige el candidato más alejado de los existentes
      let bestDist = -1;
      for (const ratio of candidateRatios) {
        const candidate = sampleAtRatio(ratio);
        const minDist =
          result.length === 0
            ? Infinity
            : Math.min(...result.map((o) => Math.hypot(candidate.x - o.x, candidate.y - o.y)));
        if (minDist > bestDist) {
          bestDist = minDist;
          chosen = { x: Math.round(candidate.x), y: Math.round(candidate.y) };
        }
      }
    }

    if (chosen) result.push(chosen);
    else break;
  }

  return sortControlPointsAlongEdge(result, source, target);
}

/**
 * En pointerdown sobre el trazado: reutiliza un punto cercano (<24px) o inserta uno nuevo
 * ordenado origen -> destino (máx. 4 puntos) y devuelve el índice activo para arrastrarlo en el mismo gesto.
 */
export function insertOrPickControlPointAt(
  existing: CanvasPoint[],
  clickPos: CanvasPoint,
  source: CanvasPoint,
  target: CanvasPoint,
  maxPoints = 4,
  pickRadiusPx = 24
): { points: CanvasPoint[]; activeIndex: number } {
  const ordered = sortControlPointsAlongEdge(existing, source, target);

  let closestIdx = -1;
  let closestDist = Infinity;
  ordered.forEach((p, idx) => {
    const d = Math.hypot(p.x - clickPos.x, p.y - clickPos.y);
    if (d < pickRadiusPx && d < closestDist) {
      closestDist = d;
      closestIdx = idx;
    }
  });

  if (closestIdx >= 0) {
    return { points: ordered, activeIndex: closestIdx };
  }

  const snappedClick = { x: Math.round(clickPos.x), y: Math.round(clickPos.y) };
  let nextList: CanvasPoint[];
  if (ordered.length < maxPoints) {
    nextList = [...ordered, snappedClick];
  } else {
    // Si ya hay 4 puntos, reemplaza el más cercano al clic para no perder coherencia
    let replaceIdx = 0;
    let bestD = Infinity;
    ordered.forEach((p, idx) => {
      const d = Math.hypot(p.x - snappedClick.x, p.y - snappedClick.y);
      if (d < bestD) {
        bestD = d;
        replaceIdx = idx;
      }
    });
    nextList = ordered.map((p, i) => (i === replaceIdx ? snappedClick : p));
  }

  const sorted = sortControlPointsAlongEdge(nextList, source, target);
  const activeIndex = sorted.findIndex((p) => p.x === snappedClick.x && p.y === snappedClick.y);
  return {
    points: sorted,
    activeIndex: activeIndex >= 0 ? activeIndex : sorted.length - 1
  };
}

/** Estima los puntos de anclaje origen y destino cuando no hay handles medidos por el DOM (migración / exportación). */
export function estimateEdgeEndpointsFromNodes(
  edge: Edge<SequenceFlowData>,
  nodes: Node<BpmnNodeData>[]
): { source: CanvasPoint; target: CanvasPoint } | null {
  const sNode = nodes.find((n) => n.id === edge.source);
  const tNode = nodes.find((n) => n.id === edge.target);
  if (!sNode || !tNode) return null;

  const getDims = (n: Node<BpmnNodeData>) => {
    const w = (n.measured?.width ?? n.width ?? (n.style?.width as number | undefined)) || 210;
    const h = (n.measured?.height ?? n.height ?? (n.style?.height as number | undefined)) || 120;
    return { w: Number(w), h: Number(h) };
  };

  const sD = getDims(sNode);
  const tD = getDims(tNode);

  return {
    source: {
      x: (sNode.position?.x ?? 0) + sD.w,
      y: (sNode.position?.y ?? 0) + sD.h / 2
    },
    target: {
      x: tNode.position?.x ?? 0,
      y: (tNode.position?.y ?? 0) + tD.h / 2
    }
  };
}

/**
 * Migra de forma idempotente conectores con controlPoints/controlPoint absolutos heredados
 * hacia relativeControlPoints, manteniendo intactas las trayectorias guardadas (incluyendo subprocesos).
 */
export function migrateGraphEdgesControlPoints(
  nodes: Node<BpmnNodeData>[],
  edges: Edge<SequenceFlowData>[]
): { nodes: Node<BpmnNodeData>[]; edges: Edge<SequenceFlowData>[]; changed: boolean } {
  let changed = false;

  const nextEdges = edges.map((edge) => {
    const data = edge.data;
    if (!data) return edge;

    const alreadyRelative =
      Array.isArray(data.relativeControlPoints) && data.relativeControlPoints.length > 0;
    const legacyAbs: CanvasPoint[] =
      Array.isArray(data.controlPoints) && data.controlPoints.length > 0
        ? data.controlPoints
        : data.controlPoint
        ? [data.controlPoint]
        : [];

    if (alreadyRelative || legacyAbs.length === 0) return edge;

    const endpoints = estimateEdgeEndpointsFromNodes(edge, nodes);
    if (!endpoints) return edge;

    const rels = toRelativeControlPoints(legacyAbs, endpoints.source, endpoints.target);
    changed = true;
    return {
      ...edge,
      data: {
        ...data,
        controlPointsCount: Math.max(1, Math.min(4, data.controlPointsCount || rels.length)),
        relativeControlPoints: rels
      }
    };
  });

  const nextNodes = nodes.map((node) => {
    if (!node.data?.subProcessCanvas) return node;
    const sub = node.data.subProcessCanvas;
    const migratedSub = migrateGraphEdgesControlPoints(sub.nodes || [], sub.edges || []);
    if (!migratedSub.changed) return node;
    changed = true;
    return {
      ...node,
      data: {
        ...node.data,
        subProcessCanvas: {
          nodes: migratedSub.nodes,
          edges: migratedSub.edges
        }
      }
    };
  });

  return {
    nodes: changed ? nextNodes : nodes,
    edges: changed ? nextEdges : edges,
    changed
  };
}

export function migrateProjectEdgeControlPoints(project: ProcessProjectFile): ProcessProjectFile {
  const migrated = migrateGraphEdgesControlPoints(project.nodes || [], project.edges || []);
  if (!migrated.changed) return project;
  return {
    ...project,
    nodes: migrated.nodes,
    edges: migrated.edges
  };
}

/**
 * Resetea trayectorias personalizadas (relativeControlPoints, controlPoints, controlPoint)
 * en un nivel del grafo (usado cuando el usuario elige "Restablecer todas a automático" en Auto-Ordenar).
 */
export function clearCustomEdgeTrajectories(edges: Edge<SequenceFlowData>[]): Edge<SequenceFlowData>[] {
  return edges.map((edge) => {
    if (!hasCustomEdgeTrajectory(edge.data)) return edge;
    return {
      ...edge,
      data: {
        id: edge.data?.id || edge.id,
        source: edge.data?.source || edge.source,
        target: edge.data?.target || edge.target,
        ...edge.data,
        relativeControlPoints: undefined,
        controlPoints: undefined,
        controlPoint: undefined,
        controlPointsCount: undefined
      }
    };
  });
}

export function clearProjectCustomEdgeTrajectories(project: ProcessProjectFile): ProcessProjectFile {
  const clearDeepNodes = (nodes: Node<BpmnNodeData>[]): Node<BpmnNodeData>[] =>
    nodes.map((node) => {
      if (!node.data?.subProcessCanvas) return node;
      return {
        ...node,
        data: {
          ...node.data,
          subProcessCanvas: {
            nodes: clearDeepNodes(node.data.subProcessCanvas.nodes || []),
            edges: clearCustomEdgeTrajectories(node.data.subProcessCanvas.edges || []),
          }
        }
      };
    });

  return {
    ...project,
    nodes: clearDeepNodes(project.nodes || []),
    edges: clearCustomEdgeTrajectories(project.edges || []),
  };
}

/**
 * Tras mover o reordenar nodos, recalcula las coordenadas absolutas de caché (controlPoints/controlPoint)
 * a partir de relativeControlPoints para que cualquier vista/exportador coincida exactamente.
 */
export function syncEdgesControlPointsAfterNodeMove(
  nodes: Node<BpmnNodeData>[],
  edges: Edge<SequenceFlowData>[]
): Edge<SequenceFlowData>[] {
  return edges.map((edge) => {
    if (!hasCustomEdgeTrajectory(edge.data)) return edge;
    const endpoints = estimateEdgeEndpointsFromNodes(edge, nodes);
    if (!endpoints) return edge;
    const resolved = resolveEdgeControlPoints(edge.data, endpoints.source, endpoints.target);
    if (resolved.length === 0) return edge;
    return {
      ...edge,
      data: {
        id: edge.data?.id || edge.id,
        source: edge.data?.source || edge.source,
        target: edge.data?.target || edge.target,
        ...edge.data,
        controlPoints: resolved,
        controlPoint: resolved[0],
        controlPointsCount: edge.data?.controlPointsCount || resolved.length,
      }
    };
  });
}
