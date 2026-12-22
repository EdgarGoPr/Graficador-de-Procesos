import { computeUnifiedProcessStats } from '../services/leadTimeCalculator';
import type { ProcessProjectFile, ProjectSummary } from '../types/project';

/**
 * Sincroniza métricas (figuras, lead time, riesgos, controles) del proyecto activo
 * dentro del listado en memoria al editar, guardar o regresar al Dashboard (U14).
 */
export function syncProjectSummaryInList(
  projectList: ProjectSummary[],
  project: ProcessProjectFile
): ProjectSummary[] {
  if (!project.fileName) return projectList;
  const stats = computeUnifiedProcessStats(project.nodes);
  const patch: Partial<ProjectSummary> = {
    documentTitle: project.documentControl.documentTitle,
    documentCode: project.documentControl.documentCode,
    version: project.documentControl.version,
    organizationUnit: project.documentControl.organizationUnit,
    authorName: project.documentControl.authorName,
    updatedAt: project.documentControl.updatedAt,
    status: project.documentControl.status,
    iso9001Edition: project.documentControl.iso9001Edition,
    nodeCount: stats.elementCount,
    totalLeadTimeHours: stats.leadTime.totalHours,
    totalLeadTimeBusinessDays: stats.leadTime.businessDays,
    riskCount: stats.riskCount,
    checkpointCount: stats.checkpointCount
  };
  let found = false;
  const updated = projectList.map((summary) => {
    if (summary.fileName !== project.fileName) return summary;
    found = true;
    return { ...summary, ...patch };
  });
  return found ? updated : projectList;
}
