import { useEffect, useRef, useState } from 'react'
import {
  conferenceRepository, damagedRepository, receiptRepository, targetRepository,
} from '../api/repositories'
import type { ConferenceItem, DamagedItem, ReceiptHeader } from '../api/models'
import type { Session } from '../session'
import {
  Dialog, EmptyState, ErrorCard, Icon, PrimaryButton, RefreshRow, Spinner,
} from '../ui/components'
import { formatQuantity, prettyDate } from '../core/format'

type TaskKey = 'conference' | 'damaged' | 'receipt' | 'negative'

const TASKS: { key: TaskKey; label: string; icon: string }[] = [
  { key: 'conference', label: 'Conferência', icon: 'fact_check' },
  { key: 'damaged', label: 'Avarias', icon: 'warning_amber' },
  { key: 'receipt', label: 'Recebimento', icon: 'local_shipping' },
  { key: 'negative', label: 'Negativos', icon: 'trending_down' },
]

const WEEK_LABELS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

function isoFromDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

function parseIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y || 1970, (m || 1) - 1, d || 1)
}

function addDays(iso: string, days: number): string {
  const d = parseIso(iso)
  d.setDate(d.getDate() + days)
  return isoFromDate(d)
}

function mondayOf(date: Date): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const dow = d.getDay()
  const diff = dow === 0 ? -6 : 1 - dow
  d.setDate(d.getDate() + diff)
  return isoFromDate(d)
}

function weekDays(monday: string): string[] {
  return Array.from({ length: 6 }, (_, i) => addDays(monday, i))
}

function shortDate(iso: string): string {
  return prettyDate(iso).slice(0, 5)
}

function computeMonthlyGoal(month: string, metaMensal: number, conferences: ConferenceItem[]): Record<string, number> {
  const [year, monthNumber] = month.split('-').map(Number)
  const totalDays = new Date(year || 1970, monthNumber || 1, 0).getDate()
  const counts: Record<string, number> = {}
  for (const c of conferences) {
    const day = (c.createdDate || '').slice(0, 10)
    if (day) counts[day] = (counts[day] || 0) + 1
  }

  let remaining = metaMensal
  let remainingWeekdays = 0
  for (let d = 1; d <= totalDays; d++) {
    const dow = new Date(year, monthNumber - 1, d).getDay()
    if (dow !== 0 && dow !== 6) remainingWeekdays++
  }

  const metaPorDia: Record<string, number> = {}
  for (let d = 1; d <= totalDays; d++) {
    const date = new Date(year, monthNumber - 1, d)
    const iso = isoFromDate(date)
    const dow = date.getDay()
    const weekend = dow === 0 || dow === 6
    if (weekend) {
      metaPorDia[iso] = 0
      continue
    }
    const metaDia = remainingWeekdays > 0 ? Math.round(remaining / remainingWeekdays) : 0
    metaPorDia[iso] = metaDia
    remaining -= counts[iso] || 0
    remainingWeekdays--
  }
  return metaPorDia
}

export default function ChecklistScreen({ session }: { session: Session }) {
  const [weekStart, setWeekStart] = useState(() => mondayOf(new Date()))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [conferences, setConferences] = useState<ConferenceItem[]>([])
  const [damages, setDamages] = useState<DamagedItem[]>([])
  const [receipts, setReceipts] = useState<ReceiptHeader[]>([])
  const [metaPorDia, setMetaPorDia] = useState<Record<string, number>>({})
  const [metaMensal, setMetaMensal] = useState(0)

  const [selected, setSelected] = useState<{ key: TaskKey; day: string } | null>(null)
  const requestId = useRef(0)

  const days = weekDays(weekStart)
  const month = weekStart.slice(0, 7)
  const monthDate = parseIso(weekStart)
  const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(monthDate)

  const load = async (monday = weekStart) => {
    const id = ++requestId.current
    setLoading(true)
    setError(null)
    const weekEnd = addDays(monday, 5)
    const currentMonth = monday.slice(0, 7)
    const [year, monthNumber] = currentMonth.split('-').map(Number)
    const lastDay = new Date(year || 1970, monthNumber || 1, 0).getDate()
    const monthStart = `${currentMonth}-01`
    const monthEnd = `${currentMonth}-${pad2(lastDay)}`

    const [targetRes, weekConfRes, monthConfRes, damagedRes, receiptRes] = await Promise.all([
      targetRepository.monthlyTargets(currentMonth),
      conferenceRepository.listBetween(monday, weekEnd, session.userId),
      conferenceRepository.listBetween(monthStart, monthEnd, session.userId),
      damagedRepository.list(monday, weekEnd),
      receiptRepository.list({ startDate: monday, endDate: weekEnd }),
    ])
    if (id !== requestId.current) return

    const failures: string[] = []
    if (!targetRes.ok) failures.push(targetRes.message)
    if (!weekConfRes.ok) failures.push(weekConfRes.message)
    if (!monthConfRes.ok) failures.push(monthConfRes.message)
    if (!damagedRes.ok) failures.push(damagedRes.message)
    if (!receiptRes.ok) failures.push(receiptRes.message)

    const filterConferenceUser = (c: ConferenceItem) => {
      if (c.userId !== null) return c.userId === session.userId
      if (c.createdBy) return c.createdBy === session.name
      return true
    }

    const weekConfs = weekConfRes.ok ? weekConfRes.data.filter(filterConferenceUser) : []
    const monthConfs = monthConfRes.ok ? monthConfRes.data.filter(filterConferenceUser) : []
    const filteredDamages = damagedRes.ok
      ? damagedRes.data.filter((d) => {
          if (d.userId !== null) return d.userId === session.userId
          if (d.createdBy) return d.createdBy === session.name
          return true
        })
      : []
    const filteredReceipts = receiptRes.ok
      ? receiptRes.data.filter((r) => r.userId === session.userId)
      : []

    const target = targetRes.ok ? targetRes.data.find((t) => t.userId === session.userId) : null
    const monthlyGoal = target?.quantity ?? 0

    setConferences(weekConfs)
    setDamages(filteredDamages)
    setReceipts(filteredReceipts)
    setMetaMensal(monthlyGoal)
    setMetaPorDia(computeMonthlyGoal(currentMonth, monthlyGoal, monthConfs))
    setError(failures.length > 0 ? failures[0] : null)
    setLoading(false)
  }

  useEffect(() => {
    void load(weekStart)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekStart])

  const negatives = conferences.filter((c) => (Number(c.quantitySystem) || 0) < 0)

  const recordsForDay = (key: TaskKey, day: string) => {
    const forDay = <T extends { createdDate: string | null }>(list: T[]) =>
      list.filter((r) => typeof r.createdDate === 'string' && r.createdDate.startsWith(day))
    if (key === 'conference') return forDay(conferences)
    if (key === 'negative') return forDay(negatives)
    if (key === 'damaged') return forDay(damages)
    return forDay(receipts)
  }

  const isDone = (key: TaskKey, day: string): boolean => {
    if (key === 'conference') {
      const count = recordsForDay('conference', day).length
      const goal = metaPorDia[day] ?? 0
      return count >= goal
    }
    if (key === 'negative') return recordsForDay('negative', day).length >= 5
    return recordsForDay(key, day).length > 0
  }

  const isCurrentWeek = weekStart === mondayOf(new Date())

  const renderRecords = (key: TaskKey, day: string) => {
    if (key === 'conference' || key === 'negative') {
      const list = recordsForDay(key, day) as ConferenceItem[]
      if (list.length === 0) {
        return <div className="t-body-medium muted text-center" style={{ padding: 16 }}>Nenhum registro encontrado neste dia.</div>
      }
      return (
        <>
          {list.map((r) => {
            const diff = Number(r.difference) || 0
            return (
              <div key={r.id} className="card pad" style={{ marginBottom: 8, padding: 12 }}>
                <div className="t-title-small semibold">{r.productName || 'Produto'}</div>
                <div className="spacer-4" />
                <div className="t-body-small muted">
                  Cód. {r.productCode || '-'}
                  {r.createdBy ? ` • ${r.createdBy}` : ''}
                </div>
                <div className="spacer-4" />
                <div className="t-body-small">
                  Sistema {formatQuantity(r.quantitySystem)} • Real {formatQuantity(r.quantityReal)} • Diferença{' '}
                  <span
                    className="semibold"
                    style={{ color: diff > 0 ? 'var(--success-green)' : diff < 0 ? 'var(--danger-red)' : undefined }}
                  >
                    {diff > 0 ? '+' : ''}{formatQuantity(diff)}
                  </span>
                </div>
              </div>
            )
          })}
        </>
      )
    }
    if (key === 'damaged') {
      const list = recordsForDay('damaged', day) as DamagedItem[]
      if (list.length === 0) {
        return <div className="t-body-medium muted text-center" style={{ padding: 16 }}>Nenhum registro encontrado neste dia.</div>
      }
      return (
        <>
          {list.map((r) => (
            <div key={r.id} className="card pad" style={{ marginBottom: 8, padding: 12 }}>
              <div className="t-title-small semibold">{r.productName || 'Produto'}</div>
              <div className="spacer-4" />
              <div className="t-body-small muted">
                Cód. {r.productCode || '-'}
                {r.createdBy ? ` • ${r.createdBy}` : ''}
              </div>
              <div className="spacer-4" />
              <div className="t-body-small">Quantidade: <span className="semibold">{formatQuantity(r.quantity)}</span></div>
            </div>
          ))}
        </>
      )
    }
    const list = recordsForDay('receipt', day) as ReceiptHeader[]
    if (list.length === 0) {
      return <div className="t-body-medium muted text-center" style={{ padding: 16 }}>Nenhum registro encontrado neste dia.</div>
    }
    return (
      <>
        {list.map((r) => (
          <div key={r.id} className="card pad" style={{ marginBottom: 8, padding: 12 }}>
            <div className="row" style={{ gap: 8 }}>
              <div className="t-title-small semibold grow">Recebimento #{r.id}</div>
              <span className={`chip ${r.completed ? 'green' : 'amber'}`}>
                {r.completed ? 'Finalizado' : 'Em andamento'}
              </span>
            </div>
            <div className="spacer-4" />
            <div className="t-body-small muted">{r.userName || session.name}</div>
            <div className="spacer-4" />
            <div className="t-body-small">
              Itens: {r.itemsCount} • Qtd. física: {formatQuantity(r.totalPhysicalQuantity)}
            </div>
          </div>
        ))}
      </>
    )
  }

  const selectedTask = selected ? TASKS.find((t) => t.key === selected.key) ?? null : null

  return (
    <div className="screen-col">
      <RefreshRow
        onRefresh={() => load()}
        refreshing={loading}
        subtitle={`Checklist semanal • ${monthLabel}`}
      />

      <div className="screen-pad" style={{ paddingTop: 4 }}>
        <div className="card pad" style={{ padding: 12 }}>
          <div className="row" style={{ gap: 8 }}>
            <button
              type="button"
              className="icon-btn primary"
              onClick={() => setWeekStart(addDays(weekStart, -7))}
              aria-label="Semana anterior"
            >
              <Icon name="chevron_left" />
            </button>
            <div className="grow text-center">
              <div className="t-title-small semibold">
                Semana de {shortDate(days[0])} a {shortDate(days[5])}
              </div>
              <div className="t-body-small muted">
                Meta mensal: {metaMensal} conferência(s)
              </div>
            </div>
            <button
              type="button"
              className="icon-btn primary"
              onClick={() => setWeekStart(addDays(weekStart, 7))}
              aria-label="Próxima semana"
            >
              <Icon name="chevron_right" />
            </button>
          </div>
          {!isCurrentWeek && (
            <>
              <div className="spacer-8" />
              <button
                type="button"
                className="btn btn-text"
                onClick={() => setWeekStart(mondayOf(new Date()))}
                style={{ width: '100%' }}
              >
                Ir para a semana atual
              </button>
            </>
          )}
        </div>

        <div className="spacer-12" />

        {error && (
          <>
            <ErrorCard message={error} />
            <div className="spacer-8" />
            <PrimaryButton text="Tentar novamente" onClick={() => load()} />
            <div className="spacer-12" />
          </>
        )}

        {loading && conferences.length === 0 && damages.length === 0 && receipts.length === 0 && !error ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Spinner /></div>
        ) : (
          TASKS.map((task) => (
            <div key={task.key} className="card pad" style={{ marginBottom: 12, padding: 14 }}>
              <div className="row" style={{ gap: 8 }}>
                <Icon name={task.icon} filled style={{ color: 'var(--primary)' }} />
                <div className="t-title-small semibold grow">{task.label}</div>
                {task.key === 'negative' && (
                  <span className="t-label-small muted">mín. 5 por dia</span>
                )}
              </div>
              <div className="spacer-12" />
              <div className="row" style={{ gap: 6, alignItems: 'stretch' }}>
                {days.map((day, index) => {
                  const done = isDone(task.key, day)
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setSelected({ key: task.key, day })}
                      aria-label={`${task.label} em ${prettyDate(day)}: ${done ? 'concluído' : 'pendente'}`}
                      style={{
                        flex: 1, minWidth: 0, border: 'none', borderRadius: 10, padding: '8px 2px',
                        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
                        background: done ? 'var(--success-green-container)' : 'var(--danger-red-container)',
                        color: done ? 'var(--success-green)' : 'var(--danger-red)',
                      }}
                    >
                      <span className="t-label-small" style={{ color: 'var(--on-surface-variant)' }}>{WEEK_LABELS[index]}</span>
                      <Icon name={done ? 'check_circle' : 'cancel'} filled size={20} />
                      <span className="t-label-small" style={{ color: 'var(--on-surface)', fontSize: 10 }}>{shortDate(day)}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))
        )}

        {!loading && !error && conferences.length === 0 && damages.length === 0 && receipts.length === 0 && (
          <EmptyState
            icon="checklist"
            title="Nenhum registro nesta semana"
            subtitle="Quando houver conferências, avarias ou recebimentos, eles aparecerão aqui."
          />
        )}
        <div className="spacer-24" />
      </div>

      {selected && selectedTask && (
        <Dialog onDismiss={() => setSelected(null)}>
          <h2 className="dialog-title" style={{ fontSize: 20, lineHeight: 26, marginBottom: 8 }}>
            {selectedTask.label}
          </h2>
          <div className="t-label-medium muted" style={{ marginBottom: 4 }}>
            {prettyDate(selected.day)}
          </div>
          {selected.key === 'conference' && (
            <div className="t-body-small muted" style={{ marginBottom: 12 }}>
              Meta do dia: {metaPorDia[selected.day] ?? 0} • Registros: {recordsForDay('conference', selected.day).length}
            </div>
          )}
          {selected.key === 'negative' && (
            <div className="t-body-small muted" style={{ marginBottom: 12 }}>
              Registros negativos: {recordsForDay('negative', selected.day).length} de 5 necessários
            </div>
          )}
          <div style={{ marginTop: 8 }}>
            {renderRecords(selected.key, selected.day)}
          </div>
          <div className="dialog-actions">
            <button type="button" className="btn btn-text neutral" onClick={() => setSelected(null)}>Fechar</button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
