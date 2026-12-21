/**
 * Léxico del generador "Texto a BPMN" (PST-123): palabras que nunca son rol, conectores,
 * verbos por categoría, herramientas reconocidas y conjugaciones irregulares.
 */

/** Quita acentos y pasa a minúsculas (la ñ se conserva). */
export function fold(s: string): string {
  return s
    .toLowerCase()
    .replace(/ñ/g, '\u0001')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\u0001/g, 'ñ');
}

export const capitalize = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** Palabras que nunca son (ni empiezan) un rol. */
export const ROLE_STOPWORDS = new Set(
  [
    'el', 'la', 'los', 'las', 'lo', 'un', 'una', 'unos', 'unas', 'se', 'en', 'fin', 'si', 'sino', 'no', 'luego', 'proceso',
    'procedimiento', 'tramite', 'cuando', 'despues', 'finalmente', 'entonces', 'posteriormente', 'primero', 'segundo',
    'inicio', 'nota', 'paso', 'caso', 'de', 'del', 'a', 'al', 'y', 'e', 'o', 'u', 'que', 'para', 'por', 'con', 'una vez',
    'mientras', 'simultaneamente', 'paralelo', 'ademas', 'tambien', 'este', 'esta', 'ese', 'esa', 'todo', 'toda',
    'cada', 'otro', 'otra', 'sistema', 'ninguna', 'ninguno', 'alguna', 'alguno'
  ].map(fold)
);

/** Palabras de enlace permitidas dentro del nombre de un rol ("Mesa de Entradas", "Solicitante del Área"). */
export const ROLE_LINKERS = new Set(['de', 'del', 'la', 'las', 'los', 'el']);

/** Sustantivos frecuentes terminados en -a/-e que nunca funcionan como verbo finito tras artículo o en área (C7). */
export const NON_VERB_NOUNS = new Set(
  [
    'area', 'gerencia', 'direccion', 'mesa', 'oficina', 'unidad', 'departamento', 'sector', 'jefatura',
    'presidencia', 'secretaria', 'subsecretaria', 'tesoreria', 'contaduria', 'compras', 'finanzas', 'calidad',
    'produccion', 'abastecimiento', 'logistica', 'infraestructura', 'sistema', 'persona', 'empresa', 'gente',
    'parte', 'base', 'clase', 'fase', 'etapa', 'ruta', 'lista', 'acta', 'carta', 'orden', 'fecha', 'hora',
    'nota', 'tarjeta', 'regla', 'meta', 'obra', 'fila', 'rama', 'salida', 'entrada', 'forma', 'vista',
    'prueba', 'causa', 'norma', 'guia', 'hoja', 'caja', 'linea', 'solicitud', 'cotizacion', 'especificacion',
    'necesidad', 'evaluacion', 'conformidad', 'monto', 'pago', 'deposito'
  ].map(fold)
);

/** Palabras funcionales: nunca son el verbo que cierra el sujeto. */
export const FUNCTION_WORDS = new Set(
  [
    'de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'a', 'al', 'que', 'un', 'una', 'unos', 'unas', 'en', 'por', 'para',
    'con', 'se', 'le', 'les', 'lo', 'su', 'sus', 'como', 'si', 'no', 'o', 'u', 'sin', 'sobre', 'entre', 'hasta', 'desde'
  ].map(fold)
);

export const ARTICLES = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas']);
export const CLITICS = new Set(['le', 'les', 'lo', 'la', 'los', 'las', 'se']);

/** Destinatarios que se omiten en el título ("notifica al ciudadano el rechazo" → "Notificar rechazo"). */
export const RECIPIENT_NOUNS = new Set(
  ['ciudadano', 'ciudadana', 'presentante', 'solicitante', 'interesado', 'interesada', 'usuario', 'usuaria', 'cliente',
    'contribuyente', 'proveedores', 'vecino', 'vecina', 'beneficiario', 'beneficiaria', 'administrado', 'requirente'].map(fold)
);

/** Verbos (infinitivo) que crean un Punto de Control de Calidad. */
export const QUALITY_VERBS = new Set(['controlar', 'verificar', 'inspeccionar', 'auditar', 'validar', 'constatar', 'comprobar']);

/** Verbos de cierre: en una rama o en el último paso terminan el proceso. */
export const TERMINAL_VERBS = new Set(['archivar', 'rechazar', 'denegar', 'desestimar', 'anular', 'cancelar', 'finalizar', 'concluir', 'terminar']);

/** Verbos físicos y objetos físicos para las Tareas Manuales. */
export const PHYSICAL_VERBS = new Set(['recibir', 'devolver', 'entregar', 'trasladar', 'despachar', 'embalar', 'almacenar', 'retirar', 'transportar', 'acondicionar', 'estibar']);
export const PHYSICAL_OBJECT_RE = /\b(mercader[ií]as?|bienes|materiales?|paquetes?|insumos|muestras?|productos?|equipos?|cajas?|bultos?|en papel|f[ií]sicamente|documentaci[oó]n f[ií]sica)\b/i;

/** Valores de nivel para las decisiones de N vías ("¿Nivel de riesgo?"). */
export const LEVEL_VALUES = new Set(['bajo', 'baja', 'medio', 'media', 'alto', 'alta', 'critico', 'critica', 'leve', 'moderado', 'moderada', 'grave']);

const NUMBER_WORDS: Record<string, number> = {
  un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  once: 11, doce: 12, quince: 15, veinte: 20, treinta: 30, cuarenta: 40, sesenta: 60, noventa: 90
};
export const NUMBER_WORD_PATTERN = Object.keys(NUMBER_WORDS).join('|');
export function parseNumberWord(raw: string): number {
  const r = fold(raw);
  return /^\d+$/.test(r) ? parseInt(r, 10) : NUMBER_WORDS[r] || 1;
}

/** Herramientas reconocidas: patrón → nombre canónico. */
export const TOOLS: Array<{ re: RegExp; name: string }> = [
  { re: /\bSAP\b/, name: 'SAP' },
  { re: /\bGDE\b/, name: 'GDE' },
  { re: /\bERP\b/i, name: 'ERP' },
  { re: /\bexcel\b|\bplanilla de c[aá]lculo\b/i, name: 'Excel' },
  { re: /\bcorreo electr[oó]nico\b|\be-?mail\b|\bmail\b/i, name: 'Correo electrónico' },
  { re: /\bportal web\b|\bla web\b|\bp[aá]gina web\b|\bsitio web\b/i, name: 'Portal web' },
  { re: /\bwhats ?app\b/i, name: 'WhatsApp' }
];

// ---------------------------------------------------------------------------
// Conjugación
// ---------------------------------------------------------------------------

/** 3.ª persona → infinitivo para los irregulares y los de diptongo más usados en procedimientos. */
const IRREGULAR_3RD: Record<string, string> = {
  es: 'ser', esta: 'estar', va: 'ir', da: 'dar', ve: 'ver', preve: 'prever', hace: 'hacer', tiene: 'tener', pone: 'poner',
  dice: 'decir', vuelve: 'volver', devuelve: 'devolver', resuelve: 'resolver', mueve: 'mover', promueve: 'promover',
  remueve: 'remover', cierra: 'cerrar', comienza: 'comenzar', empieza: 'empezar', pide: 'pedir', impide: 'impedir',
  mide: 'medir', expide: 'expedir', despide: 'despedir', sigue: 'seguir', persigue: 'perseguir', prosigue: 'proseguir',
  elige: 'elegir', corrige: 'corregir', dirige: 'dirigir', exige: 'exigir', requiere: 'requerir', adquiere: 'adquirir',
  sugiere: 'sugerir', provee: 'proveer', lee: 'leer', obtiene: 'obtener', mantiene: 'mantener', contiene: 'contener',
  retiene: 'retener', sostiene: 'sostener', propone: 'proponer', dispone: 'disponer', expone: 'exponer',
  compone: 'componer', repone: 'reponer', impone: 'imponer', produce: 'producir', reduce: 'reducir', traduce: 'traducir',
  conduce: 'conducir', introduce: 'introducir', deduce: 'deducir', incluye: 'incluir', concluye: 'concluir',
  distribuye: 'distribuir', construye: 'construir', contribuye: 'contribuir', sustituye: 'sustituir',
  restituye: 'restituir', atribuye: 'atribuir', instruye: 'instruir', aprueba: 'aprobar', prueba: 'probar',
  comprueba: 'comprobar', encuentra: 'encontrar', muestra: 'mostrar', demuestra: 'demostrar', cuenta: 'contar',
  recuerda: 'recordar', acuerda: 'acordar', renueva: 'renovar', piensa: 'pensar', entiende: 'entender',
  extiende: 'extender', atiende: 'atender', defiende: 'defender', pierde: 'perder', reune: 'reunir', envia: 'enviar',
  evalua: 'evaluar', continua: 'continuar', actua: 'actuar', gradua: 'graduar', acentua: 'acentuar', oye: 'oir',
  interviene: 'intervenir', convierte: 'convertir', advierte: 'advertir', invierte: 'invertir', confiere: 'conferir',
  difiere: 'diferir', transfiere: 'transferir', refiere: 'referir', prefiere: 'preferir', concierta: 'concertar',
  suelta: 'soltar', resta: 'restar', sirve: 'servir', viste: 'vestir', repite: 'repetir', compite: 'competir'
};

/** Verbos en -ir cuya 3.ª persona termina en -e (el resto de las -e se toman como -er). */
const IR_STEMS = new Set([
  'emit', 'recib', 'remit', 'decid', 'imprim', 'cumpl', 'asum', 'suscrib', 'inscrib', 'describ', 'escrib', 'transcrib',
  'prescrib', 'sub', 'divid', 'defin', 'permit', 'admit', 'transmit', 'omit', 'añad', 'abr', 'part', 'compart', 'repart',
  'insist', 'exist', 'consist', 'coincid', 'ocurr', 'discut', 'resid', 'distingu', 'persuad', 'invad', 'exhib', 'cubr',
  'descubr', 'unific', 'reun', 'percib', 'conced', 'difund', 'confund', 'fund', 'sum', 'consum', 'presum', 'reasum',
  'surt', 'urd', 'viv', 'escup', 'adjud', 'sacud', 'acud', 'eleg', 'exig', 'dirig', 'corrig', 'infring', 'restring',
  'fing', 'ced', 'reced', 'impart'
]);
// "conced", "ced" y "reced" son -er en realidad: se excluyen abajo.
const ER_OVERRIDES = new Set(['conced', 'ced', 'reced', 'fund', 'sum', 'consum', 'presum', 'unific']);

/** Convierte una forma conjugada en 3.ª persona (singular o plural) al infinitivo. */
export function toInfinitive(word: string): string {
  const w = fold(word);
  if (/(ar|er|ir)$/.test(w) && w.length > 3) return w;
  if (IRREGULAR_3RD[w]) return IRREGULAR_3RD[w];
  const plural = /[ae]n$/.test(w) && w.length > 3;
  const base = plural ? w.slice(0, -1) : w;
  if (IRREGULAR_3RD[base]) return IRREGULAR_3RD[base];
  if (base.endsWith('a')) return `${base.slice(0, -1)}ar`;
  if (base.endsWith('e')) {
    const stem = base.slice(0, -1);
    if (IR_STEMS.has(stem) && !ER_OVERRIDES.has(stem)) return `${stem}ir`;
    return `${stem}er`;
  }
  return w;
}

const IRREGULAR_PARTICIPLES: Record<string, string> = {
  abrir: 'abierto', escribir: 'escrito', inscribir: 'inscrito', describir: 'descrito', resolver: 'resuelto',
  devolver: 'devuelto', volver: 'vuelto', hacer: 'hecho', poner: 'puesto', proponer: 'propuesto', disponer: 'dispuesto',
  decir: 'dicho', ver: 'visto', prever: 'previsto', cubrir: 'cubierto', imprimir: 'impreso', romper: 'roto'
};

/** Participio concordado ("presentar", fem, plural → "presentadas"). */
export function toParticiple(infinitive: string, feminine: boolean, plural: boolean): string {
  const inf = fold(infinitive);
  let p = IRREGULAR_PARTICIPLES[inf];
  if (!p) {
    if (inf.endsWith('ar')) p = `${inf.slice(0, -2)}ado`;
    else if (/[ei]r$/.test(inf)) p = `${inf.slice(0, -2)}${/[aeo]$/.test(inf.slice(0, -2)) ? 'ído' : 'ido'}`;
    else p = inf;
  }
  if (feminine) p = `${p.slice(0, -1)}a`;
  if (plural) p = `${p}s`;
  return p;
}

/** ¿Parece un verbo conjugado en 3.ª persona? Se usa para cortar el sujeto. */
export function looksLikeVerb(word: string): boolean {
  const w = fold(word.replace(/[,.;:]$/, ''));
  if (!w || FUNCTION_WORDS.has(w) || NON_VERB_NOUNS.has(w) || /\d/.test(w)) return false;
  if (IRREGULAR_3RD[w]) return true;
  return /(a|e|an|en)$/.test(w) && w.length >= 3;
}

/** Género gramatical por artículo o, si no hay, por la terminación del sustantivo. */
export function genderOf(article: string | undefined, noun: string): { feminine: boolean; plural: boolean } {
  const a = fold(article || '');
  if (a) return { feminine: /^(la|las|una|unas)$/.test(a), plural: /s$/.test(a) };
  const n = fold(noun);
  return { feminine: /(a|cion|sion|dad|tud)s?$/.test(n), plural: /s$/.test(n) && !/(is|us|sis)$/.test(n) };
}
