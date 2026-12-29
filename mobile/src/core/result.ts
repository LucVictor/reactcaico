import { extractDetail } from './json'

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string; code?: number | null; notFound?: boolean; network?: boolean }

export function ok<T>(data: T): ApiResult<T> {
  return { ok: true, data }
}

export function err<T = never>(
  message: string,
  extra: { code?: number | null; notFound?: boolean; network?: boolean } = {},
): ApiResult<T> {
  return { ok: false, message, ...extra }
}

export class ApiError extends Error {
  code: number | null
  notFound: boolean
  network: boolean
  constructor(message: string, opts: { code?: number | null; notFound?: boolean; network?: boolean } = {}) {
    super(message)
    this.name = 'ApiError'
    this.code = opts.code ?? null
    this.notFound = opts.notFound ?? false
    this.network = opts.network ?? false
  }
}

export function fromHttp(code: number, errorBody: string | null): string {
  const detail = extractDetail(errorBody)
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
      return { ok: false, message: e.message, code: e.code, notFound: e.notFound, network: e.network }
    }
    return { ok: false, message: `Erro inesperado: ${e?.message ?? 'tente novamente'}` }
  }
}
