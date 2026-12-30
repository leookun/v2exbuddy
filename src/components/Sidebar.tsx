import {
  Bell,
  ChevronRight,
  Compass,
  ExternalLink,
  EyeOff,
  Gift,
  Moon,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { prefetchTopic } from '../parser/v2exClient'
import { BOSS_SESSIONS } from '../shared/bossData'
import {
  PRIMARY_CHANNELS,
  type CurrentUser,
  type ExtensionSettings,
  type TabItem,
  type TopicSummary,
} from '../shared/types'

interface SidebarProps {
  topics: TopicSummary[]
  secondaryTabs: TabItem[]
  activeChannelHref: string
  activeChannelLabel: string
  selectedTopicId: string | null
  loadingList: boolean
  hasNextPage: boolean
  loadingMore: boolean
  user: CurrentUser
  settings: ExtensionSettings
  bossMode: boolean
  bossSessionId: string
  resolvedTheme: 'light' | 'dark'
  redeemingMission: boolean
  onSelectTopic: (topic: TopicSummary) => void
  onSelectBossSession: (id: string) => void
  onNewChat: () => void
  onSelectChannel: (href: string, label: string) => void
  onRefresh: () => void
  onLoadMore: () => void
  onTogglePin: (topic: TopicSummary) => void
  onOpenSideTab: (tab: 'nodes' | 'inbox' | 'settings') => void
  onRedeemMission: () => void
  onToggleTheme: () => void
  onRestoreOriginal: () => void
  onToggleBoss: () => void
}

interface TopicGroup {
  id: string
  label: string
  items: TopicSummary[]
}

function HorizontalScrollStrip({
  className,
  role,
  ariaLabel,
  style,
  children,
}: {
  className: string
  role?: string
  ariaLabel?: string
  style?: React.CSSProperties
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const dragState = useRef<{ active: boolean; startX: number; startLeft: number; moved: boolean }>({
    active: false,
    startX: 0,
    startLeft: 0,
    moved: false,
  })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return
      // Convert vertical mouse-wheel scrolling to horizontal scrolling
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault()
        el.scrollLeft += e.deltaY
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  return (
    <div
      ref={ref}
      className={className}
      role={role}
      aria-label={ariaLabel}
      style={style}
      onMouseDown={(e) => {
        if (e.button !== 0 || !ref.current) return
        dragState.current = {
          active: true,
          startX: e.clientX,
          startLeft: ref.current.scrollLeft,
          moved: false,
        }
        const onMove = (ev: MouseEvent) => {
          if (!dragState.current.active || !ref.current) return
          const dx = ev.clientX - dragState.current.startX
          if (Math.abs(dx) > 4) dragState.current.moved = true
          if (dragState.current.moved) {
            ref.current.scrollLeft = dragState.current.startLeft - dx
          }
        }
        const onUp = () => {
          dragState.current.active = false
          window.removeEventListener('mousemove', onMove)
          window.removeEventListener('mouseup', onUp)
        }
        window.addEventListener('mousemove', onMove)
        window.addEventListener('mouseup', onUp)
      }}
      onClickCapture={(e) => {
        if (dragState.current.moved) {
          e.preventDefault()
          e.stopPropagation()
          dragState.current.moved = false
        }
      }}
    >
      {children}
    </div>
  )
}

export function Sidebar({
  topics,
  secondaryTabs,
  activeChannelHref,
  activeChannelLabel,
  selectedTopicId,
  loadingList,
  hasNextPage,
  loadingMore,
  user,
  settings,
  bossMode,
  bossSessionId,
  resolvedTheme,
  redeemingMission,
  onSelectTopic,
  onSelectBossSession,
  onNewChat,
  onSelectChannel,
  onRefresh,
  onLoadMore,
  onTogglePin,
  onOpenSideTab,
  onRedeemMission,
  onToggleTheme,
  onRestoreOriginal,
  onToggleBoss,
}: SidebarProps) {
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const hoverTimerRef = useRef<number | null>(null)

  const pinnedSet = useMemo(() => new Set(settings.pinnedTopicIds), [settings.pinnedTopicIds])
  const q = query.trim().toLowerCase()

  const groups = useMemo<TopicGroup[]>(() => {
    const pinnedList: TopicSummary[] = []
    for (const id of settings.pinnedTopicIds) {
      const fresh = topics.find((t) => t.id === id)
      const cached = settings.pinnedTopics[id]
      const item = fresh ?? cached
      if (item && (!q || item.title.toLowerCase().includes(q) || item.nodeTitle.toLowerCase().includes(q) || item.author.toLowerCase().includes(q))) {
        pinnedList.push(item)
      }
    }

    const filtered = topics.filter(
      (t) =>
        !pinnedSet.has(t.id) &&
        (!q ||
          t.title.toLowerCase().includes(q) ||
          t.nodeTitle.toLowerCase().includes(q) ||
          t.author.toLowerCase().includes(q)),
    )

    const hot = filtered.filter((t) => t.replyCount >= 20)
    const rest = filtered.filter((t) => t.replyCount < 20)

    const out: TopicGroup[] = []
    if (pinnedList.length > 0) out.push({ id: 'pinned', label: '已置顶', items: pinnedList })
    if (hot.length > 0) out.push({ id: 'hot', label: '深度讨论', items: hot })
    if (rest.length > 0) out.push({ id: 'latest', label: '最近会话', items: rest })
    return out
  }, [topics, settings.pinnedTopicIds, settings.pinnedTopics, pinnedSet, q])

  const bossGroups = useMemo(() => {
    const byGroup = new Map<string, typeof BOSS_SESSIONS>()
    for (const s of BOSS_SESSIONS) {
      if (q && !s.title.toLowerCase().includes(q)) continue
      const arr = byGroup.get(s.group) ?? []
      arr.push(s)
      byGroup.set(s.group, arr)
    }
    return Array.from(byGroup.entries())
  }, [q])

  const toggleGroup = (id: string) => {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const warmTopic = (id: string) => {
    if (id === selectedTopicId) return
    if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current)
    hoverTimerRef.current = window.setTimeout(() => {
      prefetchTopic(id)
    }, 70)
  }

  const cancelWarm = () => {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
  }

  return (
    <nav className="sb" aria-label="会话列表">
      <div className="sb-top">
        <div
          className="sb-brand"
          title="双击快速切换老板键 (Alt+B)"
          onDoubleClick={onToggleBoss}
        >
          <span className="sb-brand-name">Workbuddy</span>
        </div>
        {!bossMode ? (
          <button
            type="button"
            className="ui-icon-btn"
            title="刷新当前频道帖子"
            onClick={onRefresh}
          >
            <RefreshCw size={13} style={loadingList ? { animation: 'v2-spin 0.8s linear infinite' } : undefined} />
          </button>
        ) : null}
      </div>

      <div className="sb-new-wrap">
        <button type="button" className="sb-new" onClick={onNewChat}>
          <Plus size={15} />
          <span>{bossMode ? '新对话' : '新对话 / 概览'}</span>
          <span className="sb-new-shortcut">Alt+B</span>
        </button>
      </div>

      {searching ? (
        <div className="sb-search">
          <Search size={14} />
          <input
            autoFocus
            value={query}
            placeholder={bossMode ? '搜索对话' : '过滤帖子、作者或节点…'}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setQuery('')
                setSearching(false)
              }
            }}
          />
          <button
            type="button"
            className="ui-icon-btn is-sm"
            onClick={() => {
              setQuery('')
              setSearching(false)
            }}
          >
            <X size={13} />
          </button>
        </div>
      ) : (
        <button type="button" className="sb-nav" onClick={() => setSearching(true)}>
          <Search size={14} />
          <span>搜索</span>
        </button>
      )}

      {!bossMode ? (
        <>
          <button type="button" className="sb-nav" onClick={() => onOpenSideTab('nodes')}>
            <Compass size={14} />
            <span>节点与工作区</span>
            <span className="sb-nav-badge">{activeChannelLabel}</span>
          </button>
          <button type="button" className="sb-nav" onClick={() => onOpenSideTab('inbox')}>
            <Bell size={14} />
            <span>消息提醒</span>
            {user.unreadCount > 0 ? (
              <span className="sb-nav-badge is-mint">{user.unreadCount}</span>
            ) : null}
          </button>
          {user.loggedIn && user.dailyMissionAvailable ? (
            <button
              type="button"
              className="sb-nav"
              disabled={redeemingMission}
              onClick={onRedeemMission}
            >
              <Gift size={14} />
              <span>{redeemingMission ? '正在领取…' : '每日签到'}</span>
              <span className="sb-nav-badge is-mint">可领</span>
            </button>
          ) : null}

          {/* Primary V2EX Tabs disguised as sleek minimal channel pills */}
          <HorizontalScrollStrip className="sb-channels" role="tablist" ariaLabel="频道切换">
            {PRIMARY_CHANNELS.map((ch) => {
              const active = activeChannelHref === ch.href
              return (
                <button
                  key={ch.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`sb-ch-pill${active ? ' is-active' : ''}`}
                  title={`${ch.label} (${ch.href})`}
                  onClick={(e) => {
                    e.currentTarget.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' })
                    onSelectChannel(ch.href, ch.label)
                  }}
                >
                  {ch.label}
                </button>
              )
            })}
          </HorizontalScrollStrip>

          {secondaryTabs.length > 0 ? (
            <HorizontalScrollStrip className="sb-channels" style={{ paddingTop: 0 }}>
              {secondaryTabs.slice(0, 12).map((sub) => {
                const active = activeChannelHref === sub.href
                return (
                  <button
                    key={sub.href}
                    type="button"
                    className={`sb-ch-pill${active ? ' is-active' : ''}`}
                    onClick={(e) => {
                      e.currentTarget.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' })
                      onSelectChannel(sub.href, sub.label)
                    }}
                  >
                    {sub.label}
                  </button>
                )
              })}
            </HorizontalScrollStrip>
          ) : null}
        </>
      ) : null}

      <div className="sb-heading">
        <span>{q ? `“${query.trim()}”的筛选结果` : bossMode ? '对话' : `对话 · ${activeChannelLabel}`}</span>
        {!bossMode && topics.length > 0 ? <span>{topics.length}</span> : null}
      </div>

      <div className="sb-list-area">
        {bossMode ? (
          bossGroups.map(([groupLabel, items]) => {
            const isShut = Boolean(collapsed[`boss:${groupLabel}`])
            return (
              <div key={groupLabel}>
                <button
                  type="button"
                  className="sb-group-head"
                  onClick={() => toggleGroup(`boss:${groupLabel}`)}
                >
                  <ChevronRight size={13} className={`sb-chevron${isShut ? '' : ' is-open'}`} />
                  <span>{groupLabel}</span>
                  <span className="sb-group-count">{items.length}</span>
                </button>
                {!isShut
                  ? items.map((s) => (
                      <div
                        key={s.id}
                        className={`sb-row${s.id === bossSessionId ? ' is-selected' : ''}`}
                        onClick={() => onSelectBossSession(s.id)}
                      >
                        <span className="sb-row-dot" />
                        <span className="sb-row-title">{s.title}</span>
                        <span className="sb-row-meta">{s.updatedText}</span>
                      </div>
                    ))
                  : null}
              </div>
            )
          })
        ) : loadingList && topics.length === 0 ? (
          <div className="sb-empty">
            <span className="v2-spinner" />
          </div>
        ) : groups.length === 0 ? (
          <div className="sb-empty">{q ? '没有匹配的帖子' : '当前频道暂无帖子'}</div>
        ) : (
          <>
            {groups.map((g) => {
              const isShut = Boolean(collapsed[g.id])
              return (
                <div key={g.id}>
                  <button type="button" className="sb-group-head" onClick={() => toggleGroup(g.id)}>
                    <ChevronRight size={13} className={`sb-chevron${isShut ? '' : ' is-open'}`} />
                    <span>{g.label}</span>
                    <span className="sb-group-count">{g.items.length}</span>
                  </button>
                  {!isShut
                    ? g.items.map((topic) => {
                        const isSelected = topic.id === selectedTopicId
                        const isPinned = pinnedSet.has(topic.id)
                        const prevRead = settings.readReplies[topic.id]
                        const isRead = prevRead !== undefined && !isSelected
                        const hasNew = prevRead !== undefined && topic.replyCount > prevRead

                        return (
                          <div
                            key={topic.id}
                            className={`sb-row${isSelected ? ' is-selected' : ''}${isRead ? ' is-read' : ''}`}
                            title={`${topic.title}\n@${topic.author} · ${topic.nodeTitle} · ${topic.replyCount} 回复 · ${topic.timeText}`}
                            onClick={() => onSelectTopic(topic)}
                            onMouseEnter={() => warmTopic(topic.id)}
                            onMouseLeave={cancelWarm}
                          >
                            <span className="sb-row-dot">
                              {isPinned ? (
                                <Pin size={10} className="sb-pin-dot" />
                              ) : hasNew ? (
                                <span className="sb-live-dot" title={`新增 ${topic.replyCount - prevRead} 条回复`} />
                              ) : null}
                            </span>
                            <span className="sb-row-title">{topic.title}</span>
                            <span className="sb-row-meta">
                              {topic.replyCount > 0 ? topic.replyCount : topic.timeText.replace(/\s*ago$/i, '') || '0'}
                            </span>
                            <span
                              className="sb-row-actions"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                className="ui-icon-btn is-sm"
                                title={isPinned ? '取消置顶' : '置顶对话'}
                                onClick={() => onTogglePin(topic)}
                              >
                                {isPinned ? <PinOff size={11} /> : <Pin size={11} />}
                              </button>
                              <a
                                className="ui-icon-btn is-sm"
                                href={topic.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="新标签打开 V2EX 原帖"
                              >
                                <ExternalLink size={11} />
                              </a>
                            </span>
                          </div>
                        )
                      })
                    : null}
                </div>
              )
            })}
            {hasNextPage ? (
              <button
                type="button"
                className="sb-more-btn"
                disabled={loadingMore}
                onClick={onLoadMore}
              >
                {loadingMore ? (
                  <>
                    <span className="v2-spinner" />
                    <span>加载下一页…</span>
                  </>
                ) : (
                  <span>加载更多帖子</span>
                )}
              </button>
            ) : null}
          </>
        )}
      </div>

      <div className="sb-foot">
        <button
          type="button"
          className="sb-foot-btn"
          title="临时恢复原版 V2EX 页面 (Alt+V)"
          onClick={onRestoreOriginal}
        >
          <EyeOff size={13} />
          <span>切回原版 V2EX</span>
        </button>
        <button
          type="button"
          className="ui-icon-btn"
          title={resolvedTheme === 'dark' ? '切换浅色主题' : '切换深色主题'}
          onClick={onToggleTheme}
        >
          {resolvedTheme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
        </button>
        <button
          type="button"
          className="ui-icon-btn"
          title="伪装与阅读设置"
          onClick={() => onOpenSideTab('settings')}
        >
          <Settings size={14} />
        </button>
      </div>
    </nav>
  )
}
