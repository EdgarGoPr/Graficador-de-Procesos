import { jsPDF } from 'jspdf';
import { describe, expect, it } from 'vitest';
import {
  MANUAL_SEAL_SCOPE_NOTE,
  buildManualSealPayload
} from '../src/services/pdfFullManualExportService';
import type { ProcessProjectFile } from '../src/types/project';

describe('A14 — Alcance del Sello de Integridad Documental SHA-256', () => {
  it('buildManualSealPayload cubre exactamente los 6 metadatos/conteos del proyecto sin alterar la fórmula', () => {
    const project: ProcessProjectFile = {
      schemaVersion: '1.0.0',
      projectId: 'proj-a14',
      fileName: 'proc-a14.json',
      documentControl: {
        documentTitle: 'Compras',
        documentCode: 'PRC-5354',
        version: '1.0',
        authorName: 'Ana',
        organizationUnit: 'Compras',
        processObjective: 'Objetivo',
        createdAt: '2026-12-22T10:00:00.000Z',
        updatedAt: '2026-12-22T12:00:00.000Z',
        status: 'DRAFT',
        legalNormativeBasis: ['ISO 9001:2015'],
        revisionHistory: []
      },
      pools: [],
      nodes: [{ id: 'n1', type: 'StartEvent', position: { x: 0, y: 0 }, data: {} as any }],
      edges: []
    };

    const parsed = JSON.parse(buildManualSealPayload(project));
    expect(parsed).toEqual({
      code: 'PRC-5354',
      version: '1.0',
      title: 'Compras',
      nodes: 1,
      edges: 0,
      updatedAt: '2026-12-22T12:00:00.000Z'
    });
  });

  it('MANUAL_SEAL_SCOPE_NOTE describe el alcance exacto y entra en una sola línea en A4 vertical', () => {
    expect(MANUAL_SEAL_SCOPE_NOTE).toContain('SHA-256');
    expect(MANUAL_SEAL_SCOPE_NOTE).toContain('código');
    expect(MANUAL_SEAL_SCOPE_NOTE).toContain('versión');
    expect(MANUAL_SEAL_SCOPE_NOTE).toContain('no del archivo PDF');
    expect(MANUAL_SEAL_SCOPE_NOTE).not.toContain('\n');

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.2);
    const wrapped = pdf.splitTextToSize(MANUAL_SEAL_SCOPE_NOTE, 174) as string[];
    expect(wrapped).toHaveLength(1);
  });
});
