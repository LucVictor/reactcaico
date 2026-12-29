import { useEffect, useRef, useState } from 'react'
import { targetRepository } from '../api/repositories'
import type { WeeklyTargetSummary, WeeklyTargetWeek } from '../api/models'
import { DropdownField, EmptyState, ErrorCard, Icon, PrimaryButton, RefreshRow, Spinner } from '../ui/components'
import { currentMonthIso, prettyDate } from '../core/format'
import { Routes, useNav } from '../nav'

function monthOptions(): { key: string; label: string }[] {
  const out: { key: string; label: string }[] = []
  const now = new Date()
  const fmt = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    out.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      label: fmt.format(d),
    })
  }
  return out
}

function progressColor(percent: number): string {
  if (percent < 50) return 'var(--error)'
  if (percent < 80) return 'var(--warning-amber)'
  return 'var(--success-green)'
}

function formatIsoDay(raw: string): string {
  if (!raw) return raw
  try {
    return prettyDate(raw).slice(0, 5)
  } catch {
    return raw
  }
}

function WeekRow({ week, metaSemanal }: { week: WeeklyTargetWeek; metaSemanal: number }) {
  const meta = week.metaSemana > 0 ? week.metaSemana : Math.max(1, metaSemanal)
  const percentual = Math.min(100, Math.max(0, Math.floor((week.quantidade * 100) / meta)))
  const color = week.atingiuMeta ? 'var(--success-green)' : progressColor(percentual)
  return (
    <div
      className="card"
      style={{
        marginTop: 4, marginBottom: 4, padding: 16, boxShadow: 'var(--shadow-1)',
        background: week.atingiuMeta ? 'color-mix(in srgb, var(--success-green-container) 45%, var(--card))' : 'var(--card)',
      }}
    >
      <div className="row-top">
        <div className="grow">
          <div className="t-title-medium semibold">Semana {week.numero}</div>
          <div className="spacer-4" />
          <div className="t-body-small muted">{week.periodo}</div>
        </div>
        <span className={`chip ${week.atingiuMeta ? 'green' : 'red'}`} style={{ borderRadius: 50 }}>
          {week.atingiuMeta ? 'Meta atingida' : 'Abaixo da meta'}
        </span>
      </div>
      <div className="spacer-12" />
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <span
          style={{ fontSize: 24, lineHeight: '32px', fontWeight: 700, color: week.atingiuMeta ? 'var(--success-green)' : 'var(--on-surface)' }}
        >
          {week.quantidade}
        </span>
        <span className="t-body-small muted" style={{ marginLeft: 6, marginBottom: 3 }}>de {meta} conferidas</span>
        <span className="grow" />
        <span
          className="t-label-medium semibold"
          style={{ marginBottom: 3, color: week.atingiuMeta ? 'var(--success-green)' : 'var(--on-surface-variant)' }}
        >
          {percentual}% da meta
        </span>
      </div>
      <div className="spacer-8" />
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${percentual}%`, background: week.atingiuMeta ? 'var(--success-green)' : color }} />
      </div>
      <div className="spacer-12" />
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div className="grow">
          <div className="t-label-small muted">Conferências</div>
          <div className="t-title-small">{week.conferencias}</div>
        </div>
        <div className="grow">
          <div className="t-label-small muted">Tarefas</div>
          <div className="t-title-small">{week.tasks}</div>
        </div>
        <div className="grow">
          <div className="t-label-small muted">Negativos</div>
          <div
            className={`t-title-small${week.quantidadeNegativos > 0 ? ' bold' : ''}`}
            style={week.quantidadeNegativos > 0 ? { color: 'var(--warning-amber)' } : undefined}
          >
            {week.quantidadeNegativos}
          </div>
        </div>
        <div className="grow">
          <div className="t-label-small muted">Faltam</div>
          <div
            className={`t-title-small${week.faltam > 0 ? ' bold' : ''}`}
            style={week.faltam > 0 ? { color: 'var(--warning-amber)' } : undefined}
          >
            {week.faltam > 0 ? week.faltam : '—'}
          </div>
        </div>
      </div>
    </div>
  )
}

function SummaryCard({ summary }: { summary: WeeklyTargetSummary }) {
  const cor = progressColor(summary.progressoPercentual)
  return (
    <div className="card" style={{ padding: 16, boxShadow: 'var(--shadow-1)' }}>
      <div className="row">
        <div className="grow">
          <div className="t-label-medium muted">Progresso do mês</div>
          <div className="spacer-4" />
          <div style={{ fontSize: 36, lineHeight: 44, fontWeight: 700, color: cor }}>{summary.progressoPercentual}%</div>
          <div className="t-body-small muted">{summary.semanasComMetaBatida} de {summary.totalSemanas} semanas com meta batida</div>
        </div>
        <span
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 50,
            background: `color-mix(in srgb, ${cor} 12%, transparent)`, color: cor,
          }}
        >
          <Icon name="speed" size={18} />
          <span className="t-title-small bold">{summary.semanasComMetaBatida}/{summary.totalSemanas}</span>
        </span>
      </div>
      <div className="spacer-12" />
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${summary.progressoPercentual}%`, background: cor }} />
      </div>
      <div className="spacer-12" />
      <div className="drawer-sep" style={{ margin: '0' }} />
      <div className="spacer-12" />
      <div className="row" style={{ alignItems: 'stretch', gap: 8 }}>
        <div className="grow" style={{ background: 'color-mix(in srgb, var(--surface-variant) 50%, transparent)', borderRadius: 10, padding: '10px 12px' }}>
          <div className="t-label-small muted">Total no mês</div>
          <div className="spacer-4" />
          <div className="t-title-medium bold">{summary.totalMes}</div>
        </div>
        <div className="grow" style={{ background: 'color-mix(in srgb, var(--surface-variant) 50%, transparent)', borderRadius: 10, padding: '10px 12px' }}>
          <div className="t-label-small muted">Meta semanal</div>
          <div className="spacer-4" />
          <div className="t-title-medium bold">{summary.metaSemanal}</div>
        </div>
      </div>
      {summary.periodoInicio && summary.periodoFim && (
        <>
          <div className="spacer-12" />
          <div className="t-label-small muted">
            Semanas de {formatIsoDay(summary.periodoInicio)} a {formatIsoDay(summary.periodoFim)}
          </div>
        </>
      )}
    </div>
  )
}

export default function TargetScreen() {
  const { push } = useNav()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedMonth, setSelectedMonth] = useState(currentMonthIso())
  const [summary, setSummary] = useState<WeeklyTargetSummary | null>(null)
  const inited = useRef(false)
  const monthRef = useRef(selectedMonth)
  monthRef.current = selectedMonth

  const load = async (month = monthRef.current) => {
    setLoading(true)
    setError(null)
    const result = await targetRepository.weeklyConference(month)
    if (monthRef.current === month) {
      if (result.ok) setSummary(result.data)
      else setError(result.message)
      setLoading(false)
    }
  }

  useEffect(() => {
    if (inited.current) return
    inited.current = true
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onMonthChange = (key: string) => {
    if (selectedMonth === key) return
    setSelectedMonth(key)
    setSummary(null)
    load(key)
  }

  return (
    <div className="screen-col">
      <RefreshRow onRefresh={() => load()} refreshing={loading} subtitle="Conferências + itens de tarefas" />

      {error ? (
        <div style={{ padding: '0 16px' }}>
          <ErrorCard message={error} />
          <div className="spacer-12" />
          <PrimaryButton text="Tentar novamente" onClick={() => load()} />
        </div>
      ) : loading && summary === null ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Spinner /></div>
      ) : summary === null ? (
        <EmptyState icon="speed" title="Nenhum resumo disponível" subtitle="Selecione outro mês ou tente atualizar." />
      ) : (
        <div className="screen-col" style={{ padding: '0 16px' }}>
          <div className="t-title-large bold">Conferência Semanal de Produtos</div>
          <div className="spacer-4" />
          <div className="t-body-small muted">Soma das conferências avulsas e dos itens conferidos nas tarefas.</div>
          <div className="spacer-12" />
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-outlined" onClick={() => push(Routes.CHECKLIST)}>
              <Icon name="checklist" size={18} />
              Checklist semanal
            </button>
            <button type="button" className="btn btn-outlined" onClick={() => push(Routes.TASK_EXPORT)}>
              <Icon name="download" size={18} />
              Exportar tarefas
            </button>
          </div>
          <div className="spacer-12" />
          <DropdownField
            label="Filtro de mês"
            selectedKey={selectedMonth}
            options={monthOptions()}
            onKeyChange={onMonthChange}
          />
          <div className="spacer-12" />
          <SummaryCard summary={summary} />
          <div className="spacer-12" />
          {summary.semanas.map((week) => (
            <WeekRow key={week.numero} week={week} metaSemanal={summary.metaSemanal} />
          ))}
          <div className="spacer-32" />
        </div>
      )}
    </div>
  )
}
