import { describe, expect, it } from 'vitest';
import { syncProjectSummaryInList } from '../src/utils/projectSummarySync';
import type { ProcessProjectFile, ProjectSummary } from '../src/types/project';

describe('Sincronización de conteo y métricas en listado de proyectos (U14)', () => {
  it('actualiza nodeCount, leadTime, checkpoints y riesgos en memoria tras editar el proyecto', () => {
    const initialList: ProjectSummary[] = [
      {
        fileName: 'proc-compras.json',
        documentTitle: 'Compras',
        documentCode: 'PRC-5354',
        version: '1.0',
        authorName: 'Analista',
        organizationUnit: 'Compras',
        updatedAt: '2026-12-20T10:00:00.000Z',
        nodeCount: 0,
        totalLeadTimeHours: 0,
        totalLeadTimeBusinessDays: 0,
        riskCount: 0,
        checkpointCount: 0
      },
      {
        fileName: 'otro.json',
        documentTitle: 'Otro',
        documentCode: 'PRC-9999',
        version: '1.0',
        authorName: 'Otro',
        organizationUnit: 'Otra',
        updatedAt: '2026-12-20T10:00:00.000Z',
        nodeCount: 5,
        totalLeadTimeHours: 8,
        totalLeadTimeBusinessDays: 1,
        riskCount: 0,
        checkpointCount: 0
      }
    ];

    const editedProject: ProcessProjectFile = {
      schemaVersion: '03.15.00',
      fileName: 'proc-compras.json',
      documentControl: {
        documentCode: 'PRC-5354',
        documentTitle: 'Compras Actualizado',
        version: '1.0',
        createdAt: '2026-12-20T10:00:00.000Z',
        updatedAt: '2026-12-22T18:00:00.000Z',
        authorName: 'Analista',
        organizationUnit: 'Gerencia de Compras',
        legalNormativeBasis: 'ISO 9001:2015'
      },
      pools: [],
      edges: [],
      nodes: [
        {
          id: 'lane_1',
          type: 'PoolLane',
          position: { x: 0, y: 0 },
          data: {
            standardId: 'CAR-01',
            title: 'Carril',
            description: '',
            nodeType: 'PoolLane',
            laneId: 'lane_1',
            itSystem: '',
            legalFramework: '',
            inputs: [],
            outputs: [],
            operationalRisks: []
          }
        },
        {
          id: 'n1',
          type: 'UserTask',
          position: { x: 100, y: 80 },
          data: {
            standardId: 'TSK-01',
            title: 'Solicitar cotización',
            description: '',
            nodeType: 'UserTask',
            laneId: 'lane_1',
            itSystem: 'ERP',
            legalFramework: '',
            slaDuration: { enabled: true, value: 16, unit: 'HOURS', isPeremptory: false },
            inputs: [],
            outputs: [],
            operationalRisks: [
              {
                riskId: 'RSK-01',
                description: 'Demora de proveedor',
                probability: 'MEDIUM',
                impact: 'HIGH',
                mitigatingControl: 'Listado alternativo',
                controlType: 'PREVENTIVE'
              }
            ]
          }
        },
        {
          id: 'q1',
          type: 'QualityCheckpointEvent',
          position: { x: 350, y: 80 },
          data: {
            standardId: 'QCP-01',
            title: 'Control de pliego',
            description: '',
            nodeType: 'QualityCheckpointEvent',
            laneId: 'lane_1',
            itSystem: '',
            legalFramework: '',
            inputs: [],
            outputs: [],
            operationalRisks: []
          }
        }
      ]
    };

    const updated = syncProjectSummaryInList(initialList, editedProject);
    expect(updated[0].nodeCount).toBe(2); // excluye el carril, cuenta las 2 figuras funcionales
    expect(updated[0].documentTitle).toBe('Compras Actualizado');
    expect(updated[0].totalLeadTimeHours).toBe(16);
    expect(updated[0].totalLeadTimeBusinessDays).toBe(2);
    expect(updated[0].riskCount).toBe(1);
    expect(updated[0].checkpointCount).toBe(1);
    expect(updated[1].nodeCount).toBe(5);
  });
});
