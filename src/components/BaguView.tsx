import { useState, useEffect, useSyncExternalStore } from 'react'
import { evaluateBagu, hintForBagu } from '../services/ai'
import { subscribeProgress, getProgressSnapshot, togglePassed, markPracticed } from '../services/progress'
import type { Library } from '../services/library'
import { renderMarkdown } from '../utils/markdown'
import './BaguView.css'

const DIFF_MAP = { junior: '初级', mid: '中级', senior: '高级' }
const DIFF_CLS = { junior: 'diff-easy', mid: 'diff-medium', senior: 'diff-hard' }

interface Props {
  questionId: number
  library: Library
}

export default function BaguView({ questionId, library }: Props) {
  const question = library.bagu.find(q => q.id === questionId) ?? library.bagu[0]
  const progress = useSyncExternalStore(subscribeProgress, getProgressSnapshot)
  const passed = progress[`bagu:${question.id}`] === 'passed'

  const [revealed, setRevealed] = useState(false)
  const [userAnswer, setUserAnswer] = useState('')
  const [aiResult, setAiResult] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  const [aiHint, setAiHint] = useState('')
  const [hintLoading, setHintLoading] = useState(false)
  const [hintError, setHintError] = useState('')

  useEffect(() => {
    setRevealed(false)
    setUserAnswer('')
    setAiResult('')
    setAiError('')
    setAiHint('')
    setHintError('')
  }, [question.id])

  async function handleEvaluate() {
    if (!userAnswer.trim()) return
    setAiLoading(true)
    setAiResult('')
    setAiError('')
    try {
      const result = await evaluateBagu(question.question, userAnswer)
      setAiResult(result)
      markPracticed('bagu', question.id)
    } catch (e) {
      setAiError((e as Error).message)
    } finally {
      setAiLoading(false)
    }
  }

  async function handleHint() {
    setHintLoading(true)
    setAiHint('')
    setHintError('')
    try {
      const result = await hintForBagu(question.question)
      setAiHint(result)
    } catch (e) {
      setHintError((e as Error).message)
    } finally {
      setHintLoading(false)
    }
  }

  return (
    <div className="bagu-detail">
      <div className="bagu-detail-top">
        <div className="bagu-meta">
          <span className="bagu-cat-tag">{question.category}</span>
          <span className={`diff-badge lg ${DIFF_CLS[question.difficulty]}`}>{DIFF_MAP[question.difficulty]}</span>
        </div>
        <h1 className="bagu-question">{question.question}</h1>
        <div className="keypoint-row">
          <span className="kp-label">考察要点：</span>
          {question.keyPoints.map(k => (
            <span key={k} className="kp-tag">{k}</span>
          ))}
        </div>
      </div>

      <div className="answer-editor-section">
        <div className="editor-header-row">
          <span className="section-label">你的回答</span>
          <span className="editor-hint">输入你的理解后，点击 AI 评价</span>
        </div>
        <textarea
          className="answer-textarea"
          placeholder="在这里写下你对这道题的理解和回答…"
          value={userAnswer}
          onChange={e => setUserAnswer(e.target.value)}
          rows={6}
        />
        <div className="editor-actions">
          <button
            className="judge-btn"
            onClick={handleEvaluate}
            disabled={aiLoading || !userAnswer.trim()}
          >
            {aiLoading ? (
              <><span className="btn-spinner" /> 评价中…</>
            ) : (
              <><span>✦</span> AI 评价</>
            )}
          </button>
          <button
            className="hint-ai-btn"
            onClick={handleHint}
            disabled={hintLoading}
          >
            {hintLoading ? <><span className="btn-spinner-yellow" /> 提示中…</> : <>💡 AI 提示</>}
          </button>
          <button
            className="reset-btn"
            onClick={() => { setUserAnswer(''); setAiResult(''); setAiError('') }}
          >清空</button>
          <button
            className={`pass-btn ${passed ? 'active' : ''}`}
            onClick={() => togglePassed('bagu', question.id)}
          >
            {passed ? '✓ 已掌握' : '标记已掌握'}
          </button>
          <button
            className={`ref-btn ${revealed ? 'active' : ''}`}
            onClick={() => setRevealed(v => !v)}
          >
            {revealed ? '隐藏参考答案' : '查看参考答案'}
          </button>
        </div>
      </div>

      {(hintLoading || aiHint || hintError) && (
        <div className={`ai-result-block ${hintLoading ? 'loading' : hintError ? 'error' : 'hint-style'}`}>
          {hintLoading && <><span className="ai-spinner" /><span>AI 正在生成提示…</span></>}
          {hintError && <span>{hintError}</span>}
          {aiHint && (
            <>
              <div className="ai-result-header"><span className="ai-label hint-label-color">AI 提示</span></div>
              <div className="ai-result-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(aiHint) }} />
            </>
          )}
        </div>
      )}

      {(aiLoading || aiResult || aiError) && (
        <div className={`ai-result-block ${aiLoading ? 'loading' : aiError ? 'error' : 'success'}`}>
          {aiLoading && <><span className="ai-spinner" /><span>AI 正在评价中…</span></>}
          {aiError && <span>{aiError}</span>}
          {aiResult && (
            <>
              <div className="ai-result-header"><span className="ai-label">AI 评价结果</span></div>
              <div className="ai-result-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(aiResult) }} />
            </>
          )}
        </div>
      )}

      {revealed && (
        <div className="bagu-answer-block">
          <div className="answer-header">
            <span className="section-label">参考答案</span>
            <button className="hide-btn" onClick={() => setRevealed(false)}>收起</button>
          </div>
          <div
            className="answer-content"
            dangerouslySetInnerHTML={{ __html: renderMarkdown(question.answer) }}
          />
        </div>
      )}
    </div>
  )
}
