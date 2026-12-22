import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Briefcase, Building2, ExternalLink, GitFork, Plus, ShieldCheck, Users } from 'lucide-react';
import type { OrgChartLayoutDirection, OrgChartNode, OrgUnitKind } from '../../types/orgChart';

export interface OrgUnitFlowNodeData extends Record<string, unknown> {
  orgNode: OrgChartNode;
  direction: OrgChartLayoutDirection;
  canEdit: boolean;
  exportingPng?: boolean;
  linkedProcessCount: number;
  hasLinkedSubOrg: boolean;
  onAddChild: (nodeId: string) => void;
  onAddStaff: (nodeId: string) => void;
  onOpenLinkedSubOrg: (subOrgId: string, viaUnit: { code: string; name: string }) => void;
}

const KIND_LABELS: Record<OrgUnitKind, string> = {
  EXECUTIVE: 'Dirección',
  MANAGEMENT: 'Gerencia',
  DEPARTMENT: 'Área / Depto.',
  OFFICE: 'Oficina',
  POSITION: 'Puesto / Cargo',
  STAFF: 'Asesoría / Staff'
};

export const OrgUnitNode: React.FC<NodeProps> = ({ data, selected }) => {
  const d = data as OrgUnitFlowNodeData;
  const node = d.orgNode;
  const isExporting = Boolean(d.exportingPng);
  const showSelected = Boolean(selected && !isExporting);
  const accent = node.colorHex || (node.isStaff || node.unitKind === 'STAFF' ? '#8B5CF6' : '#0284C7');
  const isStaff = Boolean(node.isStaff || node.unitKind === 'STAFF');
  const isLR = d.direction === 'LR';
  const roleLabel = node.roleTitle?.trim() || KIND_LABELS[node.unitKind] || '';
  const holderLabel = node.holderName?.trim() || 'Sin titular';
  const unitAriaLabel = [node.code || 'Unidad', node.name?.trim() || 'Sin nombre', holderLabel, roleLabel]
    .filter(Boolean)
    .join(', ');

  return (
    <div
      aria-label={unitAriaLabel}
      style={{
        width: 240,
        minHeight: 124,
        borderColor: showSelected ? accent : undefined
      }}
      className={`relative rounded-xl bg-theme-surface border-2 transition-all shadow-lg select-none overflow-visible ${showSelected ? 'ring-2 ring-offset-1 ring-theme-accent/50 shadow-xl' : 'border-theme-border hover:border-theme-accent/50'
        } ${isStaff ? 'border-dashed' : ''}`}
    >
      {/* Top color bar */}
      <div style={{ backgroundColor: accent }} className="h-1.5 w-full rounded-t-[10px]" />

      {/* Handles ocultos visualmente y no conectables a mano (PST-137) */}
      <Handle
        type="target"
        id="top"
        position={isLR ? Position.Left : Position.Top}
        isConnectable={false}
        className="!w-2 !h-2 !opacity-0 pointer-events-none"
      />
      <Handle
        type="target"
        id="left"
        position={Position.Left}
        isConnectable={false}
        className="!w-2 !h-2 !opacity-0 pointer-events-none"
      />
      <Handle
        type="source"
        id="bottom"
        position={isLR ? Position.Right : Position.Bottom}
        isConnectable={false}
        className="!w-2 !h-2 !opacity-0 pointer-events-none"
      />
      <Handle
        type="source"
        id="right"
        position={Position.Right}
        isConnectable={false}
        className="!w-2 !h-2 !opacity-0 pointer-events-none"
      />

      <div className="p-3 space-y-1.5">
        {/* Header badges */}
        <div className="flex items-start justify-between gap-1.5">
          <div className="flex items-start gap-1.5 min-w-0 flex-1">
            <span
              style={{ color: accent, borderColor: `${accent}55`, backgroundColor: `${accent}18` }}
              className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border shrink-0 mt-0.5"
            >
              {node.code || 'UO'}
            </span>
            <span
              title={node.name || 'Sin nombre'}
              className={`text-[13px] font-extrabold flex items-start gap-1.5 min-w-0 flex-1 ${!node.name?.trim() ? 'text-rose-500 font-bold' : 'text-theme-text'
                }`}
            >
              {isStaff ? (
                <ShieldCheck className="w-3.5 h-3.5 text-purple-400 shrink-0 mt-0.5" />
              ) : (
                <Building2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-theme-accent" />
              )}
              <span className={isExporting ? 'break-words leading-snug' : 'line-clamp-2 break-words leading-snug'}>
                {node.name?.trim() || '⚠ Nombre obligatorio'}
              </span>
            </span>
          </div>

          {d.linkedProcessCount > 0 && (
            <span
              title={`${d.linkedProcessCount} proceso(s) vinculado(s)`}
              className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[9px] font-mono font-bold flex items-center gap-0.5 shrink-0 mt-0.5"
            >
              <GitFork className="w-2.5 h-2.5" />
              {d.linkedProcessCount}
            </span>
          )}
        </div>

        {/* Titular de la unidad (secundario respecto al nombre del área) */}
        <div
          title={node.holderName?.trim() || 'Sin titular'}
          className={`text-[11px] leading-snug ${isExporting ? 'break-words' : 'truncate'} ${
            node.holderName?.trim()
              ? 'font-semibold text-theme-text-muted'
              : 'font-normal italic text-theme-text-muted/65'
          }`}
        >
          {node.holderName?.trim() || 'Sin titular'}
        </div>

        {/* Cargo y dotación */}
        <div className="flex items-center justify-between gap-2 text-[11px] text-theme-text-muted pt-0.5">
          <span
            title={node.roleTitle?.trim() || KIND_LABELS[node.unitKind] || 'Sin cargo'}
            className={`flex items-center gap-1 min-w-0 ${isExporting ? '' : 'truncate'}`}
          >
            <Briefcase className="w-3 h-3 shrink-0 opacity-75" />
            <span className={isExporting ? 'break-words' : 'truncate'}>
              {node.roleTitle?.trim() || KIND_LABELS[node.unitKind] || 'Sin cargo'}
            </span>
          </span>
          {typeof node.headcount === 'number' && node.headcount > 0 && (
            <span className="text-[10px] font-mono shrink-0 flex items-center gap-0.5">
              <Users className="w-3 h-3" />
              {node.headcount}
            </span>
          )}
        </div>

        {/* Optional link to sub-organigram */}
        {d.hasLinkedSubOrg && node.linkedOrgChartId && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              d.onOpenLinkedSubOrg(node.linkedOrgChartId!, { code: node.code, name: node.name });
            }}
            aria-label={`Abrir sub-organigrama de ${node.name}`}
            className="mt-1 w-full flex items-center justify-center gap-1 py-1 max-lg:min-h-[44px] px-2 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-sky-400 text-[10px] font-bold cursor-pointer"
          >
            <ExternalLink className="w-3 h-3" />
            <span>Ver organigrama de oficina</span>
          </button>
        )}
      </div>

      {/* Quick Add Buttons when selected */}
      {showSelected && d.canEdit && node.unitKind !== 'POSITION' && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-10 ps-export-hide"
        >
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              d.onAddChild(node.id);
            }}
            title="Agregar unidad subordinada"
            aria-label={`Agregar subordinado a ${node.code} ${node.name}`}
            className="flex items-center gap-0.5 px-2.5 py-1 max-lg:min-h-[44px] rounded-full bg-theme-accent hover:brightness-110 text-white text-[10px] font-bold shadow-md cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3 h-3" />
            <span>Subordinado</span>
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              d.onAddStaff(node.id);
            }}
            title="Agregar unidad asesora / Staff"
            aria-label={`Agregar asesoría Staff a ${node.code} ${node.name}`}
            className="flex items-center gap-0.5 px-2.5 py-1 max-lg:min-h-[44px] rounded-full bg-purple-600 hover:brightness-110 text-white text-[10px] font-bold shadow-md cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3 h-3" />
            <span>Staff</span>
          </button>
        </div>
      )}
    </div>
  );
};
