import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/services/masterCatalogsService', () => ({
  MasterCatalogsService: { getCatalogsSync: () => ({ roles: [] }) }
}));

import {
  computeProjectOpenViewport,
  computeProjectedInsertionArea,
  computeViewportPanToRevealBox,
  computeVisibleFlowRect
} from '../src/utils/canvasViewport';
import { createSnapshot, pushToHistory } from '../src/services/historyManager';
import {
  boxOf,
  estimateNodeSize,
  findOverlaps,
  getNodeBottomClearance,
  placeNodeWithoutOverlap
} from '../src/utils/layoutGeometry';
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

describe('Etapa 1 — Cierre QA V 03.20.02 (área visible predictiva, paneo sin cambiar zoom y agrupación Undo)', () => {
  it('1 (V 03.20.02): computeProjectedInsertionArea + paneo sin cambiar zoom mantienen visibles 6 nodos seguidos dentro del carril a 1205 px y zoom 0.6', () => {
    // Escenario real 1205x768: paleta izquierda 260px, dock derecho 48px -> canvasRect inicial [260..1157]
    const closedCanvasRect = { left: 260, top: 56, right: 1157, bottom: 768 };
    const openedCanvasRect = { left: 260, top: 56, right: 845, bottom: 768 }; // tras abrir panel derecho 360px
    let viewport = { x: 40, y: 120, zoom: 0.6 };

    const closedOverlays = {
      breadcrumbsRect: { left: 260, top: 56, right: 1157, bottom: 96 },
      minimapRect: { left: 1000, top: 610, right: 1140, bottom: 750 },
      toastRect: { left: 460, top: 700, right: 740, bottom: 752 }
    };
    const openedOverlays = {
      breadcrumbsRect: { left: 260, top: 56, right: 845, bottom: 96 },
      minimapRect: { left: 688, top: 610, right: 828, bottom: 750 },
      toastRect: { left: 460, top: 700, right: 740, bottom: 752 }
    };

    const initialProjected = computeProjectedInsertionArea({
      canvasRect: closedCanvasRect,
      viewport,
      layoutMode: 'desktop',
      isRightPanelOpen: false,
      viewportHeight: 768,
      overlays: closedOverlays
    });

    // El panel derecho (360px total = 312px adicionales sobre el dock de 48px) debe quedar descontado -> safe right <= 845 - 8 = 837
    expect(initialProjected.safeScreenRect.right).toBeLessThanOrEqual(837);
    expect(initialProjected.safeScreenRect.top).toBeGreaterThanOrEqual(106);

    const lane: Node<BpmnNodeData> = {
      id: 'lane_1',
      type: 'PoolLane',
      position: { x: 0, y: 0 },
      style: { width: 2600, height: 320 },
      data: { standardId: 'CAR-01', title: 'Área', description: '', nodeType: 'PoolLane', laneId: 'lane_1' }
    };
    const nodes: Node<BpmnNodeData>[] = [lane];

    for (let i = 0; i < 6; i++) {
      const isRightPanelOpen = i > 0;
      const currentCanvasRect = isRightPanelOpen ? openedCanvasRect : closedCanvasRect;
      const currentOverlays = isRightPanelOpen ? openedOverlays : closedOverlays;

      const projected = computeProjectedInsertionArea({
        canvasRect: currentCanvasRect,
        viewport,
        layoutMode: 'desktop',
        isRightPanelOpen,
        viewportHeight: 768,
        overlays: currentOverlays
      });

      const size = estimateNodeSize({ type: 'UserTask' });
      const centerX = Math.round((projected.visibleFlowArea.minX + projected.visibleFlowArea.maxX) / 2 - size.width / 2);
      const centerY = Math.round((projected.visibleFlowArea.minY + projected.visibleFlowArea.maxY) / 2 - size.height / 2);

      const pos = placeNodeWithoutOverlap(
        { x: centerX, y: centerY },
        'UserTask',
        nodes,
        'lane_1',
        undefined,
        projected.visibleFlowArea,
        [],
        projected.uiObstaclesFlow
      );
      nodes.push({
        id: `t_seq_${i}`,
        type: 'UserTask',
        position: pos,
        data: { standardId: `TSK-0${i + 1}`, title: '', description: '', nodeType: 'UserTask', laneId: 'lane_1' }
      });

      // Tras el clic se abre el panel derecho y ProcessCanvas verifica si hace falta panear sin tocar zoom
      const box = { x: pos.x, y: pos.y, width: size.width, height: size.height };
      const pan = computeViewportPanToRevealBox({
        box,
        canvasRect: openedCanvasRect,
        viewport,
        overlays: openedOverlays
      });
      if (pan) {
        expect(pan.zoom).toBe(0.6);
        viewport = pan;
      }

      // Al terminar el frame (panel derecho abierto + posible pan), los 6 nodos quedan 100 % visibles
      const screenLeft = openedCanvasRect.left + viewport.x + box.x * viewport.zoom;
      const screenRight = openedCanvasRect.left + viewport.x + (box.x + box.width) * viewport.zoom;
      const screenTop = openedCanvasRect.top + viewport.y + box.y * viewport.zoom;
      const screenBottom = openedCanvasRect.top + viewport.y + (box.y + box.height) * viewport.zoom;

      expect(viewport.zoom).toBe(0.6);
      expect(screenLeft).toBeGreaterThanOrEqual(openedCanvasRect.left);
      expect(screenRight).toBeLessThanOrEqual(openedCanvasRect.right);
      expect(screenTop).toBeGreaterThanOrEqual(openedOverlays.breadcrumbsRect.bottom);
      expect(screenBottom).toBeLessThanOrEqual(openedCanvasRect.bottom);
      expect(pos.y).toBeGreaterThanOrEqual(0);
      expect(pos.y + size.height).toBeLessThanOrEqual(320);
    }

    expect(findOverlaps(nodes.filter((n) => n.type !== 'PoolLane'), 0)).toEqual([]);
  });

  it('1 (V 03.20.02): computeViewportPanToRevealBox panea suavemente sin alterar el zoom cuando el nodo quedó fuera del área segura o sobre el minimapa', () => {
    const canvasRect = { left: 260, top: 56, right: 845, bottom: 768 }; // con panel derecho ya abierto
    const viewport = { x: 40, y: 120, zoom: 0.6 };

    const insideBox = { x: 100, y: 40, width: 220, height: 130 };
    expect(computeViewportPanToRevealBox({ box: insideBox, canvasRect, viewport })).toBeNull();

    const outsideRightBox = { x: 1100, y: 40, width: 220, height: 130 };
    const panned = computeViewportPanToRevealBox({ box: outsideRightBox, canvasRect, viewport });
    expect(panned).not.toBeNull();
    expect(panned?.zoom).toBe(0.6); // Nunca modifica el zoom actual

    // Al aplicar el nuevo viewport, todo el nodo queda dentro del área visible [280..825]
    const newRightEdge = canvasRect.left + panned!.x + (outsideRightBox.x + outsideRightBox.width) * panned!.zoom;
    const newLeftEdge = canvasRect.left + panned!.x + outsideRightBox.x * panned!.zoom;
    expect(newRightEdge).toBeLessThanOrEqual(825 + 1);
    expect(newLeftEdge).toBeGreaterThanOrEqual(280 - 1);
  });

  it('2 (V 03.20.02): pushToHistory agrupa escritura continua con mismo mergeKey dentro de 1500 ms en un solo paso de Undo y separa cambios de campo o pausas largas', () => {
    const baseNode: Node<BpmnNodeData> = {
      id: 'n1',
      type: 'UserTask',
      position: { x: 100, y: 100 },
      data: { standardId: 'TSK-01', title: 'Inicio', description: '', nodeType: 'UserTask' }
    };

    const s1 = createSnapshot([baseNode], [], [], 'Actualizar título', { mergeKey: 'text:node:n1:title' });
    s1.timestamp = 1000;
    const s2 = createSnapshot(
      [{ ...baseNode, data: { ...baseNode.data, title: 'I' } }],
      [],
      [],
      'Actualizar título',
      { mergeKey: 'text:node:n1:title' }
    );
    s2.timestamp = 1200;
    const s3 = createSnapshot(
      [{ ...baseNode, data: { ...baseNode.data, title: 'In' } }],
      [],
      [],
      'Actualizar título',
      { mergeKey: 'text:node:n1:title' }
    );
    s3.timestamp = 1450;

    let history = pushToHistory([], s1);
    history = pushToHistory(history, s2);
    history = pushToHistory(history, s3);

    // Las 3 pulsaciones consecutivas (< 1500 ms) conservan el snapshot inicial ('Inicio') en 1 único paso
    expect(history).toHaveLength(1);
    expect(history[0].nodes[0].data.title).toBe('Inicio');

    // Al cambiar de campo o superar la ventana de 1500 ms se abre un paso nuevo
    const sOtherField = createSnapshot(
      [{ ...baseNode, data: { ...baseNode.data, title: 'Informe', description: 'D' } }],
      [],
      [],
      'Actualizar descripción',
      { mergeKey: 'text:node:n1:description' }
    );
    sOtherField.timestamp = 1600;
    history = pushToHistory(history, sOtherField);
    expect(history).toHaveLength(2);

    const sAfterPause = createSnapshot(
      [{ ...baseNode, data: { ...baseNode.data, description: 'Desc final' } }],
      [],
      [],
      'Actualizar descripción',
      { mergeKey: 'text:node:n1:description' }
    );
    sAfterPause.timestamp = 4000;
    history = pushToHistory(history, sAfterPause);
    expect(history).toHaveLength(3);
  });

  it('1 (V 03.20.03): SubProcess reserva el margen inferior [+] dentro del carril, evita controles/barra móvil y se mantiene completo a 390 px', () => {
    const lane: Node<BpmnNodeData> = {
      id: 'lane_mobile',
      type: 'PoolLane',
      position: { x: 0, y: 0 },
      style: { width: 1200, height: 220 },
      data: { standardId: 'CAR-01', title: 'Operación', description: '', nodeType: 'PoolLane', laneId: 'lane_mobile' }
    };
    const subSize = estimateNodeSize({ type: 'SubProcess' });
    const subExtraBottom = getNodeBottomClearance('SubProcess');
    expect(subExtraBottom).toBeGreaterThanOrEqual(14);

    // En 390x844 con hoja peek (40 % inferior => y>=506), controles abajo-izq y barra móvil arriba-der
    const canvasRect = { left: 0, top: 56, right: 390, bottom: 844 };
    const viewport = { x: 20, y: 120, zoom: 0.6 };
    const overlays = {
      breadcrumbsRect: { left: 0, top: 56, right: 390, bottom: 96 },
      controlsRect: { left: 10, top: 690, right: 44, bottom: 830 },
      mobileToolbarRect: { left: 334, top: 68, right: 378, bottom: 320 }
    };
    const projected = computeProjectedInsertionArea({
      canvasRect,
      viewport,
      layoutMode: 'mobile',
      isRightPanelOpen: false,
      viewportHeight: 844,
      overlays
    });

    const pos = placeNodeWithoutOverlap(
      { x: 1100, y: 90 }, // cerca del extremo derecho del carril (width 1200)
      'SubProcess',
      [lane],
      'lane_mobile',
      undefined,
      projected.visibleFlowArea,
      [],
      projected.uiObstaclesFlow
    );

    // No sale del extremo derecho (1200 - 12) ni inferior con marcador [+] (220 - 12)
    expect(pos.x + subSize.width).toBeLessThanOrEqual(1200 - 12);
    expect(pos.y + subSize.height + subExtraBottom).toBeLessThanOrEqual(220 - 12);

    // Y computeViewportPanToRevealBox esquiva tanto mobileToolbarRect como controlsRect sin cambiar zoom
    const pan = computeViewportPanToRevealBox({
      box: { x: pos.x, y: pos.y, width: subSize.width, height: subSize.height + subExtraBottom },
      canvasRect,
      viewport,
      overlays: {
        ...overlays,
        obstructions: { bottomTops: [506], rightLefts: [] }
      }
    });
    if (pan) {
      expect(pan.zoom).toBe(0.6);
      const sx = canvasRect.left + pan.x + pos.x * pan.zoom;
      const sy = canvasRect.top + pan.y + pos.y * pan.zoom;
      const sr = sx + subSize.width * pan.zoom;
      const sb = sy + (subSize.height + subExtraBottom) * pan.zoom;
      expect(sx).toBeGreaterThanOrEqual(0);
      expect(sr).toBeLessThanOrEqual(390);
      expect(sy).toBeGreaterThanOrEqual(96);
      expect(sb).toBeLessThanOrEqual(506); // visible incluso antes de cerrar la hoja peek, y obvio al cerrarla
    }
  });
});
