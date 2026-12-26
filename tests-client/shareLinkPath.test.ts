import { describe, expect, it } from 'vitest';
import {
  classifyPublicShareError,
  extractSharedTokenFromPath,
  PUBLIC_SHARE_SERVER_ERROR_MSG,
  PUBLIC_SHARE_UNAVAILABLE_MSG
} from '../src/services/shareLinkService';

describe('Ruta pública /compartido/<token> y clasificación de errores (PST-198 / PST-199)', () => {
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
});
