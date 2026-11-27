import { useState, useEffect, useRef, useMemo, useSyncExternalStore } from 'react'
import type { ChangeEvent } from 'react'
import type { Tab } from '../App'
import { parseDocument } from '../services/ai'
import type { ParsedLibrary } from '../services/ai'
import {
  importItems,
  clearCustomLibrary,
  subscribeLibrary,
  getLibrarySnapshot,
  isCustomId,
} from '../services/library'
import './ImportModal.css'

interface Props {
  onClose: () => void
  onImported: (counts: Record<Tab, number>) => void
}

const GROUPS: { id: Tab; label: string }[] = [
  { id: 'leetcode', label: 'LeetCode 算法题' },
  { id: 'llmcode', label: 'LLM 手撕实现' },
  { id: 'bagu', label: 'LLM 八股' },
  { id: 'brainteaser', label: '智力题' },
]

function titleOf(tab: Tab, item: unknown): string {
  const o = item as Record<string, unknown>
  const raw = tab === 'leetcode' || tab === 'llmcode' ? (o.titleZh ?? o.title) : o.question
  return typeof raw === 'string' && raw.trim() ? raw.trim() : '未命名'
}

export default function ImportModal({ onClose, onImported }: Props) {
  const [fileName, setFileName] = useState('')
  const [content, setContent] = useState('')
  const [parsing, setParsing] = useState(false)
  const [error, setError] = useState('')
  const [parsed, setParsed] = useState<ParsedLibrary | null>(null)
  const pressedOnOverlay = useRef(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const total = useMemo(
    () => (parsed ? parsed.leetcode.length + parsed.llmcode.length + parsed.bagu.length + parsed.brainteaser.length : 0),
    [parsed],
  )

  const library = useSyncExternalStore(subscribeLibrary, getLibrarySnapshot)
  const customCount = useMemo(() => {
    const lists = [library.leetcode, library.llmcode, library.bagu, library.brainteaser]
    return lists.reduce((n, list) => n + list.filter(item => isCustomId(item.id)).length, 0)
  }, [library])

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
      setParsed(await parseDocument(content))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setParsing(false)
    }
  }

  function handleImport() {
    if (!parsed) return
    const counts: Record<Tab, number> = {
      leetcode: importItems('leetcode', parsed.leetcode),
      llmcode: importItems('llmcode', parsed.llmcode),
      bagu: importItems('bagu', parsed.bagu),
      brainteaser: importItems('brainteaser', parsed.brainteaser),
    }
    onImported(counts)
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
              AI 会自动区分算法题、八股题和智力题并分别归类，超出 4 万字符的部分会被截断
            </p>
          </div>

          {error && <div className="import-error">{error}</div>}

          {parsed && (
            <div className="import-preview">
              <div className="preview-head">
                <span className="section-label">解析结果</span>
                <span className="preview-count">共 {total} 道题</span>
              </div>
              <div className="preview-groups">
                {GROUPS.map(g => {
                  const items = parsed[g.id]
                  if (items.length === 0) return null
                  return (
                    <div key={g.id} className="preview-group">
                      <div className="preview-group-head">
                        <span className="preview-group-name">{g.label}</span>
                        <span className="preview-group-count">{items.length}</span>
                      </div>
                      <ul className="preview-list">
                        {items.map((item, i) => (
                          <li key={i}>{titleOf(g.id, item)}</li>
                        ))}
                      </ul>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {customCount > 0 && (
            <div className="custom-manage">
              <span>当前已有 {customCount} 道自定义题目</span>
              <button
                className="custom-clear"
                onClick={() => {
                  if (window.confirm(`确定删除全部 ${customCount} 道自定义题目吗？此操作不可撤销。`)) {
                    clearCustomLibrary()
                    setParsed(null)
                  }
                }}
              >全部清空</button>
            </div>
          )}

          <div className="modal-actions">
            <button className="modal-cancel" onClick={onClose}>取消</button>
            {parsed ? (
              <button className="modal-save" onClick={handleImport}>导入 {total} 道题</button>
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
