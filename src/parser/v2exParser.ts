import type {
  BalanceInfo,
  CurrentUser,
  MemberProfile,
  NotificationItem,
  ReplyItem,
  SubtleItem,
  TabItem,
  TopicDetail,
  TopicListResult,
  TopicSummary,
} from '../shared/types'

export interface ExtractedImage {
  index: number
  src: string
  alt: string
}

export interface SanitizedContent {
  html: string
  images: ExtractedImage[]
}

const ORIGIN = 'https://www.v2ex.com'

export function parseHtmlDocument(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html')
}

function cleanText(raw: string | null | undefined): string {
  return (raw ?? '').replace(/\s+/g, ' ').trim()
}

function extractNumber(raw: string | null | undefined): number {
  const m = (raw ?? '').replace(/,/g, '').match(/\d+/)
  return m ? Number(m[0]) : 0
}

function absUrl(href: string | null | undefined): string {
  if (!href) return ''
  if (/^https?:\/\//i.test(href)) return href
  if (href.startsWith('//')) return `https:${href}`
  if (href.startsWith('/')) return `${ORIGIN}${href}`
  return `${ORIGIN}/${href}`
}

export function extractOnceFromDoc(doc: Document): string | undefined {
  const input = doc.querySelector<HTMLInputElement>('input[name="once"]')
  if (input?.value) return input.value.trim()

  const links = doc.querySelectorAll<HTMLAnchorElement>('a[href*="once="]')
  for (const a of links) {
    const m = a.getAttribute('href')?.match(/[?&]once=(\d+)/)
    if (m) return m[1]
  }

  const scripts = doc.querySelectorAll('script')
  for (const s of scripts) {
    const text = s.textContent ?? ''
    const m =
      text.match(/\bonce\s*[:=]\s*['"]?(\d{4,})['"]?/) ??
      text.match(/thank(?:Topic|Reply)\([^,]+,\s*['"]?(\d{4,})['"]?\)/)
    if (m) return m[1]
  }
  return undefined
}

function parseBalance(scope: ParentNode): BalanceInfo {
  const balance: BalanceInfo = { gold: 0, silver: 0, bronze: 0 }
  const area = scope.querySelector('.balance_area, #money')
  if (!area) return balance

  let lastNum = 0
  for (const node of Array.from(area.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      const m = (node.textContent ?? '').trim().match(/(\d+)\s*$/)
      if (m) lastNum = Number(m[1])
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement
      if (el.tagName === 'IMG') {
        const src = (el.getAttribute('src') ?? '') + (el.getAttribute('alt') ?? '')
        if (/gold/i.test(src)) balance.gold = lastNum
        else if (/silver/i.test(src)) balance.silver = lastNum
        else if (/bronze/i.test(src)) balance.bronze = lastNum
        lastNum = 0
      } else {
        const inner = parseBalance(el)
        if (inner.gold) balance.gold = inner.gold
        if (inner.silver) balance.silver = inner.silver
        if (inner.bronze) balance.bronze = inner.bronze
      }
    }
  }
  return balance
}

export function parseCurrentUser(doc: Document): CurrentUser {
  const signinLink = doc.querySelector<HTMLAnchorElement>('#Top .tools a[href*="/signin"], #Rightbar a[href*="/signin"]')
  const topMemberLink = doc.querySelector<HTMLAnchorElement>('#Top .tools a[href^="/member/"]')
  const rightbarBox = doc.querySelector('#Rightbar .box')
  const rightMemberLink = rightbarBox?.querySelector<HTMLAnchorElement>('a[href^="/member/"]')

  const memberHref = rightMemberLink?.getAttribute('href') ?? topMemberLink?.getAttribute('href') ?? ''
  const usernameMatch = memberHref.match(/^\/member\/([^/?#]+)/)
  const loggedIn = Boolean(usernameMatch) && !doc.querySelector('#Rightbar a[href="/signup"]')

  if (!loggedIn || !usernameMatch) {
    return {
      loggedIn: false,
      username: 'Guest',
      unreadCount: 0,
      nodesFav: 0,
      topicsFav: 0,
      followingCount: 0,
      balance: { gold: 0, silver: 0, bronze: 0 },
      dailyMissionAvailable: false,
      signinUrl: signinLink?.getAttribute('href') || '/signin',
    }
  }

  const username = decodeURIComponent(usernameMatch[1])
  const avatarImg = rightbarBox?.querySelector<HTMLImageElement>('img.avatar')
  const taglineEl = rightbarBox?.querySelector('span.bigger + .sep5 + span.fade, .cell span.fade')
  const notifLink = rightbarBox?.querySelector<HTMLAnchorElement>('a[href="/notifications"]')
  const unreadCount = extractNumber(notifLink?.textContent)
  const nodesFav = extractNumber(rightbarBox?.querySelector('a[href="/my/nodes"] .bigger')?.textContent)
  const topicsFav = extractNumber(rightbarBox?.querySelector('a[href="/my/topics"] .bigger')?.textContent)
  const followingCount = extractNumber(rightbarBox?.querySelector('a[href="/my/following"] .bigger')?.textContent)
  const balance = rightbarBox ? parseBalance(rightbarBox) : { gold: 0, silver: 0, bronze: 0 }
  const dailyMissionAvailable = Boolean(doc.querySelector('#Rightbar a[href="/mission/daily"]'))
  const once = extractOnceFromDoc(doc)

  return {
    loggedIn: true,
    username,
    avatar: avatarImg?.getAttribute('src') ? absUrl(avatarImg.getAttribute('src')) : undefined,
    tagline: cleanText(taglineEl?.textContent) || undefined,
    unreadCount,
    nodesFav,
    topicsFav,
    followingCount,
    balance,
    dailyMissionAvailable,
    once,
    memberUrl: `/member/${encodeURIComponent(username)}`,
    signinUrl: '/signin',
  }
}

export function parseTabs(doc: Document): { tabs: TabItem[]; secondaryTabs: TabItem[]; activeTabLabel?: string } {
  const tabs: TabItem[] = []
  let activeTabLabel: string | undefined

  doc.querySelectorAll<HTMLAnchorElement>('#Tabs a').forEach((a) => {
    const href = a.getAttribute('href') ?? ''
    const label = cleanText(a.textContent)
    if (!label || !href || href.startsWith('/planet')) return
    const current = a.classList.contains('tab_current')
    if (current) activeTabLabel = label
    const idMatch = href.match(/tab=([^&]+)/)
    tabs.push({
      id: idMatch ? idMatch[1] : href,
      label,
      href,
      current,
    })
  })

  const secondaryTabs: TabItem[] = []
  doc.querySelectorAll<HTMLAnchorElement>('#SecondaryTabs a').forEach((a) => {
    const href = a.getAttribute('href') ?? ''
    const label = cleanText(a.textContent)
    if (!label || !href) return
    const slugMatch = href.match(/^\/go\/([^/?#]+)/)
    secondaryTabs.push({
      id: slugMatch ? slugMatch[1] : href,
      label,
      href,
    })
  })

  return { tabs, secondaryTabs, activeTabLabel }
}

function parseTopicCell(cell: Element, fallbackNode?: { slug: string; title: string }): TopicSummary | null {
  const link = cell.querySelector<HTMLAnchorElement>('a.topic-link, .item_title a[href^="/t/"]')
  if (!link) return null
  const href = link.getAttribute('href') ?? ''
  const idMatch = href.match(/\/t\/(\d+)/)
  if (!idMatch) return null
  const id = idMatch[1]
  const title = cleanText(link.textContent)
  if (!title) return null

  const nodeEl = cell.querySelector<HTMLAnchorElement>('a.node')
  const nodeHref = nodeEl?.getAttribute('href') ?? ''
  const nodeSlugMatch = nodeHref.match(/\/go\/([^/?#]+)/)
  const nodeSlug = nodeSlugMatch?.[1] ?? fallbackNode?.slug ?? 'all'
  const nodeTitle = cleanText(nodeEl?.textContent) || fallbackNode?.title || nodeSlug

  const memberLinks = Array.from(cell.querySelectorAll<HTMLAnchorElement>('.topic_info strong a[href^="/member/"]'))
  const avatarImg = cell.querySelector<HTMLImageElement>('img.avatar')
  const author =
    cleanText(memberLinks[0]?.textContent) ||
    cleanText(avatarImg?.getAttribute('alt')) ||
    'unknown'
  const lastReplyBy =
    memberLinks.length > 1 ? cleanText(memberLinks[memberLinks.length - 1]?.textContent) || undefined : undefined

  const timeSpan = cell.querySelector<HTMLElement>('.topic_info span[title]')
  const timeText = cleanText(timeSpan?.textContent) || ''
  const timeTitle = timeSpan?.getAttribute('title') || undefined

  const replyBadge = cell.querySelector<HTMLAnchorElement>('a.count_livid, a.count_orange')
  const replyCount = replyBadge ? extractNumber(replyBadge.textContent) : 0
  const votes = extractNumber(cell.querySelector('.votes')?.textContent)

  return {
    id,
    title,
    url: `/t/${id}`,
    nodeSlug,
    nodeTitle,
    author,
    authorAvatar: avatarImg?.getAttribute('src') ? absUrl(avatarImg.getAttribute('src')) : undefined,
    lastReplyBy,
    timeText,
    timeTitle,
    replyCount,
    votes,
  }
}

export function parseTopicList(doc: Document, fallbackNode?: { slug: string; title: string }): TopicListResult {
  const { tabs, secondaryTabs, activeTabLabel } = parseTabs(doc)

  // Detect node header if viewing /go/<slug>
  let resolvedNode = fallbackNode
  if (!resolvedNode) {
    const nodeHeader = doc.querySelector('.node-header, .header .node_info, #Main .header')
    const titleEl = nodeHeader?.querySelector('.node-breadcrumb, h1')
    const canonical = doc.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? ''
    const m = canonical.match(/\/go\/([^/?#]+)/)
    if (m) {
      resolvedNode = {
        slug: m[1],
        title: cleanText(titleEl?.textContent?.replace(/^V2EX\s*›\s*/i, '')) || m[1],
      }
    }
  }

  const cells = doc.querySelectorAll('#Main .cell.item, #TopicsNode .cell[class*="t_"]')
  const topics: TopicSummary[] = []
  const seen = new Set<string>()
  for (const cell of cells) {
    const parsed = parseTopicCell(cell, resolvedNode)
    if (parsed && !seen.has(parsed.id)) {
      seen.add(parsed.id)
      topics.push(parsed)
    }
  }

  const currentPageEl = doc.querySelector('.page_current')
  const page = currentPageEl ? extractNumber(currentPageEl.textContent) || 1 : 1
  const pageInput = doc.querySelector<HTMLInputElement>('input.page_input')
  let totalPages = pageInput?.max ? Number(pageInput.max) : page
  doc.querySelectorAll('.page_normal').forEach((el) => {
    const n = extractNumber(el.textContent)
    if (n > totalPages) totalPages = n
  })

  let nextPageUrl: string | undefined
  if (page < totalPages) {
    const nextLink = Array.from(doc.querySelectorAll<HTMLAnchorElement>('a.page_normal')).find(
      (a) => extractNumber(a.textContent) === page + 1,
    )
    nextPageUrl = nextLink?.getAttribute('href') || undefined
  }

  return {
    topics,
    tabs,
    secondaryTabs,
    activeTabLabel: activeTabLabel ?? resolvedNode?.title,
    page,
    totalPages: Math.max(1, totalPages),
    nextPageUrl,
    user: parseCurrentUser(doc),
  }
}

export function parseTopicDetail(doc: Document, topicId: string): TopicDetail {
  const header = doc.querySelector('#Main .header')
  const title = cleanText(header?.querySelector('h1')?.textContent) || `Topic #${topicId}`
  const nodeLink = header?.querySelector<HTMLAnchorElement>('a[href^="/go/"]')
  const nodeHref = nodeLink?.getAttribute('href') ?? ''
  const nodeSlug = nodeHref.match(/\/go\/([^/?#]+)/)?.[1] ?? 'all'
  const nodeTitle = cleanText(nodeLink?.textContent) || nodeSlug

  const authorLink = header?.querySelector<HTMLAnchorElement>('small.gray a[href^="/member/"], .fr a[href^="/member/"]')
  const authorAvatarImg = header?.querySelector<HTMLImageElement>('img.avatar')
  const author =
    cleanText(authorLink?.textContent) ||
    cleanText(authorAvatarImg?.getAttribute('alt')) ||
    'unknown'

  const smallGray = header?.querySelector('small.gray')
  const timeSpan = smallGray?.querySelector<HTMLElement>('span[title]')
  const timeText = cleanText(timeSpan?.textContent) || ''
  const timeTitle = timeSpan?.getAttribute('title') || undefined
  const grayText = cleanText(smallGray?.textContent)
  const viewsMatch = grayText.match(/([\d,]+)\s*(?:次点击|views)/i)
  const views = viewsMatch ? extractNumber(viewsMatch[1]) : 0
  const votes = extractNumber(header?.querySelector(`#topic_${topicId}_votes, .votes`)?.textContent)

  const contentEl = doc.querySelector('#Main .box .cell .topic_content')
  const contentHtml = contentEl?.innerHTML ?? ''
  const contentText = cleanText(contentEl?.textContent)

  const subtles: SubtleItem[] = []
  doc.querySelectorAll('#Main .subtle').forEach((el, idx) => {
    const meta = cleanText(el.querySelector('.fade')?.textContent)
    const bodyEl = el.querySelector('.topic_content')
    subtles.push({
      index: idx + 1,
      meta: meta || `附言 #${idx + 1}`,
      contentHtml: bodyEl?.innerHTML ?? '',
      contentText: cleanText(bodyEl?.textContent),
    })
  })

  const favLink = doc.querySelector<HTMLAnchorElement>(
    '.topic_buttons a[href*="/favorite/topic/"], .topic_buttons a[href*="/unfavorite/topic/"]',
  )
  const favoriteUrl = favLink?.getAttribute('href') || undefined
  const favorited = Boolean(favoriteUrl && favoriteUrl.includes('/unfavorite/'))

  const thankEl = doc.querySelector('#topic_thank')
  const thanked = Boolean(thankEl && /感谢已发送|thanked/i.test(thankEl.textContent ?? ''))

  const replies: ReplyItem[] = []
  doc.querySelectorAll<HTMLElement>('div[id^="r_"].cell').forEach((cell) => {
    const rid = cell.id.replace(/^r_/, '')
    const floor = extractNumber(cell.querySelector('.no')?.textContent)
    const rAuthorEl = cell.querySelector<HTMLAnchorElement>('strong a[href^="/member/"]')
    const rAvatar = cell.querySelector<HTMLImageElement>('img.avatar')
    const rAuthor = cleanText(rAuthorEl?.textContent) || cleanText(rAvatar?.getAttribute('alt')) || 'unknown'
    const badgesText = cleanText(cell.querySelector('.badges')?.textContent)
    const isOp = rAuthor.toLowerCase() === author.toLowerCase() || /\bOP\b/i.test(badgesText)

    const agoEl = cell.querySelector<HTMLElement>('.ago')
    const rTimeText = cleanText(agoEl?.textContent)
    const rTimeTitle = agoEl?.getAttribute('title') || undefined

    const thanksSpan = cell.querySelector('.small.fade')
    const thanks = extractNumber(thanksSpan?.textContent)
    const rThanked = Boolean(cell.querySelector('.thank_area.thanked')) || /感谢已发送|thanked/i.test(cell.textContent ?? '')

    const replyBody = cell.querySelector('.reply_content')
    const rHtml = replyBody?.innerHTML ?? ''
    const rText = cleanText(replyBody?.textContent)

    const mentions: string[] = []
    replyBody?.querySelectorAll<HTMLAnchorElement>('a[href^="/member/"]').forEach((a) => {
      const m = a.getAttribute('href')?.match(/^\/member\/([^/?#]+)/)
      if (m) {
        const u = decodeURIComponent(m[1])
        if (!mentions.includes(u)) mentions.push(u)
      }
    })
    // Also catch plain @username mentions
    for (const m of rText.matchAll(/@([A-Za-z0-9_-]{2,32})/g)) {
      if (!mentions.includes(m[1])) mentions.push(m[1])
    }

    replies.push({
      id: rid,
      floor,
      author: rAuthor,
      authorAvatar: rAvatar?.getAttribute('src') ? absUrl(rAvatar.getAttribute('src')) : undefined,
      isOp,
      timeText: rTimeText,
      timeTitle: rTimeTitle,
      thanks,
      thanked: rThanked,
      contentHtml: rHtml,
      contentText: rText,
      mentions,
    })
  })

  // Total reply count from reply box header
  let replyCount = replies.length
  const boxHeaders = doc.querySelectorAll('#Main .box .cell span.gray')
  for (const span of boxHeaders) {
    const m = cleanText(span.textContent).match(/^([\d,]+)\s*(?:条回复|replies|reply)/i)
    if (m) {
      replyCount = extractNumber(m[1])
      break
    }
  }

  const currentPageEl = doc.querySelector('#Main .page_current')
  const page = currentPageEl ? extractNumber(currentPageEl.textContent) || 1 : 1
  const pageInput = doc.querySelector<HTMLInputElement>('#Main input.page_input')
  let totalPages = pageInput?.max ? Number(pageInput.max) : page
  doc.querySelectorAll('#Main .page_normal').forEach((el) => {
    const n = extractNumber(el.textContent)
    if (n > totalPages) totalPages = n
  })

  const replyForm = doc.querySelector<HTMLFormElement>('form[action^="/t/"], #reply-box form')
  const once = replyForm?.querySelector<HTMLInputElement>('input[name="once"]')?.value || extractOnceFromDoc(doc)
  const canReply = Boolean(replyForm && once)

  return {
    id: topicId,
    title,
    url: `/t/${topicId}`,
    nodeSlug,
    nodeTitle,
    author,
    authorAvatar: authorAvatarImg?.getAttribute('src') ? absUrl(authorAvatarImg.getAttribute('src')) : undefined,
    timeText,
    timeTitle,
    views,
    votes,
    replyCount,
    contentHtml,
    contentText,
    subtles,
    replies,
    page,
    totalPages: Math.max(1, totalPages),
    favorited,
    favoriteUrl,
    thanked,
    once,
    canReply,
    user: parseCurrentUser(doc),
  }
}

export function parseNotifications(doc: Document): NotificationItem[] {
  const items: NotificationItem[] = []
  const cells = doc.querySelectorAll<HTMLElement>('#notifications .cell[id^="n_"], #Main .box .cell[id^="n_"]')
  cells.forEach((cell) => {
    const id = cell.id.replace(/^n_/, '')
    const fade = cell.querySelector('.fade')
    const actorLink = fade?.querySelector<HTMLAnchorElement>('a[href^="/member/"]')
    const topicLink = fade?.querySelector<HTMLAnchorElement>('a[href^="/t/"]')
    const topicHref = topicLink?.getAttribute('href') ?? ''
    const tid = topicHref.match(/\/t\/(\d+)/)?.[1]
    const timeText = cleanText(cell.querySelector('.snow')?.textContent)
    const payloadText = cleanText(cell.querySelector('.payload')?.textContent) || undefined
    items.push({
      id,
      actor: cleanText(actorLink?.textContent) || 'someone',
      actionText: cleanText(fade?.textContent) || '互动提醒',
      topicId: tid,
      topicTitle: cleanText(topicLink?.textContent) || '查看主题',
      topicUrl: topicHref || undefined,
      timeText,
      payloadText,
    })
  })
  return items
}

export function parseMemberProfile(doc: Document, username: string): MemberProfile {
  const box = doc.querySelector('#Main .box')
  const avatarImg = box?.querySelector<HTMLImageElement>('img.avatar')
  const tagline = cleanText(box?.querySelector('span.bigger')?.textContent) || undefined
  const grayLines = Array.from(box?.querySelectorAll('span.gray') ?? []).map((el) => cleanText(el.textContent))
  const memberMeta = grayLines.find((t) => /加入|第\s*\d+|joined/i.test(t)) ?? grayLines[0] ?? ''
  const activityRank = grayLines.find((t) => /活跃度|DAU/i.test(t))

  const recentTopics: TopicSummary[] = []
  doc.querySelectorAll('#Main .cell.item').forEach((cell) => {
    const t = parseTopicCell(cell)
    if (t) recentTopics.push(t)
  })

  const recentReplies: MemberProfile['recentReplies'] = []
  const docks = doc.querySelectorAll('#Main .dock_area')
  docks.forEach((dock) => {
    const topicLink = dock.querySelector<HTMLAnchorElement>('a[href^="/t/"]')
    const href = topicLink?.getAttribute('href') ?? ''
    const tid = href.match(/\/t\/(\d+)/)?.[1]
    const timeText = cleanText(dock.querySelector('.fade')?.textContent)
    const next = dock.nextElementSibling
    const contentText = cleanText(next?.querySelector('.reply_content')?.textContent)
    if (topicLink || contentText) {
      recentReplies.push({
        topicId: tid,
        topicTitle: cleanText(topicLink?.textContent) || '相关主题',
        topicUrl: href || undefined,
        timeText,
        contentText,
      })
    }
  })

  return {
    username,
    avatar: avatarImg?.getAttribute('src') ? absUrl(avatarImg.getAttribute('src')) : undefined,
    tagline,
    memberMeta,
    activityRank,
    recentTopics,
    recentReplies,
  }
}

export function parseDailyMission(doc: Document): { redeemed: boolean; redeemUrl?: string; streakText?: string } {
  const html = doc.body?.innerHTML ?? ''
  const streakMatch = cleanText(doc.querySelector('#Main .box')?.textContent).match(/已连续登录\s*\d+\s*天|Logged in for \d+ consecutive days/i)
  const redeemed = /每日登录奖励已领取|already redeemed/i.test(doc.body?.textContent ?? '')
  const btn = doc.querySelector<HTMLInputElement>('input[onclick*="/mission/daily/redeem"]')
  const onclick = btn?.getAttribute('onclick') ?? ''
  const m =
    onclick.match(/(\/mission\/daily\/redeem\?once=\d+)/) ??
    html.match(/(\/mission\/daily\/redeem\?once=\d+)/)
  return {
    redeemed,
    redeemUrl: m?.[1],
    streakText: streakMatch?.[0],
  }
}

const ALLOWED_TAGS = new Set([
  'P',
  'BR',
  'STRONG',
  'B',
  'EM',
  'I',
  'DEL',
  'S',
  'U',
  'CODE',
  'PRE',
  'BLOCKQUOTE',
  'UL',
  'OL',
  'LI',
  'A',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'HR',
  'TABLE',
  'THEAD',
  'TBODY',
  'TR',
  'TH',
  'TD',
  'IMG',
  'SPAN',
  'DIV',
])

const DROP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'IFRAME',
  'OBJECT',
  'EMBED',
  'SVG',
  'BUTTON',
  'FORM',
  'INPUT',
  'TEXTAREA',
  'SELECT',
  'NOSCRIPT',
  'TEMPLATE',
  'CANVAS',
  'INS',
])

function isInjectedUiWidget(el: HTMLElement): boolean {
  const cls = (el.getAttribute('class') ?? '').toLowerCase()
  const role = (el.getAttribute('role') ?? '').toLowerCase()
  if (role === 'button') return true
  if (/\b(copy[-_]?btn|copy[-_]?code|code[-_]?copy|adsbygoogle)\b/.test(cls)) return true
  return false
}

function isNonContentImage(el: HTMLElement, src: string, insideCode: boolean): boolean {
  if (insideCode) return true
  const trimmed = src.trim()
  if (!trimmed) return true
  if (/^data:image\/svg\+xml/i.test(trimmed)) return true
  if (/\/static\/img\//i.test(trimmed)) return true
  if (/\.svg(?:[?#]|$)/i.test(trimmed) && /copy|clipboard|icon/i.test(`${trimmed} ${el.getAttribute('alt') ?? ''} ${el.getAttribute('class') ?? ''}`)) {
    return true
  }
  return false
}

/**
 * Safely sanitizes V2EX post/reply HTML and rewrites <img> tags according to
 * stealth mode (`chip` turns images into DataBuddy `[Image #n]` inline pills).
 */
export function sanitizeContentHtml(
  rawHtml: string,
  imageMode: 'chip' | 'blur' | 'show',
): SanitizedContent {
  if (!rawHtml.trim()) return { html: '', images: [] }
  const doc = parseHtmlDocument(`<div id="__root">${rawHtml}</div>`)
  const root = doc.getElementById('__root')
  if (!root) return { html: '', images: [] }

  const images: ExtractedImage[] = []

  const walk = (parent: Node, insideCode = false) => {
    for (const child of Array.from(parent.childNodes)) {
      if (child.nodeType === Node.COMMENT_NODE) {
        child.remove()
        continue
      }
      if (child.nodeType !== Node.ELEMENT_NODE) continue
      const el = child as HTMLElement
      const tag = el.tagName.toUpperCase()

      if (DROP_TAGS.has(tag) || isInjectedUiWidget(el)) {
        el.remove()
        continue
      }

      if (!ALLOWED_TAGS.has(tag)) {
        const frag = doc.createDocumentFragment()
        while (el.firstChild) frag.appendChild(el.firstChild)
        walk(frag, insideCode)
        el.replaceWith(frag)
        continue
      }

      if (tag === 'IMG') {
        const src = el.getAttribute('src') || el.getAttribute('data-src') || ''
        if (isNonContentImage(el, src, insideCode)) {
          el.remove()
          continue
        }
        const safeSrc = absUrl(src)
        const idx = images.length + 1
        const alt = cleanText(el.getAttribute('alt'))
        images.push({ index: idx, src: safeSrc, alt })

        if (imageMode === 'chip') {
          const btn = doc.createElement('button')
          btn.setAttribute('type', 'button')
          btn.setAttribute('class', 'v2-img-chip')
          btn.setAttribute('data-v2-img-src', safeSrc)
          btn.setAttribute('data-v2-img-idx', String(idx))
          btn.textContent = alt ? `Image #${idx} · ${alt.slice(0, 18)}` : `Image #${idx}`
          el.replaceWith(btn)
        } else {
          const wrap = doc.createElement('span')
          wrap.setAttribute('class', imageMode === 'blur' ? 'v2-img-wrap is-blur' : 'v2-img-wrap')
          const img = doc.createElement('img')
          img.setAttribute('src', safeSrc)
          img.setAttribute('alt', alt || `Image #${idx}`)
          img.setAttribute('loading', 'lazy')
          img.setAttribute('referrerpolicy', 'no-referrer')
          img.setAttribute('data-v2-img-src', safeSrc)
          wrap.appendChild(img)
          el.replaceWith(wrap)
        }
        continue
      }

      // Clean attributes
      const href = tag === 'A' ? el.getAttribute('href') : null
      for (const attr of Array.from(el.attributes)) {
        el.removeAttribute(attr.name)
      }

      if (tag === 'A' && href) {
        // If an <a> only wraps a single <img>, unwrap it so stealth chip/wrap isn't nested inside <a>
        const onlyImg =
          el.children.length === 1 &&
          el.children[0].tagName.toUpperCase() === 'IMG' &&
          cleanText(el.textContent) === ''
        if (onlyImg) {
          const img = el.children[0]
          el.replaceWith(img)
          const tempWrap = doc.createElement('span')
          img.replaceWith(tempWrap)
          tempWrap.appendChild(img)
          walk(tempWrap, insideCode)
          while (tempWrap.firstChild) tempWrap.before(tempWrap.firstChild)
          tempWrap.remove()
          continue
        }

        const safe = /^(https?:|\/|#)/i.test(href.trim()) ? href.trim() : ''
        if (safe) {
          el.setAttribute('href', safe)
          const memberMatch = safe.match(/^\/member\/([^/?#]+)/)
          const topicMatch = safe.match(/^\/t\/(\d+)/)
          const nodeMatch = safe.match(/^\/go\/([^/?#]+)/)
          if (memberMatch) {
            el.setAttribute('class', 'v2-mention-link')
            el.setAttribute('data-v2-member', decodeURIComponent(memberMatch[1]))
          } else if (topicMatch) {
            el.setAttribute('data-v2-topic', topicMatch[1])
          } else if (nodeMatch) {
            el.setAttribute('data-v2-node', nodeMatch[1])
          } else {
            el.setAttribute('target', '_blank')
            el.setAttribute('rel', 'noopener noreferrer')
          }
        }
      }

      walk(el, insideCode || tag === 'PRE' || tag === 'CODE')
    }
  }

  walk(root, false)
  return { html: root.innerHTML, images }
}
