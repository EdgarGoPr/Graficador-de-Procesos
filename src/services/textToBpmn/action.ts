/**
 * Etapas 4 y 5 del generador (PST-123): título de la acción, participios, tipo de tarea
 * y preguntas afirmativas de las compuertas.
 */
import type { BpmnNodeType } from '../../types/process';
import {
  ARTICLES,
  CLITICS,
  LEVEL_VALUES,
  PHYSICAL_OBJECT_RE,
  PHYSICAL_VERBS,
  QUALITY_VERBS,
  RECIPIENT_NOUNS,
  capitalize,
  fold,
  genderOf,
  looksLikeVerb,
  toInfinitive,
  toParticiple
} from './lexicon';

const MAX_TITLE_WORDS = 8;
const PREPOSITIONS = new Set(['a', 'al', 'ante', 'bajo', 'con', 'contra', 'desde', 'en', 'entre', 'hacia', 'hasta', 'mediante', 'para', 'por', 'segun', 'sin', 'sobre', 'tras', 'durante', 'dentro']);
const TRAILING_LINKERS = new Set(['y', 'e', 'o', 'de', 'del', 'a', 'al', 'en', 'con', 'por', 'para', 'que', 'como']);
const ADVERBS_RE = /\b(directamente|inmediatamente|formalmente|debidamente|correspondientemente|nuevamente|autom[aá]ticamente)(?=\s|$|[,.;])/gi;
/** Largo máximo de títulos y nombres (protege el lienzo de textos sin espacios). */
export const MAX_TITLE_CHARS = 120;
const clip = (s: string) => (s.length > MAX_TITLE_CHARS ? `${s.slice(0, MAX_TITLE_CHARS - 1)}…` : s);
/** "El sistema genera…" → "genera…" (el sistema no es un rol ni parte del título). */
export const SYSTEM_ACTOR_RE = /^(?:el|un)\s+sistema\s+/i;

function tokens(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}

/** Quita marcas que no forman parte del título: "(subproceso)", adverbios, lista de valores final. */
function stripNoise(action: string): string {
  return action
    .replace(/\(\s*sub-?proceso\s*\)/gi, '')
    .replace(/\bsub-?proceso\s+de\s+/gi, '')
    .replace(ADVERBS_RE, '')
    .replace(/\s+como\s+[^,]+(?:,\s*[^,]+)*\s+(?:o|u|y)\s+\S+$/i, '')
    .replace(/["']/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/[.,;:]+$/, '')
    .trim();
}

/** Infinitivo del primer verbo de la acción ("se archiva el expediente" → "archivar"). */
export function leadingVerb(action: string): string {
  const t = tokens(stripNoise(action));
  let i = 0;
  while (t[i] && CLITICS.has(fold(t[i]))) i++;
  return t[i] ? toInfinitive(t[i]) : '';
}

/** Etapa 4: título = verbo en infinitivo + objeto, sin artículos, destinatarios ni conectores (≤ 8 palabras). */
export function buildTitle(action: string): string {
  let text = stripNoise(action);

  // "controla que la documentación esté completa" → "controla documentación"
  text = text.replace(
    /^(\S+)\s+(?:si|que)\s+(?:(?:el|la|los|las)\s+)?([a-záéíóúñ]+(?:\s+de\s+[a-záéíóúñ]+)?)\s+(?:est[eéaá]n?|sea|es|son|cumpl[ae]n?|tenga|tiene)(?=\s|$).*$/i,
    '$1 $2'
  );

  const t = tokens(text);
  const out: string[] = [];
  let i = 0;
  while (t[i] && CLITICS.has(fold(t[i]))) i++;
  if (t[i]) out.push(toInfinitive(t[i]));
  i++;
  for (; i < t.length; i++) {
    const w = t[i];
    const f = fold(w.replace(/[,.]$/, ''));
    const prev = fold(out[out.length - 1] || '');
    // Coordinación de verbos: "revisa y aprueba", "y le asigna"
    if ((prev === 'y' || prev === 'e') && CLITICS.has(f) && t[i + 1] && looksLikeVerb(t[i + 1])) continue;
    if ((prev === 'y' || prev === 'e') && /^[a-záéíóúñ]/.test(w) && looksLikeVerb(w) && (!t[i + 1] || ARTICLES.has(fold(t[i + 1])) || ['al', 'a', 'el', 'la', 'de', 'en'].includes(fold(t[i + 1])) || i === t.length - 1)) {
      out.push(toInfinitive(w));
      continue;
    }
    // Destinatarios: "al ciudadano", "a proveedores aprobados"
    if ((f === 'al' || f === 'a') && t[i + 1]) {
      let j = i + 1;
      if (ARTICLES.has(fold(t[j]))) j++;
      if (t[j] && RECIPIENT_NOUNS.has(fold(t[j].replace(/[,.]$/, '')))) {
        const adj = t[j + 1] ? fold(t[j + 1].replace(/[,.]$/, '')) : '';
        if (adj && /(?:ad[oa]s?|id[oa]s?|ables?|entes?|antes?)$/.test(adj) && !looksLikeVerb(t[j + 1])) {
          j++;
        }
        i = j;
        continue;
      }
    }
    if (ARTICLES.has(f)) continue;
    out.push(w.replace(/[,;]$/, ''));
  }
  while (out.length > 1 && TRAILING_LINKERS.has(fold(out[out.length - 1]))) out.pop();
  let words = out.slice(0, MAX_TITLE_WORDS);
  while (words.length > 1 && TRAILING_LINKERS.has(fold(words[words.length - 1]))) words = words.slice(0, -1);
  return clip(capitalize(words.join(' ')));
}

/**
 * Cierre sin objeto ("y se rechaza") → toma el objeto de la acción anterior ("bloquea el pedido")
 * para nombrar el fin: "rechaza el pedido" → "Pedido rechazado".
 */
export function withPreviousObject(verbOnly: string, previousAction: string | undefined): string {
  const own = tokens(stripNoise(verbOnly)).filter((w) => !CLITICS.has(fold(w)));
  if (own.length !== 1 || !previousAction) return verbOnly;
  const prev = tokens(stripNoise(previousAction).split(/\s+(?:y|e)\s+/)[0]);
  let i = 0;
  while (prev[i] && CLITICS.has(fold(prev[i]))) i++;
  const object = prev.slice(i + 1).join(' ');
  return object ? `${own[0]} ${object}` : verbOnly;
}

/**
 * Participio con el objeto delante: "presenta un reclamo por la web" → "Reclamo presentado por la web";
 * "se archiva el expediente" → "Expediente archivado".
 */
export function participlePhrase(action: string): string {
  const t = tokens(stripNoise(action));
  let i = 0;
  // Sujeto tras artículo ("un área detecta…", "un ciudadano presenta…"): el verbo recién puede empezar después del sustantivo.
  const searchFrom = t[0] && ARTICLES.has(fold(t[0])) && t[1] && !CLITICS.has(fold(t[1])) && t[2] ? 2 : 0;
  const relVerbAt = t.slice(searchFrom).findIndex((w) => looksLikeVerb(w) && !CLITICS.has(fold(w)) && !ARTICLES.has(fold(w)));
  const verbAt = relVerbAt >= 0 ? searchFrom + relVerbAt : -1;
  if (verbAt > 0 && !CLITICS.has(fold(t[0]))) i = verbAt;
  while (t[i] && CLITICS.has(fold(t[i]))) i++;
  const verb = t[i];
  if (!verb) return clip(capitalize(action));
  const inf = toInfinitive(verb);
  let j = i + 1;
  // Destinatario antes del objeto ("notifica al ciudadano el rechazo")
  if (t[j] && ['al', 'a'].includes(fold(t[j]))) {
    let k = j + 1;
    if (t[k] && ARTICLES.has(fold(t[k]))) k++;
    if (t[k] && RECIPIENT_NOUNS.has(fold(t[k]))) j = k + 1;
  }
  const article = t[j] && ARTICLES.has(fold(t[j])) ? t[j++] : undefined;
  const noun = t[j];
  if (!noun) return capitalize(toParticiple(inf, false, false));
  const { feminine, plural } = genderOf(article, noun);
  const rest = t.slice(j + 1).filter((w, idx, arr) => {
    // sin destinatarios al final
    const f = fold(w);
    if ((f === 'al' || f === 'a') && arr[idx + 1] && RECIPIENT_NOUNS.has(fold(arr[idx + 1]))) return false;
    if (RECIPIENT_NOUNS.has(f) && idx > 0 && ['al', 'a'].includes(fold(arr[idx - 1]))) return false;
    return true;
  });
  // El sintagma nominal ("resolución aprobatoria", "número de expediente") va antes del participio;
  // los complementos con preposición ("por la web"), después.
  const nounWords = [noun];
  let r = 0;
  while (rest[r]) {
    const f = fold(rest[r]);
    if (f === 'de' || f === 'del') {
      nounWords.push(rest[r++]);
      if (rest[r] && ARTICLES.has(fold(rest[r]))) nounWords.push(rest[r++]);
      if (rest[r]) nounWords.push(rest[r++]);
      continue;
    }
    if (PREPOSITIONS.has(f) || ARTICLES.has(f) || f === 'y' || f === 'e' || f === 'o') break;
    nounWords.push(rest[r++]);
  }
  const tail = rest.slice(r).join(' ');
  return clip(capitalize([nounWords.join(' '), toParticiple(inf, feminine, plural), tail].filter(Boolean).join(' ')));
}

/** Etapa 5: tipo de tarea según el léxico. `sentence` es la oración completa (para el contexto físico). */
export function classifyTask(action: string, sentence: string, hasRole: boolean): BpmnNodeType {
  const a = action.trim();
  if (/\(\s*sub-?proceso\s*\)|\bsub-?proceso\s+de\b|\bse\s+ejecuta\s+el\s+(?:sub)?procedimiento\b/i.test(sentence)) return 'SubProcess';
  if (/^(?:el|un)\s+sistema\b/i.test(a) || /\bautom[aá]tic(?:o|a|amente)\b/i.test(a)) return 'ServiceTask';
  if (!hasRole && /^(?:se\s+)?(?:env[ií]a|genera|calcula|notifica)\b.*\bautom/i.test(a)) return 'ServiceTask';
  const verb = leadingVerb(a);
  if (QUALITY_VERBS.has(verb)) return 'QualityCheckpointEvent';
  if (/\bfirma\w*\s+en\s+papel\b|\bf[ií]sicamente\b|\btraslad/i.test(a)) return 'ManualTask';
  if (PHYSICAL_VERBS.has(verb) && PHYSICAL_OBJECT_RE.test(sentence)) return 'ManualTask';
  return 'UserTask';
}

// ---------------------------------------------------------------------------
// Condiciones de las compuertas
// ---------------------------------------------------------------------------

export interface ConditionInfo {
  /** Pregunta afirmativa con signos ("¿Monto > $500.000?"). */
  question: string;
  /** La condición escrita era negativa ("no cumple", "ninguna…"). */
  negated: boolean;
  /** Para decisiones de N vías: "si el riesgo es bajo" → variable "riesgo", valor "bajo". */
  variable?: string;
  value?: string;
}

/** Convierte la condición escrita ("si el monto supera $500.000") en una pregunta afirmativa. */
export function conditionToQuestion(rawCondition: string): ConditionInfo {
  let c = rawCondition.trim().replace(/^si\s+/i, '').replace(/[¿?]/g, '').replace(/[,.]$/, '').trim();
  let negated = false;

  // "ninguna cotización cumple" → "alguna cotización cumple" (negada)
  if (/(^|\s)(ninguna|ninguno|ning[uú]n)(\s|$)/i.test(c)) {
    negated = true;
    c = c.replace(/(^|\s)ninguna(?=\s|$)/i, '$1alguna').replace(/(^|\s)ninguno(?=\s|$)/i, '$1alguno').replace(/(^|\s)ning[uú]n(?=\s|$)/i, '$1algún');
  }
  if (/(^|\s)no\s/i.test(` ${c} `)) {
    negated = true;
    c = c.replace(/(^|\s)no\s+/i, '$1').trim();
  }

  // Sin artículo inicial
  c = c.replace(/^(?:el|la|los|las)\s+/i, '');

  // Valor de una variable ("riesgo es bajo")
  const valueMatch = /^([a-záéíóúñ]+)?\s*(?:es|est[aá]|sea|resulta)\s+(?:de\s+)?(?:nivel\s+)?([a-záéíóúñ]+)$/i.exec(c);
  const variable = valueMatch?.[1];
  const value = valueMatch?.[2];

  // Comparadores
  c = c
    .replace(/\s+(?:supera|excede|sobrepasa|es\s+mayor\s+(?:a|que)|es\s+superior\s+a)\s+/i, ' > ')
    .replace(/\s+(?:es\s+menor\s+(?:a|que)|es\s+inferior\s+a|no\s+alcanza)\s+/i, ' < ')
    .replace(/\s+(?:es\s+igual\s+a)\s+/i, ' = ');

  // Cópula: "documentación está completa" → "Documentación completa"
  if (!/[<>=]/.test(c)) {
    c = c.replace(/^([a-záéíóúñ]+(?:\s+de\s+[a-záéíóúñ]+)?)\s+(?:es|est[aá]|est[eé]|sea|resulta|son|est[aá]n)\s+/i, '$1 ');
    // "mercadería cumple" → "Mercadería conforme" (sin cuantificador)
    if (!/^(?:alg[uú]n[oa]?|alguna|todos?|todas?)\b/i.test(c)) {
      c = c.replace(/^([a-záéíóúñ]+)\s+cumplen?$/i, '$1 conforme');
    }
  }

  return { question: `¿${capitalize(c.trim())}?`, negated, variable, value };
}

/** Pregunta para N vías: "¿Nivel de riesgo?" si los valores son niveles, si no "¿Riesgo?". */
export function multiWayQuestion(variable: string, values: string[]): string {
  const levels = values.every((v) => LEVEL_VALUES.has(fold(v)));
  return levels ? `¿Nivel de ${variable.toLowerCase()}?` : `¿${capitalize(variable)}?`;
}
