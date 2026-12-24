/**
 * Detección de ancho explícito fijado por el usuario (C3 / D4).
 *
 * En `@xyflow/react` v12, la prop `width` que llega al componente de nodo corresponde a
 * `node.measured?.width ?? node.width ?? node.initialWidth ?? 0`, por lo que siempre es > 0
 * aunque el usuario nunca haya redimensionado la tarjeta.
 *
 * Esta función distingue un tamaño fijado manualmente (`node.width` asignado por `NodeResizer`
 * o `node.style.width` en proyectos legados) de las dimensiones automáticas (`initialWidth` /
 * `measured.width`), permitiendo que las tarjetas automáticas respeten `max-w-[320px]`.
 */

export interface ExplicitWidthNodeLike {
  width?: number;
  style?: { width?: number | string };
  internals?: {
    userNode?: {
      width?: number;
      style?: { width?: number | string };
    };
  };
}

export function hasExplicitNodeWidth(node: ExplicitWidthNodeLike | null | undefined): boolean {
  if (!node) return false;
  const source = node.internals?.userNode ?? node;
  if (typeof source.width === 'number' && Number.isFinite(source.width) && source.width > 0) {
    return true;
  }
  const styleWidth = source.style?.width;
  if (typeof styleWidth === 'number' && Number.isFinite(styleWidth) && styleWidth > 0) {
    return true;
  }
  if (typeof styleWidth === 'string') {
    const trimmed = styleWidth.trim();
    if (trimmed.length > 0 && trimmed.toLowerCase() !== 'auto') {
      return true;
    }
  }
  return false;
}
