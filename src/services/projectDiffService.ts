import { Edge, Node } from '@xyflow/react';
import { BpmnNodeData, LaneDefinition, SequenceFlowData } from '../types/process';
import { ProcessProjectFile } from '../types/project';
import {
  DiffFieldChange,
  EdgeDiffItem,
  LaneDiffItem,
  NodeDiffItem,
  ProjectDiffResult,
  RaciDiffItem
} from '../types/diff';
import { computeRaciMatrix } from './raciCalculator';

function edgeLabelOf(edge: Edge<SequenceFlowData>): string {
  const fromData = typeof edge.data?.conditionText === 'string' ? edge.data.conditionText : '';
  const fromEdge = typeof edge.label === 'string' ? edge.label : '';
  return (fromData || fromEdge).trim();
}

function nodeLabelOf(
  nodeId: string,
  primaryMap: Map<string, Node<BpmnNodeData>>,
  fallbackMap?: Map<string, Node<BpmnNodeData>>
): string {
  const node = primaryMap.get(nodeId) || fallbackMap?.get(nodeId);
  return (node?.data?.title || node?.data?.standardId || nodeId).trim() || nodeId;
}

function compareLanes(baseLanes: LaneDefinition[], targetLanes: LaneDefinition[]): LaneDiffItem[] {
  const baseMap = new Map(baseLanes.map((l) => [l.id, l]));
  const targetMap = new Map(targetLanes.map((l) => [l.id, l]));
  const diffs: LaneDiffItem[] = [];

  for (const tLane of targetLanes) {
    const bLane = baseMap.get(tLane.id);
    if (!bLane) {
      diffs.push({
        laneId: tLane.id,
        name: tLane.name || 'Carril sin nombre',
        changeType: 'ADDED',
        changes: [{ field: 'Carril', oldValue: 'No existía', newValue: tLane.name || 'Nuevo carril' }]
      });
      continue;
    }

    const changes: DiffFieldChange[] = [];
    if ((bLane.name || '') !== (tLane.name || '')) {
      changes.push({ field: 'Nombre', oldValue: bLane.name || '', newValue: tLane.name || '' });
    }
    if ((bLane.role || '') !== (tLane.role || '')) {
      changes.push({ field: 'Rol', oldValue: bLane.role || '', newValue: tLane.role || '' });
    }
    if ((bLane.system || '') !== (tLane.system || '')) {
      changes.push({ field: 'Sistema TI', oldValue: bLane.system || '', newValue: tLane.system || '' });
    }
    const bOrg = [bLane.orgNodeCode, bLane.orgNodeName].filter(Boolean).join(' — ');
    const tOrg = [tLane.orgNodeCode, tLane.orgNodeName].filter(Boolean).join(' — ');
    if (bOrg !== tOrg) {
      changes.push({ field: 'Organigrama', oldValue: bOrg || '(sin vincular)', newValue: tOrg || '(sin vincular)' });
    }
    if (changes.length > 0) {
      diffs.push({
        laneId: tLane.id,
        name: tLane.name || bLane.name || 'Carril',
        changeType: 'MODIFIED',
        changes
      });
    }
  }

  for (const bLane of baseLanes) {
    if (!targetMap.has(bLane.id)) {
      diffs.push({
        laneId: bLane.id,
        name: bLane.name || 'Carril eliminado',
        changeType: 'REMOVED',
        changes: [{ field: 'Carril', oldValue: bLane.name || '', newValue: 'Eliminado' }]
      });
    }
  }

  return diffs;
}

function compareRaciMatrices(
  baseProject: ProcessProjectFile,
  targetProject: ProcessProjectFile
): RaciDiffItem[] {
  const baseMatrix = computeRaciMatrix(
    baseProject.nodes || [],
    baseProject.edges || [],
    baseProject.pools || [],
    baseProject.raciOverrides
  );
  const targetMatrix = computeRaciMatrix(
    targetProject.nodes || [],
    targetProject.edges || [],
    targetProject.pools || [],
    targetProject.raciOverrides
  );

  const laneNameMap = new Map<string, string>();
  for (const r of baseMatrix.roles) laneNameMap.set(r.id, r.laneName || r.name);
  for (const r of targetMatrix.roles) laneNameMap.set(r.id, r.laneName || r.name);

  type CellInfo = {
    taskId: string;
    taskStandardId: string;
    taskTitle: string;
    laneId: string;
    laneName: string;
    role: string;
  };
  const baseCells = new Map<string, CellInfo>();
  const targetCells = new Map<string, CellInfo>();

  const indexMatrix = (matrix: typeof baseMatrix, out: Map<string, CellInfo>) => {
    for (const row of matrix.rows) {
      for (const roleCol of matrix.roles) {
        const val = (row.assignments[roleCol.id] || '').trim();
        if (!val) continue;
        const key = `${row.taskId}::${roleCol.id}`;
        out.set(key, {
          taskId: row.taskId,
          taskStandardId: row.standardId,
          taskTitle: row.title || 'Sin título',
          laneId: roleCol.id,
          laneName: laneNameMap.get(roleCol.id) || roleCol.laneName || roleCol.name,
          role: val
        });
      }
    }
  };

  indexMatrix(baseMatrix, baseCells);
  indexMatrix(targetMatrix, targetCells);

  const diffs: RaciDiffItem[] = [];
  const allKeys = new Set([...baseCells.keys(), ...targetCells.keys()]);

  for (const key of allKeys) {
    const b = baseCells.get(key);
    const t = targetCells.get(key);
    if (!b && t) {
      diffs.push({
        key,
        taskId: t.taskId,
        taskStandardId: t.taskStandardId,
        taskTitle: t.taskTitle,
        laneId: t.laneId,
        laneName: t.laneName,
        oldRole: '—',
        newRole: t.role,
        changeType: 'ADDED'
      });
    } else if (b && !t) {
      diffs.push({
        key,
        taskId: b.taskId,
        taskStandardId: b.taskStandardId,
        taskTitle: b.taskTitle,
        laneId: b.laneId,
        laneName: b.laneName,
        oldRole: b.role,
        newRole: '—',
        changeType: 'REMOVED'
      });
    } else if (b && t && b.role !== t.role) {
      diffs.push({
        key,
        taskId: t.taskId,
        taskStandardId: t.taskStandardId,
        taskTitle: t.taskTitle,
        laneId: t.laneId,
        laneName: t.laneName,
        oldRole: b.role,
        newRole: t.role,
        changeType: 'MODIFIED'
      });
    }
  }

  return diffs;
}

export function compareProjects(
  baseProject: ProcessProjectFile,
  targetProject: ProcessProjectFile
): ProjectDiffResult {
  const baseNodes = (baseProject.nodes || []).filter((n) => n.type !== 'PoolLane');
  const targetNodes = (targetProject.nodes || []).filter((n) => n.type !== 'PoolLane');

  const baseNodeMap = new Map(baseNodes.map((n) => [n.id, n]));
  const targetNodeMap = new Map(targetNodes.map((n) => [n.id, n]));

  const nodeDiffs: NodeDiffItem[] = [];

  // Check target nodes against base
  targetNodes.forEach((tNode) => {
    const bNode = baseNodeMap.get(tNode.id);
    if (!bNode) {
      nodeDiffs.push({
        nodeId: tNode.id,
        standardId: tNode.data?.standardId || 'ID',
        title: tNode.data?.title || 'Actividad',
        changeType: 'ADDED',
        changes: [{ field: 'Estado', oldValue: 'No existía', newValue: 'Elemento Nuevo' }],
        node: tNode
      });
    } else {
      const changes: DiffFieldChange[] = [];

      if (bNode.data?.title !== tNode.data?.title) {
        changes.push({ field: 'Título', oldValue: bNode.data?.title || '', newValue: tNode.data?.title || '' });
      }
      if (bNode.data?.roleName !== tNode.data?.roleName) {
        changes.push({ field: 'Rol', oldValue: bNode.data?.roleName || '', newValue: tNode.data?.roleName || '' });
      }
      if ((bNode.data?.responsible || '') !== (tNode.data?.responsible || '')) {
        changes.push({ field: 'Responsable', oldValue: bNode.data?.responsible || '', newValue: tNode.data?.responsible || '' });
      }
      if (bNode.data?.itSystem !== tNode.data?.itSystem) {
        changes.push({ field: 'Sistema TI', oldValue: bNode.data?.itSystem || '', newValue: tNode.data?.itSystem || '' });
      }
      if (bNode.data?.description !== tNode.data?.description) {
        changes.push({ field: 'Descripción', oldValue: bNode.data?.description || '', newValue: tNode.data?.description || '' });
      }
      if (
        bNode.data?.slaDuration?.value !== tNode.data?.slaDuration?.value ||
        bNode.data?.slaDuration?.unit !== tNode.data?.slaDuration?.unit
      ) {
        changes.push({
          field: 'SLA',
          oldValue: `${bNode.data?.slaDuration?.value || 0} ${bNode.data?.slaDuration?.unit || ''}`,
          newValue: `${tNode.data?.slaDuration?.value || 0} ${tNode.data?.slaDuration?.unit || ''}`
        });
      }

      if (changes.length > 0) {
        nodeDiffs.push({
          nodeId: tNode.id,
          standardId: tNode.data?.standardId || 'ID',
          title: tNode.data?.title || 'Actividad',
          changeType: 'MODIFIED',
          changes,
          node: tNode
        });
      }
    }
  });

  // Check removed nodes
  baseNodes.forEach((bNode) => {
    if (!targetNodeMap.has(bNode.id)) {
      nodeDiffs.push({
        nodeId: bNode.id,
        standardId: bNode.data?.standardId || 'ID',
        title: bNode.data?.title || 'Actividad',
        changeType: 'REMOVED',
        changes: [{ field: 'Estado', oldValue: 'Existente en versión base', newValue: 'Eliminado' }],
        node: bNode
      });
    }
  });

  // Compare Edges (agregados, eliminados y modificaciones de etiqueta/extremos/tipo)
  const baseEdges = baseProject.edges || [];
  const targetEdges = targetProject.edges || [];
  const baseEdgeMap = new Map(baseEdges.map((e) => [e.id, e]));
  const targetEdgeMap = new Map(targetEdges.map((e) => [e.id, e]));

  const edgeDiffs: EdgeDiffItem[] = [];

  targetEdges.forEach((tEdge) => {
    const bEdge = baseEdgeMap.get(tEdge.id);
    const tLabel = edgeLabelOf(tEdge);
    if (!bEdge) {
      edgeDiffs.push({
        edgeId: tEdge.id,
        sourceTitle: nodeLabelOf(tEdge.source, targetNodeMap, baseNodeMap),
        targetTitle: nodeLabelOf(tEdge.target, targetNodeMap, baseNodeMap),
        label: tLabel || undefined,
        changeType: 'ADDED'
      });
    } else {
      const changes: DiffFieldChange[] = [];
      const bLabel = edgeLabelOf(bEdge);
      if (bLabel !== tLabel) {
        changes.push({
          field: 'Etiqueta',
          oldValue: bLabel || '(sin etiqueta)',
          newValue: tLabel || '(sin etiqueta)'
        });
      }
      if (bEdge.source !== tEdge.source) {
        changes.push({
          field: 'Origen',
          oldValue: nodeLabelOf(bEdge.source, baseNodeMap, targetNodeMap),
          newValue: nodeLabelOf(tEdge.source, targetNodeMap, baseNodeMap)
        });
      }
      if (bEdge.target !== tEdge.target) {
        changes.push({
          field: 'Destino',
          oldValue: nodeLabelOf(bEdge.target, baseNodeMap, targetNodeMap),
          newValue: nodeLabelOf(tEdge.target, targetNodeMap, baseNodeMap)
        });
      }
      if (Boolean(bEdge.data?.isDefault) !== Boolean(tEdge.data?.isDefault)) {
        changes.push({
          field: 'Flujo por defecto',
          oldValue: bEdge.data?.isDefault ? 'Sí' : 'No',
          newValue: tEdge.data?.isDefault ? 'Sí' : 'No'
        });
      }
      if (Boolean(bEdge.data?.isAssociation) !== Boolean(tEdge.data?.isAssociation)) {
        changes.push({
          field: 'Asociación',
          oldValue: bEdge.data?.isAssociation ? 'Sí' : 'No',
          newValue: tEdge.data?.isAssociation ? 'Sí' : 'No'
        });
      }
      if ((bEdge.data?.routingMode || '') !== (tEdge.data?.routingMode || '')) {
        changes.push({
          field: 'Trazado',
          oldValue: bEdge.data?.routingMode || 'Heredado',
          newValue: tEdge.data?.routingMode || 'Heredado'
        });
      }

      if (changes.length > 0) {
        edgeDiffs.push({
          edgeId: tEdge.id,
          sourceTitle: nodeLabelOf(tEdge.source, targetNodeMap, baseNodeMap),
          targetTitle: nodeLabelOf(tEdge.target, targetNodeMap, baseNodeMap),
          label: tLabel || bLabel || undefined,
          changeType: 'MODIFIED',
          changes
        });
      }
    }
  });

  baseEdges.forEach((bEdge) => {
    if (!targetEdgeMap.has(bEdge.id)) {
      edgeDiffs.push({
        edgeId: bEdge.id,
        sourceTitle: nodeLabelOf(bEdge.source, baseNodeMap, targetNodeMap),
        targetTitle: nodeLabelOf(bEdge.target, baseNodeMap, targetNodeMap),
        label: edgeLabelOf(bEdge) || undefined,
        changeType: 'REMOVED'
      });
    }
  });

  const laneDiffs = compareLanes(
    baseProject.pools?.[0]?.lanes || [],
    targetProject.pools?.[0]?.lanes || []
  );
  const raciDiffs = compareRaciMatrices(baseProject, targetProject);

  const addedNodesCount = nodeDiffs.filter((n) => n.changeType === 'ADDED').length;
  const removedNodesCount = nodeDiffs.filter((n) => n.changeType === 'REMOVED').length;
  const modifiedNodesCount = nodeDiffs.filter((n) => n.changeType === 'MODIFIED').length;

  const addedEdgesCount = edgeDiffs.filter((e) => e.changeType === 'ADDED').length;
  const removedEdgesCount = edgeDiffs.filter((e) => e.changeType === 'REMOVED').length;
  const modifiedEdgesCount = edgeDiffs.filter((e) => e.changeType === 'MODIFIED').length;

  const addedLanesCount = laneDiffs.filter((l) => l.changeType === 'ADDED').length;
  const removedLanesCount = laneDiffs.filter((l) => l.changeType === 'REMOVED').length;
  const modifiedLanesCount = laneDiffs.filter((l) => l.changeType === 'MODIFIED').length;

  const raciAddedCount = raciDiffs.filter((r) => r.changeType === 'ADDED').length;
  const raciRemovedCount = raciDiffs.filter((r) => r.changeType === 'REMOVED').length;
  const raciModifiedCount = raciDiffs.filter((r) => r.changeType === 'MODIFIED').length;
  const raciChangesCount = raciDiffs.length;

  const totalAddedCount = addedNodesCount + addedEdgesCount + addedLanesCount + raciAddedCount;
  const totalRemovedCount = removedNodesCount + removedEdgesCount + removedLanesCount + raciRemovedCount;
  const totalModifiedCount = modifiedNodesCount + modifiedEdgesCount + modifiedLanesCount + raciModifiedCount;

  return {
    baseTitle: baseProject.documentControl.documentTitle,
    baseVersion: baseProject.documentControl.version,
    targetTitle: targetProject.documentControl.documentTitle,
    targetVersion: targetProject.documentControl.version,
    nodeDiffs,
    edgeDiffs,
    laneDiffs,
    raciDiffs,
    summary: {
      addedNodesCount,
      removedNodesCount,
      modifiedNodesCount,
      addedEdgesCount,
      removedEdgesCount,
      modifiedEdgesCount,
      addedLanesCount,
      removedLanesCount,
      modifiedLanesCount,
      raciChangesCount,
      totalAddedCount,
      totalRemovedCount,
      totalModifiedCount,
      hasChanges: totalAddedCount > 0 || totalRemovedCount > 0 || totalModifiedCount > 0
    }
  };
}
