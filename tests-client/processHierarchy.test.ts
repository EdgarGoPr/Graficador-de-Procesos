import { describe, expect, it } from 'vitest';
import type { Node } from '@xyflow/react';
import { formatHierarchicalStandardId } from '../src/services/processHierarchyService';
import { matchesProcessHierarchyQuery } from '../src/utils/processHierarchySearch';
import type { BpmnNodeData } from '../src/types/process';

function nodeWithId(standardId: string, type = 'UserTask'): Node<BpmnNodeData> {
  return {
    id: `n_${standardId}`,
    type,
    position: { x: 0, y: 0 },
    data: {
      standardId,
      title: standardId,
      description: '',
      nodeType: type as BpmnNodeData['nodeType'],
      laneId: 'lane_1',
      itSystem: 'GDE',
      legalFramework: '',
      inputs: [],
      outputs: [],
      operationalRisks: []
    }
  };
}

describe('Identificadores correlativos unificados (PST-113)', () => {
  it('usa formato PREFIJO-NN en el proceso principal, igual que el generador', () => {
    expect(formatHierarchicalStandardId('P01', 'N00', 'StartEvent', [])).toBe('INI-01');
    expect(formatHierarchicalStandardId('P01', 'N00', 'UserTask', [])).toBe('TSK-01');
    expect(formatHierarchicalStandardId('P01', 'N00', 'ServiceTask', [])).toBe('SRV-01');
    expect(formatHierarchicalStandardId('P01', 'N00', 'ManualTask', [])).toBe('MNL-01');
    expect(formatHierarchicalStandardId('P01', 'N00', 'ExclusiveGateway', [])).toBe('GTW-01');
    expect(formatHierarchicalStandardId('P01', 'N00', 'ParallelGateway', [])).toBe('PAR-01');
    expect(formatHierarchicalStandardId('P01', 'N00', 'QualityCheckpointEvent', [])).toBe('QCP-01');
    expect(formatHierarchicalStandardId('P01', 'N00', 'SubProcess', [])).toBe('SUB-01');
    expect(formatHierarchicalStandardId('P01', 'N00', 'EndEvent', [])).toBe('FIN-01');
  });

  it('toma el mayor existente + 1 para no repetir IDs tras borrar', () => {
    const nodes = [nodeWithId('TSK-01'), nodeWithId('TSK-03')];
    expect(formatHierarchicalStandardId('P01', 'N00', 'UserTask', nodes)).toBe('TSK-04');
  });

  it('supera el salto TSK-09 -> TSK-10 y tolera IDs legados P01-N00-TSK-010', () => {
    const nodes = [nodeWithId('TSK-09'), nodeWithId('P01-N00-TSK-010')];
    expect(formatHierarchicalStandardId('P01', 'N00', 'UserTask', nodes)).toBe('TSK-11');
  });

  it('mantiene el prefijo jerárquico dentro de un subproceso', () => {
    const nodes = [nodeWithId('P02-N01-TSK-01'), nodeWithId('P02-N01-TSK-02')];
    expect(formatHierarchicalStandardId('P02', 'N01', 'UserTask', nodes)).toBe('P02-N01-TSK-03');
    expect(formatHierarchicalStandardId('P02', 'N01', 'ExclusiveGateway', nodes)).toBe('P02-N01-GTW-01');
  });

  it('respeta formato largo P01-N00-PREFIJO-NN en la raíz si el proyecto ya usa ese esquema (PST-140)', () => {
    const nodes = [nodeWithId('P01-N00-INI-01', 'StartEvent'), nodeWithId('P01-N00-TSK-02', 'UserTask')];
    expect(formatHierarchicalStandardId('P01', 'N00', 'UserTask', nodes)).toBe('P01-N00-TSK-03');
  });

  it('búsqueda del Navegador ignora tildes, mayúsculas y espacios extra (U15)', () => {
    const adminNode = nodeWithId('TSK-01');
    adminNode.data.title = 'Revisión en Administración y Despacho';
    adminNode.data.roleName = 'Coordinación Técnica';
    adminNode.data.laneName = 'Dirección Jurídica';

    expect(matchesProcessHierarchyQuery(adminNode, 'Administracion')).toBe(true);
    expect(matchesProcessHierarchyQuery(adminNode, 'revision despacho')).toBe(false); // substring exacto tras normalizar tildes:
    expect(matchesProcessHierarchyQuery(adminNode, 'revision')).toBe(true);
    expect(matchesProcessHierarchyQuery(adminNode, 'coordinacion tecnica')).toBe(true);
    expect(matchesProcessHierarchyQuery(adminNode, 'direccion juridica')).toBe(true);
    expect(matchesProcessHierarchyQuery(adminNode, 'Inexistente')).toBe(false);
  });
});

