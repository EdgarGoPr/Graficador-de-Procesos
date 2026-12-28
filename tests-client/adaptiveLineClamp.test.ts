import { describe, expect, it } from 'vitest';
import { computeAdaptiveLineClamps, computeSingleBlockMaxLines } from '../src/utils/adaptiveLineClamp';

describe('Truncado adaptativo por líneas completas con puntos suspensivos (PST-205)', () => {
  it('no trunca título ni descripción cuando todo el texto entra en el espacio disponible', () => {
    const res = computeAdaptiveLineClamps({
      availableHeightPx: 96,
      titleNaturalHeightPx: 32,
      titleLineHeightPx: 16,
      descNaturalHeightPx: 36,
      descLineHeightPx: 18,
      hasDescription: true,
      titleBottomGapPx: 4
    });

    expect(res).toEqual({ titleMaxLines: null, descMaxLines: null });
  });

  it('calcula el número exacto de líneas completas de descripción según la altura real disponible', () => {
    // 2 líneas de título (33px) + 4px margen = 37px ocupados
    // Caso 1: quedan 22px -> entra exactamente 1 línea completa de 18px (con ...)
    const oneLine = computeAdaptiveLineClamps({
      availableHeightPx: 59,
      titleNaturalHeightPx: 33,
      titleLineHeightPx: 16.5,
      descNaturalHeightPx: 72,
      descLineHeightPx: 18,
      hasDescription: true,
      titleBottomGapPx: 4
    });
    expect(oneLine).toEqual({ titleMaxLines: null, descMaxLines: 1 });

    // Caso 2: tarjeta agrandada a mano -> ahora quedan 58px -> entran exactamente 3 líneas de 18px
    const threeLines = computeAdaptiveLineClamps({
      availableHeightPx: 95,
      titleNaturalHeightPx: 33,
      titleLineHeightPx: 16.5,
      descNaturalHeightPx: 90,
      descLineHeightPx: 18,
      hasDescription: true,
      titleBottomGapPx: 4
    });
    expect(threeLines).toEqual({ titleMaxLines: null, descMaxLines: 3 });
  });

  it('oculta la descripción (descMaxLines=0) si el espacio sobrante no alcanza para 1 línea completa evitando corte horizontal', () => {
    const res = computeAdaptiveLineClamps({
      availableHeightPx: 46, // 33 title + 4 gap = 37 -> quedan solo 9px (< 18px)
      titleNaturalHeightPx: 33,
      titleLineHeightPx: 16.5,
      descNaturalHeightPx: 54,
      descLineHeightPx: 18,
      hasDescription: true,
      titleBottomGapPx: 4
    });

    expect(res).toEqual({ titleMaxLines: null, descMaxLines: 0 });
  });

  it('trunca el título con líneas completas si ni siquiera el título entra entero', () => {
    const res = computeAdaptiveLineClamps({
      availableHeightPx: 34, // entran 2 líneas de 16.5px
      titleNaturalHeightPx: 66,
      titleLineHeightPx: 16.5,
      descNaturalHeightPx: 36,
      descLineHeightPx: 18,
      hasDescription: true,
      titleBottomGapPx: 4
    });

    expect(res).toEqual({ titleMaxLines: 2, descMaxLines: 0 });
  });

  it('calcula correctamente líneas completas para bloques individuales (criterio de control o nota adhesiva)', () => {
    expect(
      computeSingleBlockMaxLines({ availableHeightPx: 80, naturalHeightPx: 54, lineHeightPx: 18 })
    ).toBeNull();
    expect(
      computeSingleBlockMaxLines({ availableHeightPx: 40, naturalHeightPx: 90, lineHeightPx: 18 })
    ).toBe(2);
  });
});
