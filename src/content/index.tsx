import { createRoot, type Root } from 'react-dom/client'
import faviconDataUrl from '../assets/favicon.png'
import { App } from '../components/App'
import { loadSettings, resolveTheme, saveSettings, subscribeSettings } from '../shared/storage'
import type { ExtensionSettings } from '../shared/types'
import databuddyCss from '../styles/databuddy.css?inline'

const HOST_ID = 'v2ex-databuddy-host'
const CLOAK_STYLE_ID = 'v2db-early-cloak-style'
const ACTIVE_STYLE_ID = 'v2db-active-hide-style'
const FAB_ID = 'v2ex-databuddy-restore-fab'

// Skip login/auth pages so user can authenticate smoothly on native V2EX
function isExcludedPage(): boolean {
  return /^\/(signin|signup|2fa|forgot|reset|auth|captcha)/.test(window.location.pathname)
}

class V2exDataBuddyController {
  private settings!: ExtensionSettings
  private bossMode = false
  private host: HTMLDivElement | null = null
  private reactRoot: Root | null = null
  private originalTitle = ''
  private originalFavicons: Array<{ rel: string; href: string; type?: string }> = []
  private titleObserver: MutationObserver | null = null
  private fabEl: HTMLButtonElement | null = null

  async init(): Promise<void> {
    if (isExcludedPage()) {
      document.getElementById(CLOAK_STYLE_ID)?.remove()
      return
    }

    this.originalTitle = document.title || 'V2EX'
    this.captureOriginalFavicons()
    this.settings = await loadSettings()

    // Lift temporary early cloak and hand over to managed active style
    this.syncHostState()
    document.getElementById(CLOAK_STYLE_ID)?.remove()

    subscribeSettings((next) => {
      this.settings = next
      this.syncHostState()
    })

    // Global keyboard shortcuts (capture phase prevents macOS Option+B from typing "∫" in inputs)
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
          if (e.code === 'KeyB') {
            e.preventDefault()
            e.stopPropagation()
            this.toggleBossMode()
          } else if (e.code === 'KeyV') {
            e.preventDefault()
            e.stopPropagation()
            void this.toggleEnabled()
          }
        }
      },
      true,
    )

    // Listen to messages from popup & background commands
    if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
      chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
        if (msg?.type === 'V2DB_TOGGLE_BOSS') {
          this.toggleBossMode()
          sendResponse({ bossMode: this.bossMode })
        } else if (msg?.type === 'V2DB_TOGGLE_ENABLED') {
          void this.toggleEnabled().then((enabled) => sendResponse({ enabled }))
          return true
        } else if (msg?.type === 'V2DB_GET_STATE') {
          sendResponse({ enabled: this.settings.enabled, bossMode: this.bossMode })
        }
        return undefined
      })
    }
  }

  private captureOriginalFavicons(): void {
    document.querySelectorAll<HTMLLinkElement>('link[rel*="icon"]').forEach((link) => {
      this.originalFavicons.push({
        rel: link.rel,
        href: link.href,
        type: link.type || undefined,
      })
    })
  }

  private applyTabDisguise(active: boolean): void {
    if (active) {
      const targetTitle = this.settings.tabTitle.trim() || 'Workbuddy'
      if (document.title !== targetTitle) document.title = targetTitle

      // Keep title disguised if V2EX scripts try to change it
      if (!this.titleObserver) {
        const titleEl = document.querySelector('title')
        if (titleEl) {
          this.titleObserver = new MutationObserver(() => {
            if (!this.settings.enabled) return
            const wanted = this.settings.tabTitle.trim() || 'Workbuddy'
            if (document.title !== wanted) document.title = wanted
          })
          this.titleObserver.observe(titleEl, { childList: true })
        }
      }

      document.querySelectorAll('link[rel*="icon"]').forEach((el) => el.remove())
      const link = document.createElement('link')
      link.rel = 'icon'
      link.type = 'image/png'
      link.href = faviconDataUrl
      link.dataset.v2dbIcon = '1'
      document.head.appendChild(link)
    } else {
      this.titleObserver?.disconnect()
      this.titleObserver = null
      document.title = this.originalTitle || 'V2EX'
      document.querySelectorAll('link[data-v2db-icon="1"]').forEach((el) => el.remove())
      if (document.querySelectorAll('link[rel*="icon"]').length === 0) {
        for (const fav of this.originalFavicons) {
          const link = document.createElement('link')
          link.rel = fav.rel
          link.href = fav.href
          if (fav.type) link.type = fav.type
          document.head.appendChild(link)
        }
      }
    }
  }

  private applyBodyHiding(active: boolean): void {
    let style = document.getElementById(ACTIVE_STYLE_ID) as HTMLStyleElement | null
    if (active) {
      const dark = resolveTheme(this.settings.theme) === 'dark'
      if (!style) {
        style = document.createElement('style')
        style.id = ACTIVE_STYLE_ID
        document.head.appendChild(style)
      }
      style.textContent = `
        html, body {
          color-scheme: ${dark ? 'dark' : 'light'} !important;
          overflow: hidden !important;
          margin: 0 !important;
          padding: 0 !important;
          background: ${dark ? '#141414' : '#ffffff'} !important;
        }
        #${HOST_ID} {
          color-scheme: ${dark ? 'dark' : 'light'} !important;
        }
        body > *:not(#${HOST_ID}):not(#${FAB_ID}) {
          display: none !important;
        }
      `
    } else {
      style?.remove()
    }
  }

  private ensureRestoreFab(show: boolean): void {
    if (!show) {
      this.fabEl?.remove()
      this.fabEl = null
      return
    }
    if (this.fabEl) return
    const btn = document.createElement('button')
    btn.id = FAB_ID
    btn.type = 'button'
    btn.textContent = 'Workbuddy 伪装 (Alt+V)'
    Object.assign(btn.style, {
      position: 'fixed',
      right: '16px',
      bottom: '16px',
      zIndex: '2147483645',
      padding: '7px 12px',
      borderRadius: '999px',
      border: '1px solid #e6e6e6',
      background: '#ffffff',
      color: '#1a1a1a',
      fontSize: '12px',
      fontWeight: '600',
      fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif',
      boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
      cursor: 'pointer',
    })
    btn.addEventListener('click', () => {
      void this.toggleEnabled()
    })
    document.body.appendChild(btn)
    this.fabEl = btn
  }

  private ensureShadowHost(): void {
    if (this.host && this.reactRoot) return
    const host = document.createElement('div')
    host.id = HOST_ID
    const shadow = host.attachShadow({ mode: 'open' })

    const style = document.createElement('style')
    style.textContent = databuddyCss
    shadow.appendChild(style)

    const mountPoint = document.createElement('div')
    mountPoint.style.width = '100%'
    mountPoint.style.height = '100%'
    shadow.appendChild(mountPoint)

    document.body.appendChild(host)
    this.host = host
    this.reactRoot = createRoot(mountPoint)
  }

  private renderApp(): void {
    if (!this.reactRoot) return
    this.reactRoot.render(
      <App
        settings={this.settings}
        bossMode={this.bossMode}
        onSettingsChange={(next) => {
          this.settings = next
          this.syncHostState()
        }}
        onToggleBoss={() => this.toggleBossMode()}
        onDisableDisguise={() => void this.setEnabled(false)}
      />,
    )
  }

  private syncHostState(): void {
    if (this.settings.enabled) {
      this.ensureRestoreFab(false)
      this.ensureShadowHost()
      if (this.host) this.host.style.display = 'block'
      this.applyBodyHiding(true)
      this.applyTabDisguise(true)
      this.renderApp()
    } else {
      if (this.host) this.host.style.display = 'none'
      this.applyBodyHiding(false)
      this.applyTabDisguise(false)
      this.ensureRestoreFab(true)
    }
  }

  private toggleBossMode(): void {
    if (!this.settings.enabled) {
      this.bossMode = true
      void this.setEnabled(true)
      return
    }
    this.bossMode = !this.bossMode
    this.renderApp()
  }

  private async toggleEnabled(): Promise<boolean> {
    return this.setEnabled(!this.settings.enabled)
  }

  private async setEnabled(enabled: boolean): Promise<boolean> {
    this.settings = await saveSettings({ enabled })
    this.syncHostState()
    return this.settings.enabled
  }
}

const controller = new V2exDataBuddyController()
void controller.init()
