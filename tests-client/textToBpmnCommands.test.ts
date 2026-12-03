import { describe, expect, it } from 'vitest';
import {
  COMMAND_CATEGORIES,
  TEXT_TO_BPMN_COMMANDS,
  TEXT_TO_BPMN_FULL_EXAMPLE_CLEAN,
  TEXT_TO_BPMN_FULL_EXAMPLE_MARKED,
  TEXT_TO_BPMN_GOLDEN_RULES,
  analyzeText,
  stripExampleBraces
} from '../src/services/textToBpmn';
import { runQualityAudit } from '../src/services/qualityLinter';

describe('Catálogo de Comandos de Carga (PST-127)', () => {
  it('incluye los 13 comandos con formato [ ] y ejemplo { } bien formados', () => {
    expect(TEXT_TO_BPMN_COMMANDS).toHaveLength(13);
    expect(TEXT_TO_BPMN_GOLDEN_RULES.length).toBeGreaterThanOrEqual(5);
    const validCategories = new Set(COMMAND_CATEGORIES.map((c) => c.id));

    TEXT_TO_BPMN_COMMANDS.forEach((cmd, idx) => {
      expect(cmd.order).toBe(idx + 1);
      expect(validCategories.has(cmd.category)).toBe(true);
      expect(cmd.template).toMatch(/\[[^[\]]+\]/);
      expect(cmd.example).toMatch(/\{[^{}]+\}/);
      expect(cmd.keywords.length).toBeGreaterThan(0);
    });
  });

  it('stripExampleBraces elimina las llaves { } sin alterar el contenido', () => {
    const clean = stripExampleBraces('2. {Ventas}: {registra el pedido} en {SAP}.');
    expect(clean).toBe('2. Ventas: registra el pedido en SAP.');
    expect(TEXT_TO_BPMN_FULL_EXAMPLE_MARKED).toMatch(/\{[^{}]+\}/);
    expect(TEXT_TO_BPMN_FULL_EXAMPLE_CLEAN).not.toMatch(/[{}]/);
  });

  it('el ejemplo práctico integrador genera los 10 tipos BPMN, bucle, SLAs, herramientas y 0 advertencias', () => {
    const analyzed = analyzeText(TEXT_TO_BPMN_FULL_EXAMPLE_CLEAN);
    expect(analyzed).not.toBeNull();
    const { draft, diagram, warnings } = analyzed!;

    expect(warnings).toEqual([]);

    const types = new Set(draft.nodes.map((n) => n.type));
    expect(types.has('StartEvent')).toBe(true);
    expect(types.has('UserTask')).toBe(true);
    expect(types.has('ServiceTask')).toBe(true);
    expect(types.has('ManualTask')).toBe(true);
    expect(types.has('QualityCheckpointEvent')).toBe(true);
    expect(types.has('SubProcess')).toBe(true);
    expect(types.has('TimerBoundaryEvent')).toBe(true);
    expect(types.has('ExclusiveGateway')).toBe(true);
    expect(types.has('ParallelGateway')).toBe(true);
    expect(types.has('EndEvent')).toBe(true);

    // Bucle presente hacia el paso 2
    expect(draft.edges.some((e) => e.isLoop)).toBe(true);

    // SLAs y herramientas detectados
    expect(draft.nodes.filter((n) => Boolean(n.sla)).length).toBeGreaterThanOrEqual(4);
    const tools = new Set(draft.nodes.map((n) => n.tool).filter(Boolean));
    expect(tools.has('SAP')).toBe(true);
    expect(tools.has('Correo electrónico')).toBe(true);

    // Sin errores ni advertencias en el Auditor de Calidad
    const audit = runQualityAudit(diagram.nodes, diagram.edges, [
      { id: 'pool_1', name: 'Pedidos', organization: '', lanes: diagram.lanes }
    ]);
    expect(audit.issues.filter((i) => i.severity === 'CRITICAL')).toEqual([]);
  });
});
