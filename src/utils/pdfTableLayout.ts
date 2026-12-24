/**
 * Helpers puros de diagramación tabular para el Manual PDF ISO 9001 (C5).
 * Permiten calcular anchos de columnas, particionar matrices RACI anchas,
 * envolver textos sin truncamientos y sanear caracteres incompatibles con Helvetica WinAnsi.
 */

export type PdfPageOrientation = 'portrait' | 'landscape';

export interface PdfTableColumnSpec {
  key: string;
  label: string;
  width: number;
  align?: 'left' | 'center';
}

export interface RaciRoleColumnInput {
  id: string;
  name: string;
  laneName?: string;
  colorHex?: string;
}

export interface RaciTableBlock<T extends RaciRoleColumnInput = RaciRoleColumnInput> {
  blockIndex: number;
  totalBlocks: number;
  orientation: PdfPageOrientation;
  pageWidthMm: number;
  usableWidthMm: number;
  idColWidth: number;
  activityColWidth: number;
  roleColWidth: number;
  roles: T[];
  columns: PdfTableColumnSpec[];
}

export interface RaciLayoutPlan<T extends RaciRoleColumnInput = RaciRoleColumnInput> {
  orientation: PdfPageOrientation;
  pageWidthMm: number;
  usableWidthMm: number;
  blocks: RaciTableBlock<T>[];
}

export const A4_PORTRAIT_WIDTH_MM = 210;
export const A4_LANDSCAPE_WIDTH_MM = 297;
export const MANUAL_PDF_MARGIN_X_MM = 14;

/**
 * Formatea el título de una columna RACI priorizando siempre el área (carril)
 * y agregando el cargo cuando difiere, para evitar encabezados duplicados
 * cuando varias unidades del organigrama comparten cargo (ej. "Responsable de Unidad", C5).
 */
export function formatRaciColumnLabel(
  role: Pick<RaciRoleColumnInput, 'id' | 'name' | 'laneName'>,
  mode: 'multiline' | 'inline' = 'inline'
): string {
  const area = (role.laneName || '').trim();
  const cargo = (role.name || '').trim();

  if (area && cargo && area.toLowerCase() !== cargo.toLowerCase()) {
    return mode === 'multiline' ? `${area}\n(${cargo})` : `${area} (${cargo})`;
  }
  return area || cargo || role.id || 'Sin definir';
}

/**
 * Reemplaza glifos Unicode fuera de WinAnsi (como '➔' U+2794 en jsPDF Helvetica)
 * por equivalentes ASCII/Latin-1 seguros sin alterar tildes ni eñes.
 */
export function sanitizePdfText(raw: string | null | undefined): string {
  if (!raw) return '';
  return String(raw)
    .replace(/[\u2794\u2192\u279C\u27A1\u21D2]/g, '->')
    .replace(/[\u2190\u2B05\u21D0]/g, '<-')
    .replace(/[\u2713\u2714]/g, 'OK')
    .replace(/[\u2010-\u2012]/g, '-')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/**
 * Calcula las 6 columnas de la Matriz SIPOC para que cubran exactamente usableWidthMm.
 */
export function computeSipocTableColumns(usableWidthMm = A4_PORTRAIT_WIDTH_MM - MANUAL_PDF_MARGIN_X_MM * 2): PdfTableColumnSpec[] {
  const base: Array<{ key: string; label: string; ratio: number; align?: 'left' | 'center' }> = [
    { key: 'standardId', label: 'ID', ratio: 18 / 182, align: 'center' },
    { key: 'supplier', label: 'Proveedor (S)', ratio: 28 / 182, align: 'left' },
    { key: 'input', label: 'Entrada (I)', ratio: 34 / 182, align: 'left' },
    { key: 'processStage', label: 'Actividad (P)', ratio: 42 / 182, align: 'left' },
    { key: 'output', label: 'Salida (O)', ratio: 34 / 182, align: 'left' },
    { key: 'customer', label: 'Cliente (C)', ratio: 26 / 182, align: 'left' }
  ];

  const columns: PdfTableColumnSpec[] = [];
  let accumulated = 0;
  for (let i = 0; i < base.length; i++) {
    const col = base[i];
    const width =
      i === base.length - 1
        ? Number((usableWidthMm - accumulated).toFixed(2))
        : Number((usableWidthMm * col.ratio).toFixed(2));
    accumulated += width;
    columns.push({
      key: col.key,
      label: col.label,
      width,
      align: col.align
    });
  }
  return columns;
}

/**
 * Calcula las 6 columnas de la Matriz de Riesgos Operativos (A7)
 * para que cubran exactamente usableWidthMm (A4 vertical = 182 mm).
 */
export function computeRiskTableColumns(
  usableWidthMm = A4_PORTRAIT_WIDTH_MM - MANUAL_PDF_MARGIN_X_MM * 2
): PdfTableColumnSpec[] {
  const base: Array<{ key: string; label: string; ratio: number; align?: 'left' | 'center' }> = [
    { key: 'riskId', label: 'ID', ratio: 16 / 182, align: 'center' },
    { key: 'activity', label: 'Actividad', ratio: 34 / 182, align: 'left' },
    { key: 'riskDescription', label: 'Riesgo', ratio: 44 / 182, align: 'left' },
    { key: 'probability', label: 'Probabilidad', ratio: 20 / 182, align: 'center' },
    { key: 'impact', label: 'Impacto', ratio: 18 / 182, align: 'center' },
    { key: 'mitigatingControl', label: 'Control Mitigante', ratio: 50 / 182, align: 'left' }
  ];

  const columns: PdfTableColumnSpec[] = [];
  let accumulated = 0;
  for (let i = 0; i < base.length; i++) {
    const col = base[i];
    const width =
      i === base.length - 1
        ? Number((usableWidthMm - accumulated).toFixed(2))
        : Number((usableWidthMm * col.ratio).toFixed(2));
    accumulated += width;
    columns.push({
      key: col.key,
      label: col.label,
      width,
      align: col.align
    });
  }
  return columns;
}

/**
 * Planifica el diseño de la Matriz RACI según cantidad de áreas/roles:
 * - Hasta 4 áreas: Vertical A4 en un solo bloque.
 * - Más de 4 áreas: Apaisada A4; si supera maxRolesPerBlock (por defecto 6),
 *   divide en bloques horizontales balanceados repitiendo siempre ID + Actividad.
 */
export function planRaciTableBlocks<T extends RaciRoleColumnInput>(
  roles: T[],
  options?: { marginX?: number; maxRolesPerBlock?: number }
): RaciLayoutPlan<T> {
  const marginX = options?.marginX ?? MANUAL_PDF_MARGIN_X_MM;
  const maxRolesPerBlock = Math.max(1, options?.maxRolesPerBlock ?? 6);
  const orientation: PdfPageOrientation = roles.length > 4 ? 'landscape' : 'portrait';
  const pageWidthMm = orientation === 'landscape' ? A4_LANDSCAPE_WIDTH_MM : A4_PORTRAIT_WIDTH_MM;
  const usableWidthMm = pageWidthMm - marginX * 2;

  if (roles.length === 0) {
    return {
      orientation,
      pageWidthMm,
      usableWidthMm,
      blocks: []
    };
  }

  const blockCount = Math.max(1, Math.ceil(roles.length / maxRolesPerBlock));
  const rolesPerBlock = Math.ceil(roles.length / blockCount);

  const idColWidth = orientation === 'landscape' ? 20 : 18;
  const activityColWidth = orientation === 'landscape' ? 75 : 64;
  const remainingForRoles = Math.max(30, usableWidthMm - idColWidth - activityColWidth);

  const blocks: RaciTableBlock<T>[] = [];
  for (let b = 0; b < blockCount; b++) {
    const start = b * rolesPerBlock;
    const slice = roles.slice(start, start + rolesPerBlock);
    if (slice.length === 0) continue;

    const rawRoleWidth = remainingForRoles / slice.length;
    const columns: PdfTableColumnSpec[] = [
      { key: 'standardId', label: 'ID', width: idColWidth, align: 'center' },
      { key: 'title', label: 'Actividad / Etapa', width: activityColWidth, align: 'left' }
    ];

    let usedRoleWidth = 0;
    for (let i = 0; i < slice.length; i++) {
      const role = slice[i];
      const w =
        i === slice.length - 1
          ? Number((remainingForRoles - usedRoleWidth).toFixed(2))
          : Number(rawRoleWidth.toFixed(2));
      usedRoleWidth += w;
      columns.push({
        key: `role:${role.id}`,
        label: sanitizePdfText(formatRaciColumnLabel(role, 'multiline')),
        width: w,
        align: 'center'
      });
    }

    blocks.push({
      blockIndex: blocks.length,
      totalBlocks: 0, // se completa abajo
      orientation,
      pageWidthMm,
      usableWidthMm,
      idColWidth,
      activityColWidth,
      roleColWidth: Number(rawRoleWidth.toFixed(2)),
      roles: slice,
      columns
    });
  }

  for (const blk of blocks) {
    blk.totalBlocks = blocks.length;
  }

  return {
    orientation,
    pageWidthMm,
    usableWidthMm,
    blocks
  };
}

/**
 * Calcula la altura necesaria (en mm) de una fila tabular multi-línea según la celda más alta.
 */
export function computeWrappedRowHeight(
  cellLineCounts: number[],
  lineHeightMm = 3.6,
  paddingY = 2.2,
  minHeightMm = 7.5
): number {
  const maxLines = Math.max(1, ...cellLineCounts);
  return Math.max(minHeightMm, Number((maxLines * lineHeightMm + paddingY * 2).toFixed(2)));
}

/**
 * Calcula el alto mínimo necesario para las tarjetas de firmantes sin truncar nombres ni cargos.
 */
export function computeSignatureCardsHeight(
  cards: Array<{ nameLineCount: number; roleLineCount: number }>,
  baseHeaderAndSignLineMm = 17.5,
  nameLineHeightMm = 3.6,
  roleLineHeightMm = 3.2,
  bottomPaddingMm = 2.5,
  minHeightMm = 26
): number {
  let maxCardHeight = minHeightMm;
  for (const card of cards) {
    const h =
      baseHeaderAndSignLineMm +
      Math.max(1, card.nameLineCount) * nameLineHeightMm +
      Math.max(1, card.roleLineCount) * roleLineHeightMm +
      bottomPaddingMm;
    if (h > maxCardHeight) maxCardHeight = h;
  }
  return Number(maxCardHeight.toFixed(2));
}
