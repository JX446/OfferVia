export interface HttpOptions {
  url: string
  method?: string
  headers?: Record<string, string>
  body?: string
}

export interface HttpResponse {
  ok: boolean
  status: number
  text: string
}

interface BridgeResult {
  ok: boolean
  status: number
  body?: string
  error?: string
}

interface SaveResult {
  ok: boolean
  path?: string
  canceled?: boolean
  error?: string
}

interface Bridge {
  encryptKey: (key: string) => Promise<string>
  decryptKey: (key: string) => Promise<string>
  request: (opts: HttpOptions) => Promise<BridgeResult>
  setNativeTheme?: (theme: string) => void
  saveFile?: (payload: { defaultName?: string; content: string }) => Promise<SaveResult>
}

declare global {
  interface Window {
    offerviaBridge?: Bridge
  }
}

export function isDesktop(): boolean {
  return typeof window !== 'undefined' && !!window.offerviaBridge
}

export async function httpRequest(opts: HttpOptions): Promise<HttpResponse> {
  const bridge = typeof window !== 'undefined' ? window.offerviaBridge : undefined

  if (bridge) {
    const result = await bridge.request(opts)
    if (result.error) throw new Error(result.error)
    return { ok: result.ok, status: result.status, text: result.body ?? '' }
  }

  let res: Response
  try {
    res = await fetch(opts.url, {
      method: opts.method ?? 'GET',
      headers: opts.headers,
      body: opts.body,
    })
  } catch {
    throw new Error(
      '请求被浏览器拦截：目标接口未开放跨域访问（CORS）。请使用桌面客户端，或改用支持浏览器直连的接口。'
    )
  }

  return { ok: res.ok, status: res.status, text: await res.text() }
}

export function describeHttpError(status: number, text: string): string {
  let detail = ''
  try {
    const json = JSON.parse(text) as { error?: { message?: string } | string; message?: string }
    const err = json.error
    detail = (typeof err === 'string' ? err : err?.message) ?? json.message ?? ''
  } catch {
    detail = text.trim().slice(0, 200)
  }

  const base =
    status === 401 ? 'API Key 无效或已过期（401）'
    : status === 403 ? '无权访问该接口（403）'
    : status === 404 ? '接口路径不存在（404），请检查 Base URL 是否填写正确'
    : status === 429 ? '请求过于频繁，已被限流（429）'
    : status >= 500 ? `服务端错误（HTTP ${status}）`
    : `请求失败（HTTP ${status}）`

  return detail ? `${base}：${detail}` : base
}

export function parseJson<T>(text: string): T {
  try {
    return JSON.parse(text) as T
  } catch {
    throw new Error(`接口返回的不是合法 JSON：${text.trim().slice(0, 100)}`)
  }
}
