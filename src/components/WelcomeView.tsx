import { ArrowUp, Cpu, Sparkles } from 'lucide-react'
import { useState } from 'react'
import type { CurrentUser, TopicSummary } from '../shared/types'
import { BrandMascotHero, BrandMascotPeek } from './Mascot'

interface WelcomeViewProps {
  user: CurrentUser
  hotTopics: TopicSummary[]
  modelPersona: string
  onSelectTopic: (topic: TopicSummary) => void
  onQuickJump: (input: string) => void
}

export function WelcomeView({
  user,
  hotTopics,
  modelPersona,
  onSelectTopic,
  onQuickJump,
}: WelcomeViewProps) {
  const [text, setText] = useState('')

  const submit = () => {
    const trimmed = text.trim()
    if (!trimmed) return
    onQuickJump(trimmed)
    setText('')
  }

  return (
    <div className="cv-root">
      <div className="cv-start">
        <div className="cv-start-inner">
          <div className="cv-start-head">
            <BrandMascotHero />
            <div>
              <h1 className="cv-start-title">今天想分析什么数据？</h1>
              <p className="cv-start-hint">
                {user.loggedIn
                  ? `已同步账号 @${user.username} · 从左侧任意点选帖子即可开始沉浸式对话阅读，或在下方输入 /t/帖子ID、/go/节点名 或关键词。`
                  : '从左侧列表点选任意 V2EX 帖子以 Workbuddy 对话形式阅读；输入 /t/ID 或节点名可直达，按 Alt+B 秒切工作模式。'}
              </p>
            </div>
          </div>

          <div className="cv-start-composer">
            <BrandMascotPeek />
            <div className="cv-composer">
              <textarea
                className="cv-composer-textarea"
                rows={2}
                value={text}
                placeholder="输入帖子 ID（如 1268658）、节点名（如 /go/claude）或关键词筛选当前频道…"
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    submit()
                  }
                }}
              />
              <div className="cv-toolbar">
                <div className="cv-pickers">
                  <span className="cv-pill is-emphasized">
                    <Sparkles size={13} />
                    <span>Agent</span>
                  </span>
                  <span className="cv-pill">
                    <Cpu size={13} />
                    <span>{modelPersona === '真实节点名' ? 'Claude Opus 4.6' : modelPersona}</span>
                  </span>
                </div>
                <div className="cv-toolbar-end">
                  <button
                    type="button"
                    className={`cv-send${text.trim() ? ' is-active' : ''}`}
                    disabled={!text.trim()}
                    onClick={submit}
                  >
                    <ArrowUp size={16} />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {hotTopics.length > 0 ? (
            <div className="cv-start-chips">
              {hotTopics.slice(0, 4).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="cv-start-chip"
                  onClick={() => onSelectTopic(t)}
                >
                  {t.title.length > 26 ? `${t.title.slice(0, 26)}…` : t.title}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
