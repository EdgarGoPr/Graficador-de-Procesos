import React from 'react';
import { BPMN_NODE_TYPES, BpmnNodeType } from '../../types/process';
import {
  Play,
  Square,
  User,
  Cpu,
  Wrench,
  X,
  Plus,
  ShieldCheck,
  Clock,
  Layers,
  StickyNote
} from 'lucide-react';

/**
 * Elementos de la paleta de modelado, compartidos por la barra lateral de escritorio
 * y la hoja inferior móvil (PST-118). Mismo contenido que tenía `SidebarPalette.tsx`.
 */
export interface PaletteItem {
  type: BpmnNodeType;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
  bgClass: string;
}

export const PALETTE_GROUPS: { groupName: string; items: PaletteItem[] }[] = [
  {
    groupName: 'Eventos',
    items: [
      {
        type: BPMN_NODE_TYPES.START_EVENT,
        title: 'Evento de Inicio',
        subtitle: 'Inicio / Disparador del proceso',
        icon: Play,
        colorClass: 'text-[#10B981] border-[#10B981]/40',
        bgClass: 'bg-[#10B981]/10 hover:bg-[#10B981]/20'
      },
      {
        type: BPMN_NODE_TYPES.END_EVENT,
        title: 'Evento de Fin',
        subtitle: 'Fin / Cierre formal',
        icon: Square,
        colorClass: 'text-[#EF4444] border-[#EF4444]/40',
        bgClass: 'bg-[#EF4444]/10 hover:bg-[#EF4444]/20'
      }
    ]
  },
  {
    groupName: 'Tareas y Actividades',
    items: [
      {
        type: BPMN_NODE_TYPES.USER_TASK,
        title: 'Tarea de Usuario',
        subtitle: 'Intervención de operador',
        icon: User,
        colorClass: 'text-[#0284C7] border-[#0284C7]/40',
        bgClass: 'bg-[#0284C7]/10 hover:bg-[#0284C7]/20'
      },
      {
        type: BPMN_NODE_TYPES.SERVICE_TASK,
        title: 'Tarea de Servicio',
        subtitle: 'Servicio automático / sistema',
        icon: Cpu,
        colorClass: 'text-[#0D9488] border-[#0D9488]/40',
        bgClass: 'bg-[#0D9488]/10 hover:bg-[#0D9488]/20'
      },
      {
        type: BPMN_NODE_TYPES.MANUAL_TASK,
        title: 'Tarea Manual',
        subtitle: 'Acción física / Inspección',
        icon: Wrench,
        colorClass: 'text-[#EA580C] border-[#EA580C]/40',
        bgClass: 'bg-[#EA580C]/10 hover:bg-[#EA580C]/20'
      },
      {
        type: BPMN_NODE_TYPES.SUB_PROCESS,
        title: 'Subproceso',
        subtitle: 'Subproceso anidado',
        icon: Layers,
        colorClass: 'text-[#6366F1] border-[#6366F1]/40',
        bgClass: 'bg-[#6366F1]/10 hover:bg-[#6366F1]/20'
      }
    ]
  },
  {
    groupName: 'Calidad y Plazos',
    items: [
      {
        type: BPMN_NODE_TYPES.QUALITY_CHECKPOINT_EVENT,
        title: 'Control de Calidad',
        subtitle: 'Punto de inspección y control',
        icon: ShieldCheck,
        colorClass: 'text-[#D946EF] border-[#D946EF]/40',
        bgClass: 'bg-[#D946EF]/10 hover:bg-[#D946EF]/20'
      },
      {
        type: BPMN_NODE_TYPES.TIMER_BOUNDARY_EVENT,
        title: 'Temporizador / Plazo',
        subtitle: 'Control de plazo y vencimiento',
        icon: Clock,
        colorClass: 'text-[#EAB308] border-[#EAB308]/40',
        bgClass: 'bg-[#EAB308]/10 hover:bg-[#EAB308]/20'
      }
    ]
  },
  {
    groupName: 'Compuertas de Decisión',
    items: [
      {
        type: BPMN_NODE_TYPES.EXCLUSIVE_GATEWAY,
        title: 'Decisión Exclusiva (XOR)',
        subtitle: 'Decisión excluyente',
        icon: X,
        colorClass: 'text-[#F59E0B] border-[#F59E0B]/40',
        bgClass: 'bg-[#F59E0B]/10 hover:bg-[#F59E0B]/20'
      },
      {
        type: BPMN_NODE_TYPES.PARALLEL_GATEWAY,
        title: 'Compuerta Paralela (AND)',
        subtitle: 'Bifurcación concurrente',
        icon: Plus,
        colorClass: 'text-[#8B5CF6] border-[#8B5CF6]/40',
        bgClass: 'bg-[#8B5CF6]/10 hover:bg-[#8B5CF6]/20'
      }
    ]
  },
  {
    groupName: 'Carriles y Estructura',
    items: [
      {
        type: BPMN_NODE_TYPES.POOL_LANE,
        title: 'Carril Funcional',
        subtitle: 'Banda funcional redimensionable',
        icon: Layers,
        colorClass: 'text-[#38BDF8] border-[#38BDF8]/40',
        bgClass: 'bg-[#38BDF8]/10 hover:bg-[#38BDF8]/20'
      }
    ]
  },
  {
    groupName: 'Anotaciones & Auditoría',
    items: [
      {
        type: BPMN_NODE_TYPES.STICKY_NOTE,
        title: 'Nota Adhesiva',
        subtitle: 'Comentario / Hallazgo de auditoría',
        icon: StickyNote,
        colorClass: 'text-[#EAB308] border-[#EAB308]/40',
        bgClass: 'bg-[#FEF08A]/20 hover:bg-[#FEF08A]/40'
      }
    ]
  }
];

/** Mismas reglas de permisos que tenía la paleta: Solo Lectura no agrega nada y Comentarios solo notas. */
export function isPaletteItemEnabled(type: BpmnNodeType, permission: string | null | undefined): boolean {
  if (permission === 'READ_ONLY') return false;
  if (permission === 'COMMENTS') return type === BPMN_NODE_TYPES.STICKY_NOTE;
  return true;
}
