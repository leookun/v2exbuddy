import { PanelLeft, PanelRight } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  fetchChannelList,
  fetchMemberProfile,
  fetchNotifications,
  fetchTopicDetail,
  getCachedTopic,
  redeemDailyMission,
  seedListCache,
  seedTopicCache,
  setUserUpdateListener,
  submitReply,
  thankReply,
  thankTopic,
  toggleTopicFavorite,
} from '../parser/v2exClient'
import { parseCurrentUser, parseTopicDetail, parseTopicList } from '../parser/v2exParser'
import { BOSS_SESSIONS } from '../shared/bossData'
import { resolveTheme, saveSettings } from '../shared/storage'
import {
  PRIMARY_CHANNELS,
  type CurrentUser,
  type ExtensionSettings,
  type MemberProfile,
  type NotificationItem,
  type TabItem,
  type TopicDetail,
  type TopicSummary,
} from '../shared/types'
import { BossChatView } from './BossChatView'
import { Sidebar } from './Sidebar'
import { SidePanel, type SidePanelTab } from './SidePanel'
import { TitleBar } from './TitleBar'
import { TopicChatView } from './TopicChatView'
import { WelcomeView } from './WelcomeView'

interface AppProps {
  settings: ExtensionSettings
  bossMode: boolean
  onSettingsChange: (next: ExtensionSettings) => void
  onToggleBoss: () => void
  onDisableDisguise: () => void
}

function initialRouteInfo(): {
  kind: 'topic' | 'list'
  topicId?: string
  page: number
  channelHref: string
  channelLabel: string
} {
  const path = window.location.pathname
  const params = new URLSearchParams(window.location.search)
  const page = Number(params.get('p') || '1') || 1

  const topicMatch = path.match(/^\/t\/(\d+)/)
  if (topicMatch) {
    return {
      kind: 'topic',
      topicId: topicMatch[1],
      page,
      channelHref: '/?tab=hot',
      channelLabel: '最热',
    }
  }

  const nodeMatch = path.match(/^\/go\/([^/?#]+)/)
  if (nodeMatch) {
    return {
      kind: 'list',
      page,
      channelHref: `/go/${nodeMatch[1]}`,
      channelLabel: nodeMatch[1],
    }
  }

  if (path === '/recent') {
    return {
      kind: 'list',
      page,
      channelHref: '/recent',
      channelLabel: '最近',
    }
  }

  const tab = params.get('tab')
  const matched = PRIMARY_CHANNELS.find((c) => c.id === tab)
  if (matched) {
    return {
      kind: 'list',
      page,
      channelHref: matched.href,
      channelLabel: matched.label,
    }
  }

  return {
    kind: 'list',
    page,
    channelHref: '/?tab=tech',
    channelLabel: '全部',
  }
}

export function App({
  settings,
  bossMode,
  onSettingsChange,
  onToggleBoss,
  onDisableDisguise,
}: AppProps) {
  const initialRoute = useMemo(() => initialRouteInfo(), [])

  // Parse initial host DOM synchronously so first paint has zero loading flash!
  const initialDomData = useMemo(() => {
    const user = parseCurrentUser(document)
    if (initialRoute.kind === 'topic' && initialRoute.topicId) {
      const detail = parseTopicDetail(document, initialRoute.topicId)
      seedTopicCache(detail)
      return {
        user,
        initialTopic: detail,
        initialList: null,
      }
    }
    const list = parseTopicList(document)
    if (list.topics.length > 0) {
      seedListCache(initialRoute.channelHref, list)
    }
    return {
      user,
      initialTopic: null,
      initialList: list,
    }
  }, [initialRoute])

  const [user, setUser] = useState<CurrentUser>(initialDomData.user)
  const [topics, setTopics] = useState<TopicSummary[]>(initialDomData.initialList?.topics ?? [])
  const [secondaryTabs, setSecondaryTabs] = useState<TabItem[]>(initialDomData.initialList?.secondaryTabs ?? [])
  const [activeChannelHref, setActiveChannelHref] = useState<string>(
    initialDomData.initialList?.tabs.find((t) => t.current)?.href || initialRoute.channelHref,
  )
  const [activeChannelLabel, setActiveChannelLabel] = useState<string>(
    initialDomData.initialList?.activeTabLabel || initialRoute.channelLabel,
  )
  const [nextPageUrl, setNextPageUrl] = useState<string | undefined>(initialDomData.initialList?.nextPageUrl)
  const [loadingList, setLoadingList] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)

  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(initialRoute.topicId ?? null)
  const [activeTopic, setActiveTopic] = useState<TopicDetail | null>(initialDomData.initialTopic)
  const [loadingTopic, setLoadingTopic] = useState(false)
  const [topicError, setTopicError] = useState<string | null>(null)

  const [bossSessionId, setBossSessionId] = useState<string>(BOSS_SESSIONS[0].id)

  const [sidePanelOpen, setSidePanelOpen] = useState(false)
  const [sidePanelTab, setSidePanelTab] = useState<SidePanelTab>('nodes')
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [loadingNotifications, setLoadingNotifications] = useState(false)
  const [inspectedUsername, setInspectedUsername] = useState<string | null>(null)
  const [inspectedProfile, setInspectedProfile] = useState<MemberProfile | null>(null)
  const [loadingProfile, setLoadingProfile] = useState(false)
  const [redeemingMission, setRedeemingMission] = useState(false)

  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimerRef = useRef<number | null>(null)

  // Resizing state
  const [resizing, setResizing] = useState(false)
  const [sideW, setSideW] = useState(settings.sidebarWidth)
  const [panelW, setPanelW] = useState(settings.sidePanelWidth)

  useEffect(() => {
    setSideW(settings.sidebarWidth)
    setPanelW(settings.sidePanelWidth)
  }, [settings.sidebarWidth, settings.sidePanelWidth])

  // Subscribe to user info updates from any fetched page
  useEffect(() => {
    setUserUpdateListener((u) => setUser(u))
    return () => setUserUpdateListener(null)
  }, [])

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400)
  }, [])

  const patchSettings = useCallback(
    async (patch: Partial<ExtensionSettings>) => {
      const next = await saveSettings(patch)
      onSettingsChange(next)
    },
    [onSettingsChange],
  )

  const loadChannel = useCallback(
    async (href: string, label: string, force = false) => {
      setActiveChannelHref(href)
      setActiveChannelLabel(label)
      setLoadingList(true)
      try {
        const nodeMatch = href.match(/^\/go\/([^/?#]+)/)
        const result = await fetchChannelList(href, {
          force,
          fallbackNode: nodeMatch ? { slug: nodeMatch[1], title: label } : undefined,
        })
        setTopics(result.topics)
        if (result.secondaryTabs.length > 0) setSecondaryTabs(result.secondaryTabs)
        if (result.activeTabLabel) setActiveChannelLabel(result.activeTabLabel)
        setNextPageUrl(result.nextPageUrl)
      } catch (err) {
        showToast(`加载频道失败：${(err as Error).message}`)
      } finally {
        setLoadingList(false)
      }
    },
    [showToast],
  )

  // If user landed directly on a topic page or empty DOM, populate left topic list in background
  useEffect(() => {
    if (topics.length === 0) {
      const fallbackHref = initialDomData.initialTopic
        ? `/go/${initialDomData.initialTopic.nodeSlug}`
        : '/?tab=hot'
      const fallbackLabel = initialDomData.initialTopic?.nodeTitle || '最热'
      void loadChannel(fallbackHref, fallbackLabel)
    }
    // Only on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const openTopicById = useCallback(
    async (topicId: string, page = 1, force = false) => {
      setSelectedTopicId(topicId)
      setTopicError(null)
      if (settings.syncUrl) {
        const nextUrl = page > 1 ? `/t/${topicId}?p=${page}` : `/t/${topicId}`
        if (window.location.pathname + window.location.search !== nextUrl) {
          window.history.pushState({ v2dbTopicId: topicId, page }, '', nextUrl)
        }
      }

      const cached = !force ? getCachedTopic(topicId, page) : undefined
      if (cached) {
        setActiveTopic(cached)
      } else {
        setLoadingTopic(true)
      }

      try {
        const detail = await fetchTopicDetail(topicId, page, { force })
        setActiveTopic(detail)
        // Mark read reply count locally
        if (settings.readReplies[topicId] !== detail.replyCount) {
          void patchSettings({
            readReplies: {
              ...settings.readReplies,
              [topicId]: detail.replyCount,
            },
          })
        }
      } catch (err) {
        setTopicError((err as Error).message)
      } finally {
        setLoadingTopic(false)
      }
    },
    [settings.syncUrl, settings.readReplies, patchSettings],
  )

  // Browser back/forward button support
  useEffect(() => {
    const onPopState = () => {
      const m = window.location.pathname.match(/^\/t\/(\d+)/)
      if (m) {
        const p = Number(new URLSearchParams(window.location.search).get('p') || '1') || 1
        void openTopicById(m[1], p)
      } else {
        setSelectedTopicId(null)
        setActiveTopic(null)
      }
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [openTopicById])

  // Escape key closes lightbox
  useEffect(() => {
    if (!lightboxSrc) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxSrc(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightboxSrc])

  const handleSelectTopic = useCallback(
    (topic: TopicSummary) => {
      void openTopicById(topic.id, 1)
    },
    [openTopicById],
  )

  const handleLoadMore = async () => {
    if (!nextPageUrl || loadingMore) return
    setLoadingMore(true)
    try {
      const res = await fetchChannelList(nextPageUrl, { force: true })
      setTopics((prev) => {
        const seen = new Set(prev.map((t) => t.id))
        return [...prev, ...res.topics.filter((t) => !seen.has(t.id))]
      })
      setNextPageUrl(res.nextPageUrl)
    } catch (err) {
      showToast(`加载更多失败：${(err as Error).message}`)
    } finally {
      setLoadingMore(false)
    }
  }

  const handleTogglePin = (topic: TopicSummary) => {
    const exists = settings.pinnedTopicIds.includes(topic.id)
    const pinnedTopicIds = exists
      ? settings.pinnedTopicIds.filter((id) => id !== topic.id)
      : [topic.id, ...settings.pinnedTopicIds]
    const pinnedTopics = { ...settings.pinnedTopics }
    if (exists) delete pinnedTopics[topic.id]
    else pinnedTopics[topic.id] = topic
    void patchSettings({ pinnedTopicIds, pinnedTopics })
    showToast(exists ? '已取消置顶' : '已置顶到会话顶部')
  }

  const handleInspectUser = useCallback(
    async (username: string) => {
      setSidePanelOpen(true)
      setSidePanelTab('inspector')
      setInspectedUsername(username)
      setLoadingProfile(true)
      try {
        const profile = await fetchMemberProfile(username)
        setInspectedProfile(profile)
      } catch (err) {
        showToast(`获取 @${username} 档案失败：${(err as Error).message}`)
      } finally {
        setLoadingProfile(false)
      }
    },
    [showToast],
  )

  const handleOpenInbox = useCallback(async () => {
    setSidePanelOpen(true)
    setSidePanelTab('inbox')
    if (!user.loggedIn) return
    setLoadingNotifications(true)
    try {
      const list = await fetchNotifications()
      setNotifications(list)
    } catch (err) {
      showToast(`加载提醒失败：${(err as Error).message}`)
    } finally {
      setLoadingNotifications(false)
    }
  }, [user.loggedIn, showToast])

  const handleRedeemMission = async () => {
    if (redeemingMission) return
    setRedeemingMission(true)
    try {
      const res = await redeemDailyMission()
      showToast(res.message)
      if (res.user) setUser(res.user)
    } catch (err) {
      showToast(`签到失败：${(err as Error).message}`)
    } finally {
      setRedeemingMission(false)
    }
  }

  const handleSendReply = async (content: string) => {
    if (!activeTopic?.once) {
      showToast('缺少回复凭证 once，请刷新当前帖子重试')
      return
    }
    try {
      const updated = await submitReply(activeTopic.id, content, activeTopic.once)
      setActiveTopic(updated)
      showToast('回复已发布到 V2EX')
    } catch (err) {
      showToast(`回复失败：${(err as Error).message}`)
      throw err
    }
  }

  const handleThankReply = async (replyId: string) => {
    if (!activeTopic?.once) {
      showToast('缺少凭证，请刷新帖子重试')
      return
    }
    try {
      const ok = await thankReply(replyId, activeTopic.once)
      if (ok) {
        setActiveTopic((prev) =>
          prev
            ? {
                ...prev,
                replies: prev.replies.map((r) =>
                  r.id === replyId ? { ...r, thanked: true, thanks: r.thanks + 1 } : r,
                ),
              }
            : prev,
        )
        showToast('已向楼友发送感谢')
      } else {
        showToast('感谢请求未成功')
      }
    } catch (err) {
      showToast(`感谢失败：${(err as Error).message}`)
    }
  }

  const handleThankTopic = async () => {
    if (!activeTopic?.once) return
    try {
      const ok = await thankTopic(activeTopic.id, activeTopic.once)
      if (ok) {
        setActiveTopic((prev) => (prev ? { ...prev, thanked: true } : prev))
        showToast('已感谢主题发布者')
      }
    } catch (err) {
      showToast(`感谢失败：${(err as Error).message}`)
    }
  }

  const handleToggleFavorite = async () => {
    if (!activeTopic?.favoriteUrl) return
    try {
      const updated = await toggleTopicFavorite(activeTopic.favoriteUrl, activeTopic.id)
      setActiveTopic(updated)
      showToast(updated.favorited ? '已加入 V2EX 主题收藏' : '已取消主题收藏')
    } catch (err) {
      showToast(`收藏操作失败：${(err as Error).message}`)
    }
  }

  const handleQuickJump = (input: string) => {
    const tMatch = input.match(/^(?:https?:\/\/[^/]+)?\/?t\/(\d+)/) ?? input.match(/^(\d{5,9})$/)
    if (tMatch) {
      void openTopicById(tMatch[1], 1)
      return
    }
    const nMatch = input.match(/^\/?go\/([A-Za-z0-9_-]+)$/)
    if (nMatch) {
      void loadChannel(`/go/${nMatch[1]}`, nMatch[1])
      return
    }
    const hit = topics.find((t) => t.title.toLowerCase().includes(input.toLowerCase()))
    if (hit) {
      handleSelectTopic(hit)
      return
    }
    window.open(`https://www.google.com/search?q=site:v2ex.com/t+${encodeURIComponent(input)}`, '_blank', 'noopener,noreferrer')
  }

  const startResize = (which: 'sidebar' | 'panel', startX: number) => {
    setResizing(true)
    const initW = which === 'sidebar' ? sideW : panelW
    let latest = initW

    const onMove = (e: PointerEvent) => {
      if (which === 'sidebar') {
        latest = Math.round(Math.min(440, Math.max(210, initW + (e.clientX - startX))))
        setSideW(latest)
      } else {
        latest = Math.round(Math.min(560, Math.max(280, initW - (e.clientX - startX))))
        setPanelW(latest)
      }
    }
    const onUp = () => {
      setResizing(false)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      void patchSettings(which === 'sidebar' ? { sidebarWidth: latest } : { sidePanelWidth: latest })
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const resolvedTheme = resolveTheme(settings.theme)
  const bossSession = BOSS_SESSIONS.find((s) => s.id === bossSessionId) ?? BOSS_SESSIONS[0]

  const shellClass = [
    'shell',
    settings.sidebarOpen ? '' : 'is-sidebar-collapsed',
    sidePanelOpen ? 'is-files-open' : '',
    resizing ? 'is-resizing' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="v2db-app" data-theme={resolvedTheme}>
      <div className={shellClass}>
        {/* Corner Toggle Buttons (anchored at 12px just like DataBuddy) */}
        <span className="shell-corner-toggle is-left">
          <button
            type="button"
            className="ui-icon-btn"
            title={settings.sidebarOpen ? '隐藏侧边栏' : '显示侧边栏'}
            onClick={() => void patchSettings({ sidebarOpen: !settings.sidebarOpen })}
          >
            <PanelLeft size={15} />
          </button>
        </span>

        <span className="shell-corner-toggle is-right">
          <button
            type="button"
            className={`ui-icon-btn${sidePanelOpen ? ' is-active' : ''}`}
            title={sidePanelOpen ? '隐藏右侧面板' : '显示节点 / 提醒 / 档案面板'}
            onClick={() => setSidePanelOpen((o) => !o)}
          >
            <PanelRight size={15} />
          </button>
        </span>

        {/* Left Sidebar: V2EX Topics as AI Conversations */}
        <div
          className={`shell-side${settings.sidebarOpen ? '' : ' is-collapsed'}`}
          style={{ width: settings.sidebarOpen ? sideW : 0, '--pane-w': `${sideW}px` } as CSSProperties}
        >
          <div className="shell-side-inner">
            <Sidebar
              topics={topics}
              secondaryTabs={secondaryTabs}
              activeChannelHref={activeChannelHref}
              activeChannelLabel={activeChannelLabel}
              selectedTopicId={selectedTopicId}
              loadingList={loadingList}
              hasNextPage={Boolean(nextPageUrl)}
              loadingMore={loadingMore}
              user={user}
              settings={settings}
              bossMode={bossMode}
              bossSessionId={bossSessionId}
              resolvedTheme={resolvedTheme}
              redeemingMission={redeemingMission}
              onSelectTopic={handleSelectTopic}
              onSelectBossSession={(id) => setBossSessionId(id)}
              onNewChat={() => {
                setSelectedTopicId(null)
                setActiveTopic(null)
              }}
              onSelectChannel={(href, label) => void loadChannel(href, label)}
              onRefresh={() => void loadChannel(activeChannelHref, activeChannelLabel, true)}
              onLoadMore={() => void handleLoadMore()}
              onTogglePin={handleTogglePin}
              onOpenSideTab={(tab) => {
                if (tab === 'inbox') void handleOpenInbox()
                else {
                  setSidePanelOpen(true)
                  setSidePanelTab(tab)
                }
              }}
              onRedeemMission={() => void handleRedeemMission()}
              onToggleTheme={() =>
                void patchSettings({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' })
              }
              onRestoreOriginal={onDisableDisguise}
              onToggleBoss={onToggleBoss}
            />
          </div>
        </div>

        {/* Left Resizer Sash */}
        <div
          className={`shell-sash${settings.sidebarOpen ? '' : ' is-hidden'}`}
          onPointerDown={(e) => {
            e.preventDefault()
            startResize('sidebar', e.clientX)
          }}
          onDoubleClick={() => void patchSettings({ sidebarWidth: 272 })}
        />

        {/* Center Main Area: Minimal TitleBar (User Info) + Chat Detail Area */}
        <main className="shell-main">
          <TitleBar
            user={user}
            activeTopic={activeTopic}
            bossMode={bossMode}
            bossSession={bossSession}
            onInspectUser={(u) => void handleInspectUser(u)}
            onSelectNode={(slug, title) => void loadChannel(`/go/${slug}`, title)}
          />

          {bossMode ? (
            <BossChatView session={bossSession} onToast={showToast} />
          ) : selectedTopicId ? (
            <TopicChatView
              topic={activeTopic}
              loading={loadingTopic}
              error={topicError}
              relatedTopics={topics}
              user={user}
              settings={settings}
              onUpdateSettings={(p) => void patchSettings(p)}
              onSelectTopic={handleSelectTopic}
              onChangePage={(p) => void openTopicById(selectedTopicId, p)}
              onRefreshTopic={() => void openTopicById(selectedTopicId, activeTopic?.page ?? 1, true)}
              onInspectUser={(u) => void handleInspectUser(u)}
              onSelectNode={(slug, title) => void loadChannel(`/go/${slug}`, title)}
              onSendReply={handleSendReply}
              onThankReply={handleThankReply}
              onThankTopic={handleThankTopic}
              onToggleFavorite={handleToggleFavorite}
              onOpenLightbox={(src) => setLightboxSrc(src)}
              onToast={showToast}
            />
          ) : (
            <WelcomeView
              user={user}
              hotTopics={topics}
              modelPersona={settings.modelPersona}
              onSelectTopic={handleSelectTopic}
              onQuickJump={handleQuickJump}
            />
          )}
        </main>

        {/* Right Resizer Sash */}
        <div
          className={`shell-sash${sidePanelOpen ? '' : ' is-hidden'}`}
          onPointerDown={(e) => {
            e.preventDefault()
            startResize('panel', e.clientX)
          }}
          onDoubleClick={() => void patchSettings({ sidePanelWidth: 380 })}
        />

        {/* Right Collapsible Side Panel */}
        <div
          className={`shell-files${sidePanelOpen ? '' : ' is-collapsed'}`}
          style={{ width: sidePanelOpen ? panelW : 0, '--pane-w': `${panelW}px` } as CSSProperties}
        >
          <div className="shell-files-inner">
            <SidePanel
              activeTab={sidePanelTab}
              activeChannelHref={activeChannelHref}
              user={user}
              settings={settings}
              notifications={notifications}
              loadingNotifications={loadingNotifications}
              inspectedUsername={inspectedUsername}
              inspectedProfile={inspectedProfile}
              loadingProfile={loadingProfile}
              onChangeTab={(t) => {
                if (t === 'inbox') void handleOpenInbox()
                else setSidePanelTab(t)
              }}
              onSelectNode={(slug, title) => void loadChannel(`/go/${slug}`, title)}
              onSelectTopic={handleSelectTopic}
              onRefreshNotifications={() => void handleOpenInbox()}
              onUpdateSettings={(p) => void patchSettings(p)}
            />
          </div>
        </div>
      </div>

      {/* Image Lightbox */}
      {lightboxSrc ? (
        <div className="v2-lightbox" onClick={() => setLightboxSrc(null)}>
          <img
            src={lightboxSrc}
            alt="预览图片"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
          />
          <div className="v2-lightbox-bar" onClick={(e) => e.stopPropagation()}>
            <span>按 Esc 或点击空白关闭</span>
            <a href={lightboxSrc} target="_blank" rel="noopener noreferrer">
              在新标签打开原图 ↗
            </a>
          </div>
        </div>
      ) : null}

      {/* Toast */}
      {toast ? <div className="v2-toast">{toast}</div> : null}
    </div>
  )
}
