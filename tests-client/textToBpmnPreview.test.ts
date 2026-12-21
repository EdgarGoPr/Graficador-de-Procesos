import { describe, expect, it, vi } from 'vitest';

// El servicio de catálogos arrastra el store de UI (usa localStorage); acá no hace falta.
vi.mock('../src/services/masterCatalogsService', () => ({
  MasterCatalogsService: { getCatalogsSync: () => ({ roles: [] }) }
}));
import {
  buildDiagramFromText,
  draftToDiagram,
  lintDraft,
  mergeLanes,
  parseToDraft,
  removeDraftStep,
  renameDraftNodeTitle,
  renameLane,
  setNodeLane,
  type DraftDiagram
} from '../src/services/textToBpmn';
import { applyGeneratedDiagram } from '../src/services/autoLayoutAndGeneratorService';
import { findOverlaps, NODE_MARGIN } from '../src/utils/layoutGeometry';
import type { ProcessProjectFile } from '../src/types/project';
import { CASE_1, CASE_2 } from './fixtures/textToBpmnCases';

const emptyProject = (): ProcessProjectFile => {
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
    pools: [{ id: 'pool_1', name: 'Prueba', organization: 'Calidad', lanes: [] }],
    nodes: [],
    edges: []
  };
};

const work = (p: ProcessProjectFile) => p.nodes.filter((n) => n.type !== 'PoolLane' && n.type !== 'StickyNote');

function draftFrom(text: string): DraftDiagram {
  const d = parseToDraft(text, []);
  if (!d) throw new Error('sin borrador');
  return d;
}

describe('Texto a BPMN · validación (lintDraft)', () => {
  it('los 3 casos no generan advertencias estructurales', () => {
    [CASE_1, CASE_2].forEach((c) => {
      const { warnings } = lintDraft(draftFrom(c.text));
      expect(warnings.filter((w) => !['LANES_MERGED', 'LANE_REMOVED'].includes(w.code))).toEqual([]);
    });
  });

  it('fusiona carriles alias y quita carriles vacíos', () => {
    const base: DraftDiagram = {
      lanes: [
        { key: 'a', name: 'Mesa de Entradas' },
        { key: 'b', name: 'Mesa de entradas' },
        { key: 'c', name: 'Tesorería' }
      ],
      nodes: [
        { id: 'INI_1', type: 'StartEvent', title: 'Inicio', description: '', laneKey: 'a', laneInferred: false, stepNumber: 1 },
        { id: 'TSK_1', type: 'UserTask', title: 'Recibir', description: '', laneKey: 'b', laneInferred: false, stepNumber: 1 },
        { id: 'FIN_1', type: 'EndEvent', title: 'Fin', description: '', laneKey: 'a', laneInferred: false, stepNumber: 2 }
      ],
      edges: [
        { source: 'INI_1', target: 'TSK_1' },
        { source: 'TSK_1', target: 'FIN_1' }
      ],
      warnings: []
    };
    const { draft, warnings } = lintDraft(base);
    expect(draft.lanes.map((l) => l.name)).toEqual(['Mesa de Entradas']);
    expect(draft.nodes.every((n) => n.laneKey === 'a')).toBe(true);
    expect(warnings.map((w) => w.code).sort()).toEqual(['LANES_MERGED', 'LANE_REMOVED']);
  });

  it('detecta falta de inicio, huérfanos, fin inalcanzable y decisiones incompletas', () => {
    const base: DraftDiagram = {
      lanes: [{ key: 'a', name: 'Área' }],
      nodes: [
        { id: 'TSK_1', type: 'UserTask', title: 'Uno', description: '', laneKey: 'a', laneInferred: false, stepNumber: 1 },
        { id: 'GTW_1', type: 'ExclusiveGateway', title: '¿Ok?', description: '', laneKey: 'a', laneInferred: false, stepNumber: 2 },
        { id: 'TSK_2', type: 'UserTask', title: 'Dos', description: '', laneKey: 'a', laneInferred: false, stepNumber: 3 },
        { id: 'TSK_3', type: 'UserTask', title: 'Suelta', description: '', laneKey: 'a', laneInferred: false, stepNumber: 4 },
        { id: 'FIN_1', type: 'EndEvent', title: 'Fin', description: '', laneKey: 'a', laneInferred: false, stepNumber: 5 }
      ],
      edges: [
        { source: 'TSK_1', target: 'GTW_1' },
        { source: 'GTW_1', target: 'TSK_2' },
        { source: 'TSK_2', target: 'TSK_1' }
      ],
      warnings: []
    };
    const codes = lintDraft(base).warnings.map((w) => w.code);
    expect(codes).toContain('START_MISSING');
    expect(codes).toContain('ORPHAN_NODE');
    expect(codes).toContain('END_UNREACHABLE');
    expect(codes).toContain('XOR_FEW_OUTPUTS');
  });

  it('las ediciones de la vista previa devuelven copias y se reflejan en el diagrama', () => {
    const d = lintDraft(draftFrom(CASE_2.text)).draft;
    const [first, second] = d.lanes;
    const renamed = renameLane(d, first.key, '  Área Renombrada ');
    expect(renamed.lanes[0].name).toBe('Área Renombrada');
    expect(d.lanes[0].name).toBe(first.name);
    expect(renameLane(d, first.key, '   ')).toBe(d);

    const merged = mergeLanes(d, second.key, first.key);
    expect(merged.lanes).toHaveLength(d.lanes.length - 1);
    expect(merged.nodes.some((n) => n.laneKey === second.key)).toBe(false);

    const task = d.nodes.find((n) => n.type === 'UserTask')!;
    const moved = setNodeLane({ ...d, warnings: [{ code: 'ROLE_INFERRED', message: 'x', nodeId: task.id }] }, task.id, second.key);
    expect(moved.nodes.find((n) => n.id === task.id)!.laneKey).toBe(second.key);
    expect(moved.warnings).toEqual([]);

    const built = draftToDiagram(renamed);
    expect(built.lanes.map((l) => l.name)).toContain('Área Renombrada');
  });
});

describe('Texto a BPMN · aplicar al proyecto', () => {
  it('Reemplazar deja sólo el diagrama nuevo', () => {
    const built = buildDiagramFromText(CASE_2.text)!;
    const first = applyGeneratedDiagram(emptyProject(), buildDiagramFromText(CASE_1.text)!, 'replace', 'Nuevo');
    const replaced = applyGeneratedDiagram(first, built, 'replace');
    expect(work(replaced)).toHaveLength(built.nodes.length);
    expect(replaced.edges).toHaveLength(built.edges.length);
    expect(replaced.documentControl.documentTitle).toBe('Nuevo');
  });

  it('Agregar sobre un lienzo vacío equivale a reemplazar', () => {
    const built = buildDiagramFromText(CASE_2.text)!;
    const res = applyGeneratedDiagram(emptyProject(), built, 'append');
    expect(work(res)).toHaveLength(built.nodes.length);
  });

  it('Agregar conserva lo existente, reutiliza carriles y no superpone', () => {
    const base = applyGeneratedDiagram(emptyProject(), buildDiagramFromText(CASE_1.text)!, 'replace');
    const frag = buildDiagramFromText(CASE_1.text)!;
    const res = applyGeneratedDiagram(base, frag, 'append');

    // Lo existente no se mueve en X y conserva sus ids
    work(base).forEach((n) => {
      const same = res.nodes.find((m) => m.id === n.id)!;
      expect(same).toBeDefined();
      expect(same.position.x).toBe(n.position.x);
    });

    // Mismo texto → mismos carriles, sin duplicados
    expect(res.pools[0].lanes.map((l) => l.name)).toEqual(base.pools[0].lanes.map((l) => l.name));

    // Ids y códigos únicos
    const ids = res.nodes.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    const codes = work(res).map((n) => n.data.standardId);
    expect(new Set(codes).size).toBe(codes.length);
    expect(new Set(res.edges.map((e) => e.id)).size).toBe(res.edges.length);
    res.edges.forEach((e) => {
      expect(ids).toContain(e.source);
      expect(ids).toContain(e.target);
    });

    // El fragmento queda a la derecha y sin superposiciones
    const maxOld = Math.max(...work(base).map((n) => n.position.x));
    const added = work(res).filter((n) => !base.nodes.some((b) => b.id === n.id));
    expect(added).toHaveLength(frag.nodes.length);
    added.forEach((n) => expect(n.position.x).toBeGreaterThan(maxOld));
    expect(findOverlaps(work(res), NODE_MARGIN)).toEqual([]);

    // Cada nodo agregado queda dentro de la franja de su carril
    added.forEach((n) => {
      const lane = res.nodes.find((l) => l.type === 'PoolLane' && l.data.laneId === n.data.laneId)!;
      expect(n.position.y).toBeGreaterThanOrEqual(lane.position.y);
      expect(n.position.y).toBeLessThan(lane.position.y + Number(lane.style?.height));
    });
  });

  it('Agregar sobre un lienzo sin franjas de carril no mueve nada de lo existente', () => {
    const laidOut = applyGeneratedDiagram(emptyProject(), buildDiagramFromText(CASE_1.text)!, 'replace');
    const base = { ...laidOut, nodes: laidOut.nodes.filter((n) => n.type !== 'PoolLane') };
    const res = applyGeneratedDiagram(base, buildDiagramFromText(CASE_2.text)!, 'append');
    base.nodes.forEach((n) => expect(res.nodes.find((m) => m.id === n.id)!.position).toEqual(n.position));
    expect(res.nodes.some((n) => n.type === 'PoolLane')).toBe(false);
    expect(findOverlaps(work(res), NODE_MARGIN)).toEqual([]);
  });

  it('Agregar con carriles nuevos los ubica al final', () => {
    const base = applyGeneratedDiagram(emptyProject(), buildDiagramFromText(CASE_2.text)!, 'replace');
    const res = applyGeneratedDiagram(base, buildDiagramFromText(CASE_1.text)!, 'append');
    const before = base.pools[0].lanes.map((l) => l.name);
    const after = res.pools[0].lanes.map((l) => l.name);
    expect(after.slice(0, before.length)).toEqual(before);
    expect(after.length).toBeGreaterThan(before.length);
    expect(findOverlaps(work(res), NODE_MARGIN)).toEqual([]);
    const laneNodes = res.nodes.filter((n) => n.type === 'PoolLane');
    expect(laneNodes).toHaveLength(after.length);
  });

  it('C7 · vista previa permite editar título y quitar un paso manteniendo la continuidad del flujo', () => {
    const rawDraft = draftFrom(['1. Compras recibe solicitud.', '2. Compras analiza monto.', '3. Compras archiva solicitud.'].join('\n'));
    const tasks = rawDraft.nodes.filter((n) => n.type === 'UserTask' || n.type === 'QualityCheckpointEvent');
    expect(tasks.length).toBeGreaterThanOrEqual(2);

    const renamed = renameDraftNodeTitle(rawDraft, tasks[0].id, '  Recibir solicitud validada  ');
    expect(renamed.nodes.find((n) => n.id === tasks[0].id)?.title).toBe('Recibir solicitud validada');

    // Quitar el segundo paso conecta el primero directo con el paso siguiente (sin huérfanos)
    const removed = removeDraftStep(renamed, tasks[1].id);
    expect(removed.nodes.some((n) => n.id === tasks[1].id)).toBe(false);
    const afterLint = lintDraft(removed);
    expect(afterLint.warnings.filter((w) => w.code === 'ORPHAN_NODE' || w.code === 'END_UNREACHABLE')).toEqual([]);
    expect(removed.edges.some((e) => e.source === tasks[0].id)).toBe(true);
  });
});
