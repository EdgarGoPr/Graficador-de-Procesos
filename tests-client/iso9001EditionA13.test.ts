import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {}
  });
});

vi.mock('../src/store/useUiStore', () => ({
  useUiStore: Object.assign(() => ({ showNotification: vi.fn() }), {
    getState: () => ({ showNotification: vi.fn() })
  }),
  useIsDarkTheme: () => true
}));

import {
  DEFAULT_ISO9001_EDITION,
  formatIso9001Label,
  resolveIso9001Edition,
  syncIso9001LegalBasis
} from '../src/services/processVersionManager';
import { buildDocxManualHtml } from '../src/services/docxExportService';
import { autoGenerateManualMetadataFromGraph } from '../src/services/pdfFullManualExportService';
import { StorageService } from '../src/services/storageService';
import { useProjectStore } from '../src/store/useProjectStore';
import type { ProcessProjectFile } from '../src/types/project';

function sampleProject(edition?: '2015' | '2026'): ProcessProjectFile {
  return {
    schemaVersion: '1.0.0',
    projectId: 'proj-a13',
    fileName: 'proc-a13.json',
    documentControl: {
      documentTitle: 'Proceso de Prueba ISO',
      documentCode: 'PRC-0099',
      version: '1.0',
      authorName: 'Ana',
      organizationUnit: 'Calidad',
      processObjective: 'Objetivo',
      createdAt: '2026-12-22T10:00:00.000Z',
      updatedAt: '2026-12-22T10:00:00.000Z',
      status: 'DRAFT',
      ...(edition ? { iso9001Edition: edition } : {}),
      legalNormativeBasis: [
        edition === '2026' ? 'ISO 9001:2026' : 'ISO 9001:2015',
        'Ley Nacional 19.549'
      ],
      revisionHistory: []
    },
    pools: [],
    nodes: [],
    edges: []
  };
}

describe('A13 — Edición ISO 9001 por proyecto (2015 por defecto / 2026, D3)', () => {
  it('proyectos existentes sin iso9001Edition conservan ISO 9001:2015 por defecto', () => {
    const legacy = sampleProject(undefined);
    expect(DEFAULT_ISO9001_EDITION).toBe('2015');
    expect(resolveIso9001Edition(legacy)).toBe('2015');
    expect(formatIso9001Label(resolveIso9001Edition(legacy))).toBe('ISO 9001:2015');
  });

  it('syncIso9001LegalBasis reemplaza solo la edición ISO 9001 preservando las demás normas', () => {
    expect(
      syncIso9001LegalBasis(['ISO 9001:2015', 'Ordenanza 123', 'ISO/IEC 19510 (BPMN 2.0)'], '2026')
    ).toEqual(['ISO 9001:2026', 'Ordenanza 123', 'ISO/IEC 19510 (BPMN 2.0)']);

    expect(
      syncIso9001LegalBasis(['ISO 9001:2026', 'Reglamento Interno'], '2015')
    ).toEqual(['ISO 9001:2015', 'Reglamento Interno']);
  });

  it('buildDocxManualHtml y metadatos de Manual PDF reflejan 2015 o 2026 según el proyecto sin afirmaciones de cumplimiento', () => {
    const p2015 = sampleProject('2015');
    const html2015 = buildDocxManualHtml(p2015);
    expect(html2015).toContain('ISO 9001:2015');
    expect(html2015).not.toContain('ISO 9001:2026');

    const p2026 = sampleProject('2026');
    const html2026 = buildDocxManualHtml(p2026);
    expect(html2026).toContain('ISO 9001:2026');
    expect(html2026).not.toContain('ISO 9001:2015');
    expect(html2026).not.toMatch(/certificaci[oó]n garantizada|cumple 100%/i);

    const meta2026 = autoGenerateManualMetadataFromGraph(p2026);
    expect(meta2026.additionalObservations).toContain('ISO 9001:2026');
  });

  it('createNewProject y updateDocumentControl permiten elegir 2026 y sincronizan legalNormativeBasis', async () => {
    vi.spyOn(StorageService, 'saveProjectDetailed').mockResolvedValue({
      fileName: 'proc-nuevo.json',
      projectId: 'pid-2026',
      documentCode: 'PRC-0100'
    });
    vi.spyOn(StorageService, 'listProjectSummaries').mockResolvedValue([]);

    await useProjectStore.getState().createNewProject('Nuevo Proceso', 'Ana', 'Calidad', '2026');
    const created = useProjectStore.getState().currentProject!;
    expect(created.documentControl.iso9001Edition).toBe('2026');
    expect(created.documentControl.legalNormativeBasis).toEqual(['ISO 9001:2026', 'ISO/IEC 19510 (BPMN 2.0)']);

    useProjectStore.getState().updateDocumentControl({ iso9001Edition: '2015' });
    const reverted = useProjectStore.getState().currentProject!;
    expect(reverted.documentControl.iso9001Edition).toBe('2015');
    expect(reverted.documentControl.legalNormativeBasis).toEqual(['ISO 9001:2015', 'ISO/IEC 19510 (BPMN 2.0)']);

    vi.restoreAllMocks();
  });
});
