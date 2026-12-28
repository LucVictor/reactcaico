// Utilidades de número, data e texto (mesmas regras do app Android).

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0'
  const fixed = Number(value.toPrecision(12))
  const s = String(fixed)
  if (s.includes('e') || s.includes('E')) {
    return Number(fixed.toFixed(6)).toString()
  }
  return s
}

export function formatQuantity(value: number): string {
  return formatNumber(value)
}

/** Limpa campo de quantidade: só dígitos e a primeira vírgula (ponto é descartado). */
export function sanitizeDecimalInput(value: string): string {
  const filtered = value.replace(/[^0-9,]/g, '')
  const firstComma = filtered.indexOf(',')
  if (firstComma === -1) return filtered
  return filtered.slice(0, firstComma + 1) + filtered.slice(firstComma + 1).replace(/,/g, '')
}

export function parseDecimalInput(value: string): number | null {
  const clean = sanitizeDecimalInput(value).replace(',', '.')
  if (clean === '' || clean === '.') return null
  const n = Number(clean)
  return Number.isFinite(n) ? n : null
}

export function formatQuantityInput(value: number): string {
  return formatQuantity(value).replace('.', ',')
}

// ---- Datas (sempre ISO yyyy-MM-dd no estado; exibição dd/MM/yyyy) ----

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

export function todayIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

export function firstOfMonthIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-01`
}

export function currentMonthIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`
}

export function nowIso(): string {
  return new Date().toISOString()
}

function parseIsoDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return Number.isNaN(d.getTime()) ? null : d
}

export function prettyDate(isoDate?: string | null): string {
  if (!isoDate) return '-'
  const d = parseIsoDate(isoDate)
  if (!d) return isoDate
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`
}

export function daysUntil(isoDate?: string | null): number | null {
  if (!isoDate) return null
  const d = parseIsoDate(isoDate)
  if (!d) return null
  const today = new Date()
  const t0 = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  const t1 = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
  return Math.round((t1 - t0) / 86_400_000)
}

export function expiryLabel(isoDate?: string | null): string {
  const days = daysUntil(isoDate)
  if (days === null) return prettyDate(isoDate)
  if (days < 0) return `Vencido há ${-days} dia(s)`
  if (days === 0) return 'Vence hoje'
  if (days === 1) return 'Vence amanhã'
  return `Vence em ${days} dias`
}

export function prettyDateTime(millis: number): string {
  const d = new Date(millis)
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

export function prettyDateTimeIso(raw?: string | null): string {
  if (!raw) return '-'
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return raw
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} às ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

export function prettyShortDuration(seconds: number): string {
  return seconds >= 60 ? `${Math.floor(seconds / 60)} min` : `${seconds} s`
}

/** Lista de meses (yyyy-MM) do ano corrente até o mês atual, do mais recente ao mais antigo. */
export function monthsOfYearUntilNow(): string[] {
  const now = new Date()
  const out: string[] = []
  for (let m = now.getMonth(); m >= 0; m--) {
    out.push(`${now.getFullYear()}-${pad2(m + 1)}`)
  }
  return out
}
