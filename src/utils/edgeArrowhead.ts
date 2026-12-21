import { Position } from '@xyflow/react';

export interface ArrowheadVector {
  tip: { x: number; y: number };
  dx: number;
  dy: number;
}

export interface ArrowheadOptions {
  targetPosition?: Position | string;
  strokeWidth?: number;
  /** Retroceso hacia atrás desde el extremo final del trazo (ej. 2 px para despejar del Handle en lienzo). */
  tipBackoffPx?: number;
}

function fallbackVectorForPosition(targetPosition?: Position | string): { dx: number; dy: number } {
  switch (targetPosition) {
    case Position.Left:
    case 'left':
      return { dx: 1, dy: 0 };
    case Position.Right:
    case 'right':
      return { dx: -1, dy: 0 };
    case Position.Top:
    case 'top':
      return { dx: 0, dy: 1 };
    case Position.Bottom:
    case 'bottom':
      return { dx: 0, dy: -1 };
    default:
      return { dx: 1, dy: 0 };
  }
}

/**
 * Extrae el punto final y el vector tangente unitario de llegada de cualquier path SVG
 * (`M`, `L`, `H`, `V`, `Q`, `T`, `C`, `S`, `A`), funcionando sin DOM en pruebas unitarias
 * y con curvas Catmull-Rom, Bezier o trazados ortogonales (C2).
 */
export function extractPathArrivalVector(
  pathD: string,
  targetPosition?: Position | string
): ArrowheadVector | null {
  if (!pathD || typeof pathD !== 'string') return null;

  const tokens = pathD.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g);
  if (!tokens || tokens.length === 0) return null;

  let i = 0;
  let cmd = '';
  let curX = 0;
  let curY = 0;
  let startX = 0;
  let startY = 0;
  let lastC2X: number | null = null;
  let lastC2Y: number | null = null;
  let lastQCtrlX: number | null = null;
  let lastQCtrlY: number | null = null;

  let hasPoint = false;
  let endX = 0;
  let endY = 0;
  let tanX = 0;
  let tanY = 0;

  const readNum = (): number => {
    const val = Number(tokens[i++]);
    return Number.isFinite(val) ? val : 0;
  };
  const isNumNext = (): boolean => i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i]);

  const recordSegment = (nextX: number, nextY: number, dirX: number, dirY: number) => {
    hasPoint = true;
    endX = nextX;
    endY = nextY;
    const len = Math.hypot(dirX, dirY);
    if (len > 1e-3) {
      tanX = dirX / len;
      tanY = dirY / len;
    } else {
      const segLen = Math.hypot(nextX - curX, nextY - curY);
      if (segLen > 1e-3) {
        tanX = (nextX - curX) / segLen;
        tanY = (nextY - curY) / segLen;
      }
    }
    curX = nextX;
    curY = nextY;
  };

  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) {
      cmd = tokens[i++];
    } else if (!cmd) {
      break;
    }

    const isRel = cmd === cmd.toLowerCase();
    const upper = cmd.toUpperCase();

    if (upper === 'Z') {
      if (curX !== startX || curY !== startY) {
        recordSegment(startX, startY, startX - curX, startY - curY);
      }
      lastC2X = null;
      lastC2Y = null;
      lastQCtrlX = null;
      lastQCtrlY = null;
      continue;
    }

    if (!isNumNext()) continue;

    switch (upper) {
      case 'M': {
        const x = readNum() + (isRel ? curX : 0);
        const y = readNum() + (isRel ? curY : 0);
        curX = x;
        curY = y;
        startX = x;
        startY = y;
        endX = x;
        endY = y;
        hasPoint = true;
        lastC2X = null;
        lastC2Y = null;
        lastQCtrlX = null;
        lastQCtrlY = null;
        cmd = isRel ? 'l' : 'L';
        break;
      }
      case 'L': {
        const x = readNum() + (isRel ? curX : 0);
        const y = readNum() + (isRel ? curY : 0);
        recordSegment(x, y, x - curX, y - curY);
        lastC2X = null;
        lastC2Y = null;
        lastQCtrlX = null;
        lastQCtrlY = null;
        break;
      }
      case 'H': {
        const x = readNum() + (isRel ? curX : 0);
        recordSegment(x, curY, x - curX, 0);
        lastC2X = null;
        lastC2Y = null;
        lastQCtrlX = null;
        lastQCtrlY = null;
        break;
      }
      case 'V': {
        const y = readNum() + (isRel ? curY : 0);
        recordSegment(curX, y, 0, y - curY);
        lastC2X = null;
        lastC2Y = null;
        lastQCtrlX = null;
        lastQCtrlY = null;
        break;
      }
      case 'Q': {
        const cx = readNum() + (isRel ? curX : 0);
        const cy = readNum() + (isRel ? curY : 0);
        const x = readNum() + (isRel ? curX : 0);
        const y = readNum() + (isRel ? curY : 0);
        recordSegment(x, y, x - cx, y - cy);
        lastQCtrlX = cx;
        lastQCtrlY = cy;
        lastC2X = null;
        lastC2Y = null;
        break;
      }
      case 'T': {
        const cx: number = lastQCtrlX !== null ? 2 * curX - lastQCtrlX : curX;
        const cy: number = lastQCtrlY !== null ? 2 * curY - lastQCtrlY : curY;
        const x = readNum() + (isRel ? curX : 0);
        const y = readNum() + (isRel ? curY : 0);
        recordSegment(x, y, x - cx, y - cy);
        lastQCtrlX = cx;
        lastQCtrlY = cy;
        lastC2X = null;
        lastC2Y = null;
        break;
      }
      case 'C': {
        const c1x = readNum() + (isRel ? curX : 0);
        const c1y = readNum() + (isRel ? curY : 0);
        const c2x = readNum() + (isRel ? curX : 0);
        const c2y = readNum() + (isRel ? curY : 0);
        const x = readNum() + (isRel ? curX : 0);
        const y = readNum() + (isRel ? curY : 0);
        const dx = Math.hypot(x - c2x, y - c2y) > 1e-3 ? x - c2x : Math.hypot(x - c1x, y - c1y) > 1e-3 ? x - c1x : x - curX;
        const dy = Math.hypot(x - c2x, y - c2y) > 1e-3 ? y - c2y : Math.hypot(x - c1x, y - c1y) > 1e-3 ? y - c1y : y - curY;
        recordSegment(x, y, dx, dy);
        lastC2X = c2x;
        lastC2Y = c2y;
        lastQCtrlX = null;
        lastQCtrlY = null;
        break;
      }
      case 'S': {
        const c1x: number = lastC2X !== null ? 2 * curX - lastC2X : curX;
        const c1y: number = lastC2Y !== null ? 2 * curY - lastC2Y : curY;
        const c2x = readNum() + (isRel ? curX : 0);
        const c2y = readNum() + (isRel ? curY : 0);
        const x = readNum() + (isRel ? curX : 0);
        const y = readNum() + (isRel ? curY : 0);
        const dx = Math.hypot(x - c2x, y - c2y) > 1e-3 ? x - c2x : x - c1x;
        const dy = Math.hypot(x - c2x, y - c2y) > 1e-3 ? y - c2y : y - c1y;
        recordSegment(x, y, dx, dy);
        lastC2X = c2x;
        lastC2Y = c2y;
        lastQCtrlX = null;
        lastQCtrlY = null;
        break;
      }
      case 'A': {
        readNum(); // rx
        readNum(); // ry
        readNum(); // xAxisRotation
        readNum(); // largeArcFlag
        readNum(); // sweepFlag
        const x = readNum() + (isRel ? curX : 0);
        const y = readNum() + (isRel ? curY : 0);
        recordSegment(x, y, x - curX, y - curY);
        lastC2X = null;
        lastC2Y = null;
        lastQCtrlX = null;
        lastQCtrlY = null;
        break;
      }
      default:
        return null;
    }
  }

  if (!hasPoint) return null;

  if (Math.hypot(tanX, tanY) < 1e-3) {
    const fb = fallbackVectorForPosition(targetPosition);
    tanX = fb.dx;
    tanY = fb.dy;
  }

  return { tip: { x: endX, y: endY }, dx: tanX, dy: tanY };
}

/**
 * Construye el path SVG relleno de la punta de flecha orientada hacia el destino.
 */
export function computeArrowheadPath(
  edgePath: string,
  options?: ArrowheadOptions
): { d: string; tip: { x: number; y: number }; dx: number; dy: number } | null {
  const arrival = extractPathArrivalVector(edgePath, options?.targetPosition);
  if (!arrival) return null;

  const strokeWidth = Math.max(1, options?.strokeWidth ?? 1.5);
  const tipBackoff = options?.tipBackoffPx ?? 0;

  const length = Math.max(9.5, 8.2 + strokeWidth * 1.3);
  const halfWidth = Math.max(4.4, length * 0.42);

  const tipX = arrival.tip.x - arrival.dx * tipBackoff;
  const tipY = arrival.tip.y - arrival.dy * tipBackoff;

  const baseX = tipX - arrival.dx * length;
  const baseY = tipY - arrival.dy * length;

  const perpX = -arrival.dy;
  const perpY = arrival.dx;

  const p1x = baseX + perpX * halfWidth;
  const p1y = baseY + perpY * halfWidth;
  const p2x = baseX - perpX * halfWidth;
  const p2y = baseY - perpY * halfWidth;

  const round2 = (v: number) => Math.round(v * 100) / 100;
  const d = `M ${round2(tipX)} ${round2(tipY)} L ${round2(p1x)} ${round2(p1y)} L ${round2(p2x)} ${round2(p2y)} Z`;

  return {
    d,
    tip: { x: round2(tipX), y: round2(tipY) },
    dx: arrival.dx,
    dy: arrival.dy
  };
}
