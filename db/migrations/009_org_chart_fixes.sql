-- ============================================================================
-- ProcesStudio · Migración 009 · Gobernanza, Autoaprobación y Revisión Limpia
-- de Organigramas (PST-139). Requiere 008. Idempotente.
-- ============================================================================
BEGIN;

-- 1. Asegurar defaults explícitos de políticas ISO en chart_data sin alterar
--    organigramas Aprobados/Vigentes que carezcan de approvedBy (se conservan
--    en su estado sin inventar un aprobador).
UPDATE org_charts
   SET chart_data = jsonb_set(
     jsonb_set(
       chart_data,
       '{preventSelfApproval}',
       COALESCE(chart_data->'preventSelfApproval', 'false'::jsonb),
       true
     ),
     '{blockApprovalWithWarnings}',
     COALESCE(chart_data->'blockApprovalWithWarnings', 'false'::jsonb),
     true
   )
 WHERE chart_data IS NOT NULL
   AND (
     chart_data->'preventSelfApproval' IS NULL
     OR chart_data->'blockApprovalWithWarnings' IS NULL
   );

-- 2. Si algún organigrama aprobado heredado tenía "Pendiente" o un marcador
--    vacío en approvedBy, normalizarlo a cadena vacía sin cambiar el estado.
UPDATE org_charts
   SET chart_data = chart_data || '{"approvedBy": ""}'::jsonb
 WHERE status IN ('APPROVED', 'EFFECTIVE')
   AND LOWER(TRIM(COALESCE(chart_data->>'approvedBy', ''))) = 'pendiente';

COMMIT;
