import { toIso } from './http.js';

/**
 * Serializador estricto por LISTA DE CAMPOS PERMITIDOS (allowlist) para la vista pública
 * de proyectos compartidos (Entrega 2 · PST-198).
 *
 * Nunca incluye: correos, IDs de usuarios, propietario, participantes, permisos, nombres de
 * archivo, projectId, otras versiones, historial de revisiones, bóveda documental, organigrama
 * vinculado ni enlaces a otros proyectos.
 */

const ALLOWED_STATUSES = new Set(['DRAFT', 'IN_REVIEW', 'APPROVED', 'EFFECTIVE']);
const ALLOWED_TIME_UNITS = new Set(['HOURS', 'BUSINESS_DAYS', 'CALENDAR_DAYS']);
const ALLOWED_SEVERITIES = new Set(['CRITICAL', 'MAJOR', 'MINOR']);
const ALLOWED_RISK_LEVELS = new Set(['LOW', 'MEDIUM', 'HIGH']);
const ALLOWED_CONTROL_TYPES = new Set(['PREVENTIVE', 'DETECTIVE', 'CORRECTIVE']);
const ALLOWED_NODE_TYPES = new Set([
  'StartEvent',
  'EndEvent',
  'UserTask',
  'ServiceTask',
  'ManualTask',
  'ExclusiveGateway',
  'ParallelGateway',
  'QualityCheckpointEvent',
  'TimerBoundaryEvent',
  'SubProcess',
  'PoolLane',
  'StickyNote'
]);

const MAX_SUBPROCESS_DEPTH = 6;
const COLOR_REGEX = /^(#[0-9a-fA-F]{3,8}|rgba?\([0-9.,\s%]+\)|[a-z]{3,16})$/;

function cleanText(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.slice(0, maxLen);
}

function cleanOptionalText(value: unknown, maxLen = 500): string | undefined {
  if (typeof value !== 'string' || !value) return undefined;
  return value.slice(0, maxLen);
}

function cleanColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 40 || !COLOR_REGEX.test(trimmed)) return undefined;
  return trimmed;
}

function cleanFiniteNumber(value: unknown, min?: number, max?: number): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  if (min !== undefined && value < min) return min;
  if (max !== undefined && value > max) return max;
  return value;
}

function cleanStringArray(value: unknown, maxItems = 50, maxLen = 300): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (typeof item === 'string' && item.trim()) {
      out.push(item.slice(0, maxLen));
      if (out.length >= maxItems) break;
    }
  }
  return out;
}

function serializePools(rawPools: unknown) {
  if (!Array.isArray(rawPools)) return [];
  return rawPools
    .filter((p) => p && typeof p === 'object')
    .slice(0, 50)
    .map((p: any) => ({
      id: cleanText(p.id, 100),
      name: cleanText(p.name, 200),
      organization: cleanText(p.organization, 200),
      lanes: Array.isArray(p.lanes)
        ? p.lanes
            .filter((l: any) => l && typeof l === 'object')
            .slice(0, 100)
            .map((l: any) => ({
              id: cleanText(l.id, 100),
              name: cleanText(l.name, 200),
              role: cleanText(l.role, 200),
              system: cleanText(l.system, 200),
              colorHex: cleanColor(l.colorHex) || '#38BDF8',
              order: cleanFiniteNumber(l.order, 0, 1000) ?? 0
            }))
        : []
    }));
}

function serializeSlaDuration(raw: unknown) {
  if (!raw || typeof raw !== 'object') return undefined;
  const d = raw as any;
  const value = cleanFiniteNumber(d.value, 0, 100000);
  const unit = typeof d.unit === 'string' && ALLOWED_TIME_UNITS.has(d.unit) ? d.unit : null;
  if (value === undefined || !unit) return undefined;
  return {
    value,
    unit,
    iso8601String: cleanText(d.iso8601String, 40),
    isPeremptory: Boolean(d.isPeremptory),
    ...(d.enabled === false ? { enabled: false } : { enabled: true })
  };
}

function serializeQualityCheckpoint(raw: unknown) {
  if (!raw || typeof raw !== 'object') return undefined;
  const q = raw as any;
  return {
    checkpointCode: cleanText(q.checkpointCode, 40),
    inspectionCriteria: cleanText(q.inspectionCriteria, 1000),
    severity: typeof q.severity === 'string' && ALLOWED_SEVERITIES.has(q.severity) ? q.severity : 'MAJOR',
    sampleRatePercentage: cleanFiniteNumber(q.sampleRatePercentage, 0, 100) ?? 100,
    responsibleRole: cleanText(q.responsibleRole, 200),
    evidenceRequired: cleanText(q.evidenceRequired, 500)
  };
}

function serializeOperationalRisks(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((r) => r && typeof r === 'object')
    .slice(0, 50)
    .map((r: any) => ({
      riskId: cleanText(r.riskId, 40),
      description: cleanText(r.description, 1000),
      ...(typeof r.probability === 'string' && ALLOWED_RISK_LEVELS.has(r.probability)
        ? { probability: r.probability }
        : {}),
      ...(typeof r.impact === 'string' && ALLOWED_RISK_LEVELS.has(r.impact) ? { impact: r.impact } : {}),
      mitigatingControl: cleanText(r.mitigatingControl, 1000),
      controlType:
        typeof r.controlType === 'string' && ALLOWED_CONTROL_TYPES.has(r.controlType)
          ? r.controlType
          : 'PREVENTIVE'
    }));
}

function serializeSubProcessSteps(raw: unknown) {
  if (!Array.isArray(raw)) return undefined;
  const steps = raw
    .filter((s) => s && typeof s === 'object')
    .slice(0, 100)
    .map((s: any, idx: number) => ({
      id: cleanText(s.id, 100) || `step-${idx + 1}`,
      stepNumber: cleanFiniteNumber(s.stepNumber, 1, 1000) ?? idx + 1,
      title: cleanText(s.title, 250),
      ...(cleanOptionalText(s.description, 1500) ? { description: cleanText(s.description, 1500) } : {}),
      role: cleanText(s.role, 200),
      system: cleanText(s.system, 200),
      duration: cleanText(s.duration, 100),
      inputs: cleanStringArray(s.inputs, 20, 200),
      outputs: cleanStringArray(s.outputs, 20, 200),
      ...(cleanOptionalText(s.qualityCheck, 500) ? { qualityCheck: cleanText(s.qualityCheck, 500) } : {}),
      ...(cleanOptionalText(s.risk, 500) ? { risk: cleanText(s.risk, 500) } : {})
    }));
  return steps.length > 0 ? steps : undefined;
}

function serializeNodeStyle(raw: unknown) {
  if (!raw || typeof raw !== 'object') return undefined;
  const s = raw as any;
  const out: Record<string, number> = {};
  const w = cleanFiniteNumber(s.width, 10, 20000);
  const h = cleanFiniteNumber(s.height, 10, 20000);
  const z = cleanFiniteNumber(s.zIndex, -100, 1000);
  if (w !== undefined) out.width = w;
  if (h !== undefined) out.height = h;
  if (z !== undefined) out.zIndex = z;
  return Object.keys(out).length > 0 ? out : undefined;
}

function serializeSubProcessCanvas(rawCanvas: unknown, depth: number) {
  if (depth >= MAX_SUBPROCESS_DEPTH || !rawCanvas || typeof rawCanvas !== 'object') return undefined;
  const c = rawCanvas as any;
  const rawNodes = Array.isArray(c.nodes) ? c.nodes : [];
  const rawEdges = Array.isArray(c.edges) ? c.edges : [];
  if (rawNodes.length === 0 && rawEdges.length === 0) return undefined;
  return {
    nodes: serializeNodes(rawNodes, depth + 1),
    edges: serializeEdges(rawEdges)
  };
}

function serializeCompressedSnapshot(rawSnapshot: unknown, depth: number) {
  if (depth >= MAX_SUBPROCESS_DEPTH || !rawSnapshot || typeof rawSnapshot !== 'object') return undefined;
  const snap = rawSnapshot as any;
  const rawNodes = Array.isArray(snap.nodes) ? snap.nodes : [];
  if (rawNodes.length === 0) return undefined;

  // Normaliza los nodos comprimidos al esquema estándar para pasar por el mismo serializeNodes (allowlist único)
  const tempNodes = rawNodes
    .filter((sn: any) => sn && typeof sn === 'object' && typeof sn.id === 'string')
    .map((sn: any) => ({
      id: sn.id,
      type: sn.type,
      position: { x: sn.relativeX, y: sn.relativeY },
      width: sn.width,
      height: sn.height,
      data: sn.data
    }));

  const sanitizedNodes = serializeNodes(tempNodes, depth + 1).map((n: any) => ({
    id: n.id,
    type: n.type,
    relativeX: n.position?.x ?? 0,
    relativeY: n.position?.y ?? 0,
    ...(typeof n.width === 'number' ? { width: n.width } : {}),
    ...(typeof n.height === 'number' ? { height: n.height } : {}),
    data: n.data
  }));

  const rawInternalEdges = Array.isArray(snap.internalEdges) ? snap.internalEdges : [];
  const sanitizedEdges = serializeEdges(rawInternalEdges).map((e: any) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    data: e.data
  }));

  return {
    nodes: sanitizedNodes,
    internalEdges: sanitizedEdges
  };
}

function serializeNodes(rawNodes: unknown, depth = 0): Array<Record<string, unknown>> {
  if (!Array.isArray(rawNodes)) return [];
  return rawNodes
    .filter((n) => n && typeof n === 'object' && typeof n.id === 'string')
    .slice(0, 1000)
    .map((n: any) => {
      const rawData = n.data && typeof n.data === 'object' ? n.data : {};
      const nodeTypeCandidate =
        typeof rawData.nodeType === 'string' && ALLOWED_NODE_TYPES.has(rawData.nodeType)
          ? rawData.nodeType
          : typeof n.type === 'string' && ALLOWED_NODE_TYPES.has(n.type)
            ? n.type
            : 'UserTask';

      const slaDuration = serializeSlaDuration(rawData.slaDuration);
      const qualityCheckpoint = serializeQualityCheckpoint(rawData.qualityCheckpoint);
      const subProcessSteps = serializeSubProcessSteps(rawData.subProcessSteps);
      const style = serializeNodeStyle(n.style);

      const data: Record<string, unknown> = {
        standardId: cleanText(rawData.standardId, 40),
        title: cleanText(rawData.title || rawData.label, 300),
        description: cleanText(rawData.description, 3000),
        nodeType: nodeTypeCandidate,
        laneId: cleanText(rawData.laneId, 100),
        itSystem: cleanText(rawData.itSystem, 250),
        legalFramework: cleanText(rawData.legalFramework, 500),
        inputs: cleanStringArray(rawData.inputs, 40, 300),
        outputs: cleanStringArray(rawData.outputs, 40, 300),
        operationalRisks: serializeOperationalRisks(rawData.operationalRisks),
        tags: cleanStringArray(rawData.tags, 30, 80)
      };

      const optionalTexts: Array<[string, number]> = [
        ['laneName', 200],
        ['roleName', 200],
        ['responsible', 200],
        ['conditionLabel', 200],
        ['relatedNodeId', 100],
        ['processCode', 50]
      ];
      for (const [k, max] of optionalTexts) {
        const v = cleanOptionalText(rawData[k], max);
        if (v !== undefined) data[k] = v;
      }

      if (slaDuration) data.slaDuration = slaDuration;
      const workTimeHours = cleanFiniteNumber(rawData.workTimeHours, 0, 100000);
      if (workTimeHours !== undefined) data.workTimeHours = workTimeHours;
      if (qualityCheckpoint) data.qualityCheckpoint = qualityCheckpoint;
      if (subProcessSteps) data.subProcessSteps = subProcessSteps;
      if (rawData.displayMode === 'full' || rawData.displayMode === 'title_only') {
        data.displayMode = rawData.displayMode;
      }
      if (rawData.orientation === 'horizontal' || rawData.orientation === 'vertical') {
        data.orientation = rawData.orientation;
      }
      if (nodeTypeCandidate === 'SubProcess') {
        const subCanvas = serializeSubProcessCanvas(rawData.subProcessCanvas, depth);
        if (subCanvas) {
          data.subProcessCanvas = subCanvas;
        } else {
          const compressed = serializeCompressedSnapshot(rawData.compressedSnapshot, depth);
          if (compressed) {
            data.compressedSnapshot = compressed;
          }
        }
        const hasExternalLink = typeof rawData.link === 'string' && rawData.link.trim().length > 0;
        const truncatedByDepth =
          depth >= MAX_SUBPROCESS_DEPTH &&
          Boolean(
            (Array.isArray(rawData.subProcessCanvas?.nodes) && rawData.subProcessCanvas.nodes.length > 0) ||
              (Array.isArray(rawData.compressedSnapshot?.nodes) && rawData.compressedSnapshot.nodes.length > 0)
          );
        if (hasExternalLink || truncatedByDepth) {
          data.hasExternalSubProcessRef = true;
        }
      }

      const colorFields = [
        'customBgColor',
        'customBorderColor',
        'customHeaderBgColor',
        'customHeaderTextColor',
        'customBadgeTextColor',
        'customTitleTextColor',
        'customDescriptionTextColor',
        'customMetaTextColor',
        'customTextColor'
      ];
      for (const k of colorFields) {
        const c = cleanColor(rawData[k]);
        if (c !== undefined) data[k] = c;
      }
      const opacity = cleanFiniteNumber(rawData.customBgOpacity, 0, 100);
      if (opacity !== undefined) data.customBgOpacity = opacity;
      const fontSize = cleanFiniteNumber(rawData.customFontSize, 8, 36);
      if (fontSize !== undefined) data.customFontSize = fontSize;

      const outNode: Record<string, unknown> = {
        id: cleanText(n.id, 120),
        type: typeof n.type === 'string' && ALLOWED_NODE_TYPES.has(n.type) ? n.type : nodeTypeCandidate,
        position: {
          x: cleanFiniteNumber(n.position?.x, -100000, 100000) ?? 0,
          y: cleanFiniteNumber(n.position?.y, -100000, 100000) ?? 0
        },
        data
      };
      const w = cleanFiniteNumber(n.width, 10, 20000);
      const h = cleanFiniteNumber(n.height, 10, 20000);
      const z = cleanFiniteNumber(n.zIndex, -100, 1000);
      if (w !== undefined) outNode.width = w;
      if (h !== undefined) outNode.height = h;
      if (z !== undefined) outNode.zIndex = z;
      if (style) outNode.style = style;
      if (typeof n.parentId === 'string' && n.parentId) outNode.parentId = cleanText(n.parentId, 120);
      if (n.extent === 'parent') outNode.extent = 'parent';
      return outNode;
    });
}

function serializePointList(raw: unknown) {
  if (!Array.isArray(raw)) return undefined;
  const pts = raw
    .filter((pt) => pt && typeof pt === 'object')
    .slice(0, 10)
    .map((pt: any) => ({
      x: cleanFiniteNumber(pt.x, -100000, 100000) ?? 0,
      y: cleanFiniteNumber(pt.y, -100000, 100000) ?? 0
    }));
  return pts.length > 0 ? pts : undefined;
}

function serializeRelativeControlPoints(raw: unknown) {
  if (!Array.isArray(raw)) return undefined;
  const pts = raw
    .filter((pt) => pt && typeof pt === 'object')
    .slice(0, 10)
    .map((pt: any) => ({
      t: cleanFiniteNumber(pt.t, -5, 5) ?? 0.5,
      offset: cleanFiniteNumber(pt.offset, -5000, 5000) ?? 0,
      ...(cleanFiniteNumber(pt.fallbackDx, -5000, 5000) !== undefined
        ? { fallbackDx: cleanFiniteNumber(pt.fallbackDx, -5000, 5000) }
        : {}),
      ...(cleanFiniteNumber(pt.fallbackDy, -5000, 5000) !== undefined
        ? { fallbackDy: cleanFiniteNumber(pt.fallbackDy, -5000, 5000) }
        : {})
    }));
  return pts.length > 0 ? pts : undefined;
}

function serializeEdges(rawEdges: unknown) {
  if (!Array.isArray(rawEdges)) return [];
  return rawEdges
    .filter((e) => e && typeof e === 'object' && typeof e.id === 'string' && typeof e.source === 'string' && typeof e.target === 'string')
    .slice(0, 2000)
    .map((e: any) => {
      const rawData = e.data && typeof e.data === 'object' ? e.data : {};
      const data: Record<string, unknown> = {
        id: cleanText(rawData.id || e.id, 120),
        source: cleanText(rawData.source || e.source, 120),
        target: cleanText(rawData.target || e.target, 120)
      };

      const cond = cleanOptionalText(rawData.conditionText, 250);
      if (cond !== undefined) data.conditionText = cond;
      const strokeColor = cleanColor(rawData.strokeColor);
      if (strokeColor !== undefined) data.strokeColor = strokeColor;
      const strokeWidth = cleanFiniteNumber(rawData.strokeWidth, 1, 12);
      if (strokeWidth !== undefined) data.strokeWidth = strokeWidth;
      if (typeof rawData.isAnimated === 'boolean') data.isAnimated = rawData.isAnimated;
      if (typeof rawData.isDefault === 'boolean') data.isDefault = rawData.isDefault;
      if (typeof rawData.isAssociation === 'boolean') data.isAssociation = rawData.isAssociation;
      if (rawData.routingMode === 'ORTHOGONAL' || rawData.routingMode === 'CURVED') {
        data.routingMode = rawData.routingMode;
      }
      const cpCount = cleanFiniteNumber(rawData.controlPointsCount, 0, 8);
      if (cpCount !== undefined) data.controlPointsCount = cpCount;
      const relPts = serializeRelativeControlPoints(rawData.relativeControlPoints);
      if (relPts) data.relativeControlPoints = relPts;
      if (rawData.migratedAnchor && typeof rawData.migratedAnchor === 'object') {
        const sx = cleanFiniteNumber(rawData.migratedAnchor.sourcePos?.x, -100000, 100000);
        const sy = cleanFiniteNumber(rawData.migratedAnchor.sourcePos?.y, -100000, 100000);
        const tx = cleanFiniteNumber(rawData.migratedAnchor.targetPos?.x, -100000, 100000);
        const ty = cleanFiniteNumber(rawData.migratedAnchor.targetPos?.y, -100000, 100000);
        if (sx !== undefined && sy !== undefined && tx !== undefined && ty !== undefined) {
          data.migratedAnchor = { sourcePos: { x: sx, y: sy }, targetPos: { x: tx, y: ty } };
        }
      }
      const absPts = serializePointList(rawData.controlPoints);
      if (absPts) data.controlPoints = absPts;
      if (rawData.controlPoint && typeof rawData.controlPoint === 'object') {
        const cx = cleanFiniteNumber(rawData.controlPoint.x, -100000, 100000);
        const cy = cleanFiniteNumber(rawData.controlPoint.y, -100000, 100000);
        if (cx !== undefined && cy !== undefined) data.controlPoint = { x: cx, y: cy };
      }
      const labelPos = cleanFiniteNumber(rawData.labelPosition, 0.05, 0.95);
      if (labelPos !== undefined) data.labelPosition = labelPos;

      const outEdge: Record<string, unknown> = {
        id: cleanText(e.id, 120),
        source: cleanText(e.source, 120),
        target: cleanText(e.target, 120),
        type: e.type === 'smartStep' ? 'smartStep' : 'sequenceFlow',
        data
      };
      if (typeof e.sourceHandle === 'string' && e.sourceHandle) outEdge.sourceHandle = cleanText(e.sourceHandle, 60);
      if (typeof e.targetHandle === 'string' && e.targetHandle) outEdge.targetHandle = cleanText(e.targetHandle, 60);
      if (typeof e.animated === 'boolean') outEdge.animated = e.animated;
      return outEdge;
    });
}

export interface RawProjectRowForPublic {
  document_code: string;
  document_title: string;
  version: string;
  status: string;
  updated_at: unknown;
  graph_data: unknown;
}

export function serializePublicSharedProject(row: RawProjectRowForPublic) {
  const graph =
    typeof row.graph_data === 'string'
      ? JSON.parse(row.graph_data)
      : row.graph_data && typeof row.graph_data === 'object'
        ? (row.graph_data as Record<string, any>)
        : {};
  const dc = graph.documentControl && typeof graph.documentControl === 'object' ? graph.documentControl : {};
  const rawStatus = String(row.status || dc.status || 'DRAFT');
  const status = ALLOWED_STATUSES.has(rawStatus) ? rawStatus : 'DRAFT';

  return {
    code: cleanText(row.document_code || dc.documentCode, 50),
    title: cleanText(row.document_title || dc.documentTitle, 200),
    version: cleanText(row.version || dc.version || '1.0', 25),
    status,
    updatedAt: toIso(row.updated_at) || cleanOptionalText(dc.updatedAt, 40) || null,
    organizationUnit: cleanText(dc.organizationUnit, 160),
    processObjective: cleanText(dc.processObjective, 2000),
    iso9001Edition: dc.iso9001Edition === '2026' ? '2026' : '2015',
    isFrozenVersion: Boolean(graph.isFrozenVersion),
    edgeStyle: graph.edgeStyle === 'orthogonal' ? 'orthogonal' : 'curved',
    defaultRoutingMode: graph.defaultRoutingMode === 'ORTHOGONAL' ? 'ORTHOGONAL' : 'CURVED',
    pools: serializePools(graph.pools),
    nodes: serializeNodes(graph.nodes),
    edges: serializeEdges(graph.edges)
  };
}
