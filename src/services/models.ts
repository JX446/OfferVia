import { buildUrl } from './config'
import type { AiConfig } from './config'
import { httpRequest, describeHttpError, parseJson, isDesktop } from './http'

interface RawModel {
  id?: string
  name?: string
}

interface ModelListPayload {
  data?: unknown[]
  models?: unknown[]
}

function parseModels(text: string): string[] {
  const payload = parseJson<unknown>(text)
  const list: unknown[] = Array.isArray(payload)
    ? payload
    : ((payload as ModelListPayload).data ?? (payload as ModelListPayload).models ?? [])

  const ids = list
    .map((m) => (typeof m === 'string' ? m : (m as RawModel)?.id ?? (m as RawModel)?.name))
    .filter((id): id is string => typeof id === 'string' && id.length > 0)

  return Array.from(new Set(ids)).sort((a, b) => a.localeCompare(b))
}

// Gateways such as DeepSeek expose /anthropic/v1/messages but keep the model
// list on the root /v1/models path, so retry there when the prefixed one 404s.
function rootOf(baseUrl: string): string | null {
  const base = baseUrl.trim().replace(/\/+$/, '')
  const stripped = base.replace(/\/anthropic$/i, '')
  return stripped === base ? null : stripped
}

export async function fetchModels(cfg: AiConfig): Promise<string[]> {
  if (!cfg.apiKey) throw new Error('请先填写 API Key')
  if (!cfg.baseUrl.trim()) throw new Error('请先填写 Base URL')

  const headers: Record<string, string> = cfg.provider === 'anthropic'
    ? {
        'x-api-key': cfg.apiKey,
        'anthropic-version': '2023-06-01',
        ...(isDesktop() ? {} : { 'anthropic-dangerous-direct-browser-access': 'true' }),
      }
    : { Authorization: `Bearer ${cfg.apiKey}` }

  const res = await httpRequest({
    url: buildUrl(cfg.baseUrl, '/v1/models?limit=1000'),
    headers,
  })

  if (res.ok) {
    const models = parseModels(res.text)
    if (models.length === 0) throw new Error('接口返回的模型列表为空')
    return models
  }

  if (res.status === 404) {
    const root = rootOf(cfg.baseUrl)
    if (root) {
      const fallback = await httpRequest({
        url: buildUrl(root, '/v1/models?limit=1000'),
        headers: { Authorization: `Bearer ${cfg.apiKey}` },
      })
      if (fallback.ok) {
        const models = parseModels(fallback.text)
        if (models.length > 0) return models
      }
    }
    throw new Error(
      '该接口没有提供模型列表端点（404）。这不影响 AI 评价和提示功能，' +
      '请点击右上角「手动输入」直接填写模型名称（例如 deepseek-chat）。',
    )
  }

  throw new Error(describeHttpError(res.status, res.text))
}

// 记住每个接口上次拉到的模型列表，重新打开设置时直接复用。
const CACHE_KEY = 'offervia_model_cache'
const CACHE_LIMIT = 12

interface CacheEntry {
  models: string[]
  fetchedAt: number
}

type CacheStore = Record<string, CacheEntry>

function cacheKey(cfg: Pick<AiConfig, 'provider' | 'baseUrl'>): string {
  const base = cfg.baseUrl.trim().replace(/\/+$/, '').toLowerCase()
  return `${cfg.provider}|${base}`
}

function readCache(): CacheStore {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    const parsed = raw ? (JSON.parse(raw) as CacheStore) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function getCachedModels(cfg: Pick<AiConfig, 'provider' | 'baseUrl'>): string[] | null {
  const entry = readCache()[cacheKey(cfg)]
  if (!entry || !Array.isArray(entry.models) || entry.models.length === 0) return null
  return entry.models
}

export function saveCachedModels(cfg: Pick<AiConfig, 'provider' | 'baseUrl'>, models: string[]) {
  if (!cfg.baseUrl.trim() || models.length === 0) return

  const cache = readCache()
  cache[cacheKey(cfg)] = { models, fetchedAt: Date.now() }

  const trimmed = Object.entries(cache)
    .sort((a, b) => b[1].fetchedAt - a[1].fetchedAt)
    .slice(0, CACHE_LIMIT)
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(trimmed)))
  } catch {}
}
