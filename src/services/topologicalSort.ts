import { Node, Edge } from '@xyflow/react';
import { BpmnNodeData, SequenceFlowData, PoolDefinition } from '../types/process';
import { ChronologicalStep, DecisionGatewayReport, RiskControlRow, SystemRoleMapping, TechnicalReportSummary } from '../types/quality';
import { generateSipocMatrix } from './sipocEngine';
import { computeUnifiedProcessStats, formatSlaDurationEs, isFunctionalProcessNode } from './leadTimeCalculator';
import { ProjectDocumentControl } from '../types/project';

export function isGatewayNode(node: Node<BpmnNodeData>): boolean {
  const t = node.type || node.data?.nodeType;
  return t === 'ExclusiveGateway' || t === 'ParallelGateway';
}

export function isJoinGatewayNode(node: Node<BpmnNodeData>, inCount: number, outCount: number): boolean {
  return isGatewayNode(node) && inCount > 1 && outCount <= 1;
}

/**
 * Devuelve el conjunto de IDs de compuertas de unión (múltiples entradas y <= 1 salida)
 * en el grafo funcional para excluirlas de fichas del manual o rotularlas como "Unión" (C6).
 */
export function getJoinGatewayNodeIds(
  nodes: Node<BpmnNodeData>[],
  edges: Edge<SequenceFlowData>[]
): Set<string> {
  const functionalNodes = nodes.filter(isFunctionalProcessNode);
  const functionalIds = new Set(functionalNodes.map((n) => n.id));
  const inCount = new Map<string, number>();
  const outCount = new Map<string, number>();

  for (const e of edges) {
    if (!functionalIds.has(e.source) || !functionalIds.has(e.target)) continue;
    outCount.set(e.source, (outCount.get(e.source) || 0) + 1);
    inCount.set(e.target, (inCount.get(e.target) || 0) + 1);
  }

  const joins = new Set<string>();
  for (const node of functionalNodes) {
    if (isJoinGatewayNode(node, inCount.get(node.id) || 0, outCount.get(node.id) || 0)) {
      joins.add(node.id);
    }
  }
  return joins;
}

/**
 * Devuelve un título legible cuando un nodo (como una compuerta de unión) no tiene título cargado,
 * evitando mostrar "Sin Título" en fichas o flujogramas (C6).
 */
export function resolveProcessNodeDisplayTitle(
  node: Pick<Node<BpmnNodeData>, 'type' | 'data'>,
  isJoinGateway: boolean = false
): string {
  const trimmed = (node.data?.title || '').trim();
  if (trimmed) return trimmed;
  const t = node.type || node.data?.nodeType;
  if (isJoinGateway) return 'Unión';
  if (t === 'ParallelGateway') return 'Bifurcación en paralelo';
  if (t === 'ExclusiveGateway') return 'Decisión';
  return node.data?.standardId || 'Elemento';
}

/**
 * Topological Sort & Technical Specification Generator (ISO 19510 + ISO 9001)
 */
export function generateTechnicalReport(
  documentControl: ProjectDocumentControl,
  nodes: Node<BpmnNodeData>[],
  edges: Edge<SequenceFlowData>[],
  pools: PoolDefinition[]
): TechnicalReportSummary {
  // 1. Lane & Role Map
  const laneMap = new Map<string, { laneName: string; roleName: string; system: string }>();
  pools.forEach(p => {
    p.lanes.forEach(l => {
      laneMap.set(l.id, { laneName: l.name, roleName: l.role, system: l.system });
    });
  });

  // 2. Build In-Degree & Adjacency List for Kahn's Algorithm (solo elementos funcionales: sin PoolLane ni StickyNote)
  const functionalNodes = nodes.filter(isFunctionalProcessNode);
  const functionalIds = new Set(functionalNodes.map((n) => n.id));
  const functionalEdges = edges.filter((e) => functionalIds.has(e.source) && functionalIds.has(e.target));

  const inDegree = new Map<string, number>();
  const initialInCount = new Map<string, number>();
  const initialOutCount = new Map<string, number>();
  const adj = new Map<string, string[]>();
  const incomingEdgesMap = new Map<string, Edge<SequenceFlowData>[]>();

  functionalNodes.forEach(n => {
    inDegree.set(n.id, 0);
    initialInCount.set(n.id, 0);
    initialOutCount.set(n.id, 0);
    adj.set(n.id, []);
    incomingEdgesMap.set(n.id, []);
  });

  functionalEdges.forEach(e => {
    if (adj.has(e.source) && inDegree.has(e.target)) {
      adj.get(e.source)!.push(e.target);
      inDegree.set(e.target, (inDegree.get(e.target) || 0) + 1);
      initialInCount.set(e.target, (initialInCount.get(e.target) || 0) + 1);
      initialOutCount.set(e.source, (initialOutCount.get(e.source) || 0) + 1);
      incomingEdgesMap.get(e.target)!.push(e);
    }
  });

  // 3. Kahn's Topological Order traversal
  const queue: string[] = [];
  functionalNodes.forEach(n => {
    if ((inDegree.get(n.id) || 0) === 0) {
      queue.push(n.id);
    }
  });

  // Sort queue by x-coordinate to maintain natural left-to-right flow for parallel starts
  queue.sort((a, b) => {
    const nodeA = functionalNodes.find(n => n.id === a);
    const nodeB = functionalNodes.find(n => n.id === b);
    return (nodeA?.position.x || 0) - (nodeB?.position.x || 0);
  });

  const sortedNodeIds: string[] = [];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const currId = queue.shift()!;
    if (visited.has(currId)) continue;
    visited.add(currId);
    sortedNodeIds.push(currId);

    const neighbors = adj.get(currId) || [];
    for (const neighbor of neighbors) {
      const currentInDegree = (inDegree.get(neighbor) || 1) - 1;
      inDegree.set(neighbor, currentInDegree);
      if (currentInDegree <= 0 && !visited.has(neighbor)) {
        queue.push(neighbor);
      }
    }
  }

  // Add any unvisited nodes (e.g. disconnected components or cyclic loops)
  functionalNodes.forEach(n => {
    if (!visited.has(n.id)) {
      sortedNodeIds.push(n.id);
    }
  });

  // 4. Chronological Step generation (sin carriles ni compuertas de unión)
  const functionalNodeById = new Map(functionalNodes.map((n) => [n.id, n]));
  const joinGatewayIds = new Set<string>();
  for (const n of functionalNodes) {
    if (isJoinGatewayNode(n, initialInCount.get(n.id) || 0, initialOutCount.get(n.id) || 0)) {
      joinGatewayIds.add(n.id);
    }
  }

  /**
   * Resuelve los predecesores efectivos de un paso saltando compuertas de unión excluidas
   * (incluyendo cadenas de uniones y protegiendo contra ciclos por retornos, C6).
   */
  const collectEffectivePredecessors = (
    targetNodeId: string
  ): Array<{ node: Node<BpmnNodeData>; conditionText: string }> => {
    const results: Array<{ node: Node<BpmnNodeData>; conditionText: string }> = [];
    const seenKeys = new Set<string>();
    const visitedJoins = new Set<string>();

    const walk = (nodeId: string, inheritedCondition: string) => {
      const incoming = incomingEdgesMap.get(nodeId) || [];
      for (const edge of incoming) {
        const srcNode = functionalNodeById.get(edge.source);
        if (!srcNode || srcNode.id === targetNodeId) continue;
        const edgeCond = (edge.data?.conditionText || '').trim();
        const effectiveCond = edgeCond || inheritedCondition;

        if (joinGatewayIds.has(srcNode.id)) {
          if (visitedJoins.has(srcNode.id)) continue;
          visitedJoins.add(srcNode.id);
          walk(srcNode.id, effectiveCond);
        } else {
          const key = `${srcNode.id}::${effectiveCond}`;
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            results.push({ node: srcNode, conditionText: effectiveCond });
          }
        }
      }
    };

    walk(targetNodeId, '');
    return results;
  };

  const chronologicalSteps: ChronologicalStep[] = [];
  let stepIndex = 1;

  sortedNodeIds.forEach(id => {
    const node = functionalNodeById.get(id);
    if (!node || !node.data) return;

    if (joinGatewayIds.has(node.id)) return;

    const data = node.data;
    const laneInfo = laneMap.get(data.laneId) || {
      laneName: data.laneName || 'Sin definir',
      roleName: data.roleName || 'Sin definir',
      system: data.itSystem || ''
    };

    // Preceding conditions (atraviesa uniones excluidas para citar solo actividades reales visibles)
    const effectivePredecessors = collectEffectivePredecessors(node.id);
    let precedingConditions = '';
    if (effectivePredecessors.length > 0) {
      precedingConditions = effectivePredecessors.map(({ node: srcNode, conditionText }) => {
        const cond = conditionText ? ` (${conditionText})` : '';
        const srcTitle = srcNode.data?.title?.trim();
        const srcId = srcNode.data?.standardId || 'Nodo';
        return srcTitle ? `${srcId} - ${srcTitle}${cond}` : `${srcId}${cond}`;
      }).join('; ');
    } else {
      precedingConditions = 'Sin definir';
    }

    const slaFormatted = formatSlaDurationEs(data.slaDuration) || 'Sin definir';
    const isQualityControl =
      node.type === 'QualityCheckpointEvent' ||
      data.nodeType === 'QualityCheckpointEvent' ||
      Boolean(data.qualityCheckpoint);

    chronologicalSteps.push({
      stepNumber: stepIndex++,
      standardId: data.standardId || `STP-${stepIndex}`,
      nodeType: data.nodeType,
      title: data.title,
      role: laneInfo.roleName || 'Sin definir',
      lane: laneInfo.laneName || 'Sin definir',
      itSystem: data.itSystem?.trim() || laneInfo.system?.trim() || 'Sin definir',
      sla: slaFormatted,
      isPeremptory: data.slaDuration?.isPeremptory || false,
      precedingConditions,
      deliverables: (data.outputs && data.outputs.length > 0) ? data.outputs.join(', ') : 'Sin definir',
      legalArticle: data.legalFramework?.trim() || 'Sin definir',
      qualityCheck: data.qualityCheckpoint ? `${data.qualityCheckpoint.checkpointCode}: ${data.qualityCheckpoint.inspectionCriteria}` : undefined,
      isQualityControl
    });
  });

  // 5. Risk Matrix Extraction
  const riskMatrix: RiskControlRow[] = [];
  nodes.forEach(n => {
    if (n.data?.operationalRisks) {
      const laneInfo = laneMap.get(n.data.laneId);
      n.data.operationalRisks.forEach(r => {
        riskMatrix.push({
          nodeStandardId: n.data.standardId,
          nodeTitle: n.data.title,
          laneName: laneInfo ? laneInfo.laneName : 'General',
          riskId: r.riskId,
          riskDescription: r.description,
          probability: r.probability,
          impact: r.impact,
          mitigatingControl: r.mitigatingControl,
          controlType: r.controlType,
          itSystem: n.data.itSystem?.trim() || 'Sin definir'
        });
      });
    }
  });

  // 6. Decision Gateways Matrix (solo compuertas de decisión con título y no de unión)
  const decisionGateways: DecisionGatewayReport[] = [];
  functionalNodes
    .filter(n => {
      const gwTitle = n.data?.title?.trim();
      const inCount = initialInCount.get(n.id) || 0;
      const outCount = initialOutCount.get(n.id) || 0;
      return isGatewayNode(n) && !isJoinGatewayNode(n, inCount, outCount) && Boolean(gwTitle);
    })
    .forEach(gw => {
      const laneInfo = laneMap.get(gw.data.laneId);
      const outgoing = functionalEdges.filter(e => e.source === gw.id);
      const resolutionOptions = outgoing.map(e => {
        const targetNode = functionalNodes.find(tn => tn.id === e.target);
        const tgtTitle = targetNode?.data?.title?.trim();
        const tgtId = targetNode?.data?.standardId || 'TSK';
        return {
          targetStep: tgtTitle ? `${tgtId} - ${tgtTitle}` : tgtId,
          condition: e.data?.conditionText || 'Por defecto / Sin condición explícita',
          outcomeType: targetNode?.data?.gatewayResolutionType || 'Resolución procesal'
        };
      });

      decisionGateways.push({
        standardId: gw.data.standardId || 'GTW',
        gatewayTitle: gw.data.title.trim(),
        gatewayType: gw.data.nodeType,
        evaluatingRole: laneInfo?.roleName || 'Sin definir',
        resolutionOptions
      });
    });

  // 7. Systems and Roles Mapping
  const systemsAndRoles: SystemRoleMapping[] = [];
  pools.forEach(p => {
    p.lanes.forEach(l => {
      const laneNodes = functionalNodes.filter(n => n.data?.laneId === l.id);
      const systems = Array.from(new Set(laneNodes.map(n => n.data.itSystem || l.system).map(s => s?.trim()).filter(Boolean) as string[]));
      systemsAndRoles.push({
        laneName: l.name,
        role: l.role,
        itSystems: systems.length > 0 ? systems : ['Sin definir'],
        assignedTaskCount: laneNodes.length
      });
    });
  });

  // 8. Unified Metrics & SIPOC (C6)
  const stats = computeUnifiedProcessStats(nodes);
  const sipocEntries = generateSipocMatrix(functionalNodes, functionalEdges, pools);

  return {
    projectTitle: documentControl.documentTitle,
    documentCode: documentControl.documentCode,
    version: documentControl.version,
    author: documentControl.authorName,
    organizationUnit: documentControl.organizationUnit,
    timestampUtc: new Date().toISOString(),
    objective: documentControl.processObjective,
    normativeFramework: documentControl.legalNormativeBasis,
    totalDirectCycleTimeHours: stats.leadTime.totalHours,
    totalDirectCycleTimeDays: stats.leadTime.businessDays,
    maxLegalPrescriptionDays: 0,
    totalElementsCount: stats.elementCount,
    checkpointCount: stats.checkpointCount,
    sipocEntries,
    chronologicalSteps,
    riskMatrix,
    decisionGateways,
    systemsAndRoles
  };
}
