/**
 * Anclaje de conectores al borde del nodo en la exportación (PST-117 / PST-143).
 *
 * En el lienzo, los handles (círculos de 14 px) quedan 12-23 px por fuera de la
 * tarjeta y React Flow termina el conector en el borde exterior del handle; el
 * círculo visible tapa ese tramo. Al ocultar los handles en la exportación, el
 * conector quedaría flotando: se apoya entonces sobre el borde real del nodo o
 * sobre las caras del rombo rotado 45° en el caso de las compuertas.
 */
export type AnchorSide = 'left' | 'right' | 'top' | 'bottom';

export interface NodeBox {
  x: number;
  y: number;
  width: number;
  height: number;
  type?: string;
}

const GATEWAY_SQUARE_HALF = 32; // w-16 h-16 en GatewayNode.tsx (64x64 px)
const GATEWAY_FACE_OFFSET = 16 * Math.SQRT2; // 32 * cos(45°) ≈ 22.63 px

const round2 = (n: number): number => Math.round(n * 100) / 100;

export function snapToNodeBorder(
  point: { x: number; y: number },
  side: AnchorSide | string | undefined,
  box: NodeBox | null | undefined
): { x: number; y: number } {
  if (!box || !(box.width > 0) || !(box.height > 0)) return point;
  if (box.type?.includes('Gateway')) {
    const cx = box.x + box.width / 2;
    const cy = box.y + GATEWAY_SQUARE_HALF;
    switch (side) {
      case 'left':
        return { x: round2(cx - GATEWAY_FACE_OFFSET), y: round2(cy - GATEWAY_FACE_OFFSET) };
      case 'right':
        return { x: round2(cx + GATEWAY_FACE_OFFSET), y: round2(cy + GATEWAY_FACE_OFFSET) };
      case 'top':
        return { x: round2(cx + GATEWAY_FACE_OFFSET), y: round2(cy - GATEWAY_FACE_OFFSET) };
      case 'bottom':
        return { x: round2(cx - GATEWAY_FACE_OFFSET), y: round2(cy + GATEWAY_FACE_OFFSET) };
      default:
        return point;
    }
  }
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
