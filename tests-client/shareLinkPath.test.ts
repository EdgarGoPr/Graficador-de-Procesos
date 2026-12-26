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
});
