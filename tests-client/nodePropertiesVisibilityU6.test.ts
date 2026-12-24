import { describe, expect, it } from 'vitest';
import { getNodePropertyVisibility } from '../src/utils/nodePropertiesVisibility';

describe('Visibilidad de propiedades por tipo de nodo (Ajuste 10 · U6 · PST-187)', () => {
  it('para PoolLane (carril) oculta plazo, tiempo de trabajo, SIPOC, riesgos, modo presentación, marco, link y carril organizativo', () => {
    const lane = getNodePropertyVisibility('PoolLane');

    expect(lane.isPoolLane).toBe(true);
    expect(lane.showLaneOwnFields).toBe(true);
    expect(lane.showTool).toBe(true);

    // Campos ajenos al carril deben estar ocultos
    expect(lane.showPresentation).toBe(false);
    expect(lane.showLaneAssignment).toBe(false);
    expect(lane.showActivityMetadata).toBe(false);
    expect(lane.showResponsible).toBe(false);
    expect(lane.showLegalFramework).toBe(false);
    expect(lane.showWebLink).toBe(false);
    expect(lane.showSla).toBe(false);
    expect(lane.showWorkTime).toBe(false);
    expect(lane.showSipoc).toBe(false);
    expect(lane.showRisks).toBe(false);
  });

  it('mantiene sin cambios todos los campos en tareas, puntos de control y subprocesos', () => {
    for (const type of ['UserTask', 'ServiceTask', 'ManualTask', 'QualityCheckpointEvent', 'SubProcess']) {
      const vis = getNodePropertyVisibility(type);
      expect(vis.isPoolLane, type).toBe(false);
      expect(vis.showLaneOwnFields, type).toBe(false);
      expect(vis.showPresentation, type).toBe(true);
      expect(vis.showLaneAssignment, type).toBe(true);
      expect(vis.showActivityMetadata, type).toBe(true);
      expect(vis.showTool, type).toBe(true);
      expect(vis.showResponsible, type).toBe(true);
      expect(vis.showLegalFramework, type).toBe(true);
      expect(vis.showWebLink, type).toBe(true);
      expect(vis.showSla, type).toBe(true);
      expect(vis.showWorkTime, type).toBe(true);
      expect(vis.showSipoc, type).toBe(true);
      expect(vis.showRisks, type).toBe(true);
    }
  });

  it('conserva intactas las reglas de eventos de inicio/fin y compuertas', () => {
    for (const terminal of ['StartEvent', 'EndEvent']) {
      const vis = getNodePropertyVisibility(terminal);
      expect(vis.isTerminalEvent, terminal).toBe(true);
      expect(vis.showLaneAssignment, terminal).toBe(true);
      expect(vis.showResponsible, terminal).toBe(true);
      expect(vis.showTool, terminal).toBe(false);
      expect(vis.showSla, terminal).toBe(false);
      expect(vis.showWorkTime, terminal).toBe(false);
      expect(vis.showSipoc, terminal).toBe(false);
      expect(vis.showRisks, terminal).toBe(false);
    }

    for (const gtw of ['ExclusiveGateway', 'ParallelGateway']) {
      const vis = getNodePropertyVisibility(gtw);
      expect(vis.isGateway, gtw).toBe(true);
      expect(vis.showLaneAssignment, gtw).toBe(true);
      expect(vis.showSla, gtw).toBe(false);
      expect(vis.showWorkTime, gtw).toBe(false);
      expect(vis.showSipoc, gtw).toBe(false);
      expect(vis.showRisks, gtw).toBe(true);
    }
  });
});
