import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { Edge, Node } from '@xyflow/react';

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

import { compareProjects } from '../src/services/projectDiffService';
import { groupProjectsByProcess } from '../src/services/processVersionManager';
import { StorageService } from '../src/services/storageService';
import { useAuthStore } from '../src/store/useAuthStore';
import { useProjectStore } from '../src/store/useProjectStore';
import { VersionDiffReportBody } from '../src/components/diff/VersionDiffModal';
import type { ProcessProjectFile } from '../src/types/project';
import type { BpmnNodeData, SequenceFlowData } from '../src/types/process';

function makeNode(id: string, standardId: string, title: string, laneId = 'lane-1'): Node<BpmnNodeData> {
  return {
    id,
    type: 'UserTask',
    position: { x: 100, y: 100 },
    data: {
      standardId,
      title,
      description: '',
      nodeType: 'UserTask',
      laneId,
      itSystem: '',
      legalFramework: '',
      inputs: [],
      outputs: [],
      operationalRisks: [],
      tags: []
    }
  };
}

function makeEdge(id: string, source: string, target: string, conditionText?: string): Edge<SequenceFlowData> {
  return {
    id,
    source,
    target,
    type: 'sequenceFlow',
    data: { id, source, target, conditionText }
  };
}

function makeBaseProject(): ProcessProjectFile {
  return {
    schemaVersion: '1.0.0',
    projectId: 'proj-a5',
    fileName: 'proc-compras-borrador.json',
    documentControl: {
      documentTitle: 'Compras',
      documentCode: 'PRC-0001',
      version: '1.0',
      authorName: 'Ana',
      organizationUnit: 'Compras',
      processObjective: 'Objetivo',
      createdAt: '2026-12-21T10:00:00.000Z',
      updatedAt: '2026-12-21T10:00:00.000Z',
      status: 'DRAFT',
      revisionHistory: []
    },
    pools: [
      {
        id: 'pool-1',
        name: 'Compras',
        organization: 'Org',
        lanes: [
          { id: 'lane-1', name: 'Compras', role: 'Comprador', system: 'ERP', colorHex: '#3B82F6', order: 0 }
        ]
      }
    ],
    nodes: [
      makeNode('n1', 'TSK-01', 'Recibir pedido', 'lane-1'),
      makeNode('n2', 'TSK-02', 'Evaluar oferta', 'lane-1'),
      makeNode('n3', 'TSK-03', 'Emitir orden', 'lane-1')
    ],
    edges: [
      makeEdge('e1', 'n1', 'n2', 'Completa'),
      makeEdge('e2', 'n2', 'n3')
    ]
  };
}

describe('A5 — Versiones congeladas separadas del borrador y comparador completo', () => {
  it('saveProjectAsNewRevision congela v1.1 sin mover la edición del borrador y bloquea sobrescritura', async () => {
    const savedPayloads: Array<{ fileName?: string; project: ProcessProjectFile }> = [];
    vi.spyOn(StorageService, 'saveProject').mockImplementation(async (proj) => {
      savedPayloads.push({ fileName: proj.fileName, project: JSON.parse(JSON.stringify(proj)) });
      return proj.fileName || 'saved.json';
    });
    vi.spyOn(StorageService, 'listProjectSummaries').mockResolvedValue([]);
    vi.spyOn(StorageService, 'loadProject').mockImplementation(async (fileName) => {
      const match = [...savedPayloads].reverse().find((s) => s.fileName === fileName);
      return match ? JSON.parse(JSON.stringify(match.project)) : null;
    });

    const initialDraft = makeBaseProject();
    useAuthStore.setState({ currentCanvasPermission: 'EDITOR' });
    useProjectStore.setState({ currentProject: initialDraft, hasUnsavedChanges: false });

    const frozenFileName = await useProjectStore.getState().saveProjectAsNewRevision({
      bumpType: 'minor',
      changeDescription: 'Cierre v1.1 antes de refactorizar'
    });

    expect(frozenFileName).toBeTruthy();
    expect(frozenFileName).not.toBe(initialDraft.fileName);

    const frozenSaved = savedPayloads.find((s) => s.fileName === frozenFileName)?.project;
    expect(frozenSaved?.isFrozenVersion).toBe(true);
    expect(frozenSaved?.documentControl.version).toBe('1.1');
    expect(frozenSaved?.nodes).toHaveLength(3);

    // El lienzo continúa sobre el borrador identificado como tal, nunca sobre el archivo congelado
    const activeAfterSave = useProjectStore.getState().currentProject!;
    expect(activeAfterSave.fileName).toBe(initialDraft.fileName);
    expect(activeAfterSave.isWorkingDraft).toBe(true);
    expect(activeAfterSave.isFrozenVersion).toBe(false);

    // Editar el borrador modifica al borrador, jamás a la versión congelada
    useProjectStore.getState().setProjectData({
      ...activeAfterSave,
      nodes: [...activeAfterSave.nodes, makeNode('n4', 'TSK-04', 'Archivar legajo')]
    });
    expect(useProjectStore.getState().currentProject?.nodes).toHaveLength(4);
    expect(frozenSaved?.nodes).toHaveLength(3);

    // Abrir la versión congelada pasa a Solo Lectura e impide mutaciones
    const opened = await useProjectStore.getState().openProject(frozenFileName!);
    expect(opened).toBe(true);
    expect(useAuthStore.getState().currentCanvasPermission).toBe('READ_ONLY');

    const countBeforeRejectedEdit = useProjectStore.getState().currentProject!.nodes.length;
    useProjectStore.getState().setProjectData({
      ...useProjectStore.getState().currentProject!,
      nodes: []
    });
    expect(useProjectStore.getState().currentProject!.nodes).toHaveLength(countBeforeRejectedEdit);

    // groupProjectsByProcess prioriza el borrador ante igual fecha frente a congeladas
    const groups = groupProjectsByProcess([
      {
        fileName: frozenFileName!,
        projectId: 'proj-a5',
        documentTitle: 'Compras',
        documentCode: 'PRC-0001',
        version: '1.1',
        authorName: 'Ana',
        organizationUnit: 'Compras',
        updatedAt: '2026-12-21T12:00:00.000Z',
        nodeCount: 3,
        totalLeadTimeHours: 0,
        totalLeadTimeBusinessDays: 0,
        riskCount: 0,
        checkpointCount: 0,
        isFrozenVersion: true
      },
      {
        fileName: initialDraft.fileName!,
        projectId: 'proj-a5',
        documentTitle: 'Compras',
        documentCode: 'PRC-0001',
        version: '1.1',
        authorName: 'Ana',
        organizationUnit: 'Compras',
        updatedAt: '2026-12-21T12:00:00.000Z',
        nodeCount: 4,
        totalLeadTimeHours: 0,
        totalLeadTimeBusinessDays: 0,
        riskCount: 0,
        checkpointCount: 0,
        isWorkingDraft: true
      }
    ]);
    expect(groups[0].latestVersion.fileName).toBe(initialDraft.fileName);

    vi.restoreAllMocks();
  });

  it('compareProjects y VersionDiffReportBody informan conectores agregados/eliminados, etiquetas modificadas, carriles y RACI', () => {
    const base = makeBaseProject();
    const target: ProcessProjectFile = {
      ...JSON.parse(JSON.stringify(base)),
      pools: [
        {
          id: 'pool-1',
          name: 'Compras',
          organization: 'Org',
          lanes: [
            { id: 'lane-1', name: 'Compras y Abastecimiento', role: 'Comprador', system: 'ERP', colorHex: '#3B82F6', order: 0 },
            { id: 'lane-2', name: 'Calidad', role: 'Inspector', system: 'QMS', colorHex: '#10B981', order: 1 }
          ]
        }
      ],
      edges: [
        makeEdge('e1', 'n1', 'n2', 'Validada'), // etiqueta modificada: Completa -> Validada
        makeEdge('e3', 'n1', 'n3', 'Urgente') // e2 eliminado, e3 agregado
      ],
      raciOverrides: {
        n1: { 'lane-2': 'C' }
      }
    };

    const diff = compareProjects(base, target);

    expect(diff.summary.addedEdgesCount).toBe(1);
    expect(diff.summary.removedEdgesCount).toBe(1);
    expect(diff.summary.modifiedEdgesCount).toBe(1);
    expect(diff.edgeDiffs.find((e) => e.edgeId === 'e1')?.changes?.[0]).toEqual({
      field: 'Etiqueta',
      oldValue: 'Completa',
      newValue: 'Validada'
    });

    expect(diff.summary.addedLanesCount).toBe(1);
    expect(diff.summary.modifiedLanesCount).toBe(1);
    expect(diff.raciDiffs.some((r) => r.taskId === 'n1' && r.laneId === 'lane-2' && r.newRole === 'C')).toBe(true);
    expect(diff.summary.hasChanges).toBe(true);

    const html = renderToStaticMarkup(
      React.createElement(VersionDiffReportBody, { diffResult: diff, isLoading: false })
    );
    expect(html).toContain('Conectores y Etiquetas');
    expect(html).toContain('Carriles / Áreas');
    expect(html).toContain('Matriz RACI');
    expect(html).toContain('Completa');
    expect(html).toContain('Validada');
    expect(html).toContain('Calidad');
  });
});
