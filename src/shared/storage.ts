import { DEFAULT_SETTINGS, type ExtensionSettings, type ThemeMode } from './types'

export const STORAGE_KEY = 'v2ex_databuddy_settings_v1'
export const EARLY_CLOAK_KEY = 'v2db_early_cloak_v1'

interface EarlyCloakMirror {
  enabled: boolean
  theme: ThemeMode
  tabTitle: string
}

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local)
}

export function syncEarlyCloakMirror(settings: Pick<ExtensionSettings, 'enabled' | 'theme' | 'tabTitle'>): void {
  try {
    const mirror: EarlyCloakMirror = {
      enabled: settings.enabled,
      theme: settings.theme,
      tabTitle: settings.tabTitle,
    }
    window.localStorage.setItem(EARLY_CLOAK_KEY, JSON.stringify(mirror))
  } catch {
    // Ignore storage errors in sandboxed/private contexts
  }
}

export function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'light' || mode === 'dark') return mode
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark'
  }
  return 'light'
}

export async function loadSettings(): Promise<ExtensionSettings> {
  if (hasChromeStorage()) {
    try {
      const res = await chrome.storage.local.get(STORAGE_KEY)
      const raw = res?.[STORAGE_KEY] as Partial<ExtensionSettings> | undefined
      const merged = { ...DEFAULT_SETTINGS, ...(raw ?? {}) }
      if (merged.tabTitle === 'DataBuddy') merged.tabTitle = 'Workbuddy'
      syncEarlyCloakMirror(merged)
      return merged
    } catch {
      return { ...DEFAULT_SETTINGS }
    }
  }
  try {
    const text = window.localStorage.getItem(STORAGE_KEY)
    if (!text) return { ...DEFAULT_SETTINGS }
    const merged = { ...DEFAULT_SETTINGS, ...(JSON.parse(text) as Partial<ExtensionSettings>) }
    if (merged.tabTitle === 'DataBuddy') merged.tabTitle = 'Workbuddy'
    return merged
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export async function saveSettings(patch: Partial<ExtensionSettings>): Promise<ExtensionSettings> {
  const current = await loadSettings()
  const next: ExtensionSettings = { ...current, ...patch }
  syncEarlyCloakMirror(next)
  if (hasChromeStorage()) {
    try {
      await chrome.storage.local.set({ [STORAGE_KEY]: next })
    } catch {
      // ignore
    }
  } else {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // ignore
    }
  }
  return next
}

export function subscribeSettings(listener: (settings: ExtensionSettings) => void): () => void {
  if (!hasChromeStorage()) return () => {}
  const onChange = (changes: Record<string, chrome.storage.StorageChange>, areaName: string) => {
    if (areaName !== 'local' || !changes[STORAGE_KEY]) return
    const val = changes[STORAGE_KEY].newValue as Partial<ExtensionSettings> | undefined
    const merged = { ...DEFAULT_SETTINGS, ...(val ?? {}) }
    syncEarlyCloakMirror(merged)
    listener(merged)
  }
  chrome.storage.onChanged.addListener(onChange)
  return () => chrome.storage.onChanged.removeListener(onChange)
}
