import { actorOf, writeAudit } from '../audit.js';
import { requireUser } from '../authz.js';
import type { Ctx } from '../context.js';
import {
  badRequest,
  conflict,
  forbidden,
  notFound,
  oneOf,
  requireString,
  requireUuid,
  toIso
} from '../http.js';
import { isUniqueViolation, normalizeCode } from '../projectModel.js';
import { Router } from '../router.js';
import { DbUser, findUserById, parseModules } from '../users.js';

const MAX_ORG_CHART_BYTES = 4 * 1024 * 1024;
const ORG_STATUSES = ['DRAFT', 'IN_REVIEW', 'APPROVED', 'EFFECTIVE'] as const;
const ORG_DIRECTIONS = ['TB', 'LR'] as const;
const ORG_PERMISSIONS = ['READ_ONLY', 'EDITOR', 'APPROVER'] as const;
const ORG_HIERARCHY_RANK: Record<string, number> = {
  EXECUTIVE: 5,
  MANAGEMENT: 4,
  DEPARTMENT: 3,
  OFFICE: 2,
  POSITION: 1,
  STAFF: 0
};

function findOrgStructureIssues(nodes: any[]): string[] {
  const issues: string[] = [];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const roots = nodes.filter((n) => !n.parentId || !byId.has(n.parentId));
  if (roots.length > 1) {
    issues.push(`Hay ${roots.length} unidades raíz.`);
  }
  for (const n of nodes) {
    const isStaff = Boolean(n.isStaff || n.unitKind === 'STAFF');
    if (isStaff && nodes.some((c) => c.parentId === n.id)) {
      issues.push(`${n.code} (${n.name}) es Staff con subordinados.`);
    }
    if (!n.parentId) continue;
    const parent = byId.get(n.parentId);
    if (!parent) continue;
    const parentIsStaff = Boolean(parent.isStaff || parent.unitKind === 'STAFF');
    if (parentIsStaff || parent.unitKind === 'POSITION') {
      issues.push(`${n.code} depende de ${parent.code} (Staff o Puesto/Cargo).`);
      continue;
    }
    if (!isStaff) {
      const pRank = ORG_HIERARCHY_RANK[parent.unitKind] ?? 0;
      const cRank = ORG_HIERARCHY_RANK[n.unitKind] ?? 0;
      if (pRank <= cRank) {
        issues.push(`${n.code} tiene jerarquía igual o superior a su padre ${parent.code}.`);
      }
    }
  }
  return issues;
}

type OrgPermission = (typeof ORG_PERMISSIONS)[number];

function normalizeOrgVersion(raw: unknown): string {
  const clean = typeof raw === 'string' ? raw.trim().replace(/^v/i, '') : '';
  const match = /^(\d+)(?:\.(\d+))?$/.exec(clean);
  if (!match) return '1.0';
  return `${parseInt(match[1], 10)}.${parseInt(match[2] || '0', 10)}`;
}

function bumpMinorOrgVersion(raw: unknown): string {
  const norm = normalizeOrgVersion(raw);
  const [maj, min] = norm.split('.').map((n) => parseInt(n, 10));
  return `${maj}.${(Number.isFinite(min) ? min : 0) + 1}`;
}

function bumpMajorOrgVersion(raw: unknown): string {
  const norm = normalizeOrgVersion(raw);
  const [maj] = norm.split('.').map((n) => parseInt(n, 10));
  return `${(Number.isFinite(maj) ? maj : 1) + 1}.0`;
}

interface OrgChartAccess {
  exists: boolean;
  id: string;
  code: string;
  ownerUserId: string | null;
  isOwner: boolean;
  permission: OrgPermission;
}

function parseJson(raw: unknown): any {
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  return raw;
}

function hasOrgModule(user: DbUser): boolean {
  if (user.role === 'ADMIN') return true;
  return parseModules(user.allowed_modules).includes('ORG_CHARTS');
}

function requireOrgModule(user: DbUser): void {
  if (!hasOrgModule(user)) {
    throw forbidden('Tu cuenta no tiene habilitado el módulo de Organigramas.');
  }
}

async function nextFreeOrgCode(ctx: Ctx): Promise<string> {
  const rows = await ctx.db.query<{ n: number }>(
    `SELECT coalesce(max((substring(code from '^[Oo][Rr][Gg]-(\\d+)$'))::int), 0) + 1 AS n
       FROM org_charts WHERE code ~* '^ORG-\\d+$'`
  );
  return `ORG-${String(Number(rows[0]?.n) || 1).padStart(4, '0')}`;
}

async function findOrgChartByCode(
  ctx: Ctx,
  code: string,
  excludeId: string | null = null
): Promise<{ id: string; title: string } | null> {
  const rows = await ctx.db.query(
    `SELECT id::text AS id, title
       FROM org_charts
      WHERE upper(trim(code)) = upper(trim($1))
        AND ($2::text IS NULL OR id::text <> $2::text)
      LIMIT 1`,
    [code, excludeId]
  );
  return rows[0] ? { id: rows[0].id, title: rows[0].title || 'sin título' } : null;
}

async function getOrgChartAccess(ctx: Ctx, user: DbUser, id: string): Promise<OrgChartAccess | null> {
  const rows = await ctx.db.query<{
    id: string;
    code: string;
    owner_user_id: string | null;
    permission_level: OrgPermission | null;
  }>(
    `SELECT o.id::text AS id, o.code, o.owner_user_id::text AS owner_user_id, m.permission_level
       FROM org_charts o
       LEFT JOIN org_chart_members m ON m.org_chart_id = o.id AND m.user_id::text = $2
      WHERE o.id::text = $1
      LIMIT 1`,
    [id, user.id]
  );
  if (rows.length === 0) return null;
  const row = rows[0];
  const isOwner = !!row.owner_user_id && row.owner_user_id === user.id;
  const permission: OrgPermission =
    user.role === 'ADMIN' || isOwner || row.permission_level === 'APPROVER'
      ? 'APPROVER'
      : row.permission_level === 'EDITOR'
        ? 'EDITOR'
        : 'READ_ONLY';

  return {
    exists: true,
    id: row.id,
    code: row.code,
    ownerUserId: row.owner_user_id,
    isOwner,
    permission
  };
}

function sanitizeCodeCounters(raw: unknown, nodes: any[]): Record<string, number> {
  const counters: Record<string, number> = { UO: 0, STF: 0, CRG: 0 };
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      const val = Number(v);
      if (Number.isFinite(val) && val > 0) {
        counters[k.toUpperCase()] = Math.floor(val);
      }
    }
  }
  const re = /^(UO|STF|CRG)-(\d+)$/i;
  for (const n of nodes) {
    const m = re.exec(typeof n?.code === 'string' ? n.code.trim() : '');
    if (m) {
      const prefix = m[1].toUpperCase();
      const num = parseInt(m[2], 10);
      if (num > (counters[prefix] || 0)) counters[prefix] = num;
    }
  }
  return counters;
}

function sanitizeAndValidateNodes(rawNodes: any[], currentChartId?: string): any[] {
  const seenCodes = new Set<string>();
  return rawNodes.map((rawNode) => {
    if (!rawNode || typeof rawNode !== 'object' || Array.isArray(rawNode)) {
      throw badRequest('Cada unidad del organigrama debe ser un objeto válido.');
    }
    const name = typeof rawNode.name === 'string' ? rawNode.name.trim().slice(0, 200) : '';
    if (!name) {
      throw badRequest('Todas las unidades deben tener un nombre no vacío.');
    }
    const code = typeof rawNode.code === 'string' ? rawNode.code.trim().slice(0, 40) : '';
    if (code) {
      const normCode = code.toUpperCase();
      if (seenCodes.has(normCode)) {
        throw badRequest(`Hay códigos de unidad repetidos (${code}). Cada unidad debe tener un código único.`);
      }
      seenCodes.add(normCode);
    }
    const roleTitle =
      typeof rawNode.roleTitle === 'string' && rawNode.roleTitle.trim()
        ? rawNode.roleTitle.trim().slice(0, 200)
        : undefined;
    const holderName =
      typeof rawNode.holderName === 'string' && rawNode.holderName.trim()
        ? rawNode.holderName.trim().slice(0, 200)
        : undefined;
    const description =
      typeof rawNode.description === 'string' && rawNode.description.trim()
        ? rawNode.description.trim().slice(0, 2000)
        : undefined;
    const linkedOrgChartId =
      typeof rawNode.linkedOrgChartId === 'string' && rawNode.linkedOrgChartId.trim()
        ? rawNode.linkedOrgChartId.trim()
        : undefined;

    if (currentChartId && linkedOrgChartId === currentChartId) {
      throw badRequest('Un organigrama no puede vincularse consigo mismo como sub-organigrama.');
    }

    return {
      ...rawNode,
      code,
      name,
      ...(roleTitle !== undefined ? { roleTitle } : { roleTitle: undefined }),
      ...(holderName !== undefined ? { holderName } : { holderName: undefined }),
      ...(description !== undefined ? { description } : { description: undefined }),
      ...(linkedOrgChartId !== undefined ? { linkedOrgChartId } : { linkedOrgChartId: undefined })
    };
  });
}

async function assertNoSubOrgCycles(ctx: Ctx, chartId: string, nodes: any[]): Promise<void> {
  const directTargets = Array.from(
    new Set(nodes.map((n) => n.linkedOrgChartId).filter((id): id is string => Boolean(id)))
  );
  if (directTargets.length === 0) return;
  if (directTargets.includes(chartId)) {
    throw badRequest('Un organigrama no puede vincularse consigo mismo como sub-organigrama.');
  }

  const rows = await ctx.db.query<{ id: string; chart_data: unknown }>(
    `SELECT id::text AS id, chart_data FROM org_charts`
  );
  const adj = new Map<string, string[]>();
  for (const r of rows) {
    const data = parseJson(r.chart_data);
    const list: any[] = Array.isArray(data?.nodes) ? data.nodes : [];
    const targets = list
      .map((n) => (typeof n?.linkedOrgChartId === 'string' ? n.linkedOrgChartId.trim() : ''))
      .filter(Boolean);
    adj.set(r.id, targets);
  }
  adj.set(chartId, directTargets);

  const visited = new Set<string>();
  const queue = [...directTargets];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr === chartId) {
      throw badRequest('La vinculación de sub-organigrama genera una referencia circular (A → B → A).');
    }
    if (visited.has(curr)) continue;
    visited.add(curr);
    for (const next of adj.get(curr) || []) {
      if (!visited.has(next)) queue.push(next);
    }
  }
}

function validateOrgChartPayload(chart: any, currentChartId?: string): {
  title: string;
  organizationName: string;
  scopeUnit: string;
  status: (typeof ORG_STATUSES)[number];
  layoutDirection: (typeof ORG_DIRECTIONS)[number];
  version: string;
  authorName: string;
  preparedBy: string;
  preparedByUserId: string | undefined;
  reviewedBy: string;
  approvedBy: string;
  approvedAt: string | undefined;
  effectiveDate: string;
  changeReason: string;
  preventSelfApproval: boolean;
  blockApprovalWithWarnings: boolean;
  codeCounters: Record<string, number>;
  nodes: any[];
} {
  if (!chart || typeof chart !== 'object' || Array.isArray(chart)) {
    throw badRequest('Organigrama inválido.');
  }
  const title = requireString(chart.title, 'título', 200);
  if (!Array.isArray(chart.nodes)) {
    throw badRequest('El organigrama debe incluir un listado válido de unidades o cargos.');
  }
  if (JSON.stringify(chart).length > MAX_ORG_CHART_BYTES) {
    throw badRequest('El organigrama supera el tamaño máximo permitido (4 MB).');
  }
  const organizationName = typeof chart.organizationName === 'string' ? chart.organizationName.trim().slice(0, 200) : '';
  const scopeUnit = typeof chart.scopeUnit === 'string' ? chart.scopeUnit.trim().slice(0, 160) : '';
  const status = chart.status ? oneOf(chart.status, ORG_STATUSES, 'status') : 'DRAFT';
  const layoutDirection = chart.layoutDirection ? oneOf(chart.layoutDirection, ORG_DIRECTIONS, 'layoutDirection') : 'TB';
  const version = normalizeOrgVersion(chart.version);
  const authorName = typeof chart.authorName === 'string' ? chart.authorName.trim().slice(0, 150) : '';
  const preparedBy = typeof chart.preparedBy === 'string' ? chart.preparedBy.trim().slice(0, 150) : '';
  const preparedByUserId =
    typeof chart.preparedByUserId === 'string' && chart.preparedByUserId.trim()
      ? chart.preparedByUserId.trim().slice(0, 64)
      : undefined;
  const reviewedBy = typeof chart.reviewedBy === 'string' ? chart.reviewedBy.trim().slice(0, 150) : '';
  const approvedBy = typeof chart.approvedBy === 'string' ? chart.approvedBy.trim().slice(0, 150) : '';
  const approvedAt = typeof chart.approvedAt === 'string' && chart.approvedAt.trim() ? chart.approvedAt.trim() : undefined;
  const effectiveDate = typeof chart.effectiveDate === 'string' ? chart.effectiveDate.trim().slice(0, 32) : '';
  const changeReason = typeof chart.changeReason === 'string' ? chart.changeReason.trim().slice(0, 500) : '';
  const preventSelfApproval = Boolean(chart.preventSelfApproval);
  const blockApprovalWithWarnings = Boolean(chart.blockApprovalWithWarnings);
  const nodes = sanitizeAndValidateNodes(chart.nodes, currentChartId);
  const codeCounters = sanitizeCodeCounters(chart.codeCounters, nodes);

  return {
    title,
    organizationName,
    scopeUnit,
    status,
    layoutDirection,
    version,
    authorName,
    preparedBy,
    preparedByUserId,
    reviewedBy,
    approvedBy,
    approvedAt,
    effectiveDate,
    changeReason,
    preventSelfApproval,
    blockApprovalWithWarnings,
    codeCounters,
    nodes
  };
}

function rowToSummary(r: any, user: DbUser) {
  const isOwner = !!r.owner_user_id && r.owner_user_id === user.id;
  const myPermission: OrgPermission =
    user.role === 'ADMIN' || isOwner || r.permission_level === 'APPROVER'
      ? 'APPROVER'
      : r.permission_level === 'EDITOR'
        ? 'EDITOR'
        : 'READ_ONLY';
  return {
    id: r.id,
    code: r.code,
    title: r.title,
    organizationName: r.organization_name || '',
    scopeUnit: r.scope_unit || '',
    status: r.status || 'DRAFT',
    version: normalizeOrgVersion(r.version),
    nodeCount: Number(r.node_count) || 0,
    ownerUserId: r.owner_user_id || null,
    authorName: r.author_name || '',
    myPermission,
    isOwner,
    searchText: (() => {
      const data = parseJson(r.chart_data);
      const list: any[] = Array.isArray(data?.nodes) ? data.nodes : [];
      return list
        .flatMap((n) => [n?.code, n?.name, n?.holderName, n?.roleTitle])
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .join(' · ');
    })(),
    updatedAt: toIso(r.updated_at) || new Date().toISOString(),
    createdAt: toIso(r.created_at) || new Date().toISOString()
  };
}

async function recordOrgRevision(
  ctx: Ctx,
  orgChartId: string,
  chartData: Record<string, any>
): Promise<void> {
  await ctx.db.query(
    `INSERT INTO org_chart_revisions (
       org_chart_id, version, status, author_name, reviewed_by, approved_by,
       approved_at, effective_date, change_reason, snapshot, created_at
     ) VALUES (
       $1::uuid, $2, $3, $4, $5, $6,
       $7::timestamptz, $8, $9, $10::jsonb, $11::timestamptz
     )`,
    [
      orgChartId,
      normalizeOrgVersion(chartData.version),
      chartData.status || 'DRAFT',
      chartData.preparedBy || chartData.authorName || '',
      chartData.reviewedBy || '',
      chartData.approvedBy || '',
      chartData.approvedAt || null,
      chartData.effectiveDate || '',
      chartData.changeReason || '',
      JSON.stringify(chartData),
      chartData.updatedAt || new Date(ctx.now()).toISOString()
    ]
  );
}

async function insertOrgChart(
  ctx: Ctx,
  user: DbUser,
  requestedCode: string,
  payload: ReturnType<typeof validateOrgChartPayload>,
  rawChart: Record<string, any>
) {
  const now = new Date(ctx.now()).toISOString();
  let code = requestedCode && requestedCode.length <= 50 ? requestedCode : '';
  let codeReassignedFrom: string | null = null;
  if (code && (await findOrgChartByCode(ctx, code))) {
    codeReassignedFrom = code;
    code = '';
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    if (!code) code = await nextFreeOrgCode(ctx);
    const idRows = await ctx.db.query<{ id: string }>(`SELECT gen_random_uuid()::text AS id`);
    const id = idRows[0].id;
    const chartData = {
      ...rawChart,
      schemaVersion: '1.0.0',
      id,
      code,
      title: payload.title,
      organizationName: payload.organizationName,
      scopeUnit: payload.scopeUnit,
      layoutDirection: payload.layoutDirection,
      version: payload.version,
      status: payload.status,
      authorName: payload.authorName || user.full_name,
      preparedBy: payload.preparedBy || payload.authorName || user.full_name,
      preparedByUserId: payload.preparedByUserId || user.id,
      reviewedBy: payload.reviewedBy || '',
      approvedBy: payload.approvedBy || '',
      approvedAt: payload.approvedAt || undefined,
      effectiveDate: payload.effectiveDate || '',
      changeReason: payload.changeReason || 'Emisión inicial',
      preventSelfApproval: payload.preventSelfApproval,
      blockApprovalWithWarnings: payload.blockApprovalWithWarnings,
      ownerUserId: user.id,
      codeCounters: payload.codeCounters,
      createdAt: rawChart.createdAt || now,
      updatedAt: now,
      nodes: payload.nodes
    };
    try {
      await ctx.db.query(
        `INSERT INTO org_charts (
           id, code, title, organization_name, scope_unit, status, version,
           node_count, owner_user_id, author_name, chart_data, created_at, updated_at
         ) VALUES (
           $1::uuid, $2, $3, $4, $5, $6, $7,
           $8, $9::uuid, $10, $11::jsonb, $12::timestamptz, $12::timestamptz
         )`,
        [
          id,
          code,
          payload.title,
          payload.organizationName,
          payload.scopeUnit,
          payload.status,
          payload.version,
          payload.nodes.length,
          user.id,
          payload.authorName || user.full_name,
          JSON.stringify(chartData),
          now
        ]
      );
      await recordOrgRevision(ctx, id, chartData);
      return { id, code, orgChart: chartData, codeReassignedFrom };
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      if (!codeReassignedFrom && requestedCode) codeReassignedFrom = requestedCode;
      code = '';
    }
  }

  throw conflict('No se pudo asignar un código de organigrama libre. Reintentá.');
}

async function assertKeepsOrgEditor(
  ctx: Ctx,
  orgChartId: string,
  ownerUserId: string | null,
  excludingUserId: string
): Promise<void> {
  if (ownerUserId) return;
  const rows = await ctx.db.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM org_chart_members
      WHERE org_chart_id::text = $1 AND permission_level IN ('EDITOR', 'APPROVER') AND user_id::text <> $2`,
    [orgChartId, excludingUserId]
  );
  if ((Number(rows[0]?.n) || 0) === 0) {
    throw badRequest('El organigrama debe conservar al menos un editor.');
  }
}

export function registerOrgChartRoutes(router: Router): void {
  router.add('GET', '/org-charts', async (ctx) => {
    const user = await requireUser(ctx);
    const rows = await ctx.db.query(
      `SELECT o.id::text AS id, o.code, o.title, o.organization_name, o.scope_unit,
              o.status, o.version, o.node_count, o.owner_user_id::text AS owner_user_id,
              o.author_name, o.chart_data, o.created_at, o.updated_at, m.permission_level
         FROM org_charts o
         LEFT JOIN org_chart_members m ON m.org_chart_id = o.id AND m.user_id::text = $1
        ORDER BY o.updated_at DESC`,
      [user.id]
    );
    return { ok: true, orgCharts: rows.map((r) => rowToSummary(r, user)) };
  });

  // Índice de unidades, titulares y cargos de todos los organigramas (buscador global)
  router.add('GET', '/org-charts/search-index', async (ctx) => {
    await requireUser(ctx);
    const rows = await ctx.db.query<{
      id: string;
      code: string;
      title: string;
      chart_data: unknown;
    }>(`SELECT id::text AS id, code, title, chart_data FROM org_charts ORDER BY updated_at DESC`);

    const items: Array<{
      orgChartId: string;
      orgCode: string;
      orgTitle: string;
      nodeId: string;
      nodeCode: string;
      unitName: string;
      holderName: string;
      roleTitle: string;
    }> = [];

    for (const r of rows) {
      const data = parseJson(r.chart_data);
      const nodes: any[] = Array.isArray(data?.nodes) ? data.nodes : [];
      for (const n of nodes) {
        if (!n || typeof n !== 'object' || !n.id) continue;
        items.push({
          orgChartId: r.id,
          orgCode: r.code,
          orgTitle: r.title,
          nodeId: String(n.id),
          nodeCode: typeof n.code === 'string' ? n.code : '',
          unitName: typeof n.name === 'string' ? n.name : '',
          holderName: typeof n.holderName === 'string' ? n.holderName : '',
          roleTitle: typeof n.roleTitle === 'string' ? n.roleTitle : ''
        });
      }
    }

    return { ok: true, items };
  });

  router.add('GET', '/org-charts/:id', async (ctx, p) => {
    const user = await requireUser(ctx);
    const id = requireUuid(p.id, 'id');
    const access = await getOrgChartAccess(ctx, user, id);
    if (!access) throw notFound('Organigrama no encontrado.');

    const rows = await ctx.db.query(
      `SELECT id::text AS id, code, title, organization_name, scope_unit, status, version,
              owner_user_id::text AS owner_user_id, author_name, chart_data, created_at, updated_at
         FROM org_charts WHERE id::text = $1`,
      [id]
    );
    const row = rows[0];
    const parsed = parseJson(row.chart_data) || {};
    const orgChart = {
      ...parsed,
      schemaVersion: '1.0.0',
      id: row.id,
      code: row.code,
      title: row.title,
      organizationName: row.organization_name || '',
      scopeUnit: row.scope_unit || '',
      layoutDirection: parsed.layoutDirection === 'LR' ? 'LR' : 'TB',
      status: row.status || 'DRAFT',
      version: normalizeOrgVersion(row.version),
      authorName: row.author_name || '',
      preparedBy: parsed.preparedBy || row.author_name || '',
      preparedByUserId: parsed.preparedByUserId || row.owner_user_id || null,
      reviewedBy: parsed.reviewedBy || '',
      approvedBy: parsed.approvedBy || '',
      approvedAt: parsed.approvedAt || undefined,
      effectiveDate: parsed.effectiveDate || '',
      changeReason: parsed.changeReason || '',
      preventSelfApproval: Boolean(parsed.preventSelfApproval),
      blockApprovalWithWarnings: Boolean(parsed.blockApprovalWithWarnings),
      ownerUserId: row.owner_user_id || null,
      createdAt: toIso(row.created_at) || parsed.createdAt,
      updatedAt: toIso(row.updated_at) || parsed.updatedAt,
      nodes: Array.isArray(parsed.nodes) ? parsed.nodes : []
    };
    return {
      ok: true,
      orgChart,
      access: {
        permission: access.permission,
        canEdit: access.permission !== 'READ_ONLY',
        canApprove: access.permission === 'APPROVER',
        isOwner: access.isOwner,
        ownerUserId: access.ownerUserId
      }
    };
  });

  router.add('POST', '/org-charts', async (ctx) => {
    const user = await requireUser(ctx);
    requireOrgModule(user);
    const incoming = ctx.req.body?.orgChart;
    const validated = validateOrgChartPayload(incoming);
    const requestedCode = normalizeCode(incoming?.code);

    const created = await insertOrgChart(ctx, user, requestedCode, validated, incoming);
    await writeAudit(ctx, actorOf(user), 'ORG_CHART_CREATED', created.code, {
      orgChartId: created.id,
      title: validated.title,
      codeReassignedFrom: created.codeReassignedFrom
    });
    return { ok: true, ...created };
  });

  router.add('PUT', '/org-charts/:id', async (ctx, p) => {
    const user = await requireUser(ctx);
    const id = requireUuid(p.id, 'id');
    const access = await getOrgChartAccess(ctx, user, id);
    if (!access) throw notFound('Organigrama no encontrado.');
    if (access.permission === 'READ_ONLY') {
      throw forbidden('Tenés acceso de solo lectura sobre este organigrama.');
    }

    const currentRows = await ctx.db.query(
      `SELECT code, title, organization_name, scope_unit, status, version, author_name, chart_data
         FROM org_charts WHERE id::text = $1`,
      [id]
    );
    if (currentRows.length === 0) throw notFound('Organigrama no encontrado.');
    const curRow = currentRows[0];
    const prevData = parseJson(curRow.chart_data) || {};
    const prevStatus = (curRow.status || 'DRAFT') as (typeof ORG_STATUSES)[number];
    const prevVersion = normalizeOrgVersion(curRow.version);

    const incoming = ctx.req.body?.orgChart;
    const validated = validateOrgChartPayload(incoming, id);
    await assertNoSubOrgCycles(ctx, id, validated.nodes);

    const isPromotingApprovedToEffective =
      prevStatus === 'APPROVED' && validated.status === 'EFFECTIVE' && access.permission === 'APPROVER';

    if ((prevStatus === 'APPROVED' || prevStatus === 'EFFECTIVE') && !isPromotingApprovedToEffective) {
      throw forbidden(
        'Este organigrama está en estado Aprobado/Vigente (solo lectura). Creá una nueva revisión para modificarlo.'
      );
    }

    if ((validated.status === 'APPROVED' || validated.status === 'EFFECTIVE') && access.permission !== 'APPROVER') {
      throw forbidden(
        'Solo un usuario con rol Revisor/Aprobador o Administrador puede aprobar o poner vigente este organigrama.'
      );
    }

    const requestedCode = normalizeCode(incoming?.code);
    let effectiveCode = access.code;

    if (!isPromotingApprovedToEffective && requestedCode && requestedCode.toUpperCase() !== access.code.trim().toUpperCase()) {
      if (requestedCode.length > 50) throw badRequest('El código no puede superar 50 caracteres.');
      const taken = await findOrgChartByCode(ctx, requestedCode, id);
      if (taken) {
        throw conflict(`El código ${requestedCode} ya pertenece al organigrama «${taken.title}». Elegí otro código.`);
      }
      effectiveCode = requestedCode;
    }

    const now = new Date(ctx.now()).toISOString();
    const todayIso = now.slice(0, 10);
    const saveVersion = Boolean(ctx.req.body?.saveVersion);
    const bodyChangeReason = typeof ctx.req.body?.changeReason === 'string' ? ctx.req.body.changeReason.trim() : '';
    const effectiveChangeReason = bodyChangeReason || validated.changeReason;

    let nextVersion = prevVersion;
    let approvedBy = prevData.approvedBy || '';
    let approvedAt = prevData.approvedAt || undefined;
    // "Revisado por" nunca se autocompleta con el autor ni con el aprobador (PST-139)
    const reviewedBy = validated.reviewedBy || prevData.reviewedBy || '';
    const reviewedAt = reviewedBy && reviewedBy !== prevData.reviewedBy ? now : prevData.reviewedAt;
    let effectiveDate = validated.effectiveDate || prevData.effectiveDate || '';
    let shouldRecordRevision = false;

    if (isPromotingApprovedToEffective) {
      effectiveDate = validated.effectiveDate || prevData.effectiveDate || todayIso;
      approvedBy = prevData.approvedBy || '';
      approvedAt = prevData.approvedAt || undefined;
      shouldRecordRevision = true;
    } else if (validated.status === 'APPROVED' || validated.status === 'EFFECTIVE') {
      if (!effectiveChangeReason) {
        throw badRequest('Para aprobar el organigrama debés indicar el motivo de aprobación.');
      }
      if (validated.preventSelfApproval) {
        const preparedUid = prevData.preparedByUserId || curRow.owner_user_id;
        const preparedName = (validated.preparedBy || prevData.preparedBy || curRow.author_name || '').trim().toLowerCase();
        const isAuthor =
          (preparedUid && preparedUid === user.id) ||
          (preparedName && preparedName === user.full_name.trim().toLowerCase());
        if (isAuthor) {
          throw forbidden('La configuración actual impide que el autor apruebe su propio organigrama.');
        }
      }
      if (validated.blockApprovalWithWarnings) {
        const structIssues = findOrgStructureIssues(validated.nodes);
        if (structIssues.length > 0) {
          throw badRequest(`No se puede aprobar con avisos de estructura abiertos: ${structIssues[0]}`);
        }
      }
      nextVersion = bumpMajorOrgVersion(prevVersion);
      approvedBy = user.full_name;
      approvedAt = now;
      effectiveDate = effectiveDate || todayIso;
      shouldRecordRevision = true;
    } else if (validated.status !== prevStatus) {
      if (validated.status === 'IN_REVIEW') {
        nextVersion = bumpMinorOrgVersion(prevVersion);
      }
      shouldRecordRevision = true;
    } else if (saveVersion) {
      if (!effectiveChangeReason) {
        throw badRequest('Ingresá el motivo del cambio antes de guardar una nueva versión.');
      }
      nextVersion = bumpMinorOrgVersion(prevVersion);
      shouldRecordRevision = true;
    }

    const baseData = isPromotingApprovedToEffective
      ? {
          ...prevData,
          status: 'EFFECTIVE' as const,
          effectiveDate,
          approvedBy,
          approvedAt,
          changeReason: effectiveChangeReason || prevData.changeReason || 'Puesta en vigencia',
          updatedAt: now
        }
      : {
          ...incoming,
          schemaVersion: '1.0.0',
          id,
          code: effectiveCode,
          title: validated.title,
          organizationName: validated.organizationName,
          scopeUnit: validated.scopeUnit,
          layoutDirection: validated.layoutDirection,
          version: nextVersion,
          status: validated.status,
          authorName: validated.authorName || curRow.author_name || user.full_name,
          preparedBy: validated.preparedBy || prevData.preparedBy || validated.authorName || user.full_name,
          preparedByUserId: prevData.preparedByUserId || curRow.owner_user_id || user.id,
          reviewedBy,
          reviewedAt,
          approvedBy,
          approvedAt,
          effectiveDate,
          changeReason: effectiveChangeReason,
          preventSelfApproval: validated.preventSelfApproval,
          blockApprovalWithWarnings: validated.blockApprovalWithWarnings,
          ownerUserId: access.ownerUserId,
          codeCounters: validated.codeCounters,
          updatedAt: now,
          nodes: validated.nodes
        };

    const nextData = {
      ...baseData,
      version: nextVersion
    };

    try {
      await ctx.db.query(
        `UPDATE org_charts
            SET code = $2,
                title = $3,
                organization_name = $4,
                scope_unit = $5,
                status = $6,
                version = $7,
                node_count = $8,
                author_name = $9,
                chart_data = $10::jsonb,
                updated_at = $11::timestamptz
          WHERE id::text = $1`,
        [
          id,
          nextData.code,
          nextData.title,
          nextData.organizationName,
          nextData.scopeUnit,
          nextData.status,
          nextVersion,
          Array.isArray(nextData.nodes) ? nextData.nodes.length : 0,
          nextData.authorName,
          JSON.stringify(nextData),
          now
        ]
      );
      if (shouldRecordRevision) {
        await recordOrgRevision(ctx, id, nextData);
      }
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw conflict(`El código ${effectiveCode} ya pertenece a otro organigrama.`);
      }
      throw err;
    }

    await writeAudit(ctx, actorOf(user), 'ORG_CHART_UPDATED', nextData.code, {
      orgChartId: id,
      title: nextData.title,
      version: nextVersion,
      status: nextData.status,
      nodeCount: Array.isArray(nextData.nodes) ? nextData.nodes.length : 0
    });
    return { ok: true, id, code: nextData.code, orgChart: nextData };
  });

  // --- Historial de versiones / revisiones (ISO 9001 7.5 / ISO 45001 7.5) ---
  router.add('GET', '/org-charts/:id/revisions', async (ctx, p) => {
    const user = await requireUser(ctx);
    const id = requireUuid(p.id, 'id');
    const access = await getOrgChartAccess(ctx, user, id);
    if (!access) throw notFound('Organigrama no encontrado.');

    const rows = await ctx.db.query(
      `SELECT id::text AS id, org_chart_id::text AS org_chart_id, version, status,
              author_name, reviewed_by, approved_by, approved_at, effective_date,
              change_reason, snapshot, created_at
         FROM org_chart_revisions
        WHERE org_chart_id::text = $1
        ORDER BY created_at DESC`,
      [id]
    );

    const revisions = rows.map((r) => ({
      id: r.id,
      orgChartId: r.org_chart_id,
      version: normalizeOrgVersion(r.version),
      status: r.status || 'DRAFT',
      authorName: r.author_name || '',
      reviewedBy: r.reviewed_by || '',
      approvedBy: r.approved_by || '',
      approvedAt: r.approved_at ? toIso(r.approved_at) : null,
      effectiveDate: r.effective_date || '',
      changeReason: r.change_reason || '',
      createdAt: toIso(r.created_at) || new Date().toISOString(),
      snapshot: parseJson(r.snapshot) || undefined
    }));

    return { ok: true, orgChartId: id, revisions };
  });

  router.add('POST', '/org-charts/:id/revisions', async (ctx, p) => {
    const user = await requireUser(ctx);
    const id = requireUuid(p.id, 'id');
    const access = await getOrgChartAccess(ctx, user, id);
    if (!access) throw notFound('Organigrama no encontrado.');
    if (access.permission === 'READ_ONLY') {
      throw forbidden('No tenés permisos para crear una nueva revisión de este organigrama.');
    }

    const rows = await ctx.db.query(
      `SELECT code, title, organization_name, scope_unit, status, version, author_name, chart_data
         FROM org_charts WHERE id::text = $1`,
      [id]
    );
    if (rows.length === 0) throw notFound('Organigrama no encontrado.');
    const cur = rows[0];
    const parsed = parseJson(cur.chart_data) || {};
    const now = new Date(ctx.now()).toISOString();
    const nextVersion = bumpMinorOrgVersion(cur.version);
    const reason =
      typeof ctx.req.body?.changeReason === 'string' ? ctx.req.body.changeReason.trim().slice(0, 500) : '';

    const nextData = {
      ...parsed,
      schemaVersion: '1.0.0',
      id,
      code: cur.code,
      title: cur.title,
      organizationName: cur.organization_name || parsed.organizationName || '',
      scopeUnit: cur.scope_unit || parsed.scopeUnit || '',
      version: nextVersion,
      status: 'DRAFT',
      preparedBy: user.full_name,
      preparedByUserId: user.id,
      reviewedBy: '',
      reviewedAt: undefined,
      approvedBy: '',
      approvedAt: undefined,
      changeReason: reason,
      ownerUserId: access.ownerUserId,
      updatedAt: now,
      nodes: Array.isArray(parsed.nodes) ? parsed.nodes : []
    };

    await ctx.db.query(
      `UPDATE org_charts
          SET status = 'DRAFT',
              version = $2,
              chart_data = $3::jsonb,
              updated_at = $4::timestamptz
        WHERE id::text = $1`,
      [id, nextVersion, JSON.stringify(nextData), now]
    );
    await recordOrgRevision(ctx, id, nextData);

    await writeAudit(ctx, actorOf(user), 'ORG_CHART_REVISION_CREATED', cur.code, {
      orgChartId: id,
      version: nextVersion,
      changeReason: reason
    });
    return { ok: true, id, code: cur.code, orgChart: nextData };
  });

  router.add('POST', '/org-charts/:id/revisions/:revId/restore', async (ctx, p) => {
    const user = await requireUser(ctx);
    const id = requireUuid(p.id, 'id');
    const revId = requireUuid(p.revId, 'revId');
    const access = await getOrgChartAccess(ctx, user, id);
    if (!access) throw notFound('Organigrama no encontrado.');
    if (access.permission === 'READ_ONLY') {
      throw forbidden('No tenés permisos para restaurar versiones de este organigrama.');
    }

    const curRows = await ctx.db.query(
      `SELECT code, version, owner_user_id::text AS owner_user_id FROM org_charts WHERE id::text = $1`,
      [id]
    );
    if (curRows.length === 0) throw notFound('Organigrama no encontrado.');

    const revRows = await ctx.db.query(
      `SELECT version, snapshot FROM org_chart_revisions WHERE id::text = $1 AND org_chart_id::text = $2`,
      [revId, id]
    );
    if (revRows.length === 0) throw notFound('Versión histórica no encontrada.');

    const snap = parseJson(revRows[0].snapshot) || {};
    const now = new Date(ctx.now()).toISOString();
    const nextVersion = bumpMinorOrgVersion(curRows[0].version);
    const restoredTitle =
      typeof snap.title === 'string' && snap.title.trim() ? snap.title.trim().slice(0, 200) : 'Organigrama';
    const restoredNodes = Array.isArray(snap.nodes) ? snap.nodes : [];
    const reason = `Restaurado desde versión v${normalizeOrgVersion(revRows[0].version)}`;

    const nextData = {
      ...snap,
      schemaVersion: '1.0.0',
      id,
      code: curRows[0].code,
      title: restoredTitle,
      organizationName: typeof snap.organizationName === 'string' ? snap.organizationName : '',
      scopeUnit: typeof snap.scopeUnit === 'string' ? snap.scopeUnit : '',
      layoutDirection: snap.layoutDirection === 'LR' ? 'LR' : 'TB',
      version: nextVersion,
      status: 'DRAFT',
      authorName: snap.authorName || user.full_name,
      preparedBy: user.full_name,
      reviewedBy: '',
      reviewedAt: undefined,
      approvedBy: '',
      approvedAt: undefined,
      changeReason: reason,
      ownerUserId: curRows[0].owner_user_id || null,
      updatedAt: now,
      nodes: restoredNodes
    };

    await ctx.db.query(
      `UPDATE org_charts
          SET title = $2,
              organization_name = $3,
              scope_unit = $4,
              status = 'DRAFT',
              version = $5,
              node_count = $6,
              chart_data = $7::jsonb,
              updated_at = $8::timestamptz
        WHERE id::text = $1`,
      [
        id,
        nextData.title,
        nextData.organizationName,
        nextData.scopeUnit,
        nextVersion,
        restoredNodes.length,
        JSON.stringify(nextData),
        now
      ]
    );
    await recordOrgRevision(ctx, id, nextData);

    await writeAudit(ctx, actorOf(user), 'ORG_CHART_REVISION_RESTORED', curRows[0].code, {
      orgChartId: id,
      restoredFromVersion: normalizeOrgVersion(revRows[0].version),
      newVersion: nextVersion
    });
    return { ok: true, id, code: curRows[0].code, orgChart: nextData };
  });

  router.add('POST', '/org-charts/:id/duplicate', async (ctx, p) => {
    const user = await requireUser(ctx);
    requireOrgModule(user);
    const id = requireUuid(p.id, 'id');
    const rows = await ctx.db.query(
      `SELECT title, organization_name, scope_unit, chart_data FROM org_charts WHERE id::text = $1`,
      [id]
    );
    if (rows.length === 0) throw notFound('Organigrama no encontrado.');

    const src = parseJson(rows[0].chart_data) || {};
    const customTitle = typeof ctx.req.body?.title === 'string' && ctx.req.body.title.trim()
      ? ctx.req.body.title.trim().slice(0, 200)
      : `Copia de ${rows[0].title}`;

    const cloneRaw = {
      ...src,
      title: customTitle,
      organizationName: rows[0].organization_name || src.organizationName || '',
      scopeUnit: rows[0].scope_unit || src.scopeUnit || '',
      version: '1.0',
      status: 'DRAFT',
      authorName: user.full_name,
      preparedBy: user.full_name,
      reviewedBy: '',
      approvedBy: '',
      approvedAt: undefined,
      effectiveDate: '',
      changeReason: `Duplicado de ${rows[0].title}`,
      nodes: Array.isArray(src.nodes) ? src.nodes : []
    };
    const validated = validateOrgChartPayload(cloneRaw);
    const created = await insertOrgChart(ctx, user, '', validated, cloneRaw);

    await writeAudit(ctx, actorOf(user), 'ORG_CHART_CREATED', created.code, {
      orgChartId: created.id,
      duplicatedFrom: id,
      title: validated.title
    });
    return { ok: true, ...created };
  });

  router.add('DELETE', '/org-charts/:id', async (ctx, p) => {
    const user = await requireUser(ctx);
    const id = requireUuid(p.id, 'id');
    const access = await getOrgChartAccess(ctx, user, id);
    if (!access) throw notFound('Organigrama no encontrado.');
    if (user.role !== 'ADMIN' && !access.isOwner) {
      throw forbidden('Solo el propietario del organigrama o un administrador puede eliminarlo.');
    }

    await ctx.db.query(`DELETE FROM org_charts WHERE id::text = $1`, [id]);
    await writeAudit(ctx, actorOf(user), 'ORG_CHART_DELETED', access.code, { orgChartId: id });
    return { ok: true };
  });

  // --- Participantes del organigrama ---
  router.add('GET', '/org-charts/:id/members', async (ctx, p) => {
    const user = await requireUser(ctx);
    const id = requireUuid(p.id, 'id');
    const access = await getOrgChartAccess(ctx, user, id);
    if (!access) throw notFound('Organigrama no encontrado.');

    const rows = await ctx.db.query(
      `SELECT m.user_id::text AS user_id, m.permission_level, m.assigned_at,
              u.full_name, u.email, u.organization_unit
         FROM org_chart_members m
         JOIN app_users u ON u.id = m.user_id
        WHERE m.org_chart_id::text = $1`,
      [id]
    );
    const members = rows.map((r) => ({
      id: `${id}:${r.user_id}`,
      userId: r.user_id,
      fullName: r.full_name || 'Usuario',
      email: r.email,
      organizationUnit: r.organization_unit || '',
      permissionLevel: r.user_id === access.ownerUserId ? 'APPROVER' : r.permission_level,
      assignedAt: toIso(r.assigned_at) || new Date().toISOString(),
      isOwner: r.user_id === access.ownerUserId
    }));

    if (access.ownerUserId && !members.some((m) => m.isOwner)) {
      const owner = await findUserById(ctx.db, access.ownerUserId);
      if (owner) {
        members.unshift({
          id: `${id}:${owner.id}`,
          userId: owner.id,
          fullName: owner.full_name,
          email: owner.email,
          organizationUnit: owner.organization_unit || '',
          permissionLevel: 'APPROVER',
          assignedAt: toIso(owner.created_at) || new Date().toISOString(),
          isOwner: true
        });
      }
    }

    return { ok: true, orgChartId: id, ownerUserId: access.ownerUserId, members };
  });

  router.add('PUT', '/org-charts/:id/members/:userId', async (ctx, p) => {
    const user = await requireUser(ctx);
    const id = requireUuid(p.id, 'id');
    const targetUserId = requireUuid(p.userId, 'userId');
    const level = oneOf(ctx.req.body?.permissionLevel, ORG_PERMISSIONS, 'permissionLevel');
    const access = await getOrgChartAccess(ctx, user, id);
    if (!access) throw notFound('Organigrama no encontrado.');
    if (user.role !== 'ADMIN' && !access.isOwner) {
      throw forbidden('Solo el propietario del organigrama o un administrador puede asignar participantes.');
    }
    if (targetUserId === access.ownerUserId) {
      throw badRequest('El propietario del organigrama es fijo y siempre conserva acceso de edición.');
    }
    const target = await findUserById(ctx.db, targetUserId);
    if (!target) throw notFound('Usuario no encontrado.');
    if (level === 'READ_ONLY') {
      await assertKeepsOrgEditor(ctx, id, access.ownerUserId, targetUserId);
    }

    await ctx.db.query(
      `INSERT INTO org_chart_members (org_chart_id, user_id, permission_level, assigned_by, assigned_at)
       VALUES ($1::uuid, $2::uuid, $3, $4::uuid, NOW())
       ON CONFLICT (org_chart_id, user_id)
       DO UPDATE SET permission_level = EXCLUDED.permission_level, assigned_by = EXCLUDED.assigned_by, assigned_at = NOW()`,
      [id, targetUserId, level, user.id]
    );
    await writeAudit(ctx, actorOf(user), 'ORG_CHART_PERMISSION_ASSIGNED', access.code, {
      orgChartId: id,
      targetUserId,
      permissionLevel: level
    });
    return { ok: true };
  });

  router.add('DELETE', '/org-charts/:id/members/:userId', async (ctx, p) => {
    const user = await requireUser(ctx);
    const id = requireUuid(p.id, 'id');
    const targetUserId = requireUuid(p.userId, 'userId');
    const access = await getOrgChartAccess(ctx, user, id);
    if (!access) throw notFound('Organigrama no encontrado.');
    if (user.role !== 'ADMIN' && !access.isOwner) {
      throw forbidden('Solo el propietario del organigrama o un administrador puede quitar participantes.');
    }
    if (targetUserId === access.ownerUserId) {
      throw badRequest('El propietario del organigrama es fijo y no puede quitarse.');
    }
    await assertKeepsOrgEditor(ctx, id, access.ownerUserId, targetUserId);

    await ctx.db.query(`DELETE FROM org_chart_members WHERE org_chart_id::text = $1 AND user_id::text = $2`, [
      id,
      targetUserId
    ]);
    await writeAudit(ctx, actorOf(user), 'ORG_CHART_PERMISSION_REMOVED', access.code, {
      orgChartId: id,
      targetUserId
    });
    return { ok: true };
  });

  // --- Proyectos vinculados a este organigrama (respetando permisos sobre los proyectos) ---
  router.add('GET', '/org-charts/:id/linked-projects', async (ctx, p) => {
    const user = await requireUser(ctx);
    const id = requireUuid(p.id, 'id');
    const access = await getOrgChartAccess(ctx, user, id);
    if (!access) throw notFound('Organigrama no encontrado.');

    const rows = await ctx.db.query(
      `SELECT p.file_name, p.project_id::text AS project_id, p.document_code, p.document_title,
              p.version, p.updated_at, p.graph_data
         FROM process_projects p
         JOIN projects pr ON pr.project_id = p.project_id
         LEFT JOIN project_members m ON m.project_id = p.project_id AND m.user_id::text = $2
        WHERE $1 OR pr.owner_user_id::text = $2 OR m.permission_level IS NOT NULL
        ORDER BY p.updated_at DESC`,
      [user.role === 'ADMIN', user.id]
    );

    const linkedProjects = [];
    for (const r of rows) {
      const graph = parseJson(r.graph_data) || {};
      const linkedAtProjectLevel = graph.linkedOrgChartId === id;
      const lanes: any[] = Array.isArray(graph.pools?.[0]?.lanes) ? graph.pools[0].lanes : [];
      const linkedLanes = lanes
        .filter((l) => l && l.orgChartId === id)
        .map((l) => ({
          laneId: String(l.id || ''),
          laneName: String(l.name || 'Carril'),
          orgNodeId: typeof l.orgNodeId === 'string' ? l.orgNodeId : undefined
        }));

      if (linkedAtProjectLevel || linkedLanes.length > 0) {
        linkedProjects.push({
          fileName: r.file_name,
          projectId: r.project_id,
          documentCode: r.document_code,
          documentTitle: r.document_title,
          version: r.version,
          updatedAt: toIso(r.updated_at) || new Date().toISOString(),
          linkedAtProjectLevel,
          linkedLanes
        });
      }
    }

    return { ok: true, orgChartId: id, linkedProjects };
  });
}
