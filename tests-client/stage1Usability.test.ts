import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/services/masterCatalogsService', () => ({
  MasterCatalogsService: { getCatalogsSync: () => ({ roles: [] }) }
}));

import { computeProjectOpenViewport, computeVisibleFlowRect } from '../src/utils/canvasViewport';
import { boxOf, estimateNodeSize, findOverlaps, placeNodeWithoutOverlap } from '../src/utils/layoutGeometry';
import { getPanelPreferencesStorageKey, readPanelPreferences, writePanelPreferences } from '../src/utils/panelPreferences';
import { resolveAuditFocusField, runProjectQualityAudit } from '../src/services/qualityLinter';
import { calculateProcessReadinessScore } from '../src/services/autoLayoutAndGeneratorService';
import { computeAdaptiveLineClamps } from '../src/utils/adaptiveLineClamp';
import type { ProcessProjectFile } from '../src/types/project';
import type { Edge, Node } from '@xyflow/react';
import type { BpmnNodeData, SequenceFlowData } from '../src/types/process';

function buildMinimalProject(): ProcessProjectFile {
  return {
    schemaVersion: '1.0.0',
    edgeStyle: 'orthogonal',
    documentControl: {
      documentTitle: 'Proceso de Prueba Etapa 1',
      documentCode: 'PRC-TEST-20',
      version: '1.0',
      authorName: 'QA',
      organizationUnit: 'Calidad',
      processObjective: 'Objetivo de prueba',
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
        lanes: [{ id: 'lane_1', name: 'Operaciones', role: 'Analista', system: 'ERP', colorHex: '#0284C7', order: 0 }]
      }
    ],
    nodes: [
      {
        id: 'start_1',
        type: 'StartEvent',
        position: { x: 80, y: 120 },
        data: { standardId: 'INI-01', title: 'Inicio', description: '', nodeType: 'StartEvent', laneId: 'lane_1' }
      },
      {
        id: 'sub_1',
        type: 'SubProcess',
        position: { x: 320, y: 100 },
        data: {
          standardId: 'SUB-01',
          title: 'Subproceso Interno',
          description: 'Nivel 1',
          nodeType: 'SubProcess',
          laneId: 'lane_1',
          subProcessCanvas: {
            nodes: [
              {
                id: 'sub1_start',
                type: 'StartEvent',
                position: { x: 60, y: 120 },
                data: { standardId: 'P02-N01-INI-01', title: 'Inicio Sub 1', description: '', nodeType: 'StartEvent', laneId: 'lane_1' }
              },
              {
                id: 'sub1_sub2',
                type: 'SubProcess',
                position: { x: 260, y: 100 },
                data: {
                  standardId: 'SUB-02',
                  title: 'Subproceso Anidado',
                  description: 'Nivel 2',
                  nodeType: 'SubProcess',
                  laneId: 'lane_1',
                  subProcessCanvas: {
                    nodes: [
                      {
                        id: 'sub2_start',
                        type: 'StartEvent',
                        position: { x: 60, y: 120 },
                        data: { standardId: 'P03-N02-INI-01', title: 'Inicio Sub 2', description: '', nodeType: 'StartEvent', laneId: 'lane_1' }
                      },
                      {
                        id: 'sub2_task_missing_title',
                        type: 'UserTask',
                        position: { x: 260, y: 100 },
                        data: {
                          standardId: 'P03-N02-TSK-01',
                          title: '',
                          description: '',
                          nodeType: 'UserTask',
                          laneId: 'lane_1',
                          roleName: 'Analista'
                        }
                      },
                      {
                        id: 'sub2_end',
                        type: 'EndEvent',
                        position: { x: 560, y: 120 },
                        data: { standardId: 'P03-N02-FIN-01', title: 'Fin Sub 2', description: '', nodeType: 'EndEvent', laneId: 'lane_1' }
                      }
                    ],
                    edges: [
                      { id: 'e_s2_1', source: 'sub2_start', target: 'sub2_task_missing_title', type: 'sequenceFlow' },
                      { id: 'e_s2_2', source: 'sub2_task_missing_title', target: 'sub2_end', type: 'sequenceFlow' }
                    ]
                  }
                }
              },
              {
                id: 'sub1_end',
                type: 'EndEvent',
                position: { x: 600, y: 120 },
                data: { standardId: 'P02-N01-FIN-01', title: 'Fin Sub 1', description: '', nodeType: 'EndEvent', laneId: 'lane_1' }
              }
            ],
            edges: [
              { id: 'e_s1_1', source: 'sub1_start', target: 'sub1_sub2', type: 'sequenceFlow' },
              { id: 'e_s1_2', source: 'sub1_sub2', target: 'sub1_end', type: 'sequenceFlow' }
            ]
          }
        }
      },
      {
        id: 'sub_ext',
        type: 'SubProcess',
        position: { x: 640, y: 100 },
        data: {
          standardId: 'SUB-EXT',
          title: 'Vínculo externo a otro proyecto',
          description: '',
          nodeType: 'SubProcess',
          laneId: 'lane_1',
          linkedProjectFileName: 'otro-proyecto.json'
        }
      },
      {
        id: 'end_1',
        type: 'EndEvent',
        position: { x: 960, y: 120 },
        data: { standardId: 'FIN-01', title: 'Fin', description: '', nodeType: 'EndEvent', laneId: 'lane_1' }
      }
    ],
    edges: [
      { id: 'e1', source: 'start_1', target: 'sub_1', type: 'sequenceFlow' },
      { id: 'e2', source: 'sub_1', target: 'sub_ext', type: 'sequenceFlow' },
      { id: 'e3', source: 'sub_ext', target: 'end_1', type: 'sequenceFlow' }
    ]
  };
}

describe('Etapa 1 Usabilidad (PST-207)', () => {
  it('1.3: abre con zoom mínimo 0.6 y encuadra Inicio cuando el diagrama no entra entero a 1366 px', () => {
    const wideBoxes = [
      { x: 100, y: 150, width: 100, height: 110 },
      { x: 2600, y: 150, width: 240, height: 150 }
    ];
    const vp = computeProjectOpenViewport({
      nodeBoxes: wideBoxes,
      startNodeBox: wideBoxes[0],
      canvasRect: { left: 260, top: 56, right: 1366, bottom: 768 },
      minReadableZoom: 0.6,
      maxZoom: 1,
      padding: 0.1
    });

    expect(vp.zoom).toBe(0.6);
    expect(vp.framedMode).toBe('start_event');
    // El nodo de Inicio queda visible dentro de la zona izquierda
    const startScreenX = vp.x + wideBoxes[0].x * vp.zoom;
    expect(startScreenX).toBeGreaterThanOrEqual(30);
    expect(startScreenX).toBeLessThan(200);
  });

  it('1.3: encuadra todo el diagrama cuando cabe a zoom >= 0.6 y descuenta obstrucciones reales', () => {
    const compactBoxes = [
      { x: 80, y: 100, width: 100, height: 110 },
      { x: 240, y: 100, width: 220, height: 135 }
    ];
    const vp = computeProjectOpenViewport({
      nodeBoxes: compactBoxes,
      startNodeBox: compactBoxes[0],
      canvasRect: { left: 0, top: 56, right: 1024, bottom: 768 },
      obstructions: { rightLefts: [1024 - 380] },
      minReadableZoom: 0.6,
      maxZoom: 1,
      padding: 0.1
    });

    expect(vp.framedMode).toBe('fit_all');
    expect(vp.zoom).toBeGreaterThanOrEqual(0.6);
    expect(vp.zoom).toBeLessThanOrEqual(1);
    const rightmostEdge = vp.x + (compactBoxes[1].x + compactBoxes[1].width) * vp.zoom;
    expect(rightmostEdge).toBeLessThanOrEqual(1024 - 380);
  });

  it('1.3: persiste preferencias de paneles aisladas por ID de usuario', () => {
    expect(getPanelPreferencesStorageKey('u-1')).not.toBe(getPanelPreferencesStorageKey('u-2'));
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v)
      }
    });
    try {
      expect(readPanelPreferences('u-1')).toEqual({});
      writePanelPreferences('u-1', { rightPanelOpen: true, paletteCollapsed: false });
      writePanelPreferences('u-2', { rightPanelOpen: false, paletteCollapsed: true });
      expect(readPanelPreferences('u-1')).toEqual({ rightPanelOpen: true, paletteCollapsed: false });
      expect(readPanelPreferences('u-2')).toEqual({ rightPanelOpen: false, paletteCollapsed: true });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('1.5: agregar 5 elementos seguidos dentro del área visible no genera ninguna superposición', () => {
    const lane: Node<BpmnNodeData> = {
      id: 'lane_1',
      type: 'PoolLane',
      position: { x: 0, y: 0 },
      style: { width: 2200, height: 160 }, // carril angosto típico
      data: { standardId: 'CAR-01', title: 'Área', description: '', nodeType: 'PoolLane', laneId: 'lane_1' }
    };
    const nodes: Node<BpmnNodeData>[] = [lane];
    const visibleArea = computeVisibleFlowRect(
      { left: 260, top: 56, right: 1366, bottom: 768 },
      { x: 100, y: 100, zoom: 0.8 }
    );

    for (let i = 0; i < 5; i++) {
      const size = estimateNodeSize({ type: 'UserTask' });
      const pos = placeNodeWithoutOverlap(
        { x: Math.round((visibleArea.minX + visibleArea.maxX) / 2 - size.width / 2), y: 20 },
        'UserTask',
        nodes,
        'lane_1',
        undefined,
        visibleArea
      );
      nodes.push({
        id: `t_${i}`,
        type: 'UserTask',
        position: pos,
        data: { standardId: `TSK-0${i + 1}`, title: '', description: '', nodeType: 'UserTask', laneId: 'lane_1' }
      });
    }

    const functional = nodes.filter((n) => n.type !== 'PoolLane');
    expect(findOverlaps(functional, 0)).toEqual([]);
    // Ninguno quedó por debajo del último borde visible estándar de escritorio si había lugar
    for (const fn of functional) {
      const b = boxOf(fn);
      expect(b.x).toBeGreaterThanOrEqual(visibleArea.minX - 5);
    }
  });

  it('1.4: el Auditor evalúa todo el árbol recursivamente sin seguir externos, conserva score ante filtro y mapea campo a enfocar', () => {
    const project = buildMinimalProject();

    const auditFromRoot = runProjectQualityAudit(project, []);
    const sub1Step = { id: 'sub_1', standardId: 'SUB-01', title: 'Subproceso Interno' };
    const sub2Step = { id: 'sub1_sub2', standardId: 'SUB-02', title: 'Subproceso Anidado' };
    const auditFromNested = runProjectQualityAudit(project, [sub1Step, sub2Step]);

    // El puntaje global no cambia al filtrar / estar parado en otro nivel
    expect(auditFromNested.healthScore).toBe(auditFromRoot.healthScore);
    expect(auditFromRoot.issues.length).toBe(auditFromNested.issues.length);

    // Detectó la tarea sin título dentro de SUB-02 con su ruta legible completa
    const missingTitleNested = auditFromRoot.issues.find(
      (i) => i.code === 'WARN-QUAL-002' && i.nodeId === 'sub2_task_missing_title'
    );
    expect(missingTitleNested).toBeDefined();
    expect(missingTitleNested?.levelLabel).toBe('PRC-TEST-20 › SUB-01 › SUB-02');
    expect(missingTitleNested?.subProcessPath?.map((p) => p.standardId)).toEqual(['SUB-01', 'SUB-02']);
    expect(missingTitleNested?.focusField).toBe('title');
    expect(missingTitleNested?.isCurrentLevel).toBe(false);

    // Al auditar parado en SUB-02, ese mismo hallazgo figura en el nivel actual
    const nestedSame = auditFromNested.issues.find(
      (i) => i.code === 'WARN-QUAL-002' && i.nodeId === 'sub2_task_missing_title'
    );
    expect(nestedSame?.isCurrentLevel).toBe(true);

    // Campos mapeados para Corregir
    expect(resolveAuditFocusField('WARN-QUAL-001')).toBe('roleName');
    expect(resolveAuditFocusField('SUGG-QUAL-002')).toBe('itSystem');
    expect(resolveAuditFocusField('SUGG-QUAL-003')).toBe('slaDuration');
    expect(resolveAuditFocusField('WARN-RSK-001')).toBe('riskMitigation');

    // Resguardo explícito: Salud PDF (calculateProcessReadinessScore) conserva su evaluación sobre raíz sin alteración
    const readiness = calculateProcessReadinessScore(project);
    expect(readiness.totalChecks).toBe(8);
  });

  it('6: ubica elementos nuevos completos dentro del carril y evita cruzar conectores cuando hay lugar', () => {
    const lane: Node<BpmnNodeData> = {
      id: 'lane_1',
      type: 'PoolLane',
      position: { x: 0, y: 0 },
      style: { width: 2200, height: 360 },
      data: { standardId: 'CAR-01', title: 'Operaciones', description: '', nodeType: 'PoolLane', laneId: 'lane_1' }
    };
    const leftTask: Node<BpmnNodeData> = {
      id: 'n_left',
      type: 'UserTask',
      position: { x: 300, y: 110 },
      data: { standardId: 'TSK-01', title: 'Inicio', description: '', nodeType: 'UserTask', laneId: 'lane_1' }
    };
    const rightTask: Node<BpmnNodeData> = {
      id: 'n_right',
      type: 'UserTask',
      position: { x: 900, y: 110 },
      data: { standardId: 'TSK-02', title: 'Fin', description: '', nodeType: 'UserTask', laneId: 'lane_1' }
    };
    const edgeBetween: Edge<SequenceFlowData> = {
      id: 'e_mid',
      source: 'n_left',
      target: 'n_right',
      type: 'sequenceFlow'
    };
    const newSize = estimateNodeSize({ type: 'UserTask' });
    // Deseado justo encima del conector horizontal (y ≈ 110), dentro del carril [0..360]
    const pos = placeNodeWithoutOverlap(
      { x: 580, y: 110 },
      'UserTask',
      [lane, leftTask, rightTask],
      'lane_1',
      undefined,
      { minX: 250, minY: 0, maxX: 1200, maxY: 360 },
      [edgeBetween]
    );

    // Se mantuvo completo dentro del carril (y >= 0 y y + height <= 360)
    expect(pos.y).toBeGreaterThanOrEqual(4);
    expect(pos.y + newSize.height).toBeLessThanOrEqual(356);
    // Esquivó la línea horizontal del conector (y_line ≈ 177) ubicándose por debajo o por arriba
    const lineY = 110 + estimateNodeSize(leftTask).height / 2;
    const hitsConnectorY = pos.y - 10 <= lineY && pos.y + newSize.height + 10 >= lineY;
    expect(hitsConnectorY).toBe(false);
  });

  it('7: QCP conserva las 4 líneas exactas frente a redondeos subpíxel entre carga y regreso de subproceso', () => {
    // 4 líneas de 17.875px (text-[11px] leading-relaxed) = 71.5px; si clientHeight redondea a 71px
    // tras remontar al volver de un subproceso, EPSILON_PX=1.0 sigue dando 4 líneas completas.
    const res = computeAdaptiveLineClamps({
      availableHeightPx: 71,
      titleNaturalHeightPx: 17,
      titleLineHeightPx: 16.5,
      descNaturalHeightPx: 110,
      descLineHeightPx: 17.875,
      hasDescription: true,
      titleBottomGapPx: 4,
      hasExplicitHeight: true
    });
    // available = 71, title + gap = 21 -> 50px para desc -> 2 líneas; con 92.5px -> exacto 4 líneas (71.5px)
    const fourLines = computeAdaptiveLineClamps({
      availableHeightPx: 92, // 92 - 21 = 71px vs 4 * 17.875 = 71.5px -> antes daba 3, ahora 4!
      titleNaturalHeightPx: 17,
      titleLineHeightPx: 16.5,
      descNaturalHeightPx: 110,
      descLineHeightPx: 17.875,
      hasDescription: true,
      titleBottomGapPx: 4,
      hasExplicitHeight: true
    });
    expect(res.descMaxLines).toBe(2);
    expect(fourLines.descMaxLines).toBe(4);
  });
});
