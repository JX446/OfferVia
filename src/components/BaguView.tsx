import AiDestination from './AiDestination'
import { AiActionButton, AiFeedback, MasteryButton, PracticeHelp } from './PracticeControls'
import { useState, useRef, useSyncExternalStore } from 'react'
import { evaluateBagu, hintForBagu } from '../services/ai'
import { subscribeProgress, getProgressSnapshot, togglePassed, markPracticed } from '../services/progress'
import type { BaguQuestion } from '../data/bagu'
import { readDraft, writeDraft } from '../services/drafts'
import { renderMarkdown } from '../utils/markdown'
import './BaguView.css'

const DIFF_MAP = { junior: '初级', mid: '中级', senior: '高级' }
const DIFF_CLS = { junior: 'diff-easy', mid: 'diff-medium', senior: 'diff-hard' }

interface Props {
  question: BaguQuestion
}

export default function BaguView({ question }: Props) {
  const progress = useSyncExternalStore(subscribeProgress, getProgressSnapshot)
  const passed = progress[`bagu:${question.id}`] === 'passed'

  const draftKey = 'bagu:' + question.id
  const [userAnswer, setUserAnswer] = useState(() => readDraft(draftKey) ?? '')
  const [aiResult, setAiResult] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  const [aiHint, setAiHint] = useState('')
  const [hintLoading, setHintLoading] = useState(false)
  const [hintError, setHintError] = useState('')

  const inputRevision = useRef(0)

  function updateAnswer(answer: string) {
    inputRevision.current++
    setUserAnswer(answer)
    writeDraft(draftKey, answer || null)
    setAiResult('')
    setAiError('')
  }

  async function handleEvaluate() {
    if (!userAnswer.trim()) return
    const revision = inputRevision.current
    setAiLoading(true)
    setAiResult('')
    setAiError('')
    try {
      const result = await evaluateBagu(question.question, userAnswer)
      if (revision === inputRevision.current) setAiResult(result)
      markPracticed('bagu', question.id)
    } catch (e) {
      if (revision === inputRevision.current) setAiError((e as Error).message)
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

  const practiceHint = question.hint?.trim() || (question.keyPoints.length ? '试着说明这些概念之间的关系：' + question.keyPoints.join('、') + '。' : '先用一句话定义核心概念，再用一个具体例子解释它解决了什么问题。')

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

      <PracticeHelp hint={practiceHint}>
        <div className="bagu-answer-block">
          <div className="answer-header">
            <span className="section-label">参考答案</span>
          </div>
          <div
            className="answer-content"
            dangerouslySetInnerHTML={{ __html: renderMarkdown(question.answer) }}
          />
        </div>
      </PracticeHelp>

      <div className="answer-editor-section">
        <div className="editor-header-row">
          <span className="section-label">你的回答</span>
          <span className="editor-hint">写下回答后，可请 AI 评价</span>
        </div>
        <textarea
          className="answer-textarea"
          placeholder="在这里写下你对这道题的理解和回答…"
          value={userAnswer}
          onChange={e => updateAnswer(e.target.value)}
          rows={6}
        />
        <AiDestination />
        <div className="editor-actions">
          <AiActionButton action="evaluation" loading={aiLoading} disabled={!userAnswer.trim()} onClick={handleEvaluate} />
          <AiActionButton action="hint" loading={hintLoading} onClick={handleHint} />
          <button
            className="reset-btn"
            onClick={() => updateAnswer('')}
          >清空</button>
          <MasteryButton mastered={passed} onClick={() => togglePassed('bagu', question.id)} />
        </div>
      </div>

      <AiFeedback action="evaluation" loading={aiLoading} result={aiResult} error={aiError} />
      <AiFeedback action="hint" loading={hintLoading} result={aiHint} error={hintError} />
    </div>
  )
}
