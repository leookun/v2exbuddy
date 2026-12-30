import { ExternalLink, Shield } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrandAvatar } from '../components/Mascot'
import { loadSettings, resolveTheme, saveSettings } from '../shared/storage'
import {
  DEFAULT_SETTINGS,
  type ExtensionSettings,
  type ImageStealthMode,
  type ThemeMode,
} from '../shared/types'
import './popup.css'

function Popup() {
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS)
  const [onV2ex, setOnV2ex] = useState(false)
  const [bossActive, setBossActive] = useState(false)

  useEffect(() => {
    void loadSettings().then(setSettings)
    chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
      const url = tab?.url ?? ''
      const isV2 = /^https:\/\/(www\.)?v2ex\.com/.test(url)
      setOnV2ex(isV2)
      if (isV2 && tab?.id) {
        chrome.tabs
          .sendMessage(tab.id, { type: 'V2DB_GET_STATE' })
          .then((res) => {
            if (typeof res?.bossMode === 'boolean') setBossActive(res.bossMode)
          })
          .catch(() => {})
      }
    })
  }, [])

  const update = async (patch: Partial<ExtensionSettings>) => {
    const next = await saveSettings(patch)
    setSettings(next)
  }

  const triggerBoss = async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab?.id) return
    try {
      const res = await chrome.tabs.sendMessage(tab.id, { type: 'V2DB_TOGGLE_BOSS' })
      if (typeof res?.bossMode === 'boolean') setBossActive(res.bossMode)
    } catch {
      // ignore
    }
  }

  const resolvedTheme = resolveTheme(settings.theme)

  return (
    <div className="pop-root" data-theme={resolvedTheme}>
      <header className="pop-head">
        <div className="pop-brand">
          <BrandAvatar size={28} />
          <div>
            <div className="pop-title">Workbuddy</div>
            <div className="pop-sub">AI 工作台沉浸伪装</div>
          </div>
        </div>
        <button
          type="button"
          className={`pop-switch${settings.enabled ? ' is-on' : ''}`}
          title={settings.enabled ? '已开启伪装' : '已暂停伪装'}
          onClick={() => void update({ enabled: !settings.enabled })}
        />
      </header>

      <div className="pop-body">
        {onV2ex ? (
          <button
            type="button"
            className={`pop-action-btn${bossActive ? ' is-mint' : ''}`}
            onClick={() => void triggerBoss()}
          >
            <Shield size={14} />
            <span>{bossActive ? '退出老板键，回到 V2EX' : '老板键：秒切数据分析界面 (Alt+B)'}</span>
          </button>
        ) : (
          <button
            type="button"
            className="pop-action-btn"
            onClick={() => void chrome.tabs.create({ url: 'https://www.v2ex.com/' })}
          >
            <ExternalLink size={14} />
            <span>打开 V2EX（自动启用 Workbuddy 伪装）</span>
          </button>
        )}

        <div className="pop-group">
          <div className="pop-label">外观主题</div>
          <div className="pop-seg">
            {(['system', 'light', 'dark'] as ThemeMode[]).map((m) => (
              <button
                key={m}
                type="button"
                className={`pop-seg-btn${settings.theme === m ? ' is-active' : ''}`}
                onClick={() => void update({ theme: m })}
              >
                {m === 'system' ? '自动' : m === 'light' ? '浅色' : '深色'}
              </button>
            ))}
          </div>
        </div>

        <div className="pop-group">
          <div className="pop-label">防社死图片模式</div>
          <div className="pop-seg">
            {(['chip', 'blur', 'show'] as ImageStealthMode[]).map((m) => (
              <button
                key={m}
                type="button"
                className={`pop-seg-btn${settings.imageMode === m ? ' is-active' : ''}`}
                onClick={() => void update({ imageMode: m })}
              >
                {m === 'chip' ? '折叠标签' : m === 'blur' ? '模糊微缩' : '正常原图'}
              </button>
            ))}
          </div>
        </div>

        <div className="pop-group">
          <div className="pop-label">标签页伪装标题</div>
          <input
            className="pop-input"
            value={settings.tabTitle}
            placeholder="Workbuddy"
            onChange={(e) => void update({ tabTitle: e.target.value })}
          />
        </div>

        <div className="pop-toggle-row">
          <span>隐藏真实论坛头像</span>
          <button
            type="button"
            className={`pop-switch${settings.hideAvatars ? ' is-on' : ''}`}
            onClick={() => void update({ hideAvatars: !settings.hideAvatars })}
          />
        </div>

        <div className="pop-toggle-row">
          <span>浏览量与余额伪装为 Tokens / Credits</span>
          <button
            type="button"
            className={`pop-switch${settings.showFakeMetrics ? ' is-on' : ''}`}
            onClick={() => void update({ showFakeMetrics: !settings.showFakeMetrics })}
          />
        </div>
      </div>

      <footer className="pop-foot">
        <span>快捷键：Alt+B 老板键 · Alt+V 还原原版</span>
      </footer>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Popup />)
