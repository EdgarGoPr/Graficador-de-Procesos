import { describe, expect, it } from 'vitest';
import type { Edge, Node } from '@xyflow/react';
import { prepareGraphForExport } from '../src/utils/exportGraph';
import { getHierarchyLevel, sortNodesByHierarchy } from '../src/utils/flowHierarchy';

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
});
