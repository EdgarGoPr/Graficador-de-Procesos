import { ProcessProjectFile } from '../types/project';
import { generateTechnicalReport } from './topologicalSort';
import { isFunctionalProcessNode } from './leadTimeCalculator';
import {
  extractSubProcessManualSections,
  getSavedManualMetadata
} from './pdfFullManualExportService';
import { formatIso9001Label, resolveIso9001Edition } from './processVersionManager';
import { generateSipocMatrix } from './sipocEngine';
import { computeRaciMatrix } from './raciCalculator';
import { formatRaciColumnLabel } from '../utils/pdfTableLayout';
import {
  formatRiskImpactLabel,
  formatRiskProbabilityLabel,
  formatRiskSeverityEs
} from '../utils/operationalRiskHelpers';
import { renderProjectToPngDataUrl } from './imageExportService';
import type { Size } from '../utils/layoutGeometry';
import {
  buildDocxContentTypesXml,
  buildDocxDocumentRelsXml,
  buildDocxDocumentXml,
  buildDocxRootRelsXml,
  buildDocxStylesXml,
  buildZipArchive,
  decodeBase64ToBytes,
  encodeUtf8,
  readPngDimensions,
  wImageParagraph,
  wParagraph,
  wTable,
  type DocxImageEntry,
  type DocxZipEntryInput
} from '../utils/docxPackageBuilder';

/**
 * Formatea la celda "Prob. / Imp." de la matriz de riesgos en Word en español
 * sin inventar valores por defecto (C4, C6).
 */
export function formatDocxRiskSeverity(probability?: string, impact?: string): string {
  return formatRiskSeverityEs(probability, impact);
}

export function buildDocxManualHtml(project: ProcessProjectFile): string {
  const docControl = project.documentControl;
  const isoLabel = formatIso9001Label(resolveIso9001Edition(project));
  const savedMeta = getSavedManualMetadata(project);
  const nodes = project.nodes.filter(isFunctionalProcessNode);
  const report = generateTechnicalReport(docControl, project.nodes, project.edges || [], project.pools || []);
  const stepNodeMap = new Map(nodes.map((n) => [n.data?.standardId, n]));
  const cycleText = report.totalDirectCycleTimeDays > 0
    ? `${report.totalDirectCycleTimeDays} días hábiles (${report.totalDirectCycleTimeHours} horas)`
    : `${report.totalDirectCycleTimeHours} horas`;

  return `
<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
<head>
  <meta charset="utf-8">
  <title>${docControl.documentTitle}</title>
  <style>
    body { font-family: 'Calibri', 'Arial', sans-serif; font-size: 11pt; color: #1e293b; line-height: 1.5; margin: 2cm; }
    h1 { font-size: 20pt; color: #0f172a; border-bottom: 2pt solid #0284c7; padding-bottom: 6pt; margin-bottom: 12pt; }
    h2 { font-size: 14pt; color: #0284c7; margin-top: 18pt; border-bottom: 1pt solid #cbd5e1; padding-bottom: 4pt; }
    h3 { font-size: 12pt; color: #334155; margin-top: 12pt; }
    table { width: 100%; border-collapse: collapse; margin-top: 10pt; margin-bottom: 14pt; }
    th { background-color: #f1f5f9; color: #0f172a; font-weight: bold; border: 1pt solid #cbd5e1; padding: 6pt 8pt; text-align: left; font-size: 10pt; }
    td { border: 1pt solid #cbd5e1; padding: 6pt 8pt; font-size: 10pt; vertical-align: top; }
    .meta-box { background-color: #f8fafc; border: 1pt solid #cbd5e1; padding: 10pt; margin-bottom: 15pt; border-radius: 4pt; }
    .badge { display: inline-block; padding: 2pt 6pt; font-size: 8pt; font-weight: bold; background-color: #e2e8f0; border-radius: 3pt; }
    .footer-sign { margin-top: 40pt; border-top: 1pt solid #94a3b8; padding-top: 10pt; }
  </style>
</head>
<body>
  <div class="meta-box">
    <table style="border: none; margin: 0;">
      <tr style="border: none;">
        <td style="border: none; padding: 0;">
          <div style="font-size: 9pt; color: #64748b; font-weight: bold; text-transform: uppercase;">MANUAL DE PROCEDIMIENTOS OPERATIVOS &bull; ${isoLabel}</div>
          <div style="font-size: 16pt; font-weight: bold; color: #0f172a; margin-top: 4pt;">${docControl.documentTitle}</div>
          <div style="font-size: 10pt; color: #475569; margin-top: 2pt;">Unidad Organizativa: ${docControl.organizationUnit}</div>
        </td>
        <td style="border: none; padding: 0; text-align: right; width: 200pt;">
          <div style="font-weight: bold; color: #0284c7;">CÓDIGO: ${docControl.documentCode}</div>
          <div style="font-weight: bold; color: #d97706;">VERSIÓN: ${docControl.version}</div>
          <div style="font-size: 9pt; color: #64748b;">Fecha: ${docControl.updatedAt.substring(0, 10)}</div>
        </td>
      </tr>
    </table>
    <div style="margin-top: 8pt; padding-top: 6pt; border-top: 1pt solid #cbd5e1; font-size: 9pt; color: #334155;">
      <strong>Tiempo de ciclo:</strong> ${cycleText} &nbsp;|&nbsp;
      <strong>Elementos:</strong> ${report.totalElementsCount ?? nodes.length} &nbsp;|&nbsp;
      <strong>Etapas:</strong> ${report.chronologicalSteps.length} &nbsp;|&nbsp;
      <strong>Controles (QC):</strong> ${report.checkpointCount ?? 0} &nbsp;|&nbsp;
      <strong>Riesgos:</strong> ${report.riskMatrix.length}
    </div>
  </div>

  <h2>1. Objetivo y Alcance</h2>
  <p><strong>Objetivo:</strong> ${docControl.processObjective?.trim() || 'Sin definir'}</p>
  <p><strong>Alcance:</strong> ${savedMeta.detailedScope?.trim() || 'Sin definir'}</p>

  <h2>2. Marco Normativo Aplicable</h2>
  <ul>
    ${(docControl.legalNormativeBasis && docControl.legalNormativeBasis.length > 0 ? docControl.legalNormativeBasis : ['Sin definir']).map((n) => `<li>${n}</li>`).join('')}
  </ul>

  <h2>3. Estructura y Secuencia de Actividades</h2>
  <table>
    <thead>
      <tr>
        <th style="width: 60pt;">ID</th>
        <th>Actividad / Descripción</th>
        <th style="width: 110pt;">Responsable</th>
        <th style="width: 85pt;">Sistema TI</th>
        <th style="width: 85pt;">Plazo / SLA</th>
      </tr>
    </thead>
    <tbody>
      ${report.chronologicalSteps.map((step) => {
        const matchedNode = stepNodeMap.get(step.standardId);
        return `
        <tr>
          <td><span class="badge">${step.standardId}</span></td>
          <td>
            <strong>${step.title || 'Actividad'}</strong><br/>
            <span style="font-size: 9pt; color: #475569;">${matchedNode?.data?.description || ''}</span>
          </td>
          <td>${step.role || 'Sin definir'}</td>
          <td>${matchedNode?.data?.itSystem?.trim() || (step.itSystem && step.itSystem !== 'Sin definir' ? step.itSystem : 'Sin definir')}</td>
          <td>${step.sla}</td>
        </tr>
      `;
      }).join('')}
    </tbody>
  </table>

  <h2>4. Control de Riesgos Operativos (${isoLabel} Cláusula 6.1)</h2>
  <table>
    <thead>
      <tr>
        <th style="width: 60pt;">ID</th>
        <th>Riesgo Identificado</th>
        <th style="width: 80pt;">Severidad</th>
        <th>Control Mitigante Obligatorio</th>
      </tr>
    </thead>
    <tbody>
      ${nodes.flatMap((n) => (n.data?.operationalRisks || []).map((r) => `
        <tr>
          <td><span class="badge">${r.riskId || 'RSK'}</span></td>
          <td>${r.description}</td>
          <td>${formatDocxRiskSeverity(r.probability, r.impact)}</td>
          <td>${r.mitigatingControl || 'Sin definir'}</td>
        </tr>
      `)).join('') || '<tr><td colspan="4" style="text-align: center; color: #94a3b8;">No se registraron riesgos críticos.</td></tr>'}
    </tbody>
  </table>

  <div class="footer-sign">
    <table style="border: none; text-align: center;">
      <tr style="border: none;">
        <td style="border: none; width: 33%;">
          _______________________________________<br/>
          <strong>${docControl.authorName?.trim() || 'Sin definir'}</strong><br/>
          <span style="font-size: 9pt; color: #64748b;">Elaboró (${savedMeta.preparedByRole?.trim() || 'Sin definir'})</span>
        </td>
        <td style="border: none; width: 33%;">
          _______________________________________<br/>
          <strong>${savedMeta.reviewedByName?.trim() || 'Sin definir'}</strong><br/>
          <span style="font-size: 9pt; color: #64748b;">Revisó (${savedMeta.reviewedByRole?.trim() || 'Sin definir'})</span>
        </td>
        <td style="border: none; width: 33%;">
          _______________________________________<br/>
          <strong>${savedMeta.approvedByName?.trim() || 'Sin definir'}</strong><br/>
          <span style="font-size: 9pt; color: #64748b;">Aprobó (${savedMeta.approvedByRole?.trim() || 'Sin definir'})</span>
        </td>
      </tr>
    </table>
    <div style="margin-top: 8pt; padding-top: 6pt; border-top: 1pt solid #cbd5e1; font-size: 9pt; color: #334155;">
      <strong>Tiempo de ciclo:</strong> ${cycleText} &nbsp;|&nbsp;
      <strong>Elementos:</strong> ${report.totalElementsCount ?? nodes.length} &nbsp;|&nbsp;
      <strong>Etapas:</strong> ${report.chronologicalSteps.length} &nbsp;|&nbsp;
      <strong>Controles (QC):</strong> ${report.checkpointCount ?? 0} &nbsp;|&nbsp;
      <strong>Riesgos:</strong> ${report.riskMatrix.length}
    </div>
  </div>
</body>
</html>
`;
}

export interface DocxPackagePreloadedAssets {
  diagramPngBytes?: Uint8Array;
  subProcessPngBytes?: Record<string, Uint8Array>;
}

/**
 * Construye un paquete binario .docx real (OOXML ECMA-376) con tablas editables,
 * diagramas BPMN visibles, subprocesos, SIPOC, RACI, riesgos, historial y firmas (A7).
 */
export async function buildDocxManualPackage(
  project: ProcessProjectFile,
  assets: DocxPackagePreloadedAssets = {}
): Promise<Uint8Array> {
  const docControl = project.documentControl;
  const isoLabel = formatIso9001Label(resolveIso9001Edition(project));
  const savedMeta = getSavedManualMetadata(project);
  const nodes = (project.nodes || []).filter(isFunctionalProcessNode);
  const edges = project.edges || [];
  const pools = project.pools || [];
  const report = generateTechnicalReport(docControl, project.nodes || [], edges, pools);
  const subProcessSections = extractSubProcessManualSections(project);
  const sipocRows = generateSipocMatrix(project.nodes || [], edges, pools);
  const raciData = computeRaciMatrix(project.nodes || [], edges, pools, project.raciOverrides);

  const cycleText =
    report.totalDirectCycleTimeDays > 0
      ? `${report.totalDirectCycleTimeDays} días hábiles (${report.totalDirectCycleTimeHours} horas)`
      : `${report.totalDirectCycleTimeHours} horas`;

  const statusLabels: Record<string, string> = {
    DRAFT: 'Borrador',
    IN_REVIEW: 'En Revisión',
    APPROVED: 'Aprobado',
    EFFECTIVE: 'Vigente'
  };

  const images: DocxImageEntry[] = [];
  let mainImage: DocxImageEntry | null = null;
  if (assets.diagramPngBytes && assets.diagramPngBytes.length > 24) {
    const dim = readPngDimensions(assets.diagramPngBytes);
    mainImage = {
      relId: 'rIdImgMain',
      fileName: 'diagram1.png',
      pngBytes: assets.diagramPngBytes,
      widthPx: dim.width,
      heightPx: dim.height
    };
    images.push(mainImage);
  }

  const subImages = new Map<string, DocxImageEntry>();
  subProcessSections.forEach((sec, idx) => {
    const bytes = assets.subProcessPngBytes?.[sec.nodeId];
    if (bytes && bytes.length > 24) {
      const dim = readPngDimensions(bytes);
      const entry: DocxImageEntry = {
        relId: `rIdImgSub${idx + 1}`,
        fileName: `sub_${idx + 1}.png`,
        pngBytes: bytes,
        widthPx: dim.width,
        heightPx: dim.height
      };
      images.push(entry);
      subImages.set(sec.nodeId, entry);
    }
  });

  const body: string[] = [];
  let docPrCounter = 1;

  // Portada / Encabezado Institucional
  body.push(
    wParagraph(`MANUAL DE PROCEDIMIENTOS ESTANDARIZADO • ${isoLabel}`, {
      bold: true,
      sizeHalfPt: 18,
      color: '0284C7'
    })
  );
  body.push(wParagraph(docControl.documentTitle || 'Procedimiento sin título', { styleId: 'Heading1' }));
  body.push(
    wTable(
      ['Campo Documental', 'Valor', 'Indicador Operativo', 'Valor'],
      [
        ['Código', docControl.documentCode || 'S/C', 'Versión', docControl.version || '1.0'],
        ['Estado', statusLabels[docControl.status] || docControl.status || 'Borrador', 'Fecha Vigencia', savedMeta.effectiveDate || docControl.updatedAt?.slice(0, 10) || '-'],
        ['Unidad Organizativa', docControl.organizationUnit || 'General', 'Tiempo de Ciclo', cycleText],
        ['Norma Aplicable', isoLabel, 'Elementos / Controles QC', `${report.totalElementsCount ?? nodes.length} nodos · ${report.checkpointCount ?? 0} QC`]
      ],
      [2100, 2580, 2200, 2480]
    )
  );

  // Estructura unificada de 8 secciones idénticas al Manual PDF (A7)
  // Sección 1: Objetivo, Alcance Operativo y Marco Normativo
  body.push(wParagraph('1. Objetivo, Alcance Operativo y Marco Normativo', { styleId: 'Heading2' }));
  body.push(wParagraph('1.1. Objetivo del Proceso:', { bold: true }));
  body.push(wParagraph(docControl.processObjective?.trim() || 'Sin definir'));
  body.push(wParagraph('1.2. Alcance Detallado:', { bold: true }));
  body.push(wParagraph(savedMeta.detailedScope?.trim() || 'Sin definir'));

  const normativeList =
    docControl.legalNormativeBasis && docControl.legalNormativeBasis.length > 0
      ? docControl.legalNormativeBasis
      : ['Sin definir'];
  body.push(wParagraph('1.3. Marco Normativo y Legal Aplicable:', { bold: true }));
  normativeList.forEach((norm) => body.push(wParagraph(`• ${norm}`)));

  // Sección 2: Políticas de Operación, Reglas de Negocio e Indicadores (KPIs)
  body.push(wParagraph('2. Políticas de Operación, Reglas de Negocio e Indicadores (KPIs)', { styleId: 'Heading2' }));
  body.push(wParagraph('2.1. Políticas y Reglas de Negocio:', { bold: true }));
  if (savedMeta.operationalPolicies && savedMeta.operationalPolicies.length > 0) {
    savedMeta.operationalPolicies.forEach((pol, i) => body.push(wParagraph(`${i + 1}. ${pol}`)));
  } else {
    body.push(wParagraph('Sin definir'));
  }

  body.push(wParagraph('2.2. Indicadores Clave de Desempeño (KPIs del Proceso):', { bold: true }));
  if (savedMeta.kpis && savedMeta.kpis.length > 0) {
    body.push(
      wTable(
        ['Indicador (KPI)', 'Fórmula', 'Meta', 'Frecuencia', 'Responsable'],
        savedMeta.kpis.map((k) => [
          k.name || 'Sin definir',
          k.formula || 'Sin definir',
          k.target || 'Sin definir',
          k.frequency || 'Sin definir',
          k.responsible || 'Sin definir'
        ]),
        [2000, 2660, 1500, 1300, 1900]
      )
    );
  } else {
    body.push(wParagraph('Sin definir'));
  }

  if (savedMeta.glossary && savedMeta.glossary.length > 0) {
    body.push(wParagraph('2.3. Glosario de Términos y Definiciones:', { bold: true }));
    savedMeta.glossary.forEach((g) => body.push(wParagraph(`• ${g.term}: ${g.definition}`)));
  }

  // Sección 3: Mapa Gráfico del Proceso
  body.push(wParagraph('3. Mapa Gráfico del Proceso (Diagrama BPMN 2.0)', { styleId: 'Heading2' }));
  if (mainImage) {
    body.push(wImageParagraph(mainImage, docPrCounter++));
  } else {
    body.push(
      wParagraph('Diagrama modelado bajo ISO/IEC 19510 (BPMN 2.0).', { italic: true, color: '64748B' })
    );
  }

  // Sección 4: Descripción Secuencial Paso a Paso (con subprocesos 4.1, 4.2... igual que el PDF, A7 & A8)
  body.push(wParagraph('4. Descripción Secuencial Paso a Paso de Actividades del Proceso', { styleId: 'Heading2' }));
  const stepNodeMap = new Map(nodes.map((n) => [n.data?.standardId, n]));
  const activityRows = report.chronologicalSteps.map((step) => {
    const matched = stepNodeMap.get(step.standardId);
    const desc = matched?.data?.description?.trim();
    const safeTitle = (step.title || '').trim() || 'Sin definir';
    const labelText = desc ? `${safeTitle}\n${desc}` : safeTitle;
    return [
      `${step.stepNumber} (${step.standardId})`,
      labelText,
      `${step.lane || 'General'}\n${step.role || 'Sin definir'}`,
      matched?.data?.itSystem?.trim() || step.itSystem || 'Sin definir',
      step.sla || 'Sin definir'
    ];
  });
  body.push(
    wTable(
      ['Paso / ID', 'Actividad y Descripción', 'Área / Rol', 'Sistema TI', 'Plazo / SLA'],
      activityRows.length > 0 ? activityRows : [['-', 'Sin actividades registradas', '-', '-', '-']],
      [1200, 3460, 1900, 1450, 1350]
    )
  );

  if (subProcessSections.length > 0) {
    subProcessSections.forEach((subSec) => {
      body.push(
        wParagraph(
          `${subSec.sectionCode} Subproceso (Paso ${subSec.parentStepNumber} · ${subSec.standardId}): ${subSec.title}`,
          { styleId: 'Heading3' }
        )
      );
      if (subSec.description) {
        body.push(wParagraph(subSec.description));
      }
      const subImg = subImages.get(subSec.nodeId);
      if (subImg) {
        body.push(wImageParagraph(subImg, docPrCounter++, 6.0, 3.8));
      }
      const subRows = subSec.steps.map((s) => [
        `${s.hierarchicalStepNumber} (${s.standardId})`,
        s.description ? `${s.title}\n${s.description}` : s.title,
        `${s.lane}\n${s.role}`,
        s.itSystem || 'Sin definir',
        s.sla || 'Sin definir'
      ]);
      body.push(
        wTable(
          ['Paso / ID', 'Actividad Interna', 'Área / Rol', 'Sistema TI', 'Plazo / SLA'],
          subRows.length > 0 ? subRows : [['-', 'Sin actividades internas registradas', '-', '-', '-']],
          [1250, 3410, 1900, 1450, 1350]
        )
      );
    });
  }

  // Sección 5: Matriz SIPOC
  body.push(wParagraph('5. Matriz SIPOC del Proceso', { styleId: 'Heading2' }));
  body.push(
    wTable(
      ['ID', 'Proveedor', 'Entrada', 'Etapa del Proceso', 'Salida', 'Cliente'],
      sipocRows.length > 0
        ? sipocRows.map((r, i) => [
            r.standardId || String(i + 1),
            r.supplier || 'Sin definir',
            r.input || 'Sin definir',
            `${r.processStage || 'Sin definir'} (${r.laneName || 'General'})`,
            r.output || 'Sin definir',
            r.customer || 'Sin definir'
          ])
        : [['-', 'Sin definir', 'Sin definir', 'Sin filas SIPOC', 'Sin definir', 'Sin definir']],
      [900, 1550, 1700, 2060, 1700, 1450]
    )
  );

  // Sección 6: Matriz RACI
  body.push(wParagraph('6. Matriz de Asignación de Responsabilidades (RACI)', { styleId: 'Heading2' }));
  body.push(
    wParagraph(
      `Leyenda ${isoLabel}: R = Responsable | A = Aprobador | A/R = Ejecuta y aprueba | C = Consultado | I = Informado.`,
      { sizeHalfPt: 18, color: '475569' }
    )
  );
  if (raciData.rows.length > 0 && raciData.roles.length > 0) {
    const raciHeaders = [
      'ID',
      'Actividad',
      ...raciData.roles.map((r) => formatRaciColumnLabel(r, 'multiline'))
    ];
    const raciRows = raciData.rows.map((r) => [
      r.standardId || '-',
      r.title || 'Sin definir',
      ...raciData.roles.map((roleObj) => r.assignments[roleObj.id] || '-')
    ]);
    const roleColWidth = Math.max(850, Math.floor((9360 - 3300) / Math.max(raciData.roles.length, 1)));
    const widths = [1000, 2300, ...raciData.roles.map(() => roleColWidth)];
    body.push(wTable(raciHeaders, raciRows, widths));
  } else {
    body.push(wParagraph('No se registran roles ni actividades para la matriz RACI.'));
  }

  // Sección 7: Matriz de Riesgos Operativos (6 columnas idénticas al Manual PDF, A7)
  body.push(wParagraph(`7. Matriz de Riesgos Operativos (${isoLabel} Cláusula 6.1)`, { styleId: 'Heading2' }));
  const riskRows = report.riskMatrix.map((rsk) => [
    rsk.riskId || 'RSK',
    [rsk.nodeStandardId, rsk.nodeTitle].filter(Boolean).join(' - ') || 'Sin definir',
    rsk.riskDescription || 'Sin descripción',
    formatRiskProbabilityLabel(rsk.probability),
    formatRiskImpactLabel(rsk.impact),
    rsk.mitigatingControl || 'Sin definir'
  ]);
  if (riskRows.length > 0) {
    body.push(
      wTable(
        ['ID', 'Actividad', 'Riesgo', 'Probabilidad', 'Impacto', 'Control Mitigante'],
        riskRows,
        [820, 1750, 2350, 1080, 960, 2400]
      )
    );
  } else {
    body.push(wParagraph('No se registraron riesgos operativos críticos.'));
  }

  // Sección 8: Control de Cambios y Cuadro de Firmas
  body.push(wParagraph(`8. Control de Cambios y Cuadro de Firmas (${isoLabel})`, { styleId: 'Heading2' }));
  body.push(wParagraph('8.1. Historial de Versiones y Control de Cambios:', { bold: true }));
  const revHistory = docControl.revisionHistory || [];
  body.push(
    wTable(
      ['Versión', 'Fecha', 'Autor', 'Motivo del Cambio'],
      revHistory.length > 0
        ? revHistory.map((rev) => [
            rev.version || '-',
            (rev.revisionDate || '').slice(0, 10) || '-',
            rev.author || 'Sin definir',
            rev.changeDescription || 'Sin detalle'
          ])
        : [[docControl.version || '1.0', (docControl.updatedAt || '').slice(0, 10) || '-', docControl.authorName || 'Sin definir', 'Versión inicial']],
      [1100, 1350, 2150, 4760]
    )
  );

  body.push(
    wTable(
      ['ELABORÓ', 'REVISÓ', 'APROBÓ'],
      [
        [
          `${docControl.authorName?.trim() || 'Sin definir'}\n${savedMeta.preparedByRole?.trim() || 'Sin definir'}`,
          `${savedMeta.reviewedByName?.trim() || 'Sin definir'}\n${savedMeta.reviewedByRole?.trim() || 'Sin definir'}`,
          `${savedMeta.approvedByName?.trim() || 'Sin definir'}\n${savedMeta.approvedByRole?.trim() || 'Sin definir'}`
        ]
      ],
      [3120, 3120, 3120]
    )
  );

  const zipEntries: DocxZipEntryInput[] = [
    { path: '[Content_Types].xml', data: encodeUtf8(buildDocxContentTypesXml(images.length > 0)) },
    { path: '_rels/.rels', data: encodeUtf8(buildDocxRootRelsXml()) },
    { path: 'word/_rels/document.xml.rels', data: encodeUtf8(buildDocxDocumentRelsXml(images)) },
    { path: 'word/styles.xml', data: encodeUtf8(buildDocxStylesXml()) },
    { path: 'word/document.xml', data: encodeUtf8(buildDocxDocumentXml(body)) },
    ...images.map((img) => ({ path: `word/media/${img.fileName}`, data: img.pngBytes }))
  ];

  return buildZipArchive(zipEntries);
}

/**
 * Compila y descarga un archivo .docx real y editable equivalente al Manual PDF (A7).
 */
export async function downloadDocxManual(
  project: ProcessProjectFile,
  measuredSizes?: Record<string, Size>
): Promise<string> {
  const docControl = project.documentControl;
  const subSections = extractSubProcessManualSections(project);

  let diagramPngBytes: Uint8Array | undefined;
  try {
    const mainDataUrl = await renderProjectToPngDataUrl(project, 1.8, 'light', measuredSizes);
    diagramPngBytes = decodeBase64ToBytes(mainDataUrl);
  } catch {
    diagramPngBytes = undefined;
  }

  const subProcessPngBytes: Record<string, Uint8Array> = {};
  for (const sec of subSections) {
    try {
      const subDataUrl = await renderProjectToPngDataUrl(sec.syntheticProject, 1.8, 'light', measuredSizes);
      subProcessPngBytes[sec.nodeId] = decodeBase64ToBytes(subDataUrl);
    } catch {
      // Continuar sin imagen de este subproceso si no hay canvas disponible
    }
  }

  const docxBytes = await buildDocxManualPackage(project, { diagramPngBytes, subProcessPngBytes });
  const docxBuffer = docxBytes.buffer.slice(docxBytes.byteOffset, docxBytes.byteOffset + docxBytes.byteLength) as ArrayBuffer;
  const fileName = `Manual_${(docControl.documentCode || 'PRC').replace(/[^a-zA-Z0-9_-]/g, '_')}_${(docControl.documentTitle || 'Proceso').replace(/[^a-zA-Z0-9_-]/g, '_')}.docx`;

  const blob = new Blob([docxBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return fileName;
}
