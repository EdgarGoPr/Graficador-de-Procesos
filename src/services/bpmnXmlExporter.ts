import type { Edge, Node } from '@xyflow/react';
import type { BpmnNodeData, SequenceFlowData, SubProcessStep } from '../types/process';
import type { ProcessProjectFile } from '../types/project';
import { boxesOverlap, estimateNodeSize } from '../utils/layoutGeometry';

const BPMN_NS = 'http://www.omg.org/spec/BPMN/20100524/MODEL';
const BPMNDI_NS = 'http://www.omg.org/spec/BPMN/20100524/DI';
const DC_NS = 'http://www.omg.org/spec/DD/20100524/DC';
const DI_NS = 'http://www.omg.org/spec/DD/20100524/DI';
const XSI_NS = 'http://www.w3.org/2001/XMLSchema-instance';
const PROCESSTUDIO_NS = 'http://processtudio.io/schema/bpmn';

interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface InternalSubGraph {
  nodes: Node<BpmnNodeData>[];
  edges: Edge<SequenceFlowData>[];
}

function escapeXml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalizeXmlId(rawId: string, fallbackPrefix: string): string {
  const trimmed = (rawId || '').trim();
  if (/^[_A-Za-z][A-Za-z0-9_.-]*$/.test(trimmed)) return trimmed;
  const cleaned = trimmed.replace(/[^A-Za-z0-9_.-]+/g, '_');
  if (!cleaned) return `${fallbackPrefix}_1`;
  return /^[_A-Za-z]/.test(cleaned) ? cleaned : `${fallbackPrefix}_${cleaned}`;
}

function isExportableFlowNode(n: Node<BpmnNodeData>): boolean {
  const t = n.type || n.data?.nodeType || '';
  return t !== 'PoolLane' && t !== 'StickyNote' && !n.hidden;
}

function getStandardBpmnSize(node: Node<BpmnNodeData>): { width: number; height: number } {
  const t = node.type || node.data?.nodeType || '';
  switch (t) {
    case 'StartEvent':
    case 'EndEvent':
    case 'TimerBoundaryEvent':
      return { width: 36, height: 36 };
    case 'ExclusiveGateway':
    case 'ParallelGateway':
      return { width: 50, height: 50 };
    case 'SubProcess':
      return { width: 120, height: 80 };
    default:
      return { width: 120, height: 80 };
  }
}

function resolveSubProcessInternalGraph(node: Node<BpmnNodeData>): InternalSubGraph | null {
  const data = node.data;
  if (!data) return null;

  if (data.subProcessCanvas && Array.isArray(data.subProcessCanvas.nodes) && data.subProcessCanvas.nodes.length > 0) {
    const nodes = data.subProcessCanvas.nodes.filter(isExportableFlowNode);
    const idSet = new Set(nodes.map((n) => n.id));
    const edges = (data.subProcessCanvas.edges || []).filter((e) => idSet.has(e.source) && idSet.has(e.target));
    if (nodes.length > 0) return { nodes, edges };
  }

  if (data.compressedSnapshot && Array.isArray(data.compressedSnapshot.nodes) && data.compressedSnapshot.nodes.length > 0) {
    const nodes: Node<BpmnNodeData>[] = data.compressedSnapshot.nodes.map((cn) => ({
      id: cn.id,
      type: cn.type || cn.data?.nodeType || 'UserTask',
      position: { x: cn.relativeX || 0, y: cn.relativeY || 0 },
      data: cn.data
    }));
    const idSet = new Set(nodes.map((n) => n.id));
    const edges: Edge<SequenceFlowData>[] = (data.compressedSnapshot.internalEdges || [])
      .filter((ie) => idSet.has(ie.source) && idSet.has(ie.target))
      .map((ie) => ({
        id: ie.id,
        source: ie.source,
        target: ie.target,
        type: 'sequenceFlow',
        data: ie.data
      }));
    if (nodes.length > 0) return { nodes, edges };
  }

  if (Array.isArray(data.subProcessSteps) && data.subProcessSteps.length > 0) {
    const prefix = normalizeXmlId(node.id, 'sub');
    const sorted = [...data.subProcessSteps].sort((a, b) => (a.stepNumber || 0) - (b.stepNumber || 0));
    const stepNodes: Node<BpmnNodeData>[] = sorted.map((step: SubProcessStep, idx: number) => ({
      id: step.id ? normalizeXmlId(step.id, `${prefix}_step`) : `${prefix}_step_${idx + 1}`,
      type: 'UserTask',
      position: { x: 160 + idx * 220, y: 120 },
      data: {
        standardId: `${data.standardId || 'SUB'}.${step.stepNumber || idx + 1}`,
        title: step.title || `Paso ${idx + 1}`,
        description: step.description || '',
        nodeType: 'UserTask',
        laneId: data.laneId || '',
        roleName: step.role || '',
        responsible: step.role || '',
        itSystem: step.system || '',
        legalFramework: '',
        inputs: step.inputs || [],
        outputs: step.outputs || [],
        operationalRisks: step.risk
          ? [
              {
                riskId: `RSK-${idx + 1}`,
                description: step.risk,
                probability: 'MEDIUM',
                impact: 'MEDIUM',
                mitigatingControl: step.qualityCheck || '',
                controlType: 'PREVENTIVE'
              }
            ]
          : [],
        tags: []
      }
    }));

    const startNode: Node<BpmnNodeData> = {
      id: `${prefix}_start`,
      type: 'StartEvent',
      position: { x: 60, y: 120 },
      data: {
        standardId: `${data.standardId || 'SUB'}.INI`,
        title: 'Inicio subproceso',
        description: '',
        nodeType: 'StartEvent',
        laneId: data.laneId || '',
        itSystem: '',
        legalFramework: '',
        inputs: [],
        outputs: [],
        operationalRisks: [],
        tags: []
      }
    };
    const endNode: Node<BpmnNodeData> = {
      id: `${prefix}_end`,
      type: 'EndEvent',
      position: { x: 160 + sorted.length * 220, y: 120 },
      data: {
        standardId: `${data.standardId || 'SUB'}.FIN`,
        title: 'Fin subproceso',
        description: '',
        nodeType: 'EndEvent',
        laneId: data.laneId || '',
        itSystem: '',
        legalFramework: '',
        inputs: [],
        outputs: [],
        operationalRisks: [],
        tags: []
      }
    };
    const allNodes = [startNode, ...stepNodes, endNode];
    const edges: Edge<SequenceFlowData>[] = [];
    for (let i = 0; i < allNodes.length - 1; i++) {
      const s = allNodes[i];
      const t = allNodes[i + 1];
      const eid = `${prefix}_flow_${i + 1}`;
      edges.push({
        id: eid,
        source: s.id,
        target: t.id,
        type: 'sequenceFlow',
        data: { id: eid, source: s.id, target: t.id }
      });
    }
    return { nodes: allNodes, edges };
  }

  return null;
}

function buildExtensionElementsXml(node: Node<BpmnNodeData>, indent: string): string {
  const d = node.data;
  if (!d) return '';
  const type = node.type || d.nodeType || '';
  const hasSla = Boolean(d.slaDuration && ((d.slaDuration.value || 0) > 0 || d.slaDuration.iso8601String));
  const hasInputs = Array.isArray(d.inputs) && d.inputs.length > 0;
  const hasOutputs = Array.isArray(d.outputs) && d.outputs.length > 0;
  const hasQc = Boolean(d.qualityCheckpoint) || type === 'QualityCheckpointEvent';
  const hasRisks = Array.isArray(d.operationalRisks) && d.operationalRisks.length > 0;
  const hasMetaAttrs = Boolean(
    d.standardId || d.itSystem || d.responsible || d.roleName || d.legalFramework || hasSla || hasInputs || hasOutputs || hasQc || hasRisks
  );

  if (!hasMetaAttrs) return '';

  const lines: string[] = [];
  lines.push(`${indent}<bpmn:extensionElements>`);
  lines.push(
    `${indent}  <processtudio:metadata` +
      (d.standardId ? ` standardId="${escapeXml(d.standardId)}"` : '') +
      (type ? ` nodeType="${escapeXml(type)}"` : '') +
      (d.itSystem ? ` itSystem="${escapeXml(d.itSystem)}"` : '') +
      (d.responsible ? ` responsible="${escapeXml(d.responsible)}"` : '') +
      (d.roleName ? ` role="${escapeXml(d.roleName)}"` : '') +
      (d.legalFramework ? ` legalFramework="${escapeXml(d.legalFramework)}"` : '') +
      `>`
  );

  if (hasSla && d.slaDuration) {
    lines.push(
      `${indent}    <processtudio:sla value="${d.slaDuration.value}" unit="${escapeXml(d.slaDuration.unit)}" iso8601="${escapeXml(d.slaDuration.iso8601String || '')}" peremptory="${Boolean(d.slaDuration.isPeremptory)}" />`
    );
  }
  if (hasInputs) {
    for (const inp of d.inputs) {
      if (inp?.trim()) lines.push(`${indent}    <processtudio:input>${escapeXml(inp)}</processtudio:input>`);
    }
  }
  if (hasOutputs) {
    for (const out of d.outputs) {
      if (out?.trim()) lines.push(`${indent}    <processtudio:output>${escapeXml(out)}</processtudio:output>`);
    }
  }
  if (hasQc) {
    const qc = d.qualityCheckpoint;
    lines.push(
      `${indent}    <processtudio:qualityCheckpoint` +
        ` code="${escapeXml(qc?.checkpointCode || d.standardId || 'QCP')}"` +
        ` severity="${escapeXml(qc?.severity || 'MAJOR')}"` +
        ` sampleRate="${qc?.sampleRatePercentage ?? 100}"` +
        ` criteria="${escapeXml(qc?.inspectionCriteria || d.description || d.title || '')}"` +
        ` evidence="${escapeXml(qc?.evidenceRequired || '')}" />`
    );
  }
  if (hasRisks) {
    for (const risk of d.operationalRisks) {
      lines.push(
        `${indent}    <processtudio:risk` +
          ` id="${escapeXml(risk.riskId || 'RSK')}"` +
          ` probability="${escapeXml(risk.probability || 'MEDIUM')}"` +
          ` impact="${escapeXml(risk.impact || 'MEDIUM')}"` +
          ` controlType="${escapeXml(risk.controlType || 'PREVENTIVE')}"` +
          ` control="${escapeXml(risk.mitigatingControl || '')}"` +
          `>${escapeXml(risk.description || '')}</processtudio:risk>`
      );
    }
  }

  lines.push(`${indent}  </processtudio:metadata>`);
  lines.push(`${indent}</bpmn:extensionElements>`);
  return lines.join('\n') + '\n';
}

function resolveNodeBoundsMap(
  nodes: Node<BpmnNodeData>[],
  laneBoundsById: Map<string, Bounds>
): Map<string, Bounds> {
  const result = new Map<string, Bounds>();
  const placed: Array<{ id: string; box: Bounds }> = [];

  const sorted = [...nodes].sort(
    (a, b) => (a.position?.x ?? 0) - (b.position?.x ?? 0) || (a.position?.y ?? 0) - (b.position?.y ?? 0)
  );

  for (const node of sorted) {
    const canvasEst = estimateNodeSize(node);
    const std = getStandardBpmnSize(node);
    const cx = (node.position?.x ?? 0) + canvasEst.width / 2;
    const cy = (node.position?.y ?? 0) + canvasEst.height / 2;

    let x = Math.round(cx - std.width / 2);
    let y = Math.round(cy - std.height / 2);

    const laneId = node.data?.laneId;
    const laneBox = laneId ? laneBoundsById.get(laneId) : undefined;
    if (laneBox) {
      x = Math.max(laneBox.x + 48, x);
      const minY = laneBox.y + 8;
      const maxY = Math.max(minY, laneBox.y + laneBox.height - std.height - 8);
      y = Math.min(Math.max(y, minY), maxY);
    }

    const candidate: Bounds = { x, y, width: std.width, height: std.height };
    let guard = 0;
    let overlap = placed.find((p) => boxesOverlap(candidate, p.box, 14));
    while (overlap && guard < 200) {
      candidate.x = overlap.box.x + overlap.box.width + 18;
      overlap = placed.find((p) => boxesOverlap(candidate, p.box, 14));
      guard++;
    }

    result.set(node.id, candidate);
    placed.push({ id: node.id, box: candidate });
  }

  return result;
}

function computeEdgeWaypoints(
  edge: Edge<SequenceFlowData>,
  src: Bounds,
  tgt: Bounds,
  sourceOffsetPx: number
): Array<{ x: number; y: number }> {
  const srcCx = Math.round(src.x + src.width / 2);
  const srcCy = Math.round(src.y + src.height / 2 + sourceOffsetPx);
  const tgtCx = Math.round(tgt.x + tgt.width / 2);
  const tgtCy = Math.round(tgt.y + tgt.height / 2);

  // Flujo hacia adelante
  if (tgt.x >= src.x + src.width - 10) {
    const start = { x: src.x + src.width, y: srcCy };
    const end = { x: tgt.x, y: tgtCy };
    if (Math.abs(start.y - end.y) <= 2) {
      return [start, { x: end.x, y: start.y }];
    }
    const midX = Math.round((start.x + end.x) / 2);
    return [start, { x: midX, y: start.y }, { x: midX, y: end.y }, end];
  }

  // Salto vertical casi en la misma columna (por ejemplo, paralelo en otro carril)
  if (Math.abs(srcCx - tgtCx) < 60 && Math.abs(srcCy - tgtCy) >= 30) {
    if (tgt.y >= src.y + src.height) {
      return [
        { x: srcCx, y: src.y + src.height },
        { x: tgtCx, y: src.y + src.height },
        { x: tgtCx, y: tgt.y }
      ];
    }
    return [
      { x: srcCx, y: src.y },
      { x: tgtCx, y: src.y },
      { x: tgtCx, y: tgt.y + tgt.height }
    ];
  }

  // Retorno hacia atrás (loop): rodea por debajo
  const bottomY = Math.max(src.y + src.height, tgt.y + tgt.height) + 28;
  const xOffset = edge.data?.isDefault ? 8 : 0;
  return [
    { x: srcCx + xOffset, y: src.y + src.height },
    { x: srcCx + xOffset, y: bottomY },
    { x: tgtCx, y: bottomY },
    { x: tgtCx, y: tgt.y + tgt.height }
  ];
}

function renderFlowNodeXml(
  node: Node<BpmnNodeData>,
  idMap: Map<string, string>,
  incomingByNode: Map<string, string[]>,
  outgoingByNode: Map<string, string[]>,
  defaultEdgeByGateway: Map<string, string>,
  indent: string,
  subGraphsOut: Array<{ parentXmlId: string; graph: InternalSubGraph }>
): string {
  const xmlId = idMap.get(node.id) || normalizeXmlId(node.id, 'node');
  const name = escapeXml(node.data?.title || node.data?.standardId || '');
  const type = node.type || node.data?.nodeType || '';
  const desc = (node.data?.description || '').trim();
  const docXml = desc ? `${indent}  <bpmn:documentation>${escapeXml(desc)}</bpmn:documentation>\n` : '';
  const extXml = buildExtensionElementsXml(node, `${indent}  `);
  const incXml = (incomingByNode.get(node.id) || [])
    .map((eid) => `${indent}  <bpmn:incoming>${escapeXml(eid)}</bpmn:incoming>\n`)
    .join('');
  const outXml = (outgoingByNode.get(node.id) || [])
    .map((eid) => `${indent}  <bpmn:outgoing>${escapeXml(eid)}</bpmn:outgoing>\n`)
    .join('');

  if (type === 'TimerBoundaryEvent') {
    const iso = (node.data?.slaDuration?.iso8601String || '').trim();
    const timerChildren = iso
      ? `\n${indent}    <bpmn:timeDuration xsi:type="bpmn:tFormalExpression">${escapeXml(iso)}</bpmn:timeDuration>\n${indent}  `
      : '';
    const timerDef = `${indent}  <bpmn:timerEventDefinition id="TimerDef_${xmlId}">${timerChildren}</bpmn:timerEventDefinition>\n`;
    return `${indent}<bpmn:intermediateCatchEvent id="${xmlId}" name="${name}">\n${docXml}${extXml}${incXml}${outXml}${timerDef}${indent}</bpmn:intermediateCatchEvent>\n`;
  }

  if (type === 'SubProcess') {
    const inner = resolveSubProcessInternalGraph(node);
    if (inner && inner.nodes.length > 0) {
      subGraphsOut.push({ parentXmlId: xmlId, graph: inner });
      const innerIdMap = new Map<string, string>();
      inner.nodes.forEach((n, idx) => innerIdMap.set(n.id, normalizeXmlId(n.id, `${xmlId}_n${idx + 1}`)));
      const innerInc = new Map<string, string[]>();
      const innerOut = new Map<string, string[]>();
      const innerEdgesXml: string[] = [];
      inner.edges.forEach((e, idx) => {
        const eid = normalizeXmlId(e.id, `${xmlId}_e${idx + 1}`);
        const sXml = innerIdMap.get(e.source);
        const tXml = innerIdMap.get(e.target);
        if (!sXml || !tXml) return;
        innerOut.set(e.source, [...(innerOut.get(e.source) || []), eid]);
        innerInc.set(e.target, [...(innerInc.get(e.target) || []), eid]);
        const lbl = (e.data?.conditionText || '').trim();
        innerEdgesXml.push(
          `${indent}  <bpmn:sequenceFlow id="${eid}"${lbl ? ` name="${escapeXml(lbl)}"` : ''} sourceRef="${sXml}" targetRef="${tXml}" />\n`
        );
      });
      const nestedSubGraphs: Array<{ parentXmlId: string; graph: InternalSubGraph }> = [];
      const innerNodesXml = inner.nodes
        .map((n) =>
          renderFlowNodeXml(n, innerIdMap, innerInc, innerOut, new Map(), `${indent}  `, nestedSubGraphs)
        )
        .join('');
      return (
        `${indent}<bpmn:subProcess id="${xmlId}" name="${name}">\n` +
        docXml +
        extXml +
        incXml +
        outXml +
        innerNodesXml +
        innerEdgesXml.join('') +
        `${indent}</bpmn:subProcess>\n`
      );
    }
    const body = docXml + extXml + incXml + outXml;
    return body
      ? `${indent}<bpmn:subProcess id="${xmlId}" name="${name}">\n${body}${indent}</bpmn:subProcess>\n`
      : `${indent}<bpmn:subProcess id="${xmlId}" name="${name}" />\n`;
  }

  let tag = 'bpmn:userTask';
  let extraAttr = '';
  if (type === 'StartEvent') tag = 'bpmn:startEvent';
  else if (type === 'EndEvent') tag = 'bpmn:endEvent';
  else if (type === 'ExclusiveGateway') {
    tag = 'bpmn:exclusiveGateway';
    const defEdge = defaultEdgeByGateway.get(node.id);
    if (defEdge) extraAttr = ` default="${escapeXml(defEdge)}"`;
  } else if (type === 'ParallelGateway') tag = 'bpmn:parallelGateway';
  else if (type === 'ServiceTask') tag = 'bpmn:serviceTask';
  else if (type === 'ManualTask') tag = 'bpmn:manualTask';

  const children = docXml + extXml + incXml + outXml;
  return children
    ? `${indent}<${tag} id="${xmlId}" name="${name}"${extraAttr}>\n${children}${indent}</${tag}>\n`
    : `${indent}<${tag} id="${xmlId}" name="${name}"${extraAttr} />\n`;
}

/**
 * Generates ISO/IEC 19510 OMG Standard BPMN 2.0 XML with full diagram interchange (BPMNDI)
 */
export function exportToBpmnXml(project: ProcessProjectFile): string {
  const docCode = project.documentControl.documentCode || 'PRC';
  const docTitle = project.documentControl.documentTitle || 'Proceso';
  const processId = normalizeXmlId(`Process_${docCode.replace(/[^a-zA-Z0-9_]/g, '_')}`, 'Process');
  const definitionsId = normalizeXmlId(`Definitions_ProcesStudio_${docCode}`, 'Definitions');

  const flowNodes = (project.nodes || []).filter(isExportableFlowNode);
  const nodeIdMap = new Map<string, string>();
  flowNodes.forEach((n, idx) => nodeIdMap.set(n.id, normalizeXmlId(n.id, `node_${idx + 1}`)));
  const flowNodeMap = new Map(flowNodes.map((n) => [n.id, n]));

  const validEdges = (project.edges || []).filter((e) => nodeIdMap.has(e.source) && nodeIdMap.has(e.target));
  const edgeIdMap = new Map<string, string>();
  validEdges.forEach((e, idx) => edgeIdMap.set(e.id, normalizeXmlId(e.id, `flow_${idx + 1}`)));

  const incomingByNode = new Map<string, string[]>();
  const outgoingByNode = new Map<string, string[]>();
  const defaultEdgeByGateway = new Map<string, string>();

  for (const e of validEdges) {
    const eid = edgeIdMap.get(e.id)!;
    outgoingByNode.set(e.source, [...(outgoingByNode.get(e.source) || []), eid]);
    incomingByNode.set(e.target, [...(incomingByNode.get(e.target) || []), eid]);
    if (e.data?.isDefault) {
      defaultEdgeByGateway.set(e.source, eid);
    }
  }

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<bpmn:definitions xmlns:bpmn="${BPMN_NS}"\n`;
  xml += `                  xmlns:bpmndi="${BPMNDI_NS}"\n`;
  xml += `                  xmlns:dc="${DC_NS}"\n`;
  xml += `                  xmlns:di="${DI_NS}"\n`;
  xml += `                  xmlns:xsi="${XSI_NS}"\n`;
  xml += `                  xmlns:processtudio="${PROCESSTUDIO_NS}"\n`;
  xml += `                  id="${definitionsId}"\n`;
  xml += `                  targetNamespace="http://processtudio.io/bpmn"\n`;
  xml += `                  exporter="ProcesStudio Web"\n`;
  xml += `                  exporterVersion="3.15.17">\n`;

  xml += `  <bpmn:collaboration id="Collaboration_1">\n`;
  xml += `    <bpmn:participant id="Participant_1" name="${escapeXml(docTitle)}" processRef="${processId}" />\n`;
  xml += `  </bpmn:collaboration>\n`;

  xml += `  <bpmn:process id="${processId}" name="${escapeXml(docTitle)}" isExecutable="false">\n`;
  xml += `    <bpmn:documentation>${escapeXml(project.documentControl.processObjective || '')}</bpmn:documentation>\n`;

  // Lanes: respetar asignación existente sin dejar nodos sin referencia ni duplicados
  const defaultPool = project.pools?.[0];
  const lanes = defaultPool?.lanes || [];
  const laneXmlIdMap = new Map<string, string>();
  lanes.forEach((lane, idx) => laneXmlIdMap.set(lane.id, normalizeXmlId(lane.id, `Lane_${idx + 1}`)));

  if (lanes.length > 0) {
    xml += `    <bpmn:laneSet id="LaneSet_1">\n`;
    const assignedNodeIds = new Set<string>();
    lanes.forEach((lane, laneIdx) => {
      const laneXmlId = laneXmlIdMap.get(lane.id)!;
      xml += `      <bpmn:lane id="${laneXmlId}" name="${escapeXml(lane.name)}">\n`;
      flowNodes.forEach((n) => {
        if (assignedNodeIds.has(n.id)) return;
        const matchesLane = n.data?.laneId === lane.id || (!n.data?.laneId && laneIdx === 0);
        if (matchesLane) {
          assignedNodeIds.add(n.id);
          xml += `        <bpmn:flowNodeRef>${nodeIdMap.get(n.id)}</bpmn:flowNodeRef>\n`;
        }
      });
      xml += `      </bpmn:lane>\n`;
    });
    xml += `    </bpmn:laneSet>\n`;
  }

  // Flow Nodes
  const subProcessDiagrams: Array<{ parentXmlId: string; graph: InternalSubGraph }> = [];
  for (const node of flowNodes) {
    xml += renderFlowNodeXml(
      node,
      nodeIdMap,
      incomingByNode,
      outgoingByNode,
      defaultEdgeByGateway,
      '    ',
      subProcessDiagrams
    );
  }

  // Sequence Flows
  for (const edge of validEdges) {
    const eid = edgeIdMap.get(edge.id)!;
    const sXml = nodeIdMap.get(edge.source)!;
    const tXml = nodeIdMap.get(edge.target)!;
    const label = (edge.data?.conditionText || (typeof edge.label === 'string' ? edge.label : '') || '').trim();
    const srcNode = flowNodeMap.get(edge.source);
    const isConditional =
      Boolean(label) &&
      !edge.data?.isDefault &&
      (srcNode?.type === 'ExclusiveGateway' || srcNode?.data?.nodeType === 'ExclusiveGateway');

    const condXml = isConditional
      ? `\n      <bpmn:conditionExpression xsi:type="bpmn:tFormalExpression">${escapeXml(label)}</bpmn:conditionExpression>\n    `
      : '';

    xml += `    <bpmn:sequenceFlow id="${eid}"${label ? ` name="${escapeXml(label)}"` : ''} sourceRef="${sXml}" targetRef="${tXml}"${
      condXml ? `>${condXml}</bpmn:sequenceFlow>\n` : ' />\n'
    }`;
  }

  xml += `  </bpmn:process>\n\n`;

  // =========================================================================
  // BPMN DI (Coordenadas del Participante, Carriles, Figuras y Conectores)
  // =========================================================================
  const laneNodeByLaneId = new Map<string, Node<BpmnNodeData>>();
  for (const n of project.nodes || []) {
    if (n.type === 'PoolLane') {
      const lid = String(n.data?.laneId || n.id);
      laneNodeByLaneId.set(lid, n);
    }
  }

  const maxNodeRight = flowNodes.reduce((acc, n) => {
    const est = estimateNodeSize(n);
    return Math.max(acc, (n.position?.x ?? 0) + est.width);
  }, 900);

  const laneBoundsById = new Map<string, Bounds>();
  let fallbackY = 40;
  lanes.forEach((lane) => {
    const ln = laneNodeByLaneId.get(lane.id);
    const x = Math.round(ln?.position?.x ?? 40);
    const y = Math.round(ln?.position?.y ?? fallbackY);
    const styleW = Number(ln?.style?.width ?? ln?.width ?? 0);
    const styleH = Number(ln?.style?.height ?? ln?.height ?? 200);
    const width = Math.max(styleW, Math.round(maxNodeRight - x + 120), 1000);
    const height = Math.max(styleH, 160);
    laneBoundsById.set(lane.id, { x, y, width, height });
    fallbackY = y + height;
  });

  const nodeBoundsById = resolveNodeBoundsMap(flowNodes, laneBoundsById);

  // Asegurar que cada carril cubra horizontalmente las cajas ajustadas de sus nodos
  const adjustedMaxRight = Array.from(nodeBoundsById.values()).reduce(
    (acc, b) => Math.max(acc, b.x + b.width + 80),
    1000
  );
  for (const [, lb] of laneBoundsById.entries()) {
    lb.width = Math.max(lb.width, adjustedMaxRight - lb.x);
  }

  xml += `  <bpmndi:BPMNDiagram id="BPMNDiagram_1">\n`;
  xml += `    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="Collaboration_1">\n`;

  // Participant BPMNShape envolviendo todos los carriles (o todos los nodos si no hay carriles)
  if (lanes.length > 0) {
    const laneBoxes = lanes.map((l) => laneBoundsById.get(l.id)!);
    const minLaneX = Math.min(...laneBoxes.map((b) => b.x));
    const minLaneY = Math.min(...laneBoxes.map((b) => b.y));
    const maxLaneRight = Math.max(...laneBoxes.map((b) => b.x + b.width));
    const maxLaneBottom = Math.max(...laneBoxes.map((b) => b.y + b.height));
    const poolX = minLaneX - 30;
    const poolY = minLaneY;
    const poolW = maxLaneRight - poolX;
    const poolH = maxLaneBottom - poolY;

    xml += `      <bpmndi:BPMNShape id="Participant_1_di" bpmnElement="Participant_1" isHorizontal="true">\n`;
    xml += `        <dc:Bounds x="${poolX}" y="${poolY}" width="${poolW}" height="${poolH}" />\n`;
    xml += `      </bpmndi:BPMNShape>\n`;

    for (const lane of lanes) {
      const lb = laneBoundsById.get(lane.id)!;
      const lXmlId = laneXmlIdMap.get(lane.id)!;
      xml += `      <bpmndi:BPMNShape id="${lXmlId}_di" bpmnElement="${lXmlId}" isHorizontal="true">\n`;
      xml += `        <dc:Bounds x="${lb.x}" y="${lb.y}" width="${lb.width}" height="${lb.height}" />\n`;
      xml += `      </bpmndi:BPMNShape>\n`;
    }
  } else {
    const boxes = Array.from(nodeBoundsById.values());
    const minX = boxes.length > 0 ? Math.min(...boxes.map((b) => b.x)) - 60 : 40;
    const minY = boxes.length > 0 ? Math.min(...boxes.map((b) => b.y)) - 40 : 40;
    const maxR = boxes.length > 0 ? Math.max(...boxes.map((b) => b.x + b.width)) + 60 : 900;
    const maxB = boxes.length > 0 ? Math.max(...boxes.map((b) => b.y + b.height)) + 40 : 280;
    xml += `      <bpmndi:BPMNShape id="Participant_1_di" bpmnElement="Participant_1" isHorizontal="true">\n`;
    xml += `        <dc:Bounds x="${minX}" y="${minY}" width="${maxR - minX}" height="${maxB - minY}" />\n`;
    xml += `      </bpmndi:BPMNShape>\n`;
  }

  // FlowNode BPMNShapes
  for (const node of flowNodes) {
    const xmlId = nodeIdMap.get(node.id)!;
    const b = nodeBoundsById.get(node.id)!;
    const t = node.type || node.data?.nodeType || '';
    const extraAttrs =
      t === 'SubProcess'
        ? ' isExpanded="false"'
        : t === 'ExclusiveGateway'
        ? ' isMarkerVisible="true"'
        : '';
    xml += `      <bpmndi:BPMNShape id="${xmlId}_di" bpmnElement="${xmlId}"${extraAttrs}>\n`;
    xml += `        <dc:Bounds x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" />\n`;
    xml += `      </bpmndi:BPMNShape>\n`;
  }

  // BPMNEdges con waypoints reales
  const siblingOutCount = new Map<string, number>();
  for (const edge of validEdges) {
    const eid = edgeIdMap.get(edge.id)!;
    const src = nodeBoundsById.get(edge.source);
    const tgt = nodeBoundsById.get(edge.target);
    if (!src || !tgt) continue;

    const outTotal = (outgoingByNode.get(edge.source) || []).length;
    const outIdx = siblingOutCount.get(edge.source) || 0;
    siblingOutCount.set(edge.source, outIdx + 1);
    const sourceOffsetPx = outTotal > 1 ? Math.round((outIdx - (outTotal - 1) / 2) * 10) : 0;

    const waypoints = computeEdgeWaypoints(edge, src, tgt, sourceOffsetPx);
    const label = (edge.data?.conditionText || (typeof edge.label === 'string' ? edge.label : '') || '').trim();

    xml += `      <bpmndi:BPMNEdge id="${eid}_di" bpmnElement="${eid}">\n`;
    for (const wp of waypoints) {
      xml += `        <di:waypoint x="${wp.x}" y="${wp.y}" />\n`;
    }
    if (label && waypoints.length >= 2) {
      const midPt = waypoints[Math.floor(waypoints.length / 2)];
      const prevPt = waypoints[Math.floor(waypoints.length / 2) - 1];
      const lx = Math.round((midPt.x + prevPt.x) / 2 - 20);
      const ly = Math.round((midPt.y + prevPt.y) / 2 - 16);
      xml += `        <bpmndi:BPMNLabel>\n`;
      xml += `          <dc:Bounds x="${lx}" y="${ly}" width="${Math.max(36, label.length * 6)}" height="14" />\n`;
      xml += `        </bpmndi:BPMNLabel>\n`;
    }
    xml += `      </bpmndi:BPMNEdge>\n`;
  }

  xml += `    </bpmndi:BPMNPlane>\n`;
  xml += `  </bpmndi:BPMNDiagram>\n`;

  // Diagramas DI secundarios para subprocesos con contenido interno
  for (const sub of subProcessDiagrams) {
    const innerNodes = sub.graph.nodes;
    const innerIdMap = new Map<string, string>();
    innerNodes.forEach((n, idx) => innerIdMap.set(n.id, normalizeXmlId(n.id, `${sub.parentXmlId}_n${idx + 1}`)));
    const innerBounds = resolveNodeBoundsMap(innerNodes, new Map());

    xml += `  <bpmndi:BPMNDiagram id="BPMNDiagram_${sub.parentXmlId}">\n`;
    xml += `    <bpmndi:BPMNPlane id="BPMNPlane_${sub.parentXmlId}" bpmnElement="${sub.parentXmlId}">\n`;
    for (const inode of innerNodes) {
      const iXmlId = innerIdMap.get(inode.id)!;
      const ib = innerBounds.get(inode.id)!;
      xml += `      <bpmndi:BPMNShape id="${iXmlId}_di" bpmnElement="${iXmlId}">\n`;
      xml += `        <dc:Bounds x="${ib.x}" y="${ib.y}" width="${ib.width}" height="${ib.height}" />\n`;
      xml += `      </bpmndi:BPMNShape>\n`;
    }
    sub.graph.edges.forEach((iedge, idx) => {
      const ieid = normalizeXmlId(iedge.id, `${sub.parentXmlId}_e${idx + 1}`);
      const isrc = innerBounds.get(iedge.source);
      const itgt = innerBounds.get(iedge.target);
      if (!isrc || !itgt) return;
      const wps = computeEdgeWaypoints(iedge, isrc, itgt, 0);
      xml += `      <bpmndi:BPMNEdge id="${ieid}_di" bpmnElement="${ieid}">\n`;
      for (const wp of wps) {
        xml += `        <di:waypoint x="${wp.x}" y="${wp.y}" />\n`;
      }
      xml += `      </bpmndi:BPMNEdge>\n`;
    });
    xml += `    </bpmndi:BPMNPlane>\n`;
    xml += `  </bpmndi:BPMNDiagram>\n`;
  }

  xml += `</bpmn:definitions>\n`;
  return xml;
}

export function downloadBpmnXmlFile(project: ProcessProjectFile) {
  const xml = exportToBpmnXml(project);
  const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${project.documentControl.documentCode}_${project.documentControl.documentTitle.replace(/[^a-zA-Z0-9_-]/g, '_')}.bpmn`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
