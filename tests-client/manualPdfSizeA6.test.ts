import zlib from 'zlib';
import { describe, expect, it } from 'vitest';
import {
  MANUAL_PDF_MAX_BYTES,
  createManualPdfDocument,
  embedDiagramImageInPdf,
  resolvePdfImageFormat
} from '../src/services/pdfFullManualExportService';
import {
  MANUAL_RASTER_MAX_HEIGHT,
  MANUAL_RASTER_MAX_WIDTH,
  computeSafeRasterScale
} from '../src/services/imageExportService';

function buildSyntheticRgbaPngDataUrl(width: number, height: number): string {
  const rowBytes = 1 + width * 4;
  const raw = Buffer.alloc(rowBytes * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * rowBytes;
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const p = rowStart + 1 + x * 4;
      const isEdge = x % 80 < 2 || y % 60 < 2;
      raw[p] = isEdge ? 56 : 15;
      raw[p + 1] = isEdge ? 189 : 23;
      raw[p + 2] = isEdge ? 248 : 42;
      raw[p + 3] = 255;
    }
  }
  const idat = zlib.deflateSync(raw);

  const crc32 = (buf: Buffer): number => {
    let c = 0xffffffff;
    for (const byte of buf) {
      c ^= byte;
      for (let i = 0; i < 8; i++) {
        c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
      }
    }
    return (c ^ 0xffffffff) >>> 0;
  };

  const chunk = (type: string, data: Buffer): Buffer => {
    const out = Buffer.alloc(8 + data.length + 4);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, 4, 'ascii');
    data.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
    return out;
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;

  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0))
  ]);
  return `data:image/png;base64,${png.toString('base64')}`;
}

describe('A6 — Peso del Manual PDF (< 5 MB)', () => {
  it('mantiene escala 1.8 en diagramas medianos y acota el raster sin perder nitidez al 400%', () => {
    expect(computeSafeRasterScale(2000, 900, 1.8)).toBe(1.8);

    const comprasScale = computeSafeRasterScale(5020, 1530, 1.8);
    const outW = Math.round(5020 * comprasScale);
    const outH = Math.round(1530 * comprasScale);
    expect(outW).toBeLessThanOrEqual(MANUAL_RASTER_MAX_WIDTH);
    expect(outH).toBeLessThanOrEqual(MANUAL_RASTER_MAX_HEIGHT);
    // >= 4000 px en 182 mm A4 equivale a > 550 DPI (nítido al 400% de zoom)
    expect(outW).toBeGreaterThanOrEqual(4500);
  });

  it('detecta el formato de imagen correcto según el data URL', () => {
    expect(resolvePdfImageFormat('data:image/png;base64,AAA')).toBe('PNG');
    expect(resolvePdfImageFormat('data:image/jpeg;base64,AAA')).toBe('JPEG');
    expect(resolvePdfImageFormat('data:image/jpg;base64,AAA')).toBe('JPEG');
  });

  it('comprime documento e imagen incrustada generando un PDF mucho menor a 5 MB', () => {
    const pdf = createManualPdfDocument();
    const pngDataUrl = buildSyntheticRgbaPngDataUrl(4800, 1463);

    embedDiagramImageInPdf(pdf, pngDataUrl, 14, 40, 182, 55);
    const bytes = pdf.output('arraybuffer').byteLength;

    expect(bytes).toBeLessThan(MANUAL_PDF_MAX_BYTES);
    expect(bytes).toBeLessThan(1024 * 1024);
  });
});
