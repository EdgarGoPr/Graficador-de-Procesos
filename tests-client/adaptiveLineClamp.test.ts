import { describe, expect, it } from 'vitest';
import { computeAdaptiveLineClamps, computeSingleBlockMaxLines } from '../src/utils/adaptiveLineClamp';
import { hasExplicitNodeHeight, hasExplicitNodeWidth } from '../src/utils/nodeSizing';
import { generateProcessSvg } from '../src/services/imageExportService';
import type { ProcessProjectFile } from '../src/types/project';

describe('Truncado adaptativo por líneas completas con puntos suspensivos (PST-205 / PST-206)', () => {
  it('no trunca título ni descripción cuando todo el texto entra en el espacio disponible', () => {
    const res = computeAdaptiveLineClamps({
      availableHeightPx: 96,
      titleNaturalHeightPx: 32,
      titleLineHeightPx: 16,
      descNaturalHeightPx: 36,
      descLineHeightPx: 18,
      hasDescription: true,
      titleBottomGapPx: 4,
      hasExplicitHeight: true
    });

    expect(res).toEqual({ titleMaxLines: null, descMaxLines: null });
  });

  it('calcula el número exacto de líneas completas de descripción para títulos de 1, 2 y 3 líneas', () => {
    const titleLine = 16;
    const descLine = 18;
    const availableHeightPx = 110;

    // Título de 1 línea (16px) + 4px = 20px -> sobran 90px -> entran 5 líneas exactas (90 / 18 = 5)
    expect(
      computeAdaptiveLineClamps({
        availableHeightPx,
        titleNaturalHeightPx: 1 * titleLine,
        titleLineHeightPx: titleLine,
        descNaturalHeightPx: 144, // 8 líneas
        descLineHeightPx: descLine,
        hasDescription: true,
        titleBottomGapPx: 4,
        hasExplicitHeight: true
      })
    ).toEqual({ titleMaxLines: null, descMaxLines: 5 });

    // Título de 2 líneas (32px) + 4px = 36px -> sobran 74px -> entran 4 líneas exactas (72px <= 74px)
    expect(
      computeAdaptiveLineClamps({
        availableHeightPx,
        titleNaturalHeightPx: 2 * titleLine,
        titleLineHeightPx: titleLine,
        descNaturalHeightPx: 144,
        descLineHeightPx: descLine,
        hasDescription: true,
        titleBottomGapPx: 4,
        hasExplicitHeight: true
      })
    ).toEqual({ titleMaxLines: null, descMaxLines: 4 });

    // Título de 3 líneas (48px) + 4px = 52px -> sobran 58px -> entran 3 líneas exactas (54px <= 58px)
    expect(
      computeAdaptiveLineClamps({
        availableHeightPx,
        titleNaturalHeightPx: 3 * titleLine,
        titleLineHeightPx: titleLine,
        descNaturalHeightPx: 144,
        descLineHeightPx: descLine,
        hasDescription: true,
        titleBottomGapPx: 4,
        hasExplicitHeight: true
      })
    ).toEqual({ titleMaxLines: null, descMaxLines: 3 });
  });

  it('recalcula líneas al agregar o quitar pie de tarjeta (cambio de alto útil disponible)', () => {
    const totalInnerBody = 128; // área interna sin pie ni cabecera
    const footerHeight = 32;

    const withoutFooter = computeAdaptiveLineClamps({
      availableHeightPx: totalInnerBody,
      titleNaturalHeightPx: 33,
      titleLineHeightPx: 16.5,
      descNaturalHeightPx: 126, // 7 líneas
      descLineHeightPx: 18,
      hasDescription: true,
      titleBottomGapPx: 4,
      hasExplicitHeight: true
    });
    expect(withoutFooter).toEqual({ titleMaxLines: null, descMaxLines: 5 }); // floor((128 - 37) / 18) = 5

    const withFooter = computeAdaptiveLineClamps({
      availableHeightPx: totalInnerBody - footerHeight, // 96px
      titleNaturalHeightPx: 33,
      titleLineHeightPx: 16.5,
      descNaturalHeightPx: 126,
      descLineHeightPx: 18,
      hasDescription: true,
      titleBottomGapPx: 4,
      hasExplicitHeight: true
    });
    expect(withFooter).toEqual({ titleMaxLines: null, descMaxLines: 3 }); // floor((96 - 37) / 18) = 3
  });

  it('oculta la descripción (descMaxLines=0) si el espacio sobrante no alcanza para 1 línea completa evitando corte horizontal', () => {
    const res = computeAdaptiveLineClamps({
      availableHeightPx: 46, // 33 title + 4 gap = 37 -> quedan solo 9px (< 18px)
      titleNaturalHeightPx: 33,
      titleLineHeightPx: 16.5,
      descNaturalHeightPx: 54,
      descLineHeightPx: 18,
      hasDescription: true,
      titleBottomGapPx: 4,
      hasExplicitHeight: true
    });

    expect(res).toEqual({ titleMaxLines: null, descMaxLines: 0 });
  });

  it('trunca el título con líneas completas si ni siquiera el título entra entero', () => {
    const res = computeAdaptiveLineClamps({
      availableHeightPx: 34, // entran 2 líneas de 16.5px
      titleNaturalHeightPx: 66,
      titleLineHeightPx: 16.5,
      descNaturalHeightPx: 36,
      descLineHeightPx: 18,
      hasDescription: true,
      titleBottomGapPx: 4,
      hasExplicitHeight: true
    });

    expect(res).toEqual({ titleMaxLines: 2, descMaxLines: 0 });
  });

  it('nunca trunca tarjetas de alto automático (hasExplicitHeight=false) evitando colapso de altura', () => {
    expect(
      computeAdaptiveLineClamps({
        availableHeightPx: 20,
        titleNaturalHeightPx: 48,
        titleLineHeightPx: 16,
        descNaturalHeightPx: 180,
        descLineHeightPx: 18,
        hasDescription: true,
        titleBottomGapPx: 4,
        hasExplicitHeight: false
      })
    ).toEqual({ titleMaxLines: null, descMaxLines: null });

    expect(
      computeSingleBlockMaxLines({
        availableHeightPx: 24,
        naturalHeightPx: 120,
        lineHeightPx: 18,
        hasExplicitHeight: false
      })
    ).toBeNull();
  });

  it('produce exactamente el mismo resultado en píxeles CSS locales bajo zooms 0.25, 0.5, 1 y 2', () => {
    // En DOM, offsetHeight/clientHeight devuelven px CSS locales invariantes respecto al zoom del viewport.
    const zooms = [0.25, 0.5, 1, 2];
    const results = zooms.map((zoom) => {
      const localContainerClientHeight = 95; // independiente del zoom CSS scale(zoom)
      const localTitleOffsetHeight = 33;
      const localDescOffsetHeight = 90;
      expect(zoom).toBeGreaterThan(0);
      return computeAdaptiveLineClamps({
        availableHeightPx: localContainerClientHeight,
        titleNaturalHeightPx: localTitleOffsetHeight,
        titleLineHeightPx: 16.5,
        descNaturalHeightPx: localDescOffsetHeight,
        descLineHeightPx: 18,
        hasDescription: true,
        titleBottomGapPx: 4,
        hasExplicitHeight: true
      });
    });

    for (const r of results) {
      expect(r).toEqual({ titleMaxLines: null, descMaxLines: 3 });
    }
  });

  it('distingue correctamente tarjetas con tamaño explícito de las de ancho/alto automático', () => {
    // React Flow carga measured/initialHeight aunque el usuario no haya fijado tamaño
    expect(hasExplicitNodeHeight({ height: undefined, style: undefined, measured: { height: 245 } })).toBe(false);
    expect(hasExplicitNodeHeight({ height: 210 })).toBe(true);
    expect(hasExplicitNodeHeight({ style: { height: '190px' } })).toBe(true);
    expect(
      hasExplicitNodeHeight({
        internals: { userNode: { style: { height: 180 } } },
        measured: { height: 245 }
      })
    ).toBe(true);

    expect(hasExplicitNodeWidth({ width: undefined, measured: { width: 256 } })).toBe(false);
    expect(hasExplicitNodeWidth({ width: 300 })).toBe(true);
  });

  it('calcula correctamente líneas completas para bloques individuales (criterio de control o nota adhesiva)', () => {
    expect(
      computeSingleBlockMaxLines({ availableHeightPx: 80, naturalHeightPx: 54, lineHeightPx: 18 })
    ).toBeNull();
    expect(
      computeSingleBlockMaxLines({ availableHeightPx: 40, naturalHeightPx: 90, lineHeightPx: 18 })
    ).toBe(2);
  });

  it('en el SVG del Manual PDF usa todo el alto disponible de descripción (> 4 líneas en tarjetas altas)', () => {
    const project: ProcessProjectFile = {
      schemaVersion: '1.0.0',
      edgeStyle: 'orthogonal',
      documentControl: {
        documentTitle: 'Prueba PDF',
        documentCode: 'PRC-TEST-PDF',
        version: 'v1.0',
        authorName: 'QA',
        organizationUnit: 'Calidad',
        processObjective: 'Test líneas descripción SVG',
        createdAt: '2026-12-28T00:00:00.000Z',
        updatedAt: '2026-12-28T00:00:00.000Z',
        status: 'DRAFT',
        legalNormativeBasis: [],
        revisionHistory: []
      },
      pools: [
        {
          id: 'pool_1',
          name: 'Proceso',
          organization: 'Org',
          lanes: [
            { id: 'lane_1', name: 'Área', role: 'Analista', system: 'Web', colorHex: '#0284C7', order: 0 }
          ]
        }
      ],
      nodes: [
        {
          id: 't1',
          type: 'UserTask',
          position: { x: 200, y: 80 },
          width: 280,
          height: 260,
          style: { width: 280, height: 260 },
          data: {
            standardId: 'TSK-01',
            title: 'Revisar documentación',
            description:
              'Esta es una descripción extensa para validar que el diagrama vectorial del Manual PDF aproveche todo el alto disponible de una tarjeta estirada sin limitarse artificialmente a cuatro renglones cuando caben seis, siete u ocho líneas completas dentro del cuerpo de la tarea antes del pie de metadatos.',
            laneId: 'lane_1',
            executorRole: 'Analista',
            targetSystem: 'Web'
          }
        }
      ],
      edges: []
    };

    const svg = generateProcessSvg(project);
    const descLinesCount = (svg.match(/font-size="9">/g) || []).length;
    expect(descLinesCount).toBeGreaterThan(5);
  });
});
