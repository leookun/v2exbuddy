import { Bell, Compass, ExternalLink, RefreshCw, Settings, User as UserIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  QUICK_NODES,
  type CurrentUser,
  type ExtensionSettings,
  type ImageStealthMode,
  type MemberProfile,
  type NotificationItem,
  type ThemeMode,
  type TopicSummary,
} from '../shared/types'

export type SidePanelTab = 'nodes' | 'inbox' | 'inspector' | 'settings'

interface SidePanelProps {
  activeTab: SidePanelTab
  activeChannelHref: string
  user: CurrentUser
  settings: ExtensionSettings
  notifications: NotificationItem[]
  loadingNotifications: boolean
  inspectedUsername: string | null
  inspectedProfile: MemberProfile | null
  loadingProfile: boolean
  onChangeTab: (tab: SidePanelTab) => void
  onSelectNode: (slug: string, title: string) => void
  onSelectTopic: (topic: TopicSummary) => void
  onRefreshNotifications: () => void
  onUpdateSettings: (patch: Partial<ExtensionSettings>) => void
}

export function SidePanel({
  activeTab,
  activeChannelHref,
  user,
  settings,
  notifications,
  loadingNotifications,
  inspectedUsername,
  inspectedProfile,
  loadingProfile,
  onChangeTab,
  onSelectNode,
  onSelectTopic,
  onRefreshNotifications,
  onUpdateSettings,
}: SidePanelProps) {
  const [customNode, setCustomNode] = useState('')

  const groupedNodes = useMemo(() => {
    const map = new Map<string, typeof QUICK_NODES>()
    for (const n of QUICK_NODES) {
      const list = map.get(n.group) ?? []
      list.push(n)
      map.set(n.group, list)
    }
    return Array.from(map.entries())
  }, [])

  const openCustomNode = () => {
    const slug = customNode.trim().replace(/^\/?go\//, '')
    if (!slug) return
    onSelectNode(slug, slug)
    setCustomNode('')
  }

  return (
    <aside className="sp" aria-label="侧边检查面板">
      <div className="sp-bar">
        <button
          type="button"
          className={`sp-section${activeTab === 'nodes' ? ' is-selected' : ''}`}
          onClick={() => onChangeTab('nodes')}
        >
          <Compass size={13} />
          <span>节点</span>
        </button>

        <button
          type="button"
          className={`sp-section${activeTab === 'inbox' ? ' is-selected' : ''}`}
          onClick={() => onChangeTab('inbox')}
        >
          <Bell size={13} />
          <span>提醒</span>
          {user.unreadCount > 0 ? <span className="sp-badge">{user.unreadCount}</span> : null}
        </button>

        <button
          type="button"
          className={`sp-section${activeTab === 'inspector' ? ' is-selected' : ''}`}
          onClick={() => onChangeTab('inspector')}
        >
          <UserIcon size={13} />
          <span>档案</span>
        </button>

        <button
          type="button"
          className={`sp-section${activeTab === 'settings' ? ' is-selected' : ''}`}
          onClick={() => onChangeTab('settings')}
        >
          <Settings size={13} />
          <span>设置</span>
        </button>
      </div>

      <div className="sp-body">
        {activeTab === 'nodes' ? (
          <>
            <div className="sp-card">
              <div className="sp-card-title">直达任意节点</div>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="v2-input"
                  value={customNode}
                  placeholder="输入节点英文名，如 rust / linux / career"
                  onChange={(e) => setCustomNode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') openCustomNode()
                  }}
                />
                <button
                  type="button"
                  className="v2-page-btn is-current"
                  style={{ height: 30, padding: '0 12px', flex: 'none' }}
                  onClick={openCustomNode}
                >
                  前往
                </button>
              </div>
            </div>

            {groupedNodes.map(([group, nodes]) => (
              <div key={group} className="sp-card">
                <div className="sp-card-title">{group}</div>
                <div className="sp-node-grid">
                  {nodes.map((n) => {
                    const active = activeChannelHref === `/go/${n.slug}`
                    return (
                      <button
                        key={n.slug}
                        type="button"
                        className={`sp-node-tag${active ? ' is-active' : ''}`}
                        onClick={() => onSelectNode(n.slug, n.title)}
                      >
                        {n.title}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </>
        ) : null}

        {activeTab === 'inbox' ? (
          <>
            <div className="sp-card-title" style={{ marginBottom: 10 }}>
              <span>消息提醒（/notifications）</span>
              <button type="button" className="ui-icon-btn is-sm" title="刷新提醒" onClick={onRefreshNotifications}>
                <RefreshCw
                  size={12}
                  style={loadingNotifications ? { animation: 'v2-spin 0.8s linear infinite' } : undefined}
                />
              </button>
            </div>
            {!user.loggedIn ? (
              <div className="sp-card" style={{ textAlign: 'center', color: 'var(--fg-muted)' }}>
                登录后即可在此无跳转查看 @提及与回帖提醒。
              </div>
            ) : loadingNotifications && notifications.length === 0 ? (
              <div style={{ padding: 20, textAlign: 'center' }}>
                <span className="v2-spinner" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="sp-card" style={{ textAlign: 'center', color: 'var(--fg-faint)' }}>
                暂无提醒记录
              </div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  className="sp-list-item"
                  onClick={() => {
                    if (n.topicId) {
                      onSelectTopic({
                        id: n.topicId,
                        title: n.topicTitle,
                        url: `/t/${n.topicId}`,
                        nodeSlug: 'all',
                        nodeTitle: '提醒',
                        author: n.actor,
                        timeText: n.timeText,
                        replyCount: 0,
                        votes: 0,
                      })
                    }
                  }}
                >
                  <div className="sp-list-item-meta">
                    @{n.actor} · {n.timeText}
                  </div>
                  <div className="sp-list-item-title">{n.topicTitle}</div>
                  {n.payloadText ? <div className="sp-list-item-body">{n.payloadText}</div> : null}
                </button>
              ))
            )}
          </>
        ) : null}

        {activeTab === 'inspector' ? (
          <>
            {!inspectedUsername ? (
              <div className="sp-card" style={{ color: 'var(--fg-muted)', fontSize: 12.5 }}>
                点击顶栏标题处的发帖人、登录账号，或对话中的任意用户名，即可在此查看成员档案与历史主题。
              </div>
            ) : loadingProfile ? (
              <div style={{ padding: 24, textAlign: 'center' }}>
                <span className="v2-spinner" />
              </div>
            ) : inspectedProfile ? (
              <>
                <div className="sp-card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <span className="title-avatar-dot is-accent" style={{ width: 34, height: 34, fontSize: 14 }}>
                      {!settings.hideAvatars && inspectedProfile.avatar ? (
                        <img src={inspectedProfile.avatar} alt={inspectedProfile.username} />
                      ) : (
                        inspectedProfile.username.slice(0, 1).toUpperCase()
                      )}
                    </span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--fg-strong)' }}>
                        @{inspectedProfile.username}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--fg-faint)' }}>
                        {inspectedProfile.memberMeta || 'V2EX Member'}
                      </div>
                    </div>
                    <a
                      className="ui-icon-btn"
                      href={`/member/${encodeURIComponent(inspectedProfile.username)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="新标签打开 V2EX 个人主页"
                    >
                      <ExternalLink size={13} />
                    </a>
                  </div>
                  {inspectedProfile.tagline ? (
                    <div style={{ fontSize: 12.5, color: 'var(--fg-muted)', marginBottom: 4 }}>
                      {inspectedProfile.tagline}
                    </div>
                  ) : null}
                  {inspectedProfile.activityRank ? (
                    <div style={{ fontSize: 11.5, color: 'var(--accent-fg)' }}>
                      {inspectedProfile.activityRank}
                    </div>
                  ) : null}
                </div>

                {inspectedProfile.recentTopics.length > 0 ? (
                  <>
                    <div className="sp-card-title" style={{ marginTop: 12 }}>
                      近期创建的主题 ({inspectedProfile.recentTopics.length})
                    </div>
                    {inspectedProfile.recentTopics.slice(0, 10).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        className="sp-list-item"
                        onClick={() => onSelectTopic(t)}
                      >
                        <div className="sp-list-item-title">{t.title}</div>
                        <div className="sp-list-item-meta">
                          {t.nodeTitle} · {t.replyCount} 回复 · {t.timeText}
                        </div>
                      </button>
                    ))}
                  </>
                ) : null}

                {inspectedProfile.recentReplies.length > 0 ? (
                  <>
                    <div className="sp-card-title" style={{ marginTop: 12 }}>
                      近期回复 ({inspectedProfile.recentReplies.length})
                    </div>
                    {inspectedProfile.recentReplies.slice(0, 10).map((r, idx) => (
                      <button
                        key={idx}
                        type="button"
                        className="sp-list-item"
                        onClick={() => {
                          if (r.topicId) {
                            onSelectTopic({
                              id: r.topicId,
                              title: r.topicTitle,
                              url: `/t/${r.topicId}`,
                              nodeSlug: 'all',
                              nodeTitle: 'V2EX',
                              author: '',
                              timeText: r.timeText,
                              replyCount: 0,
                              votes: 0,
                            })
                          }
                        }}
                      >
                        <div className="sp-list-item-title">{r.topicTitle}</div>
                        <div className="sp-list-item-body">{r.contentText}</div>
                      </button>
                    ))}
                  </>
                ) : null}
              </>
            ) : null}
          </>
        ) : null}

        {activeTab === 'settings' ? (
          <>
            <div className="sp-card">
              <div className="sp-card-title">伪装外观与隐私</div>

              <div className="v2-setting-row">
                <div>
                  <div className="v2-setting-label">外观主题</div>
                  <div className="v2-setting-desc">纯灰白浅色 / 深曜石暗色</div>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  {(['system', 'light', 'dark'] as ThemeMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      className={`v2-page-btn${settings.theme === mode ? ' is-current' : ''}`}
                      onClick={() => onUpdateSettings({ theme: mode })}
                    >
                      {mode === 'system' ? '自动' : mode === 'light' ? '浅色' : '深色'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="v2-setting-row">
                <div>
                  <div className="v2-setting-label">防社死图片模式</div>
                  <div className="v2-setting-desc">默认把贴图折叠成 [Image #n] 芯片</div>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  {(['chip', 'blur', 'show'] as ImageStealthMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      className={`v2-page-btn${settings.imageMode === mode ? ' is-current' : ''}`}
                      onClick={() => onUpdateSettings({ imageMode: mode })}
                    >
                      {mode === 'chip' ? '折叠' : mode === 'blur' ? '模糊' : '原图'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="v2-setting-row">
                <div>
                  <div className="v2-setting-label">隐藏论坛头像</div>
                  <div className="v2-setting-desc">用极简首字母标识替换所有用户头像</div>
                </div>
                <button
                  type="button"
                  className={`v2-switch${settings.hideAvatars ? ' is-on' : ''}`}
                  onClick={() => onUpdateSettings({ hideAvatars: !settings.hideAvatars })}
                />
              </div>

              <div className="v2-setting-row">
                <div>
                  <div className="v2-setting-label">指标 AI 化伪装</div>
                  <div className="v2-setting-desc">将点击数与铜币余额显示为 tokens / credits</div>
                </div>
                <button
                  type="button"
                  className={`v2-switch${settings.showFakeMetrics ? ' is-on' : ''}`}
                  onClick={() => onUpdateSettings({ showFakeMetrics: !settings.showFakeMetrics })}
                />
              </div>

              <div className="v2-setting-row">
                <div>
                  <div className="v2-setting-label">同步浏览器地址栏 URL</div>
                  <div className="v2-setting-desc">点帖子时同步 /t/ID，刷新仍停留当前帖</div>
                </div>
                <button
                  type="button"
                  className={`v2-switch${settings.syncUrl ? ' is-on' : ''}`}
                  onClick={() => onUpdateSettings({ syncUrl: !settings.syncUrl })}
                />
              </div>

              <div className="v2-setting-row">
                <div>
                  <div className="v2-setting-label">回帖发送快捷键</div>
                  <div className="v2-setting-desc">默认 ⌘/Ctrl+Enter 防回车误发</div>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    type="button"
                    className={`v2-page-btn${settings.replyShortcut === 'mod-enter' ? ' is-current' : ''}`}
                    onClick={() => onUpdateSettings({ replyShortcut: 'mod-enter' })}
                  >
                    ⌘↵
                  </button>
                  <button
                    type="button"
                    className={`v2-page-btn${settings.replyShortcut === 'enter' ? ' is-current' : ''}`}
                    onClick={() => onUpdateSettings({ replyShortcut: 'enter' })}
                  >
                    ↵
                  </button>
                </div>
              </div>
            </div>

            <div className="sp-card">
              <div className="sp-card-title">浏览器标签页伪装标题</div>
              <input
                className="v2-input"
                value={settings.tabTitle}
                placeholder="Workbuddy"
                onChange={(e) => onUpdateSettings({ tabTitle: e.target.value })}
              />
              <div style={{ marginTop: 8, fontSize: 11.5, color: 'var(--fg-faint)' }}>
                快捷键：<code>Alt + B</code> 切换老板键 · <code>Alt + V</code> 切回/恢复原版 V2EX
              </div>
            </div>
          </>
        ) : null}
      </div>
    </aside>
  )
}
