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

export interface ExplicitSizeNodeLike {
  width?: number;
  height?: number;
  style?: { width?: number | string; height?: number | string };
  internals?: {
    userNode?: {
      width?: number;
      height?: number;
      style?: { width?: number | string; height?: number | string };
    };
  };
}

function hasExplicitDimension(
  node: ExplicitSizeNodeLike | null | undefined,
  dim: 'width' | 'height'
): boolean {
  if (!node) return false;
  const source = node.internals?.userNode ?? node;
  const numericVal = source[dim];
  if (typeof numericVal === 'number' && Number.isFinite(numericVal) && numericVal > 0) {
    return true;
  }
  const styleVal = source.style?.[dim];
  if (typeof styleVal === 'number' && Number.isFinite(styleVal) && styleVal > 0) {
    return true;
  }
  if (typeof styleVal === 'string') {
    const trimmed = styleVal.trim();
    if (trimmed.length > 0 && trimmed.toLowerCase() !== 'auto') {
      return true;
    }
  }
  return false;
}

export function hasExplicitNodeWidth(node: ExplicitSizeNodeLike | null | undefined): boolean {
  return hasExplicitDimension(node, 'width');
}

export function hasExplicitNodeHeight(node: ExplicitSizeNodeLike | null | undefined): boolean {
  return hasExplicitDimension(node, 'height');
}
