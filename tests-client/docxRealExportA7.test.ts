import zlib from 'zlib';
import mammoth from 'mammoth';
import { describe, expect, it } from 'vitest';
import { buildDocxManualPackage } from '../src/services/docxExportService';
import type { ProcessProjectFile } from '../src/types/project';

function makeTinyPngBytes(width = 64, height = 32): Uint8Array {
  const rowLen = 1 + width * 4;
  const raw = Buffer.alloc(rowLen * height, 200);
  for (let y = 0; y < height; y++) raw[y * rowLen] = 0;
  const idat = zlib.deflateSync(raw);
  const crc32 = (buf: Buffer): number => {
    let c = 0xffffffff;
    for (const b of buf) {
      c ^= b;
      for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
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
  return new Uint8Array(
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', ihdr),
      chunk('IDAT', idat),
      chunk('IEND', Buffer.alloc(0))
    ])
  );
}

describe('A7 — Exportación Word real (.docx)', () => {
  it('genera un paquete OOXML .docx válido legible por mammoth con tablas, diagrama, plazos, subprocesos, SIPOC, RACI e historial', async () => {
    const project: ProcessProjectFile = {
      schemaVersion: '1.0.0',
      projectId: 'proj-a7-docx',
      fileName: 'proc-a7.json',
      documentControl: {
        documentTitle: 'Compras Corporativas',
        documentCode: 'PRC-5354',
        version: '1.2',
        authorName: 'Ana Gómez',
        organizationUnit: 'Abastecimiento',
        processObjective: 'Gestionar compras auditables',
        createdAt: '2026-12-20T10:00:00.000Z',
        updatedAt: '2026-12-22T12:00:00.000Z',
        status: 'APPROVED',
        legalNormativeBasis: ['ISO 9001:2015'],
        revisionHistory: [
          {
            version: '1.2',
            revisionDate: '2026-12-22T12:00:00.000Z',
            author: 'Ana Gómez',
            changeDescription: 'Actualización de plazos SLA en cotización'
          }
        ]
      },
      pools: [
        {
          id: 'pool_1',
          name: 'Compras',
          organization: 'Empresa',
          lanes: [{ id: 'lane_1', name: 'Compras', role: 'Comprador Sr.', system: 'SAP', colorHex: '#0284C7', order: 0 }]
        }
      ],
      nodes: [
        {
          id: 'n1',
          type: 'UserTask',
          position: { x: 100, y: 100 },
          data: {
            standardId: 'TSK-01',
            title: 'Solicitar cotizaciones',
            description: 'Enviar pliego a 3 proveedores',
            nodeType: 'UserTask',
            laneId: 'lane_1',
            itSystem: 'Portal Proveedores',
            legalFramework: 'Manual Compras Art. 4',
            slaDuration: { value: 5, unit: 'BUSINESS_DAYS', iso8601String: 'P5D', isPeremptory: false },
            inputs: ['Requerimiento aprobado'],
            outputs: ['Cuadro comparativo'],
            operationalRisks: [
              {
                riskId: 'RSK-01',
                description: 'Demora en respuestas de oferentes',
                probability: 'MEDIUM',
                impact: 'HIGH',
                mitigatingControl: 'Recordatorio automático a las 48h',
                controlType: 'PREVENTIVE'
              }
            ],
            tags: []
          }
        },
        {
          id: 'n_sub',
          type: 'SubProcess',
          position: { x: 400, y: 100 },
          data: {
            standardId: 'SUB-01',
            title: 'Evaluación Técnica',
            description: 'Revisión interna de ofertas',
            nodeType: 'SubProcess',
            laneId: 'lane_1',
            itSystem: 'SAP',
            legalFramework: '',
            inputs: ['Cuadro comparativo'],
            outputs: ['Dictamen técnico'],
            operationalRisks: [],
            tags: ['Subproceso'],
            subProcessSteps: [
              {
                id: 's1',
                stepNumber: 1,
                title: 'Validar ficha técnica de oferentes',
                description: 'Verificar cumplimiento obligatorio',
                role: 'Ingeniería',
                system: 'SAP',
                duration: 'P2D'
              }
            ]
          }
        }
      ],
      edges: [
        {
          id: 'e1',
          source: 'n1',
          target: 'n_sub',
          type: 'sequenceFlow',
          data: { id: 'e1', source: 'n1', target: 'n_sub' }
        }
      ]
    };

    const pngBytes = makeTinyPngBytes(120, 60);
    const bytes = await buildDocxManualPackage(project, {
      diagramPngBytes: pngBytes,
      subProcessPngBytes: { n_sub: pngBytes }
    });

    // Firmas reales de ZIP (PK\x03\x04)
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);

    // Validación independiente mediante mammoth
    const parsed = await mammoth.convertToHtml({ buffer: Buffer.from(bytes) });
    expect(parsed.value).toContain('<table');
    expect(parsed.value).toContain('<img');
    expect(parsed.value).toContain('Solicitar cotizaciones');
    expect(parsed.value).toContain('5 días');
    expect(parsed.value).toContain('Cuadro comparativo');
    expect(parsed.value).toContain('Comprador Sr.');
    expect(parsed.value).toContain('Actualización de plazos SLA en cotización');
    expect(parsed.value).toContain('Validar ficha técnica de oferentes');
    expect(parsed.messages.filter((m) => m.type === 'error')).toHaveLength(0);
  });
});
