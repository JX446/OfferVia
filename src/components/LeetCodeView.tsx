import AiDestination from './AiDestination'
import { AiActionButton, AiFeedback, MasteryButton, PracticeHelp } from './PracticeControls'
import '../services/monaco'
import { useState, useRef, useSyncExternalStore } from 'react'
import Editor from '@monaco-editor/react'
import type { Monaco } from '@monaco-editor/react'
import type { Difficulty, LeetCodeProblem } from '../data/leetcode'
import type { Tab } from '../App'
import { judgeCode, hintForProblem } from '../services/ai'
import { isCustomId } from '../services/library'
import { subscribeProgress, getProgressSnapshot, togglePassed, markPracticed } from '../services/progress'
import type { Theme } from '../theme'
import { readDraft, writeDraft } from '../services/drafts'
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

const CODE_FONT = "'JetBrains Mono', 'Cascadia Code', 'Fira Code', 'Space Mono', Consolas, 'Courier New', monospace"

const MONACO_THEMES: Record<Theme, string> = {
  dark: 'offervia-dark',
  light: 'offervia-light',
}

const defineThemes = (monaco: Monaco) => {
  monaco.editor.defineTheme('offervia-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [],
    colors: { 'editor.background': '#161d1a' },
  })
  monaco.editor.defineTheme('offervia-light', {
    base: 'vs',
    inherit: true,
    rules: [],
    colors: { 'editor.background': '#fcfbf7' },
  })
}

interface Props {
  problem: LeetCodeProblem
  theme: Theme
  tab: Tab
  defaultLang?: string
}

export default function LeetCodeView({ problem, theme, tab, defaultLang = 'TypeScript' }: Props) {
  const progress = useSyncExternalStore(subscribeProgress, getProgressSnapshot)
  const passed = progress[`${tab}:${problem.id}`] === 'passed'

  const solutionLangs = Object.keys(problem.solutions ?? {})

  const [solutionLang, setSolutionLang] = useState(solutionLangs[0] ?? '')
  const solutionCode = problem.solutions[solutionLang] ?? ''
  const solutionHeight = Math.max(124, solutionCode.split('\n').length * 22 + 28)
  const [lang, setLang] = useState(defaultLang)
  const draftKey = `${tab}:${problem.id}:`
  const [code, setCode] = useState(() => readDraft(draftKey + defaultLang) ?? DEFAULT_CODE[defaultLang])
  const inputRevision = useRef(0)
  const [aiResult, setAiResult] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  const [aiHint, setAiHint] = useState('')
  const [hintLoading, setHintLoading] = useState(false)
  const [hintError, setHintError] = useState('')

  function clearFeedback() {
    inputRevision.current++
    setAiResult('')
    setAiError('')
    setAiHint('')
    setHintError('')
  }

  function updateCode(value: string | null) {
    setCode(value ?? DEFAULT_CODE[lang])
    writeDraft(draftKey + lang, value)
    clearFeedback()
  }

  function changeLang(nextLang: string) {
    if (nextLang === lang) return
    setLang(nextLang)
    setCode(readDraft(draftKey + nextLang) ?? DEFAULT_CODE[nextLang])
    clearFeedback()
  }

  async function handleJudge() {
    if (!code.trim()) return
    const revision = inputRevision.current
    setAiLoading(true)
    setAiResult('')
    setAiError('')
    try {
      const result = await judgeCode(problem.titleZh, problem.description, code, lang)
      if (revision === inputRevision.current) setAiResult(result)
      markPracticed(tab, problem.id)
    } catch (e) {
      if (revision === inputRevision.current) setAiError((e as Error).message)
    } finally {
      setAiLoading(false)
    }
  }

  async function handleHint() {
    const revision = inputRevision.current
    setHintLoading(true)
    setAiHint('')
    setHintError('')
    try {
      const result = await hintForProblem(problem.titleZh, problem.description, lang, code)
      if (revision === inputRevision.current) setAiHint(result)
    } catch (e) {
      if (revision === inputRevision.current) setHintError((e as Error).message)
    } finally {
      setHintLoading(false)
    }
  }

  const practiceHint = problem.hint.trim() || (tab === 'llmcode' ? '先明确输入和输出的形状，再用一组小输入手算预期结果。' : '先手推一个最小示例，想想每一步需要记录哪些信息。')

  return (
    <article className="lc-detail-panel">
      <header className="detail-header">
        <div className="detail-title-row">
          <span className={`diff-badge lg ${DIFF_COLOR[problem.difficulty]}`}>{problem.difficulty}</span>
          <h1 className="detail-title">
            {tab === 'leetcode' && !isCustomId(problem.id)
              ? `#${problem.id} ${problem.titleZh}`
              : problem.titleZh}
          </h1>
          {isCustomId(problem.id) && <span className="custom-badge">自定义</span>}
        </div>
        <div className="tag-list">
          {problem.tags.map(t => <span key={t} className="tag">{t}</span>)}
        </div>
      </header>

      <div className="lc-reading">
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
      </div>

      <div className="lc-workspace">
        <PracticeHelp hint={practiceHint}>
          <div className="reveal-block solution-block">
            <div className="solution-head">
              <span className="reveal-label">参考答案</span>
              {solutionLangs.length > 0 && (
                <div className="lang-tabs">
                  {solutionLangs.map(l => (
                    <button
                      key={l}
                      className={`lang-tab ${solutionLang === l ? 'active' : ''}`}
                      onClick={() => setSolutionLang(l)}
                    >{l}</button>
                  ))}
                </div>
              )}
            </div>
            {solutionLangs.length === 0 ? (
              <p className="solution-empty">这道题暂无参考题解</p>
            ) : (
              <div className="solution-editor">
                <Editor
                  height={`min(${solutionHeight}px, 28dvh)`}
                  language={MONACO_LANG[solutionLang] ?? 'plaintext'}
                  value={solutionCode}
                  theme={MONACO_THEMES[theme]}
                  beforeMount={defineThemes}
                  options={{
                    readOnly: true,
                    fontSize: 13,
                    lineHeight: 22,
                    fontFamily: CODE_FONT,
                    fontLigatures: true,
                    minimap: { enabled: false },
                    lineNumbers: 'on',
                    scrollBeyondLastLine: false,
                    wordWrap: 'on',
                    padding: { top: 14, bottom: 14 },
                    renderLineHighlight: 'none',
                    contextmenu: false,
                    folding: false,
                    scrollbar: { verticalScrollbarSize: 6, horizontalScrollbarSize: 6 },
                  }}
                />
              </div>
            )}
          </div>
        </PracticeHelp>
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
              onChange={v => updateCode(v ?? '')}
              theme={MONACO_THEMES[theme]}
              beforeMount={defineThemes}
              options={{
                fontSize: 13,
                lineHeight: 22,
                fontFamily: CODE_FONT,
                fontLigatures: true,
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
          <AiDestination />
          <div className="editor-actions">
            <AiActionButton action="evaluation" loading={aiLoading} disabled={!code.trim()} onClick={handleJudge} />
            <AiActionButton action="hint" loading={hintLoading} onClick={handleHint} />
            <button
              className="reset-btn"
              onClick={() => updateCode(null)}
            >重置代码</button>
            <MasteryButton mastered={passed} onClick={() => togglePassed(tab, problem.id)} />
          </div>
        </div>

        <AiFeedback action="evaluation" loading={aiLoading} result={aiResult} error={aiError} />
        <AiFeedback action="hint" loading={hintLoading} result={aiHint} error={hintError} />
      </div>
    </article>
  )
}
