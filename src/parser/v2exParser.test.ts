import { describe, expect, it } from 'vitest'
import {
  parseCurrentUser,
  parseDailyMission,
  parseHtmlDocument,
  parseTopicDetail,
  parseTopicList,
  sanitizeContentHtml,
} from './v2exParser'

const SAMPLE_HOME_LOGGED_IN = `
<html>
<body>
  <div id="Top">
    <div class="tools">
      <a href="/">首页</a>
      <a href="/member/demo_user">demo_user</a>
    </div>
  </div>
  <div id="Rightbar">
    <div class="box">
      <div class="cell">
        <a href="/member/demo_user"><img src="https://cdn.v2ex.com/avatar/test.png" class="avatar" alt="demo_user" /></a>
        <span class="bigger"><a href="/member/demo_user">demo_user</a></span>
        <div class="sep5"></div>
        <span class="fade">Data Agent Builder</span>
        <a href="/my/nodes"><span class="bigger">12</span></a>
        <a href="/my/topics"><span class="bigger">34</span></a>
        <a href="/my/following"><span class="bigger">8</span></a>
      </div>
      <div class="cell">
        <a href="/notifications">3 条未读提醒</a>
        <div class="balance_area">
          2 <img src="/static/img/gold@2x.png" alt="G" />
          45 <img src="/static/img/silver@2x.png" alt="S" />
          78 <img src="/static/img/bronze@2x.png" alt="B" />
        </div>
      </div>
    </div>
    <div class="box">
      <div class="inner"><a href="/mission/daily">领取今日的登录奖励</a></div>
    </div>
  </div>
  <div id="Main">
    <div class="box">
      <div class="inner" id="Tabs">
        <a href="/?tab=tech" class="tab_current">技术</a>
        <a href="/?tab=hot" class="tab">最热</a>
      </div>
      <div class="cell" id="SecondaryTabs">
        <a href="/go/claude">Claude</a>
        <a href="/go/openai">OpenAI</a>
      </div>
      <div class="cell item">
        <table><tr>
          <td><a href="/member/renyiqiu"><img src="https://cdn.v2ex.com/avatar/a.png" class="avatar" alt="renyiqiu" /></a></td>
          <td>
            <span class="item_title"><a href="/t/1268658#reply6" class="topic-link">容我再发一贴，又重置了</a></span>
            <span class="topic_info">
              <div class="votes">3</div>
              <a class="node" href="/go/openai">OpenAI</a>
              <strong><a href="/member/renyiqiu">renyiqiu</a></strong>
              <span title="2026-12-30 10:07:42 +08:00">1 min ago</span>
              Lastly replied by <strong><a href="/member/henry5675345">henry5675345</a></strong>
            </span>
          </td>
          <td><a href="/t/1268658#reply6" class="count_livid">6</a></td>
        </tr></table>
      </div>
    </div>
  </div>
</body>
</html>
`

const SAMPLE_TOPIC_HTML = `
<html>
<body>
  <div id="Main">
    <div class="box">
      <div class="header">
        <div class="fr"><a href="/member/renyiqiu"><img src="https://cdn.v2ex.com/avatar/op.png" class="avatar" alt="renyiqiu" /></a></div>
        <div><a href="/">V2EX</a> › <a href="/go/openai">OpenAI</a></div>
        <h1>容我再发一贴，又重置了</h1>
        <div id="topic_1268658_votes" class="votes">5</div>
        <small class="gray"><a href="/member/renyiqiu">renyiqiu</a> · <span title="2026-12-30 09:43:18 +08:00">25 mins ago</span> · 427 views</small>
      </div>
      <div class="cell">
        <div class="topic_content"><div class="markdown_body"><p>刚刚发现额度又重置了<img src="https://i.imgur.com/demo.png" alt="screenshot" /></p><script>alert(1)</script></div></div>
      </div>
      <div class="subtle">
        <span class="fade">第 1 条附言 · 10 分钟前</span>
        <div class="topic_content">补充一下是 Plus 套餐</div>
      </div>
      <div class="topic_buttons">
        <a href="/favorite/topic/1268658?once=98765">加入收藏</a>
      </div>
    </div>
    <div class="box">
      <div class="cell"><span class="gray">180 条回复</span></div>
      <div class="cell"><a class="page_current">1</a><a href="?p=2" class="page_normal">2</a><input class="page_input" max="2" /></div>
      <div id="r_18437981" class="cell">
        <table><tr>
          <td><img src="https://cdn.v2ex.com/avatar/r1.png" class="avatar" alt="mathiashu4" /></td>
          <td>
            <strong><a href="/member/mathiashu4">mathiashu4</a></strong>
            <div class="badges"></div>
            <span class="ago" title="2026-12-30 09:46:45 +08:00">22 mins ago</span>
            <span class="small fade">♥ 7</span>
            <span class="no">1</span>
            <div class="reply_content"><p>已重置</p></div>
          </td>
        </tr></table>
      </div>
      <div id="r_18437996" class="cell">
        <table><tr>
          <td><img src="https://cdn.v2ex.com/avatar/op.png" class="avatar" alt="renyiqiu" /></td>
          <td>
            <strong><a href="/member/renyiqiu">renyiqiu</a></strong>
            <div class="badges">OP</div>
            <span class="ago" title="2026-12-30 09:49:18 +08:00">19 mins ago</span>
            <span class="no">2</span>
            <div class="reply_content"><p>@<a href="/member/mathiashu4">mathiashu4</a> 看来是全量刷新了</p></div>
          </td>
        </tr></table>
      </div>
    </div>
    <div class="box">
      <form action="/t/1268658" method="post">
        <input type="hidden" name="once" value="98765" />
        <textarea name="content"></textarea>
      </form>
    </div>
  </div>
</body>
</html>
`

describe('v2exParser', () => {
  it('parses logged-in current user info, balance, unread notifications, and daily mission', () => {
    const doc = parseHtmlDocument(SAMPLE_HOME_LOGGED_IN)
    const user = parseCurrentUser(doc)
    expect(user.loggedIn).toBe(true)
    expect(user.username).toBe('demo_user')
    expect(user.tagline).toBe('Data Agent Builder')
    expect(user.unreadCount).toBe(3)
    expect(user.nodesFav).toBe(12)
    expect(user.topicsFav).toBe(34)
    expect(user.followingCount).toBe(8)
    expect(user.balance).toEqual({ gold: 2, silver: 45, bronze: 78 })
    expect(user.dailyMissionAvailable).toBe(true)
  })

  it('parses homepage topic list, primary tabs, and secondary nodes', () => {
    const doc = parseHtmlDocument(SAMPLE_HOME_LOGGED_IN)
    const list = parseTopicList(doc)
    expect(list.activeTabLabel).toBe('技术')
    expect(list.tabs).toHaveLength(2)
    expect(list.secondaryTabs).toHaveLength(2)
    expect(list.topics).toHaveLength(1)
    expect(list.topics[0]).toMatchObject({
      id: '1268658',
      title: '容我再发一贴，又重置了',
      nodeSlug: 'openai',
      nodeTitle: 'OpenAI',
      author: 'renyiqiu',
      lastReplyBy: 'henry5675345',
      replyCount: 6,
      votes: 3,
    })
  })

  it('parses topic detail, subtles, replies, OP flags, mentions, pagination, and reply once', () => {
    const doc = parseHtmlDocument(SAMPLE_TOPIC_HTML)
    const detail = parseTopicDetail(doc, '1268658')
    expect(detail.title).toBe('容我再发一贴，又重置了')
    expect(detail.author).toBe('renyiqiu')
    expect(detail.nodeSlug).toBe('openai')
    expect(detail.views).toBe(427)
    expect(detail.replyCount).toBe(180)
    expect(detail.page).toBe(1)
    expect(detail.totalPages).toBe(2)
    expect(detail.once).toBe('98765')
    expect(detail.canReply).toBe(true)
    expect(detail.subtles).toHaveLength(1)
    expect(detail.subtles[0].contentText).toBe('补充一下是 Plus 套餐')
    expect(detail.replies).toHaveLength(2)
    expect(detail.replies[0]).toMatchObject({
      id: '18437981',
      floor: 1,
      author: 'mathiashu4',
      isOp: false,
      thanks: 7,
    })
    expect(detail.replies[1]).toMatchObject({
      id: '18437996',
      floor: 2,
      author: 'renyiqiu',
      isOp: true,
      mentions: ['mathiashu4'],
    })
  })

  it('sanitizes dangerous tags and turns images into stealth chips', () => {
    const chip = sanitizeContentHtml(
      '<p>hello <img src="https://i.imgur.com/demo.png" alt="cat" /></p><script>evil()</script><a href="/member/alice">alice</a>',
      'chip',
    )
    expect(chip.html).not.toContain('<script')
    expect(chip.html).not.toContain('<img')
    expect(chip.html).toContain('class="v2-img-chip"')
    expect(chip.html).toContain('data-v2-member="alice"')
    expect(chip.images).toHaveLength(1)

    const blur = sanitizeContentHtml('<img src="https://i.imgur.com/demo.png" />', 'blur')
    expect(blur.html).toContain('v2-img-wrap is-blur')

    const linkedImg = sanitizeContentHtml('<a href="https://i.imgur.com/demo.png"><img src="https://i.imgur.com/demo.png" /></a>', 'chip')
    expect(linkedImg.html).not.toContain('<a')
    expect(linkedImg.html).toContain('v2-img-chip')

    const injectedCopyIcon = sanitizeContentHtml(
      '<pre><code>hello world</code><button class="copy-btn"><img src="data:image/svg+xml,<svg/>" /></button></pre><div class="copy-code"><img src="/static/img/copy.svg" /></div>',
      'show',
    )
    expect(injectedCopyIcon.html).not.toContain('<img')
    expect(injectedCopyIcon.html).not.toContain('v2-img-wrap')
    expect(injectedCopyIcon.images).toHaveLength(0)
  })

  it('parses daily mission redeem URL', () => {
    const doc = parseHtmlDocument(
      '<div id="Main"><div class="box"><input type="button" onclick="location.href = \'/mission/daily/redeem?once=54321\';" />已连续登录 42 天</div></div>',
    )
    const m = parseDailyMission(doc)
    expect(m.redeemed).toBe(false)
    expect(m.redeemUrl).toBe('/mission/daily/redeem?once=54321')
    expect(m.streakText).toBe('已连续登录 42 天')
  })
})
