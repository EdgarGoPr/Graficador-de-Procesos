import { describe, expect, it } from 'vitest';
import type { Edge, Node } from '@xyflow/react';
import { createBridgedSequenceEdge, findSingleBridgeCandidate } from '../src/utils/flowStitching';
import type { BpmnNodeData, SequenceFlowData } from '../src/types/process';

function node(id: string, type: Node<BpmnNodeData>['type'], standardId: string): Node<BpmnNodeData> {
  return {
    id,
    type,
    position: { x: 0, y: 0 },
    data: {
      standardId,
      title: standardId,
      description: '',
      nodeType: type as BpmnNodeData['nodeType'],
      laneId: 'l1',
      itSystem: '',
      legalFramework: '',
      inputs: [],
      outputs: [],
      operationalRisks: [],
      tags: []
    }
  };
}

function edge(source: string, target: string): Edge<SequenceFlowData> {
  return { id: `e_${source}_${target}`, source, target, type: 'sequenceFlow', data: { id: `e_${source}_${target}`, source, target } };
}

describe('U4 — Unir anterior con siguiente al eliminar una tarea secuencial', () => {
  it('detecta puente cuando el nodo eliminado tiene exactamente 1 entrada y 1 salida', () => {
    const n1 = node('a', 'StartEvent', 'INI-01');
    const n2 = node('b', 'UserTask', 'TSK-01');
    const n3 = node('c', 'UserTask', 'TSK-02');
    const candidate = findSingleBridgeCandidate([n1, n3], [edge('a', 'b'), edge('b', 'c')], n2);
    expect(candidate).toEqual({
      sourceId: 'a',
      targetId: 'c',
      sourceLabel: 'INI-01',
      targetLabel: 'TSK-02'
    });

    const stitched = createBridgedSequenceEdge(candidate!.sourceId, candidate!.targetId);
    expect(stitched.source).toBe('a');
    expect(stitched.target).toBe('c');
  });

  it('no ofrece puente si el nodo tiene múltiples salidas o ya existe conexión directa', () => {
    const n1 = node('a', 'UserTask', 'TSK-01');
    const n2 = node('b', 'ExclusiveGateway', 'GTW-01');
    const n3 = node('c', 'UserTask', 'TSK-02');
    const n4 = node('d', 'UserTask', 'TSK-03');
    expect(findSingleBridgeCandidate([n1, n3, n4], [edge('a', 'b'), edge('b', 'c'), edge('b', 'd')], n2)).toBeNull();
  });
});
