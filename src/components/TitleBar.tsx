import type { BossChatSession } from '../shared/bossData'
import type { CurrentUser, TopicDetail } from '../shared/types'

interface TitleBarProps {
  user: CurrentUser
  activeTopic: TopicDetail | null
  bossMode: boolean
  bossSession: BossChatSession
  onInspectUser: (username: string) => void
  onSelectNode: (slug: string, title: string) => void
}

export function TitleBar({
  user,
  activeTopic,
  bossMode,
  bossSession,
  onInspectUser,
  onSelectNode,
}: TitleBarProps) {
  return (
    <header className="main-title-bar">
      {bossMode ? (
        <span className="main-title" title={bossSession.title}>
          {bossSession.title}
        </span>
      ) : activeTopic ? (
        <div className="main-title-group">
          <span className="main-title" title={activeTopic.title}>
            {activeTopic.title}
          </span>
          <span className="main-title-sep">·</span>
          <button
            type="button"
            className="main-title-sub is-clickable"
            title={`查看发帖人 @${activeTopic.author} 的档案`}
            onClick={() => onInspectUser(activeTopic.author)}
          >
            @{activeTopic.author}
          </button>
          <span className="main-title-sep">·</span>
          <button
            type="button"
            className="main-title-sub is-clickable"
            title={`切换到节点 /go/${activeTopic.nodeSlug}`}
            onClick={() => onSelectNode(activeTopic.nodeSlug, activeTopic.nodeTitle)}
          >
            {activeTopic.nodeTitle}
          </button>
        </div>
      ) : (
        <div className="main-title-group">
          <span className="main-title">{user.loggedIn ? user.username : '新对话'}</span>
          {user.loggedIn ? (
            <button
              type="button"
              className="main-title-sub is-clickable"
              onClick={() => onInspectUser(user.username)}
            >
              {user.tagline || '个人档案'}
            </button>
          ) : (
            <a className="main-title-sub is-clickable" href={user.signinUrl}>
              未登录
            </a>
          )}
        </div>
      )}
    </header>
  )
}
