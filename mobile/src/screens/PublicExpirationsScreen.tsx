import { useEffect, useState } from 'react'
import { publicExpirationRepository } from '../api/repositories'
import type { PublicExpiration } from '../api/models'
import {
  DropdownField, EmptyState, ErrorCard, PrimaryButton, RefreshRow, Spinner,
} from '../ui/components'
import { formatQuantity, prettyDate } from '../core/format'

const LOCALS = [
  { key: '1', label: '1 - Matriz' },
  { key: '2', label: '2 - Parnamirim' },
  { key: '3', label: '3 - Zona Norte' },
  { key: '4', label: '4 - Lagoa Nova' },
]

function severity(days: number): { fg: string; bg: string } {
  if (days < 15) return { fg: 'var(--danger-red)', bg: 'var(--danger-red-container)' }
  if (days < 30) return { fg: '#7a5200', bg: 'var(--warning-amber-container)' }
  return { fg: 'var(--success-green)', bg: 'var(--success-green-container)' }
}

function daysLabel(days: number): string {
  if (days < 0) return `Vencido há ${Math.abs(days)} dia(s)`
  if (days === 0) return 'Vence hoje'
  if (days === 1) return 'Vence amanhã'
  return 'dias restantes'
}

export default function PublicExpirationsScreen() {
  const [selectedLocal, setSelectedLocal] = useState('1')
  const [items, setItems] = useState<PublicExpiration[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    const result = await publicExpirationRepository.visualization()
    setLoading(false)
    if (result.ok) {
      setItems(result.data)
    } else if (result.code === 404) {
      setItems([])
    } else {
      setError(result.message)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const localId = Number(selectedLocal)
  const visible = items
    .filter((item) => item.local === localId)
    .sort((a, b) => a.shelflifeDate.localeCompare(b.shelflifeDate))

  return (
    <div className="screen-col">
      <RefreshRow onRefresh={load} refreshing={loading} subtitle="Relatório público de vencimentos" />
      <div className="screen-pad" style={{ paddingTop: 4 }}>
        <DropdownField
          label="Selecionar local"
          selectedKey={selectedLocal}
          options={LOCALS}
          onKeyChange={setSelectedLocal}
        />
        <div className="spacer-12" />

        {error ? (
          <>
            <ErrorCard message={error} />
            <div className="spacer-12" />
            <PrimaryButton text="Tentar novamente" onClick={load} />
          </>
        ) : loading && items.length === 0 ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Spinner /></div>
        ) : visible.length === 0 ? (
          <EmptyState
            icon="event_available"
            title="Nenhum produto encontrado"
            subtitle="Não há vencimentos registrados para este local."
          />
        ) : (
          <>
            <div className="t-body-small muted" style={{ padding: '0 4px' }}>
              {visible.length} produto(s) • ordenados pela validade mais próxima
            </div>
            <div className="spacer-8" />
            {visible.map((item) => {
              const meta = severity(item.daysRemaining)
              return (
                <div key={item.id} className="card pad" style={{ marginBottom: 10, padding: 14 }}>
                  <div className="row-top" style={{ gap: 10 }}>
                    <div className="grow">
                      <div className="t-title-small semibold">{item.productName}</div>
                      <div className="spacer-4" />
                      <div className="t-body-small muted">Cód. {item.productCode || '-'}</div>
                      <div className="spacer-8" />
                      <div className="t-body-small">
                        Quantidade: <span className="semibold">{formatQuantity(item.quantity)}</span>
                      </div>
                      <div className="spacer-4" />
                      <div className="t-body-small">
                        Validade: <span className="semibold">{prettyDate(item.shelflifeDate)}</span>
                      </div>
                    </div>
                    <div
                      style={{
                        background: meta.bg, color: meta.fg, borderRadius: 12,
                        padding: '10px 12px', textAlign: 'center', minWidth: 84, flexShrink: 0,
                      }}
                    >
                      <div style={{ fontSize: 26, lineHeight: '30px', fontWeight: 700 }}>
                        {item.daysRemaining}
                      </div>
                      <div className="t-label-small semibold">{daysLabel(item.daysRemaining)}</div>
                    </div>
                  </div>
                </div>
              )
            })}
          </>
        )}
        <div className="spacer-32" />
      </div>
    </div>
  )
}
