import React, { memo } from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { BpmnNodeData } from '../../../types/process';
import { hexToRgba } from '../../../types/theme';
import { resolveNodeTextColors } from '../../../utils/nodeContrast';
import { useIsDarkTheme } from '../../../store/useUiStore';
import { useIsExportRender } from '../../export/ExportRenderContext';
import { Square } from 'lucide-react';

export const EndEventNode = memo(({ data, selected }: NodeProps<any>) => {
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
      title="Doble clic para volver al proceso anterior (si está dentro de un subproceso)"
      className={`group relative flex flex-col items-center justify-center w-24 h-24 rounded-full bg-theme-surface/95 backdrop-blur-sm border-[3px] transition-colors transition-shadow duration-150 shadow-md ${
        selected
          ? '!border-rose-400 !ring-2 !ring-rose-400 shadow-2xl scale-[1.03]'
          : 'border-rose-500/80 hover:border-rose-400 hover:shadow-lg'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        isConnectable={!isExportRender}
        style={isExportRender ? { opacity: 0, pointerEvents: 'none' } : undefined}
        className={`!w-3.5 !h-3.5 !bg-rose-400 !border-2 !border-slate-900 !rounded-full shadow-md !left-[-7px] transition-transform z-40 ${
          isExportRender ? '!opacity-0 !pointer-events-none' : 'hover:scale-125'
        }`}
      />

      <div style={customHeaderStyle} className="flex flex-col items-center justify-center p-2 text-center rounded-full overflow-hidden w-full h-full">
        <div className="w-6 h-6 rounded-full bg-rose-500/15 text-rose-800 dark:text-rose-400 flex items-center justify-center mb-0.5 shrink-0">
          <Square className="w-2.5 h-2.5 fill-rose-800 dark:fill-rose-400" />
        </div>
        {!isTitleOnly && (
          <span
            style={resolved.headerIdColor ? { color: resolved.headerIdColor } : undefined}
            className="text-[9px] font-mono font-bold text-rose-800 dark:text-rose-400 tracking-wider truncate max-w-[78px]"
          >
            {nodeData.standardId || 'FIN'}
          </span>
        )}
        <span
          style={{ fontSize: titleFontSize, color: resolved.titleColor }}
          className="text-[9px] font-medium line-clamp-2 max-w-[78px] leading-tight break-words overflow-hidden text-ellipsis"
        >
          {nodeData.title}
        </span>
      </div>
    </div>
  );
});

EndEventNode.displayName = 'EndEventNode';
