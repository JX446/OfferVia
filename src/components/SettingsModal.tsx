import { useState } from 'react'
import { getConfig, saveConfig, getDefaultBaseUrl, getDefaultModel } from '../services/config'
import type { AiConfig, Provider } from '../services/config'
import './SettingsModal.css'

interface Props {
  onClose: () => void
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

export default function SettingsModal({ onClose }: Props) {
  const [cfg, setCfg] = useState<AiConfig>(getConfig())
  const [saved, setSaved] = useState(false)
  const [customModel, setCustomModel] = useState(false)

  const presetModels = cfg.provider === 'anthropic' ? ANTHROPIC_MODELS : OPENAI_MODELS
  const isCustom = !presetModels.includes(cfg.model)

  function setProvider(p: Provider) {
    setCfg(prev => ({
      ...prev,
      provider: p,
      baseUrl: getDefaultBaseUrl(p),
      model: getDefaultModel(p),
    }))
    setCustomModel(false)
  }

  function handleSave() {
    saveConfig(cfg)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">AI 接入设置</h2>
          <button className="modal-close" onClick={onClose} aria-label="关闭">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div className="modal-body">
          {/* Provider toggle */}
          <div className="setting-group">
            <label className="setting-label">API 提供商</label>
            <div className="provider-tabs">
              <button
                className={`provider-tab ${cfg.provider === 'anthropic' ? 'active' : ''}`}
                onClick={() => setProvider('anthropic')}
              >
                <span className="provider-icon">🤖</span>
                Anthropic
              </button>
              <button
                className={`provider-tab ${cfg.provider === 'openai' ? 'active' : ''}`}
                onClick={() => setProvider('openai')}
              >
                <span className="provider-icon">✦</span>
                OpenAI 兼容
              </button>
            </div>
            <p className="setting-desc">
              {cfg.provider === 'anthropic'
                ? 'Claude 系列模型，使用 Anthropic 格式 API'
                : '支持 OpenAI 格式的接口，包括 OpenAI、Azure、各类国产大模型等'}
            </p>
          </div>

          {/* Base URL */}
          <div className="setting-group">
            <label className="setting-label" htmlFor="base-url">Base URL</label>
            <input
              id="base-url"
              type="text"
              className="setting-input"
              value={cfg.baseUrl}
              onChange={e => setCfg(p => ({ ...p, baseUrl: e.target.value }))}
              placeholder={getDefaultBaseUrl(cfg.provider)}
            />
            <p className="setting-desc">
              修改此项可接入代理或其他兼容接口（如 DeepSeek、通义千问等）
            </p>
          </div>

          {/* API Key */}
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
            <p className="setting-desc">密钥仅存储在本地浏览器，不会上传</p>
          </div>

          {/* Model */}
          <div className="setting-group">
            <div className="model-label-row">
              <label className="setting-label" htmlFor="model-select">模型</label>
              <button
                className={`custom-model-toggle ${customModel || isCustom ? 'active' : ''}`}
                onClick={() => setCustomModel(v => !v)}
              >
                {customModel || isCustom ? '预设列表' : '自定义输入'}
              </button>
            </div>

            {customModel || isCustom ? (
              <input
                id="model-select"
                type="text"
                className="setting-input"
                value={cfg.model}
                onChange={e => setCfg(p => ({ ...p, model: e.target.value }))}
                placeholder="输入模型名称，如 deepseek-chat"
              />
            ) : (
              <div className="model-grid">
                {presetModels.map(m => (
                  <button
                    key={m}
                    className={`model-chip ${cfg.model === m ? 'active' : ''}`}
                    onClick={() => setCfg(p => ({ ...p, model: m }))}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="modal-actions">
            <button className="modal-cancel" onClick={onClose}>取消</button>
            <button className="modal-save" onClick={handleSave}>
              {saved ? '✓ 已保存' : '保存'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
