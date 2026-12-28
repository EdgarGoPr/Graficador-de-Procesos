import React, { memo } from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { BpmnNodeData } from '../../../types/process';
import { hexToRgba } from '../../../types/theme';
import { resolveNodeTextColors } from '../../../utils/nodeContrast';
import { useIsDarkTheme } from '../../../store/useUiStore';
import { useIsExportRender } from '../../export/ExportRenderContext';
import { Play } from 'lucide-react';

export const StartEventNode = memo(({ data, selected }: NodeProps<any>) => {
  const nodeData = data as BpmnNodeData;
  const isTitleOnly = nodeData.displayMode === 'title_only';
  const isExportRender = useIsExportRender();

  const opacity = nodeData.customBgOpacity ?? 95;
  const isDarkTheme = useIsDarkTheme();
  const resolved = resolveNodeTextColors(nodeData, opacity, isDarkTheme);

  const customContainerStyle: React.CSSProperties = {
    backgroundColor: nodeData.customBgColor ? hexToRgba(nodeData.customBgColor, opacity) : undefined,
    borderColor: nodeData.customBorderColor || undefined,
  };

  const customHeaderStyle: React.CSSProperties = {
    backgroundColor: nodeData.customHeaderBgColor || undefined,
    color: resolved.headerIdColor || undefined,
  };

  const titleFontSize = nodeData.customFontSize ? `${nodeData.customFontSize}px` : undefined;

  return (
    <div
      style={customContainerStyle}
      className={`group relative flex flex-col items-center justify-center w-24 h-24 rounded-full bg-theme-surface/95 backdrop-blur-sm border-2 transition-colors transition-shadow duration-150 shadow-md ${
        selected
          ? '!border-teal-400 !ring-2 !ring-teal-400 shadow-2xl scale-[1.03]'
          : 'border-teal-500/80 hover:border-teal-400 hover:shadow-lg'
      }`}
    >
      <div style={customHeaderStyle} className="flex flex-col items-center justify-center p-2 text-center rounded-full overflow-hidden w-full h-full">
        <div className="w-6 h-6 rounded-full bg-teal-500/15 text-teal-800 dark:text-teal-400 flex items-center justify-center mb-0.5 shrink-0">
          <Play className="w-3 h-3 fill-teal-800 dark:fill-teal-400 ml-0.5" />
        </div>
        {!isTitleOnly && (
          <span
            style={resolved.headerIdColor ? { color: resolved.headerIdColor } : undefined}
            className="text-[9px] font-mono font-bold text-teal-800 dark:text-teal-400 tracking-wider truncate max-w-[78px]"
          >
            {nodeData.standardId || 'INI'}
          </span>
        )}
        <span
          style={{ fontSize: titleFontSize, color: resolved.titleColor }}
          className="text-[9px] font-medium line-clamp-2 max-w-[78px] leading-tight break-words overflow-hidden text-ellipsis"
        >
          {nodeData.title}
        </span>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        isConnectable={!isExportRender}
        style={isExportRender ? { opacity: 0, pointerEvents: 'none' } : undefined}
        className={`!w-3.5 !h-3.5 !bg-teal-400 !border-2 !border-slate-900 !rounded-full shadow-md !right-[-7px] transition-transform z-40 ${
          isExportRender ? '!opacity-0 !pointer-events-none' : 'hover:scale-125'
        }`}
      />
    </div>
  );
});

StartEventNode.displayName = 'StartEventNode';
