import { describe, expect, it } from 'vitest';
import { extractSharedTokenFromPath } from '../src/services/shareLinkService';

describe('Ruta pública /compartido/<token> (PST-198)', () => {
  it('extrae el token válido con o sin barra final y rechaza otras rutas', () => {
    expect(extractSharedTokenFromPath('/compartido/AbC123_xyz-9876543210')).toBe('AbC123_xyz-9876543210');
    expect(extractSharedTokenFromPath('/compartido/AbC123_xyz-9876543210/')).toBe('AbC123_xyz-9876543210');
    expect(extractSharedTokenFromPath('/compartido/')).toBeNull();
    expect(extractSharedTokenFromPath('/compartido')).toBeNull();
    expect(extractSharedTokenFromPath('/compartido/a/b')).toBeNull();
    expect(extractSharedTokenFromPath('/')).toBeNull();
    expect(extractSharedTokenFromPath('/api/public/shared/abc')).toBeNull();
  });
});
