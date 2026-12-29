// Acesso tolerante a JSON, como o JsonUtil.kt do app.

export type Json = any

export function asObjectOrNull(el: any): Record<string, any> | null {
  return el && typeof el === 'object' && !Array.isArray(el) ? el : null
}

export function asArrayOrNull(el: any): any[] | null {
  return Array.isArray(el) ? el : null
}

export function str(obj: any, ...keys: string[]): string | null {
  for (const key of keys) {
    if (!obj || typeof obj !== 'object') continue
    const el = obj[key]
    if (el === undefined || el === null) continue
    if (typeof el === 'string') return el
    if (typeof el === 'number') return formatNumber(el)
    if (typeof el === 'boolean') return el ? 'true' : 'false'
  }
  return null
}

export function intOrNull(obj: any, ...keys: string[]): number | null {
  for (const key of keys) {
    if (!obj || typeof obj !== 'object') continue
    const el = obj[key]
    if (el === undefined || el === null) continue
    if (typeof el === 'number' && Number.isFinite(el)) return Math.trunc(el)
    if (typeof el === 'string') {
      const n = parseInt(el, 10)
      if (!Number.isNaN(n)) return n
    }
    if (typeof el === 'boolean') return el ? 1 : 0
  }
  return null
}

export function doubleOrNull(obj: any, ...keys: string[]): number | null {
  for (const key of keys) {
    if (!obj || typeof obj !== 'object') continue
    const el = obj[key]
    if (el === undefined || el === null) continue
    if (typeof el === 'number' && Number.isFinite(el)) return el
    if (typeof el === 'string') {
      const n = Number(el.replace(',', '.'))
      if (Number.isFinite(n) && el.trim() !== '') return n
    }
  }
  return null
}

export function boolOrNull(obj: any, ...keys: string[]): boolean | null {
  for (const key of keys) {
    if (!obj || typeof obj !== 'object') continue
    const el = obj[key]
    if (el === undefined || el === null) continue
    if (typeof el === 'boolean') return el
    if (typeof el === 'number') return el === 1
    if (typeof el === 'string') {
      if (el === 'true' || el === '1') return true
      if (el === 'false' || el === '0') return false
    }
  }
  return null
}

export function parseObjectList(el: any): Record<string, any>[] {
  if (el === null || el === undefined) return []
  if (Array.isArray(el)) return el.map(asObjectOrNull).filter(Boolean) as Record<string, any>[]
  if (typeof el === 'object') return [el]
  return []
}

export function parseFirstObject(el: any): Record<string, any> | null {
  if (el === null || el === undefined) return null
  if (Array.isArray(el)) return asObjectOrNull(el[0])
  return asObjectOrNull(el)
}

export function extractDetail(errorBody: string | null | undefined): string | null {
  if (!errorBody || !errorBody.trim()) return null
  try {
    const element = JSON.parse(errorBody)
    const detail = element && typeof element === 'object' && !Array.isArray(element) && 'detail' in element
      ? element.detail
      : element
    if (detail === null || detail === undefined) return null
    if (typeof detail === 'string') return detail.trim() ? detail : null
    if (typeof detail === 'number' || typeof detail === 'boolean') return String(detail)
    if (Array.isArray(detail)) {
      const parts = detail.map((item: any) => {
        if (typeof item === 'string') return item
        if (item && typeof item === 'object' && typeof item.msg === 'string') return item.msg
        return null
      }).filter(Boolean)
      const joined = parts.join('\n')
      return joined.trim() ? joined : null
    }
    if (typeof detail === 'object') {
      if (typeof detail.message === 'string' && detail.message.trim()) return detail.message
      if (typeof detail.msg === 'string' && detail.msg.trim()) return detail.msg
    }
    return null
  } catch {
    return null
  }
}

/** Extrai o `detail` quando é um objeto estruturado (ex.: HIGH_VALUE_ALERT). */
export function extractStructuredDetail(errorBody: string | null | undefined): Record<string, any> | null {
  if (!errorBody || !errorBody.trim()) return null
  try {
    const element = JSON.parse(errorBody)
    const detail = element && typeof element === 'object' && !Array.isArray(element) && 'detail' in element
      ? element.detail
      : element
    return asObjectOrNull(detail)
  } catch {
    return null
  }
}

import { formatNumber } from './format'
