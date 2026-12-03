/**
 * Lógica pura de anclaje de la hoja inferior (PST-118).
 * Las alturas se expresan como fracción de la altura visible (0–1).
 */
export type SheetSnap = 'peek' | 'full';

export const SHEET_SNAP_FRACTIONS: Record<SheetSnap, number> = {
  peek: 0.4,
  full: 0.9
};

/** Velocidad (fracción de pantalla por segundo) a partir de la cual el gesto se considera "lanzado". */
export const FLING_VELOCITY = 1.2;

/**
 * Decide dónde termina la hoja al soltar el asa.
 * @param fraction  altura actual de la hoja (fracción de la pantalla) al soltar.
 * @param velocity  velocidad vertical en fracción/segundo; positiva = hacia arriba (crece la hoja).
 * @returns el anclaje final, o `'closed'` si el gesto fue hacia abajo desde el anclaje bajo.
 */
export function resolveSheetSnap(fraction: number, velocity: number): SheetSnap | 'closed' {
  const { peek, full } = SHEET_SNAP_FRACTIONS;

  if (velocity >= FLING_VELOCITY) return 'full';
  if (velocity <= -FLING_VELOCITY) {
    return fraction > peek ? 'peek' : 'closed';
  }

  // Por debajo de la mitad del anclaje bajo, se cierra.
  if (fraction < peek / 2) return 'closed';

  return Math.abs(fraction - peek) <= Math.abs(fraction - full) ? 'peek' : 'full';
}
