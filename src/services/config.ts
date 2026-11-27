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

export function getConfig(): AiConfig {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as AiConfig
  } catch {}
  return { ...DEFAULTS.anthropic, apiKey: '' }
}

export function saveConfig(cfg: AiConfig) {
  localStorage.setItem(KEY, JSON.stringify(cfg))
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
