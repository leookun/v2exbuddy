import {
  ArrowUp,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronDown,
  Copy,
  Cpu,
  ExternalLink,
  Eye,
  EyeOff,
  Filter,
  Heart,
  Image as ImageIcon,
  MessageSquareReply,
  RefreshCw,
  Sparkles,
  Terminal,
  ThumbsUp,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { sanitizeContentHtml } from '../parser/v2exParser'
import {
  MODEL_PERSONAS,
  type CurrentUser,
  type ExtensionSettings,
  type ImageStealthMode,
  type ReplyFilterMode,
  type ReplyItem,
  type TopicDetail,
  type TopicSummary,
} from '../shared/types'
import { BrandAvatar, DiamondIcon } from './Mascot'

interface TopicChatViewProps {
  topic: TopicDetail | null
  loading: boolean
  error: string | null
  relatedTopics: TopicSummary[]
  user: CurrentUser
  settings: ExtensionSettings
  onUpdateSettings: (patch: Partial<ExtensionSettings>) => void
  onSelectTopic: (topic: TopicSummary) => void
  onChangePage: (page: number) => void
  onRefreshTopic: () => void
  onInspectUser: (username: string) => void
  onSelectNode: (slug: string, title: string) => void
  onSendReply: (content: string) => Promise<void>
  onThankReply: (replyId: string) => Promise<void>
  onThankTopic: () => Promise<void>
  onToggleFavorite: () => Promise<void>
  onOpenLightbox: (src: string) => void
  onToast: (msg: string) => void
}

const FILTER_LABELS: Record<ReplyFilterMode, string> = {
  all: '全部回复',
  op: '只看 OP',
  thanks: '仅高赞',
  thread: '对话树',
}

const IMAGE_MODE_LABELS: Record<ImageStealthMode, { label: string; desc: string }> = {
  chip: { label: '图片折叠', desc: '伪装成 [Image #n] 芯片，点击才预览' },
  blur: { label: '模糊微缩', desc: '低对比度高斯模糊，悬浮清晰' },
  show: { label: '正常显示', desc: '直接展示原图，点击放大' },
}

export function TopicChatView({
  topic,
  loading,
  error,
  relatedTopics,
  user,
  settings,
  onUpdateSettings,
  onSelectTopic,
  onChangePage,
  onRefreshTopic,
  onInspectUser,
  onSelectNode,
  onSendReply,
  onThankReply,
  onThankTopic,
  onToggleFavorite,
  onOpenLightbox,
  onToast,
}: TopicChatViewProps) {
  const [filter, setFilter] = useState<ReplyFilterMode>('all')
  const [thinkingOpen, setThinkingOpen] = useState(false)
  const [stepsOpen, setStepsOpen] = useState(false)
  const [contextOpen, setContextOpen] = useState(false)
  const [openMenu, setOpenMenu] = useState<'filter' | 'image' | 'model' | null>(null)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [highlightedReplyId, setHighlightedReplyId] = useState<string | null>(null)
  const [expandedQuotes, setExpandedQuotes] = useState<Record<string, boolean>>({})
  const [scrollPct, setScrollPct] = useState(0)

  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Reset UI toggles when topic changes
  useEffect(() => {
    setFilter('all')
    setThinkingOpen(false)
    setStepsOpen(false)
    setContextOpen(false)
    setOpenMenu(null)
    setHighlightedReplyId(null)
    setExpandedQuotes({})
    if (scrollRef.current) scrollRef.current.scrollTop = 0
    setScrollPct(0)
  }, [topic?.id, topic?.page])

  const handleCopy = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text)
    setCopiedKey(key)
    onToast('已复制到剪贴板')
    window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1500)
  }

  // Unique participants for stats & @mention autocomplete
  const participants = useMemo(() => {
    if (!topic) return []
    const set = new Set<string>([topic.author])
    for (const r of topic.replies) set.add(r.author)
    return Array.from(set)
  }, [topic])

  // Mention suggestion when typing `@xxx` at the end of composer
  const mentionCandidates = useMemo(() => {
    const m = draft.match(/(?:^|\s)@([A-Za-z0-9_-]{0,20})$/)
    if (!m) return []
    const prefix = m[1].toLowerCase()
    return participants.filter((u) => u.toLowerCase().includes(prefix)).slice(0, 6)
  }, [draft, participants])

  // Top thanked replies for AI step summary
  const topThanked = useMemo(() => {
    if (!topic) return []
    return [...topic.replies]
      .filter((r) => r.thanks > 0)
      .sort((a, b) => b.thanks - a.thanks)
      .slice(0, 3)
  }, [topic])

  // Find latest reply by an author before a given floor (for @mention context preview)
  const findMentionedReply = (mentionedUser: string, beforeFloor: number): ReplyItem | undefined => {
    if (!topic) return undefined
    for (let i = topic.replies.length - 1; i >= 0; i--) {
      const r = topic.replies[i]
      if (r.floor < beforeFloor && r.author.toLowerCase() === mentionedUser.toLowerCase()) {
        return r
      }
    }
    return undefined
  }

  const visibleReplies = useMemo(() => {
    if (!topic) return []
    if (filter === 'op') return topic.replies.filter((r) => r.isOp)
    if (filter === 'thanks') return topic.replies.filter((r) => r.thanks > 0).sort((a, b) => b.thanks - a.thanks)
    if (filter === 'thread') {
      // Group replies mentioning previous speakers right next to each other visually by preserving order + marking
      return topic.replies.filter((r) => r.mentions.length > 0 || r.isOp)
    }
    return topic.replies
  }, [topic, filter])

  const opReplyCount = useMemo(
    () => (topic ? topic.replies.filter((r) => r.isOp).length : 0),
    [topic],
  )

  const sanitizedMain = useMemo(
    () => sanitizeContentHtml(topic?.contentHtml ?? '', settings.imageMode),
    [topic?.contentHtml, settings.imageMode],
  )

  const handleContentClick = (e: MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null
    if (!target) return

    const imgTrigger = target.closest<HTMLElement>('[data-v2-img-src]')
    if (imgTrigger) {
      e.preventDefault()
      const src = imgTrigger.getAttribute('data-v2-img-src')
      if (src) onOpenLightbox(src)
      return
    }

    const memberLink = target.closest<HTMLElement>('[data-v2-member]')
    if (memberLink) {
      e.preventDefault()
      const u = memberLink.getAttribute('data-v2-member')
      if (u) onInspectUser(u)
      return
    }

    const topicLink = target.closest<HTMLElement>('[data-v2-topic]')
    if (topicLink) {
      e.preventDefault()
      const tid = topicLink.getAttribute('data-v2-topic')
      if (tid) {
        onSelectTopic({
          id: tid,
          title: `Topic #${tid}`,
          url: `/t/${tid}`,
          nodeSlug: 'all',
          nodeTitle: 'V2EX',
          author: '',
          timeText: '',
          replyCount: 0,
          votes: 0,
        })
      }
      return
    }

    const nodeLink = target.closest<HTMLElement>('[data-v2-node]')
    if (nodeLink) {
      e.preventDefault()
      const slug = nodeLink.getAttribute('data-v2-node')
      if (slug) onSelectNode(slug, slug)
    }
  }

  const jumpToReply = (replyId: string) => {
    setHighlightedReplyId(replyId)
    const root = scrollRef.current
    const el = root?.querySelector<HTMLElement>(`[data-reply-id="${replyId}"]`)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
    window.setTimeout(() => {
      setHighlightedReplyId((cur) => (cur === replyId ? null : cur))
    }, 2400)
  }

  const insertReplyMention = (username: string) => {
    setDraft((prev) => {
      const prefix = prev && !prev.endsWith(' ') && !prev.endsWith('\n') ? `${prev} ` : prev
      return `${prefix}@${username} `
    })
    textareaRef.current?.focus()
  }

  const handleSubmit = async () => {
    const text = draft.trim()
    if (!text || sending || !topic) return
    if (!user.loggedIn || !topic.canReply) {
      onToast('请先登录 V2EX 账号后再发送回复')
      return
    }
    setSending(true)
    try {
      await onSendReply(text)
      setDraft('')
      window.setTimeout(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight
        }
      }, 100)
    } finally {
      setSending(false)
    }
  }

  const displayedModel =
    settings.modelPersona === '真实节点名'
      ? topic?.nodeTitle || 'V2EX'
      : settings.modelPersona

  const followUps = useMemo(() => {
    if (!topic) return []
    return relatedTopics.filter((t) => t.id !== topic.id).slice(0, 3)
  }, [topic, relatedTopics])

  const meterPct = topic
    ? Math.max(
        scrollPct,
        Math.round((topic.page / Math.max(1, topic.totalPages)) * 100),
      )
    : 0
  const ringCircumference = 2 * Math.PI * 6
  const ringDash = `${(ringCircumference * Math.min(100, meterPct)) / 100} ${ringCircumference}`

  if (error && !topic) {
    return (
      <div className="cv-root">
        <div className="cv-start">
          <div style={{ textAlign: 'center', maxWidth: 420 }}>
            <p style={{ color: 'var(--error)', marginBottom: 12 }}>加载帖子失败：{error}</p>
            <button type="button" className="cv-start-chip" onClick={onRefreshTopic}>
              重试加载
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (!topic) {
    return (
      <div className="cv-root">
        <div className="cv-start">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--fg-faint)' }}>
            <span className="v2-spinner" />
            <span>正在拉取对话上下文…</span>
          </div>
        </div>
      </div>
    )
  }

  const fullPlainText = [
    `# ${topic.title}`,
    `OP: @${topic.author} · ${topic.nodeTitle} · ${topic.timeText}`,
    '',
    topic.contentText,
    ...topic.subtles.map((s) => `\n[${s.meta}]\n${s.contentText}`),
    '',
    ...topic.replies.map((r) => `#${r.floor} @${r.author} (${r.timeText}):\n${r.contentText}`),
  ].join('\n')

  return (
    <div
      className="cv-root"
      onClick={() => {
        if (openMenu) setOpenMenu(null)
      }}
    >
      <div
        ref={scrollRef}
        className="cv-feed-scroll"
        onScroll={(e) => {
          const el = e.currentTarget
          const max = el.scrollHeight - el.clientHeight
          setScrollPct(max > 10 ? Math.round((el.scrollTop / max) * 100) : 100)
        }}
      >
        <div className="cv-column" onClick={handleContentClick}>
          {/* Turn 1: OP Topic as UserBubble */}
          <div className="cv-user-row">
            <div className="cv-user-wrap">
              <div className="cv-user">
                <div className="cv-user-op-tag">
                  <span>OP</span>
                  <span>·</span>
                  <button
                    type="button"
                    style={{ color: 'inherit', fontWeight: 600 }}
                    onClick={() => onInspectUser(topic.author)}
                  >
                    @{topic.author}
                  </button>
                  <span>·</span>
                  <span>#{topic.id}</span>
                </div>
                <div className={`cv-user-topic-title${!sanitizedMain.html && topic.subtles.length === 0 ? ' is-only' : ''}`}>
                  {topic.title}
                </div>
                {sanitizedMain.html ? (
                  <div
                    className="cv-md"
                    dangerouslySetInnerHTML={{ __html: sanitizedMain.html }}
                  />
                ) : null}

                {topic.subtles.map((s) => {
                  const subSanitized = sanitizeContentHtml(s.contentHtml, settings.imageMode)
                  return (
                    <div key={s.index} className="cv-user-subtle">
                      <div className="cv-user-subtle-meta">追加说明 · {s.meta}</div>
                      <div
                        className="cv-md"
                        dangerouslySetInnerHTML={{ __html: subSanitized.html }}
                      />
                    </div>
                  )
                })}
              </div>

              <div className="cv-user-toolbar">
                <span className="cv-msg-time" title={topic.timeTitle}>
                  {topic.timeText}
                </span>
                <button
                  type="button"
                  className={`cv-mini-btn${copiedKey === 'op' ? ' is-active' : ''}`}
                  title="复制主楼内容"
                  onClick={() => handleCopy('op', `${topic.title}\n\n${topic.contentText}`)}
                >
                  {copiedKey === 'op' ? <Check size={13} /> : <Copy size={13} />}
                </button>
                {topic.favoriteUrl ? (
                  <button
                    type="button"
                    className={`cv-mini-btn${topic.favorited ? ' is-active' : ''}`}
                    title={topic.favorited ? '取消收藏主题' : '收藏主题'}
                    onClick={() => void onToggleFavorite()}
                  >
                    <Bookmark size={13} />
                    <span>{topic.favorited ? '已收藏' : '收藏'}</span>
                  </button>
                ) : null}
                {user.loggedIn ? (
                  <button
                    type="button"
                    className={`cv-mini-btn${topic.thanked ? ' is-active' : ''}`}
                    title="感谢主题发布者"
                    disabled={topic.thanked}
                    onClick={() => void onThankTopic()}
                  >
                    <Heart size={13} />
                    <span>{topic.thanked ? '已感谢' : '感谢'}</span>
                  </button>
                ) : null}
                <a
                  className="cv-mini-btn"
                  href={topic.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="新标签打开原帖"
                >
                  <ExternalLink size={13} />
                </a>
              </div>
            </div>
          </div>

          {/* Turn 1: DataBuddy Assistant Header + Collapsible Deep Thinking & Tool Steps */}
          <div>
            <div className="cv-assistant-head">
              <BrandAvatar size={26} live={loading || sending} />
              <span className="cv-assistant-name">Workbuddy</span>
              <span className="cv-assistant-sub">
                {loading
                  ? '正在同步最新讨论…'
                  : `已整理 ${topic.replies.length}/${topic.replyCount} 条讨论（第 ${topic.page}/${topic.totalPages} 页）`}
              </span>
              <button
                type="button"
                className="ui-icon-btn"
                style={{ marginLeft: 'auto' }}
                title="刷新当前帖子与最新回复"
                onClick={onRefreshTopic}
              >
                <RefreshCw size={13} style={loading ? { animation: 'v2-spin 0.8s linear infinite' } : undefined} />
              </button>
            </div>

            {/* Deep Thinking Fold */}
            <div>
              <button
                type="button"
                className={`cv-step-header${thinkingOpen ? ' is-expanded' : ''}`}
                onClick={() => setThinkingOpen((o) => !o)}
              >
                <Sparkles size={14} />
                <span className={loading ? 'cv-shimmer' : undefined}>
                  {loading ? '正在检索主题上下文' : `深度思考 · 节点 ${topic.nodeTitle} · ${participants.length} 位参与者`}
                </span>
                <ChevronDown size={13} className="cv-step-chevron" />
              </button>
              {thinkingOpen ? (
                <div className="cv-thinking-body">
                  {[
                    `主题编号：/t/${topic.id}（节点 /go/${topic.nodeSlug}）`,
                    `发起人：@${topic.author}，发布于 ${topic.timeTitle ?? topic.timeText}，累计 ${topic.views.toLocaleString()} 次点击。`,
                    `当前页共加载 ${topic.replies.length} 条回复，独立发言人 ${participants.length} 位，其中 OP 参与互动 ${opReplyCount} 次，含感谢标记的回复 ${topic.replies.filter((r) => r.thanks > 0).length} 条。`,
                    topThanked.length > 0
                      ? `高赞聚焦：#${topThanked[0].floor} @${topThanked[0].author}（♥ ${topThanked[0].thanks}）获得本页最高认同。`
                      : '当前页尚无高赞标记楼层，可按时间顺序浏览全部观点。',
                  ].join('\n')}
                </div>
              ) : null}
            </div>

            {/* Monochrome Tool Steps Fold */}
            <div>
              <button
                type="button"
                className={`cv-step-header${stepsOpen ? ' is-expanded' : ''}`}
                onClick={() => setStepsOpen((o) => !o)}
              >
                <Terminal size={14} />
                <span>
                  已完成 {topThanked.length > 0 ? 3 : 2} 步操作
                  {topThanked.length > 0 ? ` · 提炼出 ${topThanked.length} 条高赞回复` : ''}
                </span>
                <ChevronDown size={13} className="cv-step-chevron" />
              </button>
              {stepsOpen ? (
                <div className="cv-step-body">
                  <div className="cv-tool-row-line">
                    <span>读取节点元数据</span>
                    <span className="cv-tool-row-mono">v2ex://go/{topic.nodeSlug}</span>
                    <span style={{ marginLeft: 'auto', fontSize: 11.5 }}>{topic.views.toLocaleString()} views</span>
                  </div>
                  <div className="cv-tool-row-line">
                    <span>同步讨论分页</span>
                    <span className="cv-tool-row-mono">/t/{topic.id}?p={topic.page}</span>
                    <span style={{ marginLeft: 'auto', fontSize: 11.5 }}>
                      {topic.replies.length} / {topic.replyCount} 条
                    </span>
                  </div>
                  {topThanked.length > 0 ? (
                    <div className="cv-tool-inner">
                      {topThanked.map((r) => (
                        <div
                          key={r.id}
                          style={{ cursor: 'pointer', padding: '4px 0' }}
                          onClick={() => jumpToReply(r.id)}
                        >
                          <strong>
                            #{r.floor} @{r.author}
                          </strong>{' '}
                          (♥ {r.thanks}): {r.contentText.slice(0, 110)}
                          {r.contentText.length > 110 ? '…' : ''}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          {/* Replies Feed */}
          {visibleReplies.length === 0 ? (
            <div style={{ padding: '18px 0', color: 'var(--fg-faint)', fontSize: 13.5 }}>
              {topic.replies.length === 0
                ? '还没有回复，在下方输入框发起第一条分析评论。'
                : `当前筛选「${FILTER_LABELS[filter]}」下没有匹配楼层，可切换为「全部回复」。`}
            </div>
          ) : (
            visibleReplies.map((reply) => {
              const sanitized = sanitizeContentHtml(reply.contentHtml, settings.imageMode)
              const primaryMention = reply.mentions[0]
              const quotedReply = primaryMention ? findMentionedReply(primaryMention, reply.floor) : undefined
              const quoteKey = `${reply.id}:${primaryMention ?? ''}`
              const quoteShown = filter === 'thread' || Boolean(expandedQuotes[quoteKey])

              // OP replies render as right-aligned UserBubbles -> makes the page look like a real multi-turn AI conversation!
              if (reply.isOp) {
                return (
                  <div
                    key={reply.id}
                    data-reply-id={reply.id}
                    className="cv-user-row"
                  >
                    <div className="cv-user-wrap">
                      <div className="cv-user">
                        <div className="cv-user-op-tag">
                          <span className="cv-badge is-accent">OP 追问</span>
                          <span>#{reply.floor}</span>
                          <span>·</span>
                          <span>@{reply.author}</span>
                          {reply.thanks > 0 ? <span>· ✧ {reply.thanks}</span> : null}
                        </div>
                        {quotedReply ? (
                          <div className="v2-quote-preview" style={{ background: 'var(--cv-surface)' }}>
                            <div className="v2-quote-head">
                              回复 #{quotedReply.floor} @{quotedReply.author}
                            </div>
                            <div>{quotedReply.contentText.slice(0, 140)}{quotedReply.contentText.length > 140 ? '…' : ''}</div>
                          </div>
                        ) : null}
                        <div
                          className="cv-md"
                          dangerouslySetInnerHTML={{ __html: sanitized.html }}
                        />
                      </div>
                      <div className="cv-user-toolbar">
                        <span className="cv-msg-time" title={reply.timeTitle}>
                          {reply.timeText}
                        </span>
                        <button
                          type="button"
                          className="cv-mini-btn"
                          title={`回复 @${reply.author}`}
                          onClick={() => insertReplyMention(reply.author)}
                        >
                          <MessageSquareReply size={13} />
                        </button>
                        <button
                          type="button"
                          className="cv-mini-btn"
                          title="复制"
                          onClick={() => handleCopy(reply.id, reply.contentText)}
                        >
                          {copiedKey === reply.id ? <Check size={13} /> : <Copy size={13} />}
                        </button>
                      </div>
                    </div>
                  </div>
                )
              }

              // Regular replies render as calm DataBuddy assistant analysis segments
              return (
                <article
                  key={reply.id}
                  data-reply-id={reply.id}
                  className={`v2-reply-block${highlightedReplyId === reply.id ? ' is-highlighted' : ''}`}
                >
                  <div className="v2-reply-head">
                    <span className="v2-reply-floor">#{reply.floor}</span>
                    {!settings.hideAvatars && reply.authorAvatar ? (
                      <img src={reply.authorAvatar} alt={reply.author} className="v2-reply-avatar" />
                    ) : null}
                    <button
                      type="button"
                      className="v2-reply-author"
                      onClick={() => onInspectUser(reply.author)}
                    >
                      {reply.author}
                    </button>
                    <span title={reply.timeTitle}>{reply.timeText}</span>

                    {reply.thanks > 0 ? (
                      <span className="cv-badge is-accent" title={`${reply.thanks} 人感谢了这条回复`}>
                        <DiamondIcon size={10} />
                        <span>{reply.thanks}</span>
                      </span>
                    ) : null}

                    {quotedReply ? (
                      <button
                        type="button"
                        className="cv-badge is-neutral"
                        title={`查看被提及的 #${quotedReply.floor} @${quotedReply.author}`}
                        onClick={() =>
                          setExpandedQuotes((prev) => ({ ...prev, [quoteKey]: !prev[quoteKey] }))
                        }
                      >
                        <span>↩ #{quotedReply.floor} @{quotedReply.author}</span>
                      </button>
                    ) : null}

                    <div className="v2-reply-actions">
                      <button
                        type="button"
                        className="cv-mini-btn"
                        title={`回复 @${reply.author}`}
                        onClick={() => insertReplyMention(reply.author)}
                      >
                        <MessageSquareReply size={13} />
                        <span>回复</span>
                      </button>
                      {user.loggedIn ? (
                        <button
                          type="button"
                          className={`cv-mini-btn${reply.thanked ? ' is-active' : ''}`}
                          disabled={reply.thanked}
                          title={reply.thanked ? '已感谢' : '感谢这条回复 (消耗 10 铜币)'}
                          onClick={() => void onThankReply(reply.id)}
                        >
                          <Heart size={12} />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="cv-mini-btn"
                        title="复制该楼内容"
                        onClick={() => handleCopy(reply.id, reply.contentText)}
                      >
                        {copiedKey === reply.id ? <Check size={12} /> : <Copy size={12} />}
                      </button>
                    </div>
                  </div>

                  {quotedReply && quoteShown ? (
                    <div
                      className="v2-quote-preview"
                      style={{ cursor: 'pointer' }}
                      onClick={() => jumpToReply(quotedReply.id)}
                    >
                      <div className="v2-quote-head">
                        #{quotedReply.floor} @{quotedReply.author} · {quotedReply.timeText}（点击定位原楼）
                      </div>
                      <div>
                        {quotedReply.contentText.slice(0, 220)}
                        {quotedReply.contentText.length > 220 ? '…' : ''}
                      </div>
                    </div>
                  ) : null}

                  <div
                    className="cv-md"
                    dangerouslySetInnerHTML={{ __html: sanitized.html }}
                  />
                </article>
              )
            })
          )}

          {/* Pagination */}
          {topic.totalPages > 1 ? (
            <div className="v2-pager">
              <span style={{ fontSize: 12, color: 'var(--fg-faint)', marginRight: 4 }}>分页上下文</span>
              {Array.from({ length: topic.totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`v2-page-btn${p === topic.page ? ' is-current' : ''}`}
                  onClick={() => onChangePage(p)}
                >
                  {p}
                </button>
              ))}
            </div>
          ) : null}

          {/* DataBuddy Turn Footer + Recommended Follow-ups */}
          <div className="cv-finished-stack">
            <div className="cv-feedback-row">
              <div className="cv-feedback-icons">
                <button
                  type="button"
                  className={`cv-fb-btn${copiedKey === 'all' ? ' is-active' : ''}`}
                  title="复制整篇帖子与本页回复"
                  onClick={() => handleCopy('all', fullPlainText)}
                >
                  {copiedKey === 'all' ? <Check size={15} /> : <Copy size={15} />}
                </button>
                <button
                  type="button"
                  className={`cv-fb-btn${topic.thanked ? ' is-active' : ''}`}
                  title={topic.thanked ? '已感谢主题' : '有帮助（感谢主题）'}
                  onClick={() => {
                    if (!user.loggedIn) onToast('请先登录 V2EX')
                    else if (!topic.thanked) void onThankTopic()
                  }}
                >
                  <ThumbsUp size={15} />
                </button>
                {topic.favoriteUrl ? (
                  <button
                    type="button"
                    className={`cv-fb-btn${topic.favorited ? ' is-active' : ''}`}
                    title={topic.favorited ? '取消收藏' : '收藏主题'}
                    onClick={() => void onToggleFavorite()}
                  >
                    <Bookmark size={15} />
                  </button>
                ) : null}
              </div>

              <div className="cv-feedback-meta">
                <span className="cv-credit-chip" title={`累计浏览 ${topic.views} 次 · ${topic.replyCount} 条回复`}>
                  <span>已消耗</span>
                  <DiamondIcon size={12} />
                  <span>
                    {settings.showFakeMetrics
                      ? `${Math.max(1, topic.views).toLocaleString()} tokens`
                      : `${topic.views.toLocaleString()} 点击`}
                  </span>
                </span>
                <span className="cv-credit-chip">
                  <Cpu size={13} />
                  <span>{displayedModel}</span>
                </span>
                <span>{topic.timeText}</span>
              </div>
            </div>

            {/* Recommended Follow-ups: next page + related topics */}
            <div className="cv-followup-stack">
              {topic.page < topic.totalPages ? (
                <button
                  type="button"
                  className="cv-followup-pill"
                  onClick={() => onChangePage(topic.page + 1)}
                >
                  <span>继续展开第 {topic.page + 1} / {topic.totalPages} 页讨论</span>
                  <ArrowUpRight size={14} className="cv-followup-arrow" />
                </button>
              ) : null}
              {followUps.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  className="cv-followup-pill"
                  onClick={() => onSelectTopic(rel)}
                >
                  <span>{rel.title}</span>
                  <ArrowUpRight size={14} className="cv-followup-arrow" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom 24px Floating Composer (Real V2EX Reply Box + Disguise Controls) */}
      <div className="cv-bottom">
        <div className="cv-bottom-column">
          {/* Context Usage Popover */}
          {contextOpen ? (
            <div className="cv-ctx" onClick={(e) => e.stopPropagation()}>
              <div className="cv-ctx-head">
                <span>对话容量与讨论画像</span>
                <button type="button" className="ui-icon-btn is-sm" onClick={() => setContextOpen(false)}>
                  <X size={13} />
                </button>
              </div>
              <div className="cv-ctx-grid">
                <div className="cv-ctx-stat">
                  <div className="cv-ctx-stat-val">{topic.replyCount}</div>
                  <div className="cv-ctx-stat-lbl">总回复数</div>
                </div>
                <div className="cv-ctx-stat">
                  <div className="cv-ctx-stat-val">{participants.length}</div>
                  <div className="cv-ctx-stat-lbl">本页参与人数</div>
                </div>
                <div className="cv-ctx-stat">
                  <div className="cv-ctx-stat-val">{opReplyCount}</div>
                  <div className="cv-ctx-stat-lbl">OP 追问次数</div>
                </div>
                <div className="cv-ctx-stat">
                  <div className="cv-ctx-stat-val">{topic.views.toLocaleString()}</div>
                  <div className="cv-ctx-stat-lbl">总浏览量</div>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'var(--fg-muted)' }}>
                <span>节点：/go/{topic.nodeSlug}</span>
                <a href={topic.url} target="_blank" rel="noopener noreferrer">
                  打开 V2EX 原帖 ↗
                </a>
              </div>
            </div>
          ) : null}

          <div className="cv-composer">
            {/* @mention autocomplete */}
            {mentionCandidates.length > 0 ? (
              <div className="v2-mention-suggest">
                <div className="v2-menu-title">提及本帖参与者</div>
                {mentionCandidates.map((u) => (
                  <button
                    key={u}
                    type="button"
                    className="v2-menu-item"
                    onClick={() => {
                      setDraft((prev) => prev.replace(/(^|\s)@[A-Za-z0-9_-]*$/, `$1@${u} `))
                      textareaRef.current?.focus()
                    }}
                  >
                    <span>@{u}</span>
                    {u === topic.author ? <span className="cv-badge is-accent" style={{ marginLeft: 'auto' }}>OP</span> : null}
                  </button>
                ))}
              </div>
            ) : null}

            <textarea
              ref={textareaRef}
              className="cv-composer-textarea"
              rows={2}
              value={draft}
              disabled={sending}
              placeholder={
                user.loggedIn && topic.canReply
                  ? `回复 @${topic.author} 的讨论 · 输入 @ 可提及楼友 · ${settings.replyShortcut === 'enter' ? 'Enter 发送' : '⌘/Ctrl + Enter 发送'}`
                  : '当前未登录 V2EX（仅浏览模式）· 登录后可在此直接回复帖子'
              }
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (settings.replyShortcut === 'enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    void handleSubmit()
                  } else if (settings.replyShortcut === 'mod-enter' && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault()
                    void handleSubmit()
                  }
                }
              }}
            />

            <div className="cv-toolbar">
              <div className="cv-pickers">
                {/* Filter Picker */}
                <div className="v2-popover-wrap" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className={`cv-pill is-emphasized${openMenu === 'filter' ? ' is-open' : ''}`}
                    onClick={() => setOpenMenu((m) => (m === 'filter' ? null : 'filter'))}
                  >
                    <Filter size={13} />
                    <span>{FILTER_LABELS[filter]}</span>
                    <ChevronDown size={12} />
                  </button>
                  {openMenu === 'filter' ? (
                    <div className="v2-menu">
                      <div className="v2-menu-title">回复展示视角</div>
                      {(['all', 'op', 'thanks', 'thread'] as ReplyFilterMode[]).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          className={`v2-menu-item${filter === mode ? ' is-selected' : ''}`}
                          onClick={() => {
                            setFilter(mode)
                            setOpenMenu(null)
                          }}
                        >
                          <span>{FILTER_LABELS[mode]}</span>
                          {filter === mode ? <Check size={13} className="v2-menu-check" /> : null}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                {/* Stealth Image Mode Picker */}
                <div className="v2-popover-wrap" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className={`cv-pill${openMenu === 'image' ? ' is-open' : ''}`}
                    onClick={() => setOpenMenu((m) => (m === 'image' ? null : 'image'))}
                  >
                    {settings.imageMode === 'chip' ? <EyeOff size={13} /> : settings.imageMode === 'blur' ? <Eye size={13} /> : <ImageIcon size={13} />}
                    <span>{IMAGE_MODE_LABELS[settings.imageMode].label}</span>
                    <ChevronDown size={12} />
                  </button>
                  {openMenu === 'image' ? (
                    <div className="v2-menu" style={{ minWidth: 245 }}>
                      <div className="v2-menu-title">防社死图片策略</div>
                      {(['chip', 'blur', 'show'] as ImageStealthMode[]).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          className={`v2-menu-item${settings.imageMode === mode ? ' is-selected' : ''}`}
                          onClick={() => {
                            onUpdateSettings({ imageMode: mode })
                            setOpenMenu(null)
                          }}
                        >
                          <div>
                            <div>{IMAGE_MODE_LABELS[mode].label}</div>
                            <span className="v2-menu-item-sub">{IMAGE_MODE_LABELS[mode].desc}</span>
                          </div>
                          {settings.imageMode === mode ? <Check size={13} className="v2-menu-check" /> : null}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                {/* Model Persona Picker */}
                <div className="v2-popover-wrap" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className={`cv-pill${openMenu === 'model' ? ' is-open' : ''}`}
                    onClick={() => setOpenMenu((m) => (m === 'model' ? null : 'model'))}
                  >
                    <Cpu size={13} />
                    <span>{displayedModel}</span>
                    <ChevronDown size={12} />
                  </button>
                  {openMenu === 'model' ? (
                    <div className="v2-menu">
                      <div className="v2-menu-title">伪装模型标识</div>
                      {MODEL_PERSONAS.map((persona) => (
                        <button
                          key={persona}
                          type="button"
                          className={`v2-menu-item${settings.modelPersona === persona ? ' is-selected' : ''}`}
                          onClick={() => {
                            onUpdateSettings({ modelPersona: persona })
                            setOpenMenu(null)
                          }}
                        >
                          <span>{persona}</span>
                          {settings.modelPersona === persona ? <Check size={13} className="v2-menu-check" /> : null}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="cv-toolbar-end">
                <button
                  type="button"
                  className="cv-meter"
                  title="查看本帖统计与进度"
                  onClick={() => setContextOpen((o) => !o)}
                >
                  <svg width="16" height="16" viewBox="0 0 16 16">
                    <circle cx="8" cy="8" r="6" className="cv-meter-track" />
                    <circle
                      cx="8"
                      cy="8"
                      r="6"
                      className="cv-meter-arc"
                      strokeDasharray={ringDash}
                      transform="rotate(-90 8 8)"
                    />
                  </svg>
                  <span>{meterPct}%</span>
                </button>

                <button
                  type="button"
                  className={`cv-send${draft.trim() && !sending ? ' is-active' : ''}`}
                  disabled={!draft.trim() || sending}
                  title="发送回复到 V2EX"
                  onClick={() => void handleSubmit()}
                >
                  {sending ? <span className="v2-spinner" /> : <ArrowUp size={16} />}
                </button>
              </div>
            </div>
          </div>

          <div className="cv-disclaimer">
            AI 生成结果仅供参考，关键业务数据请核对原始文件 · Alt+B 秒切工作对话 · Alt+V 还原原版
          </div>
        </div>
      </div>
    </div>
  )
}
