import { describe, it, expect, vi } from 'vitest';
import mammoth from 'mammoth';
import type { Edge, Node } from '@xyflow/react';
import {
  sanitizePdfText,
  computeRiskTableColumns,
  computeSipocTableColumns,
  formatRaciColumnLabel,
  planRaciTableBlocks,
  computeWrappedRowHeight,
  computeSignatureCardsHeight,
  A4_PORTRAIT_WIDTH_MM,
  A4_LANDSCAPE_WIDTH_MM,
  MANUAL_PDF_MARGIN_X_MM
} from '../src/utils/pdfTableLayout';
import { computeRaciMatrix, buildRaciExcelHeaders } from '../src/services/raciCalculator';
import { buildDocxManualPackage } from '../src/services/docxExportService';
import type { BpmnNodeData, PoolDefinition, SequenceFlowData } from '../src/types/process';
import type { ProcessProjectFile } from '../src/types/project';

const pdfSpyLog = vi.hoisted(() => ({
  texts: [] as string[],
  pageEvents: [] as Array<{ format?: unknown; orientation?: unknown; width?: number; height?: number }>,
  savedFiles: [] as string[]
}));

vi.mock('jspdf', async () => {
  const actual = await vi.importActual<typeof import('jspdf')>('jspdf');
  const RealJsPdf = actual.jsPDF;
  const WrappedJsPdf = function (this: unknown, ...args: unknown[]) {
    const doc = new RealJsPdf(...(args as ConstructorParameters<typeof RealJsPdf>));
    const origText = doc.text.bind(doc);
    doc.text = ((text: string | string[], x: number, y: number, opts?: unknown) => {
      if (Array.isArray(text)) {
        pdfSpyLog.texts.push(...text.map((t) => String(t)));
      } else {
        pdfSpyLog.texts.push(String(text));
      }
      return origText(text as never, x, y, opts as never);
    }) as typeof doc.text;

    const origAddPage = doc.addPage.bind(doc);
    doc.addPage = ((format?: unknown, orientation?: unknown) => {
      const res = origAddPage(format as never, orientation as never);
      pdfSpyLog.pageEvents.push({
        format,
        orientation,
        width: doc.internal.pageSize.getWidth(),
        height: doc.internal.pageSize.getHeight()
      });
      return res;
    }) as typeof doc.addPage;

    doc.save = ((fileName?: string) => {
      pdfSpyLog.savedFiles.push(String(fileName || ''));
      return doc;
    }) as typeof doc.save;

    return doc;
  };
  return { ...actual, jsPDF: WrappedJsPdf };
});

vi.mock('../src/services/imageExportService', () => ({
  renderProjectToPngDataUrl: vi.fn().mockResolvedValue(null)
}));

import { exportFullStandardizedManualPdf } from '../src/services/pdfFullManualExportService';

function buildMultiAreaProject(areaCount: number): ProcessProjectFile {
  const lanes = Array.from({ length: areaCount }, (_, i) => ({
    id: `lane_${i + 1}`,
    name: `Área Funcional Número ${i + 1}`,
    role: `Gerencia Área ${i + 1}`,
    system: 'ERP',
    colorHex: '#0284C7',
    order: i
  }));

  const pools: PoolDefinition[] = [
    { id: 'pool_1', name: 'Compras Corporativas', organization: 'Org', lanes }
  ];

  const nodes: Node<BpmnNodeData>[] = [
    {
      id: 'ini',
      type: 'StartEvent',
      position: { x: 80, y: 100 },
      data: {
        standardId: 'INI-01',
        title: 'Inicio de requisición',
        description: '',
        nodeType: 'StartEvent',
        laneId: 'lane_1',
        laneName: lanes[0].name,
        roleName: lanes[0].role,
        itSystem: 'ERP',
        legalFramework: '',
        inputs: [],
        outputs: [],
        operationalRisks: []
      }
    },
    {
      id: 't1',
      type: 'UserTask',
      position: { x: 260, y: 100 },
      data: {
        standardId: 'TSK-01',
        title: 'Inspeccionar material recibido',
        description: '',
        nodeType: 'UserTask',
        laneId: 'lane_1',
        laneName: lanes[0].name,
        roleName: lanes[0].role,
        itSystem: 'ERP',
        legalFramework: '',
        inputs: ['Orden de compra aprobada y remito de entrega completo del proveedor'],
        outputs: ['Acta de conformidad técnica y habilitación de pago en tesorería'],
        operationalRisks: []
      }
    },
    {
      id: 't2',
      type: 'UserTask',
      position: { x: 460, y: 100 },
      data: {
        standardId: 'TSK-02',
        title: 'Programar pago a proveedor habilitado',
        description: '',
        nodeType: 'UserTask',
        laneId: lanes[lanes.length - 1].id,
        laneName: lanes[lanes.length - 1].name,
        roleName: lanes[lanes.length - 1].role,
        itSystem: 'ERP',
        legalFramework: '',
        inputs: ['Acta de conformidad técnica'],
        outputs: ['Orden de pago emitida y notificada al destinatario final del proceso'],
        operationalRisks: []
      }
    }
  ];

  const edges: Edge<SequenceFlowData>[] = [
    { id: 'e1', source: 'ini', target: 't1', type: 'sequenceFlow', data: { id: 'e1', source: 'ini', target: 't1' } },
    { id: 'e2', source: 't1', target: 't2', type: 'sequenceFlow', data: { id: 'e2', source: 't1', target: 't2' } }
  ];

  return {
    formatVersion: '1.0',
    documentControl: {
      documentCode: 'PRC-COM-10',
      documentTitle: 'Proceso Integral de Compras con Diez Áreas',
      version: '1.0',
      status: 'DRAFT',
      authorName: 'María Constanza Echeverría de Villalobos',
      organizationUnit: 'Gerencia de Abastecimiento y Finanzas',
      updatedAt: '2026-12-21T10:00:00Z',
      processObjective: 'Asegurar la trazabilidad completa de compras.',
      legalNormativeBasis: [],
      revisionHistory: [],
      manualMetadata: {
        preparedByRole: 'Jefatura Corporativa de Procesos Administrativos y Control',
        reviewedByName: 'Dr. Roberto Alejandro Santamaría Benítez',
        reviewedByRole: 'Dirección General de Auditoría Interna y Cumplimiento Normativo',
        approvedByName: 'Ing. Patricia Carolina Domínguez Salvatierra',
        approvedByRole: 'Gerencia Ejecutiva de Operaciones y Finanzas Estratégicas'
      }
    },
    pools,
    nodes,
    edges,
    raciOverrides: {
      [`t1::${lanes[lanes.length - 1].id}`]: 'C',
      [`t2::${lanes[0].id}`]: 'I'
    }
  };
}

describe('C5 · Helpers de Diagramación Tabular para Manual PDF', () => {
  it('reemplaza flechas Unicode fuera de WinAnsi como "➔" sin alterar tildes ni eñes', () => {
    const dirty = 'Proveedor A  ➔  Entrada B  →  Salida C  ➔  Cliente Ñandú (Atención)';
    const clean = sanitizePdfText(dirty);
    expect(clean).not.toContain('➔');
    expect(clean).not.toContain('→');
    expect(clean).toContain('->');
    expect(clean).toContain('Ñandú');
    expect(clean).toContain('Atención');
  });

  it('distribuye las 6 columnas SIPOC cubriendo exactamente el ancho útil de la hoja', () => {
    const usable = A4_PORTRAIT_WIDTH_MM - MANUAL_PDF_MARGIN_X_MM * 2;
    const cols = computeSipocTableColumns(usable);
    expect(cols.map((c) => c.key)).toEqual([
      'standardId',
      'supplier',
      'input',
      'processStage',
      'output',
      'customer'
    ]);
    const total = cols.reduce((acc, c) => acc + c.width, 0);
    expect(total).toBeCloseTo(usable, 1);
  });

  it('mantiene RACI en vertical hasta 4 áreas y cambia a apaisado desde 5 áreas sin perder columnas', () => {
    const roles4 = Array.from({ length: 4 }, (_, i) => ({ id: `r${i}`, name: `Área ${i + 1}` }));
    const plan4 = planRaciTableBlocks(roles4);
    expect(plan4.orientation).toBe('portrait');
    expect(plan4.pageWidthMm).toBe(A4_PORTRAIT_WIDTH_MM);
    expect(plan4.blocks).toHaveLength(1);
    expect(plan4.blocks[0].roles).toHaveLength(4);
    expect(plan4.blocks[0].columns.slice(0, 2).map((c) => c.key)).toEqual(['standardId', 'title']);

    const roles5 = Array.from({ length: 5 }, (_, i) => ({ id: `r${i}`, name: `Área ${i + 1}` }));
    const plan5 = planRaciTableBlocks(roles5);
    expect(plan5.orientation).toBe('landscape');
    expect(plan5.pageWidthMm).toBe(A4_LANDSCAPE_WIDTH_MM);
    expect(plan5.blocks).toHaveLength(1);
    expect(plan5.blocks[0].roles).toHaveLength(5);
    const totalWidth5 = plan5.blocks[0].columns.reduce((s, c) => s + c.width, 0);
    expect(totalWidth5).toBeCloseTo(plan5.usableWidthMm, 1);
  });

  it('parte matrices RACI de 10 áreas en bloques horizontales apaisados repitiendo ID y Actividad en cada bloque', () => {
    const roles10 = Array.from({ length: 10 }, (_, i) => ({
      id: `area_${i + 1}`,
      name: `Gerencia Operativa de Área ${i + 1}`
    }));
    const plan10 = planRaciTableBlocks(roles10);
    expect(plan10.orientation).toBe('landscape');
    expect(plan10.blocks.length).toBe(2);

    const renderedRoleIds: string[] = [];
    for (const blk of plan10.blocks) {
      expect(blk.columns[0].key).toBe('standardId');
      expect(blk.columns[1].key).toBe('title');
      const blkSum = blk.columns.reduce((s, c) => s + c.width, 0);
      expect(blkSum).toBeCloseTo(plan10.usableWidthMm, 1);
      blk.roles.forEach((r) => renderedRoleIds.push(r.id));
    }

    expect(renderedRoleIds).toEqual(roles10.map((r) => r.id));
  });

  it('calcula alto dinámico de filas y tarjetas de firmantes para evitar cortes de texto largo', () => {
    const singleLine = computeWrappedRowHeight([1, 1, 1, 1]);
    const wrapped = computeWrappedRowHeight([1, 4, 2, 1]);
    expect(wrapped).toBeGreaterThan(singleLine);

    const compactSig = computeSignatureCardsHeight([{ nameLineCount: 1, roleLineCount: 1 }]);
    const longSig = computeSignatureCardsHeight([
      { nameLineCount: 1, roleLineCount: 1 },
      { nameLineCount: 2, roleLineCount: 3 }
    ]);
    expect(compactSig).toBeGreaterThanOrEqual(26);
    expect(longSig).toBeGreaterThan(compactSig);
  });

  it('exporta Manual PDF con 10 áreas pasando RACI a apaisado en bloques, volviendo a vertical, sin "➔" ni recortes en firmantes', async () => {
    pdfSpyLog.texts = [];
    pdfSpyLog.pageEvents = [];
    pdfSpyLog.savedFiles = [];

    const project10 = buildMultiAreaProject(10);
    const fileName = await exportFullStandardizedManualPdf(project10);
    expect(fileName).toBe('Manual_Procedimiento_PRC-COM-10_v1.0.pdf');
    expect(pdfSpyLog.savedFiles).toEqual(['Manual_Procedimiento_PRC-COM-10_v1.0.pdf']);

    // 1. No queda ningún carácter Unicode "➔" roto
    const fullBlob = pdfSpyLog.texts.join('\n');
    expect(fullBlob).not.toContain('➔');

    // 2. RACI cambió a landscape (~297mm) para 10 áreas y volvió a portrait (~210mm) para Firmas
    expect(pdfSpyLog.pageEvents.some((p) => p.orientation === 'landscape' && (p.width ?? 0) > 290)).toBe(true);
    expect(pdfSpyLog.pageEvents.some((p) => p.orientation === 'portrait' && (p.width ?? 0) < 220)).toBe(true);

    // 3. Aparecen las 10 áreas (no se cortó en la 3ra) y los bloques repiten cabeceras
    for (let i = 1; i <= 10; i++) {
      expect(fullBlob).toContain(`Gerencia Área ${i}`);
    }
    expect(fullBlob).toContain('Bloque 1 de 2');
    expect(fullBlob).toContain('Bloque 2 de 2');
    expect(fullBlob).toContain('Programar pago a proveedor habilitado');
    expect(fullBlob).toContain('final del proceso');

    // 4. Firmantes completos sin truncamiento de 28/32 caracteres
    expect(fullBlob).toContain('Villalobos');
    expect(fullBlob).toContain('Santamaría Benítez'.split(' ')[1]);
    expect(fullBlob).toContain('Domínguez Salvatierra'.split(' ')[1]);
    expect(fullBlob).toContain('Estratégicas');
  });

  it('exporta Manual PDF con 4 áreas manteniéndose completamente en vertical y sin cortar Cliente en SIPOC', async () => {
    pdfSpyLog.texts = [];
    pdfSpyLog.pageEvents = [];
    pdfSpyLog.savedFiles = [];

    const project4 = buildMultiAreaProject(4);
    await exportFullStandardizedManualPdf(project4);

    const fullBlob = pdfSpyLog.texts.join('\n');
    expect(pdfSpyLog.pageEvents.some((p) => p.orientation === 'landscape')).toBe(false);
    expect(fullBlob).toContain('Gerencia Área 4');
    expect(fullBlob).not.toContain('Bloque 1 de');
    expect(fullBlob).not.toContain('➔');
  });

  it('titula las columnas RACI en PDF, Word y Excel con área primero y cargo cuando varias áreas comparten cargo (Ajuste 5 · C5 · PST-178)', async () => {
    expect(
      formatRaciColumnLabel({ id: 'l1', laneName: 'Compras y Abastecimiento', name: 'Responsable de Unidad' }, 'multiline')
    ).toBe('Compras y Abastecimiento\n(Responsable de Unidad)');
    expect(
      formatRaciColumnLabel({ id: 'l1', laneName: 'Compras y Abastecimiento', name: 'Responsable de Unidad' }, 'inline')
    ).toBe('Compras y Abastecimiento (Responsable de Unidad)');
    expect(
      formatRaciColumnLabel({ id: 'l2', laneName: 'Calidad', name: 'Calidad' }, 'inline')
    ).toBe('Calidad');

    const linkedOrgProject = buildMultiAreaProject(2);
    linkedOrgProject.pools[0].lanes = [
      {
        id: 'lane_1',
        name: 'Compras y Abastecimiento',
        role: 'Responsable de Unidad',
        system: 'ERP',
        colorHex: '#0284C7',
        order: 0
      },
      {
        id: 'lane_2',
        name: 'Selección y Capacitación',
        role: 'Responsable de Unidad',
        system: 'ERP',
        colorHex: '#10B981',
        order: 1
      }
    ];

    // 1. Plan de bloques PDF: dos títulos distintos, ambos con el área primero
    const raciData = computeRaciMatrix(
      linkedOrgProject.nodes,
      linkedOrgProject.edges,
      linkedOrgProject.pools,
      linkedOrgProject.raciOverrides
    );
    const plan = planRaciTableBlocks(raciData.roles);
    const roleLabels = plan.blocks[0].columns.slice(2).map((c) => c.label);
    expect(roleLabels).toEqual([
      'Compras y Abastecimiento\n(Responsable de Unidad)',
      'Selección y Capacitación\n(Responsable de Unidad)'
    ]);
    expect(new Set(roleLabels).size).toBe(2);

    // 2. Manual PDF completo contiene ambas áreas y el cargo
    pdfSpyLog.texts = [];
    await exportFullStandardizedManualPdf(linkedOrgProject);
    const pdfText = pdfSpyLog.texts.join('\n');
    expect(pdfText).toContain('Compras y Abastecimiento');
    expect(pdfText).toContain('Selección y Capacitación');
    expect(pdfText).toContain('(Responsable de Unidad)');

    // 3. Word (.docx) contiene ambos encabezados distintos con el área primero
    const docxBytes = await buildDocxManualPackage(linkedOrgProject);
    const docxHtml = (await mammoth.convertToHtml({ buffer: Buffer.from(docxBytes) })).value;
    expect(docxHtml).toContain('Compras y Abastecimiento');
    expect(docxHtml).toContain('Selección y Capacitación');
    expect(docxHtml).toContain('(Responsable de Unidad)');
    expect(docxHtml.indexOf('Compras y Abastecimiento')).toBeLessThan(docxHtml.indexOf('(Responsable de Unidad)'));

    // 4. Excel RACI: área primero y sin columnas duplicadas
    const excelHeaders = buildRaciExcelHeaders(raciData);
    expect(excelHeaders.slice(4)).toEqual([
      'Compras y Abastecimiento (Responsable de Unidad)',
      'Selección y Capacitación (Responsable de Unidad)'
    ]);
  });

  it('la portada del Manual PDF muestra el conteo unificado incluyendo compuertas de unión y no cita uniones en Condición previa (C6 · PST-180)', async () => {
    const projectWithJoin = buildMultiAreaProject(2);
    projectWithJoin.nodes.push(
      {
        id: 'g_join',
        type: 'ExclusiveGateway',
        position: { x: 640, y: 100 },
        data: {
          standardId: 'GTW-03',
          title: '',
          description: '',
          nodeType: 'ExclusiveGateway',
          laneId: 'lane_1',
          laneName: 'Área Funcional Número 1',
          roleName: 'Gerencia Área 1',
          itSystem: 'ERP',
          legalFramework: '',
          inputs: [],
          outputs: [],
          operationalRisks: []
        }
      },
      {
        id: 't3',
        type: 'UserTask',
        position: { x: 820, y: 100 },
        data: {
          standardId: 'TSK-03',
          title: 'Cerrar compra consolidada',
          description: '',
          nodeType: 'UserTask',
          laneId: 'lane_1',
          laneName: 'Área Funcional Número 1',
          roleName: 'Gerencia Área 1',
          itSystem: 'ERP',
          legalFramework: '',
          inputs: [],
          outputs: [],
          operationalRisks: []
        }
      }
    );
    projectWithJoin.edges.push(
      { id: 'e3', source: 't1', target: 'g_join', type: 'sequenceFlow', data: { id: 'e3', source: 't1', target: 'g_join' } },
      { id: 'e4', source: 't2', target: 'g_join', type: 'sequenceFlow', data: { id: 'e4', source: 't2', target: 'g_join' } },
      { id: 'e5', source: 'g_join', target: 't3', type: 'sequenceFlow', data: { id: 'e5', source: 'g_join', target: 't3' } }
    );

    pdfSpyLog.texts = [];
    await exportFullStandardizedManualPdf(projectWithJoin);
    const pdfBlob = pdfSpyLog.texts.join('\n');

    // 5 nodos funcionales totales (ini, t1, t2, g_join, t3) aunque el paso a paso excluye g_join (4 pasos)
    expect(pdfBlob).toContain('5 Elementos BPMN');
    expect(pdfBlob).not.toContain('Condición previa: GTW-03');
    expect(pdfBlob).toContain('TSK-01 - Inspeccionar material recibido');
    expect(pdfBlob).toContain('TSK-02 - Programar pago a proveedor habilitado');
  });

  it('incluye Sección 7. Matriz de Riesgos Operativos en PDF con 6 columnas alineadas al Word y mismas 8 secciones 1..8 (Ajuste 7 · A7 · PST-181)', async () => {
    const usable = A4_PORTRAIT_WIDTH_MM - MANUAL_PDF_MARGIN_X_MM * 2;
    const riskCols = computeRiskTableColumns(usable);
    expect(riskCols.map((c) => c.label)).toEqual([
      'ID',
      'Actividad',
      'Riesgo',
      'Probabilidad',
      'Impacto',
      'Control Mitigante'
    ]);
    expect(riskCols.reduce((s, c) => s + c.width, 0)).toBeCloseTo(usable, 1);

    const ncProject = buildMultiAreaProject(2);
    ncProject.nodes[1].data.operationalRisks = [
      {
        riskId: 'RSK-01',
        description: 'Cierre fuera de término de la acción correctiva',
        probability: 'MEDIUM',
        impact: 'HIGH',
        mitigatingControl: 'Seguimiento semanal en comité de calidad',
        controlType: 'PREVENTIVE'
      }
    ];

    pdfSpyLog.texts = [];
    await exportFullStandardizedManualPdf(ncProject);
    const pdfBlob = pdfSpyLog.texts.join('\n');

    // Las 8 secciones en orden exacto en el PDF
    const pdfExpectedSections = [
      '1. OBJETIVO, ALCANCE OPERATIVO Y MARCO NORMATIVO',
      '2. POLÍTICAS DE OPERACIÓN, REGLAS DE NEGOCIO E INDICADORES (KPIS)',
      '3. MAPA GRÁFICO DEL PROCESO (DIAGRAMA BPMN 2.0)',
      '4. DESCRIPCIÓN SECUENCIAL PASO A PASO DE ACTIVIDADES DEL PROCESO',
      '5. MATRIZ SIPOC DEL PROCESO',
      '6. MATRIZ DE ASIGNACIÓN DE RESPONSABILIDADES (RACI)',
      '7. MATRIZ DE RIESGOS OPERATIVOS',
      '8. CONTROL DE CAMBIOS, CUADRO DE FIRMAS Y SELLO CRIPTOGRÁFICO'
    ];
    let prevPos = -1;
    for (const heading of pdfExpectedSections) {
      const pos = pdfBlob.indexOf(heading);
      expect(pos, `Falta sección en PDF: ${heading}`).toBeGreaterThan(prevPos);
      prevPos = pos;
    }

    // Contenido exacto del riesgo RSK-01 en español dentro del PDF
    expect(pdfBlob).toContain('RSK-01');
    expect(pdfBlob).toContain('Cierre fuera de término');
    expect(pdfBlob).toContain('Media');
    expect(pdfBlob).toContain('Alto');
    expect(pdfBlob).toContain('Seguimiento semanal en comité de');

    // Mismo orden de las 8 secciones y mismo contenido del riesgo en Word (.docx)
    const docxBytes = await buildDocxManualPackage(ncProject);
    const docxHtml = (await mammoth.convertToHtml({ buffer: Buffer.from(docxBytes) })).value;
    const docxExpectedSections = [
      '1. Objetivo, Alcance Operativo y Marco Normativo',
      '2. Políticas de Operación, Reglas de Negocio e Indicadores (KPIs)',
      '3. Mapa Gráfico del Proceso (Diagrama BPMN 2.0)',
      '4. Descripción Secuencial Paso a Paso de Actividades del Proceso',
      '5. Matriz SIPOC del Proceso',
      '6. Matriz de Asignación de Responsabilidades (RACI)',
      '7. Matriz de Riesgos Operativos',
      '8. Control de Cambios y Cuadro de Firmas'
    ];
    let prevDocxPos = -1;
    for (const heading of docxExpectedSections) {
      const pos = docxHtml.indexOf(heading);
      expect(pos, `Falta sección en Word: ${heading}`).toBeGreaterThan(prevDocxPos);
      prevDocxPos = pos;
    }
    expect(docxHtml).toContain('RSK-01');
    expect(docxHtml).toContain('Seguimiento semanal en comité de calidad');
    expect(docxHtml).toContain('<td><p>Media</p></td><td><p>Alto</p></td>');
  });

  it('muestra "Sin definir" para SUB-01/TMR-01 sin título en paso a paso y RACI (PDF y Word) y numera el primer subproceso como 4.1 (PST-182)', async () => {
    const project = buildMultiAreaProject(1);
    project.nodes = [
      project.nodes[0],
      {
        id: 'sub_untitled',
        type: 'SubProcess',
        position: { x: 260, y: 100 },
        data: {
          standardId: 'SUB-01',
          title: '',
          description: '',
          nodeType: 'SubProcess',
          laneId: 'lane_1',
          laneName: 'Área Funcional Número 1',
          roleName: 'Gerencia Área 1',
          itSystem: 'ERP',
          legalFramework: '',
          inputs: [],
          outputs: [],
          operationalRisks: [],
          subProcessSteps: [
            { id: 'st1', stepNumber: 1, title: 'Ejecutar análisis', description: '', role: 'Analista', system: 'ERP', duration: 'P1D' }
          ]
        }
      },
      {
        id: 'tmr_untitled',
        type: 'TimerBoundaryEvent',
        position: { x: 460, y: 100 },
        data: {
          standardId: 'TMR-01',
          title: '',
          description: '',
          nodeType: 'TimerBoundaryEvent',
          laneId: 'lane_1',
          laneName: 'Área Funcional Número 1',
          roleName: 'Gerencia Área 1',
          itSystem: '',
          legalFramework: '',
          inputs: [],
          outputs: [],
          operationalRisks: []
        }
      }
    ];
    project.edges = [
      { id: 'e1', source: 'ini', target: 'sub_untitled', type: 'sequenceFlow', data: { id: 'e1', source: 'ini', target: 'sub_untitled' } },
      { id: 'e2', source: 'sub_untitled', target: 'tmr_untitled', type: 'sequenceFlow', data: { id: 'e2', source: 'sub_untitled', target: 'tmr_untitled' } }
    ];

    pdfSpyLog.texts = [];
    await exportFullStandardizedManualPdf(project);
    const pdfBlob = pdfSpyLog.texts.join('\n');

    expect(pdfBlob).toContain('PASO 2 [SUB-01] — Sin definir');
    expect(pdfBlob).toContain('PASO 3 [TMR-01] — Sin definir');
    expect(pdfBlob).toContain('4.1. SUBPROCESO (PASO 2 · SUB-01): SIN DEFINIR');
    expect(pdfBlob).not.toContain('4.2. SUBPROCESO');
    expect(pdfBlob).not.toContain('Actividad sin título');

    const docxBytes = await buildDocxManualPackage(project);
    const docxHtml = (await mammoth.convertToHtml({ buffer: Buffer.from(docxBytes) })).value;
    expect(docxHtml).toContain('4.1 Subproceso (Paso 2 · SUB-01): Sin definir');
    expect(docxHtml).not.toContain('4.2 Subproceso');
    expect(docxHtml).not.toContain('Actividad sin título');
  });
});
