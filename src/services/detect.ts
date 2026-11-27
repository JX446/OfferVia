import type { Provider } from './config'
import { buildUrl } from './config'
import { httpRequest, isDesktop } from './http'

// A deliberately invalid model name: the endpoint answers 400 (route exists,
// request rejected) without generating anything or consuming tokens.
const PROBE_BODY = JSON.stringify({
  model: '__offervia_probe__',
  max_tokens: 1,
  messages: [{ role: 'user', content: 'hi' }],
})

function headersFor(provider: Provider, apiKey: string): Record<string, string> {
  const base: Record<string, string> = { 'Content-Type': 'application/json' }
  if (provider === 'anthropic') {
    return {
      ...base,
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      ...(isDesktop() ? {} : { 'anthropic-dangerous-direct-browser-access': 'true' }),
    }
  }
  return { ...base, Authorization: `Bearer ${apiKey}` }
}

async function routeExists(url: string, headers: Record<string, string>): Promise<boolean> {
  try {
    const res = await httpRequest({ url, method: 'POST', headers, body: PROBE_BODY })
    if (res.status === 0) return false
    return res.status !== 404
  } catch {
    return false
  }
}

export async function detectProvider(baseUrl: string, apiKey: string): Promise<Provider | null> {
  const base = baseUrl.trim().replace(/\/+$/, '')
  if (!base || !apiKey) return null

  if (/\/anthropic$/i.test(base) || /:\/\/[^/]*anthropic\./i.test(base)) return 'anthropic'
  if (/openai|azure|openrouter/i.test(base)) return 'openai'

  const [anthropicReachable, openaiReachable] = await Promise.all([
    routeExists(buildUrl(base, '/v1/messages'), headersFor('anthropic', apiKey)),
    routeExists(buildUrl(base, '/v1/chat/completions'), headersFor('openai', apiKey)),
  ])

  if (anthropicReachable && !openaiReachable) return 'anthropic'
  if (openaiReachable && !anthropicReachable) return 'openai'
  if (anthropicReachable && openaiReachable) return 'openai'
  return null
}
