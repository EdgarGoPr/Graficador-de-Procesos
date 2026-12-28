import type { Edge, Node } from '@xyflow/react';
import type { BpmnNodeData, SequenceFlowData } from '../types/process';
import type { PublicSharedProject } from '../services/shareLinkService';

export interface SharedSubProcessPathItem {
  id: string;
  standardId: string;
  title: string;
}

export interface SharedResolvedGraph {
  nodes: Node<BpmnNodeData>[];
  edges: Edge<SequenceFlowData>[];
}

function resolveCompressedSnapshot(node: Node<BpmnNodeData>): SharedResolvedGraph {
  const snap = node.data?.compressedSnapshot;
  if (!snap || !Array.isArray(snap.nodes) || snap.nodes.length === 0) {
    return { nodes: [], edges: [] };
  }

  const nodes: Node<BpmnNodeData>[] = snap.nodes.map((sn) => ({
    id: sn.id,
    type: (sn.type || sn.data?.nodeType || 'UserTask') as Node<BpmnNodeData>['type'],
    position: { x: sn.relativeX ?? 0, y: sn.relativeY ?? 0 },
    ...(sn.width && sn.height ? { style: { width: sn.width, height: sn.height } } : {}),
    data: sn.data
  }));

  const edges: Edge<SequenceFlowData>[] = (snap.internalEdges || []).map((ie) => ({
    id: ie.id,
    source: ie.source,
    target: ie.target,
    type: 'sequenceFlow',
    data: ie.data
  }));

  return { nodes, edges };
}

function getDirectSubProcessGraph(node?: Node<BpmnNodeData> | null): SharedResolvedGraph | null {
  if (!node?.data) return null;
  if (node.data.subProcessCanvas && Array.isArray(node.data.subProcessCanvas.nodes)) {
    const childNodes = node.data.subProcessCanvas.nodes;
    const childEdges = Array.isArray(node.data.subProcessCanvas.edges) ? node.data.subProcessCanvas.edges : [];
    if (childNodes.length > 0 || childEdges.length > 0) {
      return { nodes: childNodes, edges: childEdges };
    }
  }
  if (node.data.compressedSnapshot && Array.isArray(node.data.compressedSnapshot.nodes) && node.data.compressedSnapshot.nodes.length > 0) {
    return resolveCompressedSnapshot(node);
  }
  return null;
}

/**
 * Indica si un nodo SubProceso compartido posee un diagrama interno navegable en solo lectura (PST-202).
 */
export function canOpenSharedSubProcess(node?: Pick<Node<BpmnNodeData>, 'type' | 'data'> | null): boolean {
  if (!node?.data) return false;
  const isSub = node.type === 'SubProcess' || node.data.nodeType === 'SubProcess';
  if (!isSub) return false;
  return Boolean(getDirectSubProcessGraph(node as Node<BpmnNodeData>));
}

/**
 * Cantidad de elementos dentro del diagrama interno del subproceso (para mostrar en botón/resumen).
 */
export function countSharedSubProcessNodes(node?: Pick<Node<BpmnNodeData>, 'type' | 'data'> | null): number {
  const graph = getDirectSubProcessGraph(node as Node<BpmnNodeData> | null);
  return graph ? graph.nodes.filter((n) => n.type !== 'PoolLane').length : 0;
}

/**
 * Resuelve de manera pura el grafo activo (nodos y conectores) para la raíz o cualquier subnivel
 * dentro de un proyecto público compartido (PST-202). Si algún tramo del path ya no existe,
 * detiene el descenso en el último nivel válido.
 */
export function resolveSharedGraphForPath(
  project: Pick<PublicSharedProject, 'nodes' | 'edges'> | null | undefined,
  path: ReadonlyArray<SharedSubProcessPathItem>
): SharedResolvedGraph {
  if (!project) return { nodes: [], edges: [] };
  let currentNodes: Node<BpmnNodeData>[] = Array.isArray(project.nodes) ? project.nodes : [];
  let currentEdges: Edge<SequenceFlowData>[] = Array.isArray(project.edges) ? project.edges : [];

  for (const step of path) {
    const subNode = currentNodes.find((n) => n.id === step.id);
    const childGraph = getDirectSubProcessGraph(subNode);
    if (!childGraph) break;
    currentNodes = childGraph.nodes;
    currentEdges = childGraph.edges;
  }

  return { nodes: currentNodes, edges: currentEdges };
}
