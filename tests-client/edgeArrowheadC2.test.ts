import { describe, expect, it } from 'vitest';
import { Position, type Edge, type Node } from '@xyflow/react';
import { computeArrowheadPath, extractPathArrivalVector } from '../src/utils/edgeArrowhead';
import { getSmartEdgePath } from '../src/utils/smartRouting';
import { snapToNodeBorder } from '../src/utils/edgeAnchors';
import type { BpmnNodeData, SequenceFlowData } from '../src/types/process';

function makeBoxNode(id: string, x: number, y: number, width = 220, height = 135): Node<BpmnNodeData> {
  return {
    id,
    type: 'UserTask',
    position: { x, y },
    width,
    height,
    data: {
      standardId: id,
      title: id,
      description: '',
      nodeType: 'UserTask',
      laneId: 'lane_1',
      laneName: 'Área',
      roleName: 'Rol',
      itSystem: '',
      legalFramework: '',
      inputs: [],
      outputs: [],
      operationalRisks: []
    }
  };
}

describe('C2 · Puntas de flecha en conectores (Lienzo, PNG y PDF multi-hoja)', () => {
  it('calcula dirección de llegada correcta en trazado Curvo (Catmull-Rom) y Ortogonal hacia cualquier borde', () => {
    const [smoothPath] = getSmartEdgePath({
      sourceX: 300,
      sourceY: 160,
      sourcePosition: Position.Right,
      targetX: 520,
      targetY: 240,
      targetPosition: Position.Left,
      routingMode: 'SMOOTH'
    });
    const smoothArrowExport = computeArrowheadPath(smoothPath, {
      targetPosition: Position.Left,
      strokeWidth: 1.5,
      tipBackoffPx: 0
    });
    expect(smoothArrowExport).not.toBeNull();
    expect(smoothArrowExport!.dx).toBeGreaterThan(0);
    expect(smoothArrowExport!.tip.x).toBeCloseTo(520, 0);
    expect(smoothArrowExport!.tip.y).toBeCloseTo(240, 0);
    expect(smoothArrowExport!.d).toMatch(/^M .+ L .+ L .+ Z$/);

    // En el lienzo interactivo despeja 2 px hacia atrás para que no lo tape el círculo Handle
    const smoothArrowCanvas = computeArrowheadPath(smoothPath, {
      targetPosition: Position.Left,
      strokeWidth: 1.5,
      tipBackoffPx: 2
    });
    expect(smoothArrowCanvas!.tip.x).toBeLessThan(smoothArrowExport!.tip.x);

    // Trazado Ortogonal con segmentos L y curvas Q
    const [orthoPath] = getSmartEdgePath({
      sourceX: 300,
      sourceY: 160,
      sourcePosition: Position.Right,
      targetX: 480,
      targetY: 320,
      targetPosition: Position.Top,
      routingMode: 'ORTHOGONAL'
    });
    const orthoArrival = extractPathArrivalVector(orthoPath, Position.Top);
    expect(orthoArrival).not.toBeNull();
    expect(orthoArrival!.tip.x).toBeCloseTo(480, 0);
    expect(orthoArrival!.tip.y).toBeCloseTo(320, 0);
    expect(orthoArrival!.dy).toBeGreaterThan(0.5);
  });

  it('calcula correctamente flechas en retornos (hacia atrás / loops) y respalda caminos degenerados con targetPosition', () => {
    const [loopPath] = getSmartEdgePath({
      sourceX: 800,
      sourceY: 180,
      sourcePosition: Position.Right,
      targetX: 280,
      targetY: 180,
      targetPosition: Position.Left,
      routingMode: 'SMOOTH'
    });
    const arrow = computeArrowheadPath(loopPath, { targetPosition: Position.Left });
    expect(arrow).not.toBeNull();
    expect(arrow!.tip.x).toBeCloseTo(280, 0);
    expect(arrow!.tip.y).toBeCloseTo(180, 0);
    expect(arrow!.dx).toBeGreaterThan(0.5);

    const degenerate = computeArrowheadPath('M 100 100 L 100 100', { targetPosition: Position.Bottom });
    expect(degenerate).not.toBeNull();
    expect(degenerate!.dy).toBe(-1);
  });

  it('genera punta de flecha válida para los 24 conectores de flujo de secuencia tanto en curvo como en ortogonal y en exportación', () => {
    const nodes: Node<BpmnNodeData>[] = Array.from({ length: 25 }, (_, i) =>
      makeBoxNode(`N${i + 1}`, (i % 6) * 320, Math.floor(i / 6) * 220)
    );

    const edges: Edge<SequenceFlowData>[] = Array.from({ length: 24 }, (_, i) => ({
      id: `e_${i + 1}`,
      source: `N${i + 1}`,
      target: `N${i + 2}`,
      type: 'sequenceFlow',
      // Simula conectores creados a mano o heredados sin markerEnd explícito
      data: { id: `e_${i + 1}`, source: `N${i + 1}`, target: `N${i + 2}` }
    }));

    expect(edges).toHaveLength(24);

    for (const mode of ['SMOOTH', 'ORTHOGONAL'] as const) {
      const generatedArrows = edges.map((edge) => {
        const sNode = nodes.find((n) => n.id === edge.source)!;
        const tNode = nodes.find((n) => n.id === edge.target)!;
        const sX = sNode.position.x + (sNode.width || 220);
        const sY = sNode.position.y + (sNode.height || 135) / 2;
        const tPt = snapToNodeBorder(
          { x: tNode.position.x, y: tNode.position.y + (tNode.height || 135) / 2 },
          Position.Left,
          { x: tNode.position.x, y: tNode.position.y, width: 220, height: 135, type: 'UserTask' }
        );
        const [d] = getSmartEdgePath({
          sourceX: sX,
          sourceY: sY,
          sourcePosition: Position.Right,
          targetX: tPt.x,
          targetY: tPt.y,
          targetPosition: Position.Left,
          nodes,
          sourceNodeId: sNode.id,
          targetNodeId: tNode.id,
          routingMode: mode
        });
        return computeArrowheadPath(d, { targetPosition: Position.Left, strokeWidth: 1.5, tipBackoffPx: 0 });
      });

      expect(generatedArrows.every((a) => a !== null && a.d.startsWith('M ') && a.d.endsWith(' Z'))).toBe(true);
    }
  });
});
