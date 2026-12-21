import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/services/masterCatalogsService', () => ({
  MasterCatalogsService: { getCatalogsSync: () => ({ roles: [] }) }
}));
import {
  analyzeText,
  mergePrioritizedRoleCatalog
} from '../src/services/textToBpmn';
import { applyGeneratedDiagram } from '../src/services/autoLayoutAndGeneratorService';
import {
  buildResponsibleSuggestions,
  findExactOrgUnitForLaneName
} from '../src/utils/orgChartProjectSuggestions';
import type { OrgChartNode } from '../src/types/orgChart';
import type { ProcessProjectFile } from '../src/types/project';

const ORG_UNITS: OrgChartNode[] = [
  { id: 'u1', code: 'UO-01', name: 'Producción', roleTitle: 'Jefe de Producción', holderName: 'Laura Pérez', unitKind: 'DEPARTMENT', parentId: null, position: { x: 0, y: 0 }, colorHex: '#0284C7' },
  { id: 'u2', code: 'UO-02', name: 'Compras y Abastecimiento', roleTitle: 'Jefa de Compras', holderName: 'Sofía Gómez', unitKind: 'DEPARTMENT', parentId: null, position: { x: 0, y: 0 }, colorHex: '#10B981' },
  { id: 'u3', code: 'UO-03', name: 'Gerencia General', roleTitle: 'Gerente General', holderName: 'Carlos Ruiz', unitKind: 'MANAGEMENT', parentId: null, position: { x: 0, y: 0 }, colorHex: '#8B5CF6' },
  { id: 'u4', code: 'UO-04', name: 'Administración y Finanzas', roleTitle: 'Gerente Administrativo', holderName: 'Martín Silva', unitKind: 'MANAGEMENT', parentId: null, position: { x: 0, y: 0 }, colorHex: '#F59E0B' },
  { id: 'u5', code: 'UO-05', name: 'Asesoría Legal y Calidad', roleTitle: 'Responsable SGC', holderName: 'Ana Torres', unitKind: 'STAFF', parentId: null, position: { x: 0, y: 0 }, colorHex: '#EC4899' }
];

describe('A1 · Vinculación de carriles con organigrama y sugerencias de responsables', () => {
  it('en Compras desde texto vincula 4 de los 5 carriles exactos y deja «Calidad» sin vincular con aviso explícito', () => {
    const text = [
      '1. El proceso comienza cuando un área detecta una necesidad de compra.',
      '2. produccion: registra la solicitud de compra en el sistema ERP.',
      '3. Compras y Abastecimiento: verifica que la solicitud esté completa.',
      '4. Si el monto supera $1.000.000, Gerencia General: autoriza la compra; si no, Administracion y Finanzas: autoriza la compra.',
      '5. Calidad: inspecciona el material recibido.',
      '6. Fin: compra cerrada.'
    ].join('\n');

    const roles = mergePrioritizedRoleCatalog({
      orgChartId: 'org_corp_1',
      orgChartNodes: ORG_UNITS
    });

    const analysis = analyzeText(text, roles)!;
    expect(analysis).not.toBeNull();

    const lanes = analysis.diagram.lanes;
    expect(lanes.map((l) => l.name)).toEqual([
      'Producción',
      'Compras y Abastecimiento',
      'Gerencia General',
      'Administración y Finanzas',
      'Calidad'
    ]);

    const linked = lanes.filter((l) => Boolean(l.orgNodeId));
    expect(linked).toHaveLength(4);
    expect(linked.map((l) => l.orgNodeCode)).toEqual(['UO-01', 'UO-02', 'UO-03', 'UO-04']);
    expect(linked.every((l) => l.orgChartId === 'org_corp_1')).toBe(true);

    // "Calidad" NO coincide exactamente con "Asesoría Legal y Calidad" → queda sin vincular y con aviso
    const calidadLane = lanes.find((l) => l.name === 'Calidad')!;
    expect(calidadLane.orgNodeId).toBeUndefined();
    expect(calidadLane.orgChartId).toBeUndefined();
    expect(
      analysis.warnings.some((w) => w.code === 'ORG_UNIT_UNMATCHED' && w.message.includes('Calidad'))
    ).toBe(true);
  });

  it('coincidencia exacta insensible a tildes/mayúsculas rechaza coincidencias parciales y no toca carriles existentes en append', () => {
    expect(findExactOrgUnitForLaneName('administracion y finanzas', ORG_UNITS)?.id).toBe('u4');
    expect(findExactOrgUnitForLaneName('Calidad', ORG_UNITS)).toBeUndefined();

    const now = '2026-12-21T12:00:00Z';
    const existingProject: ProcessProjectFile = {
      schemaVersion: '1.0.0',
      linkedOrgChartId: 'org_corp_1',
      documentControl: {
        documentTitle: 'Compras',
        documentCode: 'PRC-A1',
        version: 'v1.0',
        authorName: 'Analista',
        organizationUnit: 'Compras',
        processObjective: '',
        createdAt: now,
        updatedAt: now,
        status: 'DRAFT',
        legalNormativeBasis: [],
        revisionHistory: []
      },
      pools: [
        {
          id: 'pool_1',
          name: 'Compras',
          organization: 'Org',
          lanes: [
            {
              id: 'lane_keep',
              name: 'Producción',
              role: 'Rol Manual Previo',
              system: 'SAP',
              colorHex: '#111111',
              order: 0,
              orgChartId: 'org_corp_1',
              orgNodeId: 'manual_node_keep',
              orgNodeCode: 'UO-99',
              orgNodeName: 'Unidad Previa'
            }
          ]
        }
      ],
      nodes: [
        {
          id: 'n1',
          type: 'StartEvent',
          position: { x: 300, y: 100 },
          data: {
            standardId: 'INI-01',
            title: 'Inicio',
            description: '',
            nodeType: 'StartEvent',
            laneId: 'lane_keep',
            laneName: 'Producción',
            roleName: 'Rol Manual Previo',
            itSystem: '',
            legalFramework: '',
            inputs: [],
            outputs: [],
            operationalRisks: []
          }
        }
      ],
      edges: []
    };

    const roles = mergePrioritizedRoleCatalog({ orgChartId: 'org_corp_1', orgChartNodes: ORG_UNITS });
    const frag = analyzeText(
      ['1. Producción recibe pedido.', '2. Compras y Abastecimiento emite orden.'].join('\n'),
      roles
    )!.diagram;

    const appended = applyGeneratedDiagram(existingProject, frag, 'append');
    const keptLane = appended.pools[0].lanes.find((l) => l.id === 'lane_keep')!;
    // El carril existente conserva su configuración y vínculo previos intactos
    expect(keptLane.orgNodeId).toBe('manual_node_keep');
    expect(keptLane.role).toBe('Rol Manual Previo');
    // El nuevo carril "Compras y Abastecimiento" sí se vinculó exactamente
    const newLane = appended.pools[0].lanes.find((l) => l.name === 'Compras y Abastecimiento')!;
    expect(newLane.orgNodeId).toBe('u2');
  });

  it('sugiere titulares y cargos del organigrama priorizando la unidad vinculada al carril sin duplicados', () => {
    const suggestions = buildResponsibleSuggestions({
      orgNodes: ORG_UNITS,
      linkedOrgNodeId: 'u2',
      projectResponsibles: ['Sofía Gómez', 'Auditoria Externa']
    });

    // Prioriza titular+cargo / titular / cargo del carril vinculado (u2) al inicio
    expect(suggestions[0]).toBe('Sofía Gómez (Jefa de Compras)');
    expect(suggestions[1]).toBe('Sofía Gómez');
    expect(suggestions[2]).toBe('Jefa de Compras');
    // Incluye resto de organigrama y responsables libres del proyecto sin repetir "Sofía Gómez"
    expect(suggestions).toContain('Laura Pérez');
    expect(suggestions).toContain('Gerente General');
    expect(suggestions).toContain('Auditoria Externa');
    expect(suggestions.filter((s) => s === 'Sofía Gómez')).toHaveLength(1);
  });
});
