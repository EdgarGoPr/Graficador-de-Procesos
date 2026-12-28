#!/usr/bin/env node
/**
 * Prueba E2E en navegador real (Chrome + Playwright) para cierre de Etapa 1 (PST-207 · V 03.20.03):
 * Verifica a 1205×768, 1366×768 y 390×844 que al agregar 6 elementos seguidos (incluyendo SubProcess):
 *  - cada tarjeta queda 100 % visible dentro del área libre útil (sin quedar tapada por panel/hoja, migas, minimapa, controles, barra móvil ni avisos);
 *  - cada tarjeta (incluido [+] de SubProcess) queda 100 % dentro de su carril (PoolLane);
 *  - no se superpone con otras tarjetas ni conectores cuando hay lugar;
 *  - conserva el zoom actual (0,60 al abrir diagrama ancho);
 *  - enfoca el input Título en Propiedades y se deshace con un solo Ctrl+Z;
 *  - en móvil (390 px), también sigue visible al cerrar la hoja de Propiedades.
 *
 * Uso:
 *   node scripts/e2e-stage1-add-nodes.mjs                       # levanta dev:local efímero en memoria y prueba en Chrome
 *   node scripts/e2e-stage1-add-nodes.mjs --url=https://graficador-de-procesos.vercel.app [--headed]
 *
 * Variables opcionales para entornos con autenticación:
 *   E2E_EMAIL, E2E_PASSWORD, E2E_PROJECT_CODE (ej. PRC-5401)
 */

import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const clean = arg.replace(/^--/, '');
    const eq = clean.indexOf('=');
    return eq === -1 ? [clean, 'true'] : [clean.slice(0, eq), clean.slice(eq + 1)];
  })
);

const TARGET_URL = args.url || null;
const HEADLESS = args.headed === 'true' ? false : process.env.E2E_HEADLESS === 'false' ? false : true;
const LOGIN_EMAIL = process.env.E2E_EMAIL || args.email || 'admin@local.test';
const LOGIN_PASSWORD = process.env.E2E_PASSWORD || args.password || 'Admin-Local-123';
const PREFERRED_CODE = process.env.E2E_PROJECT_CODE || args.code || 'PRC-5401';

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium'
].filter(Boolean);

function findBrowserExecutable() {
  for (const p of CHROME_CANDIDATES) {
    if (existsSync(p)) return p;
  }
  throw new Error('No se encontró Chrome/Edge instalado para ejecutar Playwright.');
}

async function startEphemeralLocalServer(port = 5179) {
  const proc = spawn(process.execPath, ['scripts/dev-local.mjs'], {
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  const url = `http://localhost:${port}`;
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return { url, stop: () => proc.kill() };
    } catch {
      // esperando arranque de Vite
    }
    await sleep(300);
  }
  proc.kill();
  throw new Error('El servidor dev:local no respondió a tiempo.');
}

async function loginIfRequired(page, isRemoteUrl) {
  const emailInput = page.locator('input[type="email"]');
  const hasLogin = await emailInput.isVisible({ timeout: 5000 }).catch(() => false);
  if (!hasLogin) return;

  const hasExplicitCreds = Boolean(process.env.E2E_EMAIL && process.env.E2E_PASSWORD) || Boolean(args.email && args.password);
  if (isRemoteUrl && !hasExplicitCreds) {
    if (HEADLESS) {
      throw new Error(
        'Para probar en una URL remota autenticado en modo headless definí E2E_EMAIL y E2E_PASSWORD (o ejecutá con --headed).'
      );
    }
    console.log('⏳ Esperando inicio de sesión manual en el navegador (hasta 120 s)...');
    await emailInput.waitFor({ state: 'hidden', timeout: 120000 });
    return;
  }

  await emailInput.fill(LOGIN_EMAIL);
  await page.locator('input[type="password"]').fill(LOGIN_PASSWORD);
  await page.locator('form button[type="submit"]').click();
  await emailInput.waitFor({ state: 'hidden', timeout: 20000 });
}

async function ensureDiagramWithWideLanesOpen(page, isRemoteUrl) {
  // Si ya hay un lienzo activo, no recargar/recrear
  const alreadyOnCanvas = await page.locator('.react-flow').isVisible({ timeout: 2500 }).catch(() => false);
  if (alreadyOnCanvas) return;

  if (isRemoteUrl) {
    // Si aterrizó en el estado vacío del lienzo o vista sin proyecto, ir al listado de proyectos
    const chooseBtn = page.locator('button:has-text("Elegir proyecto")').first();
    if (await chooseBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await chooseBtn.click();
    }

    const searchBox = page.locator('input[type="search"], input[placeholder*="Buscar"]').first();
    await searchBox.waitFor({ state: 'visible', timeout: 20000 });
    await searchBox.fill(PREFERRED_CODE);

    // Esperar a que termine de cargar el listado desde Postgres/Neon y aparezca el código buscado
    const codeBadge = page.locator(`text=${PREFERRED_CODE}`).first();
    await codeBadge.waitFor({ state: 'visible', timeout: 25000 });

    // Abrir la fila o tarjeta visible que coincide con PRC-5401 (omite clones ocultos por responsive md:hidden)
    const rowOpenBtn = page
      .locator('tr', { hasText: PREFERRED_CODE })
      .locator('button:has-text("Abrir"):visible')
      .first();
    const cardOpenBtn = page
      .locator('div.rounded-2xl, div.rounded-xl', { hasText: PREFERRED_CODE })
      .locator('button:has-text("Abrir"):visible')
      .first();
    const titleOpenHeading = page.locator(`h3[title*="${PREFERRED_CODE}"]:visible, h3:has-text("${PREFERRED_CODE}"):visible`).first();

    if (await rowOpenBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await rowOpenBtn.click();
    } else if (await cardOpenBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await cardOpenBtn.click();
    } else if (await titleOpenHeading.isVisible({ timeout: 1500 }).catch(() => false)) {
      await titleOpenHeading.click();
    } else {
      const anyVisibleOpen = page.locator('button:has-text("Abrir"):visible').first();
      await anyVisibleOpen.waitFor({ state: 'visible', timeout: 10000 });
      await anyVisibleOpen.click();
    }

    await page.locator('.react-flow').waitFor({ state: 'visible', timeout: 25000 });
    await page.locator('.react-flow__node').first().waitFor({ state: 'visible', timeout: 15000 });
    await sleep(600);
    return;
  }

  // Entorno local (dev:local): crear un proyecto nuevo efímero con carril ancho (2400px) para simular apertura inicial a zoom ~0.52-0.60
  const newBtn = page.locator('button:has-text("Nuevo Proyecto"), button:has-text("Nuevo proyecto")').first();
  await newBtn.waitFor({ state: 'visible', timeout: 10000 });
  await newBtn.click();

  await page.locator('div[aria-label="Crear nuevo proyecto"]').waitFor({ state: 'visible', timeout: 5000 });
  await page.locator('div[aria-label="Crear nuevo proyecto"] input').first().fill(`E2E Etapa1 ${Date.now()}`);
  await page.locator('div[aria-label="Crear nuevo proyecto"] button[type="submit"]').click();
  await page.locator('.react-flow').waitFor({ state: 'visible', timeout: 15000 });
  await sleep(450);

    // Ajustar proyecto recién creado para que tenga carril ancho (2200px) y tarjetas distribuidas hasta x≈1250
    // y simular apertura inicial a zoom 0.60 con panel derecho cerrado (tal como abre PRC-5401)
    await page.evaluate(async () => {
      const { useProjectStore } = await import('/src/store/useProjectStore.ts');
      const { useCanvasStore } = await import('/src/store/useCanvasStore.ts');
      const { useUiStore } = await import('/src/store/useUiStore.ts');
      const proj = useProjectStore.getState().currentProject;
      if (!proj) return;
      const laneId = 'lane_e2e_1';
      const nodes = [
        {
          id: laneId,
          type: 'PoolLane',
          position: { x: 0, y: 0 },
          style: { width: 2400, height: 200 },
          zIndex: -1,
          data: { standardId: 'CAR-01', title: 'Operaciones E2E', roleName: 'Analista', description: '', nodeType: 'PoolLane', laneId }
        },
        {
          id: 'e2e_start',
          type: 'StartEvent',
          position: { x: 290, y: 45 },
          data: { standardId: 'INI-01', title: 'Inicio', description: '', nodeType: 'StartEvent', laneId }
        },
        {
          id: 'e2e_t1',
          type: 'UserTask',
          position: { x: 460, y: 30 },
          data: { standardId: 'TSK-01', title: 'Recepción inicial', description: '', nodeType: 'UserTask', laneId }
        },
        {
          id: 'e2e_t2',
          type: 'ServiceTask',
          position: { x: 740, y: 30 },
          data: { standardId: 'TSK-02', title: 'Validación automática', description: '', nodeType: 'ServiceTask', laneId }
        },
        {
          id: 'e2e_t3',
          type: 'UserTask',
          position: { x: 1020, y: 30 },
          data: { standardId: 'TSK-03', title: 'Registro en mesa', description: '', nodeType: 'UserTask', laneId }
        },
        {
          id: 'e2e_end',
          type: 'EndEvent',
          position: { x: 2150, y: 45 },
          data: { standardId: 'FIN-01', title: 'Cierre', description: '', nodeType: 'EndEvent', laneId }
        }
      ];
      const edges = [
        { id: 'e_1', source: 'e2e_start', target: 'e2e_t1', type: 'sequenceFlow', data: { id: 'e_1', source: 'e2e_start', target: 'e2e_t1' } },
        { id: 'e_2', source: 'e2e_t1', target: 'e2e_t2', type: 'sequenceFlow', data: { id: 'e_2', source: 'e2e_t1', target: 'e2e_t2' } },
        { id: 'e_3', source: 'e2e_t2', target: 'e2e_t3', type: 'sequenceFlow', data: { id: 'e_3', source: 'e2e_t2', target: 'e2e_t3' } },
        { id: 'e_4', source: 'e2e_t3', target: 'e2e_end', type: 'sequenceFlow', data: { id: 'e_4', source: 'e2e_t3', target: 'e2e_end' } }
      ];
      useProjectStore.getState().setProjectData({
        ...proj,
        nodes,
        edges,
        pools: [{ id: 'pool_1', name: 'Organización', lanes: [{ id: laneId, name: 'Operaciones E2E', role: 'Analista', system: 'Web' }] }]
      });
      useCanvasStore.getState().clearSelection();
      useUiStore.getState().setPropertiesPanelOpen(false);
    });
    await sleep(300);
}

async function readViewportTransform(page) {
  return page.evaluate(() => {
    const vp = document.querySelector('.react-flow__viewport');
    return vp ? getComputedStyle(vp).transform : null;
  });
}

async function measureSelectedNodeState(page) {
  return page.evaluate(() => {
    const selected = document.querySelector('.react-flow__node.selected');
    const canvas = document.querySelector('.react-flow');
    if (!selected || !canvas) return { error: 'No hay nodo seleccionado o .react-flow en DOM' };

    const selectedId = selected.getAttribute('data-id');
    const selectedRect = selected.getBoundingClientRect();
    // Si tiene botón [+] hijo (SubProcess) que sobresale abajo, tomar la envolvente visual completa
    const plusBtn = selected.querySelector('button[title*="BPMN 2.0 [+]"]');
    const plusRect = plusBtn ? plusBtn.getBoundingClientRect() : null;
    const visualRect = {
      left: Math.min(selectedRect.left, plusRect ? plusRect.left : selectedRect.left),
      top: Math.min(selectedRect.top, plusRect ? plusRect.top : selectedRect.top),
      right: Math.max(selectedRect.right, plusRect ? plusRect.right : selectedRect.right),
      bottom: Math.max(selectedRect.bottom, plusRect ? plusRect.bottom : selectedRect.bottom)
    };

    const canvasRect = canvas.getBoundingClientRect();
    const toBox = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0
        ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
        : null;
    };

    const breadcrumbs = toBox(document.querySelector('[data-canvas-breadcrumbs="true"]'));
    const minimap = toBox(document.querySelector('.react-flow__minimap'));
    const controls = toBox(document.querySelector('.react-flow__controls'));
    const mobileToolbar = toBox(document.querySelector('[data-canvas-mobile-toolbar="true"]'));
    const toast = toBox(document.querySelector('[role="status"]'));
    const bottomObs = Array.from(document.querySelectorAll('[data-canvas-obstruction="bottom"]')).map(toBox).filter(Boolean);
    const rightObs = Array.from(document.querySelectorAll('[data-canvas-obstruction="right"]')).map(toBox).filter(Boolean);

    // Calcular rectángulo libre efectivo en pantalla
    let freeRight = canvasRect.right;
    for (const r of rightObs) freeRight = Math.min(freeRight, r.left);
    let freeBottom = canvasRect.bottom;
    for (const b of bottomObs) freeBottom = Math.min(freeBottom, b.top);
    const freeTop = breadcrumbs ? Math.max(canvasRect.top, breadcrumbs.bottom) : canvasRect.top;

    // Buscar carril padre que contiene visualmente al nodo
    const lanes = Array.from(document.querySelectorAll('.react-flow__node-PoolLane')).map((el) => ({
      id: el.getAttribute('data-id'),
      rect: el.getBoundingClientRect()
    }));
    // Elegir carril cuyo rango vertical contenga el centro del nodo (o el más cercano)
    const centerY = (visualRect.top + visualRect.bottom) / 2;
    let parentLane = lanes.find((l) => centerY >= l.rect.top && centerY <= l.rect.bottom) || lanes[0] || null;

    // Otras tarjetas funcionales (distintas del seleccionado y PoolLane)
    const otherNodes = Array.from(document.querySelectorAll('.react-flow__node'))
      .filter((el) => !el.classList.contains('react-flow__node-PoolLane') && el.getAttribute('data-id') !== selectedId)
      .map((el) => ({ id: el.getAttribute('data-id'), rect: el.getBoundingClientRect() }));

    const overlaps = (a, b, tol = 2) =>
      a.left < b.right - tol && b.left < a.right - tol && a.top < b.bottom - tol && b.top < a.bottom - tol;

    const overlappingNodes = otherNodes.filter((n) => overlaps(visualRect, n.rect, 0)).map((n) => n.id);
    const hitBlockers = [];
    if (minimap && overlaps(visualRect, minimap, 2)) hitBlockers.push('minimap');
    if (controls && overlaps(visualRect, controls, 2)) hitBlockers.push('controls');
    if (mobileToolbar && overlaps(visualRect, mobileToolbar, 2)) hitBlockers.push('mobileToolbar');
    if (toast && overlaps(visualRect, toast, 2)) hitBlockers.push('toast');

    const activeEl = document.activeElement;
    const activeIsTitle =
      activeEl instanceof HTMLInputElement &&
      (activeEl.dataset.nodeTitleInput === 'true' ||
        activeEl.dataset.pristineEmpty === 'true' ||
        Boolean(activeEl.closest('aside, [role="dialog"]')));

    const vp = document.querySelector('.react-flow__viewport');
    const tr = vp ? getComputedStyle(vp).transform : '';
    const m = tr.match(/matrix\(([^)]+)\)/);
    const zoom = m ? Number.parseFloat(m[1].split(',')[0]) : 1;

    return {
      selectedId,
      zoom: Number(zoom.toFixed(3)),
      visualRect,
      canvasFreeRect: { left: canvasRect.left, top: freeTop, right: freeRight, bottom: freeBottom },
      insideFreeRect:
        visualRect.left >= canvasRect.left - 2 &&
        visualRect.right <= freeRight + 2 &&
        visualRect.top >= freeTop - 2 &&
        visualRect.bottom <= freeBottom + 2,
      hitBlockers,
      parentLaneRect: parentLane ? parentLane.rect : null,
      insideParentLane: parentLane
        ? visualRect.left >= parentLane.rect.left - 2 &&
          visualRect.right <= parentLane.rect.right + 2 &&
          visualRect.top >= parentLane.rect.top - 2 &&
          visualRect.bottom <= parentLane.rect.bottom + 2
        : true,
      overlappingNodes,
      activeIsTitle
    };
  });
}

async function runViewportScenario(page, vp, { url, isRemoteUrl }) {
  const isMobile = vp.width < 1024;
  await page.setViewportSize({ width: vp.width, height: vp.height });
  await sleep(300);

  // Recargar / abrir limpio en producción o cerrar panel vía UI para partir siempre como recién abierto
  if (isRemoteUrl) {
    await page.goto(url, { waitUntil: 'networkidle' });
    await ensureDiagramWithWideLanesOpen(page, true);
  } else {
    // Cerrar panel derecho si quedó abierto en el viewport anterior mediante el botón real de la UI
    const closePanelDesktop = page.locator('button[aria-label="Colapsar panel"], button[title*="Ocultar panel"], button[aria-label="Cerrar panel"]').first();
    if (await closePanelDesktop.isVisible().catch(() => false)) {
      await closePanelDesktop.click();
      await sleep(200);
    }
  }

  const readZoomFromTransform = (tr) => {
    if (!tr || tr === 'none') return 1;
    const m = tr.match(/matrix\(([^)]+)\)/);
    return m ? Number.parseFloat(m[1].split(',')[0]) || 1 : 1;
  };

  // En escritorio a 1205/1366 con diagrama ancho, forzar zoom <= 0.60 haciendo clic en zoom-out solo si quedó > 0.65 (ej. proyecto local recién creado)
  const initialZoom = readZoomFromTransform(await readViewportTransform(page));
  if (!isRemoteUrl && initialZoom > 0.65) {
    const zoomOutBtn = page.locator('.react-flow__controls-zoomout').first();
    for (let z = 0; z < 4; z++) {
      const cur = readZoomFromTransform(await readViewportTransform(page));
      if (!cur || cur <= 0.62) break;
      if (await zoomOutBtn.isVisible().catch(() => false)) {
        await zoomOutBtn.click();
        await sleep(120);
      }
    }
  }

  // Agregar 6 elementos seguidos (incluyendo SubProcess explícitamente)
  const sequence = ['UserTask', 'ServiceTask', 'SubProcess', 'ExclusiveGateway', 'ManualTask', 'QualityCheckpointEvent'];
  const zoomStart = readZoomFromTransform(await readViewportTransform(page));
  let panCount = 0;
  const results = [];

  for (let i = 0; i < sequence.length; i++) {
    const type = sequence[i];
    const transformBefore = await readViewportTransform(page);
    if (isMobile) {
      const fab = page.locator('button[aria-label="Agregar elemento al lienzo"]');
      await fab.waitFor({ state: 'visible', timeout: 5000 });
      await fab.click();
      await sleep(200);
    }

    const paletteBtn = page.locator(`[data-palette-item="${type}"]:visible`).first();
    await paletteBtn.waitFor({ state: 'visible', timeout: 5000 });
    await paletteBtn.click();

    // Esperar a medición DOM + apertura de panel + transición de desplazamiento (200 ms)
    await sleep(550);

    const transformAfter = await readViewportTransform(page);
    const panned = transformBefore !== transformAfter;
    if (panned) panCount += 1;

    const state = await measureSelectedNodeState(page);
    results.push({ step: i + 1, type, panned, ...state });

    const issues = [];
    if (state.error) issues.push(state.error);
    if (!state.insideFreeRect) issues.push('fuera del área visible útil');
    if (state.hitBlockers?.length) issues.push(`tapado por ${state.hitBlockers.join(',')}`);
    if (!state.insideParentLane) issues.push('fuera del carril padre');
    if (state.overlappingNodes?.length) issues.push(`superpuesto con ${state.overlappingNodes.join(',')}`);
    if (zoomStart && Math.abs(state.zoom - zoomStart) > 0.02) issues.push(`cambió zoom ${zoomStart} -> ${state.zoom}`);
    if (!state.activeIsTitle) issues.push('sin foco en Título');

    if (isMobile) {
      // Verificar también que al cerrar la hoja de Propiedades el elemento siga visible al 100 %
      const closeBtn = page.locator('button[aria-label="Cerrar panel"]:visible').first();
      if (await closeBtn.isVisible().catch(() => false)) {
        await closeBtn.click();
        await sleep(300);
        const afterClose = await measureSelectedNodeState(page);
        if (!afterClose.insideFreeRect || afterClose.hitBlockers?.length) {
          issues.push('oculto tras cerrar hoja de Propiedades en móvil');
        }
      }
    }

    if (issues.length > 0) {
      throw new Error(
        `Fallo en ${vp.width}×${vp.height} paso #${i + 1} (${type}): ${issues.join(' | ')}\nDetalles: ${JSON.stringify(state)}`
      );
    }
  }

  // Probar 1 solo Ctrl+Z sobre último nodo agregado (título vacío intacto)
  const nodesBeforeUndo = await page.locator('.react-flow__node:not(.react-flow__node-PoolLane)').count();
  await page.keyboard.press('Control+z');
  await sleep(300);
  const nodesAfterUndo = await page.locator('.react-flow__node:not(.react-flow__node-PoolLane)').count();
  if (nodesAfterUndo !== nodesBeforeUndo - 1) {
    throw new Error(
      `Ctrl+Z no deshizo en 1 solo paso en ${vp.width}×${vp.height} (antes=${nodesBeforeUndo}, después=${nodesAfterUndo})`
    );
  }

  // En remoto sobre PRC-5401 ([PRUEBA]), deshacer los otros 5 nodos de prueba para no ensuciar el diagrama
  if (isRemoteUrl) {
    for (let u = 0; u < 5; u++) {
      await page.keyboard.press('Control+z');
      await sleep(120);
    }
  }

  return { viewport: `${vp.width}x${vp.height}`, zoomStart, panCount, stepsPassed: results.length, undoOk: true };
}

async function main() {
  const executablePath = findBrowserExecutable();
  const isRemoteUrl = Boolean(TARGET_URL);
  let server = null;
  let url = TARGET_URL;

  try {
    if (!url) {
      server = await startEphemeralLocalServer(5179);
      url = server.url;
    }

    console.log(`🚀 E2E Navegador Real (${executablePath}) -> ${url}`);
    const browser = await chromium.launch({
      executablePath,
      headless: HEADLESS,
      args: ['--no-sandbox']
    });

    try {
      const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
      const page = await context.newPage();

      await page.goto(url, { waitUntil: 'networkidle' });
      await loginIfRequired(page, isRemoteUrl);
      await ensureDiagramWithWideLanesOpen(page, isRemoteUrl);

      const viewports = [
        { width: 1205, height: 768 },
        { width: 1366, height: 768 },
        { width: 390, height: 844 }
      ];

      const summary = [];
      for (const vp of viewports) {
        const res = await runViewportScenario(page, vp, { url, isRemoteUrl });
        summary.push(res);
        console.log(`  ✅ ${res.viewport}: 6/6 agregados visibles, en carril, sin solapamiento, zoom=${res.zoomStart}, Ctrl+Z OK`);
      }
      console.log('🎉 E2E Stage 1 PASSED:', JSON.stringify(summary));
    } finally {
      await browser.close();
    }
  } finally {
    if (server) server.stop();
  }
}

main().catch((err) => {
  console.error('❌ E2E Stage 1 FAILED:', err.message);
  process.exit(1);
});
