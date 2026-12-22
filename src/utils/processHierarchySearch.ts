import type { Node } from '@xyflow/react';
import type { BpmnNodeData } from '../types/process';
import { foldText } from './orgChartProjectSuggestions';

/**
 * Evalúa si un nodo del proceso coincide con el término de búsqueda del Navegador
 * sin distinguir tildes, diéresis ni mayúsculas (U15).
 */
export function matchesProcessHierarchyQuery(
  node: Pick<Node<BpmnNodeData>, 'data'>,
  rawSearch: string
): boolean {
  const term = foldText(rawSearch);
  if (!term) return true;

  const candidates = [
    node.data?.title,
    node.data?.standardId,
    node.data?.roleName,
    node.data?.laneName
  ];
  return candidates.some((val) => typeof val === 'string' && foldText(val).includes(term));
}
