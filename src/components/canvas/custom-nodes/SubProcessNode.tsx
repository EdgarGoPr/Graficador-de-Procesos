import React, { memo } from 'react';
import { Handle, Position, NodeProps, NodeResizer, useStore } from '@xyflow/react';
import { BpmnNodeData } from '../../../types/process';
import { hexToRgba } from '../../../types/theme';
import { resolveNodeTextColors } from '../../../utils/nodeContrast';
import { hasExplicitNodeHeight, hasExplicitNodeWidth } from '../../../utils/nodeSizing';
import { useCanvasStore } from '../../../store/useCanvasStore';
import { useIsDarkTheme } from '../../../store/useUiStore';
import { useAdaptiveNodeTextClamp, getLineClampStyle } from '../../../hooks/useAdaptiveNodeTextClamp';
import { useExportOpenSubProcess, useIsExportRender } from '../../export/ExportRenderContext';
import { Layers, ListOrdered, Plus, ExternalLink } from 'lucide-react';

export const SubProcessNode = memo(({ id, data, selected }: NodeProps<any>) => {
  const nodeData = data as BpmnNodeData;
  const hasExplicitWidth = useStore((s) => hasExplicitNodeWidth(s.nodeLookup.get(id)));
  const hasExplicitHeight = useStore((s) => hasExplicitNodeHeight(s.nodeLookup.get(id)));
  const { enterSubProcess } = useCanvasStore();
  const isExportRender = useIsExportRender();
  const exportOpenSubProcess = useExportOpenSubProcess();

  const hasNavigableInternalGraph = Boolean(
    (nodeData.subProcessCanvas?.nodes?.length ?? 0) > 0 ||
      (nodeData.compressedSnapshot?.nodes?.length ?? 0) > 0
  );
  const canShowPlusMarker = !isExportRender || (Boolean(exportOpenSubProcess) && hasNavigableInternalGraph);

  const handleOpenLink = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isExportRender || !nodeData.link) return;
    const raw = nodeData.link.trim();
    if (!raw) return;
    const href = raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`;
    window.open(href, '_blank', 'noopener,noreferrer');
  };

  const handleEnterSubProcess = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (exportOpenSubProcess) {
      if (hasNavigableInternalGraph) exportOpenSubProcess(id);
      return;
    }
    if (isExportRender) return;
    enterSubProcess(id);
  };

  const stepsCount = nodeData.subProcessSteps?.length || 0;
  const isTitleOnly = nodeData.displayMode === 'title_only';

  const { containerRef, titleRef, descRef, clamps, exportTexts } = useAdaptiveNodeTextClamp(
    [
      nodeData.title,
      nodeData.description,
      nodeData.customFontSize,
      isTitleOnly,
      stepsCount,
      hasExplicitHeight
    ],
    hasExplicitHeight,
    { title: nodeData.title, description: nodeData.description }
  );

  const opacity = nodeData.customBgOpacity ?? 95;
  const isDarkTheme = useIsDarkTheme();
  const resolved = resolveNodeTextColors(nodeData, opacity, isDarkTheme);
  const { contrast } = resolved;

  const customContainerStyle: React.CSSProperties = {
    backgroundColor: nodeData.customBgColor ? hexToRgba(nodeData.customBgColor, opacity) : undefined,
    borderColor: nodeData.customBorderColor || undefined,
    color: resolved.descriptionColor,
  };

  const customHeaderStyle: React.CSSProperties = {
    backgroundColor: nodeData.customHeaderBgColor || undefined,
    color: resolved.headerIdColor || undefined,
  };

  const titleFontSize = nodeData.customFontSize ? `${nodeData.customFontSize}px` : undefined;
  const descFontSize = nodeData.customFontSize ? `${Math.max(9, nodeData.customFontSize - 2)}px` : undefined;

  return (
    <div
      style={customContainerStyle}
      onDoubleClick={isExportRender ? undefined : handleEnterSubProcess}
      title={isExportRender ? undefined : 'Doble clic o clic en [+] para ingresar al subproceso'}
      className={`group relative w-full h-full ${
        isTitleOnly
          ? `min-w-[180px] min-h-[75px] ${hasExplicitWidth ? '' : 'max-w-[280px]'}`
          : `min-w-[230px] min-h-[135px] ${hasExplicitWidth ? '' : 'max-w-[320px]'}`
      } flex flex-col justify-between rounded-xl bg-theme-surface/95 backdrop-blur-sm border-2 border-indigo-400/50 transition-colors transition-shadow duration-150 shadow-md ${
        selected
          ? '!ring-2 !ring-indigo-400 !border-indigo-400 shadow-2xl scale-[1.01]'
          : 'hover:border-indigo-400/80 hover:shadow-lg'
      }`}
    >
      <NodeResizer
        isVisible={!isExportRender && selected}
        minWidth={isTitleOnly ? 160 : 210}
        minHeight={isTitleOnly ? 65 : 120}
        handleClassName="!w-3 !h-3 !bg-indigo-400 !border-2 !border-slate-900 !rounded-full shadow-lg hover:scale-125 transition-transform z-50 cursor-nwse-resize"
        lineClassName="!border-2 !border-indigo-400 !border-dashed"
      />

      {/* Target Handle (Left) */}
      <Handle
        type="target"
        position={Position.Left}
        isConnectable={!isExportRender}
        style={isExportRender ? { opacity: 0, pointerEvents: 'none' } : undefined}
        className={`!w-3.5 !h-3.5 !bg-indigo-400 !border-2 !border-slate-900 !rounded-full shadow-md !left-[-7px] transition-transform z-40 ${
          isExportRender ? '!opacity-0 !pointer-events-none' : 'hover:scale-125'
        }`}
      />

      {/* Inner Clipped Content Container */}
      <div className="w-full h-full flex flex-col justify-between rounded-xl overflow-hidden">
        {/* Header / Title Box */}
        <div
          style={customHeaderStyle}
          className="flex items-center justify-between px-2.5 py-1.5 bg-gradient-to-r from-indigo-500/10 to-transparent rounded-t-lg border-b border-theme-border overflow-hidden shrink-0"
        >
          <div className="flex items-center space-x-1.5 min-w-0">
            <div
              style={resolved.headerIdColor ? { color: resolved.headerIdColor } : undefined}
              className="p-1 rounded bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 shrink-0"
            >
              <Layers className="w-3 h-3" />
            </div>
            <span
              style={resolved.headerIdColor ? { color: resolved.headerIdColor } : undefined}
              className="text-[10px] font-mono font-bold tracking-wider text-indigo-800 dark:text-indigo-400 truncate"
            >
              {nodeData.standardId || 'SUB-01'}
            </span>
          </div>
          <div className="flex items-center space-x-1 shrink-0">
            {nodeData.link && (
              <button
                type="button"
                onClick={handleOpenLink}
                title={`Abrir enlace: ${nodeData.link}`}
                className="p-1 rounded bg-indigo-500/15 hover:bg-indigo-500/30 text-indigo-700 dark:text-indigo-300 hover:text-indigo-900 dark:hover:text-indigo-200 border border-indigo-500/30 transition-all hover:scale-110 shadow-xs cursor-pointer flex items-center justify-center"
              >
                <ExternalLink className="w-2.5 h-2.5" />
              </button>
            )}
            <span
              style={resolved.badgeColor ? { color: resolved.badgeColor, borderColor: resolved.badgeColor } : undefined}
              className="text-[9px] font-medium px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-800 dark:text-indigo-300 border border-indigo-600/35 dark:border-indigo-500/25"
            >
              Subproceso
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="p-2.5 flex-1 min-h-0 flex flex-col justify-between gap-1.5 overflow-hidden">
          <div ref={containerRef} className="flex-1 min-h-0 overflow-hidden">
            <h4
              ref={titleRef}
              title={nodeData.title || undefined}
              style={getLineClampStyle(
                isTitleOnly ? Math.min(3, clamps.titleMaxLines ?? 3) : clamps.titleMaxLines,
                { fontSize: titleFontSize, color: resolved.titleColor }
              )}
              className="text-xs font-semibold leading-snug mb-1 group-hover:text-indigo-300 transition-colors whitespace-normal break-words cursor-pointer"
            >
              {exportTexts.title ?? nodeData.title}
            </h4>
            {!isTitleOnly && nodeData.description && (
              <p
                ref={descRef}
                title={nodeData.description}
                style={getLineClampStyle(clamps.descMaxLines, {
                  fontSize: descFontSize,
                  color: resolved.descriptionColor
                })}
                className="text-[11px] leading-relaxed whitespace-normal break-words"
              >
                {exportTexts.description ?? nodeData.description}
              </p>
            )}
          </div>

          {/* Steps indicator */}
          <div
            style={{ borderColor: contrast.borderColor }}
            className="flex items-center justify-between pt-1.5 border-t text-[10px] overflow-hidden shrink-0"
          >
            <div style={{ color: resolved.metaColor }} className="flex items-center truncate">
              <ListOrdered
                style={resolved.metaColor ? { color: resolved.metaColor } : undefined}
                className="w-3 h-3 mr-1 text-indigo-400 shrink-0"
              />
              <span className="truncate">{stepsCount > 0 ? `${stepsCount} etapas` : 'Subproceso'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* BPMN 2.0 Standard Collapsed Sub-Process [+] Marker */}
      {canShowPlusMarker && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={handleEnterSubProcess}
          className="absolute -bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center justify-center w-6 h-6 rounded bg-slate-900 border-2 border-indigo-400 text-indigo-300 hover:bg-indigo-600 hover:text-white shadow-lg hover:scale-110 active:scale-95 transition-all group-hover:border-indigo-300 cursor-pointer"
          title="BPMN 2.0 [+] Entrar al diagrama de este subproceso (o doble clic)"
          aria-label={`Abrir diagrama interno de ${nodeData.title || 'subproceso'}`}
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
        </button>
      )}

      {/* Source Handle (Right) */}
      <Handle
        type="source"
        position={Position.Right}
        isConnectable={!isExportRender}
        style={isExportRender ? { opacity: 0, pointerEvents: 'none' } : undefined}
        className={`!w-3.5 !h-3.5 !bg-indigo-400 !border-2 !border-slate-900 !rounded-full shadow-md !right-[-7px] transition-transform z-40 ${
          isExportRender ? '!opacity-0 !pointer-events-none' : 'hover:scale-125'
        }`}
      />
    </div>
  );
});

SubProcessNode.displayName = 'SubProcessNode';
