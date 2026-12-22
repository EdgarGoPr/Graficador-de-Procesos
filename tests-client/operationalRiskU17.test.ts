import { describe, expect, it } from 'vitest';
import type { OperationalRiskConfig } from '../src/types/process';
import {
  createOperationalRiskEntry,
  formatRiskImpactLabel,
  formatRiskProbabilityLabel
} from '../src/utils/operationalRiskHelpers';

describe('Riesgos operativos con probabilidad e impacto opcionales (U17)', () => {
  it('permite crear riesgos indicando probabilidad e impacto elegidos', () => {
    const risk = createOperationalRiskEntry({
      existingCount: 0,
      description: 'Demora en validación de comprobantes',
      mitigatingControl: 'Control cruzado semanal',
      probability: 'HIGH',
      impact: 'LOW'
    });

    expect(risk.riskId).toBe('RSK-01');
    expect(risk.probability).toBe('HIGH');
    expect(risk.impact).toBe('LOW');
    expect(formatRiskProbabilityLabel(risk.probability)).toBe('Alta');
    expect(formatRiskImpactLabel(risk.impact)).toBe('Bajo');
  });

  it('mantiene compatibilidad total con riesgos guardados sin probabilidad ni impacto', () => {
    const legacyRisk: OperationalRiskConfig = {
      riskId: 'RSK-02',
      description: 'Pérdida de expediente físico',
      mitigatingControl: 'Digitalización inmediata',
      controlType: 'DETECTIVE'
    };

    expect(legacyRisk.probability).toBeUndefined();
    expect(legacyRisk.impact).toBeUndefined();
    expect(formatRiskProbabilityLabel(legacyRisk.probability)).toBe('Sin definir');
    expect(formatRiskImpactLabel(legacyRisk.impact)).toBe('Sin definir');
  });
});
