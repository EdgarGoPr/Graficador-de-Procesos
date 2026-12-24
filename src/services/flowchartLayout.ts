import { Node, Edge, MarkerType } from '@xyflow/react';
import { BpmnNodeData, SequenceFlowData } from '../types/process';
import { getJoinGatewayNodeIds, resolveProcessNodeDisplayTitle } from './topologicalSort';

export interface FlowchartLayoutResult {
  nodes: Node<BpmnNodeData>[];
  edges: Edge<SequenceFlowData>[];
  totalWidth: number;
  totalHeight: number;
  layerCount: number;
  layers: string[][];
  backEdgeIds: Set<string>;
}

const NODE_WIDTH = 260;
const NODE_HEIGHT = 70;
const HORIZONTAL_GAP = 80;
const VERTICAL_GAP = 140;

/**
 * Detecta las aristas de retorno (back-edges) recorriendo desde StartEvent (y raíces sin entradas como respaldo).
 * Un conector es de retorno cuando apunta a un nodo que sigue activo en la pila DFS (ancestro del camino actual).
 */
export function detectFlowchartBackEdges(
  processNodes: Node<BpmnNodeData>[],
  processEdges: Edge<SequenceFlowData>[]
): Set<string> {
  const outEdges = new Map<string, Edge<SequenceFlowData>[]>();
  const inDegree = new Map<string, number>();
  processNodes.forEach((n) => {
    outEdges.set(n.id, []);
    inDegree.set(n.id, 0);
  });
  processEdges.forEach((e) => {
    outEdges.get(e.source)?.push(e);
    inDegree.set(e.target, (inDegree.get(e.target) || 0) + 1);
  });

  const backEdgeIds = new Set<string>();
  const state = new Map<string, 'visiting' | 'visited'>();

  const dfs = (nodeId: string) => {
    state.set(nodeId, 'visiting');
    for (const edge of outEdges.get(nodeId) || []) {
      const targetState = state.get(edge.target);
      if (targetState === 'visiting') {
        backEdgeIds.add(edge.id);
      } else if (!targetState) {
        dfs(edge.target);
      }
    }
    state.set(nodeId, 'visited');
  };

  // Priorizar eventos de inicio, luego nodos sin entradas y por último cualquier componente aislado cíclico
  const seeds = [
    ...processNodes.filter((n) => n.type === 'StartEvent'),
    ...processNodes.filter((n) => n.type !== 'StartEvent' && (inDegree.get(n.id) || 0) === 0),
    ...processNodes
  ];

  for (const node of seeds) {
    if (!state.has(node.id)) {
      dfs(node.id);
    }
  }

  return backEdgeIds;
}

/**
 * Computes a deterministic Top-to-Bottom Layered DAG Auto-Layout for Flowcharts
 */
export function computeFlowchartLayout(
  rawNodes: Node<BpmnNodeData>[],
  rawEdges: Edge<SequenceFlowData>[]
): FlowchartLayoutResult {
  // 1. Filter out swimlanes, focus on functional activities and events
  const processNodes = rawNodes.filter((n) => n.type !== 'PoolLane');
  const validNodeIds = new Set(processNodes.map((n) => n.id));
  const processEdges = rawEdges.filter(
    (e) => validNodeIds.has(e.source) && validNodeIds.has(e.target)
  );

  if (processNodes.length === 0) {
    return {
      nodes: [],
      edges: [],
      totalWidth: 0,
      totalHeight: 0,
      layerCount: 0,
      layers: [],
      backEdgeIds: new Set<string>(),
    };
  }

  // 2. Detect return edges from StartEvent and exclude ONLY them from level ranking
  const backEdgeIds = detectFlowchartBackEdges(processNodes, processEdges);
  const forwardEdges = processEdges.filter((e) => !backEdgeIds.has(e.id));

  // 3. Build Adjacency and In-Degree maps on the acyclic forward graph
  const adj = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  processNodes.forEach((n) => {
    adj.set(n.id, []);
    inDegree.set(n.id, 0);
  });

  forwardEdges.forEach((e) => {
    adj.get(e.source)?.push(e.target);
    inDegree.set(e.target, (inDegree.get(e.target) || 0) + 1);
  });

  // 4. Layer / Rank Assignment (Longest Path over forward DAG)
  const nodeRank = new Map<string, number>();
  const queue: { id: string; rank: number }[] = [];

  // Start with root nodes (inDegree === 0 in forward graph or StartEvent)
  processNodes.forEach((n) => {
    if ((inDegree.get(n.id) || 0) === 0 || n.type === 'StartEvent') {
      nodeRank.set(n.id, 0);
      queue.push({ id: n.id, rank: 0 });
    }
  });

  // Fallback if graph had no root
  if (queue.length === 0 && processNodes.length > 0) {
    const firstNode = processNodes[0];
    nodeRank.set(firstNode.id, 0);
    queue.push({ id: firstNode.id, rank: 0 });
  }

  const MAX_RANK = processNodes.length;

  while (queue.length > 0) {
    const { id, rank } = queue.shift()!;
    const currentRank = nodeRank.get(id) ?? rank;
    if (currentRank >= MAX_RANK) continue;
    const neighbors = adj.get(id) || [];

    for (const neighbor of neighbors) {
      const existingRank = nodeRank.get(neighbor) ?? -1;
      const newRank = currentRank + 1;
      if (newRank > existingRank) {
        nodeRank.set(neighbor, newRank);
        queue.push({ id: neighbor, rank: newRank });
      }
    }
  }

  // Ensure all nodes have a rank
  processNodes.forEach((n) => {
    if (!nodeRank.has(n.id)) {
      nodeRank.set(n.id, 0);
    }
  });

  // 5. Group nodes into horizontal layers
  const layersMap = new Map<number, string[]>();
  nodeRank.forEach((rank, id) => {
    if (!layersMap.has(rank)) {
      layersMap.set(rank, []);
    }
    layersMap.get(rank)!.push(id);
  });

  const sortedRanks = Array.from(layersMap.keys()).sort((a, b) => a - b);
  const layerCount = sortedRanks.length;
  const layers = sortedRanks.map((r) => layersMap.get(r)!);

  // Find max layer width to center entire diagram
  let maxNodesInLayer = 1;
  sortedRanks.forEach((r) => {
    const count = layersMap.get(r)!.length;
    if (count > maxNodesInLayer) maxNodesInLayer = count;
  });

  const totalWidth = Math.max(800, maxNodesInLayer * (NODE_WIDTH + HORIZONTAL_GAP) + 100);
  const totalHeight = layerCount * (NODE_HEIGHT + VERTICAL_GAP) + 150;
  const centerX = totalWidth / 2;

  // 6. Position nodes deterministically
  const joinGatewayIds = getJoinGatewayNodeIds(processNodes, processEdges);
  const positionedNodes: Node<BpmnNodeData>[] = [];

  sortedRanks.forEach((rank, layerIndex) => {
    const nodeIds = layersMap.get(rank)!;
    const count = nodeIds.length;
    const layerSpan = count * NODE_WIDTH + (count - 1) * HORIZONTAL_GAP;
    const startX = centerX - layerSpan / 2;
    const currentY = 60 + layerIndex * (NODE_HEIGHT + VERTICAL_GAP);

    nodeIds.forEach((id, idx) => {
      const origNode = processNodes.find((n) => n.id === id)!;
      const currentX = startX + idx * (NODE_WIDTH + HORIZONTAL_GAP);
      const isJoinGateway = joinGatewayIds.has(origNode.id);
      const displayTitle = resolveProcessNodeDisplayTitle(origNode, isJoinGateway);

      positionedNodes.push({
        ...origNode,
        type: 'flowchartNode',
        position: { x: currentX, y: currentY },
        style: {
          width: NODE_WIDTH,
          height: NODE_HEIGHT,
        },
        draggable: false,
        selectable: true,
        data: {
          ...origNode.data,
          originalType: origNode.type,
          isJoinGateway,
          displayTitle,
        }
      });
    });
  });

  // 7. Format smoothstep edges (forward: bottom->top; back-edges: lateral return corridor)
  const formattedEdges: Edge<SequenceFlowData>[] = processEdges.map((e) => {
    const srcNode = positionedNodes.find((n) => n.id === e.source);
    const tgtNode = positionedNodes.find((n) => n.id === e.target);
    const hasCondition = !!e.data?.conditionText;

    const isBackEdge =
      backEdgeIds.has(e.id) || (tgtNode?.position.y || 0) <= (srcNode?.position.y || 0);
    const useRightCorridor =
      isBackEdge && ((srcNode?.position.x ?? centerX) + NODE_WIDTH / 2) > centerX;

    return {
      ...e,
      id: `fc_edge_${e.id}`,
      type: 'smoothstep',
      sourceHandle: isBackEdge ? (useRightCorridor ? 'return-right-src' : 'return-left-src') : 'bottom',
      targetHandle: isBackEdge ? (useRightCorridor ? 'return-right-tgt' : 'return-left-tgt') : 'top',
      animated: hasCondition || isBackEdge,
      style: {
        stroke: isBackEdge ? '#F59E0B' : '#38BDF8',
        strokeWidth: 2,
        strokeDasharray: isBackEdge ? '5,5' : undefined,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: isBackEdge ? '#F59E0B' : '#38BDF8',
        width: 16,
        height: 16,
      },
      label: e.data?.conditionText || undefined,
      labelStyle: {
        fill: isBackEdge ? '#F59E0B' : '#38BDF8',
        fontWeight: 700,
        fontSize: 11,
      },
      labelBgStyle: {
        fill: '#0F172A',
        fillOpacity: 0.92,
        rx: 6,
        ry: 6,
      },
      labelBgPadding: [6, 4] as [number, number],
    };
  });

  return {
    nodes: positionedNodes,
    edges: formattedEdges,
    totalWidth,
    totalHeight,
    layerCount,
    layers,
    backEdgeIds,
  };
}
