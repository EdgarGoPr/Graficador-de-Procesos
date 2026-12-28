import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  ReactFlow,
  Controls,
  Background,
  MiniMap,
  BackgroundVariant,
  useReactFlow,
  SelectionMode,
  PanOnScrollMode,
  Node
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Plus, GitGraph } from 'lucide-react';
import { EmptyProjectState } from '../common/EmptyProjectState';

import { useProjectStore } from '../../store/useProjectStore';
import { useCanvasStore } from '../../store/useCanvasStore';
import { useUiStore } from '../../store/useUiStore';
import { useAuthStore } from '../../store/useAuthStore';
import { PRESET_THEMES, hexToRgba } from '../../types/theme';

import { NODE_TYPES, EDGE_TYPES, sortNodesByHierarchy } from './flowTypes';
import { AlignmentGuidesOverlay, AlignmentGuide } from './AlignmentGuidesOverlay';
import { PrintFrameOverlay } from './PrintFrameOverlay';
import { NewerVersionBanner } from './NewerVersionBanner';
import { SubProcessBreadcrumbs } from './SubProcessBreadcrumbs';
import { CustomMiniMapNode } from './CustomMiniMapNode';
import { QuickAddNodeToolbar } from './QuickAddNodeToolbar';
import { getGraphForPath } from '../../store/useCanvasStore';
import { BpmnNodeType, BpmnNodeData } from '../../types/process';
import { getLayoutMode, useLayoutMode, useIsCoarsePointer } from '../../hooks/useBreakpoint';
import {
  computeProjectOpenViewport,
  computeViewportPanToRevealBox,
  getCanvasScreenRect,
  getFocusCenterWithPanelOpen,
  readCanvasUiOverlays
} from '../../utils/canvasViewport';
import { estimateNodeSize, getNodeBottomClearance } from '../../utils/layoutGeometry';

const ProcessCanvasInternal: React.FC = () => {
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition, setCenter, setViewport, getViewport, getInternalNode } = useReactFlow();
  const prevSubProcessPathRef = useRef<string | null>(null);

  const { currentProject } = useProjectStore();
  const {
    onNodesChange,
    onEdgesChange,
    onConnect,
    onReconnect,
    selectNode,
    selectEdge,
    addNode,
    deleteSelected,
    copySelection,
    pasteSelection,
    selectedNodeIds,
    selectedNodeId,
    selectedEdgeId,
    enterSubProcess,
    leaveSubProcess,
    setCompressModalOpen,
    getActiveGraph,
    isCanvasLocked,
    subProcessPath,
    pendingFocusNodeId,
    pendingFocusZoom,
    setPendingFocusNodeId,
    lastCreatedNodeId
  } = useCanvasStore();

  const {
    currentCanvasPermission,
    concurrencyConflictNotice,
    dismissConcurrencyNotice
  } = useAuthStore();

  const {
    openPropertiesForSelection,
    currentThemeId,
    customThemeColors,
    showNotification,
    isMinimapVisible,
    isConnectMode,
    connectSourceId,
    setConnectMode,
    setConnectSource
  } = useUiStore();

  // Lienzo táctil (PST-120)
  const layoutMode = useLayoutMode();
  const isCompact = layoutMode !== 'desktop';
  const isCoarsePointer = useIsCoarsePointer();

  const activeColors = currentThemeId === 'custom'
    ? customThemeColors
    : (PRESET_THEMES[currentThemeId]?.colors || PRESET_THEMES['antigravity-dark'].colors);

  const [alignmentGuides, setAlignmentGuides] = useState<AlignmentGuide[]>([]);

  // El modo "Conectar" se apaga al salir del lienzo, al pasar a escritorio o sin permiso de edición (PST-120).
  const canEditFlows = currentCanvasPermission !== 'READ_ONLY' && currentCanvasPermission !== 'COMMENTS';
  useEffect(() => {
    if (!isCompact || !canEditFlows) setConnectMode(false);
  }, [isCompact, canEditFlows, setConnectMode]);
  useEffect(() => () => setConnectMode(false), [setConnectMode]);

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const nodeType = event.dataTransfer.getData('application/reactflow-nodetype') as BpmnNodeType;
      if (!nodeType) return;

      if (currentCanvasPermission === 'READ_ONLY') {
        showNotification('El lienzo está en modo Solo Lectura. No se pueden agregar elementos.', 'warning');
        return;
      }

      if (currentCanvasPermission === 'COMMENTS' && nodeType !== 'StickyNote') {
        showNotification('En modo Comentarios solo puedes agregar Notas Adhesivas.', 'warning');
        return;
      }

      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      addNode(nodeType, position);
      if (nodeType !== 'PoolLane') {
        openPropertiesForSelection({ focusField: 'title' });
      }
    },
    [currentCanvasPermission, screenToFlowPosition, addNode, openPropertiesForSelection, showNotification]
  );

  const handleConnect = useCallback(
    (connection: any) => {
      if (currentCanvasPermission === 'READ_ONLY' || currentCanvasPermission === 'COMMENTS') {
        showNotification('No se pueden modificar secuencias de flujo en este modo.', 'warning');
        return;
      }
      onConnect(connection);
    },
    [currentCanvasPermission, onConnect, showNotification]
  );

  const handleReconnect = useCallback(
    (oldEdge: any, newConnection: any) => {
      const result = onReconnect(oldEdge, newConnection);
      if (!result.ok && result.error) {
        showNotification(result.error, 'warning');
      }
    },
    [onReconnect, showNotification]
  );

  const onNodeClick = useCallback(
    (event: React.MouseEvent, node: any) => {
      // Modo "Conectar": tocar origen → tocar destino (PST-120)
      if (isConnectMode) {
        if (node.type === 'PoolLane') return;
        if (!connectSourceId) {
          setConnectSource(node.id);
          selectNode(node.id);
          return;
        }
        if (connectSourceId === node.id) {
          setConnectSource(null);
          return;
        }
        // Mismo camino que arrastrar un handle: valida permisos y crea la secuencia.
        handleConnect({ source: connectSourceId, target: node.id, sourceHandle: null, targetHandle: null });
        setConnectSource(null);
        return;
      }

      if (event.shiftKey || event.ctrlKey || event.metaKey) {
        // Multi-selection is handled automatically by ReactFlow onNodesChange
      } else {
        selectNode(node.id);
      }
      // Siempre se abre la pestaña Propiedades (PST-118).
      openPropertiesForSelection();

      // Móvil y tablet: centrar el nodo en la parte del lienzo que el panel no tapa.
      if (getLayoutMode() !== 'desktop' && node.type !== 'PoolLane') {
        const w = (node.measured?.width ?? node.width ?? 210) as number;
        const h = (node.measured?.height ?? node.height ?? 120) as number;
        const abs = getInternalNode(node.id)?.internals.positionAbsolute ?? node.position;
        const zoom = getViewport().zoom || 1;
        const target = getFocusCenterWithPanelOpen({ x: abs.x + w / 2, y: abs.y + h / 2 }, zoom);
        setCenter(target.x, target.y, { zoom, duration: 300 });
      }
    },
    [selectNode, openPropertiesForSelection, getViewport, setCenter, getInternalNode, isConnectMode, connectSourceId, setConnectSource, handleConnect]
  );

  const handleNodeDoubleClick = useCallback(
    (_event: React.MouseEvent, node: any) => {
      if (node.type === 'SubProcess') {
        enterSubProcess(node.id);
      } else if (node.type === 'EndEvent') {
        if (subProcessPath && subProcessPath.length > 0) {
          leaveSubProcess();
        }
      }
    },
    [enterSubProcess, leaveSubProcess, subProcessPath]
  );

  const onEdgeClick = useCallback(
    (_: React.MouseEvent, edge: any) => {
      selectEdge(edge.id);
      openPropertiesForSelection();
    },
    [selectEdge, openPropertiesForSelection]
  );

  const onPaneClick = useCallback(() => {
    selectNode(null);
    selectEdge(null);
    if (isConnectMode) setConnectSource(null);
  }, [selectNode, selectEdge, isConnectMode, setConnectSource]);

  // MiniMap navigation handlers: Smoothly center canvas on clicked location or node
  const handleMiniMapClick = useCallback(
    (_event: React.MouseEvent, position: { x: number; y: number }) => {
      setCenter(position.x, position.y, { duration: 400 });
    },
    [setCenter]
  );

  const handleMiniMapNodeClick = useCallback(
    (_event: React.MouseEvent, node: any) => {
      const x = (node.position?.x ?? 0) + (node.measured?.width ?? node.width ?? 100) / 2;
      const y = (node.position?.y ?? 0) + (node.measured?.height ?? node.height ?? 60) / 2;
      setCenter(x, y, { duration: 400 });
      selectNode(node.id);
      openPropertiesForSelection();
    },
    [setCenter, selectNode, openPropertiesForSelection]
  );

  // Keydown global shortcuts (Delete, Ctrl+C, Ctrl+V)
  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (currentCanvasPermission === 'READ_ONLY') {
          showNotification('El lienzo está en modo Solo Lectura. No se pueden eliminar elementos.', 'warning');
          return;
        }
        if (currentCanvasPermission === 'COMMENTS') {
          const active = getActiveGraph();
          const targetIds = selectedNodeIds.length > 0 ? selectedNodeIds : (selectedNodeId ? [selectedNodeId] : []);
          const hasNonSticky = targetIds.some(
            (id) => {
              const n = active.nodes.find((item) => item.id === id);
              return n && n.type !== 'StickyNote';
            }
          );
          if (hasNonSticky || selectedEdgeId) {
            showNotification('En modo Comentarios solo puedes eliminar Notas Adhesivas.', 'warning');
            return;
          }
        }
        deleteSelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        const ok = copySelection();
        if (ok) {
          showNotification(`Copiado al portapapeles (${selectedNodeIds.length || 1} elemento${(selectedNodeIds.length || 1) > 1 ? 's' : ''})`, 'info');
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        if (currentCanvasPermission === 'READ_ONLY') {
          showNotification('El lienzo está en modo Solo Lectura.', 'warning');
          return;
        }
        const ok = pasteSelection();
        if (ok) {
          showNotification('Elementos pegados en el lienzo', 'success');
        }
      }
    },
    [currentCanvasPermission, currentProject?.nodes, deleteSelected, copySelection, pasteSelection, selectedNodeIds, showNotification]
  );

  // Smart Alignment Guides & Magnetic Snapping during node drag
  const onNodeDrag = useCallback(
    (_event: any, node: Node<BpmnNodeData>) => {
      if (!currentProject) return;

      const SNAP_THRESHOLD = 10;
      const GAP_HORIZONTAL = 40;
      const GAP_VERTICAL = 30;

      const activeWidth = (node.measured?.width || node.width || 210) as number;
      const activeHeight = (node.measured?.height || node.height || 120) as number;
      const activeLeft = node.position.x;
      const activeTop = node.position.y;
      const activeCenterX = activeLeft + activeWidth / 2;
      const activeCenterY = activeTop + activeHeight / 2;
      const activeRight = activeLeft + activeWidth;
      const activeBottom = activeTop + activeHeight;

      const guides: AlignmentGuide[] = [];

      // Compare with all other nodes (except self and full-width lanes)
      const otherNodes = currentProject.nodes.filter(
        (n) => n.id !== node.id && n.type !== 'PoolLane'
      );

      for (const other of otherNodes) {
        const oWidth = (other.measured?.width || other.width || 210) as number;
        const oHeight = (other.measured?.height || other.height || 120) as number;
        const oLeft = other.position.x;
        const oTop = other.position.y;
        const oCenterX = oLeft + oWidth / 2;
        const oCenterY = oTop + oHeight / 2;
        const oRight = oLeft + oWidth;
        const oBottom = oTop + oHeight;

        // --- VERTICAL GUIDES (X alignment) ---
        // 1. Center alignment (vertical line across both)
        if (Math.abs(activeCenterX - oCenterX) <= SNAP_THRESHOLD) {
          guides.push({
            id: `v-center-${other.id}`,
            type: 'vertical',
            coordinate: oCenterX,
            start: Math.min(activeTop, oTop),
            end: Math.max(activeBottom, oBottom)
          });
        }
        // 2. Left-to-Left
        else if (Math.abs(activeLeft - oLeft) <= SNAP_THRESHOLD) {
          guides.push({
            id: `v-left-${other.id}`,
            type: 'vertical',
            coordinate: oLeft,
            start: Math.min(activeTop, oTop),
            end: Math.max(activeBottom, oBottom)
          });
        }
        // 3. Right-to-Right
        else if (Math.abs(activeRight - oRight) <= SNAP_THRESHOLD) {
          guides.push({
            id: `v-right-${other.id}`,
            type: 'vertical',
            coordinate: oRight,
            start: Math.min(activeTop, oTop),
            end: Math.max(activeBottom, oBottom)
          });
        }
        // 4. Side-by-side snap (Right of other)
        else if (Math.abs(activeLeft - (oRight + GAP_HORIZONTAL)) <= SNAP_THRESHOLD) {
          guides.push({
            id: `v-gap-r-${other.id}`,
            type: 'vertical',
            coordinate: oRight + GAP_HORIZONTAL,
            start: Math.min(activeTop, oTop),
            end: Math.max(activeBottom, oBottom)
          });
        }
        // 5. Side-by-side snap (Left of other)
        else if (Math.abs(activeRight - (oLeft - GAP_HORIZONTAL)) <= SNAP_THRESHOLD) {
          guides.push({
            id: `v-gap-l-${other.id}`,
            type: 'vertical',
            coordinate: oLeft - GAP_HORIZONTAL,
            start: Math.min(activeTop, oTop),
            end: Math.max(activeBottom, oBottom)
          });
        }

        // --- HORIZONTAL GUIDES (Y alignment) ---
        // 1. Center alignment (horizontal line across both)
        if (Math.abs(activeCenterY - oCenterY) <= SNAP_THRESHOLD) {
          guides.push({
            id: `h-center-${other.id}`,
            type: 'horizontal',
            coordinate: oCenterY,
            start: Math.min(activeLeft, oLeft),
            end: Math.max(activeRight, oRight)
          });
        }
        // 2. Top-to-Top
        else if (Math.abs(activeTop - oTop) <= SNAP_THRESHOLD) {
          guides.push({
            id: `h-top-${other.id}`,
            type: 'horizontal',
            coordinate: oTop,
            start: Math.min(activeLeft, oLeft),
            end: Math.max(activeRight, oRight)
          });
        }
        // 3. Bottom-to-Bottom
        else if (Math.abs(activeBottom - oBottom) <= SNAP_THRESHOLD) {
          guides.push({
            id: `h-bottom-${other.id}`,
            type: 'horizontal',
            coordinate: oBottom,
            start: Math.min(activeLeft, oLeft),
            end: Math.max(activeRight, oRight)
          });
        }
        // 4. Stacked snap (Below other)
        else if (Math.abs(activeTop - (oBottom + GAP_VERTICAL)) <= SNAP_THRESHOLD) {
          guides.push({
            id: `h-gap-b-${other.id}`,
            type: 'horizontal',
            coordinate: oBottom + GAP_VERTICAL,
            start: Math.min(activeLeft, oLeft),
            end: Math.max(activeRight, oRight)
          });
        }
        // 5. Stacked snap (Above other)
        else if (Math.abs(activeBottom - (oTop - GAP_VERTICAL)) <= SNAP_THRESHOLD) {
          guides.push({
            id: `h-gap-t-${other.id}`,
            type: 'horizontal',
            coordinate: oTop - GAP_VERTICAL,
            start: Math.min(activeLeft, oLeft),
            end: Math.max(activeRight, oRight)
          });
        }
      }

      setAlignmentGuides(guides);
    },
    [currentProject]
  );

  const onNodeDragStart = useCallback(() => {
    useProjectStore.getState().pushSnapshot('Mover elemento');
  }, []);

  const onNodeDragStop = useCallback(() => {
    setAlignmentGuides([]);
  }, []);

  const activeGraph = React.useMemo(() => {
    return getGraphForPath(currentProject, subProcessPath);
  }, [currentProject, subProcessPath]);

  // Encuadre inteligente al abrir proyecto o cambiar de nivel (PST-057 / PST-207 · 1.3):
  // - Zoom mínimo 0.6 descontando el espacio ocupado por paneles abiertos;
  // - Si el diagrama completo no entra a >= 0.6, encuadra el Evento de Inicio (o primer nodo).
  useEffect(() => {
    const projId = currentProject?.documentControl?.documentCode || currentProject?.fileName || 'default';
    const subPathStr =
      subProcessPath && subProcessPath.length > 0
        ? subProcessPath.map((p) => p.id).join('->')
        : 'root';
    const currentFullKey = `${projId}:${subPathStr}`;
    const wasFullKey = prevSubProcessPathRef.current;
    prevSubProcessPathRef.current = currentFullKey;

    if (wasFullKey === currentFullKey) {
      return;
    }

    const timer = setTimeout(() => {
      const canvasState = useCanvasStore.getState();
      // Si viene un enfoque pendiente (ej. «Corregir» del Auditor o volver de subproceso), lo resuelve el efecto dedicado
      if (canvasState.pendingFocusNodeId) {
        return;
      }

      const currentProj = useProjectStore.getState().currentProject;
      const graph = getGraphForPath(currentProj, canvasState.subProcessPath);
      const allNodes = graph?.nodes || [];
      const processNodes = allNodes.filter((n) => n.type !== 'PoolLane');
      const targetNodes = processNodes.length > 0 ? processNodes : allNodes;
      if (targetNodes.length === 0) return;

      const measuredSizes = canvasState.measuredNodeSizes;
      const toBox = (n: Node<BpmnNodeData>) => {
        const size = estimateNodeSize(n, measuredSizes);
        return { x: n.position.x, y: n.position.y, width: size.width, height: size.height };
      };
      const nodeBoxes = targetNodes.map(toBox);
      const startNodes = processNodes
        .filter((n) => n.type === 'StartEvent')
        .sort((a, b) => a.position.x - b.position.x);
      const startNode =
        startNodes[0] ||
        processNodes.slice().sort((a, b) => a.position.x - b.position.x)[0] ||
        targetNodes[0];

      const wrapperRect = reactFlowWrapper.current?.getBoundingClientRect();
      const canvasRect =
        wrapperRect && wrapperRect.width > 0 && wrapperRect.height > 0
          ? { left: wrapperRect.left, top: wrapperRect.top, right: wrapperRect.right, bottom: wrapperRect.bottom }
          : { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };

      const bottomObs = Array.from(document.querySelectorAll('[data-canvas-obstruction="bottom"]')).map(
        (el) => el.getBoundingClientRect().top
      );
      const rightObs = Array.from(document.querySelectorAll('[data-canvas-obstruction="right"]')).map(
        (el) => el.getBoundingClientRect().left
      );

      const nextViewport = computeProjectOpenViewport({
        nodeBoxes,
        startNodeBox: startNode ? toBox(startNode) : null,
        canvasRect,
        obstructions: { bottomTops: bottomObs, rightLefts: rightObs },
        minReadableZoom: 0.6,
        maxZoom: 1,
        padding: 0.1
      });

      setViewport({ x: nextViewport.x, y: nextViewport.y, zoom: nextViewport.zoom }, { duration: 350 });
    }, 80);

    return () => clearTimeout(timer);
  }, [subProcessPath, currentProject?.documentControl?.documentCode, currentProject?.fileName, setViewport]);

  // Enfoque directo sobre un nodo (retorno desde subproceso PST-058 o botón «Corregir» del Auditor PST-207 · 1.4)
  useEffect(() => {
    if (!pendingFocusNodeId) return;
    const targetId = pendingFocusNodeId;
    const requestedZoom = pendingFocusZoom;

    const timer = setTimeout(() => {
      const state = useCanvasStore.getState();
      const currentProj = useProjectStore.getState().currentProject;
      const graph = getGraphForPath(currentProj, state.subProcessPath);
      const focusNode = (graph?.nodes || []).find((n) => n.id === targetId);
      setPendingFocusNodeId(null, null);
      if (!focusNode) return;

      const size = estimateNodeSize(focusNode, state.measuredNodeSizes);
      const currentZoom = getViewport().zoom || 1;
      const effectiveZoom = requestedZoom ? Math.max(currentZoom, requestedZoom) : currentZoom;
      const rawCenter = {
        x: focusNode.position.x + size.width / 2,
        y: focusNode.position.y + size.height / 2
      };
      const targetCenter = getFocusCenterWithPanelOpen(rawCenter, effectiveZoom);
      setCenter(targetCenter.x, targetCenter.y, { zoom: effectiveZoom, duration: 400 });
      selectNode(focusNode.id);
    }, 90);

    return () => clearTimeout(timer);
  }, [pendingFocusNodeId, pendingFocusZoom, subProcessPath, setPendingFocusNodeId, getViewport, setCenter, selectNode]);

  // U1 / PST-207: al agregar una figura, esperar medición real DOM + panel derecho abierto,
  // validar contención dentro del carril y desplazar conservando el zoom actual (mismo patrón que «Corregir»).
  useEffect(() => {
    if (!lastCreatedNodeId) return;
    const targetId = lastCreatedNodeId;
    let cancelled = false;
    let timerId: number | null = null;
    let rafId: number | null = null;
    let attempts = 0;

    const runRevealWhenReady = () => {
      if (cancelled) return;
      attempts += 1;

      const canvasState = useCanvasStore.getState();
      const projectState = useProjectStore.getState();
      const graph = getGraphForPath(projectState.currentProject, canvasState.subProcessPath);
      const createdNode = (graph?.nodes || []).find((n) => n.id === targetId);
      if (!createdNode || !reactFlowWrapper.current) {
        if (canvasState.lastCreatedNodeId === targetId) canvasState.clearLastCreatedNodeId();
        return;
      }

      const internal = getInternalNode(targetId);
      const nodeEl = reactFlowWrapper.current.querySelector(`[data-id="${targetId}"]`) as HTMLElement | null;
      const measuredW = internal?.measured?.width ?? createdNode.measured?.width;
      const measuredH = internal?.measured?.height ?? createdNode.measured?.height;
      const isMeasured = Boolean(nodeEl && measuredW && measuredW > 0 && measuredH && measuredH > 0);

      const uiState = useUiStore.getState();
      const expectsRightPanel = createdNode.type !== 'PoolLane' && uiState.isPropertiesPanelOpen;
      const mode = getLayoutMode();
      const canvasRectNow = getCanvasScreenRect();
      const rightPanelReady =
        !expectsRightPanel ||
        (mode === 'desktop'
          ? canvasRectNow.right < window.innerWidth - 100
          : Boolean(document.querySelector('[data-canvas-obstruction]')));

      if ((!isMeasured || !rightPanelReady) && attempts < 14) {
        timerId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(runRevealWhenReady);
        }, 25);
        return;
      }

      if (canvasState.lastCreatedNodeId === targetId) {
        canvasState.clearLastCreatedNodeId();
      }

      const size = estimateNodeSize(
        measuredW && measuredH
          ? { ...createdNode, measured: { width: measuredW, height: measuredH } }
          : createdNode,
        canvasState.measuredNodeSizes
      );
      const extraBottom = getNodeBottomClearance(createdNode.type);

      // Si al medirse en DOM el nodo (ej. SubProcess [+] o ancho real) rebasó el borde del carril padre, ajustar carril sin paso extra en Undo
      let revealX = createdNode.position.x;
      let revealY = createdNode.position.y;
      if (createdNode.type !== 'PoolLane' && createdNode.data?.laneId) {
        const laneNode = (graph?.nodes || []).find(
          (n) => n.type === 'PoolLane' && (n.data?.laneId === createdNode.data.laneId || n.id === createdNode.data.laneId)
        );
        if (laneNode) {
          const laneX = laneNode.position?.x ?? 0;
          const laneY = laneNode.position?.y ?? 0;
          const laneW = Number(laneNode.style?.width ?? laneNode.measured?.width ?? laneNode.width ?? 2200);
          const laneH = Number(laneNode.style?.height ?? laneNode.measured?.height ?? laneNode.height ?? 250);
          const neededW = Math.ceil(revealX + size.width + 20 - laneX);
          const neededH = Math.ceil(revealY + size.height + extraBottom + 12 - laneY);
          if (neededW > laneW || neededH > laneH) {
            const patchedNodes = (graph?.nodes || []).map((n) =>
              n.id === laneNode.id
                ? {
                    ...n,
                    style: {
                      ...n.style,
                      width: Math.max(laneW, neededW),
                      height: Math.max(laneH, neededH)
                    }
                  }
                : n
            );
            canvasState.setActiveGraph(patchedNodes, graph?.edges || []);
          }
        }
      }

      if (canvasRectNow.right - canvasRectNow.left <= 0 || canvasRectNow.bottom - canvasRectNow.top <= 0) {
        return;
      }

      const vp = getViewport();
      const panViewport = computeViewportPanToRevealBox({
        box: {
          x: revealX,
          y: revealY,
          width: size.width,
          height: size.height + extraBottom
        },
        canvasRect: canvasRectNow,
        viewport: vp,
        overlays: readCanvasUiOverlays(),
        paddingPx: 20
      });

      if (panViewport) {
        setViewport(panViewport, { duration: 200 });
      }
    };

    timerId = window.setTimeout(() => {
      rafId = window.requestAnimationFrame(runRevealWhenReady);
    }, 30);

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [lastCreatedNodeId, getInternalNode, getViewport, setViewport]);

  // Stable hierarchical sorting so sections/lanes are rendered in background (first in array),
  // and tasks, gateways, and events are rendered on top (foreground).
  // Dynamically set draggable to false if the canvas is locked, in read-only mode, or restricted to comments.
  const hierarchicalNodes = React.useMemo(() => {
    if (!activeGraph?.nodes) return [];
    const isReadOnly = currentCanvasPermission === 'READ_ONLY';
    const isComments = currentCanvasPermission === 'COMMENTS';

    return sortNodesByHierarchy(
      activeGraph.nodes.map((node) => {
        let canDrag = !isCanvasLocked && !node.data?.isLocked;
        if (isReadOnly) {
          canDrag = false;
        } else if (isComments) {
          canDrag = canDrag && node.type === 'StickyNote';
        }
        const isConnectSource = isConnectMode && node.id === connectSourceId;
        const est = estimateNodeSize(node);
        return {
          ...node,
          initialWidth: node.width ?? (node.style?.width as number | undefined) ?? est.width,
          initialHeight: node.height ?? (node.style?.height as number | undefined) ?? est.height,
          selected: selectedNodeIds.includes(node.id),
          draggable: canDrag,
          // Resalta el origen elegido en el modo "Conectar" (PST-120)
          ...(isConnectSource ? { className: [node.className, 'ps-connect-source'].filter(Boolean).join(' ') } : {})
        };
      })
    );
  }, [activeGraph?.nodes, selectedNodeIds, isCanvasLocked, currentCanvasPermission, isConnectMode, connectSourceId]);

  const flowEdges = React.useMemo(() => {
    if (!activeGraph?.edges) return [];
    return activeGraph.edges.map((edge) => ({
      ...edge,
      selected: edge.id === selectedEdgeId,
    }));
  }, [activeGraph?.edges, selectedEdgeId]);

  if (!currentProject) {
    return (
      <EmptyProjectState
        icon={GitGraph}
        title="Todavía no hay ningún proyecto abierto"
        description="Elegí un proceso existente desde el panel o creá uno nuevo para comenzar a modelar en el lienzo BPMN."
      />
    );
  }

  const isReadOnly = currentCanvasPermission === 'READ_ONLY';
  const isComments = currentCanvasPermission === 'COMMENTS';

  return (
    <div
      ref={reactFlowWrapper}
      style={{ backgroundColor: activeColors.canvasBg }}
      className="flex-1 h-full relative transition-colors outline-none"
      onKeyDown={onKeyDown}
      tabIndex={0}
    >
      {/* Concurrency Soft-Lock Warning Banner */}
      {concurrencyConflictNotice && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-amber-500/95 text-slate-950 font-semibold text-xs px-4 py-2.5 rounded-xl shadow-2xl flex items-center space-x-2 border border-amber-300 backdrop-blur-md animate-in fade-in slide-in-from-top-2">
          <span>{concurrencyConflictNotice}</span>
          <button
            onClick={dismissConcurrencyNotice}
            className="ml-2 hover:bg-black/10 px-2 py-0.5 rounded text-[11px] font-bold"
          >
            Entendido
          </button>
        </div>
      )}

      {/* Permission Mode Pill Indicator */}
      {!concurrencyConflictNotice && isReadOnly && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-30 bg-sky-600/90 text-white text-[11px] font-semibold px-3 py-1 rounded-full shadow-lg border border-sky-400/40 backdrop-blur-md flex items-center space-x-1.5 pointer-events-none">
          <span>
            {currentProject.documentControl.status === 'APPROVED' || currentProject.documentControl.status === 'EFFECTIVE'
              ? `🔒 Proceso v${currentProject.documentControl.version} ${
                  currentProject.documentControl.status === 'EFFECTIVE' ? 'Vigente' : 'Aprobado'
                } (Solo Lectura — Creá una nueva revisión desde el Manual para editar)`
              : currentProject.isFrozenVersion
              ? `🔒 Versión v${currentProject.documentControl.version} congelada (Solo Lectura)`
              : '👁️ Modo Solo Lectura (Inspección y Exportación)'}
          </span>
        </div>
      )}
      {!concurrencyConflictNotice && isComments && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-30 bg-amber-600/90 text-white text-[11px] font-semibold px-3 py-1 rounded-full shadow-lg border border-amber-400/40 backdrop-blur-md flex items-center space-x-1.5 pointer-events-none">
          <span>💬 Modo Comentarios (Solo Inserción de Notas Adhesivas)</span>
        </div>
      )}

      {/* Modo "Conectar" (PST-120): instrucción visible + cancelar */}
      {isConnectMode && (
        <div
          role="status"
          className="absolute top-[4.5rem] [@media(max-height:520px)]:top-auto [@media(max-height:520px)]:bottom-3 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100%-7.5rem)] flex items-center gap-2 pl-4 pr-1 py-1 rounded-2xl bg-indigo-600 text-white shadow-2xl border border-indigo-400/50"
        >
          <span className="text-sm font-semibold leading-tight">
            {connectSourceId ? 'Tocá el nodo destino' : 'Tocá el nodo de origen'}
          </span>
          <button
            type="button"
            onClick={() => setConnectMode(false)}
            className="h-11 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-sm font-bold shrink-0"
          >
            Listo
          </button>
        </div>
      )}

      {/* Floating Action for Multiple Selection: Comprimir en Subproceso (PST-100) */}
      {selectedNodeIds.length > 1 && !isReadOnly && !isComments && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 bg-slate-900/95 border border-indigo-500/50 shadow-2xl backdrop-blur-md px-3.5 py-2 rounded-xl flex items-center space-x-3 text-xs font-semibold animate-in fade-in slide-in-from-top-2 duration-200">
          <span className="text-indigo-300 font-mono text-[11px]">
            {selectedNodeIds.length} elementos seleccionados
          </span>
          <div className="w-[1px] h-4 bg-indigo-500/30" />
          <button
            type="button"
            onClick={() => setCompressModalOpen(true)}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Comprimir en subproceso</span>
          </button>
        </div>
      )}

      <ReactFlow
        nodes={hierarchicalNodes}
        edges={flowEdges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={handleConnect}
        onReconnect={handleReconnect}
        edgesReconnectable={!isCanvasLocked && !isReadOnly && !isComments}
        reconnectRadius={20}
        onNodeClick={onNodeClick}
        onNodeDoubleClick={handleNodeDoubleClick}
        onEdgeClick={onEdgeClick}
        onPaneClick={onPaneClick}
        onNodeDragStart={onNodeDragStart}
        onNodeDrag={onNodeDrag}
        onNodeDragStop={onNodeDragStop}
        onDragOver={onDragOver}
        onDrop={onDrop}
        nodeTypes={NODE_TYPES}
        edgeTypes={EDGE_TYPES}
        selectionMode={SelectionMode.Partial}
        multiSelectionKeyCode={['Shift']}
        nodesDraggable={!isCanvasLocked && !isReadOnly}
        nodesConnectable={!isCanvasLocked && !isReadOnly && !isComments}
        deleteKeyCode={isReadOnly ? null : (isComments ? null : ['Backspace', 'Delete'])}
        elementsSelectable={true}
        panOnDrag={true}
        panOnScroll={true}
        panOnScrollMode={PanOnScrollMode.Free}
        zoomOnScroll={false}
        zoomActivationKeyCode="Control"
        zoomOnPinch={true}
        // Táctil (PST-120): pellizco = zoom, dos dedos = paneo, un dedo en el fondo = paneo.
        // El doble toque no hace zoom en pantallas chicas (choca con abrir subprocesos).
        zoomOnDoubleClick={!isCompact}
        connectionRadius={isCoarsePointer ? 40 : 20}
        preventScrolling={true}
        defaultViewport={{ x: 40, y: 40, zoom: 0.75 }}
        minZoom={0.1}
        maxZoom={2.5}
        style={{ backgroundColor: activeColors.canvasBg }}
        defaultEdgeOptions={{
          type: 'sequenceFlow',
          animated: false,
        }}
      >
        <AlignmentGuidesOverlay guides={alignmentGuides} />
        <PrintFrameOverlay />
        <NewerVersionBanner />
        <SubProcessBreadcrumbs />
        <QuickAddNodeToolbar />
        <Controls
          fitViewOptions={{ padding: 0.1 }}
          className="!bg-theme-surface !border-theme-border !text-theme-text fill-current shadow-lg"
        />
        {/* Por debajo de escritorio el minimapa se oculta por defecto y se muestra desde la barra (PST-120) */}
        {(!isCompact || isMinimapVisible) && (
          <MiniMap
            style={isCompact ? { width: 140, height: 100 } : undefined}
            pannable={true}
            zoomable={true}
            onClick={handleMiniMapClick}
            onNodeClick={handleMiniMapNodeClick}
            bgColor={activeColors.isDark ? '#0F172A' : '#F8FAFC'}
            nodeComponent={CustomMiniMapNode}
            nodeColor={(node) => {
              // 1. Jerarquía base: Carril / Sección (Fondo traslúcido suave con borde distintivo para no tapar los elementos de encima)
              if (node.type === 'PoolLane') {
                const laneColor = (node.data as any)?.customBorderColor || '#38BDF8';
                return hexToRgba(laneColor, 18);
              }
              // 2. Eventos Iniciales y Calidad (Verde Esmeralda)
              if (node.type === 'StartEvent') return '#10B981';
              if (node.type === 'QualityCheckpointEvent') return '#059669';

              // 3. Eventos Finales (Rojo Carmesí)
              if (node.type === 'EndEvent') return '#EF4444';

              // 4. Compuertas y Decisiones (Ámbar / Dorado)
              if (node.type === 'ExclusiveGateway' || node.type === 'ParallelGateway') return '#F59E0B';

              // 5. Eventos Temporizadores (Naranja Cálido)
              if (node.type === 'TimerBoundaryEvent') return '#F97316';

              // 6. Subprocesos (Púrpura / Violeta)
              if (node.type === 'SubProcess') return '#A855F7';

              // 7. Tareas por tipo
              if (node.type === 'UserTask') return '#38BDF8';     // Azul Cielo (Usuario)
              if (node.type === 'ServiceTask') return '#06B6D4';  // Cian (Sistema/Servicio)
              if (node.type === 'ManualTask') return '#F59E0B';   // Ámbar (Manual)

              return '#3B82F6';
            }}
            nodeStrokeColor={(node) => {
              if (node.type === 'PoolLane') {
                return (node.data as any)?.customBorderColor || '#38BDF8';
              }
              if (node.type === 'StartEvent' || node.type === 'QualityCheckpointEvent') return '#047857';
              if (node.type === 'EndEvent') return '#B91C1C';
              if (node.type === 'ExclusiveGateway' || node.type === 'ParallelGateway' || node.type === 'ManualTask') return '#B45309';
              if (node.type === 'TimerBoundaryEvent') return '#C2410C';
              if (node.type === 'SubProcess') return '#7E22CE';
              if (node.type === 'ServiceTask') return '#0891B2';
              return '#0284C7';
            }}
            nodeStrokeWidth={1.5}
            nodeBorderRadius={4}
            className="!bg-theme-surface/90 !border-theme-border !rounded-xl shadow-2xl backdrop-blur-md cursor-pointer"
            maskColor={activeColors.isDark ? 'rgba(15, 23, 42, 0.70)' : 'rgba(241, 245, 249, 0.70)'}
            maskStrokeColor={activeColors.accent}
            maskStrokeWidth={1.5}
          />
        )}
        <Background
          variant={BackgroundVariant.Dots}
          gap={24}
          size={1.5}
          color={activeColors.dotGridColor}
          bgColor={activeColors.canvasBg}
          style={{ backgroundColor: activeColors.canvasBg }}
        />
      </ReactFlow>
    </div>
  );
};

export const ProcessCanvas: React.FC = () => {
  return <ProcessCanvasInternal />;
};
