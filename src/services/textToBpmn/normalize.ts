/**
 * Etapas 1 y 2 del generador (PST-123): normalización del texto y limpieza de conectores.
 */

export interface SourceSentence {
  /** Número de paso: el de la numeración del texto o, si no hay, el orden de la oración (desde 1). */
  stepNumber: number;
  /** Texto de la oración, sin viñeta ni numeración. */
  text: string;
  /** Cláusulas separadas por ";", ", si no", "caso contrario"… */
  clauses: string[];
}

const BULLET_RE = /^\s*(?:[-*•·]+|\(?\d{1,3}\s*[.)\-:]|\(?[a-z]\))\s+/i;
const NUMBER_RE = /^\s*\(?(\d{1,3})\s*[.)\-:]\s+/;

/** Comillas tipográficas → comillas rectas; espacios normalizados. */
function cleanQuotes(s: string): string {
  return s
    .replace(/[“”«»„‟]/g, '"')
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[\t ]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Separa en oraciones. Corta en salto de línea y en ". " seguido de mayúscula o "¿"
 * (no corta montos como "$500.000" ni abreviaturas sin espacio).
 */
export function splitIntoSentences(rawText: string): SourceSentence[] {
  const out: SourceSentence[] = [];
  let ordinal = 0;
  const lines = (rawText || '').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = cleanQuotes(rawLine);
    if (!line) continue;
    const numbered = NUMBER_RE.exec(line);
    const body = line.replace(BULLET_RE, '');
    const parts = body.split(/(?<=[.!?])\s+(?=["'¿¡]?[A-ZÁÉÍÓÚÑ])/);
    for (const part of parts) {
      const text = part.replace(/[.;:\s]+$/, '').trim();
      if (text.replace(/[^\p{L}]/gu, '').length < 2) continue;
      ordinal += 1;
      out.push({
        stepNumber: numbered ? parseInt(numbered[1], 10) : ordinal,
        text,
        clauses: splitClauses(text)
      });
    }
  }
  // Con numeración explícita solo en algunas líneas, el orden sigue siendo el de aparición.
  return out;
}

const ELSE_START = /^(?:si\s+no|sino|caso\s+contrario|en\s+caso\s+contrario|de\s+lo\s+contrario|en\s+otro\s+caso)\b/i;

/** Separa una oración en cláusulas por ";" y por ", si no / caso contrario / de lo contrario" y ", si es …". */
export function splitClauses(sentence: string): string[] {
  return sentence
    .split(/\s*;\s*|,\s*(?=(?:si\s+no|sino|caso\s+contrario|en\s+caso\s+contrario|de\s+lo\s+contrario|en\s+otro\s+caso)\b)/i)
    .map((c) => c.trim().replace(/[.,]$/, ''))
    .filter(Boolean);
}

export function isElseClause(clause: string): boolean {
  return ELSE_START.test(clause.trim());
}

export interface ConnectorResult {
  text: string;
  parallel: boolean;
}

const LEADING_CONNECTORS: RegExp[] = [
  /^(?:en\s+paralelo|simult[aá]neamente|al\s+mismo\s+tiempo|paralelamente)\s*,?\s*/i,
  /^(?:una\s+vez\s+que|cuando|apenas|luego\s+de\s+que|despu[eé]s\s+de\s+que)\s+[^,]+,\s*/i,
  /^(?:despu[eé]s|luego|posteriormente|a\s+continuaci[oó]n|seguidamente)\s+(?:de|del)\s+[^,]+,\s*/i,
  /^(?:luego|despu[eé]s|finalmente|entonces|posteriormente|a\s+continuaci[oó]n|seguidamente|por\s+[uú]ltimo|en\s+primer\s+lugar|primero|adem[aá]s|asimismo|por\s+otra\s+parte)\s*,?\s+/i
];

/** Etapa 2: quita los conectores iniciales. Devuelve si había una marca de paralelismo. */
export function stripLeadingConnectors(clause: string): ConnectorResult {
  let text = clause.trim();
  let parallel = false;
  for (let guard = 0; guard < 4; guard++) {
    let changed = false;
    for (const [idx, re] of LEADING_CONNECTORS.entries()) {
      const m = re.exec(text);
      if (m) {
        if (idx === 0) parallel = true;
        text = text.slice(m[0].length).trim();
        changed = true;
      }
    }
    if (!changed) break;
  }
  return { text, parallel };
}
