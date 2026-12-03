import { describe, it, expect } from 'vitest';
import { getLayoutModeForWidth, BREAKPOINTS } from '../src/hooks/useBreakpoint';
import { resolveSheetSnap, SHEET_SNAP_FRACTIONS, FLING_VELOCITY } from '../src/utils/bottomSheetSnap';
import { computeVisibleCanvasRect, centerTargetForVisibleArea } from '../src/utils/canvasViewport';

describe('zona visible del lienzo con hoja inferior (PST-118)', () => {
  const canvas = { left: 0, top: 56, right: 390, bottom: 844 };

  it('recorta el lienzo con el borde superior de la hoja', () => {
    const sheetTop = 844 * 0.6;
    expect(computeVisibleCanvasRect(canvas, { bottomTops: [sheetTop] })).toEqual({ ...canvas, bottom: sheetTop });
  });

  it('recorta el lienzo con el panel derecho de tablet', () => {
    const tablet = { left: 0, top: 56, right: 768, bottom: 1024 };
    expect(computeVisibleCanvasRect(tablet, { rightLefts: [388] })).toEqual({ ...tablet, right: 388 });
  });

  it('sin paneles, la zona visible es el lienzo completo', () => {
    expect(computeVisibleCanvasRect(canvas)).toEqual(canvas);
  });

  it('deja al menos un 20 % del lienzo aunque la hoja esté casi arriba', () => {
    const r = computeVisibleCanvasRect(canvas, { bottomTops: [60] });
    expect(r.bottom).toBeCloseTo(56 + (844 - 56) * 0.2);
  });

  it('desplaza el centro para que el nodo quede en medio de la zona visible', () => {
    const visible = { ...canvas, bottom: 506 };
    // Centro del lienzo: y = 450; centro visible: y = 281 → hay que bajar el centro 169 px de pantalla.
    expect(centerTargetForVisibleArea({ x: 100, y: 200 }, canvas, visible, 1)).toEqual({ x: 100, y: 369 });
    expect(centerTargetForVisibleArea({ x: 100, y: 200 }, canvas, visible, 0.5)).toEqual({ x: 100, y: 538 });
  });
});

describe('getLayoutModeForWidth (PST-118)', () => {
  it('clasifica los anchos de prueba en el modo correcto', () => {
    expect(getLayoutModeForWidth(360)).toBe('mobile');
    expect(getLayoutModeForWidth(390)).toBe('mobile');
    expect(getLayoutModeForWidth(430)).toBe('mobile');
    expect(getLayoutModeForWidth(767)).toBe('mobile');
    expect(getLayoutModeForWidth(768)).toBe('tablet');
    expect(getLayoutModeForWidth(1023)).toBe('tablet');
    expect(getLayoutModeForWidth(1024)).toBe('desktop');
    expect(getLayoutModeForWidth(1440)).toBe('desktop');
  });

  it('usa los breakpoints por defecto de Tailwind', () => {
    expect(BREAKPOINTS).toEqual({ md: 768, lg: 1024 });
  });
});

describe('resolveSheetSnap (PST-118)', () => {
  const { peek, full } = SHEET_SNAP_FRACTIONS;

  it('sin velocidad, va al anclaje más cercano', () => {
    expect(resolveSheetSnap(0.45, 0)).toBe('peek');
    expect(resolveSheetSnap(0.7, 0)).toBe('full');
    expect(resolveSheetSnap(full, 0)).toBe('full');
  });

  it('se cierra si se suelta por debajo de la mitad del anclaje bajo', () => {
    expect(resolveSheetSnap(peek / 2 - 0.01, 0)).toBe('closed');
  });

  it('un gesto rápido hacia arriba abre al 90 %', () => {
    expect(resolveSheetSnap(0.42, FLING_VELOCITY)).toBe('full');
  });

  it('un gesto rápido hacia abajo baja de 90 % a 40 % y desde 40 % cierra', () => {
    expect(resolveSheetSnap(0.8, -FLING_VELOCITY)).toBe('peek');
    expect(resolveSheetSnap(peek, -FLING_VELOCITY)).toBe('closed');
    expect(resolveSheetSnap(0.3, -FLING_VELOCITY)).toBe('closed');
  });
});
