import { jsPDF } from 'jspdf';
import type { Edge, Node } from '@xyflow/react';
import type { BpmnNodeData, PoolDefinition, SequenceFlowData } from '../types/process';
import { ProcessManualMetadata, ProcessProjectFile } from '../types/project';
import { generateTechnicalReport } from './topologicalSort';
import { generateSipocMatrix } from './sipocEngine';
import { computeRaciMatrix } from './raciCalculator';
import { renderProjectToPngDataUrl } from './imageExportService';
import type { Size } from '../utils/layoutGeometry';
import { isFunctionalProcessNode, formatSlaDurationEs } from './leadTimeCalculator';
import { formatIso9001Label, resolveIso9001Edition } from './processVersionManager';
import {
  MANUAL_PDF_MARGIN_X_MM,
  PdfPageOrientation,
  PdfTableColumnSpec,
  computeSipocTableColumns,
  computeSignatureCardsHeight,
  computeWrappedRowHeight,
  planRaciTableBlocks,
  sanitizePdfText
} from '../utils/pdfTableLayout';

export const MANUAL_SEAL_SCOPE_NOTE =
  'Alcance: SHA-256 de código, versión, título, cantidad de nodos y conectores y fecha de actualización del proyecto (no del archivo PDF).';

export function buildManualSealPayload(project: ProcessProjectFile): string {
  const dc = project.documentControl;
  return JSON.stringify({
    code: dc.documentCode,
    version: dc.version,
    title: dc.documentTitle,
    nodes: project.nodes.length,
    edges: project.edges.length,
    updatedAt: dc.updatedAt
  });
}

/**
 * Calcula un sello hash SHA-256 (o fallback determinista) para certificar el Manual PDF ISO 9001
 */
async function computeManualHash(content: string): Promise<string> {
  try {
    if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
      const encoder = new TextEncoder();
      const data = encoder.encode(content);
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    }
  } catch { }
  let h = 0x811c9dc5;
  for (let i = 0; i < content.length; i++) {
    h ^= content.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).toUpperCase().padStart(16, '0') + 'ISO9001BPMNV20';
}

/**
 * Devuelve únicamente la ficha complementaria guardada explícitamente por el usuario (sin rellenar sugerencias, C4).
 */
export function getSavedManualMetadata(project: ProcessProjectFile): ProcessManualMetadata {
  return { ...(project.documentControl.manualMetadata || {}) };
}

/**
 * Sugerencia automática para el objetivo del proceso (solo para mostrar como sugerencia en Datos Complementarios, C4).
 */
export function suggestProcessObjective(title: string): string {
  const cleanTitle = title?.trim() || 'este proceso';
  return `Ejecutar de manera controlada y auditable el procedimiento "${cleanTitle}" cumpliendo los plazos establecidos.`;
}

/**
 * Analiza datos clave faltantes antes de exportar el Manual PDF o el Word (C4).
 */
export function analyzeManualMissingData(project: ProcessProjectFile): string[] {
  const dc = project.documentControl;
  const saved = getSavedManualMetadata(project);
  const missing: string[] = [];

  if (!dc.processObjective?.trim()) {
    missing.push('Objetivo del proceso (actualmente saldrá como «Sin definir»).');
  }
  if (!saved.detailedScope?.trim()) {
    missing.push('Alcance operativo detallado (en «Datos Complementarios & Firmas»).');
  }
  if (!saved.operationalPolicies || saved.operationalPolicies.length === 0) {
    missing.push('Políticas y reglas de negocio del procedimiento.');
  }
  if (!saved.kpis || saved.kpis.length === 0) {
    missing.push('Indicadores clave de desempeño (KPIs).');
  }
  if (!saved.reviewedByName?.trim() || !saved.approvedByName?.trim()) {
    missing.push('Firmantes de Revisión y/o Aprobación (en «Datos Complementarios & Firmas»).');
  }

  const activityNodes = (project.nodes || []).filter((n) => {
    if (!isFunctionalProcessNode(n)) return false;
    const t = n.type || n.data?.nodeType;
    return t === 'UserTask' || t === 'ServiceTask' || t === 'ManualTask' || t === 'QualityCheckpointEvent' || t === 'SubProcess';
  });

  if (activityNodes.length > 0) {
    const noSys = activityNodes.filter((n) => !n.data?.itSystem?.trim()).length;
    const noSla = activityNodes.filter((n) => !formatSlaDurationEs(n.data?.slaDuration)).length;
    const noSipoc = activityNodes.filter(
      (n) => (!n.data?.inputs || n.data.inputs.length === 0) && (!n.data?.outputs || n.data.outputs.length === 0)
    ).length;
    const noLegal = activityNodes.filter((n) => !n.data?.legalFramework?.trim()).length;

    if (noSys > 0) missing.push(`${noSys} actividad(es) sin sistema o herramienta asignada.`);
    if (noSla > 0) missing.push(`${noSla} actividad(es) sin plazo SLA cargado.`);
    if (noSipoc > 0) missing.push(`${noSipoc} actividad(es) sin entradas ni salidas definidas (SIPOC).`);
    if (noLegal > 0) missing.push(`${noLegal} actividad(es) sin marco normativo asignado.`);
  }

  return missing;
}

/**
 * Genera sugerencias de la Ficha Complementaria a partir del gráfico (solo visibles como sugerencias en la pestaña correspondiente, C4).
 */
export function generateManualMetadataSuggestions(project: ProcessProjectFile): ProcessManualMetadata {
  return autoGenerateManualMetadataFromGraph({
    ...project,
    documentControl: {
      ...project.documentControl,
      manualMetadata: {}
    }
  });
}

/**
 * Autocompleta sugerencias de la Ficha Complementaria del Manual a partir de todo lo graficado en el lienzo
 */
export function autoGenerateManualMetadataFromGraph(project: ProcessProjectFile): ProcessManualMetadata {
  const dc = project.documentControl;
  const existing = dc.manualMetadata || {};
  const isoLabel = formatIso9001Label(resolveIso9001Edition(project));

  const workNodes = project.nodes.filter((n) => n.type !== 'PoolLane' && n.type !== 'StickyNote');
  const startNode = workNodes.find((n) => n.type === 'StartEvent');
  const endNodes = workNodes.filter((n) => n.type === 'EndEvent');
  const gateways = workNodes.filter((n) => n.type === 'ExclusiveGateway' || n.type === 'ParallelGateway');
  const lanes = project.pools[0]?.lanes || [];

  // 1. Alcance detallado automático
  const startLabel = startNode?.data?.title || 'la recepción de la solicitud inicial';
  const endLabel = endNodes.map((e) => e.data?.title).filter(Boolean).join(' o ') || 'el cierre y archivo de las actuaciones';
  const laneNames = lanes.map((l) => `${l.name} (${l.role})`).join(', ');

  const autoScope =
    `El presente procedimiento inicia operativamente con "${startLabel}" y comprende todas las actividades de validación, procesamiento y control hasta "${endLabel}". ` +
    (laneNames
      ? `Resulta de aplicación obligatoria para las siguientes áreas y roles intervinientes: ${laneNames}.`
      : `Aplica a todas las unidades organizativas vinculadas a ${dc.organizationUnit}.`);

  // 2. Políticas de operación automáticas
  const autoPolicies: string[] = [
    `Toda actuación dentro del procedimiento "${dc.documentTitle}" debe registrarse en los sistemas oficiales dejando trazabilidad de fecha, hora y responsable.`,
    `Los plazos de nivel de servicio (SLA) definidos en cada etapa revisten carácter obligatorio; cualquier desvío superior al 75% del plazo deberá ser informado al responsable del proceso (${dc.authorName}).`
  ];
  const titledGateways = gateways
    .map((g) => g.data?.title?.trim())
    .filter((t): t is string => Boolean(t));
  if (titledGateways.length > 0) {
    autoPolicies.push(
      `Las decisiones operativas en las ${titledGateways.length} compuerta(s) de control (${titledGateways.join(', ')}) deberán contar con fundamentación documental previa a su derivación.`
    );
  }
  const checkpoints = workNodes.filter((n) => n.data?.qualityCheckpoint || n.type === 'QualityCheckpointEvent');
  if (checkpoints.length > 0) {
    autoPolicies.push(
      `No se podrá avanzar a la etapa subsiguiente sin superar los puntos de inspección de calidad establecidos en el flujo.`
    );
  }

  // 3. Sistemas y Registros Asociados extraídos de los nodos
  const recordsSet = new Set<string>();
  workNodes.forEach((n) => {
    if (n.data?.itSystem) recordsSet.add(`Sistema / Herramienta: ${n.data.itSystem}`);
    (n.data?.inputs || []).forEach((inp) => recordsSet.add(`Entrada: ${inp}`));
    (n.data?.outputs || []).forEach((out) => recordsSet.add(`Salida / Entregable: ${out}`));
  });
  if (recordsSet.size === 0) {
    recordsSet.add('Expediente Electrónico / Registro de Actuación');
    recordsSet.add('Formulario de Inicio y Constancia de Cierre');
  }

  // 4. Glosario automático
  const autoGlossary = [
    {
      id: 'gl_1',
      term: 'SLA (Service Level Agreement)',
      definition: 'Acuerdo de Nivel de Servicio que establece el tiempo máximo estándar asignado para completar una actividad del proceso.'
    },
    {
      id: 'gl_2',
      term: 'BPMN 2.0 (ISO/IEC 19510)',
      definition: 'Notación estándar internacional utilizada para modelar gráficamente la secuencia lógica de tareas, eventos, carriles y decisiones.'
    },
    {
      id: 'gl_3',
      term: 'Matriz SIPOC / RACI',
      definition: 'Herramientas de gestión de calidad que identifican Proveedores-Entradas-Proceso-Salidas-Clientes y Roles de Responsabilidad.'
    }
  ];

  // 5. KPIs sugeridos automáticamente
  const report = generateTechnicalReport(dc, project.nodes, project.edges, project.pools);
  const targetCycle = report.totalDirectCycleTimeDays > 0
    ? `<= ${report.totalDirectCycleTimeDays} días hábiles`
    : `<= ${Math.max(report.totalDirectCycleTimeHours, 24)} horas`;

  const autoKpis = [
    {
      id: 'kpi_1',
      name: 'Cumplimiento del Tiempo de Ciclo Total (SLA)',
      formula: '(Trámites finalizados dentro del plazo / Total de trámites finalizados) x 100',
      target: `>= 95% (${targetCycle})`,
      frequency: 'Mensual',
      responsible: dc.authorName || 'Responsable del Proceso'
    },
    {
      id: 'kpi_2',
      name: 'Índice de Conformidad en Primera Instancia (Calidad)',
      formula: '(Expedientes aprobados sin observaciones ni reprocesos / Total tramitados) x 100',
      target: '>= 90%',
      frequency: 'Mensual',
      responsible: dc.organizationUnit || 'Área de Calidad'
    }
  ];

  return {
    detailedScope: existing.detailedScope || autoScope,
    operationalPolicies: existing.operationalPolicies && existing.operationalPolicies.length > 0 ? existing.operationalPolicies : autoPolicies,
    glossary: existing.glossary && existing.glossary.length > 0 ? existing.glossary : autoGlossary,
    kpis: existing.kpis && existing.kpis.length > 0 ? existing.kpis : autoKpis,
    associatedRecords: existing.associatedRecords && existing.associatedRecords.length > 0 ? existing.associatedRecords : Array.from(recordsSet),
    preparedByRole: existing.preparedByRole || 'Analista / Modelador de Procesos',
    reviewedByName: existing.reviewedByName || 'Coordinación de Calidad y Procesos',
    reviewedByRole: existing.reviewedByRole || 'Revisor Técnico ISO 9001',
    approvedByName: existing.approvedByName || 'Dirección General / Autoridad Competente',
    approvedByRole: existing.approvedByRole || 'Director / Titular de Unidad Organizativa',
    effectiveDate: existing.effectiveDate || new Date().toISOString().slice(0, 10),
    additionalObservations:
      existing.additionalObservations ||
      `Documento generado de forma estandarizada mediante ProcesStudio BPMN 2.0 & ${isoLabel}.`
  };
}

export interface SubProcessManualStep {
  hierarchicalStepNumber: string;
  standardId: string;
  title: string;
  description: string;
  role: string;
  lane: string;
  itSystem: string;
  sla: string;
  deliverables: string;
  precedingConditions: string;
  legalArticle: string;
  qualityCheck?: string;
}

export interface SubProcessManualSection {
  sectionCode: string;
  parentStepNumber: string;
  nodeId: string;
  standardId: string;
  title: string;
  description: string;
  syntheticProject: ProcessProjectFile;
  steps: SubProcessManualStep[];
}

function isSubProcessNode(node: Node<BpmnNodeData>): boolean {
  return node.type === 'SubProcess' || node.data?.nodeType === 'SubProcess';
}

function resolveSubProcessGraphForManual(
  node: Node<BpmnNodeData>,
  parentPools: PoolDefinition[]
): { nodes: Node<BpmnNodeData>[]; edges: Edge<SequenceFlowData>[]; pools: PoolDefinition[] } {
  const data = node.data;
  const fallbackLanes = parentPools[0]?.lanes || [];

  const buildPoolsFromNodes = (rawNodes: Node<BpmnNodeData>[]): PoolDefinition[] => {
    const laneNodes = rawNodes.filter((n) => n.type === 'PoolLane');
    if (laneNodes.length > 0) {
      return [
        {
          id: `pool_${node.id}`,
          name: data?.title || 'Subproceso',
          organization: parentPools[0]?.organization || '',
          lanes: laneNodes.map((ln, idx) => ({
            id: String(ln.data?.laneId || ln.id),
            name: String(ln.data?.laneName || ln.data?.title || 'Carril'),
            role: String(ln.data?.roleName || ln.data?.laneName || 'Responsable'),
            system: String(ln.data?.itSystem || ''),
            colorHex: String(ln.data?.customBorderColor || '#38BDF8'),
            order: idx
          }))
        }
      ];
    }
    return parentPools.length > 0
      ? parentPools
      : [
          {
            id: `pool_${node.id}`,
            name: data?.title || 'Subproceso',
            organization: '',
            lanes: fallbackLanes
          }
        ];
  };

  if (data?.subProcessCanvas && Array.isArray(data.subProcessCanvas.nodes) && data.subProcessCanvas.nodes.length > 0) {
    const nodes = data.subProcessCanvas.nodes;
    const edges = data.subProcessCanvas.edges || [];
    return { nodes, edges, pools: buildPoolsFromNodes(nodes) };
  }

  if (data?.compressedSnapshot && Array.isArray(data.compressedSnapshot.nodes) && data.compressedSnapshot.nodes.length > 0) {
    const nodes: Node<BpmnNodeData>[] = data.compressedSnapshot.nodes.map((cn) => ({
      id: cn.id,
      type: cn.type || cn.data?.nodeType || 'UserTask',
      position: { x: 120 + (cn.relativeX || 0), y: 80 + (cn.relativeY || 0) },
      data: cn.data
    }));
    const edges: Edge<SequenceFlowData>[] = (data.compressedSnapshot.internalEdges || []).map((ie) => ({
      id: ie.id,
      source: ie.source,
      target: ie.target,
      type: 'sequenceFlow',
      data: ie.data
    }));
    return { nodes, edges, pools: buildPoolsFromNodes(nodes) };
  }

  if (Array.isArray(data?.subProcessSteps) && data.subProcessSteps.length > 0) {
    const sorted = [...data.subProcessSteps].sort((a, b) => (a.stepNumber || 0) - (b.stepNumber || 0));
    const subPrefix = data.standardId || 'SUB';
    const parseStepIsoSla = (dur?: string) => {
      if (!dur) return undefined;
      const dMatch = /^P(\d+)D$/i.exec(dur.trim());
      if (dMatch) return { value: Number(dMatch[1]), unit: 'BUSINESS_DAYS' as const, iso8601String: dur.trim(), isPeremptory: false };
      const hMatch = /^PT(\d+)H$/i.exec(dur.trim());
      if (hMatch) return { value: Number(hMatch[1]), unit: 'HOURS' as const, iso8601String: dur.trim(), isPeremptory: false };
      return undefined;
    };
    const nodes: Node<BpmnNodeData>[] = sorted.map((step, idx) => ({
      id: step.id || `${node.id}_step_${idx + 1}`,
      type: 'UserTask',
      position: { x: 80 + idx * 270, y: 120 },
      data: {
        standardId: `${subPrefix}-STP-${String(idx + 1).padStart(2, '0')}`,
        title: step.title || `Paso ${idx + 1}`,
        description: step.description || '',
        nodeType: 'UserTask',
        laneId: '',
        laneName: step.role || data.laneName || 'General',
        roleName: step.role || 'Responsable',
        itSystem: step.system || data.itSystem || '',
        legalFramework: data.legalFramework || '',
        slaDuration: parseStepIsoSla(step.duration),
        inputs: step.inputs || [],
        outputs: step.outputs || [],
        operationalRisks: [],
        tags: []
      }
    }));
    const edges: Edge<SequenceFlowData>[] = [];
    for (let i = 0; i < nodes.length - 1; i++) {
      edges.push({
        id: `${node.id}_edge_${i + 1}`,
        source: nodes[i].id,
        target: nodes[i + 1].id,
        type: 'sequenceFlow',
        data: {
          id: `${node.id}_edge_${i + 1}`,
          source: nodes[i].id,
          target: nodes[i + 1].id
        }
      });
    }
    return { nodes, edges, pools: buildPoolsFromNodes(nodes) };
  }

  return { nodes: [], edges: [], pools: parentPools };
}

/**
 * Extrae las secciones de detalle de cada subproceso ordenadas según el paso del
 * proceso principal y numeradas jerárquicamente (`<paso>.1`, `<paso>.2`...) (A8).
 */
export function extractSubProcessManualSections(project: ProcessProjectFile): SubProcessManualSection[] {
  const sections: SubProcessManualSection[] = [];
  const visited = new Set<string>();

  const collectFromGraph = (
    nodes: Node<BpmnNodeData>[],
    edges: Edge<SequenceFlowData>[],
    pools: PoolDefinition[],
    parentPrefix: string
  ) => {
    const report = generateTechnicalReport(project.documentControl, nodes, edges, pools);
    const subNodes = nodes.filter(isSubProcessNode);
    if (subNodes.length === 0) return;

    const orderedSubs: Array<{ node: Node<BpmnNodeData>; stepNum: string }> = [];
    const seenSubIds = new Set<string>();

    for (const step of report.chronologicalSteps) {
      if (step.nodeType !== 'SubProcess') continue;
      const match = subNodes.find(
        (n) => !seenSubIds.has(n.id) && (n.data?.standardId === step.standardId || n.data?.title === step.title)
      );
      if (match) {
        seenSubIds.add(match.id);
        const stepNum = parentPrefix ? `${parentPrefix}.${step.stepNumber}` : String(step.stepNumber);
        orderedSubs.push({ node: match, stepNum });
      }
    }

    let fallbackCounter = report.chronologicalSteps.length;
    for (const sub of subNodes) {
      if (seenSubIds.has(sub.id)) continue;
      fallbackCounter++;
      const stepNum = parentPrefix ? `${parentPrefix}.${fallbackCounter}` : String(fallbackCounter);
      orderedSubs.push({ node: sub, stepNum });
    }

    for (const { node: subNode, stepNum } of orderedSubs) {
      if (visited.has(subNode.id)) continue;
      visited.add(subNode.id);

      const { nodes: innerNodes, edges: innerEdges, pools: innerPools } = resolveSubProcessGraphForManual(subNode, pools);
      const innerFunctional = innerNodes.filter(isFunctionalProcessNode);
      if (innerFunctional.length === 0) continue;

      const syntheticProject: ProcessProjectFile = {
        ...project,
        documentControl: {
          ...project.documentControl,
          documentTitle: subNode.data?.title || subNode.data?.standardId || 'Subproceso'
        },
        pools: innerPools,
        nodes: innerNodes,
        edges: innerEdges
      };

      const innerReport = generateTechnicalReport(
        syntheticProject.documentControl,
        innerNodes,
        innerEdges,
        innerPools
      );

      const nodeByStandardId = new Map(innerFunctional.map((n) => [n.data?.standardId, n]));
      const fallbackSteps = subNode.data?.subProcessSteps || [];

      const steps: SubProcessManualStep[] =
        innerReport.chronologicalSteps.length > 0
          ? innerReport.chronologicalSteps.map((s, idx) => {
              const matched = nodeByStandardId.get(s.standardId);
              return {
                hierarchicalStepNumber: `${stepNum}.${idx + 1}`,
                standardId: s.standardId,
                title: s.title || matched?.data?.title || `Actividad ${idx + 1}`,
                description: (matched?.data?.description || '').trim(),
                role: s.role,
                lane: s.lane,
                itSystem: s.itSystem,
                sla: s.sla,
                deliverables: s.deliverables,
                precedingConditions: s.precedingConditions,
                legalArticle: s.legalArticle,
                qualityCheck: s.qualityCheck
              };
            })
          : fallbackSteps.map((s, idx) => ({
              hierarchicalStepNumber: `${stepNum}.${idx + 1}`,
              standardId: `${subNode.data?.standardId || 'SUB'}-STP-${String(idx + 1).padStart(2, '0')}`,
              title: s.title || `Paso ${idx + 1}`,
              description: (s.description || '').trim(),
              role: s.role || 'Sin definir',
              lane: subNode.data?.laneName || 'General',
              itSystem: s.system || 'Sin definir',
              sla: s.duration || 'Sin definir',
              deliverables: s.outputs && s.outputs.length > 0 ? s.outputs.join(', ') : 'Sin definir',
              precedingConditions: s.inputs && s.inputs.length > 0 ? s.inputs.join(', ') : 'Secuencia del subproceso',
              legalArticle: 'Sin definir'
            }));

      sections.push({
        sectionCode: `4.${stepNum}`,
        parentStepNumber: stepNum,
        nodeId: subNode.id,
        standardId: subNode.data?.standardId || 'SUB',
        title: subNode.data?.title || subNode.data?.standardId || 'Subproceso',
        description: (subNode.data?.description || '').trim(),
        syntheticProject,
        steps
      });

      collectFromGraph(innerNodes, innerEdges, innerPools, stepNum);
    }
  };

  collectFromGraph(project.nodes || [], project.edges || [], project.pools || [], '');
  return sections;
}

export const MANUAL_PDF_MAX_BYTES = 5 * 1024 * 1024;

export function createManualPdfDocument(): jsPDF {
  return new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true
  });
}

export function resolvePdfImageFormat(dataUrl: string): 'PNG' | 'JPEG' {
  return /^data:image\/jpe?g/i.test(dataUrl) ? 'JPEG' : 'PNG';
}

export function embedDiagramImageInPdf(
  pdf: jsPDF,
  diagramDataUrl: string,
  xMm: number,
  yMm: number,
  widthMm: number,
  heightMm: number
): void {
  pdf.addImage(
    diagramDataUrl,
    resolvePdfImageFormat(diagramDataUrl),
    xMm,
    yMm,
    widthMm,
    heightMm,
    undefined,
    'MEDIUM'
  );
}

/**
 * Compila y descarga el Manual Oficial de Procedimientos Estandarizado en PDF (PST-084)
 */
export async function exportFullStandardizedManualPdf(
  project: ProcessProjectFile,
  measuredSizes?: Record<string, Size>
): Promise<string> {
  const dc = project.documentControl;
  const isoLabel = formatIso9001Label(resolveIso9001Edition(project));
  const meta = getSavedManualMetadata(project);
  const report = generateTechnicalReport(dc, project.nodes, project.edges, project.pools);
  const subProcessSections = extractSubProcessManualSections(project);
  const sipocRows = generateSipocMatrix(project.nodes, project.edges, project.pools);
  const raciData = computeRaciMatrix(project.nodes, project.edges, project.pools, project.raciOverrides);

  // Intentar renderizar imagen HD del diagrama del lienzo para incrustar en el PDF
  let diagramDataUrl: string | null = null;
  try {
    diagramDataUrl = await renderProjectToPngDataUrl(project, 1.8, 'light', measuredSizes);
  } catch (err) {
    console.warn('No se pudo rasterizar imagen del diagrama para PDF, continuando con tablas:', err);
  }

  const subProcessDiagrams = new Map<string, string>();
  for (const subSec of subProcessSections) {
    try {
      const subDataUrl = await renderProjectToPngDataUrl(subSec.syntheticProject, 1.8, 'light', measuredSizes);
      subProcessDiagrams.set(subSec.nodeId, subDataUrl);
    } catch {
      // Continuar con el detalle tabular si falla la rasterización en entorno sin DOM
    }
  }

  const hashPayload = buildManualSealPayload(project);
  const integrityHash = await computeManualHash(hashPayload);

  const pdf = createManualPdfDocument();

  const pageState: { orientation: PdfPageOrientation } = { orientation: 'portrait' };
  const marginX = MANUAL_PDF_MARGIN_X_MM;
  const getPageWidth = () => pdf.internal.pageSize.getWidth();
  const getPageHeight = () => pdf.internal.pageSize.getHeight();
  const getContentWidth = () => getPageWidth() - marginX * 2;
  // Compatibilidad para secciones fijas iniciales en vertical (Portada)
  const pageWidth = getPageWidth(); // 210
  const contentWidth = pageWidth - marginX * 2;
  let cursorY = 32;

  const statusMap: Record<string, string> = {
    DRAFT: 'BORRADOR EN ELABORACIÓN',
    IN_REVIEW: 'EN REVISIÓN TÉCNICA',
    APPROVED: 'APROBADO FORMALMENTE',
    EFFECTIVE: 'VIGENTE / PUBLICADO'
  };

  const addManualPage = (orientation: PdfPageOrientation = pageState.orientation) => {
    pdf.addPage('a4', orientation);
    pageState.orientation = orientation;
    cursorY = 32;
  };

  const ensureSpace = (neededMm: number, onNewPage?: () => void) => {
    if (cursorY + neededMm > getPageHeight() - 20) {
      addManualPage(pageState.orientation);
      onNewPage?.();
    }
  };

  const drawSectionHeading = (num: string, title: string) => {
    ensureSpace(16);
    cursorY += 3;
    const cw = getContentWidth();
    pdf.setFillColor(15, 23, 42); // Slate 900
    pdf.roundedRect(marginX, cursorY, cw, 8.5, 1.5, 1.5, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(255, 255, 255);
    pdf.text(sanitizePdfText(`${num}. ${title.toUpperCase()}`), marginX + 3.5, cursorY + 5.7);
    pdf.setTextColor(15, 23, 42);
    cursorY += 12;
  };

  const drawParagraph = (text: string, fontSize = 9, bold = false) => {
    if (!text) return;
    const cw = getContentWidth();
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setFontSize(fontSize);
    pdf.setTextColor(30, 41, 59);
    const lines = pdf.splitTextToSize(sanitizePdfText(text), cw - 2);
    ensureSpace(lines.length * 4.5 + 3);
    pdf.text(lines, marginX + 1, cursorY);
    cursorY += lines.length * 4.5 + 2;
  };

  const drawDataTable = (
    columns: PdfTableColumnSpec[],
    rows: Array<Record<string, string>>,
    options?: {
      fontSize?: number;
      headerFontSize?: number;
      lineHeightMm?: number;
      highlightRaciCells?: boolean;
    }
  ) => {
    const bodyFontSize = options?.fontSize ?? 7;
    const headerFontSize = options?.headerFontSize ?? 7;
    const lineHeightMm = options?.lineHeightMm ?? 3.4;
    const padX = 1.8;
    const padY = 2.0;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(headerFontSize);
    const headerWrapped = columns.map((col) =>
      pdf.splitTextToSize(sanitizePdfText(col.label), Math.max(8, col.width - padX * 2)) as string[]
    );
    const headerHeight = computeWrappedRowHeight(
      headerWrapped.map((l) => l.length),
      lineHeightMm,
      2.0,
      7.5
    );

    const drawHeaderRow = () => {
      let x = marginX;
      columns.forEach((col, cIdx) => {
        pdf.setFillColor(30, 41, 59); // Slate 800
        pdf.setDrawColor(148, 163, 184);
        pdf.rect(x, cursorY, col.width, headerHeight, 'FD');

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(headerFontSize);
        pdf.setTextColor(255, 255, 255);
        const lines = headerWrapped[cIdx];
        const textBlockH = lines.length * lineHeightMm;
        const startY = cursorY + (headerHeight - textBlockH) / 2 + lineHeightMm * 0.78;
        if (col.align === 'center') {
          lines.forEach((ln, lIdx) => {
            pdf.text(ln, x + col.width / 2, startY + lIdx * lineHeightMm, { align: 'center' });
          });
        } else {
          pdf.text(lines, x + padX, startY);
        }
        x += col.width;
      });
      cursorY += headerHeight;
    };

    // Asegurar al menos encabezado + primera fila en la misma página
    ensureSpace(headerHeight + 10);
    drawHeaderRow();

    rows.forEach((rowObj, rIdx) => {
      pdf.setFontSize(bodyFontSize);
      const cellLines = columns.map((col, colIdx) => {
        pdf.setFont('helvetica', colIdx === 0 ? 'bold' : 'normal');
        const rawVal = rowObj[col.key] ?? '';
        const textVal = sanitizePdfText(rawVal);
        return pdf.splitTextToSize(textVal || ' ', Math.max(8, col.width - padX * 2)) as string[];
      });

      const rowHeight = computeWrappedRowHeight(
        cellLines.map((l) => l.length),
        lineHeightMm,
        padY,
        7.5
      );

      if (cursorY + rowHeight > getPageHeight() - 20) {
        addManualPage(pageState.orientation);
        drawHeaderRow();
      }

      let x = marginX;
      columns.forEach((col, colIdx) => {
        const rawVal = sanitizePdfText(rowObj[col.key] ?? '');
        const isRaciBadge =
          Boolean(options?.highlightRaciCells) &&
          col.key.startsWith('role:') &&
          ['A/R', 'R', 'A', 'C', 'I'].includes(rawVal);

        if (isRaciBadge) {
          if (rawVal === 'A/R' || rawVal === 'A') {
            pdf.setFillColor(224, 242, 254); // Sky 100
          } else if (rawVal === 'R') {
            pdf.setFillColor(220, 252, 231); // Emerald 100
          } else {
            pdf.setFillColor(241, 245, 249); // Slate 100
          }
        } else if (rIdx % 2 === 0) {
          pdf.setFillColor(255, 255, 255);
        } else {
          pdf.setFillColor(248, 250, 252);
        }

        pdf.setDrawColor(203, 213, 225);
        pdf.rect(x, cursorY, col.width, rowHeight, 'FD');

        pdf.setFont('helvetica', colIdx === 0 || isRaciBadge ? 'bold' : 'normal');
        pdf.setFontSize(bodyFontSize);
        if (isRaciBadge && (rawVal === 'A/R' || rawVal === 'A')) {
          pdf.setTextColor(3, 105, 161);
        } else if (isRaciBadge && rawVal === 'R') {
          pdf.setTextColor(4, 120, 87);
        } else if (colIdx === 0) {
          pdf.setTextColor(15, 23, 42);
        } else {
          pdf.setTextColor(51, 65, 85);
        }

        const lines = cellLines[colIdx];
        const textStartY = cursorY + padY + lineHeightMm * 0.78;
        if (col.align === 'center') {
          lines.forEach((ln, lIdx) => {
            pdf.text(ln, x + col.width / 2, textStartY + lIdx * lineHeightMm, { align: 'center' });
          });
        } else {
          pdf.text(lines, x + padX, textStartY);
        }

        x += col.width;
      });

      cursorY += rowHeight;
    });

    cursorY += 4;
  };

  // ==========================================================================
  // SECCIÓN 1: FICHA INSTITUCIONAL Y RESUMEN EJECUTIVO
  // ==========================================================================
  pdf.setFillColor(241, 245, 249);
  pdf.setDrawColor(203, 213, 225);
  pdf.roundedRect(marginX, cursorY, contentWidth, 28, 2, 2, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(2, 132, 199);
  pdf.text(`MANUAL OFICIAL DE PROCEDIMIENTOS • ESTÁNDAR BPMN 2.0 & ${isoLabel}`, marginX + 4, cursorY + 6);

  pdf.setFontSize(14);
  pdf.setTextColor(15, 23, 42);
  const titleLines = pdf.splitTextToSize(dc.documentTitle.toUpperCase(), contentWidth - 65);
  pdf.text(titleLines.slice(0, 2), marginX + 4, cursorY + 13);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(71, 85, 105);
  pdf.text(`Unidad Organizativa: ${dc.organizationUnit}`, marginX + 4, cursorY + 23);

  // Caja derecha de metadatos en portada
  const boxX = pageWidth - marginX - 56;
  pdf.setFillColor(255, 255, 255);
  pdf.roundedRect(boxX, cursorY + 3, 53, 22, 1.5, 1.5, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(15, 23, 42);
  pdf.text(`CÓDIGO: ${dc.documentCode}`, boxX + 3, cursorY + 8.5);
  pdf.text(`VERSIÓN: v${dc.version}`, boxX + 3, cursorY + 13.5);
  pdf.setFontSize(7);
  pdf.setTextColor(2, 132, 199);
  pdf.text(`ESTADO: ${statusMap[dc.status] || dc.status}`, boxX + 3, cursorY + 18.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text(`VIGENCIA: ${meta.effectiveDate || 'Sin definir'}`, boxX + 3, cursorY + 23);

  cursorY += 33;

  // Cuadro de métricas clave (4 tarjetas)
  const cardW = (contentWidth - 9) / 4;
  const metrics = [
    {
      label: 'TIEMPO DE CICLO (SLA)',
      val: report.totalDirectCycleTimeDays > 0 ? `${report.totalDirectCycleTimeDays} Días Háb.` : `${report.totalDirectCycleTimeHours} Horas`
    },
    {
      label: 'ACTIVIDADES DEL FLUJO',
      val: `${report.chronologicalSteps.length} Etapas BPMN`
    },
    {
      label: 'CARRILES / ROLES',
      val: `${project.pools[0]?.lanes?.length || 1} Áreas`
    },
    {
      label: 'CONTROLES Y RIESGOS',
      val: `${report.checkpointCount ?? report.chronologicalSteps.filter((s) => s.isQualityControl || Boolean(s.qualityCheck)).length} QC / ${report.riskMatrix.length} Riesgos`
    }
  ];

  metrics.forEach((m, idx) => {
    const x = marginX + idx * (cardW + 3);
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(226, 232, 240);
    pdf.roundedRect(x, cursorY, cardW, 14, 1.5, 1.5, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(6.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(m.label, x + 2.5, cursorY + 5);
    pdf.setFontSize(9.5);
    pdf.setTextColor(15, 23, 42);
    pdf.text(m.val, x + 2.5, cursorY + 11);
  });

  cursorY += 18;

  // 1. OBJETIVO Y ALCANCE
  drawSectionHeading('1', 'Objetivo, Alcance Operativo y Marco Normativo');
  drawParagraph('1.1. Objetivo del Proceso:', 9, true);
  drawParagraph(dc.processObjective?.trim() || 'Sin definir');

  drawParagraph('1.2. Alcance Detallado:', 9, true);
  drawParagraph(meta.detailedScope?.trim() || 'Sin definir');

  drawParagraph('1.3. Marco Normativo y Legal Aplicable:', 9, true);
  const norms = dc.legalNormativeBasis && dc.legalNormativeBasis.length > 0
    ? dc.legalNormativeBasis.map((n) => `• ${n}`).join('\n')
    : 'Sin definir';
  drawParagraph(norms, 8.5);

  // 2. POLÍTICAS DE OPERACIÓN, GLOSARIO Y KPIs
  drawSectionHeading('2', 'Políticas de Operación, Reglas de Negocio e Indicadores (KPIs)');
  drawParagraph('2.1. Políticas y Reglas de Negocio:', 9, true);
  if (meta.operationalPolicies && meta.operationalPolicies.length > 0) {
    meta.operationalPolicies.forEach((pol, i) => {
      drawParagraph(`${i + 1}. ${pol}`, 8.5);
    });
  } else {
    drawParagraph('Sin definir', 8.5);
  }

  ensureSpace(16);
  drawParagraph('2.2. Indicadores Clave de Desempeño (KPIs del Proceso):', 9, true);
  if (meta.kpis && meta.kpis.length > 0) {
    meta.kpis.forEach((k) => {
      ensureSpace(12);
      pdf.setFillColor(248, 250, 252);
      pdf.setDrawColor(203, 213, 225);
      pdf.roundedRect(marginX, cursorY, contentWidth, 11, 1, 1, 'FD');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.setTextColor(15, 23, 42);
      pdf.text(`KPI: ${k.name}  |  Meta: ${k.target}  |  Frecuencia: ${k.frequency}`, marginX + 2.5, cursorY + 4.5);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      pdf.setTextColor(71, 85, 105);
      pdf.text(`Fórmula: ${k.formula}  •  Responsable: ${k.responsible}`, marginX + 2.5, cursorY + 9);
      cursorY += 13;
    });
  } else {
    drawParagraph('Sin definir', 8.5);
  }

  if (meta.glossary && meta.glossary.length > 0) {
    drawParagraph('2.3. Glosario de Términos y Definiciones:', 9, true);
    meta.glossary.forEach((g) => {
      drawParagraph(`• ${g.term}: ${g.definition}`, 8.5);
    });
  }

  // ==========================================================================
  // SECCIÓN 3: MAPA GRÁFICO DEL PROCESO (DIAGRAMA BPMN EMBEBIDO)
  // ==========================================================================
  drawSectionHeading('3', 'Mapa Gráfico del Proceso (Diagrama BPMN 2.0)');
  if (diagramDataUrl) {
    try {
      const imgProps = pdf.getImageProperties(diagramDataUrl);
      const maxW = contentWidth;
      const maxH = 115;
      const ratio = Math.min(maxW / imgProps.width, maxH / imgProps.height);
      const drawW = imgProps.width * ratio;
      const drawH = imgProps.height * ratio;

      ensureSpace(drawH + 10);
      pdf.setFillColor(255, 255, 255);
      pdf.setDrawColor(203, 213, 225);
      pdf.roundedRect(marginX, cursorY, contentWidth, drawH + 6, 1.5, 1.5, 'FD');
      const offsetX = marginX + (contentWidth - drawW) / 2;
      embedDiagramImageInPdf(pdf, diagramDataUrl, offsetX, cursorY + 3, drawW, drawH);
      cursorY += drawH + 10;
    } catch {
      drawParagraph('El diagrama gráfico se adjunta en las láminas técnicas del proyecto.', 8.5);
    }
  } else {
    drawParagraph('Diagrama modelado bajo estándar ISO/IEC 19510 (BPMN 2.0) con representación secuencial en la sección siguiente.', 8.5);
  }

  // ==========================================================================
  // SECCIÓN 4: DESCRIPCIÓN DETALLADA PASO A PASO DE ACTIVIDADES
  // ==========================================================================
  drawSectionHeading('4', 'Descripción Secuencial Paso a Paso de Actividades del Proceso');

  report.chronologicalSteps.forEach((step) => {
    ensureSpace(26);
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(203, 213, 225);

    const descLines = pdf.splitTextToSize(
      `Condición previa: ${step.precedingConditions} | Entregable: ${step.deliverables}`,
      contentWidth - 8
    );
    const hasExtras = Boolean(step.qualityCheck) || Boolean(step.legalArticle);
    const boxHeight = 14 + descLines.length * 4 + (hasExtras ? 9 : 0);

    ensureSpace(boxHeight + 4);
    pdf.roundedRect(marginX, cursorY, contentWidth, boxHeight, 1.5, 1.5, 'FD');

    // Cabecera del paso
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(2, 132, 199);
    pdf.text(`PASO ${step.stepNumber} [${step.standardId}] — ${step.title}`, marginX + 3, cursorY + 5);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(71, 85, 105);
    pdf.text(
      `Área / Carril: ${step.lane}  |  Rol: ${step.role}  |  Sistema: ${step.itSystem}  |  SLA: ${step.sla}`,
      marginX + 3,
      cursorY + 9.5
    );

    // Descripción
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(30, 41, 59);
    pdf.text(descLines, marginX + 3, cursorY + 14.5);

    if (hasExtras) {
      const extraY = cursorY + 14 + descLines.length * 4;
      pdf.setFont('helvetica', 'italic');
      pdf.setFontSize(7);
      pdf.setTextColor(100, 116, 139);
      const ioText = [
        step.legalArticle ? `Marco: ${step.legalArticle}` : '',
        step.qualityCheck ? `Control QC: ${step.qualityCheck}` : ''
      ]
        .filter(Boolean)
        .join('  •  ');
      const ioTrimmed = pdf.splitTextToSize(ioText, contentWidth - 6);
      pdf.text(ioTrimmed[0] || '', marginX + 3, extraY + 2);
    }

    cursorY += boxHeight + 3;
  });

  // ==========================================================================
  // SECCIÓN 4.X: SUBPROCESOS DETALLADOS (DIAGRAMA + ACTIVIDADES JERÁRQUICAS, A8)
  // ==========================================================================
  for (const subSec of subProcessSections) {
    drawSectionHeading(
      subSec.sectionCode,
      `Subproceso (Paso ${subSec.parentStepNumber} · ${sanitizePdfText(subSec.standardId)}): ${sanitizePdfText(subSec.title)}`
    );

    if (subSec.description) {
      drawParagraph(subSec.description, 8.5);
    }

    const subDiagramUrl = subProcessDiagrams.get(subSec.nodeId);
    if (subDiagramUrl) {
      try {
        const imgProps = pdf.getImageProperties(subDiagramUrl);
        const maxW = contentWidth;
        const maxH = 85;
        const ratio = Math.min(maxW / imgProps.width, maxH / imgProps.height);
        const drawW = imgProps.width * ratio;
        const drawH = imgProps.height * ratio;

        ensureSpace(drawH + 10);
        pdf.setFillColor(255, 255, 255);
        pdf.setDrawColor(203, 213, 225);
        pdf.roundedRect(marginX, cursorY, contentWidth, drawH + 6, 1.5, 1.5, 'FD');
        const offsetX = marginX + (contentWidth - drawW) / 2;
        embedDiagramImageInPdf(pdf, subDiagramUrl, offsetX, cursorY + 3, drawW, drawH);
        cursorY += drawH + 8;
      } catch {
        drawParagraph('Diagrama interno del subproceso disponible en el lienzo interactivo.', 8);
      }
    }

    subSec.steps.forEach((subStep) => {
      ensureSpace(24);
      pdf.setFillColor(248, 250, 252);
      pdf.setDrawColor(203, 213, 225);

      const summaryText = subStep.description
        ? `${subStep.description} | Condición previa: ${subStep.precedingConditions} | Entregable: ${subStep.deliverables}`
        : `Condición previa: ${subStep.precedingConditions} | Entregable: ${subStep.deliverables}`;
      const descLines = pdf.splitTextToSize(sanitizePdfText(summaryText), contentWidth - 8);
      const hasExtras = Boolean(subStep.qualityCheck) || (Boolean(subStep.legalArticle) && subStep.legalArticle !== 'Sin definir');
      const boxHeight = 14 + descLines.length * 4 + (hasExtras ? 7 : 0);

      ensureSpace(boxHeight + 4);
      pdf.roundedRect(marginX, cursorY, contentWidth, boxHeight, 1.5, 1.5, 'FD');

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.setTextColor(79, 70, 229);
      pdf.text(
        `PASO ${subStep.hierarchicalStepNumber} [${sanitizePdfText(subStep.standardId)}] — ${sanitizePdfText(subStep.title)}`,
        marginX + 3,
        cursorY + 5
      );

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.5);
      pdf.setTextColor(71, 85, 105);
      pdf.text(
        `Área / Carril: ${sanitizePdfText(subStep.lane)}  |  Rol: ${sanitizePdfText(subStep.role)}  |  Sistema: ${sanitizePdfText(subStep.itSystem)}  |  SLA: ${sanitizePdfText(subStep.sla)}`,
        marginX + 3,
        cursorY + 9.5
      );

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(30, 41, 59);
      pdf.text(descLines, marginX + 3, cursorY + 14.5);

      cursorY += boxHeight + 3;
    });
  }

  // ==========================================================================
  // SECCIÓN 5: MATRIZ SIPOC AUTOMÁTICA
  // ==========================================================================
  drawSectionHeading('5', 'Matriz SIPOC del Proceso (Proveedores, Entradas, Proceso, Salidas, Clientes)');
  if (sipocRows.length === 0) {
    drawParagraph('No se registran filas SIPOC adicionales.', 8.5);
  } else {
    const sipocColumns = computeSipocTableColumns(getContentWidth());
    const sipocTableRows = sipocRows.map((row, idx) => ({
      standardId: row.standardId || String(idx + 1),
      supplier: row.supplier || 'Sin definir',
      input: row.input || 'Sin definir',
      processStage: `${row.processStage || 'Sin definir'}\n(${row.laneName || 'Sin definir'})`,
      output: row.output || 'Sin definir',
      customer: row.customer || 'Sin definir'
    }));
    drawDataTable(sipocColumns, sipocTableRows, {
      fontSize: 6.8,
      headerFontSize: 7,
      lineHeightMm: 3.2
    });
  }

  // ==========================================================================
  // SECCIÓN 6: MATRIZ DE RESPONSABILIDADES RACI
  // ==========================================================================
  const raciPlan = planRaciTableBlocks(raciData.roles, { marginX });
  if (raciData.rows.length > 0 && raciPlan.blocks.length > 0) {
    if (raciPlan.orientation === 'landscape' && pageState.orientation !== 'landscape') {
      addManualPage('landscape');
    }
    drawSectionHeading('6', 'Matriz de Asignación de Responsabilidades (RACI)');
    drawParagraph(
      `Leyenda ${isoLabel}: R = Responsable de ejecución | A = Aprobador / Autoridad única | A/R = Ejecuta y aprueba | C = Consultado | I = Informado.`,
      7.8
    );

    raciPlan.blocks.forEach((block) => {
      if (block.totalBlocks > 1) {
        if (block.blockIndex > 0) {
          ensureSpace(22);
        }
        drawParagraph(
          `Bloque ${block.blockIndex + 1} de ${block.totalBlocks} — Áreas incluidas: ${block.roles
            .map((r) => sanitizePdfText(r.name || r.laneName))
            .join(', ')}`,
          8,
          true
        );
      }

      const blockRows = raciData.rows.map((rRow) => {
        const record: Record<string, string> = {
          standardId: rRow.standardId || '-',
          title: rRow.title || 'Sin definir'
        };
        block.roles.forEach((roleObj) => {
          record[`role:${roleObj.id}`] = rRow.assignments[roleObj.id] || '';
        });
        return record;
      });

      drawDataTable(block.columns, blockRows, {
        fontSize: 6.8,
        headerFontSize: 6.8,
        lineHeightMm: 3.2,
        highlightRaciCells: true
      });
    });

    if (pageState.orientation === 'landscape') {
      addManualPage('portrait');
    }
  } else {
    drawSectionHeading('6', 'Matriz de Asignación de Responsabilidades (RACI)');
    drawParagraph('No se registran actividades ni áreas asignadas para la matriz RACI.', 8.5);
  }

  // ==========================================================================
  // SECCIÓN 7: CUADRO DE FIRMAS Y APROBACIÓN DOCUMENTAL + HISTORIAL
  // ==========================================================================
  drawSectionHeading('7', `Control de Cambios, Cuadro de Firmas y Sello Criptográfico ${isoLabel}`);

  if (dc.revisionHistory && dc.revisionHistory.length > 0) {
    drawParagraph('7.1. Historial de Versiones y Control de Cambios:', 9, true);
    dc.revisionHistory.forEach((rev) => {
      drawParagraph(
        `• Versión ${rev.version} (${rev.revisionDate.slice(0, 10)}) — Autor: ${rev.author} — Detalle: ${rev.changeDescription}`,
        8
      );
    });
  }

  // Cuadro de 3 firmas (Elaboró / Revisó / Aprobó) con wrap completo sin cortes
  cursorY += 4;
  const sigContentW = getContentWidth();
  const sigW = (sigContentW - 8) / 3;
  const rawSignatures = [
    { header: 'ELABORÓ', name: sanitizePdfText(dc.authorName?.trim() || 'Sin definir'), role: sanitizePdfText(meta.preparedByRole?.trim() || 'Sin definir') },
    { header: 'REVISÓ', name: sanitizePdfText(meta.reviewedByName?.trim() || 'Sin definir'), role: sanitizePdfText(meta.reviewedByRole?.trim() || 'Sin definir') },
    { header: 'APROBÓ', name: sanitizePdfText(meta.approvedByName?.trim() || 'Sin definir'), role: sanitizePdfText(meta.approvedByRole?.trim() || 'Sin definir') }
  ];

  const wrappedSignatures = rawSignatures.map((sig) => {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.8);
    const nameLines = pdf.splitTextToSize(sig.name, sigW - 6) as string[];
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.8);
    const roleLines = pdf.splitTextToSize(sig.role, sigW - 6) as string[];
    return { ...sig, nameLines, roleLines };
  });

  const sigCardHeight = computeSignatureCardsHeight(
    wrappedSignatures.map((s) => ({ nameLineCount: s.nameLines.length, roleLineCount: s.roleLines.length })),
    17.5,
    3.5,
    3.1,
    2.5,
    26
  );

  ensureSpace(sigCardHeight + 10);

  wrappedSignatures.forEach((sig, i) => {
    const x = marginX + i * (sigW + 4);
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(203, 213, 225);
    pdf.roundedRect(x, cursorY, sigW, sigCardHeight, 1.5, 1.5, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(2, 132, 199);
    pdf.text(sig.header, x + 3, cursorY + 5);

    pdf.setDrawColor(148, 163, 184);
    pdf.line(x + 4, cursorY + 15.5, x + sigW - 4, cursorY + 15.5);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.8);
    pdf.setTextColor(15, 23, 42);
    pdf.text(sig.nameLines, x + 3, cursorY + 19.5);

    const roleY = cursorY + 19.5 + sig.nameLines.length * 3.5 + 0.5;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.8);
    pdf.setTextColor(100, 116, 139);
    pdf.text(sig.roleLines, x + 3, roleY);
  });

  cursorY += sigCardHeight + 4;

  // Sello SHA-256
  ensureSpace(16);
  pdf.setFillColor(241, 245, 249);
  pdf.setDrawColor(203, 213, 225);
  pdf.roundedRect(marginX, cursorY, getContentWidth(), 13, 1, 1, 'FD');
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(7);
  pdf.setTextColor(51, 65, 85);
  pdf.text(`SELLO DE INTEGRIDAD DOCUMENTAL SHA-256: ${integrityHash}`, marginX + 3, cursorY + 5.5);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6.2);
  pdf.setTextColor(71, 85, 105);
  pdf.text(MANUAL_SEAL_SCOPE_NOTE, marginX + 3, cursorY + 10.2);

  // ==========================================================================
  // ENCABEZADOS Y PIES DE PÁGINA FOLIADOS EN TODAS LAS HOJAS (Página X de Y)
  // ==========================================================================
  const totalPages = pdf.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    const pWidth = pdf.internal.pageSize.getWidth();
    const pHeight = pdf.internal.pageSize.getHeight();
    const pContentWidth = pWidth - marginX * 2;

    // Header institucional adaptado al ancho real (vertical o apaisado)
    pdf.setFillColor(15, 23, 42);
    pdf.rect(marginX, 10, pContentWidth, 16, 'F');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(255, 255, 255);
    pdf.text('PROCESSTUDIO • MANUAL DE PROCEDIMIENTOS ESTANDARIZADO', marginX + 4, 16.5);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(186, 230, 253);
    const headerSubtitleMaxLen = pWidth > 240 ? 95 : 55;
    const cleanTitle = sanitizePdfText(dc.documentTitle);
    const headerSub = `${sanitizePdfText(dc.documentCode)}  |  Versión ${dc.version}  |  ${cleanTitle.length > headerSubtitleMaxLen ? `${cleanTitle.slice(0, headerSubtitleMaxLen - 1)}…` : cleanTitle
      }`;
    pdf.text(headerSub, marginX + 4, 22);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(255, 255, 255);
    pdf.text(`PÁGINA ${p} DE ${totalPages}`, pWidth - marginX - 4, 19, { align: 'right' });

    // Footer institucional
    pdf.setDrawColor(203, 213, 225);
    pdf.line(marginX, pHeight - 13, pWidth - marginX, pHeight - 13);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.setTextColor(100, 116, 139);
    pdf.text(
      `${sanitizePdfText(dc.organizationUnit)} • Emitido: ${new Date().toISOString().slice(0, 10)} • Folio ${p}/${totalPages}`,
      marginX,
      pHeight - 8.5
    );
    pdf.text(
      `SHA-256: ${integrityHash.substring(0, 20)}...`,
      pWidth - marginX,
      pHeight - 8.5,
      { align: 'right' }
    );
  }

  const safeCode = (dc.documentCode || 'PRC').replace(/[^a-zA-Z0-9-_]/g, '_');
  const fileName = `Manual_Procedimiento_${safeCode}_v${dc.version}.pdf`;
  pdf.save(fileName);
  return fileName;
}
