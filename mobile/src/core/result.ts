import { extractDetail, extractStructuredDetail, type Json } from './json'

export interface ApiErrorExtra {
  code?: number | null
  notFound?: boolean
  network?: boolean
  detail?: Record<string, any> | null
}

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string; code?: number | null; notFound?: boolean; network?: boolean; detail?: Record<string, any> | null }

export function ok<T>(data: T): ApiResult<T> {
  return { ok: true, data }
}

export function err<T = never>(
  message: string,
  extra: ApiErrorExtra = {},
): ApiResult<T> {
  return { ok: false, message, ...extra }
}

export class ApiError extends Error {
  code: number | null
  notFound: boolean
  network: boolean
  detail: Record<string, any> | null
  constructor(message: string, opts: ApiErrorExtra = {}) {
    super(message)
    this.name = 'ApiError'
    this.code = opts.code ?? null
    this.notFound = opts.notFound ?? false
    this.network = opts.network ?? false
    this.detail = opts.detail ?? null
  }
}

/** Mensagem amigável para os erros de validação estruturados (422). */
export function describeStructuredDetail(detail: Record<string, any> | null | undefined): string | null {
  if (!detail) return null
  const code = typeof detail.code === 'string' ? detail.code : null
  if (code === 'INVALID_DECIMAL_SEPARATOR') {
    return 'Use vírgula como separador decimal (ex.: 12,5). Não use ponto.'
  }
  if (code === 'INVALID_QUANTITY') {
    return 'Informe uma quantidade numérica válida.'
  }
  if (typeof detail.message === 'string' && detail.message.trim()) return detail.message
  return null
}

export function fromHttp(code: number, errorBody: string | null): string {
  const structured = extractStructuredDetail(errorBody)
  const detail = describeStructuredDetail(structured) ?? extractDetail(errorBody)
  if (code === 400) return detail ?? 'Dados inválidos. Revise os campos.'
  if (code === 401) return 'Sessão expirada. Entre novamente.'
  if (code === 403) return detail ?? 'Acesso negado para esta operação.'
  if (code === 404) return detail ?? 'Registro não encontrado.'
  if (code === 409) return detail ?? 'Conflito: o registro já existe.'
  if (code === 413) return detail ?? 'Arquivo grande demais. Reduza ou comprima o arquivo.'
  if (code === 422) return detail ?? 'Dados inválidos. Revise os campos.'
  if (code === 429) return detail ?? 'Muitas tentativas. Aguarde alguns minutos e tente novamente.'
  if (code >= 500 && code <= 599) return `Erro no servidor (${code}). Tente novamente em instantes.`
  return detail ?? `Erro inesperado (${code}).`
}

/** Executa uma chamada e converte erros em ApiResult, como safeCall/safeElementCall. */
export async function run<T>(fn: () => Promise<T>): Promise<ApiResult<T>> {
  try {
    const data = await fn()
    if (data === undefined) return err('O servidor retornou uma resposta vazia.')
    return ok(data)
  } catch (e: any) {
    if (e instanceof ApiError) {
      return { ok: false, message: e.message, code: e.code, notFound: e.notFound, network: e.network, detail: e.detail }
    }
    return { ok: false, message: `Erro inesperado: ${e?.message ?? 'tente novamente'}` }
  }
}
