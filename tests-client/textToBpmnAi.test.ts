import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {}
  });
});

vi.mock('../src/store/useUiStore', () => ({
  useUiStore: Object.assign(() => ({ showNotification: vi.fn() }), {
    getState: () => ({ showNotification: vi.fn() })
  }),
  useIsDarkTheme: () => true
}));

import { ApiError } from '../src/services/apiClient';
import { aiJsonToDraft, generateDraftWithAi } from '../src/services/textToBpmn/ai';
import { buildDiagramFromText, draftToDiagram, lintDraft } from '../src/services/textToBpmn';
import { runQualityAudit } from '../src/services/qualityLinter';
import { AiFallbackBanner, resolveProjectGeneratorKey, shouldResetGeneratorForProject } from '../src/components/modals/TextToDiagramModal';

/** Respuesta válida: recepción, control con bucle, dictamen y fin. */
const VALID = {
  lanes: [{ name: 'Mesa de Entradas' }, { name: 'Asuntos Jurídicos' }, { name: 'mesa de entradas' }],
  nodes: [
    { id: 'n1', type: 'StartEvent', title: 'Expediente presentado', lane: 'Mesa de Entradas', step: 1 },
    { id: 'n2', type: 'UserTask', title: 'Recibir expediente', lane: 'Mesa de Entradas', step: 1, source: 'Mesa de Entradas recibe el expediente.' },
    { id: 'n3', type: 'QualityCheckpointEvent', title: 'Controlar documentación', lane: 'Mesa de Entradas', step: 2 },
    { id: 'n4', type: 'ExclusiveGateway', title: '¿Documentación completa?', lane: 'Mesa de Entradas', step: 3 },
    { id: 'n5', type: 'UserTask', title: 'Solicitar subsanación', lane: 'Área inexistente', step: 3 },
    { id: 'n6', type: 'UserTask', title: 'Emitir dictamen', lane: 'Asuntos Jurídicos', step: 4, slaValue: 5, slaUnit: 'BUSINESS_DAYS', tool: 'GDE' },
    { id: 'n7', type: 'EndEvent', title: 'Expediente resuelto', lane: 'Asuntos Jurídicos', step: 5 }
  ],
  edges: [
    { from: 'n1', to: 'n2' },
    { from: 'n2', to: 'n3' },
    { from: 'n3', to: 'n4' },
    { from: 'n4', to: 'n5', label: 'No' },
    { from: 'n4', to: 'n6', label: 'Sí' },
    { from: 'n5', to: 'n2' },
    { from: 'n6', to: 'n7' },
    { from: 'n6', to: 'n7' }
  ]
};

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const geminiReply = (obj: unknown, finishReason = 'STOP') => ({
  candidates: [{ content: { parts: [{ text: 'razonando…', thought: true }, { text: typeof obj === 'string' ? obj : JSON.stringify(obj) }] }, finishReason }]
});

describe('Texto a BPMN · modo IA (validación de la respuesta)', () => {
  it('convierte una respuesta válida al diagrama intermedio', () => {
    const res = aiJsonToDraft(VALID);
    if (!('draft' in res)) throw new Error(res.error);
    const { draft } = res;
    // Alias de carril fusionado
    expect(draft.lanes.map((l) => l.name)).toEqual(['Mesa de Entradas', 'Asuntos Jurídicos']);
    // Ids en el formato del generador
    expect(draft.nodes.map((n) => n.id)).toContain('node_gen_tsk_01');
    expect(draft.nodes.find((n) => n.type === 'ExclusiveGateway')!.id).toBe('node_gen_gtw_01');
    // SLA y herramienta
    const dictamen = draft.nodes.find((n) => n.title === 'Emitir dictamen')!;
    expect(dictamen.sla).toMatchObject({ value: 5, unit: 'BUSINESS_DAYS', iso8601String: 'P5D' });
    expect(dictamen.tool).toBe('GDE');
    // Carril desconocido → hereda del predecesor y avisa
    const subs = draft.nodes.find((n) => n.title === 'Solicitar subsanación')!;
    expect(subs.laneKey).toBe(draft.lanes[0].key);
    expect(draft.warnings.some((w) => w.code === 'ROLE_INFERRED' && w.nodeId === subs.id)).toBe(true);
    // Bucle marcado y conexión duplicada descartada
    expect(draft.edges.filter((e) => e.isLoop)).toHaveLength(1);
    expect(draft.edges).toHaveLength(7);
    // Descripción desde la frase de origen
    expect(draft.nodes.find((n) => n.title === 'Recibir expediente')!.description).toBe('Mesa de Entradas recibe el expediente.');

    // Pasa por la misma validación y da un diagrama sin errores del Auditor
    const linted = lintDraft(draft);
    expect(linted.warnings.filter((w) => !['LANES_MERGED', 'LANE_REMOVED'].includes(w.code))).toEqual([]);
    const built = draftToDiagram(linted.draft);
    const audit = runQualityAudit(built.nodes, built.edges, []);
    expect(audit.criticalCount).toBe(0);
  });

  it('normaliza el nombre del carril con el catálogo', () => {
    const res = aiJsonToDraft(VALID, [{ name: 'Asuntos Juridicos', organizationUnit: '', defaultSystem: 'GDE', colorHex: '#111111' }]);
    if (!('draft' in res)) throw new Error(res.error);
    const lane = res.draft.lanes.find((l) => l.catalog);
    expect(lane?.name).toBe('Asuntos Juridicos');
  });

  it.each([
    ['estructura incompleta', { nodes: [] }, /carriles, nodos y conexiones/],
    ['sin nodos', { lanes: [], nodes: [], edges: [] }, /no tiene nodos/],
    ['tipo no permitido', (() => { const j = clone(VALID); j.nodes[1].type = 'PoolLane'; return j; })(), /tipo no permitido/],
    ['id repetido', (() => { const j = clone(VALID); j.nodes[2].id = 'n2'; return j; })(), /repetido/],
    ['tarea sin título', (() => { const j = clone(VALID); j.nodes[1].title = ' '; return j; })(), /no tiene título/],
    ['referencia inexistente', (() => { const j = clone(VALID); j.edges.push({ from: 'n6', to: 'n99' }); return j; })(), /inexistente/],
    ['sin fin', (() => { const j = clone(VALID); j.nodes = j.nodes.filter((n) => n.type !== 'EndEvent'); j.edges = j.edges.filter((e) => e.to !== 'n7'); return j; })(), /fin/],
    ['sin inicio', (() => { const j = clone(VALID); j.nodes = j.nodes.filter((n) => n.type !== 'StartEvent'); j.edges = j.edges.filter((e) => e.from !== 'n1'); return j; })(), /inicio/],
    ['nodo suelto', (() => { const j = clone(VALID); j.nodes.push({ id: 'n8', type: 'UserTask', title: 'Archivar', lane: 'Mesa de Entradas', step: 6 }); return j; })(), /no está conectado/],
    ['bucle sin salida', (() => { const j = clone(VALID); j.edges = j.edges.filter((e) => !(e.from === 'n4' && e.to === 'n6')); return j; })(), /no se llega a ningún fin/]
  ])('rechaza: %s', (_name, json, re) => {
    const res = aiJsonToDraft(json);
    expect('error' in res && res.error).toMatch(re);
  });
});

describe('Texto a BPMN · modo IA (llamada y fallback)', () => {
  it('pide JSON con esquema estricto y devuelve el diagrama', async () => {
    let payload: any;
    const res = await generateDraftWithAi('Mesa de Entradas recibe el expediente.', [], {
      call: async (p) => {
        payload = p;
        return geminiReply(VALID);
      }
    });
    expect('draft' in res).toBe(true);
    expect(payload.generationConfig.responseMimeType).toBe('application/json');
    expect(payload.generationConfig.responseSchema.required).toEqual(['lanes', 'nodes', 'edges']);
    expect(payload.contents[0].parts[0].text).toContain('Mesa de Entradas recibe el expediente.');
  });

  it('acepta el JSON envuelto en ```json', async () => {
    const res = await generateDraftWithAi('texto', [], { call: async () => geminiReply('```json\n' + JSON.stringify(VALID) + '\n```') });
    expect('draft' in res).toBe(true);
  });

  it.each([
    ['respuesta cortada', async () => geminiReply(VALID, 'MAX_TOKENS'), /cortada/],
    ['respuesta vacía', async () => ({ candidates: [] }), /vacía/],
    ['texto que no es JSON', async () => geminiReply('No puedo ayudarte con eso.'), /JSON válido/],
    ['error del servidor', async () => { throw new Error('El servicio de IA está saturado'); }, /saturado/],
    ['JSON incoherente', async () => geminiReply({ lanes: [], nodes: [{ id: 'a', type: 'UserTask', title: 'X', lane: '', step: 1 }], edges: [] }), /inicio/]
  ])('devuelve error (para usar el analizador local): %s', async (_n, call, re) => {
    const res = await generateDraftWithAi('texto', [], { call: call as any });
    expect('error' in res && res.error).toMatch(re);
  });

  it('corta por tiempo de espera', async () => {
    const res = await generateDraftWithAi('texto', [], { call: () => new Promise(() => {}), timeoutMs: 20 });
    expect('error' in res && res.error).toBe('tiempo de espera agotado');
  });

  it('texto vacío no llama a la IA', async () => {
    let called = false;
    const res = await generateDraftWithAi('   ', [], { call: async () => { called = true; return {}; } });
    expect(called).toBe(false);
    expect('error' in res).toBe(true);
  });
});

describe('A10 — Fallo de IA (503) y banner de reintento', () => {
  it('preserva status 503 cuando /api/ai/generate devuelve ApiError(503)', async () => {
    const res = await generateDraftWithAi('Compras recibe el pedido y emite orden.', [], {
      call: async () => {
        throw new ApiError(503, 'El servicio de IA está saturado o caído. Reintentá en unos segundos.');
      }
    });
    expect('error' in res).toBe(true);
    if ('error' in res) {
      expect(res.status).toBe(503);
      expect(res.error).toContain('saturado');
    }
  });

  it('permite generar diagrama completo con el analizador local ante error 503 y mantiene el texto intacto', async () => {
    const sourceText = 'Compras recibe la solicitud, verifica presupuesto y emite orden de compra.';
    const aiRes = await generateDraftWithAi(sourceText, [], {
      call: async () => {
        throw new ApiError(503, 'GEMINI_API_KEY sin configurar');
      }
    });
    expect('error' in aiRes).toBe(true);

    const localDiagram = buildDiagramFromText(sourceText);
    expect(localDiagram.nodes.length).toBeGreaterThanOrEqual(3);
    expect(sourceText).toBe('Compras recibe la solicitud, verifica presupuesto y emite orden de compra.');
  });

  it('AiFallbackBanner muestra motivo claro y botón Reintentar con IA', () => {
    const htmlIdle = renderToStaticMarkup(
      React.createElement(AiFallbackBanner, {
        error: 'Error 503: El servicio de IA está saturado o caído.',
        isRetrying: false,
        onRetry: () => {}
      })
    );
    expect(htmlIdle).toContain('role="alert"');
    expect(htmlIdle).toContain('La IA no respondió. Se usó el analizador local.');
    expect(htmlIdle).toContain('Detalle: Error 503: El servicio de IA está saturado o caído.');
    expect(htmlIdle).toContain('Reintentar con IA');

    const htmlRetrying = renderToStaticMarkup(
      React.createElement(AiFallbackBanner, {
        error: 'Error 503: Servicio no disponible',
        isRetrying: true,
        onRetry: () => {}
      })
    );
    expect(htmlRetrying).toContain('Reintentando…');
    expect(htmlRetrying).toContain('disabled=""');
  });
});

describe('U13 — Reinicio del generador al cambiar o crear un proyecto', () => {
  it('resolveProjectGeneratorKey genera clave única por proyecto y estable ante guardados del mismo proyecto', () => {
    const projA = {
      projectId: 'uuid-proyecto-a',
      fileName: 'PRC-0001.json',
      documentControl: { createdAt: '2026-12-21T10:00:00.000Z' }
    };
    const projASavedAgain = {
      projectId: 'uuid-proyecto-a',
      fileName: 'PRC-0001-v2.json',
      documentControl: { createdAt: '2026-12-21T10:00:00.000Z' }
    };
    const projB = {
      projectId: 'uuid-proyecto-b',
      fileName: 'PRC-0002.json',
      documentControl: { createdAt: '2026-12-21T11:00:00.000Z' }
    };

    const keyA = resolveProjectGeneratorKey(projA);
    const keyASaved = resolveProjectGeneratorKey(projASavedAgain);
    const keyB = resolveProjectGeneratorKey(projB);

    expect(resolveProjectGeneratorKey(null)).toBeNull();
    expect(keyA).toBe('uuid-proyecto-a');
    expect(shouldResetGeneratorForProject(keyA, keyASaved)).toBe(false);
    expect(shouldResetGeneratorForProject(keyA, keyB)).toBe(true);
    expect(shouldResetGeneratorForProject(keyA, null)).toBe(true);
    expect(shouldResetGeneratorForProject(null, keyB)).toBe(true);
  });
});
