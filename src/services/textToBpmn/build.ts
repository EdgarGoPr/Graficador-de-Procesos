/**
 * Conversión del diagrama intermedio al formato del proyecto (PST-123).
 * Mismo esquema de siempre: LaneDefinition, Node<BpmnNodeData> y Edge<SequenceFlowData>.
 */
import type { Edge, Node } from '@xyflow/react';
import type { BpmnNodeData, LaneDefinition, SequenceFlowData } from '../../types/process';
import type { DraftDiagram } from './flow';
import { fold } from './lexicon';

export interface TextToBpmnResult {
  lanes: LaneDefinition[];
  nodes: Node<BpmnNodeData>[];
  edges: Edge<SequenceFlowData>[];
}

const LANE_COLORS = ['#0284C7', '#10B981', '#8B5CF6', '#F59E0B', '#EC4899', '#06B6D4', '#EF4444', '#84CC16'];
const FLOW_COLOR = '#38BDF8';
const LOOP_COLOR = '#F59E0B';

export function draftToDiagram(draft: DraftDiagram): TextToBpmnResult {
  const laneByKey = new Map<string, LaneDefinition>();
  const lanes: LaneDefinition[] = draft.lanes.map((l, order) => {
    const cat = l.catalog;
    const exactOrgMatch = Boolean(
      cat?.orgChartId &&
        cat?.orgNodeId &&
        fold(l.name) === fold(cat.orgNodeName || cat.organizationUnit || '')
    );
    const lane: LaneDefinition = {
      id: `lane_gen_${order + 1}`,
      name: l.name,
      role: l.catalog?.name || l.name,
      system: l.catalog?.defaultSystem || '',
      colorHex: l.catalog?.colorHex || LANE_COLORS[order % LANE_COLORS.length],
      order,
      ...(exactOrgMatch
        ? {
            orgChartId: cat!.orgChartId,
            orgNodeId: cat!.orgNodeId,
            orgNodeCode: cat!.orgNodeCode,
            orgNodeName: cat!.orgNodeName || l.name
          }
        : {})
    };
    laneByKey.set(l.key, lane);
    return lane;
  });

  const nodes: Node<BpmnNodeData>[] = draft.nodes.map((n) => {
    const lane = laneByKey.get(n.laneKey || '') || lanes[0];
    const draftLane = draft.lanes.find((l) => l.key === n.laneKey);
    const standardId = n.id.replace(/^node_gen_/, '').replace('_', '-').toUpperCase();
    const data: BpmnNodeData = {
      standardId,
      title: n.title,
      description: n.description,
      nodeType: n.type,
      laneId: lane.id,
      laneName: lane.name,
      roleName: lane.role,
      // Responsable solo si hay coincidencia real con el catálogo; herramienta solo si el texto la nombra.
      responsible: draftLane?.catalog?.name || '',
      itSystem: n.tool || '',
      legalFramework: '',
      ...(n.sla ? { slaDuration: n.sla } : {}),
      inputs: [],
      outputs: [],
      operationalRisks: [],
      tags: []
    };
    return { id: n.id, type: n.type, position: { x: 0, y: 0 }, data };
  });

  const seen = new Map<string, number>();
  const edges: Edge<SequenceFlowData>[] = draft.edges.map((e) => {
    const base = `edge_gen_${e.source}_${e.target}`;
    const count = seen.get(base) || 0;
    seen.set(base, count + 1);
    const id = count ? `${base}_${count + 1}` : base;
    return {
      id,
      source: e.source,
      target: e.target,
      type: 'sequenceFlow',
      data: {
        id,
        source: e.source,
        target: e.target,
        conditionText: e.label || '',
        strokeColor: e.isLoop ? LOOP_COLOR : FLOW_COLOR,
        strokeWidth: 2
      }
    };
  });

  return { lanes, nodes, edges };
}
