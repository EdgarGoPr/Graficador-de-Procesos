import { Node, Edge } from '@xyflow/react';
import { BpmnNodeData, SequenceFlowData, PoolDefinition, EdgeRoutingMode } from '../types/process';
import type { ProjectEdgeStyle } from '../types/project';

export interface CanvasSnapshot {
  nodes: Node<BpmnNodeData>[];
  edges: Edge<SequenceFlowData>[];
  pools: PoolDefinition[];
  edgeStyle?: ProjectEdgeStyle;
  defaultRoutingMode?: EdgeRoutingMode;
  description?: string;
  timestamp: number;
}

const MAX_HISTORY_LENGTH = 50;

/**
 * Deep clones nodes, edges, pools, and project edge routing style to create an immutable snapshot
 */
export function createSnapshot(
  nodes: Node<BpmnNodeData>[],
  edges: Edge<SequenceFlowData>[],
  pools: PoolDefinition[],
  description?: string,
  styleMeta?: { edgeStyle?: ProjectEdgeStyle; defaultRoutingMode?: EdgeRoutingMode }
): CanvasSnapshot {
  return {
    nodes: JSON.parse(JSON.stringify(nodes)),
    edges: JSON.parse(JSON.stringify(edges)),
    pools: JSON.parse(JSON.stringify(pools)),
    edgeStyle: styleMeta?.edgeStyle,
    defaultRoutingMode: styleMeta?.defaultRoutingMode,
    description: description || 'Modificación del proceso',
    timestamp: Date.now()
  };
}

/**
 * Pushes a new snapshot onto the past history stack, enforcing max limit
 */
export function pushToHistory(
  history: CanvasSnapshot[],
  snapshot: CanvasSnapshot
): CanvasSnapshot[] {
  const next = [...history, snapshot];
  if (next.length > MAX_HISTORY_LENGTH) {
    return next.slice(next.length - MAX_HISTORY_LENGTH);
  }
  return next;
}
