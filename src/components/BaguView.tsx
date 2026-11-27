import { useState, useMemo } from 'react'
import { baguQuestions } from '../data/bagu'
import type { BaguQuestion } from '../data/bagu'
import { evaluateBagu, hintForBagu } from '../services/ai'
import './BaguView.css'

const CATEGORIES = ['全部', ...Array.from(new Set(baguQuestions.map(q => q.category)))]
const DIFF_MAP = { junior: '初级', mid: '中级', senior: '高级' }
const DIFF_CLS = { junior: 'diff-easy', mid: 'diff-medium', senior: 'diff-hard' }

function renderMarkdown(text: string) {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/```[\w]*\n([\s\S]*?)```/g, '<pre class="inline-code"><code>$1</code></pre>')
    .replace(/\n/g, '<br/>')
}

export default function BaguView() {
  const [cat, setCat] = useState('全部')
  const [selected, setSelected] = useState<BaguQuestion>(baguQuestions[0])
  const [revealed, setRevealed] = useState(false)
  const [userAnswer, setUserAnswer] = useState('')
  const [aiResult, setAiResult] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  const [aiHint, setAiHint] = useState('')
  const [hintLoading, setHintLoading] = useState(false)
  const [hintError, setHintError] = useState('')

  const filtered = useMemo(() =>
    baguQuestions.filter(q => cat === '全部' || q.category === cat),
    [cat])

  function pick(q: BaguQuestion) {
    setSelected(q)
    setRevealed(false)
    setUserAnswer('')
    setAiResult('')
    setAiError('')
    setAiHint('')
    setHintError('')
  }

  async function handleEvaluate() {
    if (!userAnswer.trim()) return
    setAiLoading(true)
    setAiResult('')
    setAiError('')
    try {
      const result = await evaluateBagu(selected.question, userAnswer)
      setAiResult(result)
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
      const result = await hintForBagu(selected.question)
      setAiHint(result)
    } catch (e) {
      setHintError((e as Error).message)
    } finally {
      setHintLoading(false)
    }
  }

  return (
    <div className="bagu-layout">
      <div className="bagu-list-panel">
        <div className="panel-header">
          <h2 className="panel-title">LLM 八股题</h2>
          <div className="cat-scroll">
            {CATEGORIES.map(c => (
              <button
                key={c}
                className={`cat-btn ${cat === c ? 'active' : ''}`}
                onClick={() => setCat(c)}
              >{c}</button>
            ))}
          </div>
        </div>
        <div className="bagu-list">
          {filtered.map(q => (
            <button
              key={q.id}
              className={`bagu-row ${selected.id === q.id ? 'active' : ''}`}
              onClick={() => pick(q)}
            >
              <span className={`diff-badge ${DIFF_CLS[q.difficulty]}`}>{DIFF_MAP[q.difficulty]}</span>
              <span className="bagu-row-info">
                <span className="bagu-row-q">{q.question.slice(0, 36)}{q.question.length > 36 ? '…' : ''}</span>
                <span className="bagu-row-cat">{q.category}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="bagu-detail">
        <div className="bagu-detail-top">
          <div className="bagu-meta">
            <span className="bagu-cat-tag">{selected.category}</span>
            <span className={`diff-badge lg ${DIFF_CLS[selected.difficulty]}`}>{DIFF_MAP[selected.difficulty]}</span>
          </div>
          <h1 className="bagu-question">{selected.question}</h1>
          <div className="keypoint-row">
            <span className="kp-label">考察要点：</span>
            {selected.keyPoints.map(k => (
              <span key={k} className="kp-tag">{k}</span>
            ))}
          </div>
        </div>

        {/* User answer editor */}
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
              className={`ref-btn ${revealed ? 'active' : ''}`}
              onClick={() => setRevealed(v => !v)}
            >
              {revealed ? '隐藏参考答案' : '查看参考答案'}
            </button>
          </div>
        </div>

        {/* AI hint result */}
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

        {/* AI evaluate result */}
        {(aiLoading || aiResult || aiError) && (
          <div className={`ai-result-block ${aiLoading ? 'loading' : aiError ? 'error' : 'success'}`}>
            {aiLoading && (
              <><span className="ai-spinner" /><span>AI 正在评价中…</span></>
            )}
            {aiError && <span>{aiError}</span>}
            {aiResult && (
              <>
                <div className="ai-result-header"><span className="ai-label">AI 评价结果</span></div>
                <div className="ai-result-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(aiResult) }} />
              </>
            )}
          </div>
        )}

        {/* Reference answer */}
        {revealed && (
          <div className="bagu-answer-block">
            <div className="answer-header">
              <span className="section-label">参考答案</span>
              <button className="hide-btn" onClick={() => setRevealed(false)}>收起</button>
            </div>
            <div
              className="answer-content"
              dangerouslySetInnerHTML={{ __html: renderMarkdown(selected.answer) }}
            />
          </div>
        )}
      </div>
    </div>
  )
}
