import { describe, expect, it } from 'vitest';
import { buildPhysChunk, crc32, dpiToPixelsPerMeter, readPngDpi, setPngDpi } from '../src/utils/pngMetadata';

// PNG mínimo válido de 1×1 px (rojo opaco), generado con zlib.
const PNG_1X1 = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=='),
  (c) => c.charCodeAt(0)
);

function chunkTypes(png: Uint8Array): string[] {
  const types: string[] = [];
  let offset = 8;
  while (offset + 12 <= png.length) {
    const len = ((png[offset] << 24) | (png[offset + 1] << 16) | (png[offset + 2] << 8) | png[offset + 3]) >>> 0;
    types.push(String.fromCharCode(...png.subarray(offset + 4, offset + 8)));
    offset += 12 + len;
  }
  return types;
}

describe('pngMetadata (PST-117)', () => {
  it('calcula el CRC-32 estándar', () => {
    expect(crc32(new TextEncoder().encode('IEND'))).toBe(0xae426082);
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('300 ppp equivalen a 11 811 píxeles por metro', () => {
    expect(dpiToPixelsPerMeter(300)).toBe(11811);
  });

  it('construye un chunk pHYs bien formado', () => {
    const chunk = buildPhysChunk(300);
    expect(chunk.length).toBe(21);
    expect(String.fromCharCode(...chunk.subarray(4, 8))).toBe('pHYs');
    const view = new DataView(chunk.buffer);
    expect(view.getUint32(0)).toBe(9);
    expect(view.getUint32(8)).toBe(11811);
    expect(view.getUint32(12)).toBe(11811);
    expect(chunk[16]).toBe(1);
    expect(view.getUint32(17)).toBe(crc32(chunk.subarray(4, 17)));
  });

  it('inserta pHYs justo después de IHDR y conserva el resto del archivo', () => {
    expect(readPngDpi(PNG_1X1)).toBeNull();
    const out = setPngDpi(PNG_1X1, 300);
    expect(chunkTypes(out)).toEqual(['IHDR', 'pHYs', 'IDAT', 'IEND']);
    expect(out.length).toBe(PNG_1X1.length + 21);
    expect(readPngDpi(out)).toEqual({ x: 300, y: 300 });
  });

  it('reemplaza un pHYs existente en lugar de duplicarlo', () => {
    const twice = setPngDpi(setPngDpi(PNG_1X1, 72), 300);
    expect(chunkTypes(twice).filter((t) => t === 'pHYs')).toHaveLength(1);
    expect(readPngDpi(twice)).toEqual({ x: 300, y: 300 });
  });

  it('rechaza datos que no son PNG', () => {
    expect(() => setPngDpi(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9]), 300)).toThrow();
  });
});
