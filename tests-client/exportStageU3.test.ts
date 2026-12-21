import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Position } from '@xyflow/react';

vi.hoisted(() => {
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {}
  });
});

vi.mock('../src/store/useUiStore', () => ({
  useUiStore: Object.assign(() => ({}), {
    getState: () => ({ showNotification: vi.fn() })
  }),
  useIsDarkTheme: () => true
}));

vi.mock('@xyflow/react', async () => {
  const actual = await vi.importActual<typeof import('@xyflow/react')>('@xyflow/react');
  return {
    ...actual,
    BaseEdge: ({ path, style }: { path: string; style?: React.CSSProperties }) =>
      React.createElement('path', { className: 'react-flow__edge-path', d: path, style }),
    EdgeLabelRenderer: ({ children }: { children: React.ReactNode }) =>
      React.createElement('div', { className: 'react-flow__edgelabel-renderer' }, children),
    NodeResizer: () => null,
    Handle: () => null,
    useInternalNode: () => undefined,
    useNodes: () => [],
    useViewport: () => ({ x: 0, y: 0, zoom: 1 }),
    useReactFlow: () => ({
      screenToFlowPosition: (p: { x: number; y: number }) => p,
      getEdges: () => []
    })
  };
});

import { ExportRenderContext } from '../src/components/export/ExportRenderContext';
import { SequenceFlowEdge } from '../src/components/canvas/custom-edges/SequenceFlowEdge';
import { SwimlaneNode } from '../src/components/canvas/custom-nodes/SwimlaneNode';

describe('U3 · Exportación PNG/PDF sin cortes en etiquetas ni controles de carril', () => {
  it('renderiza etiquetas cortas ("Sí", "No") completas sin clase truncate ni ícono de arrastre en exportación', () => {
    for (const label of ['Sí', 'No', 'Aprobado con observaciones']) {
      const html = renderToStaticMarkup(
        React.createElement(
          ExportRenderContext.Provider,
          { value: { isExport: true, edgeStyle: 'curved' } },
          React.createElement(SequenceFlowEdge as unknown as React.ComponentType<any>, {
            id: `e_${label}`,
            source: 'n1',
            target: 'n2',
            sourceX: 100,
            sourceY: 100,
            targetX: 300,
            targetY: 100,
            sourcePosition: Position.Right,
            targetPosition: Position.Left,
            data: { id: `e_${label}`, source: 'n1', target: 'n2', conditionText: label }
          })
        )
      );
      expect(html).toContain(`>${label}<`);
      expect(html).toContain('width:max-content');
      expect(html).not.toContain('truncate');
    }
  });

  it('oculta los botones de edición/bloqueo/rotación del carril cuando isExport es true y los conserva en el lienzo', () => {
    const laneProps = {
      id: 'lane_1',
      type: 'PoolLane',
      selected: false,
      isConnectable: false,
      zIndex: -10,
      positionAbsoluteX: 0,
      positionAbsoluteY: 0,
      dragging: false,
      dragHandle: undefined,
      data: {
        standardId: 'CAR-01',
        title: 'Compras y Abastecimiento',
        roleName: 'Comprador Senior',
        itSystem: 'ERP',
        nodeType: 'PoolLane',
        laneId: 'lane_1',
        laneName: 'Compras y Abastecimiento',
        orientation: 'horizontal',
        isLocked: false
      }
    };

    const exportHtml = renderToStaticMarkup(
      React.createElement(
        ExportRenderContext.Provider,
        { value: { isExport: true } },
        React.createElement(SwimlaneNode as unknown as React.ComponentType<any>, laneProps)
      )
    );
    expect(exportHtml).toContain('Compras y Abastecimiento');
    expect(exportHtml).not.toContain('Editar atributos del carril');
    expect(exportHtml).not.toContain('Fijar carril');
    expect(exportHtml).not.toContain('Cambiar a orientación');

    const canvasHtml = renderToStaticMarkup(
      React.createElement(
        ExportRenderContext.Provider,
        { value: { isExport: false } },
        React.createElement(SwimlaneNode as unknown as React.ComponentType<any>, laneProps)
      )
    );
    expect(canvasHtml).toContain('Editar atributos del carril');
    expect(canvasHtml).toContain('Fijar carril');
    expect(canvasHtml).toContain('Cambiar a orientación');
  });
});
