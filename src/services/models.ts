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

export async function fetchModels(cfg: AiConfig): Promise<string[]> {
  if (!cfg.apiKey) throw new Error('请先填写 API Key')
  if (!cfg.baseUrl.trim()) throw new Error('请先填写 Base URL')

  const url = buildUrl(cfg.baseUrl, '/v1/models?limit=1000')
  const headers: Record<string, string> = cfg.provider === 'anthropic'
    ? {
        'x-api-key': cfg.apiKey,
        'anthropic-version': '2023-06-01',
        ...(isDesktop() ? {} : { 'anthropic-dangerous-direct-browser-access': 'true' }),
      }
    : { Authorization: `Bearer ${cfg.apiKey}` }

  const res = await httpRequest({ url, headers })

  if (res.status === 404) {
    throw new Error(
      '该接口没有提供模型列表端点（404）。这不影响 AI 判题和提示功能，' +
      '请点击右上角「手动输入」直接填写模型名称（例如 deepseek-chat）。',
    )
  }
  if (!res.ok) throw new Error(describeHttpError(res.status, res.text))

  const payload = parseJson<unknown>(res.text)
  const list: unknown[] = Array.isArray(payload)
    ? payload
    : ((payload as ModelListPayload).data ?? (payload as ModelListPayload).models ?? [])

  const ids = list
    .map((m) => (typeof m === 'string' ? m : (m as RawModel)?.id ?? (m as RawModel)?.name))
    .filter((id): id is string => typeof id === 'string' && id.length > 0)

  const unique = Array.from(new Set(ids)).sort((a, b) => a.localeCompare(b))

  if (unique.length === 0) throw new Error('接口返回的模型列表为空')
  return unique
}
