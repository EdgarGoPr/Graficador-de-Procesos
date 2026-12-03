import { useSyncExternalStore } from 'react';

/**
 * Breakpoints de diseño (PST-118). Coinciden con los valores por defecto de Tailwind:
 * base = móvil (< 768), `md:` = tablet (768–1023), `lg:` = escritorio (≥ 1024).
 */
export const BREAKPOINTS = { md: 768, lg: 1024 } as const;

export type LayoutMode = 'mobile' | 'tablet' | 'desktop';

export const MEDIA_QUERIES = {
  mobile: `(max-width: ${BREAKPOINTS.md - 0.02}px)`,
  tablet: `(min-width: ${BREAKPOINTS.md}px) and (max-width: ${BREAKPOINTS.lg - 0.02}px)`,
  desktop: `(min-width: ${BREAKPOINTS.lg}px)`,
  coarsePointer: '(pointer: coarse)'
} as const;

/** Función pura: modo de diseño para un ancho de viewport dado. */
export function getLayoutModeForWidth(width: number): LayoutMode {
  if (width >= BREAKPOINTS.lg) return 'desktop';
  if (width >= BREAKPOINTS.md) return 'tablet';
  return 'mobile';
}

/** Lectura puntual fuera de React (por ejemplo, para inicializar stores). */
export function getLayoutMode(): LayoutMode {
  if (typeof window === 'undefined') return 'desktop';
  return getLayoutModeForWidth(window.innerWidth);
}

/** Suscripción reactiva a una media query, sin listeners de `resize` ni parpadeo inicial. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => undefined;
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false),
    () => false
  );
}

export const useIsMobile = (): boolean => useMediaQuery(MEDIA_QUERIES.mobile);
export const useIsTablet = (): boolean => useMediaQuery(MEDIA_QUERIES.tablet);
export const useIsDesktop = (): boolean => useMediaQuery(MEDIA_QUERIES.desktop);
export const useIsCoarsePointer = (): boolean => useMediaQuery(MEDIA_QUERIES.coarsePointer);

/** Modo de diseño actual. Usar solo donde cambia la estructura; lo visual va con clases `md:` / `lg:`. */
export function useLayoutMode(): LayoutMode {
  const isDesktop = useIsDesktop();
  const isTablet = useIsTablet();
  if (isDesktop) return 'desktop';
  if (isTablet) return 'tablet';
  return 'mobile';
}
