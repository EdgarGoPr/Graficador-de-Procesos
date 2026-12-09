-- ============================================================================
-- ProcesStudio · Migración 007 · Módulo Independiente de Organigramas (PST-128)
-- Requiere 001-006. Idempotente.
-- ============================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS org_charts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(50) NOT NULL UNIQUE,
  title VARCHAR(200) NOT NULL,
  organization_name VARCHAR(200) NOT NULL DEFAULT '',
  scope_unit VARCHAR(160) NOT NULL DEFAULT '',
  status VARCHAR(25) NOT NULL DEFAULT 'DRAFT',
  version VARCHAR(25) NOT NULL DEFAULT '1.0',
  node_count SMALLINT NOT NULL DEFAULT 0,
  owner_user_id UUID NULL,
  author_name VARCHAR(150) NOT NULL DEFAULT '',
  chart_data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_org_charts_updated_at ON org_charts(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_org_charts_owner ON org_charts(owner_user_id);

CREATE TABLE IF NOT EXISTS org_chart_members (
  org_chart_id UUID NOT NULL REFERENCES org_charts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  permission_level VARCHAR(20) NOT NULL CHECK (permission_level IN ('READ_ONLY', 'EDITOR')),
  assigned_by UUID NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (org_chart_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_org_chart_members_user ON org_chart_members(user_id);

ALTER TABLE org_charts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow full access to org_charts" ON org_charts;
CREATE POLICY "Allow full access to org_charts"
ON org_charts
FOR ALL
USING (true)
WITH CHECK (true);

ALTER TABLE org_chart_members ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow full access to org_chart_members" ON org_chart_members;
CREATE POLICY "Allow full access to org_chart_members"
ON org_chart_members
FOR ALL
USING (true)
WITH CHECK (true);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'processtudio_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON org_charts, org_chart_members TO processtudio_app;
  END IF;
END $$;

COMMIT;
