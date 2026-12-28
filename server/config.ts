import { createHash } from 'node:crypto';

/**
 * Configuración del backend. Solo lee variables de entorno del servidor (sin prefijo VITE_),
 * de modo que ningún secreto llegue al bundle del navegador.
 */

// Client ID público de OAuth (ya era público en el cliente). Se usa solo si no hay variable.
const DEFAULT_GOOGLE_CLIENT_ID = '724069436598-8pqlisa1k2cv3u8ik2t252pdmtm79n1u.apps.googleusercontent.com';

export interface ServerConfig {
  databaseUrl: string;
  sessionSecret: Uint8Array;
  googleClientId: string;
  bootstrapAdminEmail: string | null;
  allowedOrigins: string[];
  geminiApiKey: string | null;
  /** Clave (32 bytes) para cifrar los secretos TOTP en la base. Opcional. */
  totpEncryptionKey: Uint8Array | null;
  /** Clave (32 bytes) para cifrar en reposo los tokens de links compartidos. */
  shareLinkEncryptionKey?: Uint8Array | null;
}

export class ConfigError extends Error {}

/** Deriva 32 bytes de cualquier texto (se recomienda 32+ caracteres aleatorios). */
function deriveKey(text: string): Uint8Array {
  return new Uint8Array(createHash('sha256').update(text, 'utf8').digest());
}

/**
 * Resuelve la clave AES-256-GCM usada para cifrar/descifrar tokens de links compartidos.
 * Si no se configuró SHARE_LINK_ENCRYPTION_KEY, deriva de forma separada por dominio desde SESSION_SECRET.
 */
export function resolveShareLinkEncryptionKey(
  config: Pick<ServerConfig, 'sessionSecret' | 'shareLinkEncryptionKey'>
): Uint8Array {
  if (config.shareLinkEncryptionKey && config.shareLinkEncryptionKey.length === 32) {
    return config.shareLinkEncryptionKey;
  }
  const secretText = Buffer.from(config.sessionSecret).toString('utf8');
  return deriveKey(`processtudio:share-link-token:v1:${secretText}`);
}

export function loadConfig(env: Record<string, string | undefined> = process.env): ServerConfig {
  // APP_DATABASE_URL es la variable propia del backend. La integración Vercel-Neon carga DATABASE_URL
  // con el rol dueño; se acepta solo como respaldo y nunca si es neondb_owner.
  const appUrl = (env.APP_DATABASE_URL || '').trim();
  const databaseUrl = appUrl || (env.DATABASE_URL || '').trim();
  // Datos de diagnóstico para el log del servidor (nunca incluyen la contraseña).
  const source = appUrl
    ? 'APP_DATABASE_URL'
    : 'DATABASE_URL de la integración de Neon (APP_DATABASE_URL no está definida en este entorno)';
  const where = `entorno=${env.VERCEL_ENV || 'local'} rama=${env.VERCEL_GIT_COMMIT_REF || '-'}`;
  if (!databaseUrl) {
    throw new ConfigError(`Falta la variable de entorno APP_DATABASE_URL (${where}).`);
  }
  let dbUser = '';
  let dbHost = '';
  try {
    const parsed = new URL(databaseUrl);
    dbUser = decodeURIComponent(parsed.username);
    dbHost = parsed.hostname;
  } catch {
    throw new ConfigError(`APP_DATABASE_URL no es una cadena de conexión válida (origen: ${source}; ${where}).`);
  }
  if (dbUser === 'neondb_owner') {
    throw new ConfigError(
      `El backend no puede conectarse con neondb_owner: la conexión viene de ${source}, host ${dbHost} (${where}). ` +
        'Definí APP_DATABASE_URL con el rol processtudio_app.'
    );
  }

  const secret = (env.SESSION_SECRET || '').trim();
  if (secret.length < 32) {
    throw new ConfigError('SESSION_SECRET debe tener al menos 32 caracteres.');
  }

  const allowedOrigins = (env.ALLOWED_ORIGIN || '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);

  return {
    databaseUrl,
    sessionSecret: new TextEncoder().encode(secret),
    googleClientId: (env.GOOGLE_CLIENT_ID || env.VITE_GOOGLE_CLIENT_ID || DEFAULT_GOOGLE_CLIENT_ID).trim(),
    bootstrapAdminEmail: (env.BOOTSTRAP_ADMIN_EMAIL || '').trim().toLowerCase() || null,
    allowedOrigins,
    geminiApiKey: (env.GEMINI_API_KEY || '').trim() || null,
    totpEncryptionKey: (() => {
      const raw = (env.TOTP_ENCRYPTION_KEY || '').trim();
      if (!raw) return null;
      if (raw.length < 32) throw new ConfigError('TOTP_ENCRYPTION_KEY debe tener al menos 32 caracteres.');
      return deriveKey(raw);
    })(),
    shareLinkEncryptionKey: (() => {
      const raw = (env.SHARE_LINK_ENCRYPTION_KEY || '').trim();
      if (raw) {
        if (raw.length < 32) throw new ConfigError('SHARE_LINK_ENCRYPTION_KEY debe tener al menos 32 caracteres.');
        return deriveKey(raw);
      }
      return deriveKey(`processtudio:share-link-token:v1:${secret}`);
    })()
  };
}
