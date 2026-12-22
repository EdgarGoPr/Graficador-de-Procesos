import React, { useEffect, useRef } from 'react';
import { ReactFlow, ReactFlowProvider, useNodesInitialized, type Edge, type Node } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { NODE_TYPES, EDGE_TYPES } from '../canvas/flowTypes';
import { ExportRenderContext } from './ExportRenderContext';
import { PRESET_THEMES } from '../../types/theme';
import type { ProjectEdgeStyle } from '../../types/project';

export interface ExportStageProps {
  nodes: Node[];
  edges: Edge[];
  /** Color de fondo del lienzo del tema activo (fondo sólido de las etiquetas de conectores). */
  canvasBg: string;
  /** Estilo de conector del proyecto exportado (curved | orthogonal). */
  edgeStyle?: ProjectEdgeStyle;
  /** Sobrescribe el tema oscuro/claro solo dentro del escenario de exportación (ej. fondo blanco en PDF multi-hoja). */
  isDark?: boolean;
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
export const ExportStage: React.FC<ExportStageProps> = ({ nodes, edges, canvasBg, edgeStyle, isDark, onReady, onError }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const lightTheme = PRESET_THEMES['antigravity-light'].colors;
  const stageStyle: React.CSSProperties = {
    width: '100%',
    height: '100%',
    ['--ps-export-label-bg' as string]: canvasBg,
    ...(isDark === false
      ? {
          ['--theme-bg' as string]: '#FFFFFF',
          ['--theme-canvas-bg' as string]: '#FFFFFF',
          ['--theme-surface' as string]: lightTheme.surface,
          ['--theme-surface-subtle' as string]: lightTheme.surfaceSubtle,
          ['--theme-surface-hover' as string]: lightTheme.surfaceHover,
          ['--theme-card' as string]: lightTheme.card,
          ['--theme-text' as string]: lightTheme.text,
          ['--theme-text-muted' as string]: lightTheme.textMuted,
          ['--theme-accent' as string]: lightTheme.accent,
          ['--theme-accent-hover' as string]: lightTheme.accentHover,
          ['--theme-border' as string]: lightTheme.border,
          ['--theme-border-subtle' as string]: lightTheme.borderSubtle,
          ['--theme-edge-color' as string]: lightTheme.edgeColor,
          ['--theme-dot-grid' as string]: lightTheme.dotGridColor,
          color: lightTheme.text
        }
      : {})
  };

  return (
    <ExportRenderContext.Provider value={{ isExport: true, edgeStyle, isDark }}>
      <ReactFlowProvider>
        <div ref={containerRef} className="ps-export-stage" style={stageStyle}>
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
