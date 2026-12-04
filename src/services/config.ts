export type Provider = 'anthropic' | 'openai'

export interface AiConfig {
  provider: Provider
  apiKey: string
  baseUrl: string
  model: string
}

const KEY = 'offervia_ai_config'

const DEFAULTS: Record<Provider, Omit<AiConfig, 'apiKey'>> = {
  anthropic: {
    provider: 'anthropic',
    baseUrl: 'https://api.anthropic.com',
    model: 'claude-opus-5-5',
  },
  openai: {
    provider: 'openai',
    baseUrl: 'https://api.openai.com',
    model: 'gpt-4o',
  },
}

type StoredConfig = Omit<AiConfig, 'apiKey'> & {
  apiKey?: string
  encryptedKey?: string
}

let config: AiConfig = { ...DEFAULTS.anthropic, apiKey: '' }
let loadError = false

export function getConfig(): AiConfig {
  return config
}

export function hasConfigLoadError(): boolean {
  return loadError
}

export async function initializeConfig() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return
    const { apiKey = '', encryptedKey, ...settings } = JSON.parse(raw) as StoredConfig
    const bridge = window.offerviaBridge
    if (encryptedKey && bridge) {
      config = { ...settings, apiKey: await bridge.decryptKey(encryptedKey) }
    } else {
      config = { ...settings, apiKey }
      if (apiKey && bridge) await saveConfig(config)
    }
  } catch {
    loadError = true
  }
}

export async function saveConfig(next: AiConfig) {
  const bridge = window.offerviaBridge
  const { apiKey, ...settings } = next
  const stored: StoredConfig = bridge
    ? { ...settings, encryptedKey: apiKey ? await bridge.encryptKey(apiKey) : undefined }
    : next
  localStorage.setItem(KEY, JSON.stringify(stored))
  config = next
  loadError = false
}

export function getAiDestination(): string {
  const { baseUrl, apiKey } = getConfig()
  if (!apiKey) return ''
  try {
    return new URL(baseUrl).host
  } catch {
    return ''
  }
}

export function getDefaultBaseUrl(provider: Provider): string {
  return DEFAULTS[provider].baseUrl
}

export function getDefaultModel(provider: Provider): string {
  return DEFAULTS[provider].model
}

export function buildUrl(baseUrl: string, path: string): string {
  const base = baseUrl.trim().replace(/\/+$/, '')
  if (/\/v1$/.test(base) && path.startsWith('/v1/')) {
    return base + path.slice(3)
  }
  return base + path
}
