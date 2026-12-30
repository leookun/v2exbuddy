import type {
  CurrentUser,
  MemberProfile,
  NotificationItem,
  TopicDetail,
  TopicListResult,
} from '../shared/types'
import {
  parseDailyMission,
  parseHtmlDocument,
  parseMemberProfile,
  parseNotifications,
  parseTopicDetail,
  parseTopicList,
} from './v2exParser'

interface CacheEntry<T> {
  data: T
  at: number
}

const TOPIC_TTL_MS = 60_000
const LIST_TTL_MS = 45_000

const topicCache = new Map<string, CacheEntry<TopicDetail>>()
const listCache = new Map<string, CacheEntry<TopicListResult>>()
const inflightTopics = new Map<string, Promise<TopicDetail>>()

let latestUserListener: ((u: CurrentUser) => void) | null = null

export function setUserUpdateListener(fn: ((u: CurrentUser) => void) | null): void {
  latestUserListener = fn
}

function notifyUser(u?: CurrentUser): void {
  if (u && latestUserListener) latestUserListener(u)
}

async function fetchHtml(pathOrUrl: string): Promise<Document> {
  const res = await fetch(pathOrUrl, {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'text/html,application/xhtml+xml',
    },
  })
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} (${pathOrUrl})`)
  }
  const text = await res.text()
  return parseHtmlDocument(text)
}

export function seedTopicCache(detail: TopicDetail): void {
  topicCache.set(`${detail.id}:${detail.page}`, { data: detail, at: Date.now() })
}

export function seedListCache(urlKey: string, list: TopicListResult): void {
  listCache.set(urlKey, { data: list, at: Date.now() })
}

export function getCachedTopic(topicId: string, page = 1): TopicDetail | undefined {
  const entry = topicCache.get(`${topicId}:${page}`)
  if (!entry) return undefined
  if (Date.now() - entry.at > TOPIC_TTL_MS * 5) return undefined
  return entry.data
}

export async function fetchChannelList(
  href: string,
  options?: { force?: boolean; fallbackNode?: { slug: string; title: string } },
): Promise<TopicListResult> {
  const cached = listCache.get(href)
  if (!options?.force && cached && Date.now() - cached.at < LIST_TTL_MS) {
    return cached.data
  }
  const doc = await fetchHtml(href)
  const parsed = parseTopicList(doc, options?.fallbackNode)
  listCache.set(href, { data: parsed, at: Date.now() })
  notifyUser(parsed.user)
  return parsed
}

export async function fetchTopicDetail(
  topicId: string,
  page = 1,
  options?: { force?: boolean },
): Promise<TopicDetail> {
  const key = `${topicId}:${page}`
  const cached = topicCache.get(key)
  if (!options?.force && cached && Date.now() - cached.at < TOPIC_TTL_MS) {
    return cached.data
  }
  const existing = inflightTopics.get(key)
  if (existing && !options?.force) return existing

  const url = page > 1 ? `/t/${topicId}?p=${page}` : `/t/${topicId}`
  const work = fetchHtml(url)
    .then((doc) => {
      const detail = parseTopicDetail(doc, topicId)
      topicCache.set(`${topicId}:${detail.page}`, { data: detail, at: Date.now() })
      notifyUser(detail.user)
      return detail
    })
    .finally(() => {
      inflightTopics.delete(key)
    })

  inflightTopics.set(key, work)
  return work
}

export function prefetchTopic(topicId: string): void {
  const key = `${topicId}:1`
  const cached = topicCache.get(key)
  if (cached && Date.now() - cached.at < TOPIC_TTL_MS) return
  if (inflightTopics.has(key)) return
  void fetchTopicDetail(topicId, 1).catch(() => {})
}

export async function submitReply(topicId: string, content: string, once: string): Promise<TopicDetail> {
  const body = new URLSearchParams()
  body.set('content', content)
  body.set('once', once)

  const res = await fetch(`/t/${topicId}`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  })
  if (!res.ok) {
    throw new Error(`回帖请求失败 (HTTP ${res.status})`)
  }
  const html = await res.text()
  const doc = parseHtmlDocument(html)
  const problem = doc.querySelector('.problem li, .problem')?.textContent?.trim()
  if (problem) {
    throw new Error(problem)
  }
  const detail = parseTopicDetail(doc, topicId)
  // Invalidate older pages for this topic
  for (const k of Array.from(topicCache.keys())) {
    if (k.startsWith(`${topicId}:`)) topicCache.delete(k)
  }
  topicCache.set(`${topicId}:${detail.page}`, { data: detail, at: Date.now() })
  notifyUser(detail.user)
  return detail
}

export async function thankReply(replyId: string, once: string): Promise<boolean> {
  const res = await fetch(`/thank/reply/${replyId}?once=${encodeURIComponent(once)}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  })
  return res.ok
}

export async function thankTopic(topicId: string, once: string): Promise<boolean> {
  const res = await fetch(`/thank/topic/${topicId}?once=${encodeURIComponent(once)}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  })
  return res.ok
}

export async function toggleTopicFavorite(favoriteUrl: string, topicId: string): Promise<TopicDetail> {
  const res = await fetch(favoriteUrl, {
    method: 'GET',
    credentials: 'include',
  })
  if (!res.ok) throw new Error(`收藏操作失败 (HTTP ${res.status})`)
  return fetchTopicDetail(topicId, 1, { force: true })
}

export async function redeemDailyMission(): Promise<{ ok: boolean; message: string; user?: CurrentUser }> {
  const doc = await fetchHtml('/mission/daily')
  const info = parseDailyMission(doc)
  if (info.redeemed) {
    return {
      ok: true,
      message: info.streakText ? `今日已签到 · ${info.streakText}` : '今日登录奖励已领取',
    }
  }
  if (!info.redeemUrl) {
    return { ok: false, message: '未找到签到凭证，请先确认已登录 V2EX' }
  }
  const doneDoc = await fetchHtml(info.redeemUrl)
  const after = parseDailyMission(doneDoc)
  const refreshedHome = await fetchHtml('/')
  const refreshedList = parseTopicList(refreshedHome)
  notifyUser(refreshedList.user)
  return {
    ok: true,
    message: after.streakText ? `签到成功 · ${after.streakText}` : '已领取今日登录奖励',
    user: refreshedList.user,
  }
}

export async function fetchNotifications(): Promise<NotificationItem[]> {
  const doc = await fetchHtml('/notifications')
  const list = parseTopicList(doc)
  notifyUser(list.user)
  return parseNotifications(doc)
}

export async function fetchMemberProfile(username: string): Promise<MemberProfile> {
  const doc = await fetchHtml(`/member/${encodeURIComponent(username)}`)
  return parseMemberProfile(doc, username)
}
