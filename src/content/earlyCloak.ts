import { EARLY_CLOAK_KEY } from '../shared/storage'

interface Mirror {
  enabled?: boolean
  theme?: 'system' | 'light' | 'dark'
  tabTitle?: string
}

const STYLE_ID = 'v2db-early-cloak-style'

function shouldCloak(): Mirror {
  // Never cloak auth / signup / 2fa / write pages so users can sign in cleanly
  const path = window.location.pathname
  if (/^\/(signin|signup|2fa|forgot|reset|auth|captcha)/.test(path)) {
    return { enabled: false }
  }
  try {
    const raw = window.localStorage.getItem(EARLY_CLOAK_KEY)
    if (!raw) return { enabled: true, theme: 'system', tabTitle: 'Workbuddy' }
    const parsed = JSON.parse(raw) as Mirror
    if (parsed.tabTitle === 'DataBuddy') parsed.tabTitle = 'Workbuddy'
    return parsed
  } catch {
    return { enabled: true, theme: 'system', tabTitle: 'Workbuddy' }
  }
}

;(function applyEarlyCloak() {
  const cfg = shouldCloak()
  if (cfg.enabled === false) return

  const isDark =
    cfg.theme === 'dark' ||
    (cfg.theme !== 'light' && window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  const bg = isDark ? '#141414' : '#ffffff'

  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = `
    html, body {
      background: ${bg} !important;
      overflow: hidden !important;
      margin: 0 !important;
      padding: 0 !important;
    }
    body > *:not(#v2ex-databuddy-host):not(#v2ex-databuddy-restore-fab) {
      display: none !important;
    }
  `
  ;(document.head || document.documentElement).appendChild(style)

  if (cfg.tabTitle) {
    document.title = cfg.tabTitle
  }

  // Failsafe: if content.js never boots within 4.5s, lift cloak so page isn't stuck blank
  window.setTimeout(() => {
    if (!document.getElementById('v2ex-databuddy-host')) {
      document.getElementById(STYLE_ID)?.remove()
    }
  }, 4500)
})()
