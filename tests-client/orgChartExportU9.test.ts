import { describe, expect, it } from 'vitest';
import { buildOrgChartPngHeaderInfo, isDarkCanvasHex } from '../src/utils/orgChartExport';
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
});
