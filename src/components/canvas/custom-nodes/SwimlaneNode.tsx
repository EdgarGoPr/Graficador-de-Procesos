import React, { memo, useState } from 'react';
import { NodeProps, NodeResizer } from '@xyflow/react';
import { BpmnNodeData } from '../../../types/process';
import { hexToRgba } from '../../../types/theme';
import { resolveNodeTextColors } from '../../../utils/nodeContrast';
import { useCanvasStore } from '../../../store/useCanvasStore';
import { useIsDarkTheme } from '../../../store/useUiStore';
import { useIsExportRender } from '../../export/ExportRenderContext';
import { Layers, Server, UserCheck, Edit2, Check, Palette, X, RotateCcw, Lock, Unlock } from 'lucide-react';

const PRESET_COLORS = [
  { label: 'Azul Acero', hex: '#38bdf8' },
  { label: 'Índigo Real', hex: '#818cf8' },
  { label: 'Salvia Forestal', hex: '#34d399' },
  { label: 'Ámbar Cálido', hex: '#f59e0b' },
  { label: 'Rosa Coral', hex: '#ec4899' },
  { label: 'Cian Moderno', hex: '#06b6d4' },
  { label: 'Lavanda Nebula', hex: '#a855f7' },
  { label: 'Pizarra Slate', hex: '#64748b' }
];

export const SwimlaneNode = memo(({ id, data, selected }: NodeProps<any>) => {
  const nodeData = data as BpmnNodeData;
  const { updateNodeData } = useCanvasStore();
  const isExportRender = useIsExportRender();

  const isVertical = nodeData.orientation === 'vertical';

  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    title: nodeData.title || 'Carril Operativo / Funcional',
    roleName: nodeData.roleName || 'Responsable de Área',
    itSystem: nodeData.itSystem || '',
    colorHex: nodeData.customBorderColor || '#38bdf8',
    orientation: nodeData.orientation || 'horizontal'
  });

  const opacity = nodeData.customBgOpacity ?? 15;
  const isDarkTheme = useIsDarkTheme();
  const resolved = resolveNodeTextColors(
    {
      ...nodeData,
      // El banner del carril utiliza customHeaderBgColor o el fondo del tema activo si no se personalizó
      customBgColor: nodeData.customHeaderBgColor || nodeData.customBgColor,
    },
    nodeData.customHeaderBgColor ? 95 : opacity,
    isDarkTheme
  );

  const customBg = nodeData.customBgColor
    ? hexToRgba(nodeData.customBgColor, opacity)
    : 'rgba(128, 128, 128, 0.04)';

  const accentColor = nodeData.customBorderColor || formData.colorHex || '#38bdf8';
  const bannerBg = nodeData.customHeaderBgColor || (nodeData.customBgColor ? hexToRgba(nodeData.customBgColor, Math.max(opacity, 75)) : undefined);
  const titleFontSize = nodeData.customFontSize ? `${nodeData.customFontSize}px` : undefined;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateNodeData(id, {
      title: formData.title.trim() || 'Carril Funcional',
      roleName: formData.roleName.trim() || 'Responsable de Área',
      itSystem: formData.itSystem.trim(),
      customBorderColor: formData.colorHex,
      orientation: formData.orientation as 'horizontal' | 'vertical'
    });
    setIsEditing(false);
  };

  const toggleOrientation = (e: React.MouseEvent) => {
    e.stopPropagation();
    const newOrientation = isVertical ? 'horizontal' : 'vertical';
    updateNodeData(id, {
      orientation: newOrientation
    });
  };

  return (
    <div
      style={{
        backgroundColor: customBg,
        borderColor: accentColor
      }}
      className={`group relative w-full h-full ${
        isVertical ? 'min-w-[160px] min-h-[450px] flex-col' : 'min-w-[450px] min-h-[120px] flex-row'
      } rounded-xl border-2 transition-all duration-150 shadow-sm flex ${
        selected ? '!ring-4 !ring-sky-400/40 !border-sky-400 shadow-xl' : 'hover:border-sky-400/60'
      }`}
    >
      <NodeResizer
        isVisible={selected}
        minWidth={isVertical ? 150 : 400}
        minHeight={isVertical ? 350 : 100}
        handleClassName="!w-3.5 !h-3.5 !bg-sky-400 !border-2 !border-slate-900 !rounded-full shadow-lg hover:scale-125 transition-transform z-50 cursor-nwse-resize"
        lineClassName="!border-2 !border-sky-400 !border-dashed"
      />

      {/* Banner Header (Left if Horizontal, Top if Vertical) */}
      <div
        className={`${
          isVertical
            ? 'w-full h-32 border-b rounded-t-lg p-3'
            : 'w-64 h-full border-r rounded-l-lg p-3.5'
        } shrink-0 border-theme-border/80 flex flex-col justify-between bg-theme-surface/95 backdrop-blur-md transition-colors shadow-sm relative z-10`}
        style={
          isVertical
            ? { borderTop: `6px solid ${accentColor}`, backgroundColor: bannerBg }
            : { borderLeft: `6px solid ${accentColor}`, backgroundColor: bannerBg }
        }
      >
        {/* Top: Order & Action Buttons */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-1.5">
            <span
              className="text-[10px] font-mono font-bold px-2 py-0.5 rounded shadow-sm"
              style={{
                backgroundColor: accentColor,
                color: resolved.headerIdColor || '#FFFFFF'
              }}
            >
              {nodeData.standardId || 'CAR'}
            </span>
            <span
              style={{ color: resolved.badgeColor || resolved.contrast.mutedColor }}
              className="text-[10px] font-mono uppercase tracking-wider"
            >
              {isVertical ? 'Columna' : 'Carril'}
            </span>
          </div>

          {!isExportRender && (
            <div className="flex items-center space-x-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  updateNodeData(id, { isLocked: !nodeData.isLocked });
                }}
                onMouseDown={(e) => e.stopPropagation()}
                className={`nodrag nopan p-1 rounded transition-colors cursor-pointer ${
                  nodeData.isLocked
                    ? 'text-amber-400 bg-amber-500/10 hover:bg-amber-500/20'
                    : 'text-theme-text-muted hover:text-amber-400 hover:bg-theme-surface'
                }`}
                title={nodeData.isLocked ? 'Carril fijado (hacer clic para desbloquear)' : 'Fijar carril (bloquear posición para arrastrar mapa libremente)'}
              >
                {nodeData.isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={toggleOrientation}
                onMouseDown={(e) => e.stopPropagation()}
                className="nodrag nopan p-1 rounded text-theme-text-muted hover:text-sky-400 hover:bg-theme-surface transition-colors cursor-pointer"
                title={`Cambiar a orientación ${isVertical ? 'Horizontal' : 'Vertical'}`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setFormData({
                    title: nodeData.title || 'Carril Operativo',
                    roleName: nodeData.roleName || 'Responsable de Área',
                    itSystem: nodeData.itSystem || '',
                    colorHex: accentColor,
                    orientation: nodeData.orientation || 'horizontal'
                  });
                  setIsEditing(true);
                }}
                onMouseDown={(e) => e.stopPropagation()}
                className="nodrag nopan p-1 rounded text-theme-text-muted hover:text-amber-400 hover:bg-theme-surface transition-colors cursor-pointer"
                title="Editar atributos del carril"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Middle: Lane Title */}
        <div className="my-1">
          <h3
            style={{ fontSize: titleFontSize, color: resolved.titleColor }}
            className={`text-xs font-bold line-clamp-2 leading-tight ${
              isExportRender ? '' : 'cursor-pointer hover:opacity-80 transition-opacity'
            }`}
            onClick={isExportRender ? undefined : () => setIsEditing(true)}
            title={isExportRender ? undefined : 'Clic para editar'}
          >
            {nodeData.title || 'Carril Operativo / Funcional'}
          </h3>
          <div
            style={{ color: resolved.descriptionColor }}
            className="flex items-center text-[10px] mt-0.5 truncate"
          >
            <UserCheck className="w-3 h-3 mr-1 shrink-0 opacity-80" />
            <span className="truncate">{nodeData.roleName || 'Responsable de Área'}</span>
          </div>
        </div>

        {/* Bottom: IT System tag (solo visible si el usuario cargó una herramienta real, C4) */}
        {Boolean(nodeData.itSystem?.trim()) && (
          <div
            style={{
              color: nodeData.customMetaTextColor || nodeData.customTextColor || undefined,
              borderColor: resolved.contrast.borderColor,
            }}
            className="flex items-center text-[9px] font-mono text-theme-accent bg-theme-surface-subtle px-2 py-0.5 rounded border truncate"
          >
            <Server className="w-2.5 h-2.5 mr-1 shrink-0" />
            <span className="truncate">{nodeData.itSystem.trim()}</span>
          </div>
        )}
      </div>

      {/* Body Area: Grid Background that auto-scales with node size */}
      <div className="flex-1 relative overflow-hidden pointer-events-none">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,var(--theme-border)_1px,transparent_1px),linear-gradient(to_bottom,var(--theme-border)_1px,transparent_1px)] bg-[size:40px_40px] opacity-20" />
      </div>

      {/* Edit Lane Modal Overlay */}
      {isEditing && (
        <div
          className="nodrag nopan pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => setIsEditing(false)}
        >
          <div
            className="w-full max-w-md bg-theme-surface border border-theme-border rounded-xl shadow-2xl p-5 text-theme-text animate-in fade-in zoom-in duration-150 relative z-50"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-theme-border">
              <div className="flex items-center space-x-2">
                <div className="p-1.5 rounded-lg bg-sky-500/10 text-sky-400">
                  <Layers className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-sm text-theme-text">Editar Carril Funcional (Swimlane)</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="p-1 rounded-md text-theme-text-muted hover:text-theme-text hover:bg-theme-surface-subtle cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-theme-text-muted mb-1">
                  Nombre del Carril / Unidad Funcional:
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Título del carril u organización"
                  required
                  className="w-full px-3 py-1.5 rounded-lg bg-theme-canvas border border-theme-border text-sm text-theme-text focus:outline-none focus:border-sky-400 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-theme-text-muted mb-1">
                  Rol o Cargo Responsable:
                </label>
                <input
                  type="text"
                  value={formData.roleName}
                  onChange={(e) => setFormData({ ...formData, roleName: e.target.value })}
                  placeholder="Rol o puesto responsable"
                  required
                  className="w-full px-3 py-1.5 rounded-lg bg-theme-canvas border border-theme-border text-sm text-theme-text focus:outline-none focus:border-sky-400 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-theme-text-muted mb-1">
                  Herramienta Asociada:
                </label>
                <input
                  type="text"
                  value={formData.itSystem}
                  onChange={(e) => setFormData({ ...formData, itSystem: e.target.value })}
                  placeholder="Herramienta de software o soporte (opcional)"
                  className="w-full px-3 py-1.5 rounded-lg bg-theme-canvas border border-theme-border text-sm text-theme-text focus:outline-none focus:border-sky-400 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-theme-text-muted mb-1">
                  Orientación del Carril:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, orientation: 'horizontal' })}
                    className={`py-1.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
                      formData.orientation === 'horizontal'
                        ? 'border-sky-400 bg-sky-500/10 text-sky-400 ring-1 ring-sky-400'
                        : 'border-theme-border text-theme-text-muted hover:border-theme-text-muted'
                    }`}
                  >
                    <span>↔️ Horizontal (Fila)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, orientation: 'vertical' })}
                    className={`py-1.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
                      formData.orientation === 'vertical'
                        ? 'border-sky-400 bg-sky-500/10 text-sky-400 ring-1 ring-sky-400'
                        : 'border-theme-border text-theme-text-muted hover:border-theme-text-muted'
                    }`}
                  >
                    <span>↕️ Vertical (Columna)</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-theme-text-muted mb-1.5 flex items-center space-x-1">
                  <Palette className="w-3 h-3 text-sky-400 mr-1" />
                  <span>Color de Acento del Carril:</span>
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {PRESET_COLORS.map((color) => (
                    <button
                      key={color.hex}
                      type="button"
                      onClick={() => setFormData({ ...formData, colorHex: color.hex })}
                      className={`flex items-center space-x-1.5 p-1.5 rounded-lg border text-[11px] transition-all cursor-pointer ${
                        formData.colorHex === color.hex
                          ? 'border-sky-400 bg-theme-surface-subtle font-bold text-sky-400 ring-1 ring-sky-400'
                          : 'border-theme-border hover:border-theme-text-muted/60 text-theme-text-muted'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 shadow-sm"
                        style={{ backgroundColor: color.hex }}
                      />
                      <span className="truncate">{color.label.split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-theme-border mt-4">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3 py-1.5 rounded-lg border border-theme-border text-xs font-medium text-theme-text-muted hover:bg-theme-surface-subtle transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex items-center space-x-1 px-4 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Guardar Cambios</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
});

SwimlaneNode.displayName = 'SwimlaneNode';
