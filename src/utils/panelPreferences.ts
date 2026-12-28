/**
 * Preferencias de apertura de paneles por usuario (PST-207 · 1.3).
 * Al abrir un proyecto en escritorio, el panel derecho arranca cerrado salvo que el usuario lo haya
 * fijado abierto manualmente en su última sesión/acción explícita.
 */

export interface PanelPreferences {
  rightPanelOpen?: boolean;
  paletteCollapsed?: boolean;
}

export function getPanelPreferencesStorageKey(userId?: string | null): string {
  const normalized = (userId || 'anon').trim() || 'anon';
  return `processtudio_panel_prefs_${normalized}`;
}

export function readPanelPreferences(userId?: string | null): PanelPreferences {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(getPanelPreferencesStorageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return {
      rightPanelOpen: typeof parsed.rightPanelOpen === 'boolean' ? parsed.rightPanelOpen : undefined,
      paletteCollapsed: typeof parsed.paletteCollapsed === 'boolean' ? parsed.paletteCollapsed : undefined
    };
  } catch {
    return {};
  }
}

export function writePanelPreferences(
  userId: string | null | undefined,
  patch: Partial<PanelPreferences>
): PanelPreferences {
  const current = readPanelPreferences(userId);
  const next: PanelPreferences = { ...current, ...patch };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(getPanelPreferencesStorageKey(userId), JSON.stringify(next));
    } catch {
      // Ignorar cuota de almacenamiento agotada
    }
  }
  return next;
}
