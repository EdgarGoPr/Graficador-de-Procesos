import { describe, expect, it } from 'vitest';
import { computeSafeScale, expandToIntegerRect, unionRects } from '../src/utils/exportBounds';

describe('exportBounds (PST-117)', () => {
  it('une rectángulos e ignora los vacíos o inválidos', () => {
    expect(
      unionRects([
        { x: 10, y: 20, width: 100, height: 50 },
        { x: -30, y: 40, width: 20, height: 100 },
        { x: 0, y: 0, width: 0, height: 10 },
        { x: NaN, y: 0, width: 10, height: 10 },
        null
      ])
    ).toEqual({ x: -30, y: 20, width: 140, height: 120 });
    expect(unionRects([])).toBeNull();
  });

  it('agrega un margen uniforme y lleva el rectángulo a píxeles enteros', () => {
    expect(expandToIntegerRect({ x: 10.4, y: -5.6, width: 100.2, height: 50 }, 40)).toEqual({
      x: -30,
      y: -46,
      width: 181,
      height: 131
    });
  });

  it('mantiene la escala pedida cuando entra en el canvas: tamaño = lógico × escala', () => {
    expect(computeSafeScale(3280, 1404, 3)).toEqual({ scale: 3, reduced: false, pixelWidth: 9840, pixelHeight: 4212 });
  });

  it('baja la escala si un lado supera el máximo', () => {
    const r = computeSafeScale(6000, 1000, 4, { maxSide: 16384, maxArea: 1e12 });
    expect(r.reduced).toBe(true);
    expect(r.scale).toBe(2.73);
    expect(r.pixelWidth).toBeLessThanOrEqual(16384);
  });

  it('baja la escala si el área supera el máximo', () => {
    const r = computeSafeScale(4000, 4000, 4, { maxSide: 1e9, maxArea: 120_000_000 });
    expect(r.reduced).toBe(true);
    expect(r.pixelWidth * r.pixelHeight).toBeLessThanOrEqual(120_000_000);
  });

  it('falla con un diagrama sin tamaño', () => {
    expect(() => computeSafeScale(0, 100, 3)).toThrow();
  });
});
