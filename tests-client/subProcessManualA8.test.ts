import { describe, expect, it } from 'vitest';
import { extractSubProcessManualSections } from '../src/services/pdfFullManualExportService';
import type { ProcessProjectFile } from '../src/types/project';

function createBaseProject(nodes: ProcessProjectFile['nodes'], edges: ProcessProjectFile['edges']): ProcessProjectFile {
  return {
    schemaVersion: '1.0.0',
    projectId: 'proj-a8-nc',
    fileName: 'no-conformidades.json',
    documentControl: {
      documentTitle: 'Gestión de No Conformidades',
      documentCode: 'PRC-5355',
      version: '1.0',
      authorName: 'Calidad',
      organizationUnit: 'Calidad',
      processObjective: 'Tratar desvíos y acciones correctivas',
      createdAt: '2026-12-22T10:00:00.000Z',
      updatedAt: '2026-12-22T10:00:00.000Z',
      status: 'DRAFT',
      legalNormativeBasis: ['ISO 9001:2015'],
      revisionHistory: []
    },
    pools: [
      {
        id: 'pool_1',
        name: 'No Conformidades',
        organization: 'Empresa',
        lanes: [
          { id: 'lane_1', name: 'Calidad', role: 'Auditor de Calidad', system: 'SGC', color: '#0284C7' }
        ]
      }
    ],
    nodes,
    edges
  };
}

describe('A8 — Subprocesos detallados dentro del Manual', () => {
  it('extrae SUB-01 con diagrama interno y actividades numeradas según su paso principal', () => {
    const project = createBaseProject(
      [
        {
          id: 'n_ini',
          type: 'StartEvent',
          position: { x: 80, y: 80 },
          data: {
            standardId: 'INI-01',
            title: 'Detección de desvío',
            description: '',
            nodeType: 'StartEvent',
            laneId: 'lane_1',
            itSystem: 'SGC',
            legalFramework: '',
            inputs: [],
            outputs: [],
            operationalRisks: [],
            tags: []
          }
        },
        {
          id: 'n_sub',
          type: 'SubProcess',
          position: { x: 340, y: 80 },
          data: {
            standardId: 'SUB-01',
            title: 'Análisis de Causa Raíz',
            description: 'Ejecuta método de 5 porqués',
            nodeType: 'SubProcess',
            laneId: 'lane_1',
            itSystem: 'SGC',
            legalFramework: 'ISO 9001 10.2',
            inputs: ['Registro NC'],
            outputs: ['Plan de Acción'],
            operationalRisks: [],
            tags: ['Subproceso'],
            subProcessCanvas: {
              nodes: [
                {
                  id: 'sub_ini',
                  type: 'StartEvent',
                  position: { x: 60, y: 80 },
                  data: {
                    standardId: 'P02-N01-INI-01',
                    title: 'Inicio análisis',
                    description: '',
                    nodeType: 'StartEvent',
                    laneId: 'lane_1',
                    itSystem: 'SGC',
                    legalFramework: '',
                    inputs: [],
                    outputs: [],
                    operationalRisks: [],
                    tags: []
                  }
                },
                {
                  id: 'sub_tsk',
                  type: 'UserTask',
                  position: { x: 280, y: 80 },
                  data: {
                    standardId: 'P02-N01-TSK-01',
                    title: 'Aplicar 5 Porqués y definir acción',
                    description: 'Identificar causa raíz real del hallazgo',
                    nodeType: 'UserTask',
                    laneId: 'lane_1',
                    itSystem: 'Tablero SGC',
                    legalFramework: 'ISO 9001 10.2',
                    inputs: ['Evidencia'],
                    outputs: ['Causa Raíz Documentada'],
                    operationalRisks: [],
                    tags: []
                  }
                }
              ],
              edges: [
                {
                  id: 'se_1',
                  source: 'sub_ini',
                  target: 'sub_tsk',
                  type: 'sequenceFlow',
                  data: { id: 'se_1', source: 'sub_ini', target: 'sub_tsk' }
                }
              ]
            }
          }
        }
      ],
      [
        {
          id: 'e_1',
          source: 'n_ini',
          target: 'n_sub',
          type: 'sequenceFlow',
          data: { id: 'e_1', source: 'n_ini', target: 'n_sub' }
        }
      ]
    );

    const sections = extractSubProcessManualSections(project);
    expect(sections).toHaveLength(1);
    const sub = sections[0];
    expect(sub.standardId).toBe('SUB-01');
    expect(sub.parentStepNumber).toBe('2');
    // Primer subproceso siempre es 4.1 aunque pertenezca al Paso 2 (Cierre Ajuste 7 · PST-182)
    expect(sub.sectionCode).toBe('4.1');
    expect(sub.syntheticProject.nodes).toHaveLength(2);
    expect(sub.steps).toHaveLength(2);
    expect(sub.steps[0].hierarchicalStepNumber).toBe('2.1');
    expect(sub.steps[1].hierarchicalStepNumber).toBe('2.2');
    expect(sub.steps[1].title).toBe('Aplicar 5 Porqués y definir acción');
    expect(sub.steps[1].description).toContain('causa raíz');
  });

  it('numera múltiples subprocesos correlativamente 4.1, 4.2 conservando el paso padre y usa "Sin definir" si el título está vacío (PST-182)', () => {
    const project = createBaseProject(
      [
        {
          id: 'n_ini',
          type: 'StartEvent',
          position: { x: 80, y: 80 },
          data: {
            standardId: 'INI-01',
            title: 'Inicio',
            description: '',
            nodeType: 'StartEvent',
            laneId: 'lane_1',
            itSystem: 'SGC',
            legalFramework: '',
            inputs: [],
            outputs: [],
            operationalRisks: [],
            tags: []
          }
        },
        {
          id: 'n_sub1',
          type: 'SubProcess',
          position: { x: 260, y: 80 },
          data: {
            standardId: 'SUB-01',
            title: '',
            description: '',
            nodeType: 'SubProcess',
            laneId: 'lane_1',
            itSystem: 'SGC',
            legalFramework: '',
            inputs: [],
            outputs: [],
            operationalRisks: [],
            tags: [],
            subProcessSteps: [
              { id: 's1', stepNumber: 1, title: 'Paso interno 1', description: '', role: 'Calidad', system: 'SGC', duration: 'P1D' }
            ]
          }
        },
        {
          id: 'n_tsk',
          type: 'UserTask',
          position: { x: 440, y: 80 },
          data: {
            standardId: 'TSK-01',
            title: 'Validar cierre',
            description: '',
            nodeType: 'UserTask',
            laneId: 'lane_1',
            itSystem: 'SGC',
            legalFramework: '',
            inputs: [],
            outputs: [],
            operationalRisks: [],
            tags: []
          }
        },
        {
          id: 'n_sub2',
          type: 'SubProcess',
          position: { x: 620, y: 80 },
          data: {
            standardId: 'SUB-02',
            title: 'Seguimiento posterior',
            description: '',
            nodeType: 'SubProcess',
            laneId: 'lane_1',
            itSystem: 'SGC',
            legalFramework: '',
            inputs: [],
            outputs: [],
            operationalRisks: [],
            tags: [],
            subProcessSteps: [
              { id: 's2', stepNumber: 1, title: 'Auditar eficacia', description: '', role: 'Calidad', system: 'SGC', duration: 'P1D' }
            ]
          }
        }
      ],
      [
        { id: 'e1', source: 'n_ini', target: 'n_sub1', type: 'sequenceFlow', data: { id: 'e1', source: 'n_ini', target: 'n_sub1' } },
        { id: 'e2', source: 'n_sub1', target: 'n_tsk', type: 'sequenceFlow', data: { id: 'e2', source: 'n_sub1', target: 'n_tsk' } },
        { id: 'e3', source: 'n_tsk', target: 'n_sub2', type: 'sequenceFlow', data: { id: 'e3', source: 'n_tsk', target: 'n_sub2' } }
      ]
    );

    const sections = extractSubProcessManualSections(project);
    expect(sections).toHaveLength(2);
    expect(sections[0]).toMatchObject({ sectionCode: '4.1', parentStepNumber: '2', standardId: 'SUB-01', title: 'Sin definir' });
    expect(sections[1]).toMatchObject({ sectionCode: '4.2', parentStepNumber: '4', standardId: 'SUB-02', title: 'Seguimiento posterior' });
  });

  it('soporta subprocesos cargados mediante subProcessSteps cuando no hay subProcessCanvas', () => {
    const project = createBaseProject(
      [
        {
          id: 'n_sub_steps',
          type: 'SubProcess',
          position: { x: 100, y: 80 },
          data: {
            standardId: 'SUB-02',
            title: 'Verificación de Eficacia',
            description: '',
            nodeType: 'SubProcess',
            laneId: 'lane_1',
            itSystem: 'SGC',
            legalFramework: '',
            inputs: [],
            outputs: [],
            operationalRisks: [],
            tags: [],
            subProcessSteps: [
              {
                id: 'st_1',
                stepNumber: 1,
                title: 'Auditar implementación',
                description: 'Verificar evidencia de cierre',
                role: 'Auditor',
                system: 'SGC',
                duration: 'P2D'
              }
            ]
          }
        }
      ],
      []
    );

    const sections = extractSubProcessManualSections(project);
    expect(sections).toHaveLength(1);
    expect(sections[0].sectionCode).toBe('4.1');
    expect(sections[0].steps[0].hierarchicalStepNumber).toBe('1.1');
    expect(sections[0].steps[0].title).toBe('Auditar implementación');
    expect(sections[0].syntheticProject.nodes.length).toBe(1);
  });
});
