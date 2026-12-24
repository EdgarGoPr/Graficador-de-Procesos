import type { OperationalRiskConfig } from '../types/process';

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export const RISK_LEVEL_LABELS: Record<RiskLevel, string> = {
  LOW: 'Baja',
  MEDIUM: 'Media',
  HIGH: 'Alta'
};

export const RISK_IMPACT_LABELS: Record<RiskLevel, string> = {
  LOW: 'Bajo',
  MEDIUM: 'Medio',
  HIGH: 'Alto'
};

export const RISK_LEVEL_BADGE_CLASSES: Record<RiskLevel, string> = {
  LOW: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  MEDIUM: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  HIGH: 'bg-rose-500/15 text-rose-400 border-rose-500/30'
};

export function createOperationalRiskEntry(params: {
  existingCount: number;
  description: string;
  mitigatingControl: string;
  probability?: RiskLevel;
  impact?: RiskLevel;
}): OperationalRiskConfig {
  return {
    riskId: `RSK-0${params.existingCount + 1}`,
    description: params.description.trim(),
    ...(params.probability ? { probability: params.probability } : {}),
    ...(params.impact ? { impact: params.impact } : {}),
    mitigatingControl: params.mitigatingControl.trim(),
    controlType: 'PREVENTIVE'
  };
}

export function formatRiskProbabilityLabel(level?: RiskLevel): string {
  return level ? RISK_LEVEL_LABELS[level] : 'Sin definir';
}

export function formatRiskImpactLabel(level?: RiskLevel): string {
  return level ? RISK_IMPACT_LABELS[level] : 'Sin definir';
}

function normalizeRiskLevel(raw?: string): RiskLevel | undefined {
  const upper = (raw || '').trim().toUpperCase();
  if (upper === 'LOW' || upper === 'MEDIUM' || upper === 'HIGH') return upper;
  return undefined;
}

/**
 * Formatea severidad "Probabilidad / Impacto" en español (C4, C6):
 * - Ambos ausentes -> "Sin definir"
 * - Uno ausente -> conserva el valor real en español y "Sin definir" en el faltante
 * - Ambos presentes -> p. ej. "Media / Alto"
 */
export function formatRiskSeverityEs(probability?: string, impact?: string): string {
  const probLevel = normalizeRiskLevel(probability);
  const impLevel = normalizeRiskLevel(impact);
  const probText = probLevel ? RISK_LEVEL_LABELS[probLevel] : (probability || '').trim();
  const impText = impLevel ? RISK_IMPACT_LABELS[impLevel] : (impact || '').trim();
  if (!probText && !impText) return 'Sin definir';
  return `${probText || 'Sin definir'} / ${impText || 'Sin definir'}`;
}
