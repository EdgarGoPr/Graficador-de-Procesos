import { afterEach, describe, expect, it, vi } from 'vitest';
import { sha256Hex } from '../server/crypto.js';
import { LIMITS } from '../server/rateLimit.js';
import { SHARE_UNAVAILABLE_MESSAGE } from '../server/routes/shareLinks.js';
import { createTestApp, IDS, PROJECT_A, sampleProject, type TestApp } from './helpers.js';

describe('Entrega 2 — Links Compartidos de Solo Visualización (PST-198)', () => {
  let app: TestApp | null = null;

  afterEach(async () => {
    if (app) {
      await app.pg.close();
      app = null;
    }
  });

  it('solo el propietario del proyecto y ADMIN pueden crear, listar y revocar links (incluso llamando directo a la API)', async () => {
    app = await createTestApp();
    const adminCookie = await app.cookieFor(IDS.admin);
    const aliceCookie = await app.cookieFor(IDS.alice); // Propietaria de PROJECT_A
    const bobCookie = await app.cookieFor(IDS.bob); // READ_ONLY en PROJECT_A
    const carolCookie = await app.cookieFor(IDS.carol); // COMMENTS en PROJECT_A
    const daveCookie = await app.cookieFor(IDS.dave); // Sin permisos en PROJECT_A

    // Dar EDITOR a Eve (no es propietaria) para comprobar que tampoco puede crear links
    const grantEve = await app.call('PUT', `/projects/${PROJECT_A}/participants/${IDS.eve}`, {
      cookie: aliceCookie,
      body: { permissionLevel: 'EDITOR' }
    });
    expect(grantEve.status).toBe(200);
    const eveCookie = await app.cookieFor(IDS.eve);

    // Sin sesión -> 401
    const noAuth = await app.call('POST', `/projects/${PROJECT_A}/share-links`, {
      body: { shareMode: 'CURRENT', expiresInDays: 30 }
    });
    expect(noAuth.status).toBe(401);

    // READ_ONLY, COMMENTS, EDITOR no propietario -> 403; sin acceso -> 404
    for (const [cookie, expected] of [
      [bobCookie, 403],
      [carolCookie, 403],
      [eveCookie, 403],
      [daveCookie, 404]
    ] as const) {
      const createRes = await app.call('POST', `/projects/${PROJECT_A}/share-links`, {
        cookie,
        body: { shareMode: 'CURRENT', expiresInDays: 30 }
      });
      expect(createRes.status).toBe(expected);

      const listRes = await app.call('GET', `/projects/${PROJECT_A}/share-links`, { cookie });
      expect(listRes.status).toBe(expected);
    }

    // Propietaria (Alice) puede crear
    const aliceCreate = await app.call('POST', `/projects/${PROJECT_A}/share-links`, {
      cookie: aliceCookie,
      body: { shareMode: 'CURRENT', expiresInDays: 30 }
    });
    expect(aliceCreate.status).toBe(201);
    expect(aliceCreate.json.ok).toBe(true);
    const linkId = aliceCreate.json.link.id;

    // Editor no propietario NO puede revocar
    const eveRevoke = await app.call('DELETE', `/projects/${PROJECT_A}/share-links/${linkId}`, {
      cookie: eveCookie
    });
    expect(eveRevoke.status).toBe(403);

    // ADMIN sí puede listar, crear y revocar
    const adminList = await app.call('GET', `/projects/${PROJECT_A}/share-links`, { cookie: adminCookie });
    expect(adminList.status).toBe(200);
    expect(adminList.json.links).toHaveLength(1);

    const adminRevoke = await app.call('DELETE', `/projects/${PROJECT_A}/share-links/${linkId}`, {
      cookie: adminCookie
    });
    expect(adminRevoke.status).toBe(200);
  });

  it('guarda solo hash SHA-256 en BD, genera token >= 128 bits sin datos del proyecto y aplica allowlist estricto sin fugas', async () => {
    app = await createTestApp();
    const aliceCookie = await app.cookieFor(IDS.alice);

    // Enriquecer PROJECT_A con campos sensibles que NO deben fugarse al endpoint público
    const enriched = sampleProject('Proceso Confidencial de Compras', {
      documentCode: 'PRC-1000',
      authorName: 'Alice Secreta',
      createdByEmail: 'alice@test.gob',
      createdByUserId: IDS.alice,
      manualMetadata: {
        reviewedByName: 'Revisor Interno',
        reviewedByUserId: IDS.bob,
        approvedByName: 'Aprobador Interno',
        approvedByUserId: IDS.admin,
        approverUserIds: [IDS.eve]
      }
    }, [
      {
        id: 'n1',
        type: 'UserTask',
        position: { x: 10, y: 20 },
        data: {
          standardId: 'TSK-01',
          title: 'Revisar solicitud',
          description: 'Validación <script>alert(1)</script> técnica',
          nodeType: 'UserTask',
          laneId: 'lane-1',
          roleName: 'Analista',
          itSystem: 'ERP',
          legalFramework: 'Disp. 12',
          inputs: ['Formulario'],
          outputs: ['Orden'],
          operationalRisks: [
            { riskId: 'RSK-01', description: 'Demora', mitigatingControl: 'Alerta', controlType: 'PREVENTIVE' }
          ],
          link: 'https://intranet.privada/otro-proyecto',
          tags: ['compras']
        }
      },
      {
        id: 'sub1',
        type: 'SubProcess',
        position: { x: 250, y: 20 },
        data: {
          standardId: 'SUB-01',
          title: 'Subproceso Interno Navegable',
          description: 'Contiene subflujo del mismo proyecto',
          nodeType: 'SubProcess',
          laneId: 'lane-1',
          itSystem: '',
          legalFramework: '',
          inputs: [],
          outputs: [],
          operationalRisks: [],
          tags: [],
          subProcessCanvas: {
            nodes: [
              {
                id: 'inner-task-1',
                type: 'UserTask',
                position: { x: 40, y: 60 },
                data: {
                  standardId: 'P02-N01-TSK-01',
                  title: 'Actividad interna permitida',
                  description: 'Paso navegable dentro del subproceso',
                  nodeType: 'UserTask',
                  laneId: 'lane-1',
                  itSystem: 'Sistemas',
                  legalFramework: '',
                  inputs: [],
                  outputs: [],
                  operationalRisks: [],
                  tags: [],
                  link: 'https://intranet.privada/sub-secreto',
                  createdByEmail: 'privado@test.gob'
                }
              }
            ],
            edges: []
          }
        }
      },
      {
        id: 'sub2',
        type: 'SubProcess',
        position: { x: 520, y: 20 },
        data: {
          standardId: 'SUB-02',
          title: 'Subproceso Externo',
          description: 'Referencia vinculada fuera del proyecto',
          nodeType: 'SubProcess',
          laneId: 'lane-1',
          itSystem: '',
          legalFramework: '',
          inputs: [],
          outputs: [],
          operationalRisks: [],
          tags: [],
          link: 'https://intranet.privada/otro-proyecto-externo'
        }
      }
    ]);
    (enriched as any).documentationVault = { rawTranscripts: ['secreto@empresa.com'] };
    (enriched as any).linkedOrgChartId = '00000000-0000-4000-8000-000000000099';

    const saveRes = await app.call('PUT', `/projects/${PROJECT_A}`, {
      cookie: aliceCookie,
      body: { project: enriched }
    });
    expect(saveRes.status).toBe(200);

    const createRes = await app.call('POST', `/projects/${PROJECT_A}/share-links`, {
      cookie: aliceCookie,
      body: { shareMode: 'CURRENT', expiresInDays: 7 }
    });
    expect(createRes.status).toBe(201);
    const token: string = createRes.json.token;

    // Entropía >= 128 bits (24 bytes base64url = 32 chars = 192 bits) y sin datos del proyecto
    expect(token.length).toBeGreaterThanOrEqual(22);
    expect(token).not.toContain('PRC-1000');
    expect(token).not.toContain(PROJECT_A);

    // En BD se guarda hash SHA-256 + copia cifrada enc:v1: (nunca el token en claro)
    const dbRows = await app.db.query<{ token_hash: string; token_encrypted: string | null }>(
      `SELECT token_hash, token_encrypted FROM project_share_links`
    );
    expect(dbRows).toHaveLength(1);
    expect(dbRows[0].token_hash).toBe(sha256Hex(token));
    expect(dbRows[0].token_hash).not.toBe(token);
    expect(dbRows[0].token_encrypted).toMatch(/^enc:v1:/);
    expect(dbRows[0].token_encrypted).not.toContain(token);

    // El listado administrativo nunca devuelve el token ni su hash ni la copia cifrada
    const listRes = await app.call('GET', `/projects/${PROJECT_A}/share-links`, { cookie: aliceCookie });
    expect(JSON.stringify(listRes.json)).not.toContain(token);
    expect(JSON.stringify(listRes.json)).not.toContain(dbRows[0].token_hash);
    expect(JSON.stringify(listRes.json)).not.toContain('enc:v1:');
    expect(listRes.json.links[0].canReveal).toBe(true);

    // Llamada pública SIN cookie (ventana de incógnito)
    const pubRes = await app.call('GET', `/public/shared/${token}`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.headers?.['Cache-Control']).toBe('no-store');
    expect(pubRes.headers?.['Referrer-Policy']).toBe('no-referrer');
    expect(pubRes.headers?.['X-Robots-Tag']).toContain('noindex');

    const serialized = JSON.stringify(pubRes.json);
    // Campos permitidos presentes (incluyendo diagrama interno sanitizado del subproceso)
    expect(pubRes.json.project.code).toBe('PRC-1000');
    expect(pubRes.json.project.title).toBe('Proceso Confidencial de Compras');
    expect(pubRes.json.project.nodes).toHaveLength(3);
    const pubSub1 = pubRes.json.project.nodes.find((n: any) => n.id === 'sub1');
    const pubSub2 = pubRes.json.project.nodes.find((n: any) => n.id === 'sub2');
    expect(pubSub1?.data?.subProcessCanvas?.nodes?.[0]?.data?.title).toBe('Actividad interna permitida');
    expect(pubSub1?.data?.hasExternalSubProcessRef).toBeUndefined();
    expect(pubSub2?.data?.subProcessCanvas).toBeUndefined();
    expect(pubSub2?.data?.hasExternalSubProcessRef).toBe(true);

    // CERO fugas de campos no permitidos (ni en raíz ni dentro de subprocesos)
    expect(serialized).not.toContain('alice@test.gob');
    expect(serialized).not.toContain('privado@test.gob');
    expect(serialized).not.toContain('Alice Secreta');
    expect(serialized).not.toContain(IDS.alice);
    expect(serialized).not.toContain(IDS.bob);
    expect(serialized).not.toContain(IDS.admin);
    expect(serialized).not.toContain(PROJECT_A);
    expect(serialized).not.toContain('projectId');
    expect(serialized).not.toContain('fileName');
    expect(serialized).not.toContain('participants');
    expect(serialized).not.toContain('permission');
    expect(serialized).not.toContain('documentationVault');
    expect(serialized).not.toContain('secreto@empresa.com');
    expect(serialized).not.toContain('linkedOrgChartId');
    expect(serialized).not.toContain('intranet.privada');
    expect(serialized).not.toContain('sub-secreto');
    expect(serialized).not.toContain('otro-proyecto-externo');

    // Endpoints existentes siguen exigiendo sesión (401 en incógnito)
    expect((await app.call('GET', '/projects')).status).toBe(401);
    expect((await app.call('POST', `/locks/${PROJECT_A}`, { body: {} })).status).toBe(401);
    expect((await app.call('POST', '/presence', { body: {} })).status).toBe(401);

    // El endpoint público solo acepta GET (POST/PUT/DELETE rechazados con 405)
    expect((await app.call('POST', `/public/shared/${token}`, { body: {} })).status).toBe(405);
    expect((await app.call('DELETE', `/public/shared/${token}`)).status).toBe(405);
  });

  it('FROZEN queda fijo al editar el borrador; CURRENT refleja los cambios; revocado, vencido, inexistente y eliminado devuelven el mismo mensaje', async () => {
    app = await createTestApp();
    const aliceCookie = await app.cookieFor(IDS.alice);

    // Crear nueva revisión desde PROJECT_A -> congela PROJECT_A (v1.0) y crea borrador v1.1
    const revRes = await app.call('POST', `/projects/${PROJECT_A}/new-revision`, {
      cookie: aliceCookie,
      body: { changeReason: 'Congelar v1.0 para prueba' }
    });
    expect(revRes.status).toBe(200);
    const draftFileName: string = revRes.json.fileName;

    // Crear link FROZEN apuntando a PROJECT_A (v1.0 congelada) y link CURRENT
    const frozenLinkRes = await app.call('POST', `/projects/${PROJECT_A}/share-links`, {
      cookie: aliceCookie,
      body: { shareMode: 'FROZEN', targetFileName: PROJECT_A, expiresInDays: 7 }
    });
    expect(frozenLinkRes.status).toBe(201);
    const frozenToken: string = frozenLinkRes.json.token;

    const currentLinkRes = await app.call('POST', `/projects/${draftFileName}/share-links`, {
      cookie: aliceCookie,
      body: { shareMode: 'CURRENT', expiresInDays: null }
    });
    expect(currentLinkRes.status).toBe(201);
    const currentToken: string = currentLinkRes.json.token;
    const currentLinkId: string = currentLinkRes.json.link.id;

    // Editar el borrador v1.1 con un título nuevo
    const updatedDraft = sampleProject('Título Editado en Borrador', {
      documentCode: 'PRC-1000',
      version: '1.1'
    });
    (updatedDraft as any).isWorkingDraft = true;
    const saveDraft = await app.call('PUT', `/projects/${draftFileName}`, {
      cookie: aliceCookie,
      body: { project: updatedDraft }
    });
    expect(saveDraft.status).toBe(200);

    // FROZEN conserva el título original de v1.0
    const pubFrozen = await app.call('GET', `/public/shared/${frozenToken}`);
    expect(pubFrozen.status).toBe(200);
    expect(pubFrozen.json.project.title).toBe('Proyecto de Alice');
    expect(pubFrozen.json.project.version).toBe('1.0');

    // CURRENT refleja inmediatamente el borrador editado v1.1
    const pubCurrent = await app.call('GET', `/public/shared/${currentToken}`);
    expect(pubCurrent.status).toBe(200);
    expect(pubCurrent.json.project.title).toBe('Título Editado en Borrador');
    expect(pubCurrent.json.project.version).toBe('1.1');

    // 1) Inexistente -> 404 con mensaje único sin revelar nombre
    const pubMissing = await app.call('GET', '/public/shared/token-inexistente-1234567890abcdef');
    expect(pubMissing.status).toBe(404);
    expect(pubMissing.json.error).toBe(SHARE_UNAVAILABLE_MESSAGE);

    // 2) Revocado -> efecto inmediato con el MISMO mensaje
    const revokeRes = await app.call('DELETE', `/projects/${draftFileName}/share-links/${currentLinkId}`, {
      cookie: aliceCookie
    });
    expect(revokeRes.status).toBe(200);
    const pubRevoked = await app.call('GET', `/public/shared/${currentToken}`);
    expect(pubRevoked.status).toBe(404);
    expect(pubRevoked.json.error).toBe(SHARE_UNAVAILABLE_MESSAGE);
    expect(JSON.stringify(pubRevoked.json)).not.toContain('Título Editado en Borrador');

    // 3) Vencido (avanzar reloj 8 días) -> MISMO mensaje
    app.now.value += 8 * 24 * 60 * 60 * 1000;
    const pubExpired = await app.call('GET', `/public/shared/${frozenToken}`);
    expect(pubExpired.status).toBe(404);
    expect(pubExpired.json.error).toBe(SHARE_UNAVAILABLE_MESSAGE);
    expect(JSON.stringify(pubExpired.json)).not.toContain('Proyecto de Alice');

    // 4) Si se elimina la versión congelada compartida -> link activo deja de funcionar de inmediato
    const frozenLink2 = await app.call('POST', `/projects/${PROJECT_A}/share-links`, {
      cookie: aliceCookie,
      body: { shareMode: 'FROZEN', targetFileName: PROJECT_A, expiresInDays: null }
    });
    expect(frozenLink2.status).toBe(201);
    const frozenToken2: string = frozenLink2.json.token;
    expect((await app.call('GET', `/public/shared/${frozenToken2}`)).status).toBe(200);

    const deleteFrozen = await app.call('DELETE', `/projects/${PROJECT_A}`, { cookie: aliceCookie });
    expect(deleteFrozen.status).toBe(200);
    const pubAfterDelete = await app.call('GET', `/public/shared/${frozenToken2}`);
    expect(pubAfterDelete.status).toBe(404);
    expect(pubAfterDelete.json.error).toBe(SHARE_UNAVAILABLE_MESSAGE);
  });

  it('limita la cantidad de pedidos por IP en el endpoint público (rate limit 429)', async () => {
    app = await createTestApp();
    const ip = '203.0.113.77';

    for (let i = 0; i < LIMITS.publicShared.max; i++) {
      const res = await app.call('GET', '/public/shared/token-rate-limit-1234567890abcdef', { ip });
      expect(res.status).toBe(404);
    }

    const blocked = await app.call('GET', '/public/shared/token-rate-limit-1234567890abcdef', { ip });
    expect(blocked.status).toBe(429);
  });

  it('PST-199: si falta la tabla project_share_links registra el error real en el log del servidor sin exponerlo al cliente ni escribir el token completo', async () => {
    app = await createTestApp();
    const aliceCookie = await app.cookieFor(IDS.alice);
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    try {
      // Simula una base sin la migración 010 aplicada
      await app.pg.exec(`DROP TABLE project_share_links`);

      const secretLikeToken = 'TokenSensibleDePrueba1234567890ABCDEF';
      const pubRes = await app.call('GET', `/public/shared/${secretLikeToken}`);
      expect(pubRes.status).toBe(500);
      expect(pubRes.json).toEqual({ ok: false, error: 'Error interno del servidor.' });

      const listRes = await app.call('GET', `/projects/${PROJECT_A}/share-links`, { cookie: aliceCookie });
      expect(listRes.status).toBe(500);
      expect(listRes.json).toEqual({ ok: false, error: 'Error interno del servidor.' });

      const loggedText = spy.mock.calls.map((args) => JSON.stringify(args)).join('\n');
      expect(loggedText).toContain('project_share_links');
      expect(loggedText).toContain('42P01');
      // El token completo jamás debe escribirse en los logs del servidor
      expect(loggedText).not.toContain(secretLikeToken);
    } finally {
      spy.mockRestore();
    }
  });

  it('PST-203: propietario y ADMIN pueden consultar URL de links activos cifrados; terceros rechazados y links previos informan canReveal=false', async () => {
    app = await createTestApp();
    const adminCookie = await app.cookieFor(IDS.admin);
    const aliceCookie = await app.cookieFor(IDS.alice);
    const bobCookie = await app.cookieFor(IDS.bob); // READ_ONLY en PROJECT_A
    const daveCookie = await app.cookieFor(IDS.dave); // Sin permisos

    const createRes = await app.call('POST', `/projects/${PROJECT_A}/share-links`, {
      cookie: aliceCookie,
      body: { shareMode: 'CURRENT', expiresInDays: 7 }
    });
    expect(createRes.status).toBe(201);
    const linkId: string = createRes.json.link.id;
    const sharePath: string = createRes.json.sharePath;

    // Sin sesión -> 401; sin permisos -> 403/404
    expect((await app.call('GET', `/projects/${PROJECT_A}/share-links/${linkId}/url`)).status).toBe(401);
    expect((await app.call('GET', `/projects/${PROJECT_A}/share-links/${linkId}/url`, { cookie: bobCookie })).status).toBe(403);
    expect((await app.call('GET', `/projects/${PROJECT_A}/share-links/${linkId}/url`, { cookie: daveCookie })).status).toBe(404);

    // Propietaria y ADMIN consultan el mismo URL original descifrado
    const aliceReveal = await app.call('GET', `/projects/${PROJECT_A}/share-links/${linkId}/url`, { cookie: aliceCookie });
    expect(aliceReveal.status).toBe(200);
    expect(aliceReveal.json.sharePath).toBe(sharePath);

    const adminReveal = await app.call('GET', `/projects/${PROJECT_A}/share-links/${linkId}/url`, { cookie: adminCookie });
    expect(adminReveal.status).toBe(200);
    expect(adminReveal.json.sharePath).toBe(sharePath);

    // Auditoría registra la consulta sin exponer el token
    const auditRows = await app.db.query<{ action_type: string; details: any }>(
      `SELECT action_type, details FROM audit_logs WHERE action_type = 'PROJECT_SHARE_LINK_REVEALED'`
    );
    expect(auditRows.length).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(auditRows)).not.toContain(createRes.json.token);

    // Simular link heredado previo a migración 011 (token_encrypted IS NULL)
    await app.db.query(
      `INSERT INTO project_share_links (id, project_id, share_mode, token_hash, token_encrypted, created_by_user_id)
       SELECT gen_random_uuid(), project_id, 'CURRENT', $1, NULL, $2::uuid
         FROM process_projects WHERE file_name = $3 LIMIT 1`,
      [sha256Hex('legacy-token-1234567890abcdef'), IDS.alice, PROJECT_A]
    );
    const listAfterLegacy = await app.call('GET', `/projects/${PROJECT_A}/share-links`, { cookie: aliceCookie });
    const legacyRow = listAfterLegacy.json.links.find((l: any) => l.id !== linkId);
    expect(legacyRow).toBeDefined();
    expect(legacyRow.canReveal).toBe(false);

    const legacyReveal = await app.call('GET', `/projects/${PROJECT_A}/share-links/${legacyRow.id}/url`, { cookie: aliceCookie });
    expect(legacyReveal.status).toBe(400);

    // Si se revoca el link cifrado, ya no puede consultarse (404)
    expect((await app.call('DELETE', `/projects/${PROJECT_A}/share-links/${linkId}`, { cookie: aliceCookie })).status).toBe(200);
    expect((await app.call('GET', `/projects/${PROJECT_A}/share-links/${linkId}/url`, { cookie: aliceCookie })).status).toBe(404);
  });
});
