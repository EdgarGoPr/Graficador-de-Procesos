import { describe, expect, it } from 'vitest';
import type { Node } from '@xyflow/react';
import type { BpmnNodeData } from '../src/types/process';
import {
  canOpenSharedSubProcess,
  countSharedSubProcessNodes,
  resolveSharedGraphForPath
} from '../src/utils/sharedSubProcess';

function makeNode(
  id: string,
  nodeType: BpmnNodeData['nodeType'],
  title: string,
  extraData: Partial<BpmnNodeData> = {}
): Node<BpmnNodeData> {
  return {
    id,
    type: nodeType,
    position: { x: 0, y: 0 },
    data: {
      standardId: id.toUpperCase(),
      title,
      description: '',
      nodeType,
      laneId: 'lane-1',
      itSystem: '',
      legalFramework: '',
      inputs: [],
      outputs: [],
      operationalRisks: [],
      tags: [],
      ...extraData
    }
  };
}

describe('Navegación de subprocesos en vista pública compartida (PST-202)', () => {
  const leafTask = makeNode('n-leaf', 'UserTask', 'Ejecutar control final');
  const subLevel2 = makeNode('sub-2', 'SubProcess', 'Subproceso Nivel 2', {
    subProcessCanvas: {
      nodes: [leafTask],
      edges: []
    }
  });
  const laneNode = makeNode('car-sub-1', 'PoolLane', 'Carril interno');
  const subLevel1 = makeNode('sub-1', 'SubProcess', 'Subproceso Nivel 1', {
    subProcessCanvas: {
      nodes: [laneNode, subLevel2, makeNode('fin-sub-1', 'EndEvent', 'Fin Nivel 1')],
      edges: [
        {
          id: 'e-sub1',
          source: 'sub-2',
          target: 'fin-sub-1',
          type: 'sequenceFlow',
          data: { id: 'e-sub1', source: 'sub-2', target: 'fin-sub-1' }
        }
      ]
    }
  });
  const subCompressed = makeNode('sub-comp', 'SubProcess', 'Subproceso Comprimido', {
    compressedSnapshot: {
      nodes: [
        {
          id: 'cmp-1',
          type: 'UserTask',
          relativeX: 120,
          relativeY: 80,
          width: 240,
          height: 110,
          data: makeNode('cmp-1', 'UserTask', 'Actividad comprimida').data
        }
      ],
      internalEdges: [
        {
          id: 'e-cmp',
          source: 'cmp-1',
          target: 'cmp-1',
          data: { id: 'e-cmp', source: 'cmp-1', target: 'cmp-1' }
        }
      ]
    }
  });
  const subEmptyExternal = makeNode('sub-ext', 'SubProcess', 'Solo referencia externa', {
    hasExternalSubProcessRef: true
  });

  const project = {
    nodes: [subLevel1, subCompressed, subEmptyExternal],
    edges: []
  };

  it('detecta cuándo un subproceso tiene diagrama interno navegable y cuenta elementos excluyendo carriles', () => {
    expect(canOpenSharedSubProcess(subLevel1)).toBe(true);
    expect(canOpenSharedSubProcess(subCompressed)).toBe(true);
    expect(canOpenSharedSubProcess(subEmptyExternal)).toBe(false);
    expect(canOpenSharedSubProcess(leafTask)).toBe(false);

    expect(countSharedSubProcessNodes(subLevel1)).toBe(2);
    expect(countSharedSubProcessNodes(subCompressed)).toBe(1);
    expect(countSharedSubProcessNodes(subEmptyExternal)).toBe(0);
  });

  it('resuelve grafos en raíz, subnivel 1, subnivel 2 y retorno por breadcrumb', () => {
    const rootGraph = resolveSharedGraphForPath(project, []);
    expect(rootGraph.nodes.map((n) => n.id)).toEqual(['sub-1', 'sub-comp', 'sub-ext']);

    const level1Graph = resolveSharedGraphForPath(project, [
      { id: 'sub-1', standardId: 'SUB-1', title: 'Subproceso Nivel 1' }
    ]);
    expect(level1Graph.nodes.map((n) => n.id)).toEqual(['car-sub-1', 'sub-2', 'fin-sub-1']);
    expect(level1Graph.edges).toHaveLength(1);

    const level2Graph = resolveSharedGraphForPath(project, [
      { id: 'sub-1', standardId: 'SUB-1', title: 'Subproceso Nivel 1' },
      { id: 'sub-2', standardId: 'SUB-2', title: 'Subproceso Nivel 2' }
    ]);
    expect(level2Graph.nodes.map((n) => n.id)).toEqual(['n-leaf']);
  });

  it('soporta subprocesos en formato compressedSnapshot y resiste rutas inválidas sin romper', () => {
    const compGraph = resolveSharedGraphForPath(project, [
      { id: 'sub-comp', standardId: 'SUB-COMP', title: 'Subproceso Comprimido' }
    ]);
    expect(compGraph.nodes).toHaveLength(1);
    expect(compGraph.nodes[0].position).toEqual({ x: 120, y: 80 });
    expect(compGraph.nodes[0].style).toEqual({ width: 240, height: 110 });
    expect(compGraph.edges).toHaveLength(1);

    const fallbackGraph = resolveSharedGraphForPath(project, [
      { id: 'no-existe', standardId: 'X', title: 'X' }
    ]);
    expect(fallbackGraph.nodes.map((n) => n.id)).toEqual(['sub-1', 'sub-comp', 'sub-ext']);
  });
});
