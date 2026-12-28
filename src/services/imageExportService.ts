import { ProcessProjectFile } from '../types/project';
import { Position } from '@xyflow/react';
import { getSmartEdgePath, getPointOnSvgPath, computeOrthogonalEdgeLayoutHints } from '../utils/smartRouting';
import { resolveNodeTextColors } from '../utils/nodeContrast';
import { estimateNodeSize, type NodeLike, type Size } from '../utils/layoutGeometry';
import {
  resolveEdgeControlPoints,
  resolveEdgeRoutingMode,
  resolveProjectDefaultRoutingMode
} from '../utils/edgeControlPoints';

export interface SvgNodeBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SvgGatewayGeometry {
  cx: number;
  halfDiag: number;
  diamondTop: number;
  diamondCy: number;
  diamondBottom: number;
  pillX: number;
  pillY: number;
  pillW: number;
  pillH: number;
}

export interface SvgPoint {
  x: number;
  y: number;
}

function inferHandlePosition(handleId: string | null | undefined, fallback: Position): Position {
  const lower = (handleId || '').toLowerCase();
  if (lower.includes('top')) return Position.Top;
  if (lower.includes('bottom')) return Position.Bottom;
  if (lower.includes('left')) return Position.Left;
  if (lower.includes('right')) return Position.Right;
  return fallback;
}

function isGatewayNodeType(type?: string): boolean {
  return Boolean(type && type.includes('Gateway'));
}

function isCircularEventNodeType(type?: string): boolean {
  return type === 'StartEvent' || type === 'EndEvent' || type === 'TimerBoundaryEvent';
}

function isPointAnchorNodeType(type?: string): boolean {
  return isGatewayNodeType(type) || isCircularEventNodeType(type);
}

function parsePositiveDimension(value: unknown): number | undefined {
  const num = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(num) && num > 0 ? num : undefined;
}

/**
 * Resuelve la caja real (posición y dimensiones) de cualquier nodo para exportación SVG/Manual.
 * Prioridad:
 * 1) `PoolLane`: respeta `style.width/height` explícitos del carril (auto-layout o resize manual).
 * 2) Nodos funcionales: `measuredSizes[id]` del lienzo vivo -> `node.measured` / `node.width` / `node.style` -> `estimateNodeSize(node)` (A6).
 */
export function resolveSvgNodeBox(node: NodeLike, measuredSizes?: Record<string, Size>): SvgNodeBox {
  const x = node.position?.x ?? 0;
  const y = node.position?.y ?? 0;

  if (node.type === 'PoolLane') {
    const cached = node.id ? measuredSizes?.[node.id] : undefined;
    const w =
      parsePositiveDimension(node.style?.width) ??
      (cached && cached.width > 0 ? cached.width : undefined) ??
      parsePositiveDimension(node.measured?.width) ??
      parsePositiveDimension(node.width) ??
      2200;
    const h =
      parsePositiveDimension(node.style?.height) ??
      (cached && cached.height > 0 ? cached.height : undefined) ??
      parsePositiveDimension(node.measured?.height) ??
      parsePositiveDimension(node.height) ??
      160;
    return { x, y, w, h };
  }

  const cached = node.id ? measuredSizes?.[node.id] : undefined;
  if (cached && cached.width > 0 && cached.height > 0) {
    return { x, y, w: cached.width, h: cached.height };
  }

  const estimated = estimateNodeSize(node, measuredSizes);
  const explicitW =
    parsePositiveDimension(node.measured?.width) ??
    parsePositiveDimension(node.width) ??
    parsePositiveDimension(node.style?.width);
  const explicitH =
    parsePositiveDimension(node.measured?.height) ??
    parsePositiveDimension(node.height) ??
    parsePositiveDimension(node.style?.height);

  return {
    x,
    y,
    w: explicitW ?? estimated.width,
    h: explicitH ?? estimated.height
  };
}

/**
 * Calcula la geometría exacta del rombo y del cartel inferior de una compuerta BPMN,
 * garantizando que el cartel nunca exceda los límites horizontales `[x, x + w]` de la caja.
 */
export function resolveSvgGatewayGeometry(box: SvgNodeBox, hasTitle: boolean = true): SvgGatewayGeometry {
  const cx = box.x + box.w / 2;
  const maxHalfDiagByWidth = Math.max(24, Math.floor((box.w - 8) / 2));
  const maxHalfDiagByHeight = Math.max(24, Math.floor((box.h - (hasTitle ? 48 : 30)) / 2));
  const halfDiag = Math.min(42, maxHalfDiagByWidth, maxHalfDiagByHeight);

  const diamondTop = box.y + 3;
  const diamondCy = diamondTop + halfDiag;
  const diamondBottom = diamondTop + halfDiag * 2;

  const pillY = diamondBottom + 6;
  const pillMaxW = Math.max(64, box.w - 4);
  const pillW = hasTitle ? Math.min(130, pillMaxW) : Math.min(76, pillMaxW);
  const pillX = cx - pillW / 2;
  const pillH = Math.max(28, box.y + box.h - pillY - 2);

  return {
    cx,
    halfDiag,
    diamondTop,
    diamondCy,
    diamondBottom,
    pillX,
    pillY,
    pillW,
    pillH
  };
}

/**
 * Devuelve el punto exacto de anclaje sobre el borde visual real de cada figura BPMN:
 * - Compuertas: puntas exactas del rombo (izquierda, derecha, superior, inferior).
 * - Eventos circulares (`StartEvent`, `EndEvent`, `TimerBoundaryEvent`): perímetro exacto del círculo.
 * - Tarjetas rectangulares: borde exacto de la tarjeta.
 */
export function resolveSvgAnchorPoint(node: NodeLike, box: SvgNodeBox, side: Position): SvgPoint {
  if (isGatewayNodeType(node.type)) {
    const hasTitle = Boolean(String(node.data?.title || '').trim());
    const gw = resolveSvgGatewayGeometry(box, hasTitle);
    switch (side) {
      case Position.Left:
        return { x: gw.cx - gw.halfDiag, y: gw.diamondCy };
      case Position.Right:
        return { x: gw.cx + gw.halfDiag, y: gw.diamondCy };
      case Position.Top:
        return { x: gw.cx, y: gw.diamondTop };
      case Position.Bottom:
        return { x: gw.cx, y: gw.diamondBottom };
    }
  }

  if (isCircularEventNodeType(node.type)) {
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const r = Math.min(box.w, box.h) / 2 - 2;
    switch (side) {
      case Position.Left:
        return { x: cx - r, y: cy };
      case Position.Right:
        return { x: cx + r, y: cy };
      case Position.Top:
        return { x: cx, y: cy - r };
      case Position.Bottom:
        return { x: cx, y: cy + r };
    }
  }

  switch (side) {
    case Position.Left:
      return { x: box.x, y: box.y + box.h / 2 };
    case Position.Right:
      return { x: box.x + box.w, y: box.y + box.h / 2 };
    case Position.Top:
      return { x: box.x + box.w / 2, y: box.y };
    case Position.Bottom:
      return { x: box.x + box.w / 2, y: box.y + box.h };
  }
}

function clampCardPortOffset(offsetPx: number | undefined, box: SvgNodeBox, side: Position): number {
  if (!offsetPx) return 0;
  const sideLen = side === Position.Left || side === Position.Right ? box.h : box.w;
  const maxOff = Math.max(0, Math.floor(sideLen / 2 - 14));
  return Math.max(-maxOff, Math.min(maxOff, offsetPx));
}

function escapeXml(str: any): string {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function truncateText(text: string, maxChars: number): string {
  const clean = text.trim();
  if (maxChars <= 0 || clean.length <= maxChars) return clean;
  if (maxChars <= 3) return clean.slice(0, maxChars);
  return `${clean.slice(0, maxChars - 3).trimEnd()}...`;
}

function wrapText(text: string, maxCharsPerLine: number, maxLines: number = 3): string[] {
  if (!text || maxCharsPerLine <= 0 || maxLines <= 0) return [];
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let currentLine = '';
  let truncated = false;

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      currentLine = candidate;
      continue;
    }

    if (currentLine) {
      lines.push(currentLine);
      currentLine = '';
      if (lines.length >= maxLines) {
        truncated = true;
        break;
      }
    }

    if (word.length > maxCharsPerLine) {
      if (lines.length === maxLines - 1) {
        currentLine = truncateText(word, maxCharsPerLine);
        if (i < words.length - 1 || word.length > maxCharsPerLine) {
          truncated = false; // already ellipsized
        }
        lines.push(currentLine);
        currentLine = '';
        break;
      }
      currentLine = truncateText(word, maxCharsPerLine);
    } else {
      currentLine = word;
    }
  }

  if (currentLine && lines.length < maxLines) {
    lines.push(currentLine);
  } else if (currentLine) {
    truncated = true;
  }

  if (truncated && lines.length > 0) {
    const lastIdx = lines.length - 1;
    if (!lines[lastIdx].endsWith('...')) {
      lines[lastIdx] = truncateText(lines[lastIdx], Math.max(4, maxCharsPerLine - 1));
      if (!lines[lastIdx].endsWith('...')) {
        lines[lastIdx] = `${lines[lastIdx].slice(0, Math.max(1, maxCharsPerLine - 3)).trimEnd()}...`;
      }
    }
  }

  return lines;
}

/**
 * Generates an authentic, high-fidelity SVG string representation of the BPMN process diagram.
 * Excludes internal Sticky Notes (Point 13) and renders authentic BPMN shapes with real node
 * dimensions (`measuredSizes` -> `node.measured/width/style` -> `estimateNodeSize`) and exact
 * border/tip connector anchors (A6, A7).
 */
export function generateProcessSvg(project: ProcessProjectFile, measuredSizes?: Record<string, Size>): string {
  const safeMeasuredSizes =
    measuredSizes && typeof measuredSizes === 'object' ? measuredSizes : undefined;
  // Exclude Sticky Notes from export (internal working notes)
  const rawNodes = project.nodes || [];
  const nodes = rawNodes.filter((n) => n.type !== 'StickyNote');

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const edges = (project.edges || []).filter((e) => nodeMap.has(e.source) && nodeMap.has(e.target));

  if (nodes.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"><text x="50%" y="50%" text-anchor="middle" fill="#999">No hay elementos en el proceso</text></svg>`;
  }

  const boxById = new Map<string, SvgNodeBox>();
  nodes.forEach((n) => {
    boxById.set(n.id, resolveSvgNodeBox(n, safeMeasuredSizes));
  });

  // Enriched node list so obstacle routing and orthogonal hints use the exact rendered boxes
  const sizedNodes = nodes.map((n) => {
    const box = boxById.get(n.id)!;
    return {
      ...n,
      width: box.w,
      height: box.h,
      measured: { width: box.w, height: box.h },
      style: { ...(n.style || {}), width: box.w, height: box.h }
    };
  });

  // Calculate bounding box based on real boxes of functional nodes and swimlanes
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  nodes.forEach((n) => {
    const box = boxById.get(n.id)!;
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.w);
    maxY = Math.max(maxY, box.y + box.h);
  });

  // Collect per-color arrow markers so arrowheads match edge color and touch the exact target border (refX=9)
  const markerIdByColor = new Map<string, string>();
  const registerArrowMarker = (color: string): string => {
    const normalized = (color || '#38BDF8').trim();
    const existing = markerIdByColor.get(normalized);
    if (existing) return existing;
    const id = markerIdByColor.size === 0 ? 'arrow' : `arrow-${markerIdByColor.size}`;
    markerIdByColor.set(normalized, id);
    return id;
  };
  registerArrowMarker('#38BDF8');
  edges.forEach((edge) => {
    const edgeData = edge.data as Record<string, any> | undefined;
    registerArrowMarker(edgeData?.strokeColor || '#38BDF8');
  });

  const markerDefs = Array.from(markerIdByColor.entries())
    .map(
      ([color, id]) => `    <marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 9 5 L 0 9 z" fill="${escapeXml(color)}" />
    </marker>`
    )
    .join('\n');

  const padding = 60;
  const viewBoxWidth = maxX - minX + padding * 2;
  const viewBoxHeight = maxY - minY + padding * 2;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX - padding} ${minY - padding} ${viewBoxWidth} ${viewBoxHeight}" width="${viewBoxWidth}" height="${viewBoxHeight}" style="background-color: #0F172A; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
  <defs>
${markerDefs}
  </defs>
`;

  // 1. Draw Swimlanes (Background layer)
  nodes
    .filter((n) => n.type === 'PoolLane')
    .forEach((lane) => {
      const box = boxById.get(lane.id)!;
      const laneData = lane.data as Record<string, any> | undefined;
      const borderColor = laneData?.customBorderColor || '#38BDF8';
      const laneTitleColor = laneData?.customTitleTextColor || laneData?.customTextColor || borderColor;
      const laneTitle = String(laneData?.title || laneData?.name || 'Carril').toUpperCase();
      svg += `  <g id="${lane.id}">
    <rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="12" fill="${laneData?.customBgColor || '#1E293B'}" fill-opacity="0.6" stroke="${borderColor}" stroke-width="2" stroke-dasharray="6,4" />
    <rect x="${box.x}" y="${box.y}" width="40" height="${box.h}" rx="12" fill="${laneData?.customHeaderBgColor || borderColor}" fill-opacity="0.15" />
    <text x="${box.x + 20}" y="${box.y + box.h / 2}" transform="rotate(-90 ${box.x + 20} ${box.y + box.h / 2})" text-anchor="middle" fill="${laneTitleColor}" font-weight="bold" font-size="12" letter-spacing="1">${escapeXml(laneTitle)}</text>
  </g>\n`;
    });

  // 2. Draw Connections (Edges)
  const projectDefaultMode = resolveProjectDefaultRoutingMode(project);
  const orthoHints = computeOrthogonalEdgeLayoutHints(edges as any, sizedNodes as any, projectDefaultMode);

  edges.forEach((edge) => {
    const sNode = nodeMap.get(edge.source);
    const tNode = nodeMap.get(edge.target);
    if (!sNode || !tNode) return;

    const sBox = boxById.get(edge.source)!;
    const tBox = boxById.get(edge.target)!;
    const sourcePosition = inferHandlePosition(edge.sourceHandle, Position.Right);
    const targetPosition = inferHandlePosition(edge.targetHandle, Position.Left);

    const startPt = resolveSvgAnchorPoint(sNode, sBox, sourcePosition);
    const endPt = resolveSvgAnchorPoint(tNode, tBox, targetPosition);
    const x1 = startPt.x;
    const y1 = startPt.y;
    const x2 = endPt.x;
    const y2 = endPt.y;

    const edgeData = edge.data as Record<string, any> | undefined;
    const color = edgeData?.strokeColor || '#38BDF8';
    const controlPoints = resolveEdgeControlPoints(edgeData, { x: x1, y: y1 }, { x: x2, y: y2 }, {
      sourcePos: sNode.position,
      targetPos: tNode.position,
    });
    const routingMode = resolveEdgeRoutingMode(edgeData, projectDefaultMode);
    const hint = routingMode === 'ORTHOGONAL' ? orthoHints.get(edge.id) : undefined;
    const safeSourceOffsetPx = isPointAnchorNodeType(sNode.type)
      ? 0
      : clampCardPortOffset(hint?.sourceOffsetPx, sBox, sourcePosition);
    const safeTargetOffsetPx = isPointAnchorNodeType(tNode.type)
      ? 0
      : clampCardPortOffset(hint?.targetOffsetPx, tBox, targetPosition);

    const [pathD, labelMidX, labelMidY] = getSmartEdgePath({
      sourceX: x1,
      sourceY: y1,
      sourcePosition,
      targetX: x2,
      targetY: y2,
      targetPosition,
      nodes: sizedNodes as any,
      sourceNodeId: edge.source,
      targetNodeId: edge.target,
      controlPoints: controlPoints.length > 0 ? controlPoints : undefined,
      routingMode,
      sourceOffsetPx: safeSourceOffsetPx,
      targetOffsetPx: safeTargetOffsetPx,
      channelOffsetPx: hint?.channelOffsetPx,
    });

    const isAssoc = !!edgeData?.isAssociation;
    const arrowMarkerId = registerArrowMarker(color);
    const markerEndAttr = isAssoc ? '' : `marker-end="url(#${arrowMarkerId})"`;
    const dashAttr = isAssoc ? 'stroke-dasharray="4,4"' : '';
    svg += `  <path d="${pathD}" fill="none" stroke="${escapeXml(color)}" stroke-width="${isAssoc ? 1.8 : 2.5}" data-edge-id="${escapeXml(edge.id)}" ${dashAttr} ${markerEndAttr} />\n`;

    if (edgeData?.conditionText) {
      let finalMidX = labelMidX;
      let finalMidY = labelMidY;
      if (typeof edgeData.labelPosition === 'number') {
        const pt = getPointOnSvgPath(pathD, edgeData.labelPosition);
        if (pt) {
          finalMidX = pt.x;
          finalMidY = pt.y;
        }
      }
      const tagY = finalMidY;
      const condText = escapeXml(String(edgeData.conditionText));
      const labelW = Math.max(String(edgeData.conditionText).length * 7 + 16, 60);
      svg += `  <rect x="${finalMidX - labelW / 2}" y="${tagY - 9}" width="${labelW}" height="18" rx="4" fill="#1E293B" stroke="${escapeXml(color)}" stroke-width="1" />
  <text x="${finalMidX}" y="${tagY + 4}" text-anchor="middle" fill="#E2E8F0" font-size="10" font-weight="bold">${condText}</text>\n`;
    }
  });

  // 3. Draw BPMN Functional Nodes
  nodes
    .filter((n) => n.type !== 'PoolLane')
    .forEach((node) => {
      const nodeData = (node.data || {}) as Record<string, any>;
      const box = boxById.get(node.id)!;
      const { x, y, w, h } = box;

      const rawTitle = String(nodeData.title || '');
      const idCode = String(nodeData.standardId || '');
      const role = String(nodeData.responsible || nodeData.roleName || nodeData.laneName || '');
      const itSystem = String(nodeData.itSystem || '');
      const description = String(nodeData.description || '');

      const isStart = node.type === 'StartEvent';
      const isEnd = node.type === 'EndEvent';
      const isTimer = node.type === 'TimerBoundaryEvent';
      const isGateway = isGatewayNodeType(node.type);
      const isSubprocess = node.type === 'SubProcess';
      const resolved = resolveNodeTextColors(nodeData, nodeData.customBgOpacity ?? 95, true);
      const cardFill = nodeData.customBgColor || '#1E293B';

      if (isStart) {
        const cx = x + w / 2;
        const cy = y + h / 2;
        const r = Math.min(w, h) / 2 - 2;
        const strokeColor = nodeData.customBorderColor || '#10B981';
        const titleMaxChars = Math.max(12, Math.floor((r * 1.65) / 5.2));
        const titleLines = wrapText(rawTitle, titleMaxChars, 2);

        svg += `  <g id="${node.id}">
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="${cardFill}" stroke="${strokeColor}" stroke-width="2.5" />
    <circle cx="${cx}" cy="${cy - 12}" r="11" fill="#10B981" fill-opacity="0.2" />
    <polygon points="${cx - 3},${cy - 16} ${cx + 5},${cy - 12} ${cx - 3},${cy - 8}" fill="#10B981" />
    <text x="${cx}" y="${cy + 6}" text-anchor="middle" fill="${resolved.headerIdColor || '#10B981'}" font-size="9" font-weight="bold" font-family="monospace">${escapeXml(idCode || 'INI')}</text>
    ${titleLines[0] ? `<text x="${cx}" y="${cy + 17}" text-anchor="middle" fill="${resolved.titleColor}" font-size="8.5" font-weight="500">${escapeXml(titleLines[0])}</text>` : ''}
    ${titleLines[1] ? `<text x="${cx}" y="${cy + 27}" text-anchor="middle" fill="${resolved.titleColor}" font-size="8.5" font-weight="500">${escapeXml(titleLines[1])}</text>` : ''}
  </g>\n`;
      } else if (isEnd) {
        const cx = x + w / 2;
        const cy = y + h / 2;
        const r = Math.min(w, h) / 2 - 2;
        const strokeColor = nodeData.customBorderColor || '#EF4444';
        const titleMaxChars = Math.max(12, Math.floor((r * 1.65) / 5.2));
        const titleLines = wrapText(rawTitle, titleMaxChars, 2);

        svg += `  <g id="${node.id}">
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="${cardFill}" stroke="${strokeColor}" stroke-width="3.5" />
    <circle cx="${cx}" cy="${cy - 12}" r="11" fill="#EF4444" fill-opacity="0.2" />
    <rect x="${cx - 4.5}" y="${cy - 16.5}" width="9" height="9" rx="1.5" fill="#EF4444" />
    <text x="${cx}" y="${cy + 6}" text-anchor="middle" fill="${resolved.headerIdColor || '#EF4444'}" font-size="9" font-weight="bold" font-family="monospace">${escapeXml(idCode || 'FIN')}</text>
    ${titleLines[0] ? `<text x="${cx}" y="${cy + 17}" text-anchor="middle" fill="${resolved.titleColor}" font-size="8.5" font-weight="500">${escapeXml(titleLines[0])}</text>` : ''}
    ${titleLines[1] ? `<text x="${cx}" y="${cy + 27}" text-anchor="middle" fill="${resolved.titleColor}" font-size="8.5" font-weight="500">${escapeXml(titleLines[1])}</text>` : ''}
  </g>\n`;
      } else if (isTimer) {
        const cx = x + w / 2;
        const cy = y + h / 2;
        const r = Math.min(w, h) / 2 - 2;
        const strokeColor = nodeData.customBorderColor || '#F59E0B';
        const sla = nodeData.slaDuration as { value?: number; unit?: string; isPeremptory?: boolean } | undefined;
        const timerLabel = sla && typeof sla.value === 'number'
          ? `${sla.value} ${sla.unit === 'BUSINESS_DAYS' ? 'días háb.' : 'hrs'}`
          : rawTitle;
        const titleMaxChars = Math.max(12, Math.floor((r * 1.65) / 5.2));
        const labelLines = wrapText(timerLabel, titleMaxChars, 2);

        svg += `  <g id="${node.id}">
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="${cardFill}" stroke="${strokeColor}" stroke-width="2.5" stroke-dasharray="5,3" />
    <circle cx="${cx}" cy="${cy - 14}" r="10" fill="#F59E0B" fill-opacity="0.18" stroke="${strokeColor}" stroke-width="1.2" />
    <line x1="${cx}" y1="${cy - 14}" x2="${cx}" y2="${cy - 19}" stroke="${strokeColor}" stroke-width="1.6" stroke-linecap="round" />
    <line x1="${cx}" y1="${cy - 14}" x2="${cx + 4}" y2="${cy - 12}" stroke="${strokeColor}" stroke-width="1.6" stroke-linecap="round" />
    <text x="${cx}" y="${cy + 5}" text-anchor="middle" fill="${resolved.headerIdColor || '#F59E0B'}" font-size="9" font-weight="bold" font-family="monospace">${escapeXml(idCode || 'TMR')}</text>
    ${labelLines[0] ? `<text x="${cx}" y="${cy + 16}" text-anchor="middle" fill="${resolved.titleColor}" font-size="8.5" font-weight="500">${escapeXml(labelLines[0])}</text>` : ''}
    ${labelLines[1] ? `<text x="${cx}" y="${cy + 26}" text-anchor="middle" fill="${resolved.titleColor}" font-size="8.5" font-weight="500">${escapeXml(labelLines[1])}</text>` : ''}
    ${sla?.isPeremptory ? `<text x="${cx}" y="${cy + 36}" text-anchor="middle" fill="${resolved.badgeColor || '#F59E0B'}" font-size="7.5" font-weight="bold">ESTRICTO</text>` : ''}
  </g>\n`;
      } else if (isGateway) {
        const isParallel = node.type?.includes('Parallel');
        const strokeColor = nodeData.customBorderColor || (isParallel ? '#8B5CF6' : '#F59E0B');
        const gw = resolveSvgGatewayGeometry(box, Boolean(rawTitle.trim()));
        const iconSpan = Math.min(10, Math.max(7, Math.floor(gw.halfDiag * 0.25)));
        const pillCharsPerLine = Math.max(10, Math.floor((gw.pillW - 12) / 5.7));
        const pillMaxLines = Math.max(1, Math.min(3, Math.floor((gw.pillH - 16) / 11)));
        const titleLines = wrapText(rawTitle, pillCharsPerLine, pillMaxLines);
        const titleSvg = titleLines
          .map(
            (line, idx) =>
              `<text x="${gw.cx}" y="${gw.pillY + 23 + idx * 11}" text-anchor="middle" fill="${resolved.titleColor}" font-size="9.5" font-weight="500">${escapeXml(line)}</text>`
          )
          .join('\n    ');

        svg += `  <g id="${node.id}">
    <!-- Diamond -->
    <polygon points="${gw.cx},${gw.diamondTop} ${gw.cx + gw.halfDiag},${gw.diamondCy} ${gw.cx},${gw.diamondBottom} ${gw.cx - gw.halfDiag},${gw.diamondCy}" fill="${cardFill}" stroke="${strokeColor}" stroke-width="2.5" />
    ${
      isParallel
        ? `<!-- Plus icon -->
    <line x1="${gw.cx}" y1="${gw.diamondCy - iconSpan}" x2="${gw.cx}" y2="${gw.diamondCy + iconSpan}" stroke="#8B5CF6" stroke-width="3" stroke-linecap="round" />
    <line x1="${gw.cx - iconSpan}" y1="${gw.diamondCy}" x2="${gw.cx + iconSpan}" y2="${gw.diamondCy}" stroke="#8B5CF6" stroke-width="3" stroke-linecap="round" />`
        : `<!-- X icon -->
    <line x1="${gw.cx - iconSpan + 1}" y1="${gw.diamondCy - iconSpan + 1}" x2="${gw.cx + iconSpan - 1}" y2="${gw.diamondCy + iconSpan - 1}" stroke="#F59E0B" stroke-width="3" stroke-linecap="round" />
    <line x1="${gw.cx + iconSpan - 1}" y1="${gw.diamondCy - iconSpan + 1}" x2="${gw.cx - iconSpan + 1}" y2="${gw.diamondCy + iconSpan - 1}" stroke="#F59E0B" stroke-width="3" stroke-linecap="round" />`
    }
    <!-- Label Pill under Diamond -->
    <rect x="${gw.pillX}" y="${gw.pillY}" width="${gw.pillW}" height="${gw.pillH}" rx="6" fill="${nodeData.customHeaderBgColor || '#1E293B'}" stroke="#334155" stroke-width="1" />
    <text x="${gw.cx}" y="${gw.pillY + 12}" text-anchor="middle" fill="${resolved.headerIdColor || (isParallel ? '#8B5CF6' : '#F59E0B')}" font-size="9" font-weight="bold" font-family="monospace">${escapeXml(idCode || (isParallel ? 'PAR' : 'GTW'))}</text>
    ${titleSvg}
  </g>\n`;
      } else {
        // Task, SubProcess or Quality Checkpoint Card
        let strokeColor = '#0284C7';
        let headerBg = '#0284C7';
        let headerTextColor = '#38BDF8';
        let badgeLabel = 'User Task';

        if (isSubprocess) {
          strokeColor = '#6366F1';
          headerBg = '#6366F1';
          headerTextColor = '#A5B4FC';
          badgeLabel = 'Subproceso';
        } else if (node.type === 'QualityCheckpointEvent' || nodeData.nodeType === 'QUALITY_CHECKPOINT') {
          strokeColor = '#D946EF';
          headerBg = '#D946EF';
          headerTextColor = '#F0ABFC';
          badgeLabel = 'Control Calidad';
        } else if (node.type === 'ServiceTask' || nodeData.nodeType === 'SERVICE_TASK') {
          strokeColor = '#0D9488';
          headerBg = '#0D9488';
          headerTextColor = '#2DD4BF';
          badgeLabel = 'Service Task';
        } else if (node.type === 'ManualTask' || nodeData.nodeType === 'MANUAL_TASK') {
          strokeColor = '#EA580C';
          headerBg = '#EA580C';
          headerTextColor = '#FB923C';
          badgeLabel = 'Manual Task';
        }

        if (nodeData.customBorderColor) strokeColor = nodeData.customBorderColor;
        if (nodeData.customHeaderBgColor) headerBg = nodeData.customHeaderBgColor;

        const effectiveIdColor = resolved.headerIdColor || headerTextColor;
        const effectiveBadgeColor = resolved.badgeColor || headerTextColor;
        const effectiveTitleColor = resolved.titleColor;
        const effectiveDescColor = resolved.descriptionColor;
        const effectiveSysColor = nodeData.customMetaTextColor || nodeData.customTextColor || '#38BDF8';
        const effectiveRoleColor = nodeData.customMetaTextColor || nodeData.customTextColor || '#818CF8';

        const innerW = Math.max(120, w - 20);
        const badgeW = Math.min(Math.max(56, Math.round(badgeLabel.length * 5.6 + 14)), Math.floor(w * 0.48));
        const maxIdChars = Math.max(6, Math.floor((w - badgeW - 26) / 6));
        const displayId = truncateText(idCode, maxIdChars);

        const isTitleOnly = nodeData.displayMode === 'title_only';
        const showFooter = !isTitleOnly && h >= 92;
        const footerDividerY = y + h - 22;

        const titleCharsPerLine = Math.max(18, Math.floor(innerW / 6.4));
        const titleMaxLines = h >= 115 ? Math.min(4, Math.max(2, Math.floor((h - 54) / 14))) : 1;
        const titleLines = wrapText(rawTitle || 'Sin título', titleCharsPerLine, titleMaxLines);
        const titleSvg = titleLines
          .map(
            (line, idx) =>
              `<text x="${x + 10}" y="${y + 42 + idx * 14}" fill="${effectiveTitleColor}" font-size="11" font-weight="bold">${escapeXml(line)}</text>`
          )
          .join('\n    ');

        const descStartY = y + 42 + titleLines.length * 14 + 3;
        const availDescBottom = (showFooter ? footerDividerY : y + h) - 6;
        const availDescH = availDescBottom - descStartY;
        // Aprovechar todo el alto disponible en la tarjeta del Manual PDF (PST-206)
        const maxDescLines = !isTitleOnly && availDescH >= 10 ? Math.max(1, Math.floor(availDescH / 12)) : 0;
        const descCharsPerLine = Math.max(22, Math.floor(innerW / 5.3));
        const descLines = maxDescLines > 0 ? wrapText(description, descCharsPerLine, maxDescLines) : [];
        const descSvg = descLines
          .map(
            (line, idx) =>
              `<text x="${x + 10}" y="${descStartY + idx * 12}" fill="${effectiveDescColor}" font-size="9">${escapeXml(line)}</text>`
          )
          .join('\n    ');

        const bothMeta = Boolean(itSystem && role);
        const metaBudgetPx = bothMeta ? Math.floor((innerW - 14) / 2) : innerW - 6;
        const metaMaxChars = Math.max(8, Math.floor((metaBudgetPx - 14) / 5.1));
        const sysDisplay = itSystem ? truncateText(itSystem, metaMaxChars) : '';
        const roleDisplay = role ? truncateText(role, metaMaxChars) : '';

        svg += `  <g id="${node.id}">
    <!-- Card Frame -->
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${cardFill}" stroke="${strokeColor}" stroke-width="1.8" />
    
    <!-- Header -->
    <path d="M ${x} ${y + 12} A 12 12 0 0 1 ${x + 12} ${y} L ${x + w - 12} ${y} A 12 12 0 0 1 ${x + w} ${y + 12} L ${x + w} ${y + 26} L ${x} ${y + 26} Z" fill="${headerBg}" fill-opacity="0.18" />
    <line x1="${x}" y1="${y + 26}" x2="${x + w}" y2="${y + 26}" stroke="#334155" stroke-width="0.8" />

    <!-- Standard ID -->
    <text x="${x + 10}" y="${y + 17}" fill="${effectiveIdColor}" font-size="9.5" font-weight="bold" font-family="monospace">${escapeXml(displayId)}</text>

    <!-- Badge -->
    <rect x="${x + w - badgeW - 8}" y="${y + 6}" width="${badgeW}" height="15" rx="7.5" fill="${headerBg}" fill-opacity="0.25" stroke="${strokeColor}" stroke-width="0.8" stroke-opacity="0.5" />
    <text x="${x + w - badgeW / 2 - 8}" y="${y + 17}" text-anchor="middle" fill="${effectiveBadgeColor}" font-size="8.5" font-weight="600">${escapeXml(badgeLabel)}</text>

    <!-- Title -->
    ${titleSvg}

    <!-- Description -->
    ${descSvg}

    ${
      showFooter
        ? `<!-- Footer Divider & Meta -->
    <line x1="${x + 10}" y1="${footerDividerY}" x2="${x + w - 10}" y2="${footerDividerY}" stroke="#334155" stroke-width="0.8" />
    ${sysDisplay ? `<text x="${x + 10}" y="${y + h - 9}" fill="${effectiveSysColor}" font-size="8.5">⚙️ ${escapeXml(sysDisplay)}</text>` : ''}
    ${roleDisplay ? `<text x="${x + w - 10}" y="${y + h - 9}" text-anchor="end" fill="${effectiveRoleColor}" font-size="8.5">👤 ${escapeXml(roleDisplay)}</text>` : ''}`
        : ''
    }

    ${
      isSubprocess
        ? `<!-- SubProcess [+] Marker -->
    <rect x="${x + w / 2 - 8}" y="${y + h - 7}" width="16" height="14" rx="2" fill="#0F172A" stroke="${strokeColor}" stroke-width="1.5" />
    <line x1="${x + w / 2 - 4}" y1="${y + h}" x2="${x + w / 2 + 4}" y2="${y + h}" stroke="${strokeColor}" stroke-width="1.5" />
    <line x1="${x + w / 2}" y1="${y + h - 4}" x2="${x + w / 2}" y2="${y + h + 4}" stroke="${strokeColor}" stroke-width="1.5" />`
        : ''
    }
  </g>\n`;
      }
    });

  svg += `</svg>`;
  return svg;
}

export function downloadSvgFile(project: ProcessProjectFile, measuredSizes?: Record<string, Size>) {
  const svg = generateProcessSvg(project, measuredSizes);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${project.documentControl.documentCode}_${project.documentControl.documentTitle.replace(/[^a-zA-Z0-9_-]/g, '_')}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// La descarga PNG del Centro de Exportación usa pngExportService (captura de los
// componentes reales del lienzo, PST-117). Este motor SVG alimenta la descarga SVG
// vectorial y la rasterización HD del diagrama para Manual PDF y Word (.docx).

export const MANUAL_RASTER_MAX_WIDTH = 4800;
export const MANUAL_RASTER_MAX_HEIGHT = 3200;

/**
 * Calcula una escala segura manteniendo nitidez > 650 DPI en A4 (legible al 400%)
 * sin generar lienzos sobredimensionados ni agotar la memoria del navegador.
 */
export function computeSafeRasterScale(
  width: number,
  height: number,
  requestedScale: number = 1.8,
  maxWidth: number = MANUAL_RASTER_MAX_WIDTH,
  maxHeight: number = MANUAL_RASTER_MAX_HEIGHT
): number {
  const safeW = Math.max(width || 0, 1);
  const safeH = Math.max(height || 0, 1);
  const byWidth = maxWidth / safeW;
  const byHeight = maxHeight / safeH;
  return Math.max(0.25, Math.min(requestedScale, byWidth, byHeight));
}

export async function renderProjectToPngDataUrl(
  project: ProcessProjectFile,
  scale: number = 2,
  _mode: 'light' | 'dark' = 'light',
  measuredSizes?: Record<string, Size>
): Promise<string> {
  const svgString = generateProcessSvg(project, measuredSizes);
  const img = new Image();
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  return new Promise((resolve, reject) => {
    img.onload = () => {
      const effectiveScale = computeSafeRasterScale(img.width, img.height, scale);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(Math.round(img.width * effectiveScale), 400);
      canvas.height = Math.max(Math.round(img.height * effectiveScale), 200);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('No se pudo inicializar canvas 2D'));
        return;
      }
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(effectiveScale, effectiveScale);
      ctx.drawImage(img, 0, 0);
      const dataUrl = canvas.toDataURL('image/png');
      URL.revokeObjectURL(url);
      resolve(dataUrl);
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(e);
    };
    img.src = url;
  });
}
