import AiDestination from './AiDestination'
import { useState, useEffect, useRef, useMemo, useSyncExternalStore } from 'react'
import type { ChangeEvent } from 'react'
import type { Tab } from '../App'
import { parseDocument, generateFromInstruction, GENERATE_BATCH_SIZE } from '../services/ai'
import type { ParsedLibrary } from '../services/ai'
import {
  importItems,
  clearCustomLibrary,
  subscribeLibrary,
  getLibrarySnapshot,
  isCustomId,
  buildBackup,
  importBackup,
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

type Mode = 'document' | 'prompt' | 'backup'

function titleOf(tab: Tab, item: unknown): string {
  const o = item as Record<string, unknown>
  const raw = tab === 'leetcode' || tab === 'llmcode' ? (o.titleZh ?? o.title) : o.question
  return typeof raw === 'string' && raw.trim() ? raw.trim() : '未命名'
}

export default function ImportModal({ onClose, onImported }: Props) {
  const [mode, setMode] = useState<Mode>('document')
  const [fileName, setFileName] = useState('')
  const [content, setContent] = useState('')
  const [instruction, setInstruction] = useState('')
  const [parsing, setParsing] = useState(false)
  const [error, setError] = useState('')
  const [parsed, setParsed] = useState<ParsedLibrary | null>(null)
  const [backupMessage, setBackupMessage] = useState('')
  const [backupError, setBackupError] = useState('')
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

  const existingTitles = useMemo(() => [
    ...library.leetcode.map(p => p.titleZh),
    ...library.llmcode.map(p => p.titleZh),
    ...library.bagu.map(q => q.question),
    ...library.brainteaser.map(q => q.question),
  ], [library])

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

  function switchMode(next: Mode) {
    setMode(next)
    setParsed(null)
    setError('')
    setBackupMessage('')
    setBackupError('')
  }

  async function handleExport() {
    const content = buildBackup()
    const defaultName = `offervia-library-${new Date().toISOString().slice(0, 10)}.json`
    setBackupMessage('')
    setBackupError('')

    const bridge = typeof window !== 'undefined' ? window.offerviaBridge : undefined
    if (bridge?.saveFile) {
      const result = await bridge.saveFile({ defaultName, content })
      if (result.canceled) return
      if (result.ok) setBackupMessage(`已导出到 ${result.path}`)
      else setBackupError(result.error ?? '导出失败')
      return
    }

    // Browser fallback: trigger a normal download.
    const blob = new Blob([content], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = defaultName
    a.click()
    URL.revokeObjectURL(url)
    setBackupMessage('已开始下载备份文件')
  }

  function handleBackupFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setBackupMessage('')
    setBackupError('')
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const result = importBackup(String(reader.result ?? ''))
        setBackupMessage(`导入完成：新增 ${result.added} 道，跳过重复 ${result.skipped} 道`)
      } catch (err) {
        setBackupError((err as Error).message)
      }
    }
    reader.onerror = () => setBackupError('文件读取失败')
    reader.readAsText(file)
    e.target.value = ''
  }

  async function handleParse() {
    const source = mode === 'document' ? content.trim() : instruction.trim()
    if (!source) {
      setError(mode === 'document' ? '请先选择文件或粘贴文档内容' : '请先描述你想导入什么题目')
      return
    }

    setParsing(true)
    setError('')
    setParsed(null)
    try {
      const result = mode === 'document'
        ? await parseDocument(source)
        : await generateFromInstruction(source, existingTitles)
      setParsed(result)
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
          <div className="import-tabs">
            <button
              className={`import-tab ${mode === 'document' ? 'active' : ''}`}
              onClick={() => switchMode('document')}
            >从文档导入</button>
            <button
              className={`import-tab ${mode === 'prompt' ? 'active' : ''}`}
              onClick={() => switchMode('prompt')}
            >用一句话生成</button>
            <button
              className={`import-tab ${mode === 'backup' ? 'active' : ''}`}
              onClick={() => switchMode('backup')}
            >备份与恢复</button>
          </div>

          {mode === 'backup' ? (
            <div className="setting-group">
              <label className="setting-label">题库备份</label>
              <div className="backup-row">
                <button className="backup-btn" onClick={handleExport}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
                  </svg>
                  导出为 JSON
                </button>
                <label className="backup-btn">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
                  </svg>
                  导入备份文件
                  <input type="file" accept=".json,application/json" onChange={handleBackupFile} hidden />
                </label>
              </div>
              <p className="setting-desc">
                导出当前 {customCount} 道自定义题目为 JSON 文件，导入时会合并到现有题库，
                内容相同的题目自动跳过。
              </p>
              {backupMessage && <div className="backup-ok">{backupMessage}</div>}
              {backupError && <div className="import-error">{backupError}</div>}
            </div>
          ) : mode === 'document' ? (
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
                rows={6}
              />
              <p className="setting-desc">
                AI 会自动区分算法题、手撕实现题、八股题和智力题并分别归类，超出 4 万字符的部分会被截断
              </p>
            </div>
          ) : (
            <div className="setting-group">
              <label className="setting-label">需求描述</label>
              <textarea
                className="import-textarea"
                value={instruction}
                onChange={e => { setInstruction(e.target.value); setParsed(null); setError('') }}
                placeholder="例如：导入 LeetCode Hot 100 的题目；生成 10 道 Transformer 常见面试题；我需要手写实现相关的题目"
                rows={5}
              />
              <p className="setting-desc">
                AI 会依据自身知识直接生成题目。单次最多 {GENERATE_BATCH_SIZE} 道，
                可重复导入补齐——已存在的题目会自动跳过。
              </p>
            </div>
          )}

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

          {mode !== 'backup' && !parsed && <AiDestination />}
          <div className="modal-actions">
            {mode === 'backup' ? (
              <button className="modal-save" onClick={onClose}>完成</button>
            ) : (
              <>
                <button className="modal-cancel" onClick={onClose}>取消</button>
                {parsed ? (
                  <button className="modal-save" onClick={handleImport}>导入 {total} 道题</button>
                ) : (
                  <button className="modal-save" onClick={handleParse} disabled={parsing}>
                    {parsing ? (mode === 'document' ? '解析中…' : '生成中…') : (mode === 'document' ? 'AI 解析' : 'AI 生成')}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
