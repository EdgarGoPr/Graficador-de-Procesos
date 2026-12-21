import { Node } from '@xyflow/react';
import { BpmnNodeData, IsoDuration } from '../types/process';

export interface LeadTimeResult {
  totalHours: number;
  businessDays: number;
  calendarDays: number;
  peremptoryDeadlinesCount: number;
}

export interface UnifiedProcessStats {
  elementCount: number;
  checkpointCount: number;
  riskCount: number;
  leadTime: LeadTimeResult;
}

/**
 * Formatea un plazo SLA en español limpio ("24 horas", "5 días hábiles", "2 días corridos"),
 * sin sufijos técnicos ni cadenas ISO entre paréntesis (C6).
 */
export function formatSlaDurationEs(sla?: Partial<IsoDuration> | null): string | null {
  if (!sla || sla.enabled === false) return null;
  const value = Number(sla.value);
  if (!Number.isFinite(value) || value <= 0) return null;

  switch (sla.unit) {
    case 'BUSINESS_DAYS':
      return value === 1 ? '1 día hábil' : `${value} días hábiles`;
    case 'CALENDAR_DAYS':
      return value === 1 ? '1 día corrido' : `${value} días corridos`;
    case 'HOURS':
    default:
      return value === 1 ? '1 hora' : `${value} horas`;
  }
}

export function isFunctionalProcessNode(node: Node<BpmnNodeData>): boolean {
  const type = node.type || node.data?.nodeType;
  return type !== 'PoolLane' && type !== 'StickyNote';
}

/**
 * Calcula tiempo de ciclo total (D1: 8 horas = 1 día hábil redondeando hacia arriba)
 * sobre los elementos funcionales configurados.
 */
export function calculateTotalLeadTime(nodes: Node<BpmnNodeData>[]): LeadTimeResult {
  let totalHours = 0;
  let calendarDays = 0;
  let peremptoryCount = 0;

  nodes.forEach(node => {
    if (!isFunctionalProcessNode(node)) return;
    const sla = node.data?.slaDuration;
    if (!sla || sla.enabled === false) return;
    const value = Number(sla.value) || 0;
    if (value <= 0) return;

    if (sla.isPeremptory) peremptoryCount++;

    switch (sla.unit) {
      case 'HOURS':
        totalHours += value;
        break;
      case 'BUSINESS_DAYS':
        totalHours += value * 8; // Jornada administrativa de 8 horas (D1)
        break;
      case 'CALENDAR_DAYS':
        calendarDays += value;
        totalHours += value * 24;
        break;
    }
  });

  const businessDays = totalHours > 0 ? Math.ceil(totalHours / 8) : 0;

  return {
    totalHours,
    businessDays,
    calendarDays,
    peremptoryDeadlinesCount: peremptoryCount
  };
}

/**
 * Fuente única de métricas globales del proceso para listado, vista previa, manual PDF y Word (C6).
 */
export function computeUnifiedProcessStats(nodes: Node<BpmnNodeData>[]): UnifiedProcessStats {
  const functionalNodes = nodes.filter(isFunctionalProcessNode);
  const checkpointCount = functionalNodes.filter(
    (n) =>
      n.type === 'QualityCheckpointEvent' ||
      n.data?.nodeType === 'QualityCheckpointEvent' ||
      Boolean(n.data?.qualityCheckpoint)
  ).length;
  const riskCount = functionalNodes.reduce(
    (acc, n) => acc + (Array.isArray(n.data?.operationalRisks) ? n.data.operationalRisks.length : 0),
    0
  );

  return {
    elementCount: functionalNodes.length,
    checkpointCount,
    riskCount,
    leadTime: calculateTotalLeadTime(functionalNodes)
  };
}

/**
 * Format ISO 8601 Duration String (e.g. value: 10, unit: 'BUSINESS_DAYS' -> 'P10D')
 */
export function buildIsoDurationString(value: number, unit: string): string {
  if (unit === 'HOURS') {
    return `PT${value}H`;
  }
  return `P${value}D`;
}
