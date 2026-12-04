import { useState } from 'react'
import type { ReactNode } from 'react'
import { renderMarkdown } from '../utils/markdown'

const actions = {
  evaluation: { label: 'AI 评价', pending: '评价中…', button: 'judge-btn', title: 'AI 评价结果' },
  hint: { label: 'AI 提示', pending: '生成提示中…', button: 'hint-ai-btn', title: 'AI 提示' },
}

type Action = keyof typeof actions

interface AiActionProps {
  action: Action
  loading: boolean
  disabled?: boolean
  onClick: () => void
}

export function AiActionButton({ action, loading, disabled, onClick }: AiActionProps) {
  const { label, pending, button } = actions[action]
  return (
    <button className={button} onClick={onClick} disabled={disabled || loading}>
      {loading && <span className="practice-spinner" aria-hidden="true" />}
      {loading ? pending : label}
    </button>
  )
}

interface AiFeedbackProps {
  action: Action
  loading: boolean
  result: string
  error: string
}

export function AiFeedback({ action, loading, result, error }: AiFeedbackProps) {
  if (!loading && !result && !error) return null

  return (
    <section className={`ai-result ai-result--${action}`} aria-label={actions[action].title}>
      <header className="ai-result-header">{actions[action].title}</header>
      {loading ? (
        <div className="ai-result-status" role="status">{actions[action].pending}</div>
      ) : error ? (
        <div className="ai-result-status ai-result-error" role="alert">{error}</div>
      ) : (
        <div className="ai-result-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(result) }} />
      )}
    </section>
  )
}

export function MasteryButton({ mastered, onClick }: { mastered: boolean; onClick: () => void }) {
  return (
    <button className={`pass-btn ${mastered ? 'active' : ''}`} aria-pressed={mastered} onClick={onClick}>
      {mastered ? '✓ 已掌握' : '标记为已掌握'}
    </button>
  )
}

export function PracticeHelp({ hint, children }: { hint: string; children: ReactNode }) {
  const [showHint, setShowHint] = useState(false)
  const [showAnswer, setShowAnswer] = useState(false)

  return (
    <div className="practice-help">
      <div className="practice-help-actions">
        <button className="action-btn hint-toggle" type="button" aria-expanded={showHint} onClick={() => setShowHint(value => !value)}>
          {showHint ? '隐藏提示' : '显示提示'}
        </button>
        <button className="action-btn reference-toggle" type="button" aria-expanded={showAnswer} onClick={() => setShowAnswer(value => !value)}>
          {showAnswer ? '隐藏参考答案' : '查看参考答案'}
        </button>
      </div>
      {showHint && <div className="practice-hint">{hint}</div>}
      {showAnswer && children}
    </div>
  )
}
