-- ============================================================================
-- ProcesStudio · Migración 010 · Links Compartidos de Solo Visualización (PST-198)
-- Requiere 001-009. Idempotente.
--
-- Almacena únicamente el hash SHA-256 del token (nunca el token en claro) en una
-- tabla independiente sin modificar el formato de los proyectos guardados.
-- ============================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS project_share_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
  share_mode VARCHAR(20) NOT NULL CHECK (share_mode IN ('FROZEN', 'CURRENT')),
  target_file_name VARCHAR(255) NULL,
  target_version VARCHAR(25) NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  created_by_user_id UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NULL,
  revoked_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_project_share_links_project
  ON project_share_links(project_id, created_at DESC);

ALTER TABLE project_share_links ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow full access to project_share_links" ON project_share_links;
CREATE POLICY "Allow full access to project_share_links"
ON project_share_links
FOR ALL
USING (true)
WITH CHECK (true);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'processtudio_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON project_share_links TO processtudio_app;
  END IF;
END $$;

COMMIT;
