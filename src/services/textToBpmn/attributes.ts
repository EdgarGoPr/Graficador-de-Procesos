/**
 * Etapa 7 del generador (PST-123): plazo (SLA) y herramienta, solo si el texto los nombra.
 */
import type { IsoDuration } from '../../types/process';
import { NUMBER_WORD_PATTERN, TOOLS, parseNumberWord } from './lexicon';

const SLA_RE = new RegExp(
  String.raw`\s*,?\s*(?:\b(?:en\s+un\s+plazo\s+(?:m[aá]ximo\s+)?de|en\s+el\s+plazo\s+de|en\s+un\s+m[aá]ximo\s+de|dentro\s+de(?:\s+(?:los|las))?|antes\s+de(?:\s+(?:los|las))?|en|durante|por|tras|transcurrid[oa]s)\s+)?` +
    String.raw`\b(\d+|${NUMBER_WORD_PATTERN})\s*` +
    String.raw`(d[ií]as?\s+h[aá]biles|d[ií]as?\s+corridos|d[ií]as?\s+calendario|d[ií]as?|horas?|hs\.?|h\b|semanas?|meses|mes)` +
    String.raw`(?:\s+(?:h[aá]biles|corridos))?`,
  'i'
);

/** Extrae el plazo ("en 3 días hábiles", "dentro de los 5 días hábiles", "antes de las 48 h"). */
export function extractSla(text: string): { text: string; sla?: IsoDuration } {
  const m = SLA_RE.exec(text);
  if (!m) return { text };
  let value = parseNumberWord(m[1]);
  const unitText = m[2].toLowerCase();
  let unit: IsoDuration['unit'] = 'BUSINESS_DAYS';
  if (/^(hora|hs|h$)/.test(unitText)) unit = 'HOURS';
  else if (/corridos|calendario/.test(unitText) || /corridos/i.test(m[0])) unit = 'CALENDAR_DAYS';
  else if (/^semana/.test(unitText)) value *= 5;
  else if (/^mes/.test(unitText)) {
    value *= 30;
    unit = 'CALENDAR_DAYS';
  }
  const iso = unit === 'HOURS' ? `PT${value}H` : `P${value}D`;
  const rest = (text.slice(0, m.index) + text.slice(m.index + m[0].length)).replace(/\s{2,}/g, ' ').replace(/\s+([,.;])/g, '$1').trim();
  return { text: rest, sla: { value, unit, iso8601String: iso, isPeremptory: false, enabled: true } };
}

/** Texto legible del plazo ("10 días corridos"). */
export function slaLabel(sla: IsoDuration): string {
  const unit = sla.unit === 'HOURS' ? (sla.value === 1 ? 'hora' : 'horas') : sla.unit === 'CALENDAR_DAYS' ? 'días corridos' : 'días hábiles';
  return `${sla.value} ${unit}`;
}

const TOOL_PHRASE_PREFIX = String.raw`(?:\s*,?\s*\b(?:en|con|mediante|a\s+trav[eé]s\s+de|por|v[ií]a|desde|usando|utilizando)\s+(?:(?:el|la|los|las|un|una)\s+)?(?:(?:sistema|aplicativo|plataforma|herramienta|m[oó]dulo)\s+(?:de\s+)?)?)`;

/** Extrae la herramienta nombrada ("en el sistema SAP", "por correo electrónico") y la quita del texto. */
export function extractTool(text: string): { text: string; tool?: string } {
  for (const tool of TOOLS) {
    const phrase = new RegExp(`${TOOL_PHRASE_PREFIX}?(${tool.re.source})`, tool.re.flags.includes('i') ? 'i' : '');
    const m = phrase.exec(text);
    if (m) {
      const rest = (text.slice(0, m.index) + text.slice(m.index + m[0].length)).replace(/\s{2,}/g, ' ').trim();
      return { text: rest, tool: tool.name };
    }
  }
  // "en el sistema Xyz" con nombre propio
  const generic = /\s*,?\s*\b(?:en|con|mediante)\s+(?:el\s+)?sistema\s+([A-ZÁÉÍÓÚÑ][\w-]*(?:\s+[A-ZÁÉÍÓÚÑ][\w-]*)*)/.exec(text);
  if (generic) {
    const rest = (text.slice(0, generic.index) + text.slice(generic.index + generic[0].length)).replace(/\s{2,}/g, ' ').trim();
    return { text: rest, tool: generic[1] };
  }
  // "en el sistema" sin nombre: se quita del título, pero no se inventa la herramienta
  const unnamed = /\s*,?\s*\b(?:en|con|mediante)\s+(?:el\s+)?sistema\b(?!\s+[A-ZÁÉÍÓÚÑ])/i.exec(text);
  if (unnamed) {
    return { text: (text.slice(0, unnamed.index) + text.slice(unnamed.index + unnamed[0].length)).replace(/\s{2,}/g, ' ').trim() };
  }
  return { text };
}
