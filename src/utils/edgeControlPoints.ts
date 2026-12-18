import type { Edge, Node } from '@xyflow/react';
import type {
  BpmnNodeData,
  EdgeRoutingMode,
  RelativeControlPoint,
  SequenceFlowData
} from '../types/process';
import type { ProcessProjectFile, ProjectEdgeStyle } from '../types/project';

export interface CanvasPoint {
  x: number;
  y: number;
}

/** Valor seguro para proyectos existentes sin configuración explícita: Curvo (PST-141). */
export const LEGACY_PROJECT_EDGE_STYLE: ProjectEdgeStyle = 'curved';
/** Valor por defecto para proyectos NUEVOS creados en el editor: Ortogonal (PST-141). */
export const NEW_PROJECT_EDGE_STYLE: ProjectEdgeStyle = 'orthogonal';

export function edgeStyleToRoutingMode(edgeStyle?: ProjectEdgeStyle): EdgeRoutingMode {
  return edgeStyle === 'orthogonal' ? 'ORTHOGONAL' : 'CURVED';
}

export function routingModeToEdgeStyle(mode?: EdgeRoutingMode): ProjectEdgeStyle {
  return mode === 'ORTHOGONAL' ? 'orthogonal' : 'curved';
}

/**
 * Resuelve el estilo por defecto del proyecto respetando compatibilidad con proyectos existentes:
 * - Si tiene `edgeStyle` ('curved' | 'orthogonal'), lo usa.
 * - Si no tiene `edgeStyle` pero sí `defaultRoutingMode === 'ORTHOGONAL'`, devuelve 'ORTHOGONAL'.
 * - Cualquier proyecto legado previo a v03.11 (sin ninguno de los dos) permanece en 'CURVED'.
 */
export function resolveProjectDefaultRoutingMode(
  project?: Pick<ProcessProjectFile, 'edgeStyle' | 'defaultRoutingMode'> | null
): EdgeRoutingMode {
  if (project?.edgeStyle === 'curved') return 'CURVED';
  if (project?.edgeStyle === 'orthogonal') return 'ORTHOGONAL';
  if (project?.defaultRoutingMode === 'ORTHOGONAL') return 'ORTHOGONAL';
  return 'CURVED';
}

export function resolveEdgeRoutingMode(
  edgeData?: Partial<SequenceFlowData>,
  projectDefault?: EdgeRoutingMode | ProjectEdgeStyle
): EdgeRoutingMode {
  if (edgeData?.routingMode === 'CURVED' || edgeData?.routingMode === 'ORTHOGONAL') {
    return edgeData.routingMode;
  }
  if (projectDefault === 'orthogonal' || projectDefault === 'ORTHOGONAL') {
    return 'ORTHOGONAL';
  }
  return 'CURVED';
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
    t: Math.round(t * 100000) / 100000,
    offset: Math.round(offset * 1000) / 1000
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

function samePointApprox(a?: { x: number; y: number }, b?: { x: number; y: number }): boolean {
  if (!a || !b) return false;
  return Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5;
}

/**
 * Resuelve los puntos absolutos activos de un conector:
 * - Si fue migrado automáticamente desde puntos legados y los nodos origen/destino siguen en su
 *   posición original (`migratedAnchor`), devuelve exactamente las coordenadas originales (`0 px` de desvío).
 * - Si los nodos se movieron o los puntos fueron editados en relativo, proyecta `relativeControlPoints`.
 */
export function resolveEdgeControlPoints(
  data: Partial<SequenceFlowData> | undefined,
  source: CanvasPoint,
  target: CanvasPoint,
  currentNodePositions?: { sourcePos?: { x: number; y: number }; targetPos?: { x: number; y: number } }
): CanvasPoint[] {
  if (!data) return [];

  const legacyAbs: CanvasPoint[] =
    Array.isArray(data.controlPoints) && data.controlPoints.length > 0
      ? data.controlPoints
      : data.controlPoint
      ? [data.controlPoint]
      : [];

  if (
    data.migratedAnchor &&
    legacyAbs.length > 0 &&
    (!currentNodePositions ||
      (samePointApprox(currentNodePositions.sourcePos, data.migratedAnchor.sourcePos) &&
        samePointApprox(currentNodePositions.targetPos, data.migratedAnchor.targetPos)))
  ) {
    const maxCount =
      typeof data.controlPointsCount === 'number' && data.controlPointsCount > 0
        ? Math.min(4, data.controlPointsCount)
        : Math.min(4, legacyAbs.length);
    return sortControlPointsAlongEdge(legacyAbs.slice(0, maxCount), source, target);
  }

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

  if (legacyAbs.length > 0) {
    const maxCount =
      typeof data.controlPointsCount === 'number' && data.controlPointsCount > 0
        ? Math.min(4, data.controlPointsCount)
        : Math.min(4, legacyAbs.length);
    return sortControlPointsAlongEdge(legacyAbs.slice(0, maxCount), source, target);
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
  if (ordered.length >= maxPoints) {
    let replaceIdx = 0;
    let bestD = Infinity;
    ordered.forEach((p, idx) => {
      const d = Math.hypot(p.x - snappedClick.x, p.y - snappedClick.y);
      if (d < bestD) {
        bestD = d;
        replaceIdx = idx;
      }
    });
    nextList = ordered.map((p, idx) => (idx === replaceIdx ? snappedClick : p));
  } else {
    nextList = [...ordered, snappedClick];
  }

  const sorted = sortControlPointsAlongEdge(nextList, source, target);
  const activeIndex = sorted.findIndex((p) => p.x === snappedClick.x && p.y === snappedClick.y);
  return {
    points: sorted,
    activeIndex: activeIndex >= 0 ? activeIndex : sorted.length - 1
  };
}

function getFallbackNodeDims(n: Node<BpmnNodeData>): { w: number; h: number } {
  const mw = n.measured?.width ?? n.width ?? (n.style?.width as number | undefined);
  const mh = n.measured?.height ?? n.height ?? (n.style?.height as number | undefined);
  if (typeof mw === 'number' && typeof mh === 'number' && mw > 0 && mh > 0) {
    return { w: mw, h: mh };
  }
  const type = n.type || n.data?.nodeType || '';
  if (type === 'StartEvent' || type === 'EndEvent' || type === 'TimerBoundaryEvent') {
    return { w: 100, h: 110 };
  }
  if (type === 'ExclusiveGateway' || type === 'ParallelGateway') {
    return { w: 150, h: 150 };
  }
  if (type === 'StickyNote') {
    return { w: 170, h: 120 };
  }
  if (n.data?.displayMode === 'title_only') {
    return type === 'SubProcess' ? { w: 180, h: 75 } : { w: 170, h: 70 };
  }
  if (n.data?.orientation === 'vertical') {
    return { w: 160, h: 200 };
  }
  if (type === 'SubProcess') {
    return { w: 240, h: 145 };
  }
  return { w: 220, h: 140 };
}

function resolveHandleAnchorPoint(
  node: Node<BpmnNodeData>,
  handleId: string | null | undefined,
  defaultSide: 'left' | 'right'
): CanvasPoint {
  const { w, h } = getFallbackNodeDims(node);
  const x = node.position?.x ?? 0;
  const y = node.position?.y ?? 0;
  const lower = (handleId || '').toLowerCase();

  if (lower.includes('top')) return { x: x + w / 2, y };
  if (lower.includes('bottom')) return { x: x + w / 2, y: y + h };
  if (lower.includes('left')) return { x, y: y + h / 2 };
  if (lower.includes('right')) return { x: x + w, y: y + h / 2 };

  return defaultSide === 'right' ? { x: x + w, y: y + h / 2 } : { x, y: y + h / 2 };
}

/** Estima los puntos de anclaje origen y destino cuando no hay handles medidos por el DOM. */
export function estimateEdgeEndpointsFromNodes(
  edge: Edge<SequenceFlowData>,
  nodes: Node<BpmnNodeData>[]
): { source: CanvasPoint; target: CanvasPoint } | null {
  const sNode = nodes.find((n) => n.id === edge.source);
  const tNode = nodes.find((n) => n.id === edge.target);
  if (!sNode || !tNode) return null;

  return {
    source: resolveHandleAnchorPoint(sNode, edge.sourceHandle, 'right'),
    target: resolveHandleAnchorPoint(tNode, edge.targetHandle, 'left')
  };
}

/**
 * Migra de forma idempotente conectores con controlPoints/controlPoint absolutos heredados
 * hacia relativeControlPoints, conservando `migratedAnchor` para preservar 0 px de desvío
 * mientras los nodos no se hayan desplazado.
 */
export function migrateGraphEdgesControlPoints(
  nodes: Node<BpmnNodeData>[],
  edges: Edge<SequenceFlowData>[]
): { nodes: Node<BpmnNodeData>[]; edges: Edge<SequenceFlowData>[]; changed: boolean } {
  let changed = false;

  const nextEdges = edges.map((edge) => {
    const normalizedType = !edge.type || edge.type === 'smartStep' ? 'sequenceFlow' : edge.type;
    const typeChanged = normalizedType !== edge.type;
    if (typeChanged) changed = true;

    const data = edge.data;
    if (!data) {
      return typeChanged ? { ...edge, type: normalizedType } : edge;
    }

    const alreadyRelative =
      Array.isArray(data.relativeControlPoints) && data.relativeControlPoints.length > 0;
    const legacyAbs: CanvasPoint[] =
      Array.isArray(data.controlPoints) && data.controlPoints.length > 0
        ? data.controlPoints
        : data.controlPoint
        ? [data.controlPoint]
        : [];

    if (alreadyRelative || legacyAbs.length === 0) {
      return typeChanged ? { ...edge, type: normalizedType } : edge;
    }

    const endpoints = estimateEdgeEndpointsFromNodes(edge, nodes);
    const sNode = nodes.find((n) => n.id === edge.source);
    const tNode = nodes.find((n) => n.id === edge.target);
    if (!endpoints || !sNode || !tNode) {
      return typeChanged ? { ...edge, type: normalizedType } : edge;
    }

    const rels = toRelativeControlPoints(legacyAbs, endpoints.source, endpoints.target);
    changed = true;
    return {
      ...edge,
      type: normalizedType,
      data: {
        ...data,
        controlPointsCount: Math.max(1, Math.min(4, data.controlPointsCount || rels.length)),
        relativeControlPoints: rels,
        migratedAnchor: {
          sourcePos: { x: sNode.position.x, y: sNode.position.y },
          targetPos: { x: tNode.position.x, y: tNode.position.y }
        }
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
  // Proyectos previos sin `edgeStyle` ni `defaultRoutingMode` deben permanecer en 'curved' (PST-141)
  const expectedStyle: ProjectEdgeStyle =
    project.edgeStyle === 'orthogonal' ||
    (!project.edgeStyle && project.defaultRoutingMode === 'ORTHOGONAL')
      ? 'orthogonal'
      : 'curved';
  const expectedRouting = edgeStyleToRoutingMode(expectedStyle);
  const styleChanged = project.edgeStyle !== expectedStyle || project.defaultRoutingMode !== expectedRouting;

  if (!migrated.changed && !styleChanged) return project;
  return {
    ...project,
    edgeStyle: expectedStyle,
    defaultRoutingMode: expectedRouting,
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
        migratedAnchor: undefined,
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
 * Aplica un estilo de conector (`curved` | `orthogonal`) a todo el proyecto,
 * limpiando excepciones individuales en el nivel raíz y todos los subprocesos.
 */
export function applyEdgeStyleToProject(
  project: ProcessProjectFile,
  style: ProjectEdgeStyle
): ProcessProjectFile {
  const routingMode = edgeStyleToRoutingMode(style);
  const clearOverrides = (edges: Edge<SequenceFlowData>[]): Edge<SequenceFlowData>[] =>
    edges.map((edge) => ({
      ...edge,
      data: {
        id: edge.data?.id || edge.id,
        source: edge.data?.source || edge.source,
        target: edge.data?.target || edge.target,
        ...edge.data,
        routingMode: undefined
      }
    }));

  const clearDeepNodes = (nodes: Node<BpmnNodeData>[]): Node<BpmnNodeData>[] =>
    nodes.map((node) => {
      if (!node.data?.subProcessCanvas) return node;
      return {
        ...node,
        data: {
          ...node.data,
          subProcessCanvas: {
            nodes: clearDeepNodes(node.data.subProcessCanvas.nodes || []),
            edges: clearOverrides(node.data.subProcessCanvas.edges || [])
          }
        }
      };
    });

  return {
    ...project,
    edgeStyle: style,
    defaultRoutingMode: routingMode,
    nodes: clearDeepNodes(project.nodes || []),
    edges: clearOverrides(project.edges || [])
  };
}

/** Cuenta cuántos conectores en el proyecto tienen una excepción individual `routingMode`. */
export function countEdgeStyleExceptions(project: ProcessProjectFile): number {
  let count = 0;
  const countEdges = (edges: Edge<SequenceFlowData>[]) => {
    for (const e of edges) {
      if (e.data?.routingMode === 'CURVED' || e.data?.routingMode === 'ORTHOGONAL') count++;
    }
  };
  const walkNodes = (nodes: Node<BpmnNodeData>[]) => {
    for (const n of nodes) {
      if (n.data?.subProcessCanvas) {
        countEdges(n.data.subProcessCanvas.edges || []);
        walkNodes(n.data.subProcessCanvas.nodes || []);
      }
    }
  };
  countEdges(project.edges || []);
  walkNodes(project.nodes || []);
  return count;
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
    const sNode = nodes.find((n) => n.id === edge.source);
    const tNode = nodes.find((n) => n.id === edge.target);
    const resolved = resolveEdgeControlPoints(edge.data, endpoints.source, endpoints.target, {
      sourcePos: sNode?.position,
      targetPos: tNode?.position
    });
    if (resolved.length === 0) return edge;
    const moved =
      edge.data?.migratedAnchor &&
      (!samePointApprox(sNode?.position, edge.data.migratedAnchor.sourcePos) ||
        !samePointApprox(tNode?.position, edge.data.migratedAnchor.targetPos));
    return {
      ...edge,
      data: {
        id: edge.data?.id || edge.id,
        source: edge.data?.source || edge.source,
        target: edge.data?.target || edge.target,
        ...edge.data,
        ...(moved ? { migratedAnchor: undefined } : {}),
        controlPoints: resolved,
        controlPoint: resolved[0],
        controlPointsCount: edge.data?.controlPointsCount || resolved.length,
      }
    };
  });
}
