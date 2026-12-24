export interface NodePropertyVisibility {
  isPoolLane: boolean;
  isGateway: boolean;
  isTerminalEvent: boolean;
  showPresentation: boolean;
  showLaneAssignment: boolean;
  showLaneOwnFields: boolean;
  showActivityMetadata: boolean;
  showTool: boolean;
  showResponsible: boolean;
  showLegalFramework: boolean;
  showWebLink: boolean;
  showSla: boolean;
  showWorkTime: boolean;
  showSipoc: boolean;
  showRisks: boolean;
}

/**
 * Determina qué bloques de la pestaña "Contenido & Datos" se muestran según el tipo de nodo (U6).
 * Para `PoolLane` (Carril) muestra únicamente los datos propios del carril sin borrar datos
 * previamente guardados, manteniendo intacta la visibilidad de tareas, controles, subprocesos,
 * compuertas y eventos.
 */
export function getNodePropertyVisibility(nodeType?: string | null): NodePropertyVisibility {
  const type = String(nodeType || '');
  const isPoolLane = type === 'PoolLane';
  const isGateway = type.includes('Gateway');
  const isStartEvent = type === 'StartEvent';
  const isEndEvent = type === 'EndEvent';
  const isTerminalEvent = isStartEvent || isEndEvent;

  if (isPoolLane) {
    return {
      isPoolLane: true,
      isGateway: false,
      isTerminalEvent: false,
      showPresentation: false,
      showLaneAssignment: false,
      showLaneOwnFields: true,
      showActivityMetadata: false,
      showTool: true,
      showResponsible: false,
      showLegalFramework: false,
      showWebLink: false,
      showSla: false,
      showWorkTime: false,
      showSipoc: false,
      showRisks: false
    };
  }

  return {
    isPoolLane: false,
    isGateway,
    isTerminalEvent,
    showPresentation: true,
    showLaneAssignment: true,
    showLaneOwnFields: false,
    showActivityMetadata: true,
    showTool: !isTerminalEvent,
    showResponsible: true,
    showLegalFramework: !isTerminalEvent,
    showWebLink: !isTerminalEvent,
    showSla: !isGateway && !isTerminalEvent,
    showWorkTime: !isGateway && !isTerminalEvent,
    showSipoc: !isGateway && !isTerminalEvent,
    showRisks: !isTerminalEvent
  };
}
