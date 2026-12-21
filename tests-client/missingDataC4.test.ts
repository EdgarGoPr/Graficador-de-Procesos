import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('localStorage', {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {}
});

vi.mock('../src/store/useUiStore', () => ({
  useUiStore: {
    getState: () => ({
      showNotification: vi.fn()
    })
  }
}));

import type { Edge, Node } from '@xyflow/react';
import { generateSipocMatrix } from '../src/services/sipocEngine';
import { generateTechnicalReport } from '../src/services/topologicalSort';
import { computeRaciMatrix } from '../src/services/raciCalculator';
import {
  analyzeManualMissingData,
  generateManualMetadataSuggestions,
  getSavedManualMetadata
} from '../src/services/pdfFullManualExportService';
import { generateDiagramFromNaturalText } from '../src/services/autoLayoutAndGeneratorService';
import type { BpmnNodeData, PoolDefinition, SequenceFlowData } from '../src/types/process';
import type { ProcessProjectFile } from '../src/types/project';

const FAKE_STRINGS = [
  'Requisitos y antecedentes de etapa previa',
  'Acto administrativo / Registro en sistema',
  'Sistema Interno',
  'Sistema General',
  'Inmediato / Sin plazo perentorio',
  '365 Días Corridos',
  'Límite de Acción Administrativa',
  'Pase a siguiente etapa',
  'Recepción inicial / Trámite de inicio',
  'Conforme normativa general',
  'Ejecutar de manera controlada y auditable',
  'Coordinación de Calidad y Procesos',
  'Dirección General / Autoridad Competente'
];

function makeProject(): ProcessProjectFile {
  const pools: PoolDefinition[] = [
    {
      id: 'pool_1',
      name: 'Compras',
      organization: 'Org',
      lanes: [
        { id: 'l1', name: 'Producción', role: 'Producción', system: '', colorHex: '#0284C7', order: 0 },
        { id: 'l2', name: 'Compras y Abastecimiento', role: 'Compras y Abastecimiento', system: '', colorHex: '#10B981', order: 1 }
      ]
    }
  ];

  const nodes: Node<BpmnNodeData>[] = [
    {
      id: 'ini',
      type: 'StartEvent',
      position: { x: 100, y: 100 },
      data: {
        standardId: 'INI-01',
        title: 'Necesidad de compra',
        description: '',
        nodeType: 'StartEvent',
        laneId: 'l1',
        laneName: 'Producción',
        roleName: 'Producción',
        itSystem: '',
        legalFramework: '',
        inputs: [],
        outputs: [],
        operationalRisks: []
      }
    },
    {
      id: 't1',
      type: 'UserTask',
      position: { x: 300, y: 100 },
      data: {
        standardId: 'TSK-01',
        title: 'Registrar solicitud',
        description: '',
        nodeType: 'UserTask',
        laneId: 'l1',
        laneName: 'Producción',
        roleName: 'Producción',
        itSystem: 'ERP',
        legalFramework: '',
        slaDuration: { value: 24, unit: 'HOURS', iso8601String: 'PT24H', isPeremptory: false, enabled: true },
        inputs: [],
        outputs: [],
        operationalRisks: []
      }
    },
    {
      id: 't2',
      type: 'UserTask',
      position: { x: 500, y: 100 },
      data: {
        standardId: 'TSK-02',
        title: 'Solicitar cotizaciones',
        description: '',
        nodeType: 'UserTask',
        laneId: 'l2',
        laneName: 'Compras y Abastecimiento',
        roleName: 'Compras y Abastecimiento',
        itSystem: 'Correo electrónico',
        legalFramework: '',
        slaDuration: { value: 5, unit: 'BUSINESS_DAYS', iso8601String: 'P5D', isPeremptory: false, enabled: true },
        inputs: [],
        outputs: [],
        operationalRisks: []
      }
    }
  ];

  const edges: Edge<SequenceFlowData>[] = [
    { id: 'e1', source: 'ini', target: 't1', type: 'sequenceFlow', data: { id: 'e1', source: 'ini', target: 't1' } },
    { id: 'e2', source: 't1', target: 't2', type: 'sequenceFlow', data: { id: 'e2', source: 't1', target: 't2' } }
  ];

  return {
    formatVersion: '1.0',
    documentControl: {
      documentCode: 'PRC-TEST',
      documentTitle: 'Compras',
      version: '1.0',
      status: 'DRAFT',
      authorName: 'Edgar',
      organizationUnit: 'Compras y Abastecimiento',
      updatedAt: '2026-12-21T00:00:00Z',
      processObjective: '',
      legalNormativeBasis: [],
      revisionHistory: []
    },
    pools,
    nodes,
    edges
  };
}

describe('Eliminación de datos inventados y aviso pre-exportación (C4)', () => {
  it('reemplaza todos los faltantes por "Sin definir" en SIPOC y reporte técnico conservando datos cargados', () => {
    const project = makeProject();
    const sipoc = generateSipocMatrix(project.nodes, project.edges, project.pools);
    const report = generateTechnicalReport(project.documentControl, project.nodes, project.edges, project.pools);

    const serialized = JSON.stringify({ sipoc, report });
    for (const fake of FAKE_STRINGS) {
      expect(serialized).not.toContain(fake);
    }

    expect(sipoc[0].itSystem).toBe('ERP');
    expect(sipoc[0].input).toBe('Sin definir');
    expect(sipoc[0].output).toBe('Sin definir');
    expect(sipoc[1].itSystem).toBe('Correo electrónico');
    expect(sipoc[1].customer).toBe('Sin definir');

    expect(report.maxLegalPrescriptionDays).toBe(0);
    expect(report.chronologicalSteps[0].precedingConditions).toBe('Sin definir');
    expect(report.chronologicalSteps[1].sla).toBe('24 horas');
    expect(report.chronologicalSteps[1].deliverables).toBe('Sin definir');
    expect(report.chronologicalSteps[1].legalArticle).toBe('Sin definir');
    expect(report.chronologicalSteps[2].sla).toBe('5 días hábiles');
  });

  it('deja vacías las demás celdas RACI por defecto manteniendo "A/R" y overrides', () => {
    const project = makeProject();
    const raci = computeRaciMatrix(project.nodes, project.edges, project.pools);
    expect(raci.rows[0].assignments['l1']).toBe('A/R');
    expect(raci.rows[0].assignments['l2']).toBe('');
    expect(raci.rows[1].assignments['l2']).toBe('A/R');
    expect(raci.rows[1].assignments['l1']).toBe('');

    const withOverride = computeRaciMatrix(project.nodes, project.edges, project.pools, {
      t1: { l2: 'I' }
    });
    expect(withOverride.rows[0].assignments['l2']).toBe('I');
  });

  it('separa sugerencias del manual guardado y detecta datos faltantes antes de exportar', () => {
    const project = makeProject();
    const saved = getSavedManualMetadata(project);
    expect(saved.kpis).toBeUndefined();
    expect(saved.operationalPolicies).toBeUndefined();
    expect(saved.reviewedByName).toBeUndefined();
    expect(saved.approvedByName).toBeUndefined();

    const suggestions = generateManualMetadataSuggestions(project);
    expect(suggestions.kpis?.length).toBeGreaterThan(0);
    expect(suggestions.operationalPolicies?.length).toBeGreaterThan(0);

    const missing = analyzeManualMissingData(project);
    expect(missing.length).toBeGreaterThanOrEqual(5);
    expect(missing.some((m) => m.includes('Objetivo'))).toBe(true);
    expect(missing.some((m) => m.includes('KPIs'))).toBe(true);
  });

  it('el generador Texto a BPMN no guarda un objetivo inventado en el proyecto', () => {
    const base = makeProject();
    const generated = generateDiagramFromNaturalText(
      base,
      '1. El proceso comienza cuando un área detecta una necesidad.\n2. Compras registra la solicitud.\n3. Fin: completado.',
      'Compras Prueba'
    );
    expect(generated.documentControl.processObjective).toBe('');
  });
});
