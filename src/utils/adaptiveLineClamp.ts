export interface AdaptiveLineClampResult {
  /** null = el texto entra completo sin truncar; >= 1 = líneas completas máximas con ellipsis */
  titleMaxLines: number | null;
  /** null = entra completo sin truncar; 0 = sin espacio ni para 1 línea completa; >= 1 = líneas máximas con ellipsis */
  descMaxLines: number | null;
}

const EPSILON_PX = 0.5;

/**
 * Calcula cuántas líneas completas de título y descripción caben dentro de la altura útil
 * de una tarjeta en px CSS locales (independiente del zoom), aplicando truncado con `...`
 * únicamente cuando tiene alto fijo (`hasExplicitHeight !== false`) y el texto supera el espacio disponible (PST-205 / PST-206).
 */
export function computeAdaptiveLineClamps(params: {
  availableHeightPx: number;
  titleNaturalHeightPx: number;
  titleLineHeightPx: number;
  descNaturalHeightPx: number;
  descLineHeightPx: number;
  hasDescription: boolean;
  titleBottomGapPx?: number;
  hasExplicitHeight?: boolean;
}): AdaptiveLineClampResult {
  if (params.hasExplicitHeight === false) {
    return { titleMaxLines: null, descMaxLines: null };
  }

  const available = Math.max(0, params.availableHeightPx);
  const titleNatural = Math.max(0, params.titleNaturalHeightPx);
  const titleLine = Math.max(1, params.titleLineHeightPx);
  const descNatural = Math.max(0, params.descNaturalHeightPx);
  const descLine = Math.max(1, params.descLineHeightPx);
  const gap = Math.max(0, params.titleBottomGapPx ?? 0);

  if (available <= 0) {
    return {
      titleMaxLines: 1,
      descMaxLines: params.hasDescription ? 0 : null
    };
  }

  // Sin descripción (o sin texto de descripción): evaluamos solo título
  if (!params.hasDescription || descNatural <= 0) {
    if (titleNatural <= available + EPSILON_PX) {
      return { titleMaxLines: null, descMaxLines: null };
    }
    const maxTitle = Math.max(1, Math.floor((available + EPSILON_PX) / titleLine));
    return { titleMaxLines: maxTitle, descMaxLines: null };
  }

  // Con título y descripción: primero comprobamos si ambos entran completos
  if (titleNatural + gap + descNatural <= available + EPSILON_PX) {
    return { titleMaxLines: null, descMaxLines: null };
  }

  // Si ni siquiera el título entra completo, truncamos el título y ocultamos descripción
  if (titleNatural > available + EPSILON_PX) {
    const maxTitle = Math.max(1, Math.floor((available + EPSILON_PX) / titleLine));
    return { titleMaxLines: maxTitle, descMaxLines: 0 };
  }

  // El título entra completo; la descripción usa todas las líneas enteras que quepan debajo
  const remainingForDesc = Math.max(0, available - titleNatural - gap);
  const maxDesc = Math.max(0, Math.floor((remainingForDesc + EPSILON_PX) / descLine));
  return {
    titleMaxLines: null,
    descMaxLines: maxDesc
  };
}

/**
 * Helper para bloque único de texto (nota adhesiva en solo lectura, etc.).
 */
export function computeSingleBlockMaxLines(params: {
  availableHeightPx: number;
  naturalHeightPx: number;
  lineHeightPx: number;
  hasExplicitHeight?: boolean;
}): number | null {
  if (params.hasExplicitHeight === false) return null;
  const available = Math.max(0, params.availableHeightPx);
  const natural = Math.max(0, params.naturalHeightPx);
  const line = Math.max(1, params.lineHeightPx);
  if (available <= 0) return 1;
  if (natural <= available + EPSILON_PX) return null;
  return Math.max(1, Math.floor((available + EPSILON_PX) / line));
}
