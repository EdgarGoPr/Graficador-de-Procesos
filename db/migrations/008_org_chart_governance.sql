-- ============================================================================
-- ProcesStudio · Migración 008 · Control Documental ISO 9001/45001 e Historial
-- de Versiones de Organigramas (PST-136). Requiere 007. Idempotente.
-- ============================================================================
BEGIN;

-- 1. Ampliar CHECK de permission_level en org_chart_members para incluir APPROVER
DO $$
DECLARE
  r RECORD;
BEGIN
  IF to_regclass('org_chart_members') IS NOT NULL THEN
    FOR r IN
      SELECT conname
        FROM pg_constraint
       WHERE conrelid = 'org_chart_members'::regclass
         AND contype = 'c'
         AND pg_get_constraintdef(oid) ILIKE '%permission_level%'
    LOOP
      EXECUTE format('ALTER TABLE org_chart_members DROP CONSTRAINT %I', r.conname);
    END LOOP;

    ALTER TABLE org_chart_members
      ADD CONSTRAINT org_chart_members_permission_level_check
      CHECK (permission_level IN ('READ_ONLY', 'EDITOR', 'APPROVER'));
  END IF;
END $$;

-- 2. Tabla de historial inmutable de revisiones de organigramas
CREATE TABLE IF NOT EXISTS org_chart_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_chart_id UUID NOT NULL REFERENCES org_charts(id) ON DELETE CASCADE,
  version VARCHAR(25) NOT NULL,
  status VARCHAR(25) NOT NULL DEFAULT 'DRAFT',
  author_name VARCHAR(150) NOT NULL DEFAULT '',
  reviewed_by VARCHAR(150) NOT NULL DEFAULT '',
  approved_by VARCHAR(150) NOT NULL DEFAULT '',
  approved_at TIMESTAMPTZ NULL,
  effective_date VARCHAR(32) NOT NULL DEFAULT '',
  change_reason TEXT NOT NULL DEFAULT '',
  snapshot JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_org_chart_revisions_chart
  ON org_chart_revisions(org_chart_id, created_at DESC);

ALTER TABLE org_chart_revisions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow full access to org_chart_revisions" ON org_chart_revisions;
CREATE POLICY "Allow full access to org_chart_revisions"
ON org_chart_revisions
FOR ALL
USING (true)
WITH CHECK (true);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'processtudio_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON org_chart_revisions TO processtudio_app;
  END IF;
END $$;

-- 3. Normalizar versiones heredadas a mayor.menor y registrar versión inicial en historial
UPDATE org_charts
   SET version = CASE
     WHEN trim(version) ~ '^\d+\.\d+$' THEN trim(version)
     WHEN trim(version) ~ '^\d+$' THEN trim(version) || '.0'
     ELSE '1.0'
   END
 WHERE version IS NULL OR trim(version) !~ '^\d+\.\d+$';

INSERT INTO org_chart_revisions (
  org_chart_id,
  version,
  status,
  author_name,
  change_reason,
  snapshot,
  created_at
)
SELECT o.id,
       CASE
         WHEN trim(o.version) ~ '^\d+\.\d+$' THEN trim(o.version)
         WHEN trim(o.version) ~ '^\d+$' THEN trim(o.version) || '.0'
         ELSE '1.0'
       END,
       o.status,
       COALESCE(o.author_name, ''),
       'Versión inicial registrada por migración',
       o.chart_data,
       COALESCE(o.updated_at, o.created_at, NOW())
  FROM org_charts o
 WHERE NOT EXISTS (
   SELECT 1 FROM org_chart_revisions r WHERE r.org_chart_id = o.id
 );

COMMIT;
