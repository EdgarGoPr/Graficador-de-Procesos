import {
  formatOrgDateTime24h,
  formatOrgVersion,
  type OrgChartFile,
  type OrgChartStatus
} from '../types/orgChart';

const ORG_STATUS_LABEL_MAP: Record<OrgChartStatus, string> = {
  DRAFT: 'Borrador',
  IN_REVIEW: 'En Revisión',
  APPROVED: 'Aprobado',
  EFFECTIVE: 'Vigente'
};

export const ORG_UNIT_CODE_BADGE_CLASS =
  'inline-flex items-center whitespace-nowrap leading-none px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border shrink-0 mt-0.5';

export interface OrgUnitCardVisualState {
  showSelected: boolean;
  borderColor?: string;
  cardClassName: string;
}

/**
 * Resuelve las clases y borde de la tarjeta de unidad en pantalla vs exportación PNG (U9).
 * Al exportar PNG elimina recuadro/anillo de selección, hover y transiciones CSS para que
 * el resultado sea idéntico con o sin unidad seleccionada.
 */
export function resolveOrgUnitCardVisualState(params: {
  selected: boolean;
  isExporting: boolean;
  isStaff: boolean;
  accent: string;
}): OrgUnitCardVisualState {
  const showSelected = Boolean(params.selected && !params.isExporting);
  const transitionClass = params.isExporting ? 'transition-none' : 'transition-all';
  const stateClasses = params.isExporting
    ? 'border-theme-border'
    : showSelected
      ? 'ring-2 ring-offset-1 ring-theme-accent/50 shadow-xl'
      : 'border-theme-border hover:border-theme-accent/50';
  const staffClass = params.isStaff ? ' border-dashed' : '';

  return {
    showSelected,
    borderColor: showSelected ? params.accent : undefined,
    cardClassName: `relative rounded-xl bg-theme-surface border-2 ${transitionClass} shadow-lg select-none overflow-visible ${stateClasses}${staffClass}`
  };
}

export interface OrgChartPngHeaderInfo {
  title: string;
  subtitle: string;
  code: string;
  versionLabel: string;
  statusLabel: string;
  dateLabel: string;
}

/**
 * Construye los metadatos del membrete que encabeza el PNG exportado del organigrama (U9).
 */
export function buildOrgChartPngHeaderInfo(
  chart: Pick<OrgChartFile, 'title' | 'organizationName' | 'code' | 'version' | 'status'>,
  exportedAtIso: string = new Date().toISOString()
): OrgChartPngHeaderInfo {
  const title = (chart.title || '').trim() || 'Organigrama';
  const orgName = (chart.organizationName || '').trim();
  const code = (chart.code || '').trim() || 'ORG';
  const versionLabel = formatOrgVersion(chart.version);
  const statusLabel = ORG_STATUS_LABEL_MAP[chart.status || 'DRAFT'] || 'Borrador';
  const dateLabel = formatOrgDateTime24h(exportedAtIso);

  return {
    title,
    subtitle: orgName ? `${orgName} · Estructura Organizativa` : 'Estructura Organizativa',
    code,
    versionLabel,
    statusLabel,
    dateLabel
  };
}

export function isDarkCanvasHex(bgHex: string): boolean {
  const hex = (bgHex || '').trim().replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(hex)) return true;
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.5;
}

const ORG_HEADER_FONT_SAMPLE = 'ÁÉÍÓÚáéíóúñÑ0123456789·-:/()';

export interface OrgChartHeaderFontSpecs {
  titleFont: string;
  subtitleFont: string;
  pillFont: string;
  dateFont: string;
  loadSpecs: string[];
}

/**
 * Construye exactamente las mismas especificaciones de fuente (peso y tamaño escalado)
 * que utiliza `composeOrgChartCanvasWithHeader` para dibujar el membrete en `<canvas>`.
 */
export function buildOrgChartHeaderFontSpecs(scale: number = 1): OrgChartHeaderFontSpecs {
  const safeScale = Math.max(1, scale || 1);
  const titleFontPx = Math.round(20 * safeScale);
  const subFontPx = Math.round(13 * safeScale);
  const pillFontPx = Math.round(12 * safeScale);
  const dateFontPx = Math.round(11 * safeScale);

  return {
    titleFont: `700 ${titleFontPx}px Inter, system-ui, -apple-system, sans-serif`,
    subtitleFont: `500 ${subFontPx}px Inter, system-ui, -apple-system, sans-serif`,
    pillFont: `700 ${pillFontPx}px "JetBrains Mono", ui-monospace, monospace`,
    dateFont: `500 ${dateFontPx}px Inter, system-ui, -apple-system, sans-serif`,
    loadSpecs: [
      `700 ${titleFontPx}px Inter`,
      `500 ${subFontPx}px Inter`,
      `600 ${pillFontPx}px "JetBrains Mono"`,
      `700 ${pillFontPx}px "JetBrains Mono"`,
      `500 ${dateFontPx}px Inter`
    ]
  };
}

/**
 * Solicita explícitamente por `document.fonts.load()` cada peso y tamaño del membrete
 * antes de dibujarlo en `<canvas>` 2D, con un tiempo máximo de espera para nunca bloquear
 * la exportación si una tipografía falla o demora (U9).
 */
export async function ensureOrgChartHeaderFontsLoaded(
  scale: number = 1,
  timeoutMs: number = 2000,
  fontFaceSet?: Pick<FontFaceSet, 'load'> | null
): Promise<void> {
  const fonts =
    fontFaceSet !== undefined
      ? fontFaceSet
      : typeof document !== 'undefined'
        ? document.fonts
        : undefined;

  if (!fonts || typeof fonts.load !== 'function') return;

  const { loadSpecs } = buildOrgChartHeaderFontSpecs(scale);
  const safeTimeout = Math.max(50, timeoutMs);
  let timerId: ReturnType<typeof setTimeout> | undefined;

  try {
    const loadAll = Promise.allSettled(
      loadSpecs.map((spec) =>
        Promise.resolve().then(() => fonts.load(spec, ORG_HEADER_FONT_SAMPLE))
      )
    ).then(() => undefined);

    const timeout = new Promise<void>((resolve) => {
      timerId = setTimeout(resolve, safeTimeout);
    });

    await Promise.race([loadAll, timeout]);
  } catch {
    // Continuar siempre la exportación aunque falle la carga de fuentes
  } finally {
    if (timerId !== undefined) clearTimeout(timerId);
  }
}

/**
 * Compone el canvas PNG del diagrama con un membrete limpio superior (título, código, versión, estado y fecha).
 */
export function composeOrgChartCanvasWithHeader(
  diagramCanvas: HTMLCanvasElement,
  header: OrgChartPngHeaderInfo,
  options: { backgroundColor: string; scale?: number }
): HTMLCanvasElement {
  const scale = Math.max(1, options.scale || 1);
  const padX = Math.round(36 * scale);
  const padBottom = Math.round(28 * scale);
  const headerH = Math.round(88 * scale);
  const minW = Math.round(920 * scale);
  const outW = Math.max(minW, diagramCanvas.width + padX * 2);
  const outH = headerH + diagramCanvas.height + padBottom;

  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const ctx = out.getContext('2d');
  if (!ctx) return diagramCanvas;

  const bg = options.backgroundColor || '#0f172a';
  const dark = isDarkCanvasHex(bg);
  const headerBg = dark ? '#111827' : '#f8fafc';
  const borderCol = dark ? '#334155' : '#cbd5e1';
  const titleCol = dark ? '#f8fafc' : '#0f172a';
  const mutedCol = dark ? '#94a3b8' : '#475569';
  const badgeBg = dark ? 'rgba(56, 189, 248, 0.16)' : '#e0f2fe';
  const badgeText = dark ? '#7dd3fc' : '#0369a1';

  // Fondo total
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, outW, outH);

  // Membrete superior
  ctx.fillStyle = headerBg;
  ctx.fillRect(0, 0, outW, headerH);
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = Math.max(1, Math.round(1.5 * scale));
  ctx.beginPath();
  ctx.moveTo(0, headerH - 1);
  ctx.lineTo(outW, headerH - 1);
  ctx.stroke();

  const rightReserve = Math.round(340 * scale);
  const fonts = buildOrgChartHeaderFontSpecs(scale);

  // Título y organización (izquierda)
  ctx.fillStyle = titleCol;
  ctx.font = fonts.titleFont;
  ctx.textBaseline = 'middle';
  ctx.fillText(header.title, padX, Math.round(30 * scale), outW - padX * 2 - rightReserve);

  ctx.fillStyle = mutedCol;
  ctx.font = fonts.subtitleFont;
  ctx.fillText(header.subtitle, padX, Math.round(60 * scale), outW - padX * 2 - rightReserve);

  // Metadatos documentales (derecha)
  const metaRight = `${header.code} · ${header.versionLabel} · ${header.statusLabel}`;
  ctx.font = fonts.pillFont;
  const metaW = ctx.measureText(metaRight).width + Math.round(20 * scale);
  const pillH = Math.round(26 * scale);
  const pillX = outW - padX - metaW;
  const pillY = Math.round(18 * scale);

  ctx.fillStyle = badgeBg;
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, metaW, pillH, Math.round(6 * scale));
    ctx.fill();
  } else {
    ctx.fillRect(pillX, pillY, metaW, pillH);
  }

  ctx.fillStyle = badgeText;
  ctx.textAlign = 'center';
  ctx.fillText(metaRight, pillX + metaW / 2, pillY + pillH / 2 + 1);

  ctx.textAlign = 'right';
  ctx.fillStyle = mutedCol;
  ctx.font = fonts.dateFont;
  ctx.fillText(`Emitido: ${header.dateLabel}`, outW - padX, Math.round(62 * scale));

  // Diagrama centrado horizontalmente
  ctx.textAlign = 'left';
  const drawX = Math.round((outW - diagramCanvas.width) / 2);
  ctx.drawImage(diagramCanvas, drawX, headerH + Math.round(8 * scale));

  return out;
}
