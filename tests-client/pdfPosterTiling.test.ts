import { describe, expect, it } from 'vitest';
import {
  computePosterTiles,
  computeTileLaneOverlays,
  DEFAULT_LANE_GUTTER_MM,
  resolvePoolLaneColorHex,
  snapCutOutsideIntervals,
  type PosterLaneBandPx
} from '../src/utils/pdfPosterTiling';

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

  it('A9 (Ajuste 8 · PST-183): poda hojas sin figuras en extremos/esquinas, conserva hojas puente con conectores reales y rotula carriles sin encabezado nativo', () => {
    // Grilla 2x3 (3600 x 2400 px):
    // - Fila 1 (y: 0..1000): figuras en col 1 y col 3; conector real atraviesa col 2 (puente necesario -> conservar)
    // - Fila 2 (y: 1000..2400): figuras en col 2 en los 3 carriles inferiores;
    //           un bucle lateral entra apenas a col 3 (extremo sin figuras -> podar)
    //           col 1 sin figuras ni conectores -> descartar
    const nodeBoxes = [
      { x: 300, y: 120, width: 320, height: 180 },   // Fila 1 Col 1 (Producción)
      { x: 2600, y: 520, width: 320, height: 180 },  // Fila 1 Col 3 (Compras)
      { x: 1450, y: 1220, width: 320, height: 160 }, // Fila 2 Col 2 (Gerencia General)
      { x: 1450, y: 1620, width: 320, height: 160 }, // Fila 2 Col 2 (Administración y Finanzas)
      { x: 1450, y: 2020, width: 320, height: 160 }  // Fila 2 Col 2 (Calidad)
    ];
    const edgeSegments = [
      // Conector real puenteando Fila 1 Col 1 -> Col 2 -> Col 3
      { x: 620, y: 200, width: 300, height: 10 },
      { x: 1200, y: 200, width: 600, height: 10 },
      { x: 2100, y: 200, width: 500, height: 10 },
      // Conector vertical Fila 1 Col 2 -> Fila 2 Col 2
      { x: 1600, y: 210, width: 10, height: 1020 },
      // Extremo muerto en Fila 2 Col 3 (sin figura y con solo 1 vecino -> debe podarse)
      { x: 2650, y: 1580, width: 120, height: 10 }
    ];

    const res = computePosterTiles({
      logicalWidth: 1800,
      logicalHeight: 1200,
      pixelWidth: 3600,
      pixelHeight: 2400,
      format: 'A4',
      orientation: 'landscape',
      columns: 3,
      nodeBoxesPx: nodeBoxes,
      edgeSegmentBoxesPx: edgeSegments
    });

    const cells = res.tiles.map((t) => `${t.row}:${t.col}`);
    expect(cells).toContain('1:1');
    expect(cells).toContain('1:2'); // puente con 3 vecinos (izq, der, abajo) -> conservada
    expect(cells).toContain('1:3');
    expect(cells).toContain('2:2');
    expect(cells).not.toContain('2:1'); // vacía -> descartada
    expect(cells).not.toContain('2:3'); // sin figuras en esquina muerta -> podada

    // Etiquetas de carril en hojas donde el encabezado original quedó descartado
    const tileR1C1 = res.tiles.find((t) => t.row === 1 && t.col === 1)!;
    const row2StartY = res.tiles.find((t) => t.row === 2 && t.col === 2)!.srcY;
    const lanes: PosterLaneBandPx[] = [
      { id: 'l1', title: 'Producción', colorHex: '#0284C7', y: 0, height: Math.floor(row2StartY / 2), headerRightPx: 512 },
      { id: 'l2', title: 'Compras y Abastecimiento', colorHex: '#10B981', y: Math.floor(row2StartY / 2), height: row2StartY - Math.floor(row2StartY / 2), headerRightPx: 512 },
      { id: 'l3', title: 'Gerencia General', colorHex: '#8B5CF6', y: row2StartY, height: 420, headerRightPx: 512 },
      { id: 'l4', title: 'Administración y Finanzas', colorHex: '#F59E0B', y: row2StartY + 420, height: 420, headerRightPx: 512 },
      { id: 'l5', title: 'Calidad', colorHex: '#EC4899', y: row2StartY + 840, height: 420, headerRightPx: 512 }
    ];

    // En Fila 1 Col 1 (srcX = 0 < headerRightPx), el encabezado nativo ya se ve -> 0 overlays duplicados
    expect(computeTileLaneOverlays(tileR1C1, lanes, res.mmPerPixel)).toHaveLength(0);

    // En todas las hojas de la fila 2 (srcX >= 512), los 3 carriles inferiores reciben su etiqueta
    const row2Overlays = res.tiles
      .filter((t) => t.row >= 2)
      .flatMap((t) => computeTileLaneOverlays(t, lanes, res.mmPerPixel).map((o) => o.title));
    expect(row2Overlays).toContain('Gerencia General');
    expect(row2Overlays).toContain('Administración y Finanzas');
    expect(row2Overlays).toContain('Calidad');
  });

  it('A9 (Cierre Ajuste 8 · PST-184): reserva margen propio de carril a la izquierda sin tapar el diagrama, mantiene escala uniforme y respeta A4 vertical, A3 y 2/3/4 columnas', () => {
    const configs: Array<{
      label: string;
      format: 'A4' | 'A3';
      orientation: 'landscape' | 'portrait';
      columns: 'auto' | number;
    }> = [
      { label: 'A4 horizontal auto', format: 'A4', orientation: 'landscape', columns: 'auto' },
      { label: 'A4 vertical auto', format: 'A4', orientation: 'portrait', columns: 'auto' },
      { label: 'A3 horizontal auto', format: 'A3', orientation: 'landscape', columns: 'auto' },
      { label: 'A3 vertical auto', format: 'A3', orientation: 'portrait', columns: 'auto' },
      { label: 'A4 horizontal 2 cols', format: 'A4', orientation: 'landscape', columns: 2 },
      { label: 'A4 horizontal 3 cols', format: 'A4', orientation: 'landscape', columns: 3 },
      { label: 'A4 horizontal 4 cols', format: 'A4', orientation: 'landscape', columns: 4 }
    ];

    for (const cfg of configs) {
      const res = computePosterTiles({
        logicalWidth: 3000,
        logicalHeight: 1400,
        pixelWidth: 6000,
        pixelHeight: 2800,
        format: cfg.format,
        orientation: cfg.orientation,
        columns: cfg.columns,
        includeHeaderFooter: true,
        laneGutterMm: DEFAULT_LANE_GUTTER_MM
      });

      expect(res.cols, cfg.label).toBeGreaterThanOrEqual(2);
      const firstRatio = res.tiles[0].destWidthMm / res.tiles[0].srcWidth;

      for (const tile of res.tiles) {
        // Misma escala física mm/px en todas las hojas (col 1 y continuaciones)
        expect(tile.destWidthMm / tile.srcWidth, cfg.label).toBeCloseTo(firstRatio, 5);
        expect(tile.destHeightMm / tile.srcHeight, cfg.label).toBeCloseTo(firstRatio, 5);

        // El diagrama nunca se pasa del margen derecho
        expect(tile.diagramXMm + tile.destWidthMm, cfg.label).toBeLessThanOrEqual(
          tile.pageWidthMm - tile.marginMm + 0.001
        );

        if (tile.col === 1) {
          // Columna 1 muestra encabezado nativo -> no reserva margen extra ni duplica etiqueta
          expect(tile.laneGutterMm, cfg.label).toBe(0);
          expect(tile.diagramXMm, cfg.label).toBe(tile.marginMm);
        } else {
          // Hojas de continuación reservan margen propio de 8 mm a la izquierda del diagrama
          expect(tile.laneGutterMm, cfg.label).toBe(DEFAULT_LANE_GUTTER_MM);
          expect(tile.diagramXMm, cfg.label).toBe(tile.marginMm + DEFAULT_LANE_GUTTER_MM);
        }
      }
    }

    // En diagramas de 1 sola hoja o 1 sola columna no se descuenta el margen de carril
    const singlePage = computePosterTiles({
      logicalWidth: 700,
      logicalHeight: 400,
      pixelWidth: 1400,
      pixelHeight: 800,
      format: 'A4',
      orientation: 'landscape',
      columns: 'auto',
      laneGutterMm: DEFAULT_LANE_GUTTER_MM
    });
    expect(singlePage.cols).toBe(1);
    expect(singlePage.tiles[0].laneGutterMm).toBe(0);
    expect(singlePage.tiles[0].slotWidthMm).toBe(297 - 16);

    const oneCol = computePosterTiles({
      logicalWidth: 1200,
      logicalHeight: 1600,
      pixelWidth: 2400,
      pixelHeight: 3200,
      format: 'A4',
      orientation: 'portrait',
      columns: 1,
      laneGutterMm: DEFAULT_LANE_GUTTER_MM
    });
    expect(oneCol.cols).toBe(1);
    expect(oneCol.tiles.every((t) => t.laneGutterMm === 0)).toBe(true);
  });

  it('A9 (Cierre Ajuste 8 · PST-184): resolvePoolLaneColorHex conserva el color real de cada carril (customBgColor)', () => {
    expect(resolvePoolLaneColorHex({ customBgColor: '#10B981' })).toBe('#10B981');
    expect(resolvePoolLaneColorHex({ customBgColor: '#8B5CF6', customBorderColor: '#38BDF8' })).toBe('#8B5CF6');
    expect(resolvePoolLaneColorHex({ customHeaderBgColor: '#F59E0B', customBgColor: '#10B981' })).toBe('#F59E0B');
    expect(resolvePoolLaneColorHex({ customBorderColor: '#EC4899' })).toBe('#EC4899');
    expect(resolvePoolLaneColorHex({})).toBe('#38BDF8');
  });
});
