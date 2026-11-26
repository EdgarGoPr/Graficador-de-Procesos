/**
 * Anclaje de conectores al borde del nodo en la exportación (PST-117).
 *
 * En el lienzo, los handles (círculos de 14 px) quedan 12-23 px por fuera de la
 * tarjeta y React Flow termina el conector en el borde exterior del handle; el
 * círculo visible tapa ese tramo. Al ocultar los handles en la exportación, el
 * conector quedaría flotando: se apoya entonces sobre el borde real del nodo.
 * Las compuertas no se tocan: sus handles están dentro de los vértices del rombo.
 */
export type AnchorSide = 'left' | 'right' | 'top' | 'bottom';

export interface NodeBox {
  x: number;
  y: number;
  width: number;
  height: number;
  type?: string;
}

export function snapToNodeBorder(
  point: { x: number; y: number },
  side: AnchorSide | string | undefined,
  box: NodeBox | null | undefined
): { x: number; y: number } {
  if (!box || !(box.width > 0) || !(box.height > 0)) return point;
  if (box.type?.includes('Gateway')) return point;
  switch (side) {
    case 'left':
      return { x: box.x, y: point.y };
    case 'right':
      return { x: box.x + box.width, y: point.y };
    case 'top':
      return { x: point.x, y: box.y };
    case 'bottom':
      return { x: point.x, y: box.y + box.height };
    default:
      return point;
  }
}
