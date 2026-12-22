import type { Edge, Node } from '@xyflow/react';
import type { BpmnNodeData, SequenceFlowData } from '../types/process';

export interface BridgeCandidate {
  sourceId: string;
  targetId: string;
  sourceLabel: string;
  targetLabel: string;
}

/**
 * Detecta si al eliminar un único nodo secuencial (1 entrada, 1 salida)
 * conviene ofrecer unir su nodo anterior con el siguiente (U4).
 */
export function findSingleBridgeCandidate(
  remainingNodes: ReadonlyArray<Node<BpmnNodeData>>,
  allEdges: ReadonlyArray<Edge<SequenceFlowData>>,
  deletedNode: Node<BpmnNodeData>
): BridgeCandidate | null {
  const type = deletedNode.type || deletedNode.data?.nodeType || '';
  if (type === 'PoolLane' || type === 'StickyNote' || type.includes('Gateway')) {
    return null;
  }

  const remainingMap = new Map(remainingNodes.map((n) => [n.id, n]));
  const incoming = allEdges.filter((e) => e.target === deletedNode.id && remainingMap.has(e.source));
  const outgoing = allEdges.filter((e) => e.source === deletedNode.id && remainingMap.has(e.target));

  if (incoming.length !== 1 || outgoing.length !== 1) return null;

  const sourceId = incoming[0].source;
  const targetId = outgoing[0].target;
  if (sourceId === targetId) return null;

  const alreadyConnected = allEdges.some((e) => e.source === sourceId && e.target === targetId);
  if (alreadyConnected) return null;

  const src = remainingMap.get(sourceId)!;
  const tgt = remainingMap.get(targetId)!;
  return {
    sourceId,
    targetId,
    sourceLabel: src.data?.standardId || src.data?.title || 'Anterior',
    targetLabel: tgt.data?.standardId || tgt.data?.title || 'Siguiente'
  };
}

export function createBridgedSequenceEdge(sourceId: string, targetId: string): Edge<SequenceFlowData> {
  const id = `e_bridge_${sourceId}_${targetId}_${Date.now()}`;
  return {
    id,
    source: sourceId,
    target: targetId,
    type: 'sequenceFlow',
    data: {
      id,
      source: sourceId,
      target: targetId,
      conditionText: '',
      isAssociation: false
    }
  };
}
