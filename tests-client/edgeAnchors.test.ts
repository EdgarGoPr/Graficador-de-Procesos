import { describe, expect, it } from 'vitest';
import { snapToNodeBorder } from '../src/utils/edgeAnchors';

describe('snapToNodeBorder (PST-117)', () => {
  const task = { x: 100, y: 50, width: 200, height: 120, type: 'UserTask' };

  it('apoya el extremo sobre el borde del nodo según el lado del handle', () => {
    expect(snapToNodeBorder({ x: 323, y: 120 }, 'right', task)).toEqual({ x: 300, y: 120 });
    expect(snapToNodeBorder({ x: 87, y: 110 }, 'left', task)).toEqual({ x: 100, y: 110 });
    expect(snapToNodeBorder({ x: 200, y: 38 }, 'top', task)).toEqual({ x: 200, y: 50 });
    expect(snapToNodeBorder({ x: 200, y: 185 }, 'bottom', task)).toEqual({ x: 200, y: 170 });
  });

  it('apoya el extremo sobre las caras del rombo rotado en compuertas (PST-143)', () => {
    const gtw = { x: 790, y: 95, width: 108, height: 112, type: 'ExclusiveGateway' };
    const cx = 790 + 108 / 2;
    const cy = 95 + 32;
    const off = Math.round(16 * Math.SQRT2 * 100) / 100;

    const leftSnap = snapToNodeBorder({ x: 808, y: 98 }, 'left', gtw);
    const rightSnap = snapToNodeBorder({ x: 884, y: 150 }, 'right', gtw);

    expect(leftSnap.x).toBeCloseTo(cx - off, 1);
    expect(leftSnap.y).toBeCloseTo(cy - off, 1);
    expect(rightSnap.x).toBeCloseTo(cx + off, 1);
    expect(rightSnap.y).toBeCloseTo(cy + off, 1);

    const parSnap = snapToNodeBorder({ x: 884, y: 150 }, 'right', { ...gtw, type: 'ParallelGateway' });
    expect(parSnap).toEqual(rightSnap);
  });

  it('no modifica nodos sin medir ni lados desconocidos', () => {
    const p = { x: 10, y: 20 };
    expect(snapToNodeBorder(p, 'left', { ...task, width: 0 })).toBe(p);
    expect(snapToNodeBorder(p, 'left', null)).toBe(p);
    expect(snapToNodeBorder(p, undefined, task)).toBe(p);
  });
});
