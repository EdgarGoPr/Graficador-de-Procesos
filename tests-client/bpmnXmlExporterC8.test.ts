import { describe, expect, it } from 'vitest';
import { exportToBpmnXml } from '../src/services/bpmnXmlExporter';
import { buildDiagramFromText } from '../src/services/textToBpmn';
import type { ProcessProjectFile } from '../src/types/project';

const COMPRAS_TEXT = `
1. El proceso comienza cuando un área detecta una necesidad de compra.
2. Producción registra la solicitud de compra en el sistema ERP en un plazo de 24 horas.
3. Compras y Abastecimiento verifica que la solicitud esté completa.
4. Si la solicitud no está completa, Compras y Abastecimiento devuelve la solicitud y vuelve al paso 2.
5. Compras y Abastecimiento solicita tres cotizaciones a proveedores aprobados por correo electrónico dentro de los 5 días hábiles.
6. Compras y Abastecimiento evalúa las ofertas según precio, plazo y calidad.
7. Si el monto supera $1.000.000, Gerencia General autoriza la compra; si no, Administración y Finanzas autoriza la compra.
8. Compras y Abastecimiento emite la orden de compra en el sistema ERP.
9. En paralelo, Producción prepara el espacio de depósito y Administración y Finanzas programa el pago.
10. Calidad inspecciona el material recibido dentro de los 2 días hábiles.
11. Si el material no cumple la especificación, Calidad registra la no conformidad y vuelve al paso 8.
12. Compras y Abastecimiento actualiza la evaluación del proveedor.
13. Fin: compra cerrada y proveedor evaluado.
`;

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number }
): boolean {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
  );
}

describe('C8 — Exportador BPMN 2.0 completo', () => {
  it('Compras exporta Participant_1, 5 carriles, 21 figuras con tamaños estándar sin solapes y 24 BPMNEdge', () => {
    const built = buildDiagramFromText(COMPRAS_TEXT);
    const project: ProcessProjectFile = {
      schemaVersion: '1.0.0',
      projectId: 'proj-c8-compras',
      fileName: 'proc-compras.json',
      documentControl: {
        documentTitle: 'Compras',
        documentCode: 'PRC-5354',
        version: '1.0',
        authorName: 'Ana',
        organizationUnit: 'Compras',
        processObjective: 'Gestionar compras',
        createdAt: '2026-12-22T10:00:00.000Z',
        updatedAt: '2026-12-22T10:00:00.000Z',
        status: 'DRAFT',
        legalNormativeBasis: ['ISO 9001:2015'],
        revisionHistory: []
      },
      pools: [
        {
          id: 'pool_1',
          name: 'Compras',
          organization: 'Empresa',
          lanes: built.lanes
        }
      ],
      nodes: built.nodes,
      edges: built.edges
    };

    const xml = exportToBpmnXml(project);

    expect(xml).toContain('xmlns:processtudio="http://processtudio.io/schema/bpmn"');
    expect(xml).toContain('<bpmndi:BPMNShape id="Participant_1_di" bpmnElement="Participant_1" isHorizontal="true">');
    expect(xml.match(/<bpmn:lane id="/g)?.length).toBe(5);
    expect(xml.match(/<bpmn:sequenceFlow /g)?.length).toBe(24);
    expect(xml.match(/<bpmndi:BPMNEdge /g)?.length).toBe(24);

    // Cada BPMNEdge tiene al menos 2 waypoints
    const edgeBlocks = xml.match(/<bpmndi:BPMNEdge[\s\S]*?<\/bpmndi:BPMNEdge>/g) || [];
    expect(edgeBlocks).toHaveLength(24);
    for (const block of edgeBlocks) {
      expect((block.match(/<di:waypoint /g) || []).length).toBeGreaterThanOrEqual(2);
    }

    // Extraer cajas de las 21 figuras (excluyendo Participant y carriles) y verificar tamaños + 0 solapes
    const flowIds = new Set(built.nodes.filter((n) => n.type !== 'PoolLane').map((n) => n.id));
    const shapeRegex = /<bpmndi:BPMNShape id="[^"]+" bpmnElement="([^"]+)"[^>]*>\s*<dc:Bounds x="(-?\d+)" y="(-?\d+)" width="(\d+)" height="(\d+)" \/>/g;
    const nodeBoxes: Array<{ id: string; x: number; y: number; width: number; height: number }> = [];
    let m: RegExpExecArray | null;
    while ((m = shapeRegex.exec(xml)) !== null) {
      if (flowIds.has(m[1])) {
        nodeBoxes.push({
          id: m[1],
          x: Number(m[2]),
          y: Number(m[3]),
          width: Number(m[4]),
          height: Number(m[5])
        });
      }
    }
    expect(nodeBoxes).toHaveLength(21);

    const startNode = built.nodes.find((n) => n.type === 'StartEvent')!;
    const endNode = built.nodes.find((n) => n.type === 'EndEvent')!;
    const gatewayNode = built.nodes.find((n) => n.type === 'ExclusiveGateway')!;
    expect(nodeBoxes.find((b) => b.id === startNode.id)).toMatchObject({ width: 36, height: 36 });
    expect(nodeBoxes.find((b) => b.id === endNode.id)).toMatchObject({ width: 36, height: 36 });
    expect(nodeBoxes.find((b) => b.id === gatewayNode.id)).toMatchObject({ width: 50, height: 50 });

    for (let i = 0; i < nodeBoxes.length; i++) {
      for (let j = i + 1; j < nodeBoxes.length; j++) {
        expect(boxesOverlap(nodeBoxes[i], nodeBoxes[j])).toBe(false);
      }
    }
  });

  it('exporta TimerBoundaryEvent como intermediateCatchEvent, SubProcess con internos, documentation, extensionElements y excluye StickyNote', () => {
    const project: ProcessProjectFile = {
      schemaVersion: '1.0.0',
      projectId: 'proj-c8-nc',
      fileName: 'proc-nc.json',
      documentControl: {
        documentTitle: 'No Conformidades',
        documentCode: 'PRC-5355',
        version: '1.0',
        authorName: 'Ana',
        organizationUnit: 'Calidad',
        processObjective: 'Tratar desvíos',
        createdAt: '2026-12-22T10:00:00.000Z',
        updatedAt: '2026-12-22T10:00:00.000Z',
        status: 'DRAFT',
        legalNormativeBasis: ['ISO 9001:2015'],
        revisionHistory: []
      },
      pools: [
        {
          id: 'pool_1',
          name: 'NC',
          organization: 'Empresa',
          lanes: [{ id: 'lane_calidad', name: 'Calidad', role: 'Calidad', system: 'QMS', colorHex: '#10B981', order: 0 }]
        }
      ],
      nodes: [
        {
          id: 'sub_1',
          type: 'SubProcess',
          position: { x: 350, y: 80 },
          data: {
            standardId: 'SUB-01',
            title: 'Gestionar acción correctiva',
            description: 'Detalle completo del subproceso',
            nodeType: 'SubProcess',
            laneId: 'lane_calidad',
            itSystem: 'QMS Pro',
            responsible: 'Jefe de Calidad',
            legalFramework: 'PO-CAL-01',
            slaDuration: { value: 10, unit: 'BUSINESS_DAYS', iso8601String: 'P10D', isPeremptory: false },
            inputs: ['Desvío registrado'],
            outputs: ['Plan aprobado'],
            operationalRisks: [
              {
                riskId: 'RSK-01',
                description: 'Cierre tardío',
                probability: 'MEDIUM',
                impact: 'HIGH',
                mitigatingControl: 'Seguimiento semanal',
                controlType: 'PREVENTIVE'
              }
            ],
            tags: [],
            subProcessCanvas: {
              nodes: [
                {
                  id: 'inner_t1',
                  type: 'UserTask',
                  position: { x: 100, y: 80 },
                  data: {
                    standardId: 'SUB-01-TSK-01',
                    title: 'Analizar causa interna',
                    description: '5 porqués',
                    nodeType: 'UserTask',
                    laneId: '',
                    itSystem: 'QMS',
                    legalFramework: '',
                    inputs: [],
                    outputs: [],
                    operationalRisks: [],
                    tags: []
                  }
                }
              ],
              edges: []
            }
          }
        },
        {
          id: 'tmr_1',
          type: 'TimerBoundaryEvent',
          position: { x: 640, y: 80 },
          data: {
            standardId: 'TMR-01',
            title: 'Esperar 48 horas',
            description: 'Plazo de respuesta',
            nodeType: 'TimerBoundaryEvent',
            laneId: 'lane_calidad',
            itSystem: '',
            legalFramework: '',
            slaDuration: { value: 48, unit: 'HOURS', iso8601String: 'PT48H', isPeremptory: true },
            inputs: [],
            outputs: [],
            operationalRisks: [],
            tags: []
          }
        },
        {
          id: 'note_1',
          type: 'StickyNote',
          position: { x: 800, y: 80 },
          data: {
            standardId: 'NOT-01',
            title: 'Nota interna',
            description: 'No exportar',
            nodeType: 'StickyNote',
            laneId: 'lane_calidad',
            itSystem: '',
            legalFramework: '',
            inputs: [],
            outputs: [],
            operationalRisks: [],
            tags: []
          }
        }
      ],
      edges: [
        { id: 'e_sub_tmr', source: 'sub_1', target: 'tmr_1', type: 'sequenceFlow', data: { id: 'e_sub_tmr', source: 'sub_1', target: 'tmr_1' } },
        { id: 'e_bad_note', source: 'tmr_1', target: 'note_1', type: 'sequenceFlow', data: { id: 'e_bad_note', source: 'tmr_1', target: 'note_1' } }
      ]
    };

    const xml = exportToBpmnXml(project);

    // StickyNote excluido por completo (ni en flowNodeRef ni en edges)
    expect(xml).not.toContain('note_1');
    expect(xml).not.toContain('e_bad_note');

    // Temporizador correcto
    expect(xml).toContain('<bpmn:intermediateCatchEvent id="tmr_1" name="Esperar 48 horas">');
    expect(xml).toContain('<bpmn:timerEventDefinition id="TimerDef_tmr_1">');
    expect(xml).toContain('<bpmn:timeDuration xsi:type="bpmn:tFormalExpression">PT48H</bpmn:timeDuration>');
    expect(xml).toContain('width="36" height="36"');

    // Subproceso con contenido interno y segundo diagrama DI
    expect(xml).toContain('<bpmn:subProcess id="sub_1" name="Gestionar acción correctiva">');
    expect(xml).toContain('<bpmn:userTask id="inner_t1" name="Analizar causa interna">');
    expect(xml).toContain('<bpmndi:BPMNDiagram id="BPMNDiagram_sub_1">');

    // Documentation y ExtensionElements presentes con namespace propio
    expect(xml).toContain('<bpmn:documentation>Detalle completo del subproceso</bpmn:documentation>');
    expect(xml).toContain('<processtudio:metadata standardId="SUB-01" nodeType="SubProcess" itSystem="QMS Pro" responsible="Jefe de Calidad"');
    expect(xml).toContain('<processtudio:sla value="10" unit="BUSINESS_DAYS" iso8601="P10D" peremptory="false" />');
    expect(xml).toContain('<processtudio:risk id="RSK-01" probability="MEDIUM" impact="HIGH" controlType="PREVENTIVE" control="Seguimiento semanal">Cierre tardío</processtudio:risk>');
  });
});
