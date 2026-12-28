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
  /** Clave opcional para fusionar ráfagas continuas de escritura en un solo paso de Undo (PST-207). */
  mergeKey?: string;
  timestamp: number;
}

const MAX_HISTORY_LENGTH = 50;
const MERGE_WINDOW_MS = 1500;

/**
 * Deep clones nodes, edges, pools, and project edge routing style to create an immutable snapshot
 */
export function createSnapshot(
  nodes: Node<BpmnNodeData>[],
  edges: Edge<SequenceFlowData>[],
  pools: PoolDefinition[],
  description?: string,
  styleMeta?: { edgeStyle?: ProjectEdgeStyle; defaultRoutingMode?: EdgeRoutingMode; mergeKey?: string }
): CanvasSnapshot {
  return {
    nodes: JSON.parse(JSON.stringify(nodes)),
    edges: JSON.parse(JSON.stringify(edges)),
    pools: JSON.parse(JSON.stringify(pools)),
    edgeStyle: styleMeta?.edgeStyle,
    defaultRoutingMode: styleMeta?.defaultRoutingMode,
    description: description || 'Modificación del proceso',
    ...(styleMeta?.mergeKey ? { mergeKey: styleMeta.mergeKey } : {}),
    timestamp: Date.now()
  };
}

/**
 * Pushes a new snapshot onto the past history stack, merging continuous text bursts with the same mergeKey.
 */
export function pushToHistory(
  history: CanvasSnapshot[],
  snapshot: CanvasSnapshot
): CanvasSnapshot[] {
  if (snapshot.mergeKey && history.length > 0) {
    const last = history[history.length - 1];
    if (last.mergeKey === snapshot.mergeKey && snapshot.timestamp - last.timestamp < MERGE_WINDOW_MS) {
      return [...history.slice(0, -1), { ...last, timestamp: snapshot.timestamp }];
    }
  }
  const next = [...history, snapshot];
  if (next.length > MAX_HISTORY_LENGTH) {
    return next.slice(next.length - MAX_HISTORY_LENGTH);
  }
  return next;
}
