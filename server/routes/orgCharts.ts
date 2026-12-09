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
const ORG_PERMISSIONS = ['READ_ONLY', 'EDITOR'] as const;

type OrgPermission = (typeof ORG_PERMISSIONS)[number];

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
    user.role === 'ADMIN' || isOwner || row.permission_level === 'EDITOR' ? 'EDITOR' : 'READ_ONLY';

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
  const version = typeof chart.version === 'string' && chart.version.trim() ? chart.version.trim().slice(0, 25) : '1.0';
  const authorName = typeof chart.authorName === 'string' ? chart.authorName.trim().slice(0, 150) : '';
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
    codeCounters,
    nodes
  };
}

function rowToSummary(r: any, user: DbUser) {
  const isOwner = !!r.owner_user_id && r.owner_user_id === user.id;
  const myPermission: OrgPermission =
    user.role === 'ADMIN' || isOwner || r.permission_level === 'EDITOR' ? 'EDITOR' : 'READ_ONLY';
  return {
    id: r.id,
    code: r.code,
    title: r.title,
    organizationName: r.organization_name || '',
    scopeUnit: r.scope_unit || '',
    status: r.status || 'DRAFT',
    version: r.version || '1.0',
    nodeCount: Number(r.node_count) || 0,
    ownerUserId: r.owner_user_id || null,
    authorName: r.author_name || '',
    myPermission,
    isOwner,
    updatedAt: toIso(r.updated_at) || new Date().toISOString(),
    createdAt: toIso(r.created_at) || new Date().toISOString()
  };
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
      WHERE org_chart_id::text = $1 AND permission_level = 'EDITOR' AND user_id::text <> $2`,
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
              o.author_name, o.created_at, o.updated_at, m.permission_level
         FROM org_charts o
         LEFT JOIN org_chart_members m ON m.org_chart_id = o.id AND m.user_id::text = $1
        ORDER BY o.updated_at DESC`,
      [user.id]
    );
    return { ok: true, orgCharts: rows.map((r) => rowToSummary(r, user)) };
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
      version: row.version || '1.0',
      authorName: row.author_name || '',
      ownerUserId: row.owner_user_id || null,
      createdAt: toIso(row.created_at) || parsed.createdAt,
      updatedAt: toIso(row.updated_at) || parsed.updatedAt,
      nodes: Array.isArray(parsed.nodes) ? parsed.nodes : []
    };
    return {
      ok: true,
      orgChart,
      access: { permission: access.permission, isOwner: access.isOwner, ownerUserId: access.ownerUserId }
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
    if (access.permission !== 'EDITOR') {
      throw forbidden('Tenés acceso de solo lectura sobre este organigrama.');
    }

    const incoming = ctx.req.body?.orgChart;
    const validated = validateOrgChartPayload(incoming, id);
    await assertNoSubOrgCycles(ctx, id, validated.nodes);
    const requestedCode = normalizeCode(incoming?.code);
    let effectiveCode = access.code;

    if (requestedCode && requestedCode.toUpperCase() !== access.code.trim().toUpperCase()) {
      if (requestedCode.length > 50) throw badRequest('El código no puede superar 50 caracteres.');
      const taken = await findOrgChartByCode(ctx, requestedCode, id);
      if (taken) {
        throw conflict(`El código ${requestedCode} ya pertenece al organigrama «${taken.title}». Elegí otro código.`);
      }
      effectiveCode = requestedCode;
    }

    const now = new Date(ctx.now()).toISOString();
    const nextData = {
      ...incoming,
      schemaVersion: '1.0.0',
      id,
      code: effectiveCode,
      title: validated.title,
      organizationName: validated.organizationName,
      scopeUnit: validated.scopeUnit,
      layoutDirection: validated.layoutDirection,
      version: validated.version,
      status: validated.status,
      authorName: validated.authorName || user.full_name,
      ownerUserId: access.ownerUserId,
      codeCounters: validated.codeCounters,
      updatedAt: now,
      nodes: validated.nodes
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
          effectiveCode,
          validated.title,
          validated.organizationName,
          validated.scopeUnit,
          validated.status,
          validated.version,
          validated.nodes.length,
          nextData.authorName,
          JSON.stringify(nextData),
          now
        ]
      );
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw conflict(`El código ${effectiveCode} ya pertenece a otro organigrama.`);
      }
      throw err;
    }

    await writeAudit(ctx, actorOf(user), 'ORG_CHART_UPDATED', effectiveCode, {
      orgChartId: id,
      title: validated.title,
      nodeCount: validated.nodes.length
    });
    return { ok: true, id, code: effectiveCode, orgChart: nextData };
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
      permissionLevel: r.user_id === access.ownerUserId ? 'EDITOR' : r.permission_level,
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
          permissionLevel: 'EDITOR',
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
    if (level !== 'EDITOR') {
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
