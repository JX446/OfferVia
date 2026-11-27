import { useState, useMemo } from 'react'
import Editor from '@monaco-editor/react'
import { problems } from '../data/leetcode'
import type { LeetCodeProblem, Difficulty } from '../data/leetcode'
import { judgeCode, hintForProblem } from '../services/ai'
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

  const html = result
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\n/g, '<br/>')

  return (
    <div className="ai-result success">
      <div className="ai-result-header">
        <span className="ai-label">AI 判题结果</span>
      </div>
      <div className="ai-result-body" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  )
}

export default function LeetCodeView() {
  const [selected, setSelected] = useState<LeetCodeProblem>(problems[0])
  const [filter, setFilter] = useState<Difficulty | 'All'>('All')
  const [search, setSearch] = useState('')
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

  const filtered = useMemo(() =>
    problems.filter(p =>
      (filter === 'All' || p.difficulty === filter) &&
      (p.title.toLowerCase().includes(search.toLowerCase()) ||
       p.titleZh.includes(search))
    ), [filter, search])

  function selectProblem(p: LeetCodeProblem) {
    setSelected(p)
    setShowSolution(false)
    setShowHint(false)
    setAiResult('')
    setAiError('')
    setAiHint('')
    setHintError('')
  }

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
      const result = await judgeCode(selected.titleZh, selected.description, code, lang)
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
      const result = await hintForProblem(selected.titleZh, selected.description, lang, code)
      setAiHint(result)
    } catch (e) {
      setHintError((e as Error).message)
    } finally {
      setHintLoading(false)
    }
  }

  return (
    <div className="lc-layout">
      {/* Left: problem list */}
      <div className="lc-list-panel">
        <div className="panel-header">
          <h2 className="panel-title">算法题库</h2>
          <input
            className="search-input"
            placeholder="搜索题目…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <div className="filter-row">
            {(['All', 'Easy', 'Medium', 'Hard'] as const).map(d => (
              <button
                key={d}
                className={`filter-btn ${filter === d ? 'active' : ''} ${d !== 'All' ? DIFF_COLOR[d as Difficulty] : ''}`}
                onClick={() => setFilter(d)}
              >
                {d === 'All' ? '全部' : d}
              </button>
            ))}
          </div>
        </div>
        <div className="problem-list">
          {filtered.map(p => (
            <button
              key={p.id}
              className={`problem-row ${selected.id === p.id ? 'active' : ''}`}
              onClick={() => selectProblem(p)}
            >
              <span className="prob-num">#{p.id}</span>
              <span className="prob-info">
                <span className="prob-title">{p.titleZh}</span>
                <span className="prob-tags">{p.tags.slice(0,2).join(' · ')}</span>
              </span>
              <span className={`diff-badge ${DIFF_COLOR[p.difficulty]}`}>{p.difficulty}</span>
            </button>
          ))}
          {filtered.length === 0 && <div className="empty-state">暂无匹配题目</div>}
        </div>
      </div>

      {/* Right: detail + editor */}
      <div className="lc-detail-panel">
        {/* Problem description */}
        <div className="detail-header">
          <div className="detail-title-row">
            <span className={`diff-badge lg ${DIFF_COLOR[selected.difficulty]}`}>{selected.difficulty}</span>
            <h1 className="detail-title">#{selected.id} {selected.titleZh}</h1>
          </div>
          <div className="tag-list">
            {selected.tags.map(t => <span key={t} className="tag">{t}</span>)}
          </div>
        </div>

        <div className="detail-section">
          <h3 className="section-label">题目描述</h3>
          <p className="detail-desc">{selected.description}</p>
        </div>

        <div className="detail-section">
          <h3 className="section-label">示例</h3>
          {selected.examples.map((ex, i) => (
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
            <p>{selected.hint}</p>
          </div>
        )}

        {showSolution && (
          <div className="reveal-block solution-block">
            <span className="reveal-label">参考题解</span>
            <pre className="code-block"><code>{selected.solution}</code></pre>
          </div>
        )}

        {/* Code editor */}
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
              theme="vs-dark"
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
                <div className="ai-result-body" dangerouslySetInnerHTML={{ __html: aiHint.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\n/g,'<br/>') }} />
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
