-- ============================================================================
-- ProcesStudio · Migración 011 · Copia cifrada de token en Links Compartidos (PST-203)
-- Requiere 010. Idempotente.
--
-- Almacena el token cifrado en reposo con AES-256-GCM (nunca en texto plano)
-- junto al token_hash existente para permitir que propietario y ADMIN vuelvan
-- a consultar, copiar o abrir links activos ya creados.
-- ============================================================================
BEGIN;

ALTER TABLE project_share_links
  ADD COLUMN IF NOT EXISTS token_encrypted TEXT NULL;

COMMIT;
