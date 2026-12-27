import { describe, expect, it } from 'vitest';
import {
  classifyPublicShareError,
  extractSharedTokenFromPath,
  getPublicShareThemeColors,
  PUBLIC_SHARE_SERVER_ERROR_MSG,
  PUBLIC_SHARE_THEME_STORAGE_KEY,
  PUBLIC_SHARE_UNAVAILABLE_MSG,
  readPublicShareTheme,
  writePublicShareTheme
} from '../src/services/shareLinkService';

describe('Ruta pública /compartido/<token>, tema aislado y clasificación de errores (PST-198 / PST-199 / PST-200)', () => {
  it('extrae el token válido con o sin barra final y rechaza otras rutas', () => {
    expect(extractSharedTokenFromPath('/compartido/AbC123_xyz-9876543210')).toBe('AbC123_xyz-9876543210');
    expect(extractSharedTokenFromPath('/compartido/AbC123_xyz-9876543210/')).toBe('AbC123_xyz-9876543210');
    expect(extractSharedTokenFromPath('/compartido/')).toBeNull();
    expect(extractSharedTokenFromPath('/compartido')).toBeNull();
    expect(extractSharedTokenFromPath('/compartido/a/b')).toBeNull();
    expect(extractSharedTokenFromPath('/')).toBeNull();
    expect(extractSharedTokenFromPath('/api/public/shared/abc')).toBeNull();
  });

  it('distingue 404 (no disponible) de 500 o error de red (reintentar) sin ocultar fallos del servidor', () => {
    expect(classifyPublicShareError(404)).toEqual({
      kind: 'unavailable',
      message: PUBLIC_SHARE_UNAVAILABLE_MSG,
      canRetry: false
    });
    expect(classifyPublicShareError(500)).toEqual({
      kind: 'server_error',
      message: PUBLIC_SHARE_SERVER_ERROR_MSG,
      canRetry: true
    });
    expect(classifyPublicShareError(0)).toEqual({
      kind: 'server_error',
      message: PUBLIC_SHARE_SERVER_ERROR_MSG,
      canRetry: true
    });
    const rl = classifyPublicShareError(429, 'Límite superado');
    expect(rl.kind).toBe('rate_limited');
    expect(rl.canRetry).toBe(true);
    expect(rl.message).toBe('Límite superado');
  });

  it('PST-200: persiste el tema de la vista pública en su propia clave sin alterar el tema de la app principal y aplica paleta completa', () => {
    const map = new Map<string, string>([['procesos_theme_id', 'antigravity-cosmic']]);
    const fakeStorage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      }
    };

    // Sin preferencia guardada en la vista pública -> oscuro por defecto
    expect(readPublicShareTheme(fakeStorage)).toBe('dark');

    // Al pasar a modo claro -> persiste en ps_public_share_theme y NO toca procesos_theme_id
    writePublicShareTheme('light', fakeStorage);
    expect(readPublicShareTheme(fakeStorage)).toBe('light');
    expect(map.get(PUBLIC_SHARE_THEME_STORAGE_KEY)).toBe('light');
    expect(map.get('procesos_theme_id')).toBe('antigravity-cosmic');

    // Paleta completa en claro y oscuro
    const light = getPublicShareThemeColors('light');
    const dark = getPublicShareThemeColors('dark');
    expect(light.isDark).toBe(false);
    expect(light.surface).toBe('#FFFFFF');
    expect(light.text).toBe('#0F2942');
    expect(dark.isDark).toBe(true);
    expect(dark.appBg).toBe('#101726');

    // Si localStorage falla -> fallback silencioso sin lanzar excepción
    const broken = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      }
    };
    expect(readPublicShareTheme(broken)).toBe('dark');
    expect(() => writePublicShareTheme('light', broken)).not.toThrow();
  });

  it('PST-201: todos los tonos en modo claro de las etiquetas de tipo de nodo cumplen WCAG AA (>= 4.5:1) sobre su fondo', () => {
    const parseHex = (hex: string): [number, number, number] => {
      const h = hex.replace('#', '');
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    };
    const blend = (fgHex: string, alpha: number, bgHex = '#FFFFFF'): [number, number, number] => {
      const fg = parseHex(fgHex);
      const bg = parseHex(bgHex);
      return [
        Math.round(fg[0] * alpha + bg[0] * (1 - alpha)),
        Math.round(fg[1] * alpha + bg[1] * (1 - alpha)),
        Math.round(fg[2] * alpha + bg[2] * (1 - alpha))
      ];
    };
    const relLum = ([r, g, b]: [number, number, number]) => {
      const lin = [r, g, b].map((c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
    };
    const contrast = (fgHex: string, bgRgb: [number, number, number]) => {
      const l1 = relLum(parseHex(fgHex));
      const l2 = relLum(bgRgb);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };

    // Paleta Tailwind v3 utilizada en los 7 componentes de nodos en modo claro (dark:* intacto)
    const lightNodeBadges: Array<{ name: string; textHex: string; tintHex: string; alpha: number }> = [
      { name: 'User Task (sky-800 / sky-500/10)', textHex: '#075985', tintHex: '#0EA5E9', alpha: 0.1 },
      { name: 'Service Task (teal-800 / teal-500/10)', textHex: '#115E59', tintHex: '#14B8A6', alpha: 0.1 },
      { name: 'Manual Task (orange-800 / orange-500/10)', textHex: '#9A3412', tintHex: '#F97316', alpha: 0.1 },
      { name: 'Subproceso (indigo-800 / indigo-500/10)', textHex: '#3730A3', tintHex: '#6366F1', alpha: 0.1 },
      { name: 'Control QC (fuchsia-800 / fuchsia-500/10)', textHex: '#86198F', tintHex: '#D946EF', alpha: 0.1 },
      { name: 'Timer / Gateway XOR (amber-800 / amber-500/15)', textHex: '#92400E', tintHex: '#F59E0B', alpha: 0.15 },
      { name: 'Gateway PAR (purple-800 / purple-500/10)', textHex: '#6B21A8', tintHex: '#A855F7', alpha: 0.1 },
      { name: 'Start Event INI (teal-800 / teal-500/15)', textHex: '#115E59', tintHex: '#14B8A6', alpha: 0.15 },
      { name: 'End Event FIN (rose-800 / rose-500/15)', textHex: '#9F1239', tintHex: '#F43F5E', alpha: 0.15 },
      { name: 'Task QC badge (emerald-800 / white)', textHex: '#065F46', tintHex: '#FFFFFF', alpha: 0 }
    ];

    for (const item of lightNodeBadges) {
      const bgRgb = blend(item.tintHex, item.alpha, '#FFFFFF');
      const ratio = contrast(item.textHex, bgRgb);
      expect(ratio, `${item.name} obtuvo contraste ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
