import { useState } from 'react'
import { taskRepository } from '../api/repositories'
import { DateField, ErrorCard, PrimaryButton, SectionCard } from '../ui/components'
import { prettyDate, todayIso } from '../core/format'
import { saveBlob } from '../core/download'

function shiftIsoDate(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y, (m || 1) - 1, (d || 1) + days)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export default function TaskExportScreen() {
  const today = todayIso()
  const [from, setFrom] = useState(() => shiftIsoDate(today, -29))
  const [to, setTo] = useState(today)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const applyRange = (days: number) => {
    const end = todayIso()
    setTo(end)
    setFrom(shiftIsoDate(end, -(days - 1)))
    setError(null)
    setSuccess(null)
  }

  const exportReport = async () => {
    if (loading) return
    setError(null)
    setSuccess(null)
    if (!from || !to) {
      setError('Informe a data inicial e a data final.')
      return
    }
    if (from > to) {
      setError('A data inicial não pode ser posterior à data final.')
      return
    }
    setLoading(true)
    const result = await taskRepository.exportReport(from, to)
    setLoading(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    const filename = result.data.filename?.trim() || `task_export_${from}_${to}.xlsx`
    saveBlob(result.data.blob, filename)
    setSuccess(`Planilha gerada com sucesso (${prettyDate(from)} a ${prettyDate(to)}).`)
  }

  return (
    <div className="screen-pad screen-col">
      <div className="t-title-large bold">Exportar tarefas</div>
      <div className="spacer-4" />
      <div className="t-body-small muted">
        Gera uma planilha com os itens das suas tarefas finalizadas e as suas conferências no período.
      </div>
      <div className="spacer-12" />

      <SectionCard title="Período">
        <DateField label="Data inicial" value={from} onValueChange={(v) => { setFrom(v); setSuccess(null) }} />
        <div className="spacer-12" />
        <DateField label="Data final" value={to} onValueChange={(v) => { setTo(v); setSuccess(null) }} />
        <div className="spacer-12" />
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-outlined" onClick={() => applyRange(7)}>Últimos 7 dias</button>
          <button type="button" className="btn btn-outlined" onClick={() => applyRange(30)}>Últimos 30 dias</button>
        </div>
      </SectionCard>

      <div className="spacer-12" />
      {error && (
        <>
          <ErrorCard message={error} />
          <div className="spacer-12" />
        </>
      )}
      {success && (
        <>
          <div
            className="row"
            style={{
              gap: 8, padding: '10px 12px', borderRadius: 10,
              background: 'var(--success-green-container)', color: 'var(--success-green)',
            }}
          >
            <span className="material-symbols-outlined filled" aria-hidden="true">check_circle</span>
            <span className="t-body-medium semibold grow">{success}</span>
          </div>
          <div className="spacer-12" />
        </>
      )}
      <PrimaryButton text="Gerar planilha" onClick={exportReport} loading={loading} />
      <div className="spacer-32" />
    </div>
  )
}
