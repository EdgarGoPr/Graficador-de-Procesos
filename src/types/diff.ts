import { Node } from '@xyflow/react';
import { BpmnNodeData } from './process';

export type DiffChangeType = 'ADDED' | 'REMOVED' | 'MODIFIED' | 'UNCHANGED';

export interface DiffFieldChange {
  field: string;
  oldValue: string;
  newValue: string;
}

export interface NodeDiffItem {
  nodeId: string;
  standardId: string;
  title: string;
  changeType: DiffChangeType;
  changes: DiffFieldChange[];
  node: Node<BpmnNodeData>;
}

export interface EdgeDiffItem {
  edgeId: string;
  sourceTitle: string;
  targetTitle: string;
  label?: string;
  changeType: DiffChangeType;
  changes?: DiffFieldChange[];
}

export interface LaneDiffItem {
  laneId: string;
  name: string;
  changeType: DiffChangeType;
  changes: DiffFieldChange[];
}

export interface RaciDiffItem {
  key: string;
  taskId: string;
  taskStandardId: string;
  taskTitle: string;
  laneId: string;
  laneName: string;
  oldRole: string;
  newRole: string;
  changeType: DiffChangeType;
}

export interface ProjectDiffResult {
  baseTitle: string;
  baseVersion: string;
  targetTitle: string;
  targetVersion: string;
  nodeDiffs: NodeDiffItem[];
  edgeDiffs: EdgeDiffItem[];
  laneDiffs: LaneDiffItem[];
  raciDiffs: RaciDiffItem[];
  summary: {
    addedNodesCount: number;
    removedNodesCount: number;
    modifiedNodesCount: number;
    addedEdgesCount: number;
    removedEdgesCount: number;
    modifiedEdgesCount: number;
    addedLanesCount: number;
    removedLanesCount: number;
    modifiedLanesCount: number;
    raciChangesCount: number;
    totalAddedCount: number;
    totalRemovedCount: number;
    totalModifiedCount: number;
    hasChanges: boolean;
  };
}
