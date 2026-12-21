import React, { memo, useState, useRef, useCallback, useEffect } from 'react';
import { BaseEdge, EdgeLabelRenderer, EdgeProps, useInternalNode, useNodes, useReactFlow, useViewport, type InternalNode } from '@xyflow/react';
import { snapToNodeBorder, type NodeBox } from '../../../utils/edgeAnchors';
import { getSmartEdgePath, getPointOnSvgPath, getClosestRatioOnSvgPath, computeOrthogonalEdgeLayoutHints } from '../../../utils/smartRouting';
import {
  resolveEdgeControlPoints,
  resolveEdgeRoutingMode,
  resolveProjectDefaultRoutingMode,
  edgeStyleToRoutingMode,
  toRelativeControlPoints,
  insertOrPickControlPointAt,
  distributeControlPointsOnPath,
  type CanvasPoint
} from '../../../utils/edgeControlPoints';
import { useCanvasStore } from '../../../store/useCanvasStore';
import { useProjectStore } from '../../../store/useProjectStore';
import { useAuthStore } from '../../../store/useAuthStore';
import { GripVertical } from 'lucide-react';
import { useIsExportRender, useExportEdgeStyle } from '../../export/ExportRenderContext';
import { computeArrowheadPath } from '../../../utils/edgeArrowhead';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const SequenceFlowEdge = memo(({
  id,
  source,
  target,
  sourceX: rawSourceX,
  sourceY: rawSourceY,
  targetX: rawTargetX,
  targetY: rawTargetY,
  sourcePosition,
  targetPosition,
  style = {},
  data,
  selected: selectedProp
}: EdgeProps<any>) => {
  // En la exportación (PST-117) el conector se dibuja siempre como no seleccionado
  // y sus extremos se apoyan en el borde del nodo (los handles no se dibujan).
  const isExportRender = useIsExportRender();
  const exportEdgeStyle = useExportEdgeStyle();
  const selected = isExportRender ? false : selectedProp;
  const sourceInternal = useInternalNode(source);
  const targetInternal = useInternalNode(target);
  const toBox = (n: InternalNode | undefined): NodeBox | null =>
    n
      ? {
          x: n.internals.positionAbsolute.x,
          y: n.internals.positionAbsolute.y,
          width: n.measured?.width ?? n.width ?? 0,
          height: n.measured?.height ?? n.height ?? 0,
          type: n.type
        }
      : null;
  const sourcePoint = isExportRender
    ? snapToNodeBorder({ x: rawSourceX, y: rawSourceY }, sourcePosition, toBox(sourceInternal))
    : { x: rawSourceX, y: rawSourceY };
  const targetPoint = isExportRender
    ? snapToNodeBorder({ x: rawTargetX, y: rawTargetY }, targetPosition, toBox(targetInternal))
    : { x: rawTargetX, y: rawTargetY };
  const sourceX = sourcePoint.x;
  const sourceY = sourcePoint.y;
  const targetX = targetPoint.x;
  const targetY = targetPoint.y;
  const nodes = useNodes();
  const { screenToFlowPosition, getEdges } = useReactFlow();
  const { zoom } = useViewport();
  const inverseZoom = 1 / Math.max(zoom || 1, 0.1);
  const updateEdgeData = useCanvasStore((state) => state.updateEdgeData);
  const selectEdge = useCanvasStore((state) => state.selectEdge);
  const isCanvasLocked = useCanvasStore((state) => state.isCanvasLocked);
  const currentCanvasPermission = useAuthStore((state) => state.currentCanvasPermission);
  const currentProject = useProjectStore((state) => state.currentProject);
  const projectDefaultMode = isExportRender && exportEdgeStyle
    ? edgeStyleToRoutingMode(exportEdgeStyle)
    : resolveProjectDefaultRoutingMode(currentProject);
  const canEditEdge =
    !isExportRender &&
    !isCanvasLocked &&
    currentCanvasPermission !== 'READ_ONLY' &&
    currentCanvasPermission !== 'COMMENTS';

  const [isHovered, setIsHovered] = useState(false);
  const hoverLeaveTimerRef = useRef<number | null>(null);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const draggingIndexRef = useRef<number | null>(null);
  const dragPointsRef = useRef<CanvasPoint[] | null>(null);

  useEffect(() => {
    return () => {
      if (hoverLeaveTimerRef.current !== null) {
        window.clearTimeout(hoverLeaveTimerRef.current);
      }
    };
  }, []);

  const enterHover = useCallback(() => {
    if (hoverLeaveTimerRef.current !== null) {
      window.clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
    setIsHovered(true);
  }, []);

  const scheduleLeaveHover = useCallback(() => {
    if (draggingIndexRef.current !== null || isDraggingLabelRef.current) return;
    if (hoverLeaveTimerRef.current !== null) {
      window.clearTimeout(hoverLeaveTimerRef.current);
    }
    hoverLeaveTimerRef.current = window.setTimeout(() => {
      if (draggingIndexRef.current === null && !isDraggingLabelRef.current) {
        setIsHovered(false);
      }
    }, 60);
  }, []);

  const sourceNode = nodes.find((n) => n.id === source);
  const targetNode = nodes.find((n) => n.id === target);
  const resolvedPoints = resolveEdgeControlPoints(data, sourcePoint, targetPoint, {
    sourcePos: sourceNode?.position,
    targetPos: targetNode?.position,
  });
  const hasExplicitPoints = resolvedPoints.length > 0;
  const pointsCount = Math.max(
    1,
    Math.min(4, data?.controlPointsCount || (hasExplicitPoints ? resolvedPoints.length : 1))
  );
  const existingPoints = resolvedPoints.slice(0, pointsCount);
  const routingMode = resolveEdgeRoutingMode(data, projectDefaultMode);
  const orthoHint = routingMode === 'ORTHOGONAL'
    ? computeOrthogonalEdgeLayoutHints(getEdges() as any, nodes as any, projectDefaultMode).get(id)
    : undefined;

  const [edgePath, labelX, labelY] = getSmartEdgePath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    nodes,
    sourceNodeId: source,
    targetNodeId: target,
    padding: 24,
    controlPoints: existingPoints.length > 0 ? existingPoints : undefined,
    routingMode,
    sourceOffsetPx: orthoHint?.sourceOffsetPx,
    targetOffsetPx: orthoHint?.targetOffsetPx,
    channelOffsetPx: orthoHint?.channelOffsetPx,
  });

  const conditionText = data?.conditionText;
  const customStroke = data?.strokeColor;
  const customWidth = data?.strokeWidth || (selected ? 2.5 : 1.5);
  const isAnimated = data?.isAnimated;
  const defaultStroke = selected ? 'var(--theme-accent)' : (customStroke || 'var(--theme-edge-color, var(--theme-border))');

  const getDefaultPointPos = useCallback((idx: number, total: number) => {
    const ratio = (idx + 1) / (total + 1);
    const ptOnPath = getPointOnSvgPath(edgePath, ratio);
    if (ptOnPath) {
      return { x: Math.round(ptOnPath.x), y: Math.round(ptOnPath.y) };
    }
    if (total === 1) return { x: Math.round(labelX), y: Math.round(labelY) };
    return {
      x: Math.round(sourceX + (targetX - sourceX) * ratio),
      y: Math.round(sourceY + (targetY - sourceY) * ratio),
    };
  }, [edgePath, labelX, labelY, sourceX, sourceY, targetX, targetY]);

  const displayedPoints: CanvasPoint[] =
    existingPoints.length >= pointsCount
      ? existingPoints
      : existingPoints.length > 0
      ? distributeControlPointsOnPath(
          existingPoints,
          pointsCount,
          (ratio) => getPointOnSvgPath(edgePath, ratio) || { x: sourceX + (targetX - sourceX) * ratio, y: sourceY + (targetY - sourceY) * ratio },
          sourcePoint,
          targetPoint
        )
      : Array.from({ length: pointsCount }, (_, idx) => getDefaultPointPos(idx, pointsCount));

  const handles = displayedPoints.map((pos, i) => ({
    index: i,
    x: pos.x,
    y: pos.y,
    isCustom: Boolean(existingPoints[i]),
  }));

  const persistControlPoints = useCallback((points: CanvasPoint[], pushHistory: boolean) => {
    const clean = points.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));
    if (clean.length === 0) {
      updateEdgeData(id, {
        relativeControlPoints: undefined,
        migratedAnchor: undefined,
        controlPoints: undefined,
        controlPoint: undefined,
        controlPointsCount: undefined,
      }, pushHistory);
      return;
    }
    const rel = toRelativeControlPoints(clean, sourcePoint, targetPoint);
    updateEdgeData(id, {
      relativeControlPoints: rel,
      migratedAnchor: undefined,
      controlPoints: clean,
      controlPoint: clean[0],
      controlPointsCount: clean.length,
    }, pushHistory);
  }, [id, sourcePoint, targetPoint, updateEdgeData]);

  const applySnapping = useCallback((rawX: number, rawY: number) => {
    let newX = Math.round(rawX);
    const newY = Math.round(rawY);
    const allEdges = getEdges();
    const SNAP_DIST = 10;
    for (const otherEdge of allEdges) {
      if (otherEdge.id === id) continue;
      const otherCps = (otherEdge.data as any)?.controlPoints;
      if (Array.isArray(otherCps)) {
        for (const cp of otherCps) {
          if (cp && Math.abs(cp.x - newX) <= SNAP_DIST) {
            newX = cp.x;
            break;
          }
        }
      } else {
        const otherCp = (otherEdge.data as any)?.controlPoint;
        if (otherCp && Math.abs(otherCp.x - newX) <= SNAP_DIST) {
          newX = otherCp.x;
          break;
        }
      }
    }
    return { x: newX, y: newY };
  }, [getEdges, id]);

  const handlePointerDown = useCallback((index: number) => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    selectEdge(id);
    if (!canEditEdge) return;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
    const basePoints = displayedPoints.map((p) => ({ x: p.x, y: p.y }));
    dragPointsRef.current = basePoints;
    setDraggingIndex(index);
    draggingIndexRef.current = index;
    useProjectStore.getState().pushSnapshot('Ajustar punto de conexión');
  }, [id, selectEdge, canEditEdge, displayedPoints]);

  const handlePathPointerDown = useCallback((e: React.PointerEvent<SVGPathElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    selectEdge(id);
    if (!canEditEdge) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}

    const flowPos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
    const snapped = applySnapping(flowPos.x, flowPos.y);
    const pickRadius = Math.min(36, 18 / Math.max(zoom || 1, 0.25));
    const { points: nextPoints, activeIndex } = insertOrPickControlPointAt(
      existingPoints,
      snapped,
      sourcePoint,
      targetPoint,
      4,
      pickRadius
    );
    const positioned = nextPoints.map((pt, i) => (i === activeIndex ? snapped : pt));
    dragPointsRef.current = positioned;
    setDraggingIndex(activeIndex);
    draggingIndexRef.current = activeIndex;
    useProjectStore.getState().pushSnapshot('Ajustar trayectoria de conexión');
    persistControlPoints(positioned, false);
  }, [id, selectEdge, canEditEdge, screenToFlowPosition, applySnapping, zoom, existingPoints, sourcePoint, targetPoint, persistControlPoints]);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    const idx = draggingIndexRef.current;
    if (idx === null) return;
    e.stopPropagation();

    const flowPos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
    const snapped = applySnapping(flowPos.x, flowPos.y);
    const basePoints = dragPointsRef.current || displayedPoints;
    const updatedPoints = basePoints.map((pt, i) => (i === idx ? snapped : { x: pt.x, y: pt.y }));
    dragPointsRef.current = updatedPoints;
    persistControlPoints(updatedPoints, false);
  }, [screenToFlowPosition, applySnapping, displayedPoints, persistControlPoints]);

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    if (draggingIndexRef.current !== null) {
      setDraggingIndex(null);
      draggingIndexRef.current = null;
      dragPointsRef.current = null;
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}
    }
  }, []);

  const handleDoubleClick = useCallback((index: number) => (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canEditEdge) return;
    const nextPoints = existingPoints.filter((_, idx) => idx !== index);
    persistControlPoints(nextPoints, true);
  }, [canEditEdge, existingPoints, persistControlPoints]);

  // Label drag & drop along the edge path
  const [isDraggingLabel, setIsDraggingLabel] = useState(false);
  const isDraggingLabelRef = useRef(false);

  const labelPosRatio = data?.labelPosition;
  let finalLabelX = labelX;
  let finalLabelY = labelY;

  if (typeof labelPosRatio === 'number') {
    const ptOnPath = getPointOnSvgPath(edgePath, labelPosRatio);
    if (ptOnPath) {
      finalLabelX = ptOnPath.x;
      finalLabelY = ptOnPath.y;
    }
  }

  const handleLabelPointerDown = useCallback((e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    selectEdge(id);
    if (!canEditEdge) return;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
    setIsDraggingLabel(true);
    isDraggingLabelRef.current = true;
    useProjectStore.getState().pushSnapshot('Mover etiqueta de conexión');
  }, [id, selectEdge, canEditEdge]);

  const handleLabelPointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDraggingLabelRef.current) return;
    e.stopPropagation();
    const flowPos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
    const ratio = getClosestRatioOnSvgPath(edgePath, flowPos);
    updateEdgeData(id, { labelPosition: ratio }, false);
  }, [id, edgePath, screenToFlowPosition, updateEdgeData]);

  const handleLabelPointerUp = useCallback((e: React.PointerEvent) => {
    if (isDraggingLabelRef.current) {
      setIsDraggingLabel(false);
      isDraggingLabelRef.current = false;
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}
    }
  }, []);

  const handleLabelDoubleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canEditEdge) return;
    updateEdgeData(id, { labelPosition: undefined }, true);
  }, [id, canEditEdge, updateEdgeData]);

  const selectedEdgeId = useCanvasStore((state) => state.selectedEdgeId);
  const isEdgeSelected = !isExportRender && Boolean(selected || selectedEdgeId === id);
  const showHandles = !isExportRender && (isEdgeSelected || isHovered || draggingIndex !== null);
  const arrowhead = !data?.isAssociation
    ? computeArrowheadPath(edgePath, {
        targetPosition,
        strokeWidth: customWidth,
        tipBackoffPx: isExportRender ? 0 : 2
      })
    : null;

  return (
    <>
      {/* Invisible wider hit-area (24px) for hover, selection and 1-gesture drag from path */}
      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={24}
        className={`nodrag nopan ${canEditEdge ? 'cursor-grab' : 'cursor-pointer'}`}
        onPointerEnter={enterHover}
        onPointerLeave={scheduleLeaveHover}
        onPointerDown={handlePathPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      />

      {/* Visible Edge */}
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={undefined}
        style={{
          ...style,
          strokeWidth: customWidth,
          stroke: defaultStroke,
          strokeDasharray: isAnimated ? '5,5' : (data?.isAssociation ? '4,4' : style.strokeDasharray),
          animation: isAnimated ? 'flowAnimation 1s linear infinite' : undefined,
          transition: draggingIndex !== null || isDraggingLabel ? 'none' : 'stroke 0.15s, stroke-width 0.15s',
        }}
      />

      {/* Directional Arrowhead in Target (inherits stroke color, clear of handles in canvas & snapped to border in PNG/PDF) */}
      {arrowhead && (
        <path
          d={arrowhead.d}
          className="react-flow__edge-path"
          style={{
            fill: defaultStroke,
            stroke: 'none',
            pointerEvents: 'none',
            transition: draggingIndex !== null || isDraggingLabel ? 'none' : 'fill 0.15s',
          }}
        />
      )}

      {/* Interactive Control Point Handles (zoom-compensated: >=24px hit area, 14px visible dot) */}
      {showHandles && (
        <EdgeLabelRenderer>
          {handles.map((h) => {
            const isThisDragging = draggingIndex === h.index;
            return (
              <div
                key={h.index}
                style={{
                  position: 'absolute',
                  transform: `translate(-50%, -50%) translate(${h.x}px,${h.y}px) scale(${inverseZoom})`,
                  pointerEvents: 'all',
                  zIndex: isThisDragging ? 60 : (isEdgeSelected ? 50 : 35),
                }}
                className="nodrag nopan"
                onPointerEnter={enterHover}
                onPointerLeave={scheduleLeaveHover}
              >
                <div
                  role="button"
                  tabIndex={0}
                  aria-label={`Punto de ajuste ${h.index + 1} de ${pointsCount}`}
                  onPointerDown={handlePointerDown(h.index)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  onDoubleClick={handleDoubleClick(h.index)}
                  title={`Punto ${h.index + 1} (${pointsCount} punto${pointsCount > 1 ? 's' : ''}): arrastrá para moldear la conexión. Doble clic para quitar este punto.`}
                  style={{ cursor: isThisDragging ? 'grabbing' : canEditEdge ? 'grab' : 'pointer' }}
                  className="nodrag nopan w-6 h-6 flex items-center justify-center rounded-full"
                >
                  <div
                    className={`w-3.5 h-3.5 rounded-full border-2 transition-transform duration-100 flex items-center justify-center font-mono text-[9px] font-bold select-none ${
                      isThisDragging
                        ? 'bg-amber-400 border-slate-900 text-slate-950 shadow-[0_0_10px_rgba(245,158,11,0.9)] scale-125'
                        : isEdgeSelected
                        ? 'bg-theme-accent border-slate-900 text-slate-950 shadow-[0_0_8px_rgba(56,189,248,0.7)] hover:scale-125'
                        : h.isCustom
                        ? 'bg-amber-500/90 border-slate-900 text-slate-950 shadow-sm hover:scale-125'
                        : 'bg-theme-surface border-theme-accent/80 text-theme-accent opacity-85 hover:opacity-100 hover:scale-125 shadow-sm'
                    }`}
                  >
                    {pointsCount > 1 ? (h.index + 1) : <div className="w-1.5 h-1.5 rounded-full bg-slate-900/60" />}
                  </div>
                </div>
              </div>
            );
          })}
        </EdgeLabelRenderer>
      )}

      {/* Condition / Label Text - Interactive & Draggable along the line */}
      {conditionText && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              width: 'max-content',
              maxWidth: isExportRender ? 240 : 180,
              transform: `translate(-50%, -50%) translate(${finalLabelX}px,${finalLabelY}px)`,
              pointerEvents: isExportRender ? 'none' : 'all',
              zIndex: isDraggingLabel ? 70 : (isEdgeSelected ? 48 : 32),
              cursor: isExportRender ? 'default' : (isDraggingLabel ? 'grabbing' : canEditEdge ? 'grab' : 'default'),
            }}
            onPointerDown={handleLabelPointerDown}
            onPointerMove={handleLabelPointerMove}
            onPointerUp={handleLabelPointerUp}
            onPointerCancel={handleLabelPointerUp}
            onDoubleClick={handleLabelDoubleClick}
            onPointerEnter={enterHover}
            onPointerLeave={scheduleLeaveHover}
            title={isExportRender ? undefined : 'Arrastrá para mover la etiqueta a lo largo de la línea. Doble clic para centrar.'}
            className={`nodrag nopan px-2 py-0.5 rounded border text-[9px] font-mono shadow-sm select-none flex items-center space-x-1 ${
              isExportRender
                ? 'bg-theme-surface/95 border-theme-border text-theme-accent'
                : isDraggingLabel
                ? 'backdrop-blur-sm transition-all duration-75 bg-amber-400 border-slate-900 text-slate-950 ring-2 ring-amber-400/60 shadow-lg scale-110'
                : isEdgeSelected
                ? 'backdrop-blur-sm transition-all duration-75 bg-theme-surface/95 border-theme-accent text-theme-accent hover:border-theme-accent hover:scale-105 shadow-md'
                : 'backdrop-blur-sm transition-all duration-75 bg-theme-surface/95 border-theme-border text-theme-accent hover:border-theme-accent/60'
            }`}
          >
            {!isExportRender && <GripVertical className="w-2.5 h-2.5 opacity-40 shrink-0" />}
            <span className="whitespace-normal break-words leading-tight text-center">{conditionText}</span>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});

SequenceFlowEdge.displayName = 'SequenceFlowEdge';
