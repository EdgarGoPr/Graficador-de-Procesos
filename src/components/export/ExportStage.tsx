import React, { useEffect, useRef } from 'react';
import { ReactFlow, ReactFlowProvider, useNodesInitialized, type Edge, type Node } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { NODE_TYPES, EDGE_TYPES } from '../canvas/flowTypes';
import { ExportRenderContext } from './ExportRenderContext';
import type { ProjectEdgeStyle } from '../../types/project';

export interface ExportStageProps {
  nodes: Node[];
  edges: Edge[];
  /** Color de fondo del lienzo del tema activo (fondo sólido de las etiquetas de conectores). */
  canvasBg: string;
  /** Estilo de conector del proyecto exportado (curved | orthogonal). */
  edgeStyle?: ProjectEdgeStyle;
  /** Se llama una vez, con el elemento .react-flow__viewport ya medido y pintado. */
  onReady: (viewport: HTMLElement) => void;
  onError: (error: Error) => void;
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

async function waitForFontsSafe(timeoutMs = 3000): Promise<void> {
  if (!document.fonts?.ready) return;
  await Promise.race([
    document.fonts.ready.then(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs))
  ]);
}

/** Espera a que React Flow mida todos los nodos, a que carguen las fuentes y a que se asiente el pintado. */
const ReadySignal: React.FC<{ containerRef: React.RefObject<HTMLDivElement>; nodeCount: number } & Pick<ExportStageProps, 'onReady' | 'onError'>> = ({
  containerRef,
  nodeCount,
  onReady,
  onError
}) => {
  const initialized = useNodesInitialized();
  const firedRef = useRef(false);

  useEffect(() => {
    if (firedRef.current) return;
    if (nodeCount > 0 && !initialized) return;
    firedRef.current = true;
    (async () => {
      try {
        await waitForFontsSafe();
        // Dos cuadros: el primero aplica las posiciones de los handles medidos,
        // el segundo pinta conectores y etiquetas en su lugar final.
        await nextFrame();
        await nextFrame();
        const viewport = containerRef.current?.querySelector<HTMLElement>('.react-flow__viewport');
        if (!viewport) throw new Error('No se encontró el área del diagrama para exportar.');
        onReady(viewport);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    })();
  }, [initialized, nodeCount, containerRef, onReady, onError]);

  return null;
};

/**
 * Lienzo de exportación (PST-117): los mismos componentes de nodo y conector que el
 * lienzo, en un ReactFlow propio, sin selección, controles, minimapa ni overlays.
 * Se monta fuera de pantalla, a zoom 1, y no depende de que el lienzo esté abierto.
 */
export const ExportStage: React.FC<ExportStageProps> = ({ nodes, edges, canvasBg, edgeStyle, onReady, onError }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  return (
    <ExportRenderContext.Provider value={{ isExport: true, edgeStyle }}>
      <ReactFlowProvider>
        <div ref={containerRef} className="ps-export-stage" style={{ width: '100%', height: '100%', ['--ps-export-label-bg' as string]: canvasBg } as React.CSSProperties}>
          {/* Usar defaultNodes/defaultEdges habilita el modo no controlado para que ResizeObserver
              aplique las mediciones (dimensions) aunque los nodos no traigan `measured` previo. */}
          <ReactFlow
            defaultNodes={nodes}
            defaultEdges={edges}
            nodeTypes={NODE_TYPES}
            edgeTypes={EDGE_TYPES}
            defaultViewport={{ x: 0, y: 0, zoom: 1 }}
            minZoom={1}
            maxZoom={1}
            nodesDraggable={false}
            nodesConnectable={false}
            nodesFocusable={false}
            edgesFocusable={false}
            elementsSelectable={false}
            panOnDrag={false}
            zoomOnScroll={false}
            zoomOnPinch={false}
            zoomOnDoubleClick={false}
            preventScrolling={false}
            proOptions={{ hideAttribution: true }}
            defaultEdgeOptions={{ type: 'sequenceFlow', animated: false }}
            style={{ background: 'transparent' }}
          >
            <ReadySignal containerRef={containerRef} nodeCount={nodes.length} onReady={onReady} onError={onError} />
          </ReactFlow>
        </div>
      </ReactFlowProvider>
    </ExportRenderContext.Provider>
  );
};
