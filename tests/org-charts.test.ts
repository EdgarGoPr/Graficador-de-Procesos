import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { IDS, createTestApp, sampleProject } from './helpers.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

function sampleOrgChart(title: string, extra: Record<string, unknown> = {}) {
  return {
    schemaVersion: '1.0.0',
    title,
    organizationName: 'Municipalidad Ejemplo',
    scopeUnit: 'Dirección General',
    layoutDirection: 'TB',
    version: '1.0',
    status: 'DRAFT',
    nodes: [
      {
        id: 'org_root',
        code: 'UO-01',
        name: 'Dirección General',
        unitKind: 'EXECUTIVE',
        parentId: null,
        position: { x: 0, y: 0 }
      },
      {
        id: 'org_area_1',
        code: 'UO-02',
        name: 'Mesa de Entradas',
        unitKind: 'OFFICE',
        parentId: 'org_root',
        position: { x: 0, y: 180 }
      }
    ],
    ...extra
  };
}

describe('Módulo independiente de Organigramas (PST-128)', () => {
  it('exige sesión autenticada para todas las rutas de organigramas', async () => {
    const app = await createTestApp();
    expect((await app.call('GET', '/org-charts')).status).toBe(401);
    expect((await app.call('POST', '/org-charts', { body: { orgChart: sampleOrgChart('Sin sesión') } })).status).toBe(401);
  });

  it('crea organigramas con código correlativo ORG-0001 independiente de Proyectos', async () => {
    const app = await createTestApp();
    const aliceCookie = await app.cookieFor(IDS.alice);

    const res1 = await app.call('POST', '/org-charts', {
      cookie: aliceCookie,
      body: { orgChart: sampleOrgChart('Organigrama General') }
    });
    expect(res1.status).toBe(200);
    expect(res1.json.code).toBe('ORG-0001');

    const res2 = await app.call('POST', '/org-charts', {
      cookie: aliceCookie,
      body: { orgChart: sampleOrgChart('Oficina de Compras', { code: 'ORG-0001' }) }
    });
    expect(res2.status).toBe(200);
    expect(res2.json.code).toBe('ORG-0002');
    expect(res2.json.codeReassignedFrom).toBe('ORG-0001');

    const list = await app.call('GET', '/org-charts', { cookie: aliceCookie });
    expect(list.status).toBe(200);
    expect(list.json.orgCharts).toHaveLength(2);
  });

  it('permite lectura compartida entre usuarios y restringe edición/borrado según permisos', async () => {
    const app = await createTestApp();
    const aliceCookie = await app.cookieFor(IDS.alice);
    const bobCookie = await app.cookieFor(IDS.bob);
    const adminCookie = await app.cookieFor(IDS.admin);

    const created = await app.call('POST', '/org-charts', {
      cookie: aliceCookie,
      body: { orgChart: sampleOrgChart('Dirección de Jurídicos') }
    });
    const id = created.json.id;

    // Lectura compartida para otro usuario autenticado (bob)
    const bobRead = await app.call('GET', `/org-charts/${id}`, { cookie: bobCookie });
    expect(bobRead.status).toBe(200);
    expect(bobRead.json.access.permission).toBe('READ_ONLY');

    // Bob no puede editar ni eliminar sin permiso EDITOR
    const bobDenied = await app.call('PUT', `/org-charts/${id}`, {
      cookie: bobCookie,
      body: { orgChart: sampleOrgChart('Intento sin permiso') }
    });
    expect(bobDenied.status).toBe(403);

    // Alice asigna EDITOR a Bob; el propietario (Alice) no puede quitarse
    const ownerFixed = await app.call('DELETE', `/org-charts/${id}/members/${IDS.alice}`, { cookie: aliceCookie });
    expect(ownerFixed.status).toBe(400);

    const grant = await app.call('PUT', `/org-charts/${id}/members/${IDS.bob}`, {
      cookie: aliceCookie,
      body: { permissionLevel: 'EDITOR' }
    });
    expect(grant.status).toBe(200);

    const bobEdit = await app.call('PUT', `/org-charts/${id}`, {
      cookie: bobCookie,
      body: { orgChart: sampleOrgChart('Dirección de Asuntos Jurídicos') }
    });
    expect(bobEdit.status).toBe(200);
    expect(bobEdit.json.orgChart.title).toBe('Dirección de Asuntos Jurídicos');

    // Bob (EDITOR no propietario) no puede eliminar; el propietario o ADMIN sí
    expect((await app.call('DELETE', `/org-charts/${id}`, { cookie: bobCookie })).status).toBe(403);
    expect((await app.call('DELETE', `/org-charts/${id}`, { cookie: adminCookie })).status).toBe(200);
  });

  it('duplica un organigrama con código nuevo e historial propio y valida unicidad de código', async () => {
    const app = await createTestApp();
    const aliceCookie = await app.cookieFor(IDS.alice);
    const bobCookie = await app.cookieFor(IDS.bob);

    const c1 = await app.call('POST', '/org-charts', {
      cookie: aliceCookie,
      body: { orgChart: sampleOrgChart('Organigrama Base', { status: 'APPROVED', version: '2.0' }) }
    });
    const id1 = c1.json.id;

    const dup = await app.call('POST', `/org-charts/${id1}/duplicate`, {
      cookie: bobCookie,
      body: {}
    });
    expect(dup.status).toBe(200);
    expect(dup.json.id).not.toBe(id1);
    expect(dup.json.code).toBe('ORG-0002');
    expect(dup.json.orgChart.status).toBe('DRAFT');
    expect(dup.json.orgChart.ownerUserId).toBe(IDS.bob);

    // No se puede reutilizar el código de otro organigrama al editar
    const conflictRes = await app.call('PUT', `/org-charts/${dup.json.id}`, {
      cookie: bobCookie,
      body: { orgChart: sampleOrgChart('Copia', { code: 'ORG-0001' }) }
    });
    expect(conflictRes.status).toBe(409);
  });

  it('devuelve los proyectos vinculados al organigrama respetando permisos por proyecto', async () => {
    const app = await createTestApp();
    const aliceCookie = await app.cookieFor(IDS.alice);
    const eveCookie = await app.cookieFor(IDS.eve);

    const org = await app.call('POST', '/org-charts', {
      cookie: aliceCookie,
      body: { orgChart: sampleOrgChart('Secretaría General') }
    });
    const orgId = org.json.id;

    // Alice vincula un proyecto propio a nivel de proyecto y carril
    const projAlice = sampleProject('Trámite de Mesa');
    (projAlice as any).linkedOrgChartId = orgId;
    (projAlice as any).pools = [
      {
        id: 'pool_1',
        name: 'Principal',
        organization: 'Org',
        lanes: [
          {
            id: 'lane_1',
            name: 'Mesa de Entradas',
            role: 'Operador',
            system: 'GDE',
            colorHex: '#0284C7',
            order: 0,
            orgChartId: orgId,
            orgNodeId: 'org_area_1'
          }
        ]
      }
    ];
    await app.call('PUT', '/projects/2026-12-09_proc-mesa-v1.0.json', {
      cookie: aliceCookie,
      body: { project: projAlice }
    });

    const aliceLinks = await app.call('GET', `/org-charts/${orgId}/linked-projects`, { cookie: aliceCookie });
    expect(aliceLinks.status).toBe(200);
    expect(aliceLinks.json.linkedProjects).toHaveLength(1);
    expect(aliceLinks.json.linkedProjects[0].linkedAtProjectLevel).toBe(true);
    expect(aliceLinks.json.linkedProjects[0].linkedLanes[0].orgNodeId).toBe('org_area_1');

    // Eve no tiene permiso sobre el proyecto de Alice, por lo tanto no lo ve en los vinculados
    const eveLinks = await app.call('GET', `/org-charts/${orgId}/linked-projects`, { cookie: eveCookie });
    expect(eveLinks.status).toBe(200);
    expect(eveLinks.json.linkedProjects).toHaveLength(0);
  });

  it('la migración 007 es idempotente y funciona sobre los scripts base del repo', async () => {
    const app = await createTestApp({ baseline: 'scripts' });
    const mig007 = readFileSync(join(ROOT, 'db/migrations/007_org_charts.sql'), 'utf8');
    await app.pg.exec(mig007); // segunda ejecución

    const aliceCookie = await app.cookieFor(IDS.alice);
    const created = await app.call('POST', '/org-charts', {
      cookie: aliceCookie,
      body: { orgChart: sampleOrgChart('Prueba scripts base') }
    });
    expect(created.status).toBe(200);
    expect(created.json.code).toBe('ORG-0001');
  });

  it('aplica trim(), rechaza nombres vacíos, códigos duplicados y ciclos entre sub-organigramas (PST-134)', async () => {
    const app = await createTestApp();
    const aliceCookie = await app.cookieFor(IDS.alice);

    // 1. Nombre vacío en unidad -> 400
    const badEmptyName = await app.call('POST', '/org-charts', {
      cookie: aliceCookie,
      body: {
        orgChart: sampleOrgChart('   Organigrama con espacios   ', {
          nodes: [
            { id: 'n1', code: 'UO-01', name: '   ', unitKind: 'EXECUTIVE', parentId: null, position: { x: 0, y: 0 } }
          ]
        })
      }
    });
    expect(badEmptyName.status).toBe(400);

    // 2. Código duplicado de unidad -> 400
    const badDupCode = await app.call('POST', '/org-charts', {
      cookie: aliceCookie,
      body: {
        orgChart: sampleOrgChart('Códigos duplicados', {
          nodes: [
            { id: 'n1', code: 'UO-01', name: 'Raíz', unitKind: 'EXECUTIVE', parentId: null, position: { x: 0, y: 0 } },
            { id: 'n2', code: 'uo-01', name: 'Área', unitKind: 'DEPARTMENT', parentId: 'n1', position: { x: 0, y: 180 } }
          ]
        })
      }
    });
    expect(badDupCode.status).toBe(400);

    // 3. Crear A y B con trim aplicado
    const orgA = await app.call('POST', '/org-charts', {
      cookie: aliceCookie,
      body: {
        orgChart: sampleOrgChart('  Organigrama A  ', {
          nodes: [
            {
              id: 'a1',
              code: ' UO-01 ',
              name: '  Dirección A  ',
              roleTitle: '  Titular  ',
              holderName: '  Ana  ',
              unitKind: 'EXECUTIVE',
              parentId: null,
              position: { x: 0, y: 0 }
            }
          ]
        })
      }
    });
    expect(orgA.status).toBe(200);
    expect(orgA.json.orgChart.title).toBe('Organigrama A');
    expect(orgA.json.orgChart.nodes[0].name).toBe('Dirección A');
    expect(orgA.json.orgChart.nodes[0].code).toBe('UO-01');
    expect(orgA.json.orgChart.nodes[0].holderName).toBe('Ana');

    const orgB = await app.call('POST', '/org-charts', {
      cookie: aliceCookie,
      body: { orgChart: sampleOrgChart('Organigrama B') }
    });
    expect(orgB.status).toBe(200);

    // A -> B permitido
    const linkAB = await app.call('PUT', `/org-charts/${orgA.json.id}`, {
      cookie: aliceCookie,
      body: {
        orgChart: {
          ...orgA.json.orgChart,
          nodes: [{ ...orgA.json.orgChart.nodes[0], linkedOrgChartId: orgB.json.id }]
        }
      }
    });
    expect(linkAB.status).toBe(200);

    // B -> B (auto-referencia) -> 400
    const selfRef = await app.call('PUT', `/org-charts/${orgB.json.id}`, {
      cookie: aliceCookie,
      body: {
        orgChart: {
          ...orgB.json.orgChart,
          nodes: [{ ...orgB.json.orgChart.nodes[0], linkedOrgChartId: orgB.json.id }, orgB.json.orgChart.nodes[1]]
        }
      }
    });
    expect(selfRef.status).toBe(400);

    // B -> A (ciclo A -> B -> A) -> 400
    const cycleBA = await app.call('PUT', `/org-charts/${orgB.json.id}`, {
      cookie: aliceCookie,
      body: {
        orgChart: {
          ...orgB.json.orgChart,
          nodes: [{ ...orgB.json.orgChart.nodes[0], linkedOrgChartId: orgA.json.id }, orgB.json.orgChart.nodes[1]]
        }
      }
    });
    expect(cycleBA.status).toBe(400);
  });

  it('migración 008 idempotente, versionado ISO mayor.menor, rol APPROVER, bloqueo e historial (PST-136)', async () => {
    const app = await createTestApp({ baseline: 'scripts' });
    const mig008 = readFileSync(join(ROOT, 'db/migrations/008_org_chart_governance.sql'), 'utf8');
    await app.pg.exec(mig008); // segunda ejecución idempotente

    const aliceCookie = await app.cookieFor(IDS.alice);
    const bobCookie = await app.cookieFor(IDS.bob);
    const carolCookie = await app.cookieFor(IDS.carol);

    // 1. Crear con versión heredada "1" -> se normaliza a "1.0"
    const created = await app.call('POST', '/org-charts', {
      cookie: aliceCookie,
      body: { orgChart: sampleOrgChart('Dirección de Gobernanza', { version: '1', preparedBy: 'Alice Propietaria' }) }
    });
    expect(created.status).toBe(200);
    expect(created.json.orgChart.version).toBe('1.0');
    const orgId = created.json.id;

    // Bob EDITOR, Carol APPROVER
    expect(
      (
        await app.call('PUT', `/org-charts/${orgId}/members/${IDS.bob}`, {
          cookie: aliceCookie,
          body: { permissionLevel: 'EDITOR' }
        })
      ).status
    ).toBe(200);
    expect(
      (
        await app.call('PUT', `/org-charts/${orgId}/members/${IDS.carol}`, {
          cookie: aliceCookie,
          body: { permissionLevel: 'APPROVER' }
        })
      ).status
    ).toBe(200);

    // 2. Guardar cambios en Borrador sube menor (1.0 -> 1.1) aunque cliente intente forzar "9.9"
    const bobEdit = await app.call('PUT', `/org-charts/${orgId}`, {
      cookie: bobCookie,
      body: {
        orgChart: {
          ...created.json.orgChart,
          version: '9.9',
          title: 'Dirección de Gobernanza Actualizada',
          status: 'IN_REVIEW',
          changeReason: 'Pase a revisión técnica'
        }
      }
    });
    expect(bobEdit.status).toBe(200);
    expect(bobEdit.json.orgChart.version).toBe('1.1');
    expect(bobEdit.json.orgChart.status).toBe('IN_REVIEW');

    // 3. EDITOR no puede aprobar (403)
    const bobApproveAttempt = await app.call('PUT', `/org-charts/${orgId}`, {
      cookie: bobCookie,
      body: { orgChart: { ...bobEdit.json.orgChart, status: 'APPROVED' } }
    });
    expect(bobApproveAttempt.status).toBe(403);

    // 4. APPROVER sí aprueba -> sube mayor (1.1 -> 2.0) y registra approvedBy/approvedAt
    const carolApprove = await app.call('PUT', `/org-charts/${orgId}`, {
      cookie: carolCookie,
      body: {
        orgChart: {
          ...bobEdit.json.orgChart,
          status: 'APPROVED',
          effectiveDate: '2026-12-10',
          changeReason: 'Aprobación ISO 9001'
        }
      }
    });
    expect(carolApprove.status).toBe(200);
    expect(carolApprove.json.orgChart.version).toBe('2.0');
    expect(carolApprove.json.orgChart.approvedBy).toBe('Carol Comentarista');
    expect(carolApprove.json.orgChart.approvedAt).toBeTruthy();

    // 5. En APPROVED o EFFECTIVE queda en solo lectura (403 al editar contenido)
    const editWhileApproved = await app.call('PUT', `/org-charts/${orgId}`, {
      cookie: carolCookie,
      body: { orgChart: { ...carolApprove.json.orgChart, title: 'Modificación prohibida' } }
    });
    expect(editWhileApproved.status).toBe(403);

    // Transición APPROVED -> EFFECTIVE permitida para APPROVER manteniendo v2.0
    const makeEffective = await app.call('PUT', `/org-charts/${orgId}`, {
      cookie: carolCookie,
      body: { orgChart: { ...carolApprove.json.orgChart, status: 'EFFECTIVE' } }
    });
    expect(makeEffective.status).toBe(200);
    expect(makeEffective.json.orgChart.version).toBe('2.0');

    // 6. Crear nueva revisión habilita borrador v2.1 conservando v2.0 en historial
    const newRev = await app.call('POST', `/org-charts/${orgId}/revisions`, {
      cookie: aliceCookie,
      body: { changeReason: 'Ajuste anual de áreas' }
    });
    expect(newRev.status).toBe(200);
    expect(newRev.json.orgChart.version).toBe('2.1');
    expect(newRev.json.orgChart.status).toBe('DRAFT');

    // 7. Consultar historial y restaurar la versión inicial v1.0 como nuevo borrador v2.2
    const history = await app.call('GET', `/org-charts/${orgId}/revisions`, { cookie: bobCookie });
    expect(history.status).toBe(200);
    expect(history.json.revisions.length).toBeGreaterThanOrEqual(4);
    const v1Rev = history.json.revisions.find((r: any) => r.version === '1.0');
    expect(v1Rev).toBeTruthy();

    const restored = await app.call('POST', `/org-charts/${orgId}/revisions/${v1Rev.id}/restore`, {
      cookie: bobCookie,
      body: {}
    });
    expect(restored.status).toBe(200);
    expect(restored.json.orgChart.version).toBe('2.2');
    expect(restored.json.orgChart.status).toBe('DRAFT');
    expect(restored.json.orgChart.title).toBe('Dirección de Gobernanza');
  });

  it('indexa unidades, titulares, cargos y códigos en GET /org-charts/search-index y searchText (PST-137)', async () => {
    const app = await createTestApp();
    const aliceCookie = await app.cookieFor(IDS.alice);

    const created = await app.call('POST', '/org-charts', {
      cookie: aliceCookie,
      body: {
        orgChart: sampleOrgChart('Infraestructura Digital', {
          nodes: [
            {
              id: 'n_root',
              code: 'UO-01',
              name: 'Dirección de Sistemas',
              holderName: 'Rodolfo Jabase',
              roleTitle: 'Director',
              unitKind: 'EXECUTIVE',
              parentId: null,
              position: { x: 0, y: 0 }
            },
            {
              id: 'n_datos',
              code: 'UO-10',
              name: 'Oficina de Datos',
              holderName: 'F. Martínez',
              roleTitle: 'Empleado',
              unitKind: 'OFFICE',
              parentId: 'n_root',
              position: { x: 0, y: 180 }
            }
          ]
        })
      }
    });
    expect(created.status).toBe(200);

    const listRes = await app.call('GET', '/org-charts', { cookie: aliceCookie });
    expect(listRes.status).toBe(200);
    expect(listRes.json.orgCharts[0].searchText).toContain('Rodolfo Jabase');
    expect(listRes.json.orgCharts[0].searchText).toContain('Oficina de Datos');

    const indexRes = await app.call('GET', '/org-charts/search-index', { cookie: aliceCookie });
    expect(indexRes.status).toBe(200);
    expect(indexRes.json.items).toHaveLength(2);
    expect(indexRes.json.items.some((i: any) => i.nodeCode === 'UO-10' && i.holderName === 'F. Martínez')).toBe(true);
  });

  it('autoguardado no crea versiones, manual sí, limpia motivo al revisar, no autocompleta Revisado por e impide autoaprobación/avisos si está configurado (PST-139)', async () => {
    const app = await createTestApp({ baseline: 'scripts' });
    const mig009 = readFileSync(join(ROOT, 'db/migrations/009_org_chart_fixes.sql'), 'utf8');
    await app.pg.exec(mig009); // idempotente

    const aliceCookie = await app.cookieFor(IDS.alice);
    const carolCookie = await app.cookieFor(IDS.carol);

    const created = await app.call('POST', '/org-charts', {
      cookie: aliceCookie,
      body: {
        orgChart: sampleOrgChart('Organigrama Políticas', {
          preventSelfApproval: true,
          blockApprovalWithWarnings: true
        })
      }
    });
    expect(created.status).toBe(200);
    const orgId = created.json.id;

    // Dar APPROVER a Carol
    await app.call('PUT', `/org-charts/${orgId}/members/${IDS.carol}`, {
      cookie: aliceCookie,
      body: { permissionLevel: 'APPROVER' }
    });

    // 1. Autoguardado (sin cambio de estado y sin saveVersion) NO sube versión ni crea revisión
    const autoSave = await app.call('PUT', `/org-charts/${orgId}`, {
      cookie: aliceCookie,
      body: {
        isAutoSave: true,
        orgChart: { ...created.json.orgChart, title: 'Organigrama Políticas Editado' }
      }
    });
    expect(autoSave.status).toBe(200);
    expect(autoSave.json.orgChart.version).toBe('1.0');
    const revsAfterAuto = await app.call('GET', `/org-charts/${orgId}/revisions`, { cookie: aliceCookie });
    expect(revsAfterAuto.json.revisions).toHaveLength(1);

    // 2. "Guardar versión" manual con motivo SÍ sube menor (1.0 -> 1.1)
    const manualSave = await app.call('PUT', `/org-charts/${orgId}`, {
      cookie: aliceCookie,
      body: {
        saveVersion: true,
        changeReason: 'Versión manual de respaldo',
        orgChart: autoSave.json.orgChart
      }
    });
    expect(manualSave.status).toBe(200);
    expect(manualSave.json.orgChart.version).toBe('1.1');

    // 3. Alice (autora) no puede aprobar si preventSelfApproval=true -> 403
    const selfApprove = await app.call('PUT', `/org-charts/${orgId}`, {
      cookie: aliceCookie,
      body: {
        changeReason: 'Intento autoaprobación',
        orgChart: { ...manualSave.json.orgChart, status: 'APPROVED' }
      }
    });
    expect(selfApprove.status).toBe(403);

    // 4. Carol intenta aprobar con motivo vacío -> 400
    const missingReason = await app.call('PUT', `/org-charts/${orgId}`, {
      cookie: carolCookie,
      body: { orgChart: { ...manualSave.json.orgChart, status: 'APPROVED', changeReason: '' } }
    });
    expect(missingReason.status).toBe(400);

    // 5. Carol intenta aprobar con un aviso de estructura (múltiples raíces) cuando blockApprovalWithWarnings=true -> 400
    const badStructureApprove = await app.call('PUT', `/org-charts/${orgId}`, {
      cookie: carolCookie,
      body: {
        changeReason: 'Con advertencia abierta',
        orgChart: {
          ...manualSave.json.orgChart,
          status: 'APPROVED',
          nodes: [
            ...manualSave.json.orgChart.nodes,
            { id: 'r2', code: 'UO-09', name: 'Raíz Extra', unitKind: 'EXECUTIVE', parentId: null, position: { x: 300, y: 0 } }
          ]
        }
      }
    });
    expect(badStructureApprove.status).toBe(400);

    // 6. Carol aprueba limpio -> v2.0 y reviewedBy sigue vacío (no autocompletado!)
    const okApprove = await app.call('PUT', `/org-charts/${orgId}`, {
      cookie: carolCookie,
      body: {
        changeReason: 'Aprobación conforme ISO 9001',
        orgChart: { ...manualSave.json.orgChart, status: 'APPROVED' }
      }
    });
    expect(okApprove.status).toBe(200);
    expect(okApprove.json.orgChart.version).toBe('2.0');
    expect(okApprove.json.orgChart.reviewedBy).toBe('');

    // 7. Crear nueva revisión limpia changeReason ("")
    const freshDraft = await app.call('POST', `/org-charts/${orgId}/revisions`, {
      cookie: carolCookie,
      body: {}
    });
    expect(freshDraft.status).toBe(200);
    expect(freshDraft.json.orgChart.changeReason).toBe('');
    expect(freshDraft.json.orgChart.version).toBe('2.1');
  });
});
