import type { Edge, Node } from '@xyflow/react';
import { ProcessProjectFile } from '../types/project';
import type { BpmnNodeData, SequenceFlowData } from '../types/process';
import { MasterCatalogsService } from './masterCatalogsService';
import { autoLayoutProcessCanvas, estimateNodeSize } from '../utils/layoutGeometry';
import { buildDiagramFromText, sameRole, type TextToBpmnResult } from './textToBpmn';
import { runQualityAudit } from './qualityLinter';

export { autoLayoutProcessCanvas };

/**
 * 2. GENERADOR DE DIAGRAMA BPMN DESDE TEXTO NATURAL (PST-083, PST-112, PST-123, PST-124)
 *    Las reglas viven en textToBpmn/ (módulo puro y testeado); aquí se integra con el proyecto
 *    y se ordena el resultado sin superposiciones.
 */
export function generateDiagramFromNaturalText(
  project: ProcessProjectFile,
  rawText: string,
  newTitle?: string
): ProcessProjectFile {
  const catalogs = MasterCatalogsService.getCatalogsSync();
  const built = buildDiagramFromText(rawText, catalogs.roles);
  if (!built) return project;
  return applyGeneratedDiagram(project, built, 'replace', newTitle);
}

export type GeneratedApplyMode = 'replace' | 'append';

const isWorkNode = (n: Node<BpmnNodeData>) => n.type !== 'PoolLane' && n.type !== 'StickyNote';

/**
 * Aplica un diagrama generado al proyecto.
 * - 'replace': reemplaza carriles, nodos y conexiones y ordena todo (comportamiento histórico).
 * - 'append': agrega el fragmento a la derecha del contenido actual sin reacomodar lo existente;
 *   reutiliza los carriles con el mismo nombre y agrega los nuevos abajo (PST-124).
 */
export function applyGeneratedDiagram(
  project: ProcessProjectFile,
  built: TextToBpmnResult,
  mode: GeneratedApplyMode,
  newTitle?: string
): ProcessProjectFile {
  if (mode === 'append' && project.nodes.some(isWorkNode)) return appendGeneratedDiagram(project, built);
  return replaceWithGeneratedDiagram(project, built, newTitle);
}

const FRAGMENT_GAP = 160;

function appendGeneratedDiagram(project: ProcessProjectFile, built: TextToBpmnResult): ProcessProjectFile {
  const pool = project.pools[0] || { id: 'pool_1', name: project.documentControl.documentTitle, organization: '', lanes: [] };
  const existingLanes = pool.lanes || [];

  // 1. Carriles: se reutilizan por nombre (alias incluidos); los nuevos van al final.
  const finalLanes = [...existingLanes];
  const usedLaneIds = new Set(existingLanes.map((l) => l.id));
  const laneIdMap = new Map<string, string>();
  built.lanes.forEach((l) => {
    const match = existingLanes.find((e) => sameRole(e.name, l.name));
    if (match) {
      laneIdMap.set(l.id, match.id);
      return;
    }
    let id = l.id;
    for (let k = 2; usedLaneIds.has(id); k++) id = `${l.id}_${k}`;
    usedLaneIds.add(id);
    finalLanes.push({ ...l, id, order: finalLanes.length });
    laneIdMap.set(l.id, id);
  });

  // 2. Identificadores únicos y correlativos por tipo (TSK-07 sigue a TSK-06 existente).
  const usedNodeIds = new Set(project.nodes.map((n) => n.id));
  const maxByPrefix: Record<string, number> = {};
  project.nodes.forEach((n) => {
    const m = /^([A-Z]{3})-(\d+)$/.exec(n.data?.standardId || '');
    if (m) maxByPrefix[m[1]] = Math.max(maxByPrefix[m[1]] || 0, parseInt(m[2], 10));
  });
  const idMap = new Map<string, string>();
  const fragNodes: Node<BpmnNodeData>[] = built.nodes.map((n) => {
    let id = n.id;
    for (let k = 2; usedNodeIds.has(id); k++) id = `${n.id}_${k}`;
    usedNodeIds.add(id);
    idMap.set(n.id, id);
    const prefix = n.data.standardId.slice(0, 3);
    maxByPrefix[prefix] = (maxByPrefix[prefix] || 0) + 1;
    const lane = finalLanes.find((l) => l.id === laneIdMap.get(n.data.laneId))!;
    return {
      ...n,
      id,
      data: {
        ...n.data,
        standardId: `${prefix}-${String(maxByPrefix[prefix]).padStart(2, '0')}`,
        laneId: lane.id,
        laneName: lane.name,
        roleName: lane.role
      }
    };
  });
  const usedEdgeIds = new Set(project.edges.map((e) => e.id));
  const fragEdges: Edge<SequenceFlowData>[] = built.edges.map((e) => {
    const source = idMap.get(e.source)!;
    const target = idMap.get(e.target)!;
    let id = `edge_gen_${source}_${target}`;
    for (let k = 2; usedEdgeIds.has(id); k++) id = `edge_gen_${source}_${target}_${k}`;
    usedEdgeIds.add(id);
    return { ...e, id, source, target, data: { ...(e.data as SequenceFlowData), id, source, target } };
  });

  let nodes: Node<BpmnNodeData>[] = project.nodes.map((n) => ({ ...n, position: { ...n.position }, style: { ...(n.style || {}) } }));
  const laneNodeOf = (laneId: string) => nodes.find((n) => n.type === 'PoolLane' && n.data?.laneId === laneId);

  // 3. El fragmento se ordena solo, con sus carriles en el orden final.
  const fragLanes = finalLanes.filter((l) => fragNodes.some((n) => n.data.laneId === l.id));
  const temp = autoLayoutProcessCanvas({ ...project, pools: [{ ...pool, lanes: fragLanes }], nodes: fragNodes, edges: fragEdges });
  const tempLaneNodes = temp.nodes.filter((n) => n.type === 'PoolLane');
  const tempWork = temp.nodes.filter(isWorkNode);
  const rightOf = (list: Node<BpmnNodeData>[]) => Math.max(0, ...list.map((n) => n.position.x + estimateNodeSize(n).width));
  const offsetX = rightOf(nodes.filter(isWorkNode)) + FRAGMENT_GAP - Math.min(...tempWork.map((n) => n.position.x));

  const geometryKnown = existingLanes.every((l) => typeof laneNodeOf(l.id)?.style?.height === 'number');
  if (!geometryKnown) {
    // El lienzo no tiene franjas de carril dibujadas: el fragmento va a la derecha como bloque,
    // alineado arriba con el contenido actual, sin tocar nada de lo existente.
    const existingWork = nodes.filter(isWorkNode);
    const dy = Math.min(...existingWork.map((n) => n.position.y)) - Math.min(...tempWork.map((n) => n.position.y));
    return {
      ...project,
      documentControl: { ...project.documentControl, updatedAt: new Date().toISOString() },
      pools: [{ ...pool, lanes: finalLanes }, ...project.pools.slice(1)],
      nodes: [
        ...nodes,
        ...tempWork.map((n) => ({ ...n, position: { x: Math.round(n.position.x + offsetX), y: Math.round(n.position.y + dy) } }))
      ],
      edges: [...project.edges, ...fragEdges]
    };
  }

  // 4. Cada carril del fragmento se ubica en su franja; si no entra, la franja crece y lo de abajo baja en bloque.
  fragLanes.forEach((lane) => {
    const tLane = tempLaneNodes.find((n) => n.data?.laneId === lane.id)!;
    const tY = tLane.position.y;
    const tH = Number(tLane.style?.height) || 0;
    const laneWork = tempWork.filter((n) => n.data.laneId === lane.id);
    let target = laneNodeOf(lane.id);
    let top: number;
    let height: number;
    if (target) {
      top = target.position.y;
      const h0 = Number(target.style?.height) || 0;
      if (tH > h0) {
        const delta = tH - h0;
        const oldBottom = top + h0;
        nodes = nodes.map((n) => (n.id !== target!.id && n.position.y >= oldBottom ? { ...n, position: { ...n.position, y: n.position.y + delta } } : n));
        target = laneNodeOf(lane.id)!;
        target.style = { ...(target.style || {}), height: tH };
      }
      height = Math.max(h0, tH);
    } else {
      top = Math.max(0, ...nodes.filter((n) => n.type === 'PoolLane').map((n) => n.position.y + (Number(n.style?.height) || 0)));
      height = tH;
      nodes.push({ ...tLane, id: `node_${lane.id}`, position: { x: 0, y: top } });
    }
    const dy = top + (height - tH) / 2 - tY;
    laneWork.forEach((n) => nodes.push({ ...n, position: { x: Math.round(n.position.x + offsetX), y: Math.round(n.position.y + dy) } }));
  });

  // 5. Los carriles se estiran hasta el nuevo borde derecho.
  const requiredWidth = rightOf(nodes.filter(isWorkNode)) + FRAGMENT_GAP;
  nodes = nodes.map((n) =>
    n.type === 'PoolLane' ? { ...n, style: { ...(n.style || {}), width: Math.max(Number(n.style?.width) || 0, requiredWidth) } } : n
  );

  return {
    ...project,
    documentControl: { ...project.documentControl, updatedAt: new Date().toISOString() },
    pools: [{ ...pool, lanes: finalLanes }, ...project.pools.slice(1)],
    nodes,
    edges: [...project.edges, ...fragEdges]
  };
}

function replaceWithGeneratedDiagram(project: ProcessProjectFile, built: TextToBpmnResult, newTitle?: string): ProcessProjectFile {
  const title = newTitle?.trim() || project.documentControl.documentTitle;
  const updatedProject: ProcessProjectFile = {
    ...project,
    documentControl: {
      ...project.documentControl,
      documentTitle: title,
      processObjective: `Ejecutar de manera controlada y auditable el procedimiento "${title}" cumpliendo los plazos establecidos.`,
      updatedAt: new Date().toISOString()
    },
    pools: [
      {
        id: project.pools[0]?.id || 'pool_1',
        name: title,
        organization: project.documentControl.organizationUnit,
        lanes: built.lanes
      }
    ],
    nodes: built.nodes,
    edges: built.edges
  };

  return autoLayoutProcessCanvas(updatedProject);
}

/**
 * 3. MEDIDOR DE SALUD Y COMPLETITUD DOCUMENTAL DEL PROCESO ("Process Readiness Score" - PST-087)
 */
export interface ProcessReadinessEvaluation {
  scorePercentage: number;
  passedChecks: number;
  totalChecks: number;
  missingTips: string[];
}

export function calculateProcessReadinessScore(project: ProcessProjectFile | null): ProcessReadinessEvaluation {
  if (!project) {
    return { scorePercentage: 0, passedChecks: 0, totalChecks: 8, missingTips: [] };
  }

  const workNodes = project.nodes.filter((n) => n.type !== 'PoolLane' && n.type !== 'StickyNote');
  const hasStart = workNodes.some((n) => n.type === 'StartEvent');
  const hasEnd = workNodes.some((n) => n.type === 'EndEvent');
  const hasTasks = workNodes.filter((n) => n.type !== 'StartEvent' && n.type !== 'EndEvent').length >= 2;
  const hasLanes = (project.pools[0]?.lanes?.length || 0) >= 1;
  const hasConnections = project.edges.length >= Math.max(1, workNodes.length - 1);
  const hasDescriptions = workNodes.some((n) => (n.data?.description || '').trim().length > 5);

  // Controles 7 y 8 (PST-125): el puntaje refleja lo que marca el Auditor de Calidad.
  const audit = runQualityAudit(project.nodes, project.edges, project.pools);
  const critical = audit.issues.filter((i) => i.severity === 'CRITICAL');
  const structural = audit.issues.filter(
    (i) => i.severity === 'WARNING' && (i.category === 'TOPOLOGY' || i.category === 'BPMN_STANDARDS')
  );

  // El orden define qué sugerencia se muestra primero: los errores críticos van adelante.
  const checks = [
    { ok: critical.length === 0, tip: critical.length ? `Corrige en el Auditor: ${critical[0].title}${critical.length > 1 ? ` (+${critical.length - 1})` : ''}` : '' },
    { ok: hasStart, tip: 'Agrega un Evento de Inicio' },
    { ok: hasEnd, tip: 'Agrega un Evento de Fin' },
    { ok: hasTasks, tip: 'Incorpora al menos 2 tareas operativas' },
    { ok: hasLanes, tip: 'Define al menos 1 Carril / Área responsable' },
    { ok: hasConnections, tip: 'Conecta todas las figuras del flujo' },
    { ok: structural.length === 0, tip: structural.length ? `Revisa en el Auditor: ${structural[0].title}${structural.length > 1 ? ` (+${structural.length - 1})` : ''}` : '' },
    { ok: hasDescriptions, tip: 'Completa la descripción en las tareas clave' }
  ];

  const passedChecks = checks.filter((c) => c.ok).length;
  let scorePercentage = Math.round((passedChecks / checks.length) * 100);
  // Con errores críticos el manual no está listo: tope de 60 %.
  if (critical.length > 0) scorePercentage = Math.min(scorePercentage, 60);
  const missingTips = checks.filter((c) => !c.ok).map((c) => c.tip);

  return {
    scorePercentage,
    passedChecks,
    totalChecks: checks.length,
    missingTips
  };
}

