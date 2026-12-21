/**
 * Etapa 6 del generador (PST-123): flujo de control.
 * Recorre las oraciones y arma un diagrama intermedio (carriles, nodos y conexiones) con
 * compuertas XOR de 2 o N vías, paralelos AND, bucles, uniones e inicio/fin con nombre.
 */
import type { BpmnNodeType, IsoDuration } from '../../types/process';
import {
  MAX_TITLE_CHARS,
  SYSTEM_ACTOR_RE,
  buildTitle,
  classifyTask,
  conditionToQuestion,
  leadingVerb,
  multiWayQuestion,
  participlePhrase,
  withPreviousObject,
  type ConditionInfo
} from './action';
import { extractSla, extractTool, slaLabel } from './attributes';
import { QUALITY_VERBS, TERMINAL_VERBS, capitalize, fold, toInfinitive } from './lexicon';
import { isElseClause, splitIntoSentences, stripLeadingConnectors, type SourceSentence } from './normalize';
import {
  extractDeclaredColonAreas,
  extractRole,
  isKnownAreaOrFragment,
  sameRole,
  type RoleCatalogEntry,
  type RoleMatch
} from './roles';

export type WarningCode =
  | 'ROLE_INFERRED'
  | 'NO_ROLES'
  | 'ORG_UNIT_UNMATCHED'
  | 'LOOP_TARGET_NOT_FOUND'
  | 'NO_INCOMING_PATH'
  | 'DECISION_WITHOUT_BRANCHES'
  | 'IMPLICIT_NO_BRANCH'
  | 'LOOP_WITHOUT_CONDITION'
  | 'NOT_UNDERSTOOD';

export interface DraftWarning {
  code: WarningCode | string;
  message: string;
  stepNumber?: number;
  nodeId?: string;
}

export interface DraftLane {
  key: string;
  name: string;
  catalog?: RoleCatalogEntry;
}

export interface DraftNode {
  id: string;
  type: BpmnNodeType;
  title: string;
  description: string;
  laneKey: string | null;
  laneInferred: boolean;
  stepNumber: number;
  sla?: IsoDuration;
  tool?: string;
  /** Acción original (sin rol), para nombrar el fin con un participio. */
  action?: string;
}

export interface DraftEdge {
  source: string;
  target: string;
  label?: string;
  isLoop?: boolean;
}

export interface DraftDiagram {
  lanes: DraftLane[];
  nodes: DraftNode[];
  edges: DraftEdge[];
  warnings: DraftWarning[];
}

interface Tail {
  nodeId: string;
  label?: string;
  /** Rama que sale directo de la compuerta: la etiqueta se decide al cerrarla. */
  branchIndex?: number;
}

interface Branch {
  kind: 'cond' | 'else' | 'implicit';
  condition?: ConditionInfo;
  rawCondition?: string;
  /** Conexiones que salen de la compuerta para esta rama (reciben la etiqueta al cerrar). */
  gwEdges: DraftEdge[];
  continuing: Tail[];
  hasTask: boolean;
}

interface OpenGroup {
  gwId: string;
  laneKey: string | null;
  stepNumber: number;
  fromDecision?: ConditionInfo;
  branches: Branch[];
}

const START_RE =
  /^(?:el|este|dicho)\s+(?:proceso|procedimiento|tr[aá]mite|circuito)\s+(?:comienza|inicia|se\s+inicia|empieza|arranca|se\s+origina)\s+(?:cuando|con|al|a\s+partir\s+de(?:\s+que)?|una\s+vez\s+que)\s+(.+)$/i;
const END_RE = /^(?:fin|final|cierre)\s*[:\-–]\s*(.+)$/i;
const PROCESS_END_RE =
  /^(?:y\s+)?(?:el\s+(?:proceso|procedimiento|tr[aá]mite|circuito)\s+)?(?:termina|finaliza|concluye|culmina)(?:\s+(?:como|con|en)\s+"?([^"]+?)"?)?$/i;
const DECISION_RE =
  /^(.*?)\b(verifica|eval[uú]a|determina|decide|comprueba|analiza|revisa|controla|constata|chequea)\s+si\s+(.+)$/i;
const TIMER_RE = /^(?:se\s+)?(?:espera|esperan|aguarda|aguardan|esperar|aguardar)\b|^transcurrid[oa]s\b/i;
const LOOP_RE =
  /^(?:y\s+)?(?:se\s+)?(?:vuelve|vuelven|regresa|regresan|retorna|retornan)\s+(?:al\s+paso\s+(\d+)|a\s+(?:el\s+paso\s+(\d+)|(.+)))$/i;
const REPEAT_RE = /^(?:y\s+)?se\s+repite\s+(?:desde\s+)?(?:el\s+paso\s+(\d+)|(.+?))(?:\s+hasta\s+.+)?$/i;
const PASSTHROUGH_RE = /^(?:se\s+)?(?:pasa|contin[uú]a|sigue|avanza|prosigue)\b(?:\s+(?:directo|directamente))?(?:\s+(?:a|al|con|hacia)\s+(.+))?$/i;
const BRANCH_NO_COMMA_RE = /^[Ss]i\s+((?:no\s+)?[a-záéíóúñ]+)\s+([A-ZÁÉÍÓÚÑ].*)$/;

export const PREFIX: Partial<Record<BpmnNodeType, string>> = {
  StartEvent: 'INI',
  EndEvent: 'FIN',
  UserTask: 'TSK',
  ServiceTask: 'SRV',
  ManualTask: 'MNL',
  ExclusiveGateway: 'GTW',
  ParallelGateway: 'PAR',
  QualityCheckpointEvent: 'QCP',
  TimerBoundaryEvent: 'TMR',
  SubProcess: 'SUB'
};

/** "si no, …", "caso contrario, …" (pero no "si no cumple, …", que es una condición negada). */
function isPureElse(clause: string): boolean {
  return isElseClause(clause) && !/^si\s+no\s+[^\s,]/i.test(clause.trim());
}

function stripElse(clause: string): string {
  return clause.replace(/^(?:si\s+no|sino|caso\s+contrario|en\s+caso\s+contrario|de\s+lo\s+contrario|en\s+otro\s+caso)\s*,?\s*/i, '');
}

function significantWords(s: string): string[] {
  return fold(s)
    .replace(/[^a-zñ0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !['del', 'las', 'los', 'para', 'por', 'con', 'que'].includes(w));
}

function similarity(a: string, b: string): number {
  const A = new Set(significantWords(a));
  const B = new Set(significantWords(b));
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  A.forEach((w) => B.has(w) && inter++);
  return inter / Math.min(A.size, B.size);
}

/** Separa "acción y acción" solo donde empieza un bucle, un cierre, un control o un rol distinto, sin partir áreas conocidas con "y". */
export function splitSegments(action: string, catalog: RoleCatalogEntry[] = []): string[] {
  const parts: string[] = [];
  const rest = action.trim();
  const splitter = /\s+(?:y|e)\s+/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = splitter.exec(rest))) {
    const leftSlice = rest.slice(last, m.index).trim();
    const after = rest.slice(m.index + m[0].length);

    // Si la "y"/"e" forma parte de un área reconocida al comienzo del segmento actual (ej. "Compras y Abastecimiento: ..."), no dividir aquí.
    const segmentRoleSpan = extractRole(rest.slice(last), catalog);
    if (segmentRoleSpan.role) {
      const idxInSlice = fold(rest.slice(last)).indexOf(fold(segmentRoleSpan.role.name));
      const matchedNameLen = segmentRoleSpan.role.name.length;
      if (idxInSlice >= 0 && m.index - last >= idxInSlice && m.index - last < idxInSlice + matchedNameLen) {
        continue;
      }
    }

    // Nunca partir si el fragmento izquierdo quedaría solo como parte de un área conocida sin acción/verbo.
    if (leftSlice && isKnownAreaOrFragment(leftSlice, catalog)) {
      continue;
    }

    const firstWords = after.split(/\s+/);
    const w0 = fold(firstWords[0] || '');
    const verbWord = w0 === 'se' ? firstWords[1] || '' : firstWords[0] || '';
    const verb = toInfinitive(verbWord);
    const startsRole = /^[A-ZÁÉÍÓÚÑ]/.test(after) && extractRole(after, catalog).role !== null;
    const isBoundary =
      LOOP_RE.test(after) ||
      REPEAT_RE.test(after) ||
      PROCESS_END_RE.test(after.replace(/[.]$/, '')) ||
      /^(?:el\s+(?:proceso|procedimiento|tr[aá]mite)\s+)?(?:termina|finaliza|concluye)\b/i.test(after) ||
      (/^[a-záéíóúñ]/.test(verbWord) && (TERMINAL_VERBS.has(verb) || QUALITY_VERBS.has(verb))) ||
      startsRole;
    if (isBoundary) {
      parts.push(rest.slice(last, m.index).trim());
      last = m.index + m[0].length;
    }
  }
  parts.push(rest.slice(last).trim());
  return parts.filter(Boolean);
}

export function parseToDraft(rawText: string, catalog: RoleCatalogEntry[] = []): DraftDiagram | null {
  const sentences = splitIntoSentences(rawText);
  if (sentences.length === 0) return null;

  // Combinar fuentes de áreas con prioridad: catálogo recibido (organigrama/carriles/ABM, prioridad 1..3) → áreas "Área:" del texto (prioridad 4).
  const declaredColon = extractDeclaredColonAreas(sentences).filter(
    (col) => !catalog.some((c) => fold(c.organizationUnit || c.name) === fold(col.name))
  );
  const effectiveCatalog: RoleCatalogEntry[] = [...catalog, ...declaredColon];

  const lanes: DraftLane[] = [];
  const nodes: DraftNode[] = [];
  const edges: DraftEdge[] = [];
  const warnings: DraftWarning[] = [];
  const counters: Record<string, number> = {};
  const stepFirstNode = new Map<number, string>();

  let pending: Tail[] = [];
  let lastLaneKey: string | null = null;
  let group: OpenGroup | null = null;
  let hasStart = false;
  let currentStep = 0;

  const laneFor = (role: RoleMatch | null): { key: string | null; inferred: boolean } => {
    if (!role) return { key: lastLaneKey, inferred: true };
    let lane = lanes.find((l) => sameRole(l.name, role.name));
    if (!lane) {
      // No arrastrar al atributo responsable áreas sintéticas detectadas solo desde texto ":" (priority 4)
      const persistedCatalog = role.catalog && (role.catalog.priority ?? 3) <= 3 ? role.catalog : undefined;
      lane = { key: `lane_${lanes.length + 1}`, name: role.name, catalog: persistedCatalog };
      lanes.push(lane);
    }
    lastLaneKey = lane.key;
    return { key: lane.key, inferred: false };
  };

  const addNode = (n: Omit<DraftNode, 'id'>): string => {
    const prefix = PREFIX[n.type] || 'TSK';
    counters[prefix] = (counters[prefix] || 0) + 1;
    const standard = `${prefix}-${String(counters[prefix]).padStart(2, '0')}`;
    const id = `node_gen_${standard.toLowerCase().replace('-', '_')}`;
    nodes.push({ ...n, id });
    if (!stepFirstNode.has(n.stepNumber) && n.type !== 'StartEvent') stepFirstNode.set(n.stepNumber, id);
    return id;
  };

  const connect = (from: Tail, to: string, isLoop = false): DraftEdge => {
    const edge: DraftEdge = { source: from.nodeId, target: to, label: from.label, isLoop };
    edges.push(edge);
    if (from.branchIndex !== undefined && group && from.nodeId === group.gwId) {
      group.branches[from.branchIndex].gwEdges.push(edge);
    }
    return edge;
  };

  const ensureStart = (stepNumber: number) => {
    if (hasStart) return;
    hasStart = true;
    const id = addNode({
      type: 'StartEvent',
      title: 'Inicio del proceso',
      description: 'Disparador inicial del proceso.',
      laneKey: null,
      laneInferred: true,
      stepNumber
    });
    pending = [{ nodeId: id }];
  };

  /** Conecta lo pendiente a un nodo nuevo y lo deja como único pendiente. */
  const attach = (id: string, stepNumber: number) => {
    if (pending.length === 0 && nodes.length > 1) {
      warnings.push({
        code: 'NO_INCOMING_PATH',
        message: `El paso ${stepNumber} no tiene un camino de entrada: todas las ramas anteriores terminan.`,
        stepNumber,
        nodeId: id
      });
    }
    pending.forEach((t) => connect(t, id));
    pending = [{ nodeId: id }];
  };

  const makeTask = (segment: string, inherited: { key: string | null; inferred: boolean }, sentence: string, stepNumber: number) => {
    const { role, action } = extractRole(segment, effectiveCatalog);
    const lane = role ? laneFor(role) : inherited;
    const { text: noSla, sla } = extractSla(action);
    const { text: withActor, tool } = extractTool(noSla);
    const type = classifyTask(withActor, sentence, !lane.inferred);
    const clean = withActor.replace(SYSTEM_ACTOR_RE, '').trim();
    if (!clean || isKnownAreaOrFragment(clean, effectiveCatalog)) {
      return null;
    }
    const title = buildTitle(clean) || capitalize(clean).slice(0, MAX_TITLE_CHARS);
    if (!title || isKnownAreaOrFragment(title, effectiveCatalog)) {
      return null;
    }
    return addNode({
      type,
      title,
      description: sentence,
      laneKey: lane.key,
      laneInferred: lane.inferred,
      stepNumber,
      sla,
      tool,
      action: clean
    });
  };

  const addEnd = (name: string, laneKey: string | null, stepNumber: number, description: string) =>
    addNode({ type: 'EndEvent', title: capitalize(name.trim()).slice(0, MAX_TITLE_CHARS), description, laneKey, laneInferred: true, stepNumber });

  const resolveLoopTarget = (stepRef: string | undefined, rawPhrase: string | undefined, stepNumber: number): string | null => {
    if (stepRef) {
      const target = stepFirstNode.get(parseInt(stepRef, 10));
      return target && parseInt(stepRef, 10) <= stepNumber ? target : null;
    }
    const phrase = buildTitle((rawPhrase || '').trim());
    let best: { id: string; score: number } | null = null;
    for (const n of nodes) {
      if (n.type === 'StartEvent' || n.type === 'EndEvent' || n.type.includes('Gateway')) continue;
      const score = similarity(phrase, n.title);
      if (score >= 0.5 && (!best || score > best.score)) best = { id: n.id, score };
    }
    return best?.id || null;
  };

  /**
   * Procesa una cadena de acciones (cuerpo de una rama o de un paso común) a partir de `tails`.
   * Devuelve las colas que siguen abiertas (vacío si la cadena termina o vuelve atrás).
   */
  const processChain = (
    body: string,
    tails: Tail[],
    inherited: { key: string | null; inferred: boolean },
    sentence: string,
    stepNumber: number,
    opts: { inBranch: boolean; isLastSentence: boolean }
  ): { tails: Tail[]; hasTask: boolean; laneKey: string | null } => {
    let current = tails;
    let laneCtx = inherited;
    let hasTask = false;
    let lastAction: string | undefined;
    const segments = splitSegments(body, effectiveCatalog);
    for (let s = 0; s < segments.length; s++) {
      const seg = segments[s].replace(/^(?:y|e)\s+/i, '').trim();
      const plain = seg.replace(/[.]$/, '');

      const pass = PASSTHROUGH_RE.exec(plain);
      if (pass && !hasTask && segments.length === 1) {
        return { tails: current, hasTask, laneKey: laneCtx.key };
      }

      const loopMatch = LOOP_RE.exec(plain);
      const repeatMatch = loopMatch ? null : REPEAT_RE.exec(plain);
      if (loopMatch || repeatMatch) {
        const target = loopMatch
          ? resolveLoopTarget(loopMatch[1] || loopMatch[2], loopMatch[3], stepNumber)
          : resolveLoopTarget(repeatMatch![1], repeatMatch![2], stepNumber);
        if (target) {
          current.forEach((t) => connect(t, target, true));
          if (!opts.inBranch) {
            warnings.push({
              code: 'LOOP_WITHOUT_CONDITION',
              message: `El paso ${stepNumber} vuelve atrás sin una condición: revisá que el bucle tenga salida.`,
              stepNumber
            });
          }
          return { tails: [], hasTask, laneKey: laneCtx.key };
        }
        warnings.push({
          code: 'LOOP_TARGET_NOT_FOUND',
          message: `El paso ${stepNumber} indica "${plain}", pero no encontré ese paso; la rama continúa con el paso siguiente.`,
          stepNumber
        });
        continue;
      }

      const procEnd = PROCESS_END_RE.exec(plain);
      if (procEnd) {
        const endId = addEnd(procEnd[1] || 'Fin del proceso', laneCtx.key, stepNumber, sentence);
        current.forEach((t) => connect(t, endId));
        return { tails: [], hasTask, laneKey: laneCtx.key };
      }

      // Verbo de cierre ("se archiva el expediente", "archiva el expediente") en una rama o en el último paso
      const { role: segRole, action: segAction } = extractRole(plain, effectiveCatalog);
      const verb = leadingVerb(segAction);
      const terminal = TERMINAL_VERBS.has(verb) && (opts.inBranch || (opts.isLastSentence && s === segments.length - 1));
      if (terminal) {
        if (segRole) laneCtx = laneFor(segRole);
        const endId = addEnd(participlePhrase(withPreviousObject(segAction, lastAction)), laneCtx.key, stepNumber, sentence);
        current.forEach((t) => connect(t, endId));
        return { tails: [], hasTask, laneKey: laneCtx.key };
      }

      const id = makeTask(plain, laneCtx, sentence, stepNumber);
      if (!id) continue;
      const created = nodes[nodes.length - 1];
      lastAction = created.action;
      laneCtx = { key: created.laneKey, inferred: created.laneInferred };
      current.forEach((t) => connect(t, id));
      current = [{ nodeId: id }];
      hasTask = true;
    }
    return { tails: current, hasTask, laneKey: laneCtx.key };
  };

  const labelFor = (b: Branch, firstLabel: string | undefined): string => {
    if (b.kind === 'else' || b.kind === 'implicit') return firstLabel === 'No' ? 'Sí' : 'No';
    return b.condition?.negated ? 'No' : 'Sí';
  };

  const closeGroup = () => {
    const g = group;
    if (!g) return;
    const gw = nodes.find((n) => n.id === g.gwId)!;
    const condBranches = g.branches.filter((b) => b.kind === 'cond');
    const hasElse = g.branches.some((b) => b.kind === 'else');

    // Decisión sin ramas escritas: Sí continúa y No termina (con aviso).
    if (g.branches.length === 0) {
      gw.title = g.fromDecision?.question || gw.title;
      pending = [{ nodeId: g.gwId, label: 'Sí' }];
      const endId = addEnd('Trámite no aprobado', g.laneKey, g.stepNumber, 'Cierre por condición no cumplida.');
      edges.push({ source: g.gwId, target: endId, label: 'No' });
      warnings.push({
        code: 'DECISION_WITHOUT_BRANCHES',
        message: `La decisión del paso ${g.stepNumber} no indica qué pasa en cada caso: "Sí" continúa y "No" termina el trámite.`,
        stepNumber: g.stepNumber
      });
      group = null;
      return;
    }

    const multiWay =
      !g.fromDecision &&
      !hasElse &&
      condBranches.length >= 2 &&
      condBranches.every((b) => b.condition?.value) &&
      condBranches.some((b) => b.condition?.variable);

    let labels: string[];
    if (multiWay) {
      const variable = condBranches.find((b) => b.condition?.variable)!.condition!.variable!;
      gw.title = multiWayQuestion(variable, condBranches.map((b) => b.condition!.value!));
      labels = g.branches.map((b) => capitalize(b.condition!.value!));
    } else {
      gw.title = g.fromDecision?.question || condBranches[0]?.condition?.question || gw.title;
      const first = labelFor(g.branches[0], undefined);
      labels = g.branches.map((b, i) => (i === 0 ? first : labelFor(b, first)));
      // Dos ramas con la misma polaridad: se usa el texto de cada condición.
      if (new Set(labels).size !== labels.length) {
        labels = g.branches.map((b) => capitalize((b.rawCondition || '').replace(/^si\s+/i, '')) || 'Otro caso');
      }
      // Una sola rama escrita: la otra continúa con el paso siguiente.
      if (g.branches.length === 1) {
        const implicitLabel = labels[0] === 'No' ? 'Sí' : 'No';
        g.branches.push({ kind: 'implicit', gwEdges: [], continuing: [{ nodeId: g.gwId, branchIndex: 1 }], hasTask: false });
        labels.push(implicitLabel);
        if (implicitLabel === 'No') {
          warnings.push({
            code: 'IMPLICIT_NO_BRANCH',
            message: `La decisión del paso ${g.stepNumber} no dice qué pasa si "No": se continuó con el paso siguiente.`,
            stepNumber: g.stepNumber
          });
        }
      }
    }

    g.branches.forEach((b, i) => {
      b.gwEdges.forEach((e) => (e.label = labels[i]));
      b.continuing.forEach((t) => {
        if (t.nodeId === g.gwId) t.label = labels[i];
      });
    });

    const continuing = g.branches.flatMap((b) => b.continuing.map((t) => ({ nodeId: t.nodeId, label: t.label })));
    const branchesWithTasks = g.branches.filter((b) => b.continuing.length > 0 && b.hasTask).length;
    group = null;
    if (branchesWithTasks >= 2) {
      const joinId = addNode({
        type: 'ExclusiveGateway',
        title: '',
        description: `Unión de las ramas de "${gw.title}".`,
        laneKey: g.laneKey,
        laneInferred: true,
        stepNumber: g.stepNumber
      });
      continuing.forEach((t) => connect(t, joinId));
      pending = [{ nodeId: joinId }];
    } else {
      pending = continuing;
    }
  };

  const openGroup = (stepNumber: number, laneKey: string | null, fromDecision?: ConditionInfo, description = '') => {
    const gwId = addNode({
      type: 'ExclusiveGateway',
      title: fromDecision?.question || '¿?',
      description,
      laneKey,
      laneInferred: true,
      stepNumber
    });
    pending.forEach((t) => connect(t, gwId));
    pending = [];
    group = { gwId, laneKey, stepNumber, fromDecision, branches: [] };
  };

  const addBranch = (kind: 'cond' | 'else', rawCondition: string | undefined, body: string, sentence: string, stepNumber: number) => {
    const g = group!;
    const index = g.branches.length;
    const branch: Branch = {
      kind,
      rawCondition,
      condition: rawCondition ? conditionToQuestion(rawCondition) : undefined,
      gwEdges: [],
      continuing: [],
      hasTask: false
    };
    g.branches.push(branch);
    const start: Tail[] = [{ nodeId: g.gwId, branchIndex: index }];
    const cleaned = stripLeadingConnectors(body).text;
    if (!cleaned) {
      branch.continuing = start;
      return;
    }
    const res = processChain(cleaned, start, { key: g.laneKey, inferred: true }, sentence, stepNumber, {
      inBranch: true,
      isLastSentence: false
    });
    branch.continuing = res.tails;
    branch.hasTask = res.hasTask;
  };

  /** "Si <condición>, <cuerpo>" → [condición, cuerpo]. */
  const splitCondition = (clause: string): [string, string] => {
    const comma = clause.indexOf(',');
    if (comma > 0) {
      // No cortar dentro de montos ("$500,00")
      return [clause.slice(0, comma).trim(), clause.slice(comma + 1).trim()];
    }
    const noComma = BRANCH_NO_COMMA_RE.exec(clause);
    if (noComma) return [`si ${noComma[1]}`, noComma[2]];
    return [clause, ''];
  };

  sentences.forEach((src: SourceSentence, sIdx) => {
    currentStep = src.stepNumber;
    const isLastSentence = sIdx === sentences.length - 1;
    const sentence = src.text;
    const firstRaw = src.clauses[0] || '';

    // --- Ramas: "Si …" o "En caso contrario …" que continúan la decisión abierta
    const firstIsElse = isPureElse(firstRaw);
    const firstIsIf = /^si\s+/i.test(firstRaw) && !firstIsElse;
    if (firstIsElse && group) {
      src.clauses.forEach((c) => addBranch('else', undefined, stripElse(c), sentence, src.stepNumber));
      return;
    }
    if (firstIsIf) {
      const open = group as OpenGroup | null;
      // Continúa la decisión abierta: "verifica si…" + "Si cumple…", o "Si cumple…" + "Si no cumple…"/"Si es medio…"
      const continuesGroup = open !== null && (open.fromDecision !== undefined || /^si\s+(?:no\b|es\b|est[aá]\b)/i.test(firstRaw));
      if (!continuesGroup) {
        closeGroup();
        ensureStart(src.stepNumber);
        openGroup(src.stepNumber, lastLaneKey, undefined, sentence);
      }
      src.clauses.forEach((c) => {
        if (isPureElse(c)) {
          addBranch('else', undefined, stripElse(c), sentence, src.stepNumber);
        } else if (/^si\s+/i.test(c)) {
          const [cond, body] = splitCondition(c);
          addBranch('cond', cond, body, sentence, src.stepNumber);
        } else {
          // Cláusula sin "si": se trata como el paso siguiente
          closeGroup();
          const r = processChain(c, pending, { key: lastLaneKey, inferred: true }, sentence, src.stepNumber, { inBranch: false, isLastSentence });
          pending = r.tails;
        }
      });
      return;
    }

    closeGroup();

    // --- Inicio con disparador
    const start = START_RE.exec(firstRaw);
    if (start && !hasStart) {
      hasStart = true;
      const trigger = start[1].trim();
      const id = addNode({
        type: 'StartEvent',
        title: participlePhrase(trigger),
        description: sentence,
        laneKey: null,
        laneInferred: true,
        stepNumber: src.stepNumber
      });
      pending = [{ nodeId: id }];
      return;
    }

    // --- Fin explícito
    const end = END_RE.exec(firstRaw) || (PROCESS_END_RE.test(firstRaw) ? PROCESS_END_RE.exec(firstRaw) : null);
    if (end) {
      ensureStart(src.stepNumber);
      const endId = addEnd(end[1] || 'Fin del proceso', lastLaneKey, src.stepNumber, sentence);
      if (pending.length === 0) {
        warnings.push({ code: 'NO_INCOMING_PATH', message: `El fin del paso ${src.stepNumber} no tiene un camino de entrada.`, stepNumber: src.stepNumber, nodeId: endId });
      }
      pending.forEach((t) => connect(t, endId));
      pending = [];
      return;
    }

    let sentenceHasRole = false;
    src.clauses.forEach((rawClause, cIdx) => {
      const { text: clause, parallel } = stripLeadingConnectors(rawClause);
      if (!clause) return;
      const lastClause = isLastSentence && cIdx === src.clauses.length - 1;

      // --- Decisión: "<Rol> verifica si <condición>"
      const decision = DECISION_RE.exec(clause);
      if (decision) {
        closeGroup();
        ensureStart(src.stepNumber);
        const { role } = extractRole(`${decision[1].trim()} decide`, effectiveCatalog);
        const lane = role ? laneFor(role) : { key: lastLaneKey, inferred: true };
        openGroup(src.stepNumber, lane.key, conditionToQuestion(decision[3]), sentence);
        return;
      }

      // --- Temporizador
      if (TIMER_RE.test(clause)) {
        ensureStart(src.stepNumber);
        const { text: rest, sla } = extractSla(clause);
        const title = sla ? `Esperar ${slaLabel(sla)}` : buildTitle(rest);
        const id = addNode({
          type: 'TimerBoundaryEvent',
          title,
          description: sentence,
          laneKey: lastLaneKey,
          laneInferred: true,
          stepNumber: src.stepNumber,
          sla
        });
        attach(id, src.stepNumber);
        return;
      }

      ensureStart(src.stepNumber);

      // --- Paralelo: marca explícita o dos roles distintos unidos por "y"
      const { role: mainRole, action: mainAction } = extractRole(clause, effectiveCatalog);
      const segments = splitSegments(clause, effectiveCatalog);
      const roleSegments = segments.filter((seg) => extractRole(seg, effectiveCatalog).role !== null);
      const distinctRoles = new Set(roleSegments.map((seg) => fold(extractRole(seg, effectiveCatalog).role!.name)));
      if ((parallel && segments.length >= 2) || (distinctRoles.size >= 2 && roleSegments.length === segments.length)) {
        const firstLane = laneFor(extractRole(segments[0], effectiveCatalog).role);
        const splitId = addNode({
          type: 'ParallelGateway',
          title: 'En paralelo',
          description: sentence,
          laneKey: firstLane.key,
          laneInferred: true,
          stepNumber: src.stepNumber
        });
        attach(splitId, src.stepNumber);
        const ends: Tail[] = [];
        let inheritedLane = firstLane;
        segments.forEach((seg) => {
          const r = processChain(seg, [{ nodeId: splitId }], inheritedLane, sentence, src.stepNumber, { inBranch: false, isLastSentence: false });
          ends.push(...r.tails);
          inheritedLane = { key: r.laneKey, inferred: true };
        });
        const joinId = addNode({
          type: 'ParallelGateway',
          title: '',
          description: 'Unión de las tareas en paralelo.',
          laneKey: firstLane.key,
          laneInferred: true,
          stepNumber: src.stepNumber
        });
        ends.forEach((t) => connect(t, joinId));
        pending = [{ nodeId: joinId }];
        return;
      }

      // --- Paso común (una o varias acciones del mismo rol)
      // Sin rol en esta cláusula, pero sí en una anterior de la misma oración: herencia segura, sin aviso.
      const inherited = mainRole ? laneFor(mainRole) : { key: lastLaneKey, inferred: !sentenceHasRole };
      if (mainRole) sentenceHasRole = true;
      const body = mainRole ? mainAction : clause;
      if (pending.length === 0 && nodes.length > 1) {
        warnings.push({
          code: 'NO_INCOMING_PATH',
          message: `El paso ${src.stepNumber} no tiene un camino de entrada: todas las ramas anteriores terminan.`,
          stepNumber: src.stepNumber
        });
      }
      const r = processChain(body, pending, inherited, sentence, src.stepNumber, { inBranch: false, isLastSentence: lastClause });
      pending = r.tails;
    });
  });

  closeGroup();

  // Fin del flujo principal: participio de la última tarea ("Resolución notificada").
  if (pending.length > 0) {
    const lastTask = [...nodes].reverse().find((n) => n.action && /Task|SubProcess/.test(n.type));
    const name = lastTask?.action ? participlePhrase(lastTask.action) : 'Fin del proceso';
    const endId = addEnd(name || 'Fin del proceso', lastLaneKey, currentStep, 'Cierre del proceso.');
    pending.forEach((t) => connect(t, endId));
    pending = [];
  }

  // Carriles: los nodos sin carril toman el de su primer sucesor (inicio) o el primero.
  if (lanes.length === 0) {
    lanes.push({ key: 'lane_1', name: 'Proceso' });
    warnings.push({ code: 'NO_ROLES', message: 'No encontré ningún rol o área en el texto: se usó un único carril "Proceso".' });
  }
  const laneOfNode = (id: string, seen = new Set<string>()): string | null => {
    if (seen.has(id)) return null;
    seen.add(id);
    const n = nodes.find((x) => x.id === id);
    if (n?.laneKey) return n.laneKey;
    for (const e of edges.filter((x) => x.source === id)) {
      const k = laneOfNode(e.target, seen);
      if (k) return k;
    }
    return null;
  };
  nodes.forEach((n) => {
    if (!n.laneKey) n.laneKey = laneOfNode(n.id) || lanes[0].key;
  });

  // Aviso de carriles que no coinciden exactamente con el organigrama vinculado (A1)
  const linkedOrgEntries = catalog.filter((c) => Boolean(c.orgNodeId));
  if (linkedOrgEntries.length > 0 && lanes.length > 0) {
    lanes.forEach((lane) => {
      const hasExactMatch = linkedOrgEntries.some(
        (c) => fold(c.orgNodeName || c.organizationUnit || c.name) === fold(lane.name)
      );
      if (!hasExactMatch) {
        warnings.push({
          code: 'ORG_UNIT_UNMATCHED',
          message: `El carril "${lane.name}" no coincide exactamente con ninguna unidad del organigrama vinculado y quedó sin vincular.`
        });
      }
    });
  }

  // Avisos de rol inferido (solo para tareas: eventos y compuertas no necesitan rol).
  nodes.forEach((n) => {
    if (n.laneInferred && n.type !== 'ServiceTask' && /Task|SubProcess|QualityCheckpoint/.test(n.type)) {
      const lane = lanes.find((l) => l.key === n.laneKey)!;
      warnings.push({
        code: 'ROLE_INFERRED',
        message: `No encontré el rol del paso ${n.stepNumber} ("${n.title}"): se usó "${lane.name}".`,
        stepNumber: n.stepNumber,
        nodeId: n.id
      });
    }
  });

  return { lanes, nodes, edges, warnings };
}
