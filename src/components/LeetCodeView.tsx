import { useState, useEffect, useSyncExternalStore } from 'react'
import Editor from '@monaco-editor/react'
import type { Difficulty } from '../data/leetcode'
import type { Library } from '../services/library'
import { judgeCode, hintForProblem } from '../services/ai'
import { subscribeProgress, getProgressSnapshot, togglePassed, markPracticed } from '../services/progress'
import type { Theme } from '../theme'
import { renderMarkdown } from '../utils/markdown'
import './LeetCodeView.css'

const DIFF_COLOR: Record<Difficulty, string> = {
  Easy: 'diff-easy',
  Medium: 'diff-medium',
  Hard: 'diff-hard',
}

const LANG_OPTS = ['TypeScript', 'JavaScript', 'Python', 'Java', 'C++']

const DEFAULT_CODE: Record<string, string> = {
  TypeScript: `function solution(): void {\n  // 在此编写你的解法\n}\n`,
  JavaScript: `function solution() {\n  // 在此编写你的解法\n}\n`,
  Python: `def solution():\n    # 在此编写你的解法\n    pass\n`,
  Java: `class Solution {\n    public void solution() {\n        // 在此编写你的解法\n    }\n}\n`,
  'C++': `class Solution {\npublic:\n    void solution() {\n        // 在此编写你的解法\n    }\n};\n`,
}

const MONACO_LANG: Record<string, string> = {
  TypeScript: 'typescript',
  JavaScript: 'javascript',
  Python: 'python',
  Java: 'java',
  'C++': 'cpp',
}

function AiResult({ result, loading, error }: { result: string; loading: boolean; error: string }) {
  if (loading) return (
    <div className="ai-result loading">
      <span className="ai-spinner" />
      <span>AI 正在判题中…</span>
    </div>
  )
  if (error) return <div className="ai-result error">{error}</div>
  if (!result) return null

  const html = renderMarkdown(result)

  return (
    <div className="ai-result success">
      <div className="ai-result-header">
        <span className="ai-label">AI 判题结果</span>
      </div>
      <div className="ai-result-body" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  )
}

const MONACO_THEMES: Record<Theme, string> = {
  dark: 'offervia-dark',
  light: 'offervia-light',
}

interface Props {
  problemId: number
  theme: Theme
  library: Library
}

export default function LeetCodeView({ problemId, theme, library }: Props) {
  const problem = library.leetcode.find(p => p.id === problemId) ?? library.leetcode[0]
  const progress = useSyncExternalStore(subscribeProgress, getProgressSnapshot)
  const passed = progress[`leetcode:${problem.id}`] === 'passed'

  const [showSolution, setShowSolution] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const [lang, setLang] = useState('TypeScript')
  const [code, setCode] = useState(DEFAULT_CODE['TypeScript'])
  const [aiResult, setAiResult] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  const [aiHint, setAiHint] = useState('')
  const [hintLoading, setHintLoading] = useState(false)
  const [hintError, setHintError] = useState('')

  useEffect(() => {
    setShowSolution(false)
    setShowHint(false)
    setAiResult('')
    setAiError('')
    setAiHint('')
    setHintError('')
  }, [problem.id])

  function changeLang(l: string) {
    setLang(l)
    setCode(DEFAULT_CODE[l])
    setAiResult('')
    setAiError('')
  }

  async function handleJudge() {
    if (!code.trim()) return
    setAiLoading(true)
    setAiResult('')
    setAiError('')
    try {
      const result = await judgeCode(problem.titleZh, problem.description, code, lang)
      setAiResult(result)
      markPracticed('leetcode', problem.id)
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
      const result = await hintForProblem(problem.titleZh, problem.description, lang, code)
      setAiHint(result)
    } catch (e) {
      setHintError((e as Error).message)
    } finally {
      setHintLoading(false)
    }
  }

  return (
    <div className="lc-detail-panel">
      <div className="detail-header">
        <div className="detail-title-row">
          <span className={`diff-badge lg ${DIFF_COLOR[problem.difficulty]}`}>{problem.difficulty}</span>
          <h1 className="detail-title">#{problem.id} {problem.titleZh}</h1>
        </div>
        <div className="tag-list">
          {problem.tags.map(t => <span key={t} className="tag">{t}</span>)}
        </div>
      </div>

      <div className="detail-section">
        <h3 className="section-label">题目描述</h3>
        <p className="detail-desc">{problem.description}</p>
      </div>

      <div className="detail-section">
        <h3 className="section-label">示例</h3>
        {problem.examples.map((ex, i) => (
          <div key={i} className="example-block">
            <div className="example-line"><span className="ex-key">输入：</span><code>{ex.input}</code></div>
            <div className="example-line"><span className="ex-key">输出：</span><code>{ex.output}</code></div>
            {ex.explanation && <div className="example-line ex-explain"><span className="ex-key">解释：</span>{ex.explanation}</div>}
          </div>
        ))}
      </div>

      <div className="action-row">
        <button className="action-btn hint-btn" onClick={() => setShowHint(v => !v)}>
          {showHint ? '隐藏提示' : '💡 显示提示'}
        </button>
        <button className="action-btn solution-btn" onClick={() => setShowSolution(v => !v)}>
          {showSolution ? '隐藏题解' : '✨ 查看题解'}
        </button>
      </div>

      {showHint && (
        <div className="reveal-block hint-block">
          <span className="reveal-label">提示</span>
          <p>{problem.hint}</p>
        </div>
      )}

      {showSolution && (
        <div className="reveal-block solution-block">
          <span className="reveal-label">参考题解</span>
          <pre className="code-block"><code>{problem.solution}</code></pre>
        </div>
      )}

      <div className="editor-section">
        <div className="editor-toolbar">
          <span className="section-label">代码编辑器</span>
          <div className="lang-tabs">
            {LANG_OPTS.map(l => (
              <button
                key={l}
                className={`lang-tab ${lang === l ? 'active' : ''}`}
                onClick={() => changeLang(l)}
              >{l}</button>
            ))}
          </div>
        </div>
        <div className="editor-wrapper">
          <Editor
            height="320px"
            language={MONACO_LANG[lang]}
            value={code}
            onChange={v => setCode(v ?? '')}
            theme={MONACO_THEMES[theme]}
            beforeMount={monaco => {
              monaco.editor.defineTheme('offervia-dark', {
                base: 'vs-dark',
                inherit: true,
                rules: [],
                colors: { 'editor.background': '#1a1d24' },
              })
              monaco.editor.defineTheme('offervia-light', {
                base: 'vs',
                inherit: true,
                rules: [],
                colors: { 'editor.background': '#f7f8fa' },
              })
            }}
            options={{
              fontSize: 13,
              fontFamily: "'Space Mono', monospace",
              minimap: { enabled: false },
              lineNumbers: 'on',
              scrollBeyondLastLine: false,
              wordWrap: 'on',
              padding: { top: 14, bottom: 14 },
              renderLineHighlight: 'line',
              scrollbar: { verticalScrollbarSize: 6, horizontalScrollbarSize: 6 },
            }}
          />
        </div>
        <div className="editor-actions">
          <button
            className="judge-btn"
            onClick={handleJudge}
            disabled={aiLoading || !code.trim()}
          >
            {aiLoading ? (
              <><span className="btn-spinner" /> 判题中…</>
            ) : (
              <><span className="judge-icon">⚡</span> AI 判题</>
            )}
          </button>
          <button
            className="hint-ai-btn"
            onClick={handleHint}
            disabled={hintLoading}
          >
            {hintLoading ? (
              <><span className="btn-spinner-yellow" /> 提示中…</>
            ) : (
              <>💡 AI 提示</>
            )}
          </button>
          <button
            className="reset-btn"
            onClick={() => { setCode(DEFAULT_CODE[lang]); setAiResult(''); setAiError('') }}
          >重置代码</button>
          <button
            className={`pass-btn ${passed ? 'active' : ''}`}
            onClick={() => togglePassed('leetcode', problem.id)}
          >
            {passed ? '✓ 已通过' : '标记为已通过'}
          </button>
        </div>
      </div>

      <AiResult result={aiResult} loading={aiLoading} error={aiError} />

      {(hintLoading || aiHint || hintError) && (
        <div className={`ai-result ${hintLoading ? 'loading' : hintError ? 'error' : 'success hint-style'}`}>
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
    </div>
  )
}
