export type ThemeMode = 'system' | 'light' | 'dark'
export type ImageStealthMode = 'chip' | 'blur' | 'show'
export type ReplyFilterMode = 'all' | 'op' | 'thanks' | 'thread'
export type ReplyShortcut = 'mod-enter' | 'enter'

export interface TopicSummary {
  id: string
  title: string
  url: string
  nodeSlug: string
  nodeTitle: string
  author: string
  authorAvatar?: string
  lastReplyBy?: string
  timeText: string
  timeTitle?: string
  replyCount: number
  votes: number
}

export interface ExtensionSettings {
  enabled: boolean
  theme: ThemeMode
  imageMode: ImageStealthMode
  tabTitle: string
  modelPersona: string
  hideAvatars: boolean
  showFakeMetrics: boolean
  syncUrl: boolean
  sidebarWidth: number
  sidePanelWidth: number
  sidebarOpen: boolean
  replyShortcut: ReplyShortcut
  pinnedTopicIds: string[]
  pinnedTopics: Record<string, TopicSummary>
  readReplies: Record<string, number>
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  enabled: true,
  theme: 'system',
  imageMode: 'chip',
  tabTitle: 'Workbuddy',
  modelPersona: 'Claude Opus 4.6',
  hideAvatars: true,
  showFakeMetrics: true,
  syncUrl: true,
  sidebarWidth: 272,
  sidePanelWidth: 380,
  sidebarOpen: true,
  replyShortcut: 'mod-enter',
  pinnedTopicIds: [],
  pinnedTopics: {},
  readReplies: {},
}

export const MODEL_PERSONAS = [
  'Claude Opus 4.6',
  'DeepSeek-R1',
  'GPT-5.2',
  'Gemini 3 Pro',
  'Qwen3-Max',
  '真实节点名',
] as const

export interface BalanceInfo {
  gold: number
  silver: number
  bronze: number
}

export interface CurrentUser {
  loggedIn: boolean
  username: string
  avatar?: string
  tagline?: string
  unreadCount: number
  nodesFav: number
  topicsFav: number
  followingCount: number
  balance: BalanceInfo
  dailyMissionAvailable: boolean
  once?: string
  memberUrl?: string
  signinUrl: string
}

export interface TabItem {
  id: string
  label: string
  href: string
  current?: boolean
}

export interface TopicListResult {
  topics: TopicSummary[]
  tabs: TabItem[]
  secondaryTabs: TabItem[]
  activeTabLabel?: string
  page: number
  totalPages: number
  nextPageUrl?: string
  user?: CurrentUser
}

export interface SubtleItem {
  index: number
  meta: string
  contentHtml: string
  contentText: string
}

export interface ReplyItem {
  id: string
  floor: number
  author: string
  authorAvatar?: string
  isOp: boolean
  timeText: string
  timeTitle?: string
  thanks: number
  thanked: boolean
  contentHtml: string
  contentText: string
  mentions: string[]
}

export interface TopicDetail {
  id: string
  title: string
  url: string
  nodeSlug: string
  nodeTitle: string
  author: string
  authorAvatar?: string
  timeText: string
  timeTitle?: string
  views: number
  votes: number
  replyCount: number
  contentHtml: string
  contentText: string
  subtles: SubtleItem[]
  replies: ReplyItem[]
  page: number
  totalPages: number
  favorited: boolean
  favoriteUrl?: string
  thanked: boolean
  once?: string
  canReply: boolean
  user?: CurrentUser
}

export interface NotificationItem {
  id: string
  actor: string
  actionText: string
  topicId?: string
  topicTitle: string
  topicUrl?: string
  timeText: string
  payloadText?: string
}

export interface MemberProfile {
  username: string
  avatar?: string
  tagline?: string
  memberMeta: string
  activityRank?: string
  recentTopics: TopicSummary[]
  recentReplies: Array<{
    topicId?: string
    topicTitle: string
    topicUrl?: string
    timeText: string
    contentText: string
  }>
}

export interface ChannelPreset {
  id: string
  label: string
  workAlias: string
  href: string
}

export const PRIMARY_CHANNELS: ChannelPreset[] = [
  { id: 'hot', label: '最热', workAlias: '核心异常', href: '/?tab=hot' },
  { id: 'all', label: '全部', workAlias: '全量会话', href: '/?tab=all' },
  { id: 'tech', label: '技术', workAlias: '工程研发', href: '/?tab=tech' },
  { id: 'creative', label: '创意', workAlias: '产品设计', href: '/?tab=creative' },
  { id: 'apple', label: 'Apple', workAlias: '终端生态', href: '/?tab=apple' },
  { id: 'play', label: '好玩', workAlias: '探索实验', href: '/?tab=play' },
  { id: 'jobs', label: '酷工作', workAlias: '组织招聘', href: '/?tab=jobs' },
  { id: 'deals', label: '交易', workAlias: '采买评估', href: '/?tab=deals' },
  { id: 'qna', label: '问与答', workAlias: '专题咨询', href: '/?tab=qna' },
  { id: 'recent', label: '最近', workAlias: '实时流水', href: '/recent' },
]

export const QUICK_NODES: Array<{ slug: string; title: string; group: string }> = [
  { slug: 'programmer', title: '程序员', group: '技术' },
  { slug: 'claude', title: 'Claude', group: 'AI' },
  { slug: 'openai', title: 'OpenAI', group: 'AI' },
  { slug: 'localllm', title: 'Local LLM', group: 'AI' },
  { slug: 'python', title: 'Python', group: '技术' },
  { slug: 'go', title: 'Go', group: '技术' },
  { slug: 'idev', title: 'iDev', group: '技术' },
  { slug: 'cloud', title: '云计算', group: '技术' },
  { slug: 'macos', title: 'macOS', group: 'Apple' },
  { slug: 'iphone', title: 'iPhone', group: 'Apple' },
  { slug: 'create', title: '分享创造', group: '创意' },
  { slug: 'ideas', title: '奇思妙想', group: '创意' },
  { slug: 'share', title: '分享发现', group: '综合' },
  { slug: 'qna', title: '问与答', group: '综合' },
  { slug: 'career', title: '职场话题', group: '职场' },
  { slug: 'jobs', title: '酷工作', group: '职场' },
  { slug: 'invest', title: '投资', group: '生活' },
  { slug: 'chamber', title: '生活', group: '生活' },
  { slug: 'hardware', title: '硬件', group: '综合' },
  { slug: 'bb', title: '宽带症候群', group: '技术' },
]
