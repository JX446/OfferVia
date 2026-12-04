import { useState, useMemo, useRef, useEffect } from 'react'
import { getConfig, hasConfigLoadError, saveConfig, getDefaultBaseUrl, getDefaultModel } from '../services/config'
import type { AiConfig } from '../services/config'
import { fetchModels, getCachedModels, saveCachedModels } from '../services/models'
import { detectProvider } from '../services/detect'
import { isDesktop } from '../services/http'
import './SettingsModal.css'

interface Props {
  onClose: () => void
  onSaved: (model: string) => void
}

const ANTHROPIC_MODELS = [
  'claude-opus-5-5',
  'claude-sonnet-5-5',
  'claude-haiku-5-5',
  'claude-opus-5',
  'claude-sonnet-5',
]

const OPENAI_MODELS = [
  'gpt-4o',
  'gpt-4o-mini',
  'gpt-4-turbo',
  'gpt-3.5-turbo',
  'o1',
  'o1-mini',
]

export default function SettingsModal({ onClose, onSaved }: Props) {
  const [cfg, setCfg] = useState<AiConfig>(getConfig())
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(() => hasConfigLoadError()
    ? '无法加载或迁移已存的 AI 设置，请重新保存设置。'
    : '')
  const [customModel, setCustomModel] = useState(false)

  const [models, setModels] = useState<string[] | null>(() => getCachedModels(getConfig()))
  const [modelsLoading, setModelsLoading] = useState(false)
  const [modelsError, setModelsError] = useState('')
  const [modelQuery, setModelQuery] = useState('')
  const [detecting, setDetecting] = useState(false)
  const pressedOnOverlay = useRef(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const presetModels = cfg.provider === 'anthropic' ? ANTHROPIC_MODELS : OPENAI_MODELS
  const sourceModels = models ?? presetModels

  const visibleModels = useMemo(() => {
    const q = modelQuery.trim().toLowerCase()
    if (!q) return sourceModels
    return sourceModels.filter(m => m.toLowerCase().includes(q))
  }, [sourceModels, modelQuery])

  async function detectAndApply(current: AiConfig): Promise<AiConfig> {
    if (!current.baseUrl.trim() || !current.apiKey) return current

    setDetecting(true)
    try {
      const provider = await detectProvider(current.baseUrl, current.apiKey)
      if (!provider) return current

      if (provider === current.provider) return current

      const otherPresets = provider === 'anthropic' ? OPENAI_MODELS : ANTHROPIC_MODELS
      const next: AiConfig = {
        ...current,
        provider,
        model: otherPresets.includes(current.model) ? getDefaultModel(provider) : current.model,
      }
      setCfg(next)
      return next
    } catch {
      return current
    } finally {
      setDetecting(false)
    }
  }

  async function handleFetchModels() {
    setModelsLoading(true)
    setModelsError('')
    try {
      const resolved = await detectAndApply(cfg)
      const list = await fetchModels(resolved)
      setModels(list)
      saveCachedModels(resolved, list)
      if (!list.includes(resolved.model)) {
        setCfg(prev => ({ ...prev, model: list[0] }))
      }
    } catch (e) {
      setModelsError((e as Error).message)
    } finally {
      setModelsLoading(false)
    }
  }

  async function handleSave() {
    setSaving(true)
    setSaveError('')
    try {
      const resolved = await detectAndApply(cfg)
      await saveConfig(resolved)
      onSaved(resolved.apiKey ? resolved.model : '')
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch {
      setSaveError('无法保存 AI 设置，请检查系统凭据加密和本地存储是否可用。')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="modal-overlay"
      onMouseDown={e => {
        pressedOnOverlay.current = e.target === e.currentTarget
      }}
      onMouseUp={e => {
        if (pressedOnOverlay.current && e.target === e.currentTarget) onClose()
        pressedOnOverlay.current = false
      }}
    >
      <div className="modal-box">
        <div className="modal-header">
          <h2 className="modal-title">AI 接入设置</h2>
          <button className="modal-close" onClick={onClose} aria-label="关闭">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div className="modal-body">
          {!isDesktop() && (
            <div className="env-warning">
              当前是浏览器环境，受跨域（CORS）限制，部分接口无法直接访问。建议使用桌面客户端。
            </div>
          )}

          <div className="setting-group">
            <label className="setting-label" htmlFor="base-url">Base URL</label>
            <input
              id="base-url"
              type="text"
              className="setting-input"
              value={cfg.baseUrl}
              onChange={e => {
                const baseUrl = e.target.value
                setCfg(p => ({ ...p, baseUrl }))
                setModels(getCachedModels({ provider: cfg.provider, baseUrl }))
                setModelsError('')
              }}
              placeholder={getDefaultBaseUrl(cfg.provider)}
            />
            <p className="setting-desc">
              填到域名即可，是否带 /v1 均可。可接入代理或第三方兼容接口
            </p>
          </div>

          <div className="setting-group">
            <label className="setting-label" htmlFor="api-key">API Key</label>
            <input
              id="api-key"
              type="password"
              className="setting-input"
              value={cfg.apiKey}
              onChange={e => setCfg(p => ({ ...p, apiKey: e.target.value }))}
              placeholder={cfg.provider === 'anthropic' ? 'sk-ant-…' : 'sk-…'}
              autoComplete="off"
            />
            <p className="setting-desc">
              {isDesktop() ? '在此电脑加密保存，请求时用于服务鉴权。' : '保存在当前浏览器，请求时用于服务鉴权。'}
            </p>
          </div>

          <div className="setting-group">
            <div className="model-label-row">
              <label className="setting-label" htmlFor="model-select">模型</label>
              <div className="model-actions">
                <button
                  className={`fetch-models-btn ${modelsLoading ? 'loading' : ''}`}
                  onClick={handleFetchModels}
                  disabled={modelsLoading}
                >
                  {modelsLoading
                    ? <><span className="btn-spinner" /> {detecting ? '识别中…' : '获取中…'}</>
                    : '⟳ 从接口获取'}
                </button>
                <button
                  className={`custom-model-toggle ${customModel ? 'active' : ''}`}
                  onClick={() => setCustomModel(v => !v)}
                >
                  {customModel ? '列表选择' : '手动输入'}
                </button>
              </div>
            </div>

            {modelsError && <div className="models-error">{modelsError}</div>}

            {customModel ? (
              <input
                id="model-select"
                type="text"
                className="setting-input"
                value={cfg.model}
                onChange={e => setCfg(p => ({ ...p, model: e.target.value }))}
                placeholder="输入模型名称，如 deepseek-chat"
              />
            ) : (
              <>
                {models && models.length > 8 && (
                  <input
                    type="text"
                    className="setting-input model-search"
                    value={modelQuery}
                    onChange={e => setModelQuery(e.target.value)}
                    placeholder={`搜索 ${models.length} 个模型…`}
                  />
                )}
                <div className={`model-grid ${models ? 'scrollable' : ''}`}>
                  {visibleModels.map(m => (
                    <button
                      key={m}
                      className={`model-chip ${cfg.model === m ? 'active' : ''}`}
                      onClick={() => setCfg(p => ({ ...p, model: m }))}
                      title={m}
                    >
                      {m}
                    </button>
                  ))}
                  {visibleModels.length === 0 && (
                    <div className="models-empty">没有匹配的模型</div>
                  )}
                </div>
                {!models && (
                  <p className="setting-desc">
                    点击「从接口获取」可加载该接口实际支持的模型列表
                  </p>
                )}
              </>
            )}
          </div>

          {saveError && <div className="models-error" role="alert">{saveError}</div>}
          <div className="modal-actions">
            <button className="modal-cancel" onClick={onClose}>取消</button>
            <button className="modal-save" onClick={handleSave} disabled={saving || detecting || modelsLoading}>
              {saved ? '✓ 已保存' : '保存'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
