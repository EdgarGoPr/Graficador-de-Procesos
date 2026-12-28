import { Node, Edge } from '@xyflow/react';
import { BpmnNodeData, SequenceFlowData, PoolDefinition } from '../types/process';
import type { ProcessProjectFile } from '../types/project';
import { estimateEdgeEndpointsFromNodes, resolveEdgeControlPoints, type CanvasPoint } from '../utils/edgeControlPoints';

function orientation(a: CanvasPoint, b: CanvasPoint, c: CanvasPoint): number {
  const val = (b.y - a.y) * (c.x - b.x) - (b.x - a.x) * (c.y - b.y);
  if (Math.abs(val) < 1e-3) return 0;
  return val > 0 ? 1 : 2;
}

function segmentsCrossProperly(p1: CanvasPoint, p2: CanvasPoint, q1: CanvasPoint, q2: CanvasPoint): boolean {
  const samePt = (u: CanvasPoint, v: CanvasPoint) => Math.hypot(u.x - v.x, u.y - v.y) < 3;
  if (samePt(p1, q1) || samePt(p1, q2) || samePt(p2, q1) || samePt(p2, q2)) return false;

  const o1 = orientation(p1, p2, q1);
  const o2 = orientation(p1, p2, q2);
  const o3 = orientation(q1, q2, p1);
  const o4 = orientation(q1, q2, p2);
  return o1 !== o2 && o3 !== o4 && o1 !== 0 && o2 !== 0 && o3 !== 0 && o4 !== 0;
}

function hasEdgeSelfLoopOrReversal(pts: CanvasPoint[], source: CanvasPoint, target: CanvasPoint): boolean {
  if (pts.length < 2) return false;
  // Auto-cruce entre segmentos propios de la polilínea
  for (let i = 0; i < pts.length - 1; i++) {
    for (let j = i + 2; j < pts.length - 1; j++) {
      if (segmentsCrossProperly(pts[i], pts[i + 1], pts[j], pts[j + 1])) return true;
    }
  }
  // Retroceso / rulo pronunciado respecto del vector origen -> destino o giro en U < 25°
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq > 400 && pts.length > 2) {
    let prevT = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const t = ((pts[i].x - source.x) * dx + (pts[i].y - source.y) * dy) / lenSq;
      if (t < -0.15 || t > 1.15 || t < prevT - 0.1) {
        return true;
      }
      prevT = t;
    }
  }
  return false;
}

export type IssueSeverity = 'CRITICAL' | 'WARNING' | 'SUGGESTION';
export type IssueCategory = 'TOPOLOGY' | 'BPMN_STANDARDS' | 'ISO_9001_QUALITY' | 'OPERATIONAL_RISK';
export type AuditFocusField = 'title' | 'roleName' | 'itSystem' | 'slaDuration' | 'riskMitigation' | 'conditionText';

export interface AuditPathStep {
  id: string;
  title: string;
  standardId: string;
}

export interface QualityIssue {
  id: string;
  code: string;
  title: string;
  description: string;
  severity: IssueSeverity;
  category: IssueCategory;
  nodeId?: string;
  nodeTitle?: string;
  suggestion: string;
  /** Ruta de subprocesos internos donde vive este elemento ([] = proceso raíz). */
  subProcessPath?: AuditPathStep[];
  /** Ruta legible del nivel (ej. "PRC-5401 › SUB-01 › SUB-02"). */
  levelLabel?: string;
  /** Verdadero si el hallazgo pertenece al nivel que el usuario está mirando actualmente. */
  isCurrentLevel?: boolean;
  /** Campo sugerido a enfocar en Propiedades al pulsar "Corregir". */
  focusField?: AuditFocusField;
}

export function resolveAuditFocusField(code: string): AuditFocusField {
  switch (code) {
    case 'WARN-QUAL-001':
      return 'roleName';
    case 'SUGG-QUAL-002':
      return 'itSystem';
    case 'SUGG-QUAL-003':
      return 'slaDuration';
    case 'WARN-RSK-001':
      return 'riskMitigation';
    case 'WARN-BPMN-003':
      return 'conditionText';
    case 'WARN-QUAL-002':
    default:
      return 'title';
  }
}

export interface QualityAuditReport {
  healthScore: number;
  grade: 'EXCELLENT' | 'GOOD' | 'NEEDS_IMPROVEMENT' | 'CRITICAL';
  gradeLabel: string;
  gradeColor: string;
  issues: QualityIssue[];
  criticalCount: number;
  warningCount: number;
  suggestionCount: number;
  stats: {
    totalNodes: number;
    projectNodeCount: number;
    excludedLaneCount: number;
    excludedNoteCount: number;
    totalEdges: number;
    totalTasks: number;
    totalGateways: number;
    totalCheckpoints: number;
    totalRisks: number;
    unmitigatedRisks: number;
  };
}

export function runQualityAudit(
  nodes: Node<BpmnNodeData>[],
  edges: Edge<SequenceFlowData>[],
  _pools: PoolDefinition[]
): QualityAuditReport {
  const issues: QualityIssue[] = [];

  // Exclude swimlanes and sticky notes for strict BPMN topological analysis
  const excludedLaneCount = nodes.filter((n) => n.type === 'PoolLane').length;
  const excludedNoteCount = nodes.filter((n) => n.type === 'StickyNote').length;
  const functionalNodes = nodes.filter(
    (n) => n.type !== 'PoolLane' && n.type !== 'StickyNote'
  );

  const incomingMap = new Map<string, Edge<SequenceFlowData>[]>();
  const outgoingMap = new Map<string, Edge<SequenceFlowData>[]>();

  functionalNodes.forEach((n) => {
    incomingMap.set(n.id, []);
    outgoingMap.set(n.id, []);
  });

  edges.forEach((e) => {
    if (incomingMap.has(e.target)) {
      incomingMap.get(e.target)!.push(e);
    }
    if (outgoingMap.has(e.source)) {
      outgoingMap.get(e.source)!.push(e);
    }
  });

  const startEvents = functionalNodes.filter((n) => n.type === 'StartEvent');
  const endEvents = functionalNodes.filter((n) => n.type === 'EndEvent');
  const tasks = functionalNodes.filter((n) => n.type?.includes('Task'));
  const gateways = functionalNodes.filter((n) => n.type?.includes('Gateway'));
  const checkpoints = functionalNodes.filter((n) => n.data?.qualityCheckpoint || n.type === 'QualityCheckpointEvent');

  let totalRisks = 0;
  let unmitigatedRisks = 0;
  functionalNodes.forEach((n) => {
    const risks = n.data?.operationalRisks || [];
    totalRisks += risks.length;
    risks.forEach((r) => {
      if (!r.mitigatingControl || r.mitigatingControl.trim() === '') {
        unmitigatedRisks++;
      }
    });
  });

  // 1. TOPOLOGY: Start Event Check
  if (functionalNodes.length > 0 && startEvents.length === 0) {
    issues.push({
      id: 'top-no-start',
      code: 'ERR-TOP-001',
      title: 'Falta Evento de Inicio',
      description: 'El proceso no posee ningún Evento de Inicio (Start Event) que marque el detonante de ejecución.',
      severity: 'CRITICAL',
      category: 'BPMN_STANDARDS',
      suggestion: 'Arrastra un Evento de Inicio (verde) desde la paleta para definir el punto de arranque.'
    });
  }

  // 2. TOPOLOGY: End Event Check
  if (functionalNodes.length > 0 && endEvents.length === 0) {
    issues.push({
      id: 'top-no-end',
      code: 'ERR-TOP-002',
      title: 'Falta Evento de Fin',
      description: 'El proceso no define un Evento de Fin (End Event) que determine la conclusión formal del trámite.',
      severity: 'CRITICAL',
      category: 'BPMN_STANDARDS',
      suggestion: 'Agrega un Evento de Fin (rojo) al final de cada flujo para delimitar el resultado formal.'
    });
  }

  // 3. NODE-LEVEL AUDIT
  functionalNodes.forEach((node) => {
    const data = node.data;
    const incoming = incomingMap.get(node.id) || [];
    const outgoing = outgoingMap.get(node.id) || [];
    const isStart = node.type === 'StartEvent';
    const isEnd = node.type === 'EndEvent';
    const isGateway = node.type?.includes('Gateway');
    const isTask = node.type?.includes('Task');

    // A. Orphan Nodes (no connections at all)
    if (functionalNodes.length > 1 && incoming.length === 0 && outgoing.length === 0) {
      issues.push({
        id: `orphan-${node.id}`,
        code: 'ERR-TOP-003',
        title: `Elemento Huérfano: ${data.title || data.standardId}`,
        description: 'La tarjeta se encuentra aislada sin conectores de entrada ni de salida.',
        severity: 'CRITICAL',
        category: 'TOPOLOGY',
        nodeId: node.id,
        nodeTitle: data.title,
        suggestion: 'Conecta este elemento al flujo secuencial o elimínalo si ya no es requerido.'
      });
      return;
    }

    // B. Dead Ends (Non-End node without outgoing connections)
    if (!isEnd && outgoing.length === 0 && functionalNodes.length > 1) {
      issues.push({
        id: `dead-end-${node.id}`,
        code: 'ERR-TOP-004',
        title: `Rama Muerta (Dead End): ${data.title || data.standardId}`,
        description: 'Esta actividad no tiene salida. Debe conectarse a un siguiente paso o a un Evento de Fin.',
        severity: 'CRITICAL',
        category: 'TOPOLOGY',
        nodeId: node.id,
        nodeTitle: data.title,
        suggestion: 'Crea una conexión desde este nodo hacia la siguiente tarea o hacia un Evento de Fin.'
      });
    }

    // B2. Non-Start nodes without incoming flow (Tareas o pasos desconectados en la entrada)
    if (!isStart && incoming.length === 0 && outgoing.length > 0 && functionalNodes.length > 1) {
      issues.push({
        id: `no-incoming-${node.id}`,
        code: 'ERR-TOP-006',
        title: `${isTask ? 'Tarea' : 'Elemento'} sin flujo de entrada: ${data.title || data.standardId}`,
        description: 'Este paso tiene salida pero no recibe ningún flujo entrante desde el Inicio o un paso anterior.',
        severity: 'CRITICAL',
        category: 'TOPOLOGY',
        nodeId: node.id,
        nodeTitle: data.title,
        suggestion: 'Conecta el Evento de Inicio o la actividad previa hacia la entrada de este elemento.'
      });
    }

    // C. Start Event with Incoming Edges
    if (isStart && incoming.length > 0) {
      issues.push({
        id: `start-incoming-${node.id}`,
        code: 'WARN-BPMN-001',
        title: `Evento de Inicio con Entrada: ${data.standardId}`,
        description: 'Un Evento de Inicio no debería recibir flujos de secuencia según la norma BPMN 2.0.',
        severity: 'WARNING',
        category: 'BPMN_STANDARDS',
        nodeId: node.id,
        nodeTitle: data.title,
        suggestion: 'Elimina las conexiones entrantes al Evento de Inicio.'
      });
    }

    // D. Gateways with only 1 outgoing branch (las compuertas de unión —2 o más entradas— son válidas)
    if (isGateway && outgoing.length === 1 && incoming.length <= 1) {
      issues.push({
        id: `gtw-single-${node.id}`,
        code: 'WARN-BPMN-002',
        title: `Compuerta con Única Salida: ${data.standardId}`,
        description: 'Una compuerta de decisión debe bifurcar en al menos 2 ramas alternativas o paralelas.',
        severity: 'WARNING',
        category: 'BPMN_STANDARDS',
        nodeId: node.id,
        nodeTitle: data.title,
        suggestion: 'Agrega las conexiones hacia los caminos alternativos.'
      });
    }

    // E. Exclusive Gateway missing condition labels
    if (node.type === 'ExclusiveGateway' && outgoing.length > 1) {
      const missingLabels = outgoing.filter((e) => !e.data?.conditionText || e.data.conditionText.trim() === '');
      if (missingLabels.length > 0) {
        issues.push({
          id: `gtw-labels-${node.id}`,
          code: 'WARN-BPMN-003',
          title: `Compuerta XOR sin Etiquetas: ${data.standardId}`,
          description: `Hay ${missingLabels.length} conexión(es) saliente(s) sin texto de condición que aclare la regla de negocio.`,
          severity: 'WARNING',
          category: 'BPMN_STANDARDS',
          nodeId: node.id,
          nodeTitle: data.title,
          suggestion: 'Haz clic en las flechas salientes y define su condición de bifurcación.'
        });
      }
    }

    // F. Task missing Role (acepta roleName específico o responsible definido explícitamente)
    const rawRole = (data.roleName || '').trim();
    const rawResponsible = (data.responsible || '').trim();
    const effectiveRole =
      rawRole && rawRole !== 'Responsable de Área' ? rawRole : rawResponsible || rawRole;
    if (isTask && (!effectiveRole || effectiveRole === 'Responsable de Área')) {
      issues.push({
        id: `task-no-role-${node.id}`,
        code: 'WARN-QUAL-001',
        title: `Tarea sin Rol Específico: ${data.title || data.standardId}`,
        description: 'La actividad no tiene especificado el puesto o rol exacto que debe ejecutarla.',
        severity: 'WARNING',
        category: 'ISO_9001_QUALITY',
        nodeId: node.id,
        nodeTitle: data.title,
        suggestion: 'Edita la tarjeta y asigna el puesto o rol exacto.'
      });
    }

    // F2. Task missing Title (WARN-QUAL-002)
    const normalizedTitle = (data.title || '').trim().toLowerCase();
    const defaultTaskTitles = new Set([
      'nueva tarea de usuario',
      'nueva tarea de servicio / ti',
      'nueva tarea manual',
      'sin título',
      'sin titulo',
      'actividad sin título',
      'actividad sin titulo'
    ]);
    if (isTask && (!normalizedTitle || defaultTaskTitles.has(normalizedTitle))) {
      issues.push({
        id: `task-no-title-${node.id}`,
        code: 'WARN-QUAL-002',
        title: `Tarea sin título: ${data.standardId}`,
        description: 'La tarea no tiene un título descriptivo o conserva el texto por defecto de la paleta.',
        severity: 'WARNING',
        category: 'ISO_9001_QUALITY',
        nodeId: node.id,
        nodeTitle: data.title,
        suggestion: 'Asigna un título claro con verbo en acción en el panel de propiedades.'
      });
    }

    // G. Task missing IT System
    if (isTask && (!data.itSystem || data.itSystem.trim() === '')) {
      issues.push({
        id: `task-no-sys-${node.id}`,
        code: 'SUGG-QUAL-002',
        title: `Sin Herramienta Asignada: ${data.title || data.standardId}`,
        description: 'No se definió qué herramienta, software o método de soporte se utiliza en este paso.',
        severity: 'SUGGESTION',
        category: 'ISO_9001_QUALITY',
        nodeId: node.id,
        nodeTitle: data.title,
        suggestion: 'Especifica la herramienta o soporte utilizado en el panel de propiedades.'
      });
    }

    // H. Task missing SLA / Estimated Duration
    if (isTask && (!data.slaDuration || data.slaDuration.value <= 0)) {
      issues.push({
        id: `task-no-sla-${node.id}`,
        code: 'SUGG-QUAL-003',
        title: `Sin Plazo Estimado: ${data.title || data.standardId}`,
        description: 'La tarea no tiene estimación de plazo de ejecución.',
        severity: 'SUGGESTION',
        category: 'ISO_9001_QUALITY',
        nodeId: node.id,
        nodeTitle: data.title,
        suggestion: 'Indica el plazo estimado (horas o días hábiles) en el panel de propiedades.'
      });
    }

    // I. Operational Risks without mitigation
    if (data.operationalRisks && data.operationalRisks.length > 0) {
      data.operationalRisks.forEach((risk, rIdx) => {
        if (!risk.mitigatingControl || risk.mitigatingControl.trim() === '') {
          issues.push({
            id: `risk-unmitigated-${node.id}-${rIdx}`,
            code: 'WARN-RSK-001',
            title: `Riesgo sin Control Mitigante: ${data.standardId}`,
            description: `El riesgo "${risk.description || risk.riskId}" no tiene definido un control de mitigación.`,
            severity: 'WARNING',
            category: 'OPERATIONAL_RISK',
            nodeId: node.id,
            nodeTitle: data.title,
            suggestion: 'Define el control preventivo o correctivo para mitigar el riesgo operativo.'
          });
        }
      });
    }
  });

  // 4. TOPOLOGY: elementos que no alcanzan ningún fin (bucles sin salida) — ERR-TOP-005 (PST-125).
  //    Las ramas muertas ya se informan como ERR-TOP-004: se toman como "salida" para no duplicar.
  if (endEvents.length > 0) {
    const reaches = new Set<string>(
      functionalNodes
        .filter((n) => n.type === 'EndEvent' || (outgoingMap.get(n.id) || []).length === 0)
        .map((n) => n.id)
    );
    let grew = true;
    while (grew) {
      grew = false;
      edges.forEach((e) => {
        if (reaches.has(e.target) && !reaches.has(e.source) && outgoingMap.has(e.source)) {
          reaches.add(e.source);
          grew = true;
        }
      });
    }
    const trapped = functionalNodes.filter((n) => !reaches.has(n.id));
    if (trapped.length > 0) {
      const names = trapped.map((n) => n.data?.title || n.data?.standardId || n.id);
      const first = trapped[0];
      issues.push({
        id: `no-end-${first.id}`,
        code: 'ERR-TOP-005',
        title: `Bucle sin salida: ${names[0]}`,
        description: `Desde ${trapped.length === 1 ? 'este elemento' : `${trapped.length} elementos (${names.slice(0, 4).join(', ')}${names.length > 4 ? '…' : ''})`} no se alcanza ningún Evento de Fin: el flujo queda girando en un ciclo.`,
        severity: 'CRITICAL',
        category: 'TOPOLOGY',
        nodeId: first.id,
        nodeTitle: first.data?.title,
        suggestion: 'Agrega una salida al ciclo (por ejemplo, una decisión con una rama hacia el siguiente paso o un Evento de Fin).'
      });
    }
  }

  // 5. FLOW GEOMETRY: conectores con bucle/rulo o trayectorias cruzadas (PST-140)
  const edgePolylines: Array<{ edge: Edge<SequenceFlowData>; pts: CanvasPoint[] }> = [];
  for (const e of edges) {
    if (e.source === e.target) {
      issues.push({
        id: `edge-self-${e.id}`,
        code: 'WARN-FLOW-001',
        title: 'Conector en bucle hacia el mismo elemento',
        description: `El conector ${e.id} apunta al mismo nodo de origen y destino, formando un rulo inválido.`,
        severity: 'WARNING',
        category: 'TOPOLOGY',
        nodeId: e.source,
        suggestion: 'Redirigí el extremo hacia otro paso o eliminá el conector.'
      });
      continue;
    }
    const endpoints = estimateEdgeEndpointsFromNodes(e, functionalNodes);
    if (!endpoints) continue;
    const cps = resolveEdgeControlPoints(e.data, endpoints.source, endpoints.target);
    const hasCustomPoints = cps.length > 0;
    const pts = hasCustomPoints
      ? [endpoints.source, ...cps, endpoints.target]
      : endpoints.target.x >= endpoints.source.x
      ? [
          endpoints.source,
          { x: Math.round((endpoints.source.x + endpoints.target.x) / 2), y: endpoints.source.y },
          { x: Math.round((endpoints.source.x + endpoints.target.x) / 2), y: endpoints.target.y },
          endpoints.target
        ]
      : null;

    if (hasCustomPoints && pts && hasEdgeSelfLoopOrReversal(pts, endpoints.source, endpoints.target)) {
      issues.push({
        id: `edge-loop-${e.id}`,
        code: 'WARN-FLOW-001',
        title: 'Conector con rulo o retroceso en su trayectoria',
        description: 'Los puntos de ajuste del conector retroceden o forman un rulo sobre sí mismos.',
        severity: 'WARNING',
        category: 'TOPOLOGY',
        nodeId: e.source,
        suggestion: 'Seleccioná el conector y usá Restablecer o reacomodá sus puntos en el sentido del flujo.'
      });
    }
    if (pts) {
      edgePolylines.push({ edge: e, pts });
    }
  }

  for (let i = 0; i < edgePolylines.length; i++) {
    for (let j = i + 1; j < edgePolylines.length; j++) {
      const a = edgePolylines[i];
      const b = edgePolylines[j];
      if (
        a.edge.source === b.edge.source ||
        a.edge.target === b.edge.target ||
        a.edge.source === b.edge.target ||
        a.edge.target === b.edge.source
      ) {
        continue;
      }
      let crosses = false;
      for (let sa = 0; sa < a.pts.length - 1 && !crosses; sa++) {
        for (let sb = 0; sb < b.pts.length - 1 && !crosses; sb++) {
          if (segmentsCrossProperly(a.pts[sa], a.pts[sa + 1], b.pts[sb], b.pts[sb + 1])) {
            crosses = true;
          }
        }
      }
      if (crosses) {
        issues.push({
          id: `edge-cross-${a.edge.id}-${b.edge.id}`,
          code: 'WARN-FLOW-002',
          title: 'Conectores con trayectorias cruzadas',
          description: 'Dos flujos de secuencia se cruzan en el lienzo, lo que dificulta la lectura del diagrama.',
          severity: 'WARNING',
          category: 'TOPOLOGY',
          nodeId: a.edge.source,
          suggestion: 'Reubicá las tarjetas, agregá puntos de ajuste o ejecutá Auto-Ordenar para eliminar el cruce.'
        });
      }
    }
  }

  // Las sugerencias opcionales no restan puntaje ni provocan no conformidad (U16)
  const criticalCount = issues.filter((i) => i.severity === 'CRITICAL').length;
  const warningCount = issues.filter((i) => i.severity === 'WARNING').length;
  const suggestionCount = issues.filter((i) => i.severity === 'SUGGESTION').length;

  let healthScore = 100 - criticalCount * 15 - warningCount * 5;
  if (functionalNodes.length === 0) healthScore = 100;
  healthScore = Math.max(0, Math.min(100, healthScore));

  let grade: QualityAuditReport['grade'] = 'EXCELLENT';
  let gradeLabel = 'Excelente Calidad Normativa';
  let gradeColor = '#10B981';

  if (criticalCount > 0 && (healthScore < 50 || criticalCount > 2)) {
    grade = 'CRITICAL';
    gradeLabel = 'No Conforme para Auditoría';
    gradeColor = '#EF4444';
  } else if (healthScore < 75 || criticalCount > 0) {
    grade = 'NEEDS_IMPROVEMENT';
    gradeLabel = 'Requiere Correcciones';
    gradeColor = '#F59E0B';
  } else if (healthScore < 90 || warningCount > 0) {
    grade = 'GOOD';
    gradeLabel = 'Buena Conformidad Operativa';
    gradeColor = '#3B82F6';
  }

  return {
    healthScore,
    grade,
    gradeLabel,
    gradeColor,
    issues: issues.map((issue) => ({
      ...issue,
      focusField: issue.focusField || resolveAuditFocusField(issue.code)
    })),
    criticalCount,
    warningCount,
    suggestionCount,
    stats: {
      totalNodes: functionalNodes.length,
      projectNodeCount: nodes.length,
      excludedLaneCount,
      excludedNoteCount,
      totalEdges: edges.length,
      totalTasks: tasks.length,
      totalGateways: gateways.length,
      totalCheckpoints: checkpoints.length,
      totalRisks,
      unmitigatedRisks
    }
  };
}

const MAX_AUDIT_DEPTH = 10;

function extractChildSubProcessGraph(
  subNode: Node<BpmnNodeData>
): { nodes: Node<BpmnNodeData>[]; edges: Edge<SequenceFlowData>[] } | null {
  const data = subNode.data;
  if (!data) return null;
  // Nunca seguir enlaces externos a otros proyectos (PST-207 · 1.4)
  if (data.subProcessCanvas && Array.isArray(data.subProcessCanvas.nodes)) {
    return {
      nodes: data.subProcessCanvas.nodes,
      edges: data.subProcessCanvas.edges || []
    };
  }
  if (data.compressedSnapshot && Array.isArray(data.compressedSnapshot.nodes) && data.compressedSnapshot.nodes.length > 0) {
    const snap = data.compressedSnapshot;
    return {
      nodes: snap.nodes.map((sn) => ({
        id: sn.id,
        type: sn.type || (sn.data?.nodeType as any) || 'UserTask',
        position: { x: sn.relativeX, y: sn.relativeY },
        style: sn.width && sn.height ? { width: sn.width, height: sn.height } : undefined,
        data: sn.data
      })),
      edges: (snap.internalEdges || []).map((se) => ({
        id: se.id,
        source: se.source,
        target: se.target,
        type: 'sequenceFlow',
        data: se.data
      }))
    };
  }
  return null;
}

/**
 * Audita recursivamente todo el árbol del proyecto: proceso raíz y todos sus subprocesos internos
 * (sin seguir enlaces hacia otros proyectos). El puntaje global contempla todos los niveles y
 * no varía al filtrar en la UI por el nivel actual (PST-207 · 1.4).
 */
export function runProjectQualityAudit(
  project: ProcessProjectFile,
  activeSubProcessPath: AuditPathStep[] = []
): QualityAuditReport {
  const rootCode =
    project.documentControl?.documentCode?.trim() ||
    project.documentControl?.documentTitle?.trim() ||
    'Proceso Principal';
  const activeKey = activeSubProcessPath.map((s) => s.id).join('>');

  const allIssues: QualityIssue[] = [];
  const totalStats = {
    totalNodes: 0,
    projectNodeCount: 0,
    excludedLaneCount: 0,
    excludedNoteCount: 0,
    totalEdges: 0,
    totalTasks: 0,
    totalGateways: 0,
    totalCheckpoints: 0,
    totalRisks: 0,
    unmitigatedRisks: 0
  };

  const visitedSubIds = new Set<string>();

  const visitLevel = (
    nodes: Node<BpmnNodeData>[],
    edges: Edge<SequenceFlowData>[],
    path: AuditPathStep[],
    depth: number
  ) => {
    const levelReport = runQualityAudit(nodes, edges, project.pools);
    const levelKey = path.map((s) => s.id).join('>');
    const levelLabel = [rootCode, ...path.map((s) => s.standardId || s.title)].join(' › ');
    const isCurrentLevel = levelKey === activeKey;

    totalStats.totalNodes += levelReport.stats.totalNodes;
    totalStats.projectNodeCount += levelReport.stats.projectNodeCount;
    totalStats.excludedLaneCount += levelReport.stats.excludedLaneCount;
    totalStats.excludedNoteCount += levelReport.stats.excludedNoteCount;
    totalStats.totalEdges += levelReport.stats.totalEdges;
    totalStats.totalTasks += levelReport.stats.totalTasks;
    totalStats.totalGateways += levelReport.stats.totalGateways;
    totalStats.totalCheckpoints += levelReport.stats.totalCheckpoints;
    totalStats.totalRisks += levelReport.stats.totalRisks;
    totalStats.unmitigatedRisks += levelReport.stats.unmitigatedRisks;

    for (const issue of levelReport.issues) {
      allIssues.push({
        ...issue,
        id: `${levelKey || 'root'}::${issue.id}`,
        subProcessPath: path,
        levelLabel,
        isCurrentLevel,
        focusField: issue.focusField || resolveAuditFocusField(issue.code)
      });
    }

    if (depth >= MAX_AUDIT_DEPTH) return;
    for (const node of nodes) {
      if (node.type !== 'SubProcess' || visitedSubIds.has(node.id)) continue;
      const childGraph = extractChildSubProcessGraph(node);
      if (!childGraph) continue;
      visitedSubIds.add(node.id);
      const nextStep: AuditPathStep = {
        id: node.id,
        title: node.data?.title || 'Subproceso',
        standardId: node.data?.standardId || 'SUB'
      };
      visitLevel(childGraph.nodes, childGraph.edges, [...path, nextStep], depth + 1);
    }
  };

  visitLevel(project.nodes || [], project.edges || [], [], 0);

  const criticalCount = allIssues.filter((i) => i.severity === 'CRITICAL').length;
  const warningCount = allIssues.filter((i) => i.severity === 'WARNING').length;
  const suggestionCount = allIssues.filter((i) => i.severity === 'SUGGESTION').length;

  let healthScore = 100 - criticalCount * 15 - warningCount * 5;
  if (totalStats.totalNodes === 0) healthScore = 100;
  healthScore = Math.max(0, Math.min(100, healthScore));

  let grade: QualityAuditReport['grade'] = 'EXCELLENT';
  let gradeLabel = 'Excelente Calidad Normativa';
  let gradeColor = '#10B981';

  if (criticalCount > 0 && (healthScore < 50 || criticalCount > 2)) {
    grade = 'CRITICAL';
    gradeLabel = 'No Conforme para Auditoría';
    gradeColor = '#EF4444';
  } else if (healthScore < 75 || criticalCount > 0) {
    grade = 'NEEDS_IMPROVEMENT';
    gradeLabel = 'Requiere Correcciones';
    gradeColor = '#F59E0B';
  } else if (healthScore < 90 || warningCount > 0) {
    grade = 'GOOD';
    gradeLabel = 'Buena Conformidad Operativa';
    gradeColor = '#3B82F6';
  }

  return {
    healthScore,
    grade,
    gradeLabel,
    gradeColor,
    issues: allIssues,
    criticalCount,
    warningCount,
    suggestionCount,
    stats: totalStats
  };
}
