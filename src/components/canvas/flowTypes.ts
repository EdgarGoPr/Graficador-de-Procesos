/**
 * Fuente única de los componentes de nodo y conector (PST-117).
 * El lienzo, el visor de impresión y la exportación PNG usan exactamente estos
 * mismos componentes, así lo exportado no puede desfasarse de lo que se ve.
 */
import { StartEventNode } from './custom-nodes/StartEventNode';
import { EndEventNode } from './custom-nodes/EndEventNode';
import { TaskNode } from './custom-nodes/TaskNode';
import { GatewayNode } from './custom-nodes/GatewayNode';
import { QualityCheckpointNode } from './custom-nodes/QualityCheckpointNode';
import { TimerBoundaryNode } from './custom-nodes/TimerBoundaryNode';
import { SubProcessNode } from './custom-nodes/SubProcessNode';
import { SwimlaneNode } from './custom-nodes/SwimlaneNode';
import { StickyNoteNode } from './custom-nodes/StickyNoteNode';
import { SequenceFlowEdge } from './custom-edges/SequenceFlowEdge';

export { getHierarchyLevel, sortNodesByHierarchy } from '../../utils/flowHierarchy';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const NODE_TYPES: any = {
  StartEvent: StartEventNode,
  EndEvent: EndEventNode,
  UserTask: TaskNode,
  ServiceTask: TaskNode,
  ManualTask: TaskNode,
  ExclusiveGateway: GatewayNode,
  ParallelGateway: GatewayNode,
  QualityCheckpointEvent: QualityCheckpointNode,
  TimerBoundaryEvent: TimerBoundaryNode,
  SubProcess: SubProcessNode,
  PoolLane: SwimlaneNode,
  StickyNote: StickyNoteNode,
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const EDGE_TYPES: any = {
  sequenceFlow: SequenceFlowEdge,
  smartStep: SequenceFlowEdge,
};
