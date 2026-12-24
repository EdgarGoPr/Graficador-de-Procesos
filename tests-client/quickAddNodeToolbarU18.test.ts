import { describe, expect, it } from 'vitest';
import {
  beginRadialPointerDown,
  cancelRadialPointer,
  createInitialRadialPointerState,
  finishRadialPointerUp,
  resolveRadialButtonClick,
  updateRadialPointerMove
} from '../src/utils/quickAddRadialInteraction';

describe('Botón «+» radial de las figuras — U18 (PST-173)', () => {
  it('un clic normal (pointerdown -> pointerup -> click) abre el menú y lo deja abierto', () => {
    const state = createInitialRadialPointerState();
    let isOpen = false;

    beginRadialPointerDown(state, isOpen, 100, 100, 1000);
    isOpen = true;

    const up = finishRadialPointerUp(state, null, 1020);
    expect(up).toEqual({ action: 'keep-open' });

    const click = resolveRadialButtonClick(state, isOpen, 1025);
    expect(click).toEqual({ handled: false, nextOpen: true });
    expect(isOpen).toBe(true);
  });

  it('un segundo clic/toque sobre «+» cuando ya está abierto lo cierra sin reabrirlo', () => {
    const state = createInitialRadialPointerState();
    let isOpen = true;

    beginRadialPointerDown(state, isOpen, 100, 100, 2000);
    isOpen = true;

    const up = finishRadialPointerUp(state, null, 2030);
    expect(up).toEqual({ action: 'close' });
    isOpen = false;

    const click = resolveRadialButtonClick(state, isOpen, 2035);
    expect(click).toEqual({ handled: false, nextOpen: false });
    expect(isOpen).toBe(false);
  });

  it('un toque táctil con demora de hasta 300ms antes de click también deja el menú abierto', () => {
    const state = createInitialRadialPointerState();
    let isOpen = false;

    beginRadialPointerDown(state, isOpen, 50, 80, 3000);
    isOpen = true;
    // Pequeño temblor táctil de 3 px (<= 7 px) no cuenta como arrastre
    updateRadialPointerMove(state, 52, 82);
    expect(state.hasMoved).toBe(false);

    const up = finishRadialPointerUp(state, null, 3090);
    expect(up).toEqual({ action: 'keep-open' });

    const click = resolveRadialButtonClick(state, isOpen, 3390);
    expect(click).toEqual({ handled: false, nextOpen: true });
  });

  it('mantiene intacto el gesto de mantener y arrastrar hacia un sector sin reabrir en click', () => {
    const state = createInitialRadialPointerState();
    let isOpen = false;

    beginRadialPointerDown(state, isOpen, 100, 100, 4000);
    isOpen = true;

    const move = updateRadialPointerMove(state, 100, 30);
    expect(move.active).toBe(true);
    expect(state.hasMoved).toBe(true);

    const up = finishRadialPointerUp(state, 'UserTask', 4150);
    expect(up).toEqual({ action: 'select', option: 'UserTask' });
    isOpen = false;

    const click = resolveRadialButtonClick(state, isOpen, 4155);
    expect(click).toEqual({ handled: false, nextOpen: false });
  });

  it('arrastrar y soltar fuera de un sector cierra el menú', () => {
    const state = createInitialRadialPointerState();

    beginRadialPointerDown(state, false, 100, 100, 5000);
    updateRadialPointerMove(state, 120, 120);
    expect(state.hasMoved).toBe(true);

    const up = finishRadialPointerUp(state, null, 5120);
    expect(up).toEqual({ action: 'close' });
  });

  it('permite abrir y cerrar por teclado (click sin pointerdown previo) y limpia en pointercancel', () => {
    const state = createInitialRadialPointerState();

    expect(resolveRadialButtonClick(state, false, 6000)).toEqual({ handled: true, nextOpen: true });
    expect(resolveRadialButtonClick(state, true, 6100)).toEqual({ handled: true, nextOpen: false });

    beginRadialPointerDown(state, false, 10, 10, 6200);
    cancelRadialPointer(state);
    expect(resolveRadialButtonClick(state, false, 6250)).toEqual({ handled: true, nextOpen: true });
  });
});
