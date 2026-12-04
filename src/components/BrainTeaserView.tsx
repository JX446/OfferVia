import AiDestination from './AiDestination'
import { AiActionButton, AiFeedback, MasteryButton, PracticeHelp } from './PracticeControls'
import { useState, useRef, useSyncExternalStore } from 'react'
import { evaluateBrainTeaser, hintForBrainTeaser } from '../services/ai'
import { subscribeProgress, getProgressSnapshot, togglePassed, markPracticed } from '../services/progress'
import type { BrainTeaser } from '../data/brainTeasers'
import { readDraft, writeDraft } from '../services/drafts'
import { renderMarkdown } from '../utils/markdown'
import './BrainTeaserView.css'

const DIFF_LABEL = { easy: '简单', medium: '中等', hard: '困难' }
const DIFF_CLS = { easy: 'diff-easy', medium: 'diff-medium', hard: 'diff-hard' }

interface Props {
  teaser: BrainTeaser
}

export default function BrainTeaserView({ teaser }: Props) {
  const progress = useSyncExternalStore(subscribeProgress, getProgressSnapshot)
  const passed = progress[`brainteaser:${teaser.id}`] === 'passed'

  const draftKey = 'brainteaser:' + teaser.id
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
      const result = await evaluateBrainTeaser(teaser.question, userAnswer)
      if (revision === inputRevision.current) setAiResult(result)
      markPracticed('brainteaser', teaser.id)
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
      const result = await hintForBrainTeaser(teaser.question)
      setAiHint(result)
    } catch (e) {
      setHintError((e as Error).message)
    } finally {
      setHintLoading(false)
    }
  }

  const practiceHint = teaser.hint.trim() || '列出题目明确给出的条件，试着从一个最简单的情形入手验证你的推理。'

  return (
    <div className="bt-detail">
      <div className="bt-detail-top">
        <div className="bt-meta">
          <span className="bagu-cat-tag">{teaser.category}</span>
          <span className={`diff-badge lg ${DIFF_CLS[teaser.difficulty]}`}>{DIFF_LABEL[teaser.difficulty]}</span>
        </div>
        <h1 className="bt-question">{teaser.question}</h1>
      </div>

      <PracticeHelp hint={practiceHint}>
        <div className="answer-card">
          <div className="answer-card-header">
            <span className="section-label">参考答案</span>
          </div>
          <div
            className="answer-content"
            dangerouslySetInnerHTML={{ __html: renderMarkdown(teaser.answer) }}
          />
        </div>
      </PracticeHelp>

      <div className="answer-editor-section">
        <div className="editor-header-row">
          <span className="section-label">你的解题思路</span>
          <span className="editor-hint">写下回答后，可请 AI 评价</span>
        </div>
        <textarea
          className="answer-textarea"
          placeholder="在这里写下你的解题思路和答案…"
          value={userAnswer}
          onChange={e => updateAnswer(e.target.value)}
          rows={5}
        />
        <AiDestination />
        <div className="editor-actions">
          <AiActionButton action="evaluation" loading={aiLoading} disabled={!userAnswer.trim()} onClick={handleEvaluate} />
          <AiActionButton action="hint" loading={hintLoading} onClick={handleHint} />
          <button
            className="reset-btn"
            onClick={() => updateAnswer('')}
          >清空</button>
          <MasteryButton mastered={passed} onClick={() => togglePassed('brainteaser', teaser.id)} />
        </div>
      </div>

      <AiFeedback action="evaluation" loading={aiLoading} result={aiResult} error={aiError} />
      <AiFeedback action="hint" loading={hintLoading} result={aiHint} error={hintError} />
    </div>
  )
}
