/**
 * Generador "Texto a BPMN" (PST-112, PST-123): pipeline determinístico por etapas.
 *
 *  1. normalize.ts   normalización y separación de oraciones y cláusulas
 *  2. normalize.ts   limpieza de conectores iniciales
 *  3. roles.ts       rol: "Rol: acción" → catálogo ABM → sujeto antes del verbo
 *  4. action.ts      título en infinitivo (≤ 8 palabras)
 *  5. action.ts      tipo por léxico
 *  6. flow.ts        XOR (2 y N vías), AND, bucles, uniones, inicio y fin con nombre
 *  7. attributes.ts  SLA y herramienta
 *  → build.ts        formato del proyecto (sin cambios de esquema)
 */
import { draftToDiagram, type TextToBpmnResult } from './build';
import { parseToDraft, type DraftDiagram, type DraftWarning } from './flow';
import { lintDraft } from './lint';
import type { RoleCatalogEntry } from './roles';

export type { TextToBpmnResult } from './build';
export type { DraftDiagram, DraftLane, DraftNode, DraftEdge, DraftWarning } from './flow';
export type { RoleCatalogEntry } from './roles';
export { parseToDraft, splitSegments } from './flow';
export { draftToDiagram } from './build';
export {
  lintDraft,
  renameLane,
  mergeLanes,
  setNodeLane,
  renameDraftNodeTitle,
  removeDraftStep,
  type LintResult
} from './lint';
export { splitIntoSentences, splitClauses, stripLeadingConnectors } from './normalize';
export { extractRole, roleKey, sameRole, mergePrioritizedRoleCatalog } from './roles';
export { buildTitle, classifyTask, conditionToQuestion, participlePhrase } from './action';
export { extractSla, extractTool } from './attributes';
export { toInfinitive, toParticiple } from './lexicon';
export {
  COMMAND_CATEGORIES,
  TEXT_TO_BPMN_COMMANDS,
  TEXT_TO_BPMN_FULL_EXAMPLE_CLEAN,
  TEXT_TO_BPMN_FULL_EXAMPLE_MARKED,
  TEXT_TO_BPMN_GOLDEN_RULES,
  stripExampleBraces,
  type CommandCategory,
  type CommandCategoryId,
  type TextToBpmnCommandItem
} from './commandsCatalog';

export interface TextAnalysis {
  draft: DraftDiagram;
  diagram: TextToBpmnResult;
  warnings: DraftWarning[];
}

/**
 * Analiza el texto y devuelve el diagrama intermedio ya validado (para la vista previa),
 * el resultado en formato de proyecto y las advertencias (ambigüedad + validación).
 */
export function analyzeText(rawText: string, roles: RoleCatalogEntry[] = []): TextAnalysis | null {
  const parsed = parseToDraft(rawText, roles);
  if (!parsed) return null;
  const { draft, warnings } = lintDraft(parsed);
  return { draft, diagram: draftToDiagram(draft), warnings: [...parsed.warnings, ...warnings] };
}

/** Compatibilidad: misma firma que el generador anterior. */
export function buildDiagramFromText(rawText: string, roles: RoleCatalogEntry[] = []): TextToBpmnResult | null {
  return analyzeText(rawText, roles)?.diagram || null;
}
