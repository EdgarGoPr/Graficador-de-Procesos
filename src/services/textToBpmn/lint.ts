/**
 * Validación del diagrama generado (PST-124) y ediciones de la vista previa.
 * Todo trabaja sobre el diagrama intermedio (DraftDiagram) y devuelve copias.
 */
import type { DraftDiagram, DraftWarning } from './flow';
import { sameRole } from './roles';

export type LintCode =
  | 'START_MISSING'
  | 'START_MULTIPLE'
  | 'END_UNREACHABLE'
  | 'ORPHAN_NODE'
  | 'XOR_FEW_OUTPUTS'
  | 'XOR_UNLABELED'
  | 'LANE_REMOVED'
  | 'LANES_MERGED';

export interface LintResult {
  draft: DraftDiagram;
  /** Problemas estructurales y correcciones aplicadas. */
  warnings: DraftWarning[];
}

const isSplit = (draft: DraftDiagram, id: string) => draft.edges.filter((e) => e.source === id).length >= 2;
const nameOf = (draft: DraftDiagram, id: string) => {
  const n = draft.nodes.find((x) => x.id === id);
  return n?.title || (n?.type.includes('Gateway') ? 'Unión de ramas' : id);
};

/** Fusiona carriles equivalentes (alias), quita los vacíos y valida la topología. */
export function lintDraft(input: DraftDiagram): LintResult {
  const warnings: DraftWarning[] = [];
  let draft: DraftDiagram = {
    ...input,
    lanes: input.lanes.map((l) => ({ ...l })),
    nodes: input.nodes.map((n) => ({ ...n })),
    edges: input.edges.map((e) => ({ ...e }))
  };

  // 1. Carriles duplicados por alias → se fusionan en el primero
  for (let i = 0; i < draft.lanes.length; i++) {
    for (let j = i + 1; j < draft.lanes.length; j++) {
      if (sameRole(draft.lanes[i].name, draft.lanes[j].name)) {
        warnings.push({
          code: 'LANES_MERGED',
          message: `Se fusionó el carril "${draft.lanes[j].name}" con "${draft.lanes[i].name}" (mismo rol).`
        });
        draft = mergeLanes(draft, draft.lanes[j].key, draft.lanes[i].key);
        j--;
      }
    }
  }

  // 2. Carriles sin elementos → se quitan
  const used = new Set(draft.nodes.map((n) => n.laneKey));
  const empty = draft.lanes.filter((l) => !used.has(l.key));
  if (empty.length > 0 && empty.length < draft.lanes.length) {
    empty.forEach((l) => warnings.push({ code: 'LANE_REMOVED', message: `Se quitó el carril "${l.name}" porque no tiene tareas.` }));
    draft = { ...draft, lanes: draft.lanes.filter((l) => used.has(l.key)) };
  }

  // 3. Un único inicio
  const starts = draft.nodes.filter((n) => n.type === 'StartEvent');
  if (starts.length === 0) warnings.push({ code: 'START_MISSING', message: 'El diagrama no tiene evento de inicio.' });
  if (starts.length > 1) warnings.push({ code: 'START_MULTIPLE', message: `El diagrama tiene ${starts.length} eventos de inicio; debería tener uno.` });

  // 4. Huérfanos
  draft.nodes.forEach((n) => {
    const linked = draft.edges.some((e) => e.source === n.id || e.target === n.id);
    if (!linked && draft.nodes.length > 1) {
      warnings.push({ code: 'ORPHAN_NODE', message: `"${nameOf(draft, n.id)}" no está conectado al flujo.`, nodeId: n.id, stepNumber: n.stepNumber });
    }
  });

  // 5. Cada elemento llega a un fin (recorrido inverso desde los fines, contempla bucles)
  const reaches = new Set(draft.nodes.filter((n) => n.type === 'EndEvent').map((n) => n.id));
  let grew = true;
  while (grew) {
    grew = false;
    draft.edges.forEach((e) => {
      if (reaches.has(e.target) && !reaches.has(e.source)) {
        reaches.add(e.source);
        grew = true;
      }
    });
  }
  draft.nodes.forEach((n) => {
    const linked = draft.edges.some((e) => e.source === n.id || e.target === n.id);
    if (linked && !reaches.has(n.id)) {
      warnings.push({
        code: 'END_UNREACHABLE',
        message: `Desde "${nameOf(draft, n.id)}" no se llega a ningún fin (¿bucle sin salida o rama sin cierre?).`,
        nodeId: n.id,
        stepNumber: n.stepNumber
      });
    }
  });

  // 6. Decisiones XOR: ≥ 2 salidas y todas etiquetadas
  draft.nodes
    .filter((n) => n.type === 'ExclusiveGateway')
    .forEach((n) => {
      const out = draft.edges.filter((e) => e.source === n.id);
      const incoming = draft.edges.filter((e) => e.target === n.id).length;
      if (out.length < 2 && incoming <= 1) {
        warnings.push({ code: 'XOR_FEW_OUTPUTS', message: `La decisión "${nameOf(draft, n.id)}" tiene menos de 2 salidas.`, nodeId: n.id, stepNumber: n.stepNumber });
      } else if (isSplit(draft, n.id) && out.some((e) => !e.label)) {
        warnings.push({ code: 'XOR_UNLABELED', message: `La decisión "${nameOf(draft, n.id)}" tiene salidas sin etiqueta.`, nodeId: n.id, stepNumber: n.stepNumber });
      }
    });

  return { draft, warnings };
}

// ---------------------------------------------------------------------------
// Ediciones de la vista previa
// ---------------------------------------------------------------------------

export function renameLane(draft: DraftDiagram, laneKey: string, name: string): DraftDiagram {
  const clean = name.trim();
  if (!clean) return draft;
  return { ...draft, lanes: draft.lanes.map((l) => (l.key === laneKey ? { ...l, name: clean, catalog: undefined } : l)) };
}

export function mergeLanes(draft: DraftDiagram, fromKey: string, intoKey: string): DraftDiagram {
  if (fromKey === intoKey || !draft.lanes.some((l) => l.key === intoKey)) return draft;
  return {
    ...draft,
    lanes: draft.lanes.filter((l) => l.key !== fromKey),
    nodes: draft.nodes.map((n) => (n.laneKey === fromKey ? { ...n, laneKey: intoKey } : n))
  };
}

export function setNodeLane(draft: DraftDiagram, nodeId: string, laneKey: string): DraftDiagram {
  if (!draft.lanes.some((l) => l.key === laneKey)) return draft;
  return {
    ...draft,
    nodes: draft.nodes.map((n) => (n.id === nodeId ? { ...n, laneKey, laneInferred: false } : n)),
    // Si el usuario asignó el carril, el aviso de rol inferido de ese paso ya no aplica.
    warnings: draft.warnings.filter((w) => !(w.code === 'ROLE_INFERRED' && w.nodeId === nodeId))
  };
}

/** Renombra el título de un paso en la vista previa (C7). */
export function renameDraftNodeTitle(draft: DraftDiagram, nodeId: string, newTitle: string): DraftDiagram {
  const clean = newTitle.trim();
  const target = draft.nodes.find((n) => n.id === nodeId);
  if (!target) return draft;
  if (!clean && !target.type.includes('Gateway')) return draft;
  return {
    ...draft,
    nodes: draft.nodes.map((n) => (n.id === nodeId ? { ...n, title: clean } : n))
  };
}

/**
 * Quita un paso en la vista previa manteniendo la continuidad del flujo:
 * conecta todas las aristas entrantes hacia cada arista saliente y limpia duplicados (C7).
 */
export function removeDraftStep(draft: DraftDiagram, nodeId: string): DraftDiagram {
  const target = draft.nodes.find((n) => n.id === nodeId);
  if (!target) return draft;

  const incoming = draft.edges.filter((e) => e.target === nodeId);
  const outgoing = draft.edges.filter((e) => e.source === nodeId);
  const remainingEdges = draft.edges.filter((e) => e.source !== nodeId && e.target !== nodeId);

  const edgeKey = (e: { source: string; target: string; label?: string }) =>
    `${e.source}->${e.target}::${e.label || ''}`;
  const seen = new Set(remainingEdges.map(edgeKey));

  const bridged = [...remainingEdges];
  for (const eIn of incoming) {
    for (const eOut of outgoing) {
      if (eIn.source === eOut.target) continue;
      const nextEdge = {
        source: eIn.source,
        target: eOut.target,
        label: eIn.label || eOut.label,
        isLoop: Boolean(eIn.isLoop || eOut.isLoop)
      };
      const k = edgeKey(nextEdge);
      if (!seen.has(k)) {
        seen.add(k);
        bridged.push(nextEdge);
      }
    }
  }

  return {
    ...draft,
    nodes: draft.nodes.filter((n) => n.id !== nodeId),
    edges: bridged,
    warnings: draft.warnings.filter((w) => w.nodeId !== nodeId)
  };
}
