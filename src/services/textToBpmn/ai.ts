/**
 * Modo IA opcional del generador "Texto a BPMN" (PST-126).
 *
 * Gemini (a través del servidor, /api/ai/generate) devuelve un JSON con esquema estricto.
 * La respuesta se valida a mano y se convierte al mismo diagrama intermedio que usa el
 * analizador local, así pasa por la misma validación y la misma vista previa.
 * Ante cualquier error (sin servicio, tiempo agotado, JSON inválido o diagrama incoherente)
 * se devuelve { error } y el modal usa el analizador local.
 */
import type { BpmnNodeType, IsoDuration } from '../../types/process';
import { ApiError } from '../apiClient';
import { GEMINI_MAX_OUTPUT_TOKENS, callGemini, extractGeminiText, parseJsonObject } from '../aiRecommendationService';
import { PREFIX, type DraftDiagram, type DraftEdge, type DraftLane, type DraftNode, type DraftWarning } from './flow';
import { lintDraft } from './lint';
import { findInCatalog, sameRole, type RoleCatalogEntry } from './roles';
import { MAX_TITLE_CHARS } from './action';

/** Bandera de la función. El interruptor del modal además exige el servicio de IA configurado y arranca apagado. */
export const TEXT_TO_BPMN_AI_ENABLED = true;

export const AI_TIMEOUT_MS = 25000;
const MAX_INPUT_CHARS = 12000;
const MAX_NODES = 300;

const ALLOWED_TYPES: BpmnNodeType[] = [
  'StartEvent',
  'EndEvent',
  'UserTask',
  'ServiceTask',
  'ManualTask',
  'ExclusiveGateway',
  'ParallelGateway',
  'QualityCheckpointEvent',
  'TimerBoundaryEvent',
  'SubProcess'
];
const TITLED_TYPES = new Set<string>(['UserTask', 'ServiceTask', 'ManualTask', 'QualityCheckpointEvent', 'SubProcess', 'EndEvent']);
const SLA_UNITS = ['HOURS', 'BUSINESS_DAYS', 'CALENDAR_DAYS'] as const;

/** Esquema de respuesta (subconjunto OpenAPI que acepta Gemini). */
export const AI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    lanes: {
      type: 'ARRAY',
      items: { type: 'OBJECT', properties: { name: { type: 'STRING' } }, required: ['name'] }
    },
    nodes: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          type: { type: 'STRING', enum: ALLOWED_TYPES },
          title: { type: 'STRING' },
          lane: { type: 'STRING' },
          step: { type: 'INTEGER' },
          source: { type: 'STRING', nullable: true },
          slaValue: { type: 'NUMBER', nullable: true },
          slaUnit: { type: 'STRING', enum: [...SLA_UNITS], nullable: true },
          tool: { type: 'STRING', nullable: true }
        },
        required: ['id', 'type', 'title', 'lane', 'step']
      }
    },
    edges: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { from: { type: 'STRING' }, to: { type: 'STRING' }, label: { type: 'STRING', nullable: true } },
        required: ['from', 'to']
      }
    }
  },
  required: ['lanes', 'nodes', 'edges']
} as const;

function buildPrompt(text: string, catalog: RoleCatalogEntry[]): string {
  const known = catalog
    .filter((r) => r.isActive !== false)
    .map((r) => r.organizationUnit || r.name)
    .filter(Boolean)
    .slice(0, 40);
  return `Sos un analista experto en BPMN 2.0. Convertí la descripción de un procedimiento (en español) en un diagrama BPMN.

Reglas:
- "lanes": un carril por rol o área que ejecuta tareas, con el nombre tal como aparece en el texto. No inventes roles. No uses como carril conectores, verbos ni palabras sueltas ("Luego", "En", "Fin").${known.length ? `\n- Si un rol coincide con uno de estos nombres del catálogo, usá ese nombre exacto: ${known.join('; ')}.` : ''}
- "nodes": exactamente un StartEvent al comienzo y al menos un EndEvent. Cada nodo tiene un "id" único corto (n1, n2…), "lane" con el nombre exacto de un carril y "step" con el número de paso del texto (1 si no hay numeración).
- Títulos de tareas: verbo en infinitivo + objeto, máximo 8 palabras, sin el rol ("Emitir dictamen", "Registrar factura en SAP"). Los EndEvent se nombran con el resultado ("Compra rechazada"). Las decisiones (ExclusiveGateway) se titulan como pregunta afirmativa ("¿Documentación completa?"). Las compuertas de unión llevan título vacío.
- Tipos: ServiceTask si la hace un sistema en forma automática; ManualTask si es una acción física; QualityCheckpointEvent si controla, verifica o inspecciona; TimerBoundaryEvent si se espera un plazo; SubProcess si el texto lo indica; UserTask en los demás casos.
- Decisiones: ExclusiveGateway con 2 o más salidas, cada una con "label" ("Sí"/"No" o el valor de la condición). Si las ramas vuelven a juntarse, usá una ExclusiveGateway de unión.
- Paralelo: ParallelGateway de división y otra de unión cuando dos o más tareas ocurren a la vez.
- Bucles ("vuelve al paso N"): una conexión hacia la tarea de ese paso.
- Desde cada nodo se debe poder llegar a un EndEvent. No dejes nodos sin conexión.
- "slaValue" y "slaUnit" (HOURS, BUSINESS_DAYS, CALENDAR_DAYS) solo si el texto nombra un plazo; "tool" solo si nombra una herramienta o sistema (SAP, GDE, Excel…). "source": la frase del texto de la que sale el nodo.

Texto del procedimiento:
"""
${text.slice(0, MAX_INPUT_CHARS)}
"""`;
}

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/**
 * Valida la respuesta de la IA y la convierte al diagrama intermedio.
 * Rechaza (devuelve { error }) si falta la estructura, hay tipos o referencias inválidas,
 * no hay inicio o fin, o algún elemento queda suelto o sin llegar a un fin.
 */
export function aiJsonToDraft(raw: unknown, catalog: RoleCatalogEntry[] = []): { draft: DraftDiagram } | { error: string } {
  const json = raw as Record<string, unknown>;
  if (!json || typeof json !== 'object' || !Array.isArray(json.lanes) || !Array.isArray(json.nodes) || !Array.isArray(json.edges)) {
    return { error: 'la respuesta no tiene carriles, nodos y conexiones' };
  }
  if (json.nodes.length === 0) return { error: 'la respuesta no tiene nodos' };
  if (json.nodes.length > MAX_NODES) return { error: `la respuesta tiene más de ${MAX_NODES} nodos` };

  const warnings: DraftWarning[] = [];

  // Carriles: nombre limpio, sin duplicados (alias) y normalizados con el catálogo.
  const lanes: DraftLane[] = [];
  json.lanes.forEach((l) => {
    const name = str((l as Record<string, unknown>)?.name, MAX_TITLE_CHARS);
    if (!name || lanes.some((x) => sameRole(x.name, name))) return;
    const match = findInCatalog(name, catalog);
    lanes.push({ key: `lane_${lanes.length + 1}`, name: match?.name || name, ...(match?.catalog ? { catalog: match.catalog } : {}) });
  });
  const laneFor = (name: string) => lanes.find((l) => sameRole(l.name, name) || (l.catalog && sameRole(l.catalog.name, name)));

  // Nodos
  const counters: Record<string, number> = {};
  const idMap = new Map<string, string>();
  const nodes: DraftNode[] = [];
  for (let i = 0; i < json.nodes.length; i++) {
    const n = json.nodes[i] as Record<string, unknown>;
    const rawId = str(n?.id, 60);
    const type = n?.type as BpmnNodeType;
    if (!rawId) return { error: `el nodo ${i + 1} no tiene id` };
    if (idMap.has(rawId)) return { error: `el id "${rawId}" está repetido` };
    if (!ALLOWED_TYPES.includes(type)) return { error: `el nodo "${rawId}" tiene un tipo no permitido (${String(n?.type)})` };
    let title = str(n.title, MAX_TITLE_CHARS);
    if (!title && TITLED_TYPES.has(type)) {
      if (type !== 'EndEvent') return { error: `la tarea "${rawId}" no tiene título` };
      title = 'Fin del proceso';
    }
    if (type === 'StartEvent' && !title) title = 'Inicio del proceso';

    const prefix = PREFIX[type] || 'TSK';
    counters[prefix] = (counters[prefix] || 0) + 1;
    const id = `node_gen_${prefix.toLowerCase()}_${String(counters[prefix]).padStart(2, '0')}`;
    idMap.set(rawId, id);

    const laneName = str(n.lane, MAX_TITLE_CHARS);
    const lane = laneName ? laneFor(laneName) : undefined;
    const step = Number.isInteger(n.step) && (n.step as number) > 0 ? (n.step as number) : i + 1;

    let sla: IsoDuration | undefined;
    const slaValue = Number(n.slaValue);
    const unit = n.slaUnit as (typeof SLA_UNITS)[number];
    if (Number.isFinite(slaValue) && slaValue > 0 && slaValue <= 3650 && SLA_UNITS.includes(unit)) {
      const value = Math.round(slaValue);
      sla = { value, unit, iso8601String: unit === 'HOURS' ? `PT${value}H` : `P${value}D`, isPeremptory: false, enabled: true };
    }
    const tool = str(n.tool, 60);
    nodes.push({
      id,
      type,
      title,
      description: str(n.source, 500) || title,
      laneKey: lane?.key || null,
      laneInferred: !lane,
      stepNumber: step,
      ...(sla ? { sla } : {}),
      ...(tool ? { tool } : {})
    });
  }

  if (!nodes.some((n) => n.type === 'StartEvent')) return { error: 'no hay evento de inicio' };
  if (!nodes.some((n) => n.type === 'EndEvent')) return { error: 'no hay evento de fin' };
  if (!nodes.some((n) => /Task|SubProcess|QualityCheckpoint/.test(n.type))) return { error: 'no hay tareas' };

  // Conexiones: referencias existentes, sin duplicados ni autoconexiones.
  const edges: DraftEdge[] = [];
  for (const e of json.edges as Record<string, unknown>[]) {
    const source = idMap.get(str(e?.from, 60));
    const target = idMap.get(str(e?.to, 60));
    if (!source || !target) return { error: `una conexión apunta a un nodo inexistente (${String(e?.from)} → ${String(e?.to)})` };
    if (source === target || edges.some((x) => x.source === source && x.target === target)) continue;
    const label = str(e.label, 80);
    edges.push({ source, target, ...(label ? { label } : {}) });
  }

  // Bucles: conexiones hacia un nodo que está en el camino actual del recorrido desde el inicio.
  const out = new Map<string, DraftEdge[]>();
  edges.forEach((e) => out.set(e.source, [...(out.get(e.source) || []), e]));
  const state = new Map<string, 1 | 2>();
  const visit = (id: string) => {
    state.set(id, 1);
    (out.get(id) || []).forEach((e) => {
      const s = state.get(e.target);
      if (s === 1) e.isLoop = true;
      else if (!s) visit(e.target);
    });
    state.set(id, 2);
  };
  nodes.filter((n) => n.type === 'StartEvent').forEach((n) => visit(n.id));

  // Carril de los nodos sin carril reconocido: el del predecesor, o el primero.
  if (lanes.length === 0) {
    lanes.push({ key: 'lane_1', name: 'Proceso' });
    warnings.push({ code: 'NO_ROLES', message: 'La IA no identificó roles: todo quedó en el carril "Proceso".' });
  }
  let pending = true;
  while (pending) {
    pending = false;
    nodes.forEach((n) => {
      if (n.laneKey) return;
      const pred = edges.find((e) => e.target === n.id && nodes.find((m) => m.id === e.source)?.laneKey);
      const fromPred = pred && nodes.find((m) => m.id === pred.source)!.laneKey;
      if (fromPred) {
        n.laneKey = fromPred;
        pending = true;
      }
    });
  }
  nodes.forEach((n) => {
    if (!n.laneKey) n.laneKey = lanes[0].key;
    if (n.laneInferred && /Task|SubProcess|QualityCheckpoint/.test(n.type)) {
      warnings.push({
        code: 'ROLE_INFERRED',
        message: `"${n.title}": la IA no indicó un carril válido; se asignó "${lanes.find((l) => l.key === n.laneKey)!.name}".`,
        nodeId: n.id,
        stepNumber: n.stepNumber
      });
    }
  });

  const draft: DraftDiagram = { lanes, nodes, edges, warnings };

  // Coherencia: sin elementos sueltos y con todo el flujo llegando a un fin.
  const fatal = lintDraft(draft).warnings.find((w) => ['START_MULTIPLE', 'ORPHAN_NODE', 'END_UNREACHABLE'].includes(w.code));
  if (fatal) return { error: fatal.message };

  return { draft };
}

export interface AiGenerateOptions {
  /** Función de llamada (inyectable en tests). */
  call?: (payload: Record<string, unknown>, signal?: AbortSignal) => Promise<unknown>;
  timeoutMs?: number;
}

/** Pide el diagrama a Gemini y lo valida. Nunca lanza: devuelve { draft } o { error }. */
export async function generateDraftWithAi(
  text: string,
  catalog: RoleCatalogEntry[] = [],
  { call = callGemini, timeoutMs = AI_TIMEOUT_MS }: AiGenerateOptions = {}
): Promise<{ draft: DraftDiagram } | { error: string; status?: number }> {
  if (!text.trim()) return { error: 'el texto está vacío' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const payload = {
      contents: [{ parts: [{ text: buildPrompt(text, catalog) }] }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: AI_RESPONSE_SCHEMA,
        maxOutputTokens: GEMINI_MAX_OUTPUT_TOKENS
      }
    };
    const timeout = new Promise<never>((_, reject) =>
      controller.signal.addEventListener('abort', () => reject(new Error('tiempo de espera agotado')))
    );
    const data = await Promise.race([call(payload, controller.signal), timeout]);
    const { text: out, truncated } = extractGeminiText(data);
    if (truncated) return { error: 'la respuesta llegó cortada' };
    if (!out.trim()) return { error: 'la respuesta llegó vacía' };
    let parsed: unknown;
    try {
      parsed = parseJsonObject(out);
    } catch {
      return { error: 'la respuesta no es un JSON válido' };
    }
    return aiJsonToDraft(parsed, catalog);
  } catch (err) {
    if (controller.signal.aborted) {
      return { error: 'tiempo de espera agotado' };
    }
    const status =
      err instanceof ApiError
        ? err.status
        : typeof (err as { status?: unknown })?.status === 'number'
        ? (err as { status: number }).status
        : undefined;
    const rawMsg = err instanceof Error ? err.message : 'error desconocido';
    return {
      error: status && !rawMsg.includes(String(status)) ? `Error ${status}: ${rawMsg}` : rawMsg,
      status
    };
  } finally {
    clearTimeout(timer);
  }
}
