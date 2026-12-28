import React, { memo } from 'react';
import { Handle, Position, NodeProps, NodeResizer, useStore } from '@xyflow/react';
import { BpmnNodeData, BPMN_NODE_TYPES } from '../../../types/process';
import { hexToRgba } from '../../../types/theme';
import { resolveNodeTextColors } from '../../../utils/nodeContrast';
import { hasExplicitNodeHeight, hasExplicitNodeWidth } from '../../../utils/nodeSizing';
import { useIsDarkTheme } from '../../../store/useUiStore';
import { getLineClampStyle, useAdaptiveNodeTextClamp } from '../../../hooks/useAdaptiveNodeTextClamp';
import { useIsExportRender } from '../../export/ExportRenderContext';
import { User, Cpu, Wrench, Clock, AlertTriangle, ShieldCheck, ExternalLink } from 'lucide-react';

export const TaskNode = memo(({ id, data, selected }: NodeProps<any>) => {
  const nodeData = data as BpmnNodeData;
  const hasExplicitWidth = useStore((s) => hasExplicitNodeWidth(s.nodeLookup.get(id)));
  const hasExplicitHeight = useStore((s) => hasExplicitNodeHeight(s.nodeLookup.get(id)));
  const isExportRender = useIsExportRender();

  const handleOpenLink = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!nodeData.link) return;
    const raw = nodeData.link.trim();
    if (!raw) return;
    const href = raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`;
    window.open(href, '_blank', 'noopener,noreferrer');
  };

  const isUserTask = nodeData.nodeType === BPMN_NODE_TYPES.USER_TASK;
  const isServiceTask = nodeData.nodeType === BPMN_NODE_TYPES.SERVICE_TASK;
  const isManualTask = nodeData.nodeType === BPMN_NODE_TYPES.MANUAL_TASK;

  const typeConfig = isUserTask
    ? { icon: User, label: 'User Task', color: 'border-sky-500/40', badge: 'bg-sky-500/10 text-sky-800 dark:text-sky-400 border border-sky-600/35 dark:border-sky-500/25', headerBg: 'from-sky-500/10' }
    : isServiceTask
    ? { icon: Cpu, label: 'Service Task', color: 'border-teal-500/40', badge: 'bg-teal-500/10 text-teal-800 dark:text-teal-400 border border-teal-600/35 dark:border-teal-500/25', headerBg: 'from-teal-500/10' }
    : { icon: Wrench, label: 'Manual Task', color: 'border-orange-500/40', badge: 'bg-orange-500/10 text-orange-800 dark:text-orange-400 border border-orange-600/35 dark:border-orange-500/25', headerBg: 'from-orange-500/10' };

  const Icon = typeConfig.icon;
  const hasRisks = nodeData.operationalRisks && nodeData.operationalRisks.length > 0;
  const hasQuality = !!nodeData.qualityCheckpoint;
  const isTitleOnly = nodeData.displayMode === 'title_only';
  const isVertical = nodeData.orientation === 'vertical';

  const opacity = nodeData.customBgOpacity ?? 95;
  const isDarkTheme = useIsDarkTheme();
  const resolved = resolveNodeTextColors(nodeData, opacity, isDarkTheme);
  const { contrast, headerContrast } = resolved;
  const hasCustomMetaColor = Boolean(nodeData.customMetaTextColor || nodeData.customTextColor);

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

  const { containerRef, titleRef, descRef, clamps, exportTexts } = useAdaptiveNodeTextClamp(
    [
      nodeData.title,
      nodeData.description,
      nodeData.customFontSize,
      isTitleOnly,
      isVertical,
      nodeData.itSystem,
      nodeData.responsible,
      nodeData.slaDuration?.value,
      hasRisks,
      hasQuality,
      hasExplicitHeight
    ],
    hasExplicitHeight,
    { title: nodeData.title, description: nodeData.description }
  );

  return (
    <div
      style={customContainerStyle}
      className={`group relative w-full h-full ${
        isVertical
          ? `min-w-[150px] min-h-[190px] ${hasExplicitWidth ? '' : 'max-w-[240px]'}`
          : isTitleOnly
          ? `min-w-[170px] min-h-[70px] ${hasExplicitWidth ? '' : 'max-w-[280px]'}`
          : `min-w-[210px] min-h-[120px] ${hasExplicitWidth ? '' : 'max-w-[320px]'}`
      } flex flex-col justify-between rounded-xl bg-theme-surface/95 backdrop-blur-sm border transition-colors transition-shadow duration-150 shadow-md ${
        selected
          ? '!ring-2 !ring-sky-400 !border-sky-400 shadow-2xl scale-[1.01]'
          : (!nodeData.customBorderColor ? typeConfig.color : '') + ' hover:border-sky-400/70 hover:shadow-lg'
      }`}
    >
      <NodeResizer
        isVisible={!isExportRender && selected}
        minWidth={isVertical ? 140 : isTitleOnly ? 150 : 200}
        minHeight={isVertical ? 160 : isTitleOnly ? 60 : 110}
        handleClassName="!w-3 !h-3 !bg-sky-400 !border-2 !border-slate-900 !rounded-full shadow-lg hover:scale-125 transition-transform z-50 cursor-nwse-resize"
        lineClassName="!border-2 !border-sky-400 !border-dashed"
      />

      {/* Connection Handles (Left & Right, plus Top & Bottom for Vertical) */}
      <Handle
        type="target"
        position={Position.Left}
        isConnectable={!isExportRender}
        style={isExportRender ? { opacity: 0, pointerEvents: 'none' } : undefined}
        className={`!w-3.5 !h-3.5 !bg-sky-400 !border-2 !border-slate-900 !rounded-full shadow-md !left-[-7px] transition-transform z-40 ${
          isExportRender ? '!opacity-0 !pointer-events-none' : 'hover:scale-125'
        }`}
      />
      {isVertical && (
        <Handle
          type="target"
          position={Position.Top}
          isConnectable={!isExportRender}
          style={isExportRender ? { opacity: 0, pointerEvents: 'none' } : undefined}
          className={`!w-3.5 !h-3.5 !bg-sky-400 !border-2 !border-slate-900 !rounded-full shadow-md !top-[-7px] transition-transform z-40 ${
            isExportRender ? '!opacity-0 !pointer-events-none' : 'hover:scale-125'
          }`}
        />
      )}

      {/* Inner Content */}
      <div className="w-full h-full flex flex-col justify-between rounded-xl overflow-hidden">
        {/* Header / Title Box */}
        <div
          style={customHeaderStyle}
          className={`flex items-center justify-between px-2.5 py-1.5 bg-gradient-to-r ${typeConfig.headerBg} to-transparent rounded-t-xl border-b border-theme-border overflow-hidden shrink-0`}
        >
          <div className="flex items-center space-x-1.5 min-w-0">
            <div
              style={resolved.headerIdColor ? { color: resolved.headerIdColor } : undefined}
              className="p-1 rounded-md bg-theme-surface-subtle text-theme-text-muted shrink-0"
            >
              <Icon className="w-3 h-3" />
            </div>
            <span
              style={{ color: resolved.headerIdColor || headerContrast.titleColor }}
              className="text-[10px] font-mono font-bold tracking-wider truncate"
            >
              {nodeData.standardId || (isServiceTask ? 'SRV-01' : isManualTask ? 'MNL-01' : 'TSK-01')}
            </span>
          </div>
          <div className="flex items-center space-x-1 shrink-0">
            {nodeData.link && (
              <button
                type="button"
                onClick={handleOpenLink}
                title={`Abrir enlace: ${nodeData.link}`}
                className="p-1 rounded bg-sky-500/15 hover:bg-sky-500/30 text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 border border-sky-500/30 transition-all hover:scale-110 shadow-xs cursor-pointer flex items-center justify-center"
              >
                <ExternalLink className="w-2.5 h-2.5" />
              </button>
            )}
            <span
              style={resolved.badgeColor ? { color: resolved.badgeColor, borderColor: resolved.badgeColor } : undefined}
              className={`text-[9px] font-medium px-2 py-0.5 rounded-full shrink-0 ${typeConfig.badge}`}
            >
              {typeConfig.label}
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
              className="text-xs font-semibold leading-snug mb-1 whitespace-normal break-words"
            >
              {nodeData.title ? (exportTexts.title ?? nodeData.title) : <span style={{ opacity: 0.5 }} className="italic font-normal">Sin título</span>}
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

          {/* Details */}
          {!isTitleOnly && (
            <div className="overflow-hidden shrink-0">
              <div
                style={{ borderColor: contrast.borderColor }}
                className="space-y-1 pt-1.5 border-t text-[10px] overflow-hidden"
              >
                {nodeData.itSystem && (
                  <div style={{ color: resolved.metaColor }} className="flex items-center truncate">
                    <Wrench className="w-3 h-3 text-sky-400 mr-1.5 shrink-0" />
                    <span className="truncate">{nodeData.itSystem}</span>
                  </div>
                )}
                {nodeData.responsible && (
                  <div style={{ color: resolved.metaColor }} className="flex items-center truncate">
                    <User className="w-3 h-3 text-indigo-400 mr-1.5 shrink-0" />
                    <span className="truncate">{nodeData.responsible}</span>
                  </div>
                )}
                {nodeData.slaDuration && (nodeData.slaDuration.enabled ?? nodeData.slaDuration.value > 0) && (
                  <div style={{ color: resolved.metaColor }} className="flex items-center truncate">
                    <Clock className="w-3 h-3 text-amber-400 mr-1.5 shrink-0" />
                    <span className="truncate font-mono">
                      {nodeData.slaDuration.value} {nodeData.slaDuration.unit === 'BUSINESS_DAYS' ? 'días hábiles' : nodeData.slaDuration.unit === 'CALENDAR_DAYS' ? 'días corridos' : 'horas'}
                    </span>
                  </div>
                )}
              </div>

              {/* Status Badges */}
              {(hasRisks || hasQuality) && (
                <div className="flex items-center space-x-2 pt-1.5 mt-1.5 border-t border-theme-border">
                  {hasQuality && (
                    <span
                      style={hasCustomMetaColor ? { color: resolved.metaColor } : undefined}
                      className="flex items-center text-[9px] text-emerald-800 dark:text-emerald-400 font-mono font-semibold"
                    >
                      <ShieldCheck className="w-3 h-3 mr-0.5" /> QC
                    </span>
                  )}
                  {hasRisks && (
                    <span
                      style={hasCustomMetaColor ? { color: resolved.metaColor } : undefined}
                      className="flex items-center text-[9px] text-amber-800 dark:text-amber-400 font-mono font-semibold"
                    >
                      <AlertTriangle className="w-3 h-3 mr-0.5" /> RIESGO
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Source Handle (Right & Bottom for Vertical) */}
      <Handle
        type="source"
        position={Position.Right}
        isConnectable={!isExportRender}
        style={isExportRender ? { opacity: 0, pointerEvents: 'none' } : undefined}
        className={`!w-3.5 !h-3.5 !bg-sky-400 !border-2 !border-slate-900 !rounded-full shadow-md !right-[-7px] transition-transform z-40 ${
          isExportRender ? '!opacity-0 !pointer-events-none' : 'hover:scale-125'
        }`}
      />
      {isVertical && (
        <Handle
          type="source"
          position={Position.Bottom}
          isConnectable={!isExportRender}
          style={isExportRender ? { opacity: 0, pointerEvents: 'none' } : undefined}
          className={`!w-3.5 !h-3.5 !bg-sky-400 !border-2 !border-slate-900 !rounded-full shadow-md !bottom-[-7px] transition-transform z-40 ${
            isExportRender ? '!opacity-0 !pointer-events-none' : 'hover:scale-125'
          }`}
        />
      )}
    </div>
  );
});

TaskNode.displayName = 'TaskNode';
