/**
 * Coordinación determinista de eventos de puntero y clic para el botón radial «+» (U18).
 * Evita que `pointerdown` + `click` abran y cierren la rueda en el mismo clic/toque,
 * conservando intacto el gesto de mantener apretado y arrastrar hacia un sector.
 */

export const RADIAL_DRAG_THRESHOLD_PX = 7;
export const RADIAL_CLICK_SUPPRESS_MS = 500;

export interface RadialPointerState {
  pointerStart: { x: number; y: number; time: number } | null;
  hasMoved: boolean;
  wasOpenAtPointerDown: boolean;
  skipNextClick: boolean;
  lastPointerUpTime: number | null;
}

export function createInitialRadialPointerState(): RadialPointerState {
  return {
    pointerStart: null,
    hasMoved: false,
    wasOpenAtPointerDown: false,
    skipNextClick: false,
    lastPointerUpTime: null
  };
}

export function beginRadialPointerDown(
  state: RadialPointerState,
  isCurrentlyOpen: boolean,
  x: number,
  y: number,
  now: number
): void {
  state.pointerStart = { x, y, time: now };
  state.hasMoved = false;
  state.wasOpenAtPointerDown = isCurrentlyOpen;
  state.skipNextClick = true;
  state.lastPointerUpTime = null;
}

export function updateRadialPointerMove(
  state: RadialPointerState,
  x: number,
  y: number
): { active: boolean; dx: number; dy: number; dist: number } {
  if (!state.pointerStart) {
    return { active: false, dx: 0, dy: 0, dist: 0 };
  }
  const dx = x - state.pointerStart.x;
  const dy = y - state.pointerStart.y;
  const dist = Math.hypot(dx, dy);
  if (dist > RADIAL_DRAG_THRESHOLD_PX) {
    state.hasMoved = true;
  }
  return { active: true, dx, dy, dist };
}

export type RadialPointerUpResult<T> =
  | { action: 'select'; option: T }
  | { action: 'close' }
  | { action: 'keep-open' };

export function finishRadialPointerUp<T>(
  state: RadialPointerState,
  chosenOption: T | null,
  now: number
): RadialPointerUpResult<T> {
  const wasDragging = state.hasMoved;
  const wasOpenBefore = state.wasOpenAtPointerDown;
  state.pointerStart = null;
  state.hasMoved = false;
  state.lastPointerUpTime = now;

  if (wasDragging) {
    if (chosenOption !== null) {
      return { action: 'select', option: chosenOption };
    }
    return { action: 'close' };
  }

  return wasOpenBefore ? { action: 'close' } : { action: 'keep-open' };
}

export function cancelRadialPointer(state: RadialPointerState): void {
  state.pointerStart = null;
  state.hasMoved = false;
  state.skipNextClick = false;
  state.lastPointerUpTime = null;
}

export function resolveRadialButtonClick(
  state: RadialPointerState,
  isCurrentlyOpen: boolean,
  now: number
): { handled: boolean; nextOpen: boolean } {
  if (state.skipNextClick) {
    const withinWindow =
      state.lastPointerUpTime === null || now - state.lastPointerUpTime <= RADIAL_CLICK_SUPPRESS_MS;
    state.skipNextClick = false;
    state.lastPointerUpTime = null;
    if (withinWindow) {
      return { handled: false, nextOpen: isCurrentlyOpen };
    }
  }
  return { handled: true, nextOpen: !isCurrentlyOpen };
}
