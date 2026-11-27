import { buildUrl } from './config'
import type { AiConfig } from './config'

interface RawModel {
  id?: string
  name?: string
}

export async function fetchModels(cfg: AiConfig): Promise<string[]> {
  if (!cfg.apiKey) throw new Error('请先填写 API Key')
  if (!cfg.baseUrl.trim()) throw new Error('请先填写 Base URL')

  const url = buildUrl(cfg.baseUrl, '/v1/models?limit=1000')
  const headers: Record<string, string> = cfg.provider === 'anthropic'
    ? {
        'x-api-key': cfg.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      }
    : { Authorization: `Bearer ${cfg.apiKey}` }

  const res = await fetch(url, { headers })

  if (!res.ok) {
    const body = await res.text().catch(() => '')
    let message = `HTTP ${res.status}`
    try {
      const parsed = JSON.parse(body) as { error?: { message?: string } | string; message?: string }
      const err = parsed.error
      message = (typeof err === 'string' ? err : err?.message) ?? parsed.message ?? message
    } catch {
      if (body) message += ` — ${body.slice(0, 120)}`
    }
    throw new Error(message)
  }

  const payload = await res.json() as unknown
  const list: unknown[] = Array.isArray(payload)
    ? payload
    : ((payload as { data?: unknown[]; models?: unknown[] }).data
        ?? (payload as { models?: unknown[] }).models
        ?? [])

  const ids = list
    .map((m) => (typeof m === 'string' ? m : (m as RawModel)?.id ?? (m as RawModel)?.name))
    .filter((id): id is string => typeof id === 'string' && id.length > 0)

  const unique = Array.from(new Set(ids)).sort((a, b) => a.localeCompare(b))

  if (unique.length === 0) throw new Error('接口未返回任何模型')
  return unique
}
