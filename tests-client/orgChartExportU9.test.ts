import { describe, expect, it, vi } from 'vitest';
import {
  buildOrgChartHeaderFontSpecs,
  buildOrgChartPngHeaderInfo,
  ensureOrgChartHeaderFontsLoaded,
  isDarkCanvasHex,
  ORG_UNIT_CODE_BADGE_CLASS,
  resolveOrgUnitCardVisualState
} from '../src/utils/orgChartExport';
import type { OrgChartFile } from '../src/types/orgChart';

describe('Membrete y estilos PNG de Organigramas (U9)', () => {
  it('incluye título, organización, código, versión unificada, estado y fecha 24h en el membrete PNG', () => {
    const chart: Pick<OrgChartFile, 'title' | 'organizationName' | 'code' | 'version' | 'status'> = {
      title: 'Metalúrgica Andina — Estructura Gerencial',
      organizationName: 'Metalúrgica Andina S.A.',
      code: 'ORG-0003',
      version: '2.1',
      status: 'APPROVED'
    };

    const info = buildOrgChartPngHeaderInfo(chart, '2026-12-22T17:45:00.000Z');
    expect(info.title).toBe('Metalúrgica Andina — Estructura Gerencial');
    expect(info.subtitle).toContain('Metalúrgica Andina S.A.');
    expect(info.code).toBe('ORG-0003');
    expect(info.versionLabel).toBe('v2.1');
    expect(info.statusLabel).toBe('Aprobado');
    expect(info.dateLabel).toMatch(/\d{2}\/\d{2}\/2026/);
  });

  it('detecta correctamente contraste claro vs oscuro según el fondo del lienzo', () => {
    expect(isDarkCanvasHex('#0f172a')).toBe(true);
    expect(isDarkCanvasHex('#ffffff')).toBe(false);
    expect(isDarkCanvasHex('#f8fafc')).toBe(false);
  });

  it('U9 (Ajuste 9 · PST-185): al exportar PNG suprime recuadro de selección y transiciones (idéntico con o sin selección)', () => {
    const exportingSelected = resolveOrgUnitCardVisualState({
      selected: true,
      isExporting: true,
      isStaff: false,
      accent: '#0284C7'
    });
    const exportingUnselected = resolveOrgUnitCardVisualState({
      selected: false,
      isExporting: true,
      isStaff: false,
      accent: '#0284C7'
    });

    expect(exportingSelected).toEqual(exportingUnselected);
    expect(exportingSelected.showSelected).toBe(false);
    expect(exportingSelected.borderColor).toBeUndefined();
    expect(exportingSelected.cardClassName).toContain('transition-none');
    expect(exportingSelected.cardClassName).not.toContain('transition-all');
    expect(exportingSelected.cardClassName).not.toContain('ring-2');
    expect(exportingSelected.cardClassName).not.toContain('hover:');

    // En pantalla (no exportando) la selección sigue visible normalmente
    const interactiveSelected = resolveOrgUnitCardVisualState({
      selected: true,
      isExporting: false,
      isStaff: true,
      accent: '#8B5CF6'
    });
    expect(interactiveSelected.showSelected).toBe(true);
    expect(interactiveSelected.borderColor).toBe('#8B5CF6');
    expect(interactiveSelected.cardClassName).toContain('ring-2');
    expect(interactiveSelected.cardClassName).toContain('border-dashed');
  });

  it('U9 (Ajuste 9 · PST-185): la etiqueta de código de unidad fuerza una sola línea sin quiebre en guiones', () => {
    expect(ORG_UNIT_CODE_BADGE_CLASS).toContain('whitespace-nowrap');
    expect(ORG_UNIT_CODE_BADGE_CLASS).toContain('inline-flex');
    expect(ORG_UNIT_CODE_BADGE_CLASS).toContain('leading-none');
    expect(ORG_UNIT_CODE_BADGE_CLASS).toContain('shrink-0');
  });

  it('U9 (Cierre Ajuste 9 · PST-186): precarga todas las fuentes del membrete con document.fonts.load() y tolera fallos o timeout', async () => {
    const specs = buildOrgChartHeaderFontSpecs(3);
    expect(specs.loadSpecs).toEqual([
      '700 60px Inter',
      '500 39px Inter',
      '600 36px "JetBrains Mono"',
      '700 36px "JetBrains Mono"',
      '500 33px Inter'
    ]);

    const loadMock = vi.fn().mockResolvedValue([]);
    await ensureOrgChartHeaderFontsLoaded(3, 500, { load: loadMock });
    expect(loadMock).toHaveBeenCalledTimes(specs.loadSpecs.length);
    for (const spec of specs.loadSpecs) {
      expect(loadMock).toHaveBeenCalledWith(spec, expect.any(String));
    }

    // Si falla la carga de una fuente, continúa sin arrojar error
    const failingMock = vi.fn().mockRejectedValue(new Error('network error'));
    await expect(ensureOrgChartHeaderFontsLoaded(2, 500, { load: failingMock })).resolves.toBeUndefined();

    // Si una fuente nunca resuelve, corta en el tiempo máximo de espera
    const hangingMock = vi.fn(() => new Promise<FontFace[]>(() => {}));
    const startedAt = Date.now();
    await expect(ensureOrgChartHeaderFontsLoaded(2, 80, { load: hangingMock })).resolves.toBeUndefined();
    expect(Date.now() - startedAt).toBeLessThan(500);
  });
});
