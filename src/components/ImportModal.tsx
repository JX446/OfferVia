import { useState, useEffect, useRef } from 'react'
import type { ChangeEvent } from 'react'
import type { Tab } from '../App'
import { parseDocumentToProblems } from '../services/ai'
import { importItems } from '../services/library'
import './ImportModal.css'

interface Props {
  defaultTab: Tab
  onClose: () => void
  onImported: (tab: Tab, count: number) => void
}

const TABS: { id: Tab; label: string }[] = [
  { id: 'leetcode', label: 'LeetCode' },
  { id: 'bagu', label: 'LLM 八股' },
  { id: 'brainteaser', label: '智力题' },
]

function titleOf(tab: Tab, item: unknown): string {
  const o = item as Record<string, unknown>
  if (tab === 'leetcode') return String(o.titleZh ?? o.title ?? '未命名')
  return String(o.question ?? '未命名')
}

export default function ImportModal({ defaultTab, onClose, onImported }: Props) {
  const [tab, setTab] = useState<Tab>(defaultTab)
  const [fileName, setFileName] = useState('')
  const [content, setContent] = useState('')
  const [parsing, setParsing] = useState(false)
  const [error, setError] = useState('')
  const [parsed, setParsed] = useState<unknown[] | null>(null)
  const pressedOnOverlay = useRef(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      setContent(String(reader.result ?? ''))
      setFileName(file.name)
      setParsed(null)
      setError('')
    }
    reader.onerror = () => setError('文件读取失败')
    reader.readAsText(file)
  }

  async function handleParse() {
    if (!content.trim()) {
      setError('请先选择文件或粘贴文档内容')
      return
    }
    setParsing(true)
    setError('')
    setParsed(null)
    try {
      const items = await parseDocumentToProblems(tab, content)
      setParsed(items)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setParsing(false)
    }
  }

  function handleImport() {
    if (!parsed) return
    const count = importItems(tab, parsed)
    onImported(tab, count)
    onClose()
  }

  return (
    <div
      className="modal-overlay"
      onMouseDown={e => { pressedOnOverlay.current = e.target === e.currentTarget }}
      onMouseUp={e => {
        if (pressedOnOverlay.current && e.target === e.currentTarget) onClose()
        pressedOnOverlay.current = false
      }}
    >
      <div className="modal-box import-box">
        <div className="modal-header">
          <h2 className="modal-title">导入题库</h2>
          <button className="modal-close" onClick={onClose} aria-label="关闭">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div className="modal-body">
          <div className="setting-group">
            <label className="setting-label">导入到</label>
            <div className="import-tabs">
              {TABS.map(t => (
                <button
                  key={t.id}
                  className={`import-tab ${tab === t.id ? 'active' : ''}`}
                  onClick={() => { setTab(t.id); setParsed(null) }}
                >{t.label}</button>
              ))}
            </div>
          </div>

          <div className="setting-group">
            <label className="setting-label">文档内容</label>
            <div className="file-row">
              <label className="file-pick">
                选择文件
                <input type="file" accept=".txt,.md,.markdown,.json" onChange={handleFile} hidden />
              </label>
              <span className="file-name">{fileName || '支持 .txt / .md，也可直接粘贴文本'}</span>
            </div>
            <textarea
              className="import-textarea"
              value={content}
              onChange={e => { setContent(e.target.value); setParsed(null); setError('') }}
              placeholder="把题目文档粘贴到这里（Markdown、纯文本均可）…"
              rows={7}
            />
            <p className="setting-desc">
              AI 会从内容中提取题目并整理成结构化题库，超出 4 万字符的部分会被截断
            </p>
          </div>

          {error && <div className="import-error">{error}</div>}

          {parsed && (
            <div className="import-preview">
              <div className="preview-head">
                <span className="section-label">解析结果</span>
                <span className="preview-count">{parsed.length} 道题</span>
              </div>
              <ul className="preview-list">
                {parsed.map((item, i) => (
                  <li key={i}>{titleOf(tab, item)}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="modal-actions">
            <button className="modal-cancel" onClick={onClose}>取消</button>
            {parsed ? (
              <button className="modal-save" onClick={handleImport}>导入 {parsed.length} 道题</button>
            ) : (
              <button className="modal-save" onClick={handleParse} disabled={parsing}>
                {parsing ? '解析中…' : 'AI 解析'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
