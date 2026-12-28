import { randomBytes } from 'node:crypto';
import { actorOf, writeAudit } from '../audit.js';
import { canManageProject, requireProjectPermission, requireUser } from '../authz.js';
import { resolveShareLinkEncryptionKey } from '../config.js';
import { decryptSecret, encryptSecret, isEncryptedSecret, safeEqualHex, sha256Hex } from '../crypto.js';
import {
  badRequest,
  forbidden,
  notFound,
  oneOf,
  requireFileName,
  requireUuid,
  toIso
} from '../http.js';
import { consumePublicShared } from '../rateLimit.js';
import { Router, withStatus } from '../router.js';
import { serializePublicSharedProject } from '../shareAllowlist.js';

const SHARE_MODES = ['FROZEN', 'CURRENT'] as const;
type ShareMode = (typeof SHARE_MODES)[number];
const ALLOWED_EXPIRY_DAYS = new Set([7, 30, 90]);
const PUBLIC_TOKEN_REGEX = /^[A-Za-z0-9_-]{20,128}$/;

export const SHARE_UNAVAILABLE_MESSAGE = 'Este link no está disponible';

const PUBLIC_SECURITY_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow, noarchive'
};

function generateShareToken(): string {
  // 24 bytes = 192 bits de entropía criptográfica (supera el mínimo de 128 bits), URL-safe
  return randomBytes(24).toString('base64url');
}

function logShareLinkServerError(operation: string, err: unknown, extra: Record<string, unknown> = {}): void {
  const pgCode = typeof (err as any)?.code === 'string' ? (err as any).code : undefined;
  const message = err instanceof Error ? err.message : String(err);
  const hint =
    pgCode === '42P01'
      ? 'Falta aplicar db/migrations/010_project_share_links.sql en PostgreSQL (neondb_owner).'
      : pgCode === '42703'
        ? 'Falta aplicar db/migrations/011_project_share_links_token_encrypted.sql en PostgreSQL (neondb_owner).'
        : pgCode === '42501'
          ? 'Faltan permisos GRANT sobre project_share_links para el rol processtudio_app.'
          : undefined;
  console.error('[share-links] Error de servidor:', {
    operation,
    ...(pgCode ? { pgCode } : {}),
    message,
    ...(hint ? { hint } : {}),
    ...extra
  });
}

function mapLinkRow(
  r: any,
  nowMs: number,
  activeFrozenFiles: Set<string>,
  hasAnyActiveVersion: boolean
) {
  const revokedAt = toIso(r.revoked_at);
  const expiresAt = toIso(r.expires_at);
  const isRevoked = Boolean(revokedAt);
  const isExpired = Boolean(expiresAt && new Date(expiresAt).getTime() <= nowMs);
  const isMissingTarget =
    r.share_mode === 'FROZEN'
      ? !r.target_file_name || !activeFrozenFiles.has(r.target_file_name)
      : !hasAnyActiveVersion;

  const status = isRevoked
    ? 'REVOKED'
    : isExpired
      ? 'EXPIRED'
      : isMissingTarget
        ? 'UNAVAILABLE'
        : 'ACTIVE';

  return {
    id: r.id,
    shareMode: r.share_mode as ShareMode,
    targetVersion: r.target_version || null,
    createdAt: toIso(r.created_at),
    expiresAt,
    revokedAt,
    status,
    canReveal: status === 'ACTIVE' && Boolean(r.token_encrypted)
  };
}

export function registerShareLinkRoutes(router: Router): void {
  /**
   * Lista los links compartidos de un proyecto y sus versiones congeladas disponibles.
   * Restringido al propietario del proyecto y a ADMIN.
   */
  router.add('GET', '/projects/:fileName/share-links', async (ctx, p) => {
    const user = await requireUser(ctx);
    const fileName = requireFileName(p.fileName);
    const access = await requireProjectPermission(ctx, user, fileName, 'READ_ONLY');
    if (!canManageProject(user, access)) {
      throw forbidden('Solo el propietario del proyecto o un Administrador pueden administrar links compartidos.');
    }
    const projectId = access.projectId as string;

    let linkRows: any[];
    let versionRows: any[];
    try {
      [linkRows, versionRows] = await Promise.all([
        ctx.db.query(
          `SELECT id::text AS id, share_mode, target_file_name, target_version, created_at, expires_at, revoked_at, token_encrypted
             FROM project_share_links
            WHERE project_id::text = $1
            ORDER BY created_at DESC
            LIMIT 200`,
          [projectId]
        ),
        ctx.db.query(
          `SELECT file_name, version, status, updated_at,
                  COALESCE((graph_data ->> 'isFrozenVersion')::boolean, false) AS is_frozen_version
             FROM process_projects
            WHERE project_id::text = $1
            ORDER BY updated_at DESC`,
          [projectId]
        )
      ]);
    } catch (err) {
      logShareLinkServerError('GET /projects/:fileName/share-links', err, { projectId });
      throw err;
    }

    const frozenVersions = versionRows
      .filter((v: any) => Boolean(v.is_frozen_version))
      .map((v: any) => ({
        fileName: v.file_name,
        version: v.version,
        status: v.status || 'DRAFT',
        updatedAt: toIso(v.updated_at)
      }));

    const activeFrozenFiles = new Set<string>(frozenVersions.map((v) => v.fileName));
    const hasAnyActiveVersion = versionRows.length > 0;
    const nowMs = ctx.now();

    return {
      ok: true,
      links: linkRows.map((r: any) => mapLinkRow(r, nowMs, activeFrozenFiles, hasAnyActiveVersion)),
      frozenVersions
    };
  });

  /**
   * Crea un link compartido de solo visualización.
   * Restringido al propietario del proyecto y a ADMIN.
   * Guarda únicamente el hash SHA-256; devuelve el token plano una única vez.
   */
  router.add('POST', '/projects/:fileName/share-links', async (ctx, p) => {
    const user = await requireUser(ctx);
    const fileName = requireFileName(p.fileName);
    const access = await requireProjectPermission(ctx, user, fileName, 'READ_ONLY');
    if (!canManageProject(user, access)) {
      throw forbidden('Solo el propietario del proyecto o un Administrador pueden crear links de visualización.');
    }
    const projectId = access.projectId as string;
    const body = ctx.req.body || {};

    const shareMode = oneOf(body.shareMode, SHARE_MODES, 'shareMode');
    let expiresInDays: number | null;
    if (body.expiresInDays === undefined) {
      expiresInDays = 30;
    } else if (body.expiresInDays === null) {
      expiresInDays = null;
    } else if (typeof body.expiresInDays === 'number' && ALLOWED_EXPIRY_DAYS.has(body.expiresInDays)) {
      expiresInDays = body.expiresInDays;
    } else {
      throw badRequest('Vencimiento inválido. Elegí 7, 30, 90 días o sin vencimiento.');
    }

    let targetFileName: string | null = null;
    let targetVersion: string | null = null;

    if (shareMode === 'FROZEN') {
      targetFileName = requireFileName(body.targetFileName);
      const rows = await ctx.db.query<{ version: string; is_frozen: boolean }>(
        `SELECT version, COALESCE((graph_data ->> 'isFrozenVersion')::boolean, false) AS is_frozen
           FROM process_projects
          WHERE project_id::text = $1 AND file_name = $2
          LIMIT 1`,
        [projectId, targetFileName]
      );
      if (rows.length === 0 || !rows[0].is_frozen) {
        throw badRequest('La versión congelada seleccionada no existe o no pertenece a este proyecto.');
      }
      targetVersion = rows[0].version;
    }

    const token = generateShareToken();
    const tokenHash = sha256Hex(token);
    const tokenEncrypted = encryptSecret(resolveShareLinkEncryptionKey(ctx.config), token);
    const nowMs = ctx.now();
    const createdAtIso = new Date(nowMs).toISOString();
    const expiresAtIso =
      expiresInDays === null ? null : new Date(nowMs + expiresInDays * 24 * 60 * 60 * 1000).toISOString();

    let inserted: any[];
    try {
      inserted = await ctx.db.query(
        `INSERT INTO project_share_links (
           project_id, share_mode, target_file_name, target_version, token_hash, token_encrypted,
           created_by_user_id, created_at, expires_at
         )
         VALUES ($1::uuid, $2, $3, $4, $5, $6, $7::uuid, $8::timestamptz, $9::timestamptz)
         RETURNING id::text AS id, share_mode, target_file_name, target_version, created_at, expires_at, revoked_at, token_encrypted`,
        [projectId, shareMode, targetFileName, targetVersion, tokenHash, tokenEncrypted, user.id, createdAtIso, expiresAtIso]
      );
    } catch (err) {
      logShareLinkServerError('POST /projects/:fileName/share-links', err, { projectId, shareMode });
      throw err;
    }
    const row = inserted[0];

    await writeAudit(ctx, actorOf(user), 'PROJECT_SHARE_LINK_CREATED', fileName, {
      projectId,
      linkId: row.id,
      shareMode,
      targetVersion,
      expiresAt: expiresAtIso
    });

    const activeFrozenSet = targetFileName ? new Set([targetFileName]) : new Set<string>();
    return withStatus(201, {
      ok: true,
      token,
      sharePath: `/compartido/${token}`,
      link: mapLinkRow(row, nowMs, activeFrozenSet, true)
    });
  });

  /**
   * Consulta y descifra la URL de un link compartido activo ya creado.
   * Restringido al propietario del proyecto y a ADMIN.
   */
  router.add('GET', '/projects/:fileName/share-links/:linkId/url', async (ctx, p) => {
    const user = await requireUser(ctx);
    const fileName = requireFileName(p.fileName);
    const linkId = requireUuid(p.linkId, 'linkId');
    const access = await requireProjectPermission(ctx, user, fileName, 'READ_ONLY');
    if (!canManageProject(user, access)) {
      throw forbidden('Solo el propietario del proyecto o un Administrador pueden consultar links compartidos.');
    }
    const projectId = access.projectId as string;

    let rows: Array<{
      id: string;
      share_mode: ShareMode;
      target_file_name: string | null;
      token_hash: string;
      token_encrypted: string | null;
      expires_at: unknown;
      revoked_at: unknown;
    }>;
    try {
      rows = await ctx.db.query(
        `SELECT id::text AS id, share_mode, target_file_name, token_hash, token_encrypted, expires_at, revoked_at
           FROM project_share_links
          WHERE id::text = $1 AND project_id::text = $2
          LIMIT 1`,
        [linkId, projectId]
      );
    } catch (err) {
      logShareLinkServerError('GET /projects/:fileName/share-links/:linkId/url', err, { projectId, linkId });
      throw err;
    }

    const row = rows[0];
    if (!row || row.revoked_at !== null) {
      throw notFound('El link ya no está disponible.');
    }
    if (row.expires_at !== null) {
      const expIso = toIso(row.expires_at);
      if (!expIso || new Date(expIso).getTime() <= ctx.now()) {
        throw notFound('El link está vencido y ya no puede consultarse.');
      }
    }

    const targetExists =
      row.share_mode === 'FROZEN'
        ? row.target_file_name
          ? await ctx.db.query(
              `SELECT 1 FROM process_projects WHERE project_id::text = $1 AND file_name = $2 LIMIT 1`,
              [projectId, row.target_file_name]
            )
          : []
        : await ctx.db.query(
            `SELECT 1 FROM process_projects WHERE project_id::text = $1 LIMIT 1`,
            [projectId]
          );
    if (targetExists.length === 0) {
      throw notFound('La versión asociada a este link ya no existe.');
    }

    if (!row.token_encrypted || !isEncryptedSecret(row.token_encrypted)) {
      throw badRequest(
        'Este link se creó antes de habilitar el guardado cifrado. Si no lo tenés copiado, revocalo y creá uno nuevo.'
      );
    }

    let plainToken: string;
    try {
      plainToken = decryptSecret(resolveShareLinkEncryptionKey(ctx.config), row.token_encrypted);
    } catch {
      throw badRequest('No se pudo descifrar el link guardado. Revocalo y creá uno nuevo.');
    }
    if (!safeEqualHex(sha256Hex(plainToken), row.token_hash)) {
      throw badRequest('El link cifrado no coincide con el registro actual. Revocalo y creá uno nuevo.');
    }

    await writeAudit(ctx, actorOf(user), 'PROJECT_SHARE_LINK_REVEALED', fileName, {
      projectId,
      linkId
    });

    return {
      ok: true,
      id: linkId,
      sharePath: `/compartido/${plainToken}`
    };
  });

  /**
   * Revoca un link compartido con efecto inmediato.
   * Restringido al propietario del proyecto y a ADMIN.
   */
  router.add('DELETE', '/projects/:fileName/share-links/:linkId', async (ctx, p) => {
    const user = await requireUser(ctx);
    const fileName = requireFileName(p.fileName);
    const linkId = requireUuid(p.linkId, 'linkId');
    const access = await requireProjectPermission(ctx, user, fileName, 'READ_ONLY');
    if (!canManageProject(user, access)) {
      throw forbidden('Solo el propietario del proyecto o un Administrador pueden revocar links compartidos.');
    }
    const projectId = access.projectId as string;
    const nowIso = new Date(ctx.now()).toISOString();

    let updated: any[];
    try {
      updated = await ctx.db.query(
        `UPDATE project_share_links
            SET revoked_at = COALESCE(revoked_at, $3::timestamptz)
          WHERE id::text = $1 AND project_id::text = $2
          RETURNING id::text AS id, revoked_at`,
        [linkId, projectId, nowIso]
      );
    } catch (err) {
      logShareLinkServerError('DELETE /projects/:fileName/share-links/:linkId', err, { projectId, linkId });
      throw err;
    }
    if (updated.length === 0) throw notFound('Link compartido no encontrado.');

    await writeAudit(ctx, actorOf(user), 'PROJECT_SHARE_LINK_REVOKED', fileName, {
      projectId,
      linkId
    });

    return { ok: true, id: linkId, revokedAt: toIso(updated[0].revoked_at) };
  });

  /**
   * Endpoint público de solo lectura (SOLO GET, sin sesión).
   * Valida rate limit por IP, hash del token, revocación, vencimiento y existencia activa
   * del proyecto/versión. Devuelve estrictamente campos permitidos (allowlist).
   */
  router.add('GET', '/public/shared/:token', async (ctx, p) => {
    await consumePublicShared(ctx);

    const token = typeof p.token === 'string' ? p.token.trim() : '';
    if (!PUBLIC_TOKEN_REGEX.test(token)) {
      return withStatus(404, { ok: false, error: SHARE_UNAVAILABLE_MESSAGE }, PUBLIC_SECURITY_HEADERS);
    }

    const tokenHash = sha256Hex(token);
    let linkRows: Array<{
      id: string;
      project_id: string;
      share_mode: ShareMode;
      target_file_name: string | null;
      expires_at: unknown;
      revoked_at: unknown;
    }>;
    try {
      linkRows = await ctx.db.query(
        `SELECT id::text AS id, project_id::text AS project_id, share_mode, target_file_name, expires_at, revoked_at
           FROM project_share_links
          WHERE token_hash = $1
          LIMIT 1`,
        [tokenHash]
      );
    } catch (err) {
      // Nunca loguear el token completo: solo prefijo del hash SHA-256
      logShareLinkServerError('GET /public/shared/:token', err, { tokenHashPrefix: tokenHash.slice(0, 12) });
      throw err;
    }

    const link = linkRows[0];
    if (!link || link.revoked_at !== null) {
      return withStatus(404, { ok: false, error: SHARE_UNAVAILABLE_MESSAGE }, PUBLIC_SECURITY_HEADERS);
    }

    if (link.expires_at !== null) {
      const expIso = toIso(link.expires_at);
      if (!expIso || new Date(expIso).getTime() <= ctx.now()) {
        return withStatus(404, { ok: false, error: SHARE_UNAVAILABLE_MESSAGE }, PUBLIC_SECURITY_HEADERS);
      }
    }

    const projectRows =
      link.share_mode === 'FROZEN'
        ? link.target_file_name
          ? await ctx.db.query(
              `SELECT document_code, document_title, version, status, updated_at, graph_data
                 FROM process_projects
                WHERE project_id::text = $1 AND file_name = $2
                LIMIT 1`,
              [link.project_id, link.target_file_name]
            )
          : []
        : await ctx.db.query(
            `SELECT document_code, document_title, version, status, updated_at, graph_data
               FROM process_projects
              WHERE project_id::text = $1
              ORDER BY
                CASE
                  WHEN COALESCE((graph_data ->> 'isWorkingDraft')::boolean, false) THEN 0
                  WHEN NOT COALESCE((graph_data ->> 'isFrozenVersion')::boolean, false) THEN 1
                  ELSE 2
                END ASC,
                updated_at DESC
              LIMIT 1`,
            [link.project_id]
          );

    const row = projectRows[0];
    if (!row) {
      return withStatus(404, { ok: false, error: SHARE_UNAVAILABLE_MESSAGE }, PUBLIC_SECURITY_HEADERS);
    }

    const project = serializePublicSharedProject(row);
    return withStatus(200, { ok: true, project }, PUBLIC_SECURITY_HEADERS);
  });
}
