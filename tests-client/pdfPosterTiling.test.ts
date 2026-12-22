import { describe, expect, it } from 'vitest';
import { computePosterTiles, snapCutOutsideIntervals } from '../src/utils/pdfPosterTiling';

describe('computePosterTiles (PST-145)', () => {
  it('divide un diagrama horizontal apaisado en hojas A4 continuas a escala idéntica sin estirar la última hoja', () => {
    const res = computePosterTiles({
      logicalWidth: 2400,
      logicalHeight: 600,
      pixelWidth: 4800,
      pixelHeight: 1200,
      format: 'A4',
      orientation: 'landscape',
      columns: 'auto',
      includeHeaderFooter: true
    });

    expect(res.rows).toBe(1);
    expect(res.cols).toBe(3);
    expect(res.tiles).toHaveLength(3);

    const [t1, t2, t3] = res.tiles;
    // Cortes contiguos exactos sin píxeles perdidos ni repetidos
    expect(t1.srcX).toBe(0);
    expect(t1.srcX + t1.srcWidth).toBe(t2.srcX);
    expect(t2.srcX + t2.srcWidth).toBe(t3.srcX);
    expect(t3.srcX + t3.srcWidth).toBe(4800);
    expect(t1.srcHeight).toBe(1200);
    expect(t2.srcHeight).toBe(1200);
    expect(t3.srcHeight).toBe(1200);

    // Misma escala física en todas las hojas (última hoja más angosta, nunca estirada)
    const ratio1 = t1.destWidthMm / t1.srcWidth;
    const ratio2 = t2.destWidthMm / t2.srcWidth;
    const ratio3 = t3.destWidthMm / t3.srcWidth;
    expect(ratio1).toBeCloseTo(ratio2, 5);
    expect(ratio2).toBeCloseTo(ratio3, 5);
    expect(t3.destWidthMm).toBeLessThan(t1.destWidthMm);
    expect(t1.destHeightMm).toBeCloseTo(t3.destHeightMm, 5);

    // Indicadores de unión entre hojas
    expect(t1.joinLeft).toBe(false);
    expect(t1.joinRight).toBe(true);
    expect(t2.joinLeft).toBe(true);
    expect(t2.joinRight).toBe(true);
    expect(t3.joinLeft).toBe(true);
    expect(t3.joinRight).toBe(false);
  });

  it('respeta columnas explícitas (2 y 4 hojas de ancho) manteniendo cada recorte dentro de la caja útil', () => {
    const twoCols = computePosterTiles({
      logicalWidth: 2400,
      logicalHeight: 600,
      pixelWidth: 4800,
      pixelHeight: 1200,
      format: 'A4',
      orientation: 'landscape',
      columns: 2
    });
    expect(twoCols.cols).toBe(2);
    expect(twoCols.rows).toBe(1);
    expect(twoCols.tiles.reduce((acc, t) => acc + t.srcWidth, 0)).toBe(4800);

    const fourCols = computePosterTiles({
      logicalWidth: 2400,
      logicalHeight: 600,
      pixelWidth: 4800,
      pixelHeight: 1200,
      format: 'A4',
      orientation: 'landscape',
      columns: 4
    });
    expect(fourCols.cols).toBe(4);
    expect(fourCols.rows).toBeGreaterThanOrEqual(2);
    for (const tile of fourCols.tiles) {
      expect(tile.destWidthMm).toBeLessThanOrEqual(tile.slotWidthMm + 0.001);
      expect(tile.destHeightMm).toBeLessThanOrEqual(tile.slotHeightMm + 0.001);
    }
  });

  it('divide diagramas altos y anchos en grilla 2D (filas x columnas) cubriendo el 100 % de los píxeles', () => {
    const res = computePosterTiles({
      logicalWidth: 1800,
      logicalHeight: 1500,
      pixelWidth: 3600,
      pixelHeight: 3000,
      format: 'A4',
      orientation: 'landscape',
      columns: 'auto'
    });

    expect(res.rows).toBeGreaterThanOrEqual(2);
    expect(res.cols).toBeGreaterThanOrEqual(2);
    expect(res.tiles).toHaveLength(res.rows * res.cols);

    const totalArea = res.tiles.reduce((sum, t) => sum + t.srcWidth * t.srcHeight, 0);
    expect(totalArea).toBe(3600 * 3000);

    const firstRow = res.tiles.filter((t) => t.row === 1);
    expect(firstRow.every((t) => t.joinTop === false && t.joinBottom === true)).toBe(true);
    const lastRow = res.tiles.filter((t) => t.row === res.rows);
    expect(lastRow.every((t) => t.joinTop === true && t.joinBottom === false)).toBe(true);
  });

  it('exporta diagramas chicos en 1 sola hoja centrada y sin marcas de unión', () => {
    const res = computePosterTiles({
      logicalWidth: 700,
      logicalHeight: 400,
      pixelWidth: 1400,
      pixelHeight: 800,
      format: 'A4',
      orientation: 'landscape',
      columns: 'auto'
    });

    expect(res.cols).toBe(1);
    expect(res.rows).toBe(1);
    expect(res.tiles).toHaveLength(1);
    const [only] = res.tiles;
    expect(only.pageNumber).toBe(1);
    expect(only.totalPages).toBe(1);
    expect(only.joinLeft).toBe(false);
    expect(only.joinRight).toBe(false);
    expect(only.joinTop).toBe(false);
    expect(only.joinBottom).toBe(false);
  });

  it('A9: ajusta los cortes para no partir figuras funcionales por la mitad', () => {
    const nodeBoxes = [
      { x: 100, y: 120, width: 320, height: 180 },
      { x: 1650, y: 120, width: 360, height: 180 }, // cae justo alrededor del corte matemático ~1973 si total=4800
      { x: 2200, y: 120, width: 340, height: 180 }
    ];

    const res = computePosterTiles({
      logicalWidth: 2400,
      logicalHeight: 600,
      pixelWidth: 4800,
      pixelHeight: 1200,
      format: 'A4',
      orientation: 'landscape',
      columns: 'auto',
      nodeBoxesPx: nodeBoxes,
      contentBoxesPx: nodeBoxes
    });

    // Ningún corte interior debe caer dentro de una tarjeta funcional
    const interiorXCuts = new Set<number>();
    res.tiles.forEach((t) => {
      if (t.srcX > 0) interiorXCuts.add(t.srcX);
    });
    expect(interiorXCuts.size).toBeGreaterThanOrEqual(1);
    for (const cutX of interiorXCuts) {
      for (const box of nodeBoxes) {
        expect(cutX > box.x && cutX < box.x + box.width).toBe(false);
      }
    }

    expect(snapCutOutsideIntervals(1800, 400, 1950, [{ start: 1650, end: 2010 }], 8)).toBe(1642);
  });

  it('A9: descarta franjas y hojas sin contenido real recalculando foliado y guías', () => {
    // Escenario tipo 2x2 donde el cuadrante inferior izquierdo y el margen derecho no tienen elementos
    const nodeBoxes = [
      { x: 120, y: 100, width: 300, height: 160 },
      { x: 2000, y: 100, width: 320, height: 160 },
      { x: 2000, y: 1900, width: 320, height: 160 }
    ];

    const res = computePosterTiles({
      logicalWidth: 1800,
      logicalHeight: 1500,
      pixelWidth: 3600,
      pixelHeight: 3000,
      format: 'A4',
      orientation: 'landscape',
      columns: 'auto',
      nodeBoxesPx: nodeBoxes,
      contentBoxesPx: nodeBoxes
    });

    // Cada hoja resultante intersecta al menos un elemento real
    for (const t of res.tiles) {
      const hasAny = nodeBoxes.some(
        (b) =>
          t.srcX < b.x + b.width &&
          b.x < t.srcX + t.srcWidth &&
          t.srcY < b.y + b.height &&
          b.y < t.srcY + t.srcHeight
      );
      expect(hasAny).toBe(true);
    }

    // Foliado correlativo sin huecos tras descartar celdas vacías
    res.tiles.forEach((t, idx) => {
      expect(t.pageNumber).toBe(idx + 1);
      expect(t.totalPages).toBe(res.tiles.length);
    });
  });
});
