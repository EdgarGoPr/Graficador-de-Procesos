/**
 * Escritura de la densidad de píxeles (chunk pHYs) en un PNG (PST-117).
 * Sin este chunk, las aplicaciones asumen 72/96 ppp y el "300 DPI" no es verificable.
 */

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const METERS_PER_INCH = 0.0254;

let crcTable: Uint32Array | null = null;

function getCrcTable(): Uint32Array {
  if (crcTable) return crcTable;
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  crcTable = table;
  return table;
}

/** CRC-32 de PNG (ISO 3309) sobre los bytes dados. */
export function crc32(bytes: Uint8Array): number {
  const table = getCrcTable();
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Píxeles por metro equivalentes a una densidad en ppp (300 ppp = 11 811 px/m). */
export function dpiToPixelsPerMeter(dpi: number): number {
  return Math.round(dpi / METERS_PER_INCH);
}

function isPng(bytes: Uint8Array): boolean {
  if (bytes.length < 8) return false;
  return PNG_SIGNATURE.every((b, i) => bytes[i] === b);
}

function readUint32(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
}

function writeUint32(bytes: Uint8Array, offset: number, value: number): void {
  bytes[offset] = (value >>> 24) & 0xff;
  bytes[offset + 1] = (value >>> 16) & 0xff;
  bytes[offset + 2] = (value >>> 8) & 0xff;
  bytes[offset + 3] = value & 0xff;
}

function chunkType(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
}

/** Construye un chunk pHYs completo (longitud + tipo + datos + CRC), unidad = metro. */
export function buildPhysChunk(dpi: number): Uint8Array {
  const ppm = dpiToPixelsPerMeter(dpi);
  const chunk = new Uint8Array(4 + 4 + 9 + 4);
  writeUint32(chunk, 0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4); // "pHYs"
  writeUint32(chunk, 8, ppm);
  writeUint32(chunk, 12, ppm);
  chunk[16] = 1; // unidad: metro
  writeUint32(chunk, 17, crc32(chunk.subarray(4, 17)));
  return chunk;
}

/**
 * Devuelve una copia del PNG con un único chunk pHYs a la densidad indicada,
 * insertado justo después de IHDR (la especificación lo exige antes de IDAT).
 * Si ya existía un pHYs, se reemplaza.
 */
export function setPngDpi(png: Uint8Array, dpi: number): Uint8Array<ArrayBuffer> {
  if (!isPng(png)) throw new Error('El archivo no es un PNG válido.');
  if (chunkType(png, 8) !== 'IHDR') throw new Error('PNG sin cabecera IHDR.');

  const ihdrEnd = 8 + 12 + readUint32(png, 8);
  const parts: Uint8Array[] = [png.subarray(0, ihdrEnd), buildPhysChunk(dpi)];

  let offset = ihdrEnd;
  let restStart = ihdrEnd;
  while (offset + 12 <= png.length) {
    const length = readUint32(png, offset);
    const type = chunkType(png, offset);
    const next = offset + 12 + length;
    if (type === 'pHYs') {
      parts.push(png.subarray(restStart, offset));
      restStart = next;
    }
    if (type === 'IEND') break;
    offset = next;
  }
  parts.push(png.subarray(restStart));

  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

/** Lee la densidad declarada en un PNG (ppp en X e Y), o null si no tiene pHYs en metros. */
export function readPngDpi(png: Uint8Array): { x: number; y: number } | null {
  if (!isPng(png)) return null;
  let offset = 8;
  while (offset + 12 <= png.length) {
    const length = readUint32(png, offset);
    const type = chunkType(png, offset);
    if (type === 'pHYs' && length === 9 && png[offset + 16] === 1) {
      const toDpi = (ppm: number) => Math.round(ppm * METERS_PER_INCH);
      return { x: toDpi(readUint32(png, offset + 8)), y: toDpi(readUint32(png, offset + 12)) };
    }
    if (type === 'IEND' || type === 'IDAT') return null;
    offset += 12 + length;
  }
  return null;
}
