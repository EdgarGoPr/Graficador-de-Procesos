import type { OrgChartNode } from '../types/orgChart';

export function foldText(s: string): string {
  return (s || '')
    .toLowerCase()
    .replace(/ñ/g, '\u0001')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u0001/g, 'ñ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Busca coincidencia exacta de nombre entre un carril y las unidades de un organigrama
 * sin distinguir tildes ni mayúsculas (A1). No hace coincidencias parciales ni aproximadas.
 */
export function findExactOrgUnitForLaneName<T extends Pick<OrgChartNode, 'name'>>(
  laneName: string,
  orgNodes: ReadonlyArray<T>
): T | undefined {
  const target = foldText(laneName);
  if (!target) return undefined;
  return orgNodes.find((u) => foldText(u.name) === target);
}

/**
 * Construye sugerencias de responsables combinando titulares y cargos del organigrama vinculado
 * (priorizando primero la unidad vinculada al carril actual) y responsables ya guardados en el proyecto,
 * sin duplicados ni pérdida de texto libre (A1).
 */
export function buildResponsibleSuggestions(params: {
  orgNodes?: ReadonlyArray<Pick<OrgChartNode, 'id' | 'name' | 'holderName' | 'roleTitle'>>;
  linkedOrgNodeId?: string;
  projectResponsibles?: ReadonlyArray<string>;
}): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (raw?: string) => {
    const clean = (raw || '').trim();
    if (!clean) return;
    const key = foldText(clean);
    if (!key || seen.has(key)) return;
    seen.add(key);
    result.push(clean);
  };

  const addUnitSuggestions = (unit: Pick<OrgChartNode, 'name' | 'holderName' | 'roleTitle'>) => {
    const holder = (unit.holderName || '').trim();
    const role = (unit.roleTitle || '').trim();
    if (holder && role && foldText(holder) !== foldText(role)) {
      pushUnique(`${holder} (${role})`);
    }
    pushUnique(holder);
    pushUnique(role);
  };

  const nodes = params.orgNodes || [];
  if (params.linkedOrgNodeId) {
    const linked = nodes.find((n) => n.id === params.linkedOrgNodeId);
    if (linked) addUnitSuggestions(linked);
  }

  for (const unit of nodes) {
    if (params.linkedOrgNodeId && unit.id === params.linkedOrgNodeId) continue;
    addUnitSuggestions(unit);
  }

  for (const resp of params.projectResponsibles || []) {
    pushUnique(resp);
  }

  return result;
}
