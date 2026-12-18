import type { Edge, Node } from '@xyflow/react';
import { sortNodesByHierarchy } from './flowHierarchy';

/**
 * Prepara el grafo del nivel activo para exportar (PST-117): sin notas adhesivas
 * (material interno de desarrollo) ni los conectores que llegan o salen de ellas,
 * con nada seleccionado ni interactivo y en el mismo orden de apilado del lienzo.
 */
export function prepareGraphForExport(
  nodes: ReadonlyArray<Node>,
  edges: ReadonlyArray<Edge>
): { nodes: Node[]; edges: Edge[] } {
  const excluded = new Set(
    nodes.filter((n) => n.type === 'StickyNote' || n.hidden).map((n) => n.id)
  );
  // Los hijos de un nodo excluido u oculto también se excluyen (React Flow falla sin su padre).
  let changed = true;
  while (changed) {
    changed = false;
    for (const n of nodes) {
      if (!excluded.has(n.id) && n.parentId && excluded.has(n.parentId)) {
        excluded.add(n.id);
        changed = true;
      }
    }
  }

  const candidateIds = new Set(nodes.filter((n) => !excluded.has(n.id)).map((n) => n.id));
  const keptNodes = sortNodesByHierarchy(
    nodes
      .filter((n) => !excluded.has(n.id))
      .map((n) => ({
        ...n,
        // Forzar re-medición real en ExportStage para evitar desfases con medidas previas (PST-143)
        measured: undefined,
        // Limpiar parentId huérfano si refiere a un nodo inexistente
        ...(n.parentId && !candidateIds.has(n.parentId) ? { parentId: undefined } : {}),
        selected: false,
        dragging: false,
        draggable: false,
        selectable: false,
        connectable: false,
        focusable: false
      }))
  );
  const keptIds = new Set(keptNodes.map((n) => n.id));
  const keptEdges = edges
    .filter((e) => keptIds.has(e.source) && keptIds.has(e.target) && !e.hidden)
    .map((e) => ({
      ...e,
      selected: false,
      selectable: false,
      focusable: false,
      type: !e.type || e.type === 'smartStep' ? 'sequenceFlow' : e.type
    }));

  return { nodes: keptNodes, edges: keptEdges };
}
