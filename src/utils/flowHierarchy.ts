/**
 * Orden de apilado de los nodos en React Flow: los primeros del arreglo quedan al
 * fondo. Carriles y subprocesos atrás; tareas, compuertas y eventos adelante.
 * Compartido por el lienzo, el visor de impresión y la exportación (PST-117).
 */
export function getHierarchyLevel(type?: string): number {
  if (type === 'PoolLane') return 0;
  if (type === 'SubProcess') return 1;
  if (type?.includes('Task')) return 2;
  if (type?.includes('Gateway')) return 3;
  if (type?.includes('Event')) return 4;
  return 2;
}

/** Devuelve una copia ordenada (orden estable) sin modificar el arreglo original. */
export function sortNodesByHierarchy<T extends { type?: string }>(nodes: readonly T[]): T[] {
  return [...nodes].sort((a, b) => getHierarchyLevel(a.type) - getHierarchyLevel(b.type));
}
