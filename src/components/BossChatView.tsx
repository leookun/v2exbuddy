import { ArrowUp, ArrowUpRight, ChevronDown, Copy, Cpu, Sparkles, Terminal, ThumbsDown, ThumbsUp } from 'lucide-react'
import { useState } from 'react'
import type { BossChatSession } from '../shared/bossData'
import { BrandAvatar, DiamondIcon } from './Mascot'

interface BossChatViewProps {
  session: BossChatSession
  onToast: (msg: string) => void
}

function renderInlineText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={idx}>{part.slice(1, -1)}</code>
    }
    return part
  })
}

export function BossChatView({ session, onToast }: BossChatViewProps) {
  const [thinkingOpen, setThinkingOpen] = useState(false)
  const [stepsOpen, setStepsOpen] = useState(true)
  const [draft, setDraft] = useState('')

  return (
    <div className="cv-root">
      <div className="cv-feed-scroll">
        <div className="cv-column">
          {/* User Prompt */}
          <div className="cv-user-row">
            <div className="cv-user-wrap">
              <div className="cv-user">{session.userPrompt}</div>
              <div className="cv-user-toolbar">
                <span className="cv-msg-time">10:02</span>
              </div>
            </div>
          </div>

          {/* DataBuddy Assistant Response */}
          <div>
            <div className="cv-assistant-head">
              <BrandAvatar size={26} />
              <span className="cv-assistant-name">Workbuddy</span>
            </div>

            <div>
              <button
                type="button"
                className={`cv-step-header${thinkingOpen ? ' is-expanded' : ''}`}
                onClick={() => setThinkingOpen((o) => !o)}
              >
                <Sparkles size={14} />
                <span>{session.thinkingTitle}</span>
                <ChevronDown size={13} className="cv-step-chevron" />
              </button>
              {thinkingOpen ? <div className="cv-thinking-body">{session.thinkingBody}</div> : null}
            </div>

            <div>
              <button
                type="button"
                className={`cv-step-header${stepsOpen ? ' is-expanded' : ''}`}
                onClick={() => setStepsOpen((o) => !o)}
              >
                <Terminal size={14} />
                <span>已完成 {session.duration} · 执行 {session.steps.length} 步操作</span>
                <ChevronDown size={13} className="cv-step-chevron" />
              </button>
              {stepsOpen ? (
                <div className="cv-step-body">
                  {session.steps.map((st, idx) => (
                    <div key={idx}>
                      <div className="cv-tool-row-line" style={{ marginBottom: 4 }}>
                        <span>{st.verb}</span>
                        <span className="cv-tool-row-mono">{st.target}</span>
                        <span style={{ marginLeft: 'auto', fontSize: 11.5 }}>{st.detail}</span>
                      </div>
                      <div className="cv-tool-inner">{st.output}</div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          <div className="cv-md">
            <p>{renderInlineText(session.summaryMd.intro)}</p>
            <ul>
              {session.summaryMd.findings.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>

            <table>
              <thead>
                <tr>
                  {session.summaryMd.tableHeaders.map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {session.summaryMd.tableRows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>

            <pre>
              <code>{session.summaryMd.sql}</code>
            </pre>

            <p>{session.summaryMd.conclusion}</p>
          </div>

          <div className="cv-finished-stack">
            <div className="cv-feedback-row">
              <div className="cv-feedback-icons">
                <button
                  type="button"
                  className="cv-fb-btn"
                  onClick={() => onToast('分析结论已复制')}
                >
                  <Copy size={15} />
                </button>
                <button type="button" className="cv-fb-btn">
                  <ThumbsUp size={15} />
                </button>
                <button type="button" className="cv-fb-btn">
                  <ThumbsDown size={15} />
                </button>
              </div>
              <div className="cv-feedback-meta">
                <span className="cv-credit-chip">
                  <span>已消耗</span>
                  <DiamondIcon size={12} />
                  <span>{session.tokens}</span>
                </span>
                <span className="cv-credit-chip">
                  <Cpu size={13} />
                  <span>{session.model}</span>
                </span>
                <span>10:04</span>
              </div>
            </div>

            <div className="cv-followup-stack">
              {session.followUps.map((f) => (
                <button
                  key={f}
                  type="button"
                  className="cv-followup-pill"
                  onClick={() => setDraft(f)}
                >
                  <span>{f}</span>
                  <ArrowUpRight size={14} className="cv-followup-arrow" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="cv-bottom">
        <div className="cv-bottom-column">
          <div className="cv-composer">
            <textarea
              className="cv-composer-textarea"
              rows={2}
              value={draft}
              placeholder="输入你的分析问题  ·  可拖入或粘贴文件"
              onChange={(e) => setDraft(e.target.value)}
            />
            <div className="cv-toolbar">
              <div className="cv-pickers">
                <span className="cv-pill is-emphasized">
                  <Sparkles size={13} />
                  <span>Agent</span>
                </span>
                <span className="cv-pill">
                  <Cpu size={13} />
                  <span>{session.model}</span>
                </span>
              </div>
              <div className="cv-toolbar-end">
                <button
                  type="button"
                  className={`cv-send${draft.trim() ? ' is-active' : ''}`}
                  disabled={!draft.trim()}
                  onClick={() => {
                    onToast('已加入分析队列')
                    setDraft('')
                  }}
                >
                  <ArrowUp size={16} />
                </button>
              </div>
            </div>
          </div>
          <div className="cv-disclaimer">AI 生成结果仅供参考，关键业务数据请核对原始文件</div>
        </div>
      </div>
    </div>
  )
}
