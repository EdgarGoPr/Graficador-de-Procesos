import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { applyNodeChanges, type Edge, type Node } from '@xyflow/react';
import { adoptUserNodes } from '@xyflow/system';
import { prepareGraphForExport } from '../src/utils/exportGraph';
import { getHierarchyLevel, sortNodesByHierarchy } from '../src/utils/flowHierarchy';
import { buildDiagramFromText } from '../src/services/textToBpmn';

const node = (id: string, type: string, extra: Partial<Node> = {}): Node => ({
  id,
  type,
  position: { x: 0, y: 0 },
  data: {},
  ...extra
});
const edge = (id: string, source: string, target: string, extra: Partial<Edge> = {}): Edge => ({ id, source, target, ...extra });

describe('flowHierarchy (PST-117)', () => {
  it('apila carriles al fondo y eventos al frente, en orden estable', () => {
    const sorted = sortNodesByHierarchy([
      node('e1', 'StartEvent'),
      node('t1', 'UserTask'),
      node('l1', 'PoolLane'),
      node('g1', 'ExclusiveGateway'),
      node('s1', 'SubProcess'),
      node('t2', 'ServiceTask')
    ]);
    expect(sorted.map((n) => n.id)).toEqual(['l1', 's1', 't1', 't2', 'g1', 'e1']);
    expect(getHierarchyLevel(undefined)).toBe(2);
  });
});

describe('prepareGraphForExport (PST-117)', () => {
  const nodes = [
    node('lane', 'PoolLane'),
    node('t1', 'UserTask', { selected: true }),
    node('t2', 'UserTask'),
    node('note', 'StickyNote'),
    node('inNote', 'UserTask', { parentId: 'note' }),
    node('hidden', 'UserTask', { hidden: true })
  ];
  const edges = [
    edge('a', 't1', 't2', { selected: true }),
    edge('assoc', 'note', 't2', { data: { isAssociation: true } }),
    edge('toHidden', 't2', 'hidden')
  ];

  it('excluye las notas adhesivas, sus hijos y sus asociaciones', () => {
    const out = prepareGraphForExport(nodes, edges);
    expect(out.nodes.map((n) => n.id)).toEqual(['lane', 't1', 't2']);
    expect(out.edges.map((e) => e.id)).toEqual(['a']);
  });

  it('deja todo sin seleccionar y no interactivo, sin modificar la entrada', () => {
    const out = prepareGraphForExport(nodes, edges);
    for (const n of out.nodes) {
      expect(n.selected).toBe(false);
      expect(n.draggable).toBe(false);
      expect(n.selectable).toBe(false);
      expect(n.connectable).toBe(false);
    }
    expect(out.edges[0].selected).toBe(false);
    expect(out.edges[0].type).toBe('sequenceFlow');
    expect(nodes[1].selected).toBe(true);
    expect(edges[0].selected).toBe(true);
  });

  it('excluye hijos de nodos hidden, limpia measured previo y parentId huérfanos (PST-142 / PST-143)', () => {
    const dirtyNodes: Node[] = [
      node('hiddenLane', 'PoolLane', { hidden: true }),
      node('childOfHidden', 'UserTask', { parentId: 'hiddenLane' }),
      node('orphanTask', 'UserTask', { parentId: 'missing-parent-id', measured: { width: 210, height: 120 } }),
      node('validTask', 'UserTask', { measured: { width: 210, height: 120 } })
    ];
    const dirtyEdges: Edge[] = [
      edge('e1', 'childOfHidden', 'validTask'),
      edge('e2', 'orphanTask', 'validTask')
    ];

    const out = prepareGraphForExport(dirtyNodes, dirtyEdges);
    expect(out.nodes.map((n) => n.id)).toEqual(['orphanTask', 'validTask']);
    expect(out.nodes[0].parentId).toBeUndefined();
    expect(out.nodes[0].measured).toBeUndefined();
    expect(out.nodes[1].measured).toBeUndefined();
    expect(out.edges.map((e) => e.id)).toEqual(['e2']);
  });

  it('inicializa nodos sin measured cuando se aplican cambios dimensions (modo defaultNodes en ExportStage, PST-142)', () => {
    const unmeasured = prepareGraphForExport(
      [node('t1', 'UserTask'), node('t2', 'EndEvent')],
      [edge('e1', 't1', 't2')]
    ).nodes;

    const lookup = new Map();
    const parents = new Map();
    const initial = adoptUserNodes(unmeasured, lookup, parents, { checkEquality: true });
    expect(initial.nodesInitialized).toBe(false);

    // Simula triggerNodeChanges cuando hasDefaultNodes=true (defaultNodes/defaultEdges en ExportStage)
    const afterResize = applyNodeChanges(
      [
        { id: 't1', type: 'dimensions', dimensions: { width: 210, height: 120 } },
        { id: 't2', type: 'dimensions', dimensions: { width: 96, height: 96 } }
      ],
      unmeasured
    );
    const updated = adoptUserNodes(afterResize, lookup, parents, { checkEquality: true });
    expect(updated.nodesInitialized).toBe(true);

    const stageSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/export/ExportStage.tsx'),
      'utf8'
    );
    expect(stageSource).toContain('defaultNodes={nodes}');
    expect(stageSource).toContain('defaultEdges={edges}');
  });

  it('normaliza aristas smartStep heredadas a sequenceFlow y EDGE_TYPES soporta smartStep (PST-144)', () => {
    const legacyOut = prepareGraphForExport(
      [node('n1', 'UserTask'), node('n2', 'ExclusiveGateway')],
      [edge('e_smart', 'n1', 'n2', { type: 'smartStep' })]
    );
    expect(legacyOut.edges[0].type).toBe('sequenceFlow');

    const flowTypesSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/canvas/flowTypes.ts'),
      'utf8'
    );
    expect(flowTypesSource).toContain('smartStep: SequenceFlowEdge');

    const presentationSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/presentation/ProcessPresentationModal.tsx'),
      'utf8'
    );
    expect(presentationSource).toContain('smartStep: SequenceFlowEdge');

    const built = buildDiagramFromText('1. Inicio: Solicitud.\n2. Analista revisa.\n3. Fin: Listo.');
    expect(built).not.toBeNull();
    expect(built!.edges.length).toBeGreaterThan(0);
    expect(built!.edges.every((e) => e.type === 'sequenceFlow')).toBe(true);
  });
});
