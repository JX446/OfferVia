import { useState, useEffect, useSyncExternalStore } from 'react'
import { evaluateBrainTeaser, hintForBrainTeaser } from '../services/ai'
import { subscribeProgress, getProgressSnapshot, togglePassed, markPracticed } from '../services/progress'
import type { Library } from '../services/library'
import { renderMarkdown } from '../utils/markdown'
import './BrainTeaserView.css'

const DIFF_LABEL = { easy: '简单', medium: '中等', hard: '困难' }
const DIFF_CLS = { easy: 'diff-easy', medium: 'diff-medium', hard: 'diff-hard' }

interface Props {
  teaserId: number
  library: Library
}

export default function BrainTeaserView({ teaserId, library }: Props) {
  const teaser = library.brainteaser.find(q => q.id === teaserId) ?? library.brainteaser[0]
  const progress = useSyncExternalStore(subscribeProgress, getProgressSnapshot)
  const passed = progress[`brainteaser:${teaser.id}`] === 'passed'

  const [showHint, setShowHint] = useState(false)
  const [showAnswer, setShowAnswer] = useState(false)
  const [userAnswer, setUserAnswer] = useState('')
  const [aiResult, setAiResult] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  const [aiHint, setAiHint] = useState('')
  const [hintLoading, setHintLoading] = useState(false)
  const [hintError, setHintError] = useState('')

  useEffect(() => {
    setShowHint(false)
    setShowAnswer(false)
    setUserAnswer('')
    setAiResult('')
    setAiError('')
    setAiHint('')
    setHintError('')
  }, [teaser.id])

  async function handleEvaluate() {
    if (!userAnswer.trim()) return
    setAiLoading(true)
    setAiResult('')
    setAiError('')
    try {
      const result = await evaluateBrainTeaser(teaser.question, userAnswer)
      setAiResult(result)
      markPracticed('brainteaser', teaser.id)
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
      const result = await hintForBrainTeaser(teaser.question)
      setAiHint(result)
    } catch (e) {
      setHintError((e as Error).message)
    } finally {
      setHintLoading(false)
    }
  }

  return (
    <div className="bt-detail">
      <div className="bt-detail-top">
        <div className="bt-meta">
          <span className="bagu-cat-tag">{teaser.category}</span>
          <span className={`diff-badge lg ${DIFF_CLS[teaser.difficulty]}`}>{DIFF_LABEL[teaser.difficulty]}</span>
        </div>
        <h1 className="bt-question">{teaser.question}</h1>
      </div>

      <div className="bt-hint-row">
        <button
          className={`bt-hint-btn ${showHint ? 'active' : ''}`}
          onClick={() => setShowHint(v => !v)}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          {showHint ? '隐藏提示' : '显示提示'}
        </button>
      </div>

      {showHint && (
        <div className="hint-card">
          <span className="hint-icon">💡</span>
          <div>
            <div className="hint-label">提示</div>
            <p className="hint-text">{teaser.hint}</p>
          </div>
        </div>
      )}

      <div className="answer-editor-section">
        <div className="editor-header-row">
          <span className="section-label">你的解题思路</span>
          <span className="editor-hint">写下思路后，可让 AI 评价</span>
        </div>
        <textarea
          className="answer-textarea"
          placeholder="在这里写下你的解题思路和答案…"
          value={userAnswer}
          onChange={e => setUserAnswer(e.target.value)}
          rows={5}
        />
        <div className="editor-actions">
          <button
            className="judge-btn"
            onClick={handleEvaluate}
            disabled={aiLoading || !userAnswer.trim()}
          >
            {aiLoading
              ? <><span className="btn-spinner" /> 评价中…</>
              : <><span>✦</span> AI 评价</>}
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
            onClick={() => togglePassed('brainteaser', teaser.id)}
          >
            {passed ? '✓ 已掌握' : '标记已掌握'}
          </button>
          <button
            className={`ref-btn ${showAnswer ? 'active' : ''}`}
            onClick={() => setShowAnswer(v => !v)}
          >
            {showAnswer ? '隐藏解析' : '揭示答案'}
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

      {showAnswer && (
        <div className="answer-card">
          <div className="answer-card-header">
            <span className="section-label">解析</span>
            <button className="hide-btn" onClick={() => setShowAnswer(false)}>收起</button>
          </div>
          <div
            className="answer-content"
            dangerouslySetInnerHTML={{ __html: renderMarkdown(teaser.answer) }}
          />
        </div>
      )}
    </div>
  )
}
