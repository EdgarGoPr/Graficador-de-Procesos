import { describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { Edge, Node } from '@xyflow/react';

vi.mock('../src/services/masterCatalogsService', () => ({
  MasterCatalogsService: { getCatalogsSync: () => ({ roles: [] }) }
}));

import { applyGeneratedDiagram, calculateProcessReadinessScore } from '../src/services/autoLayoutAndGeneratorService';
import { runQualityAudit } from '../src/services/qualityLinter';
import { buildDiagramFromText } from '../src/services/textToBpmn';
import type { BpmnNodeData, SequenceFlowData } from '../src/types/process';
import type { ProcessProjectFile } from '../src/types/project';
import { ALL_CASES } from './fixtures/textToBpmnCases';

function project(nodes: Node<BpmnNodeData>[], edges: Edge<SequenceFlowData>[]): ProcessProjectFile {
  const now = '2026-12-03T00:00:00.000Z';
  return {
    schemaVersion: '1.0.0',
    documentControl: {
      documentTitle: 'Prueba',
      documentCode: 'PRC-0001',
      version: 'v1.0',
      authorName: 'Analista',
      organizationUnit: 'Calidad',
      processObjective: 'Objetivo',
      createdAt: now,
      updatedAt: now,
      status: 'DRAFT',
      legalNormativeBasis: [],
      revisionHistory: []
    },
    pools: [{ id: 'pool_1', name: 'Prueba', organization: 'Calidad', lanes: [{ id: 'l1', name: 'Área', role: 'Área', system: '', colorHex: '#000', order: 0 }] }],
    nodes,
    edges
  };
}

const node = (id: string, type: string, title = id): Node<BpmnNodeData> =>
  ({
    id,
    type,
    position: { x: 0, y: 0 },
    data: { standardId: id, title, description: 'Descripción del paso', nodeType: type, laneId: 'l1', laneName: 'Área', roleName: 'Área', inputs: [], outputs: [], operationalRisks: [], tags: [] }
  }) as unknown as Node<BpmnNodeData>;
const edge = (source: string, target: string, label?: string): Edge<SequenceFlowData> =>
  ({ id: `${source}-${target}`, source, target, data: { id: `${source}-${target}`, source, target, conditionText: label } }) as unknown as Edge<SequenceFlowData>;

const codes = (p: ProcessProjectFile) => runQualityAudit(p.nodes, p.edges, p.pools).issues.map((i) => i.code);

describe('Auditor · ERR-TOP-005 (bucle sin salida)', () => {
  it('marca una sola vez un ciclo del que no se llega a ningún fin', () => {
    const p = project(
      [node('S', 'StartEvent'), node('G', 'ExclusiveGateway', '¿Ok?'), node('A', 'UserTask', 'Revisar'), node('B', 'UserTask', 'Corregir'), node('E', 'EndEvent')],
      [edge('S', 'G'), edge('G', 'E', 'Sí'), edge('G', 'A', 'No'), edge('A', 'B'), edge('B', 'A')]
    );
    const issues = runQualityAudit(p.nodes, p.edges, p.pools).issues.filter((i) => i.code === 'ERR-TOP-005');
    expect(issues).toHaveLength(1);
    expect(issues[0].severity).toBe('CRITICAL');
    expect(issues[0].description).toContain('Revisar');
    expect(issues[0].description).toContain('Corregir');
  });

  it('un bucle con salida no se marca', () => {
    const p = project(
      [node('S', 'StartEvent'), node('A', 'UserTask'), node('G', 'ExclusiveGateway', '¿Ok?'), node('E', 'EndEvent')],
      [edge('S', 'A'), edge('A', 'G'), edge('G', 'A', 'No'), edge('G', 'E', 'Sí')]
    );
    expect(codes(p)).not.toContain('ERR-TOP-005');
  });

  it('una rama muerta se informa como ERR-TOP-004 y no se duplica como ERR-TOP-005', () => {
    const p = project([node('S', 'StartEvent'), node('A', 'UserTask'), node('E', 'EndEvent')], [edge('S', 'A'), edge('S', 'E')]);
    const c = codes(p);
    expect(c).toContain('ERR-TOP-004');
    expect(c).not.toContain('ERR-TOP-005');
  });

  it('los proyectos de ejemplo no tienen falsos positivos', () => {
    const dir = path.resolve(__dirname, '../src/data/defaultProjects');
    fs.readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .forEach((f) => {
        const p = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as ProcessProjectFile;
        expect({ f, c: codes(p).filter((c) => c === 'ERR-TOP-005') }).toEqual({ f, c: [] });
      });
  });
});

describe('Salud PDF refleja el Auditor (8 controles)', () => {
  it('los diagramas generados de los 3 casos llegan al 100 %', () => {
    ALL_CASES.forEach((c) => {
      const p = applyGeneratedDiagram(project([], []), buildDiagramFromText(c.text)!, 'replace');
      const r = calculateProcessReadinessScore(p);
      expect(r.totalChecks).toBe(8);
      expect(r.missingTips).toEqual([]);
      expect(r.scorePercentage).toBe(100);
    });
  });

  it('con un error crítico el puntaje queda topeado en 60 % y la primera sugerencia lo nombra', () => {
    const p = project(
      [node('S', 'StartEvent'), node('A', 'UserTask', 'Revisar'), node('B', 'UserTask', 'Corregir'), node('G', 'ExclusiveGateway', '¿Ok?'), node('E', 'EndEvent')],
      [edge('S', 'G'), edge('G', 'E', 'Sí'), edge('G', 'A', 'No'), edge('A', 'B'), edge('B', 'A')]
    );
    const r = calculateProcessReadinessScore(p);
    expect(r.scorePercentage).toBeLessThanOrEqual(60);
    expect(r.missingTips[0]).toMatch(/^Corrige en el Auditor: Bucle sin salida/);
  });

  it('una decisión sin etiquetas descuenta el control estructural', () => {
    const p = project(
      [node('S', 'StartEvent'), node('G', 'ExclusiveGateway', '¿Ok?'), node('A', 'UserTask'), node('B', 'UserTask'), node('E', 'EndEvent')],
      [edge('S', 'G'), edge('G', 'A'), edge('G', 'B'), edge('A', 'E'), edge('B', 'E')]
    );
    const r = calculateProcessReadinessScore(p);
    expect(r.passedChecks).toBe(7);
    expect(r.scorePercentage).toBe(88);
    expect(r.missingTips[0]).toMatch(/^Revisa en el Auditor: Compuerta XOR sin Etiquetas/);
  });

  it('sin proyecto devuelve 0 de 8', () => {
    expect(calculateProcessReadinessScore(null)).toEqual({ scorePercentage: 0, passedChecks: 0, totalChecks: 8, missingTips: [] });
  });
});
