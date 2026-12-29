import { API_BASE_URL } from '../config'
import { ApiError, fromHttp } from '../core/result'
import { isExpired, sessionManager } from '../session'

export interface RequestOptions {
  query?: Record<string, string | number | boolean | null | undefined>
  json?: unknown
  form?: FormData
  auth?: boolean
  timeoutMs?: number
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  let url = API_BASE_URL + path.replace(/^\/+/, '')
  if (query) {
    const params = new URLSearchParams()
    for (const [k, v] of Object.entries(query)) {
      if (v === null || v === undefined) continue
      params.append(k, String(v))
    }
    const qs = params.toString()
    if (qs) url += (url.includes('?') ? '&' : '?') + qs
  }
  return url
}

/**
 * Cliente HTTP da API. Injeta o Bearer, trata expiração local e 401
 * (logout automático), timeouts e mensagens de erro iguais ao app.
 */
export async function request<T = any>(
  method: string,
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const isLogin = path.toLowerCase().includes('auth/login')
  const auth = options.auth !== false && !isLogin
  const session = sessionManager.session

  if (auth && session && isExpired(session)) {
    sessionManager.logout(false)
    throw new ApiError('Token expirado', { code: 401 })
  }

  const headers: Record<string, string> = { Accept: 'application/json' }
  if (auth && session) headers.Authorization = `Bearer ${session.token}`

  let body: BodyInit | undefined
  if (options.form) {
    body = options.form
  } else if (options.json !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(options.json)
  }

  const controller = new AbortController()
  const timeout = options.timeoutMs ?? 40_000
  const timer = window.setTimeout(() => controller.abort(), timeout)

  let response: Response
  try {
    response = await fetch(buildUrl(path, options.query), {
      method,
      headers,
      body,
      signal: controller.signal,
      cache: 'no-store',
    })
  } catch (e: any) {
    window.clearTimeout(timer)
    if (e?.name === 'AbortError') {
      throw new ApiError('Tempo esgotado. Verifique sua conexão e tente novamente.', { network: true })
    }
    throw new ApiError('Sem conexão com a internet. Verifique sua rede.', { network: true })
  }
  window.clearTimeout(timer)

  const text = await response.text()

  if (!response.ok) {
    if (response.status === 401 && !isLogin) {
      sessionManager.logout(false)
    }
    let message = fromHttp(response.status, text || null)
    if (response.status === 429) {
      const retryAfter = Number(response.headers.get('Retry-After'))
      const minutos = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter / 60) : 15
      message = `Muitas tentativas de login. Tente novamente em ${minutos} minuto(s).`
    }
    throw new ApiError(message, {
      code: response.status,
      notFound: response.status === 404,
    })
  }

  if (!text) return null as T
  try {
    return JSON.parse(text) as T
  } catch {
    return text as unknown as T
  }
}

/** Envia requisição multipart com timeout estendido (ex.: criação de ocorrência). */
export function requestMultipart<T = any>(path: string, form: FormData, timeoutMs = 40_000): Promise<T> {
  return request<T>('POST', path, { form, timeoutMs })
}
