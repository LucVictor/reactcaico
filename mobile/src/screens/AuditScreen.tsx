import { useState } from 'react'
import { auditRepository } from '../api/repositories'
import type { ConferenceItem } from '../api/models'
import {
  EmptyState, ErrorCard, Field, PrimaryButton, SectionCard, Spinner,
} from '../ui/components'
import { formatQuantity, prettyDate } from '../core/format'

function differenceColor(value: number): string {
  if (value > 0) return 'var(--success-green)'
  if (value < 0) return 'var(--danger-red)'
  return 'var(--on-surface-variant)'
}

function AuditRecordCard({ item }: { item: ConferenceItem }) {
  const diff = Number(item.difference) || 0
  return (
    <div className="card pad" style={{ marginBottom: 10 }}>
      <div className="row-top" style={{ gap: 8 }}>
        <div className="grow">
          <div className="t-title-small semibold">{item.productName || 'Produto'}</div>
          <div className="spacer-4" />
          <div className="t-body-small muted">
            Cód. {item.productCode || '-'} • {item.createdDate ? prettyDate(item.createdDate) : 'Sem data'}
            {item.createdBy ? ` • ${item.createdBy}` : ''}
          </div>
        </div>
        <span
          className="chip"
          style={{
            background: diff > 0 ? 'var(--success-green-container)' : diff < 0 ? 'var(--danger-red-container)' : 'var(--surface-variant)',
            color: differenceColor(diff),
            fontWeight: 700,
          }}
        >
          {diff > 0 ? '+' : ''}{formatQuantity(diff)}
        </span>
      </div>
      <div className="spacer-8" />
      <div className="row" style={{ gap: 16 }}>
        <div>
          <div className="t-label-small muted">Sistema</div>
          <div className="t-body-medium semibold">{formatQuantity(item.quantitySystem)}</div>
        </div>
        <div>
          <div className="t-label-small muted">Real</div>
          <div className="t-body-medium semibold">{formatQuantity(item.quantityReal)}</div>
        </div>
        <div>
          <div className="t-label-small muted">Diferença</div>
          <div className="t-body-medium semibold" style={{ color: differenceColor(diff) }}>
            {diff > 0 ? '+' : ''}{formatQuantity(diff)}
          </div>
        </div>
      </div>
    </div>
  )
}

export function AuditPanel() {
  const [code, setCode] = useState('')
  const [items, setItems] = useState<ConferenceItem[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searchedCode, setSearchedCode] = useState('')

  const search = async () => {
    const trimmed = code.trim()
    setError(null)
    if (!trimmed) {
      setError('Informe o código do produto.')
      return
    }
    setLoading(true)
    setItems(null)
    const result = await auditRepository.search(trimmed)
    setLoading(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setSearchedCode(trimmed)
    setItems(result.data)
  }

  return (
    <div className="screen-col">
      <SectionCard title="Auditoria de produto">
        <div className="t-body-small muted">
          Consulte o histórico de conferências de um produto. Sobra em verde, falta em vermelho.
        </div>
        <div className="spacer-12" />
        <Field
          label="Código do produto"
          value={code}
          onChange={(v) => { setCode(v); setError(null) }}
          placeholder="Ex.: 001234"
          onEnter={search}
          inputMode="numeric"
        />
        <div className="spacer-12" />
        <PrimaryButton text="Buscar" onClick={search} loading={loading} enabled={!!code.trim()} />
      </SectionCard>
      <div className="spacer-12" />

      {error && (
        <>
          <ErrorCard message={error} />
          <div className="spacer-12" />
        </>
      )}

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><Spinner /></div>
      ) : items === null ? (
        !error && (
          <EmptyState
            icon="manage_search"
            title="Pesquise um produto"
            subtitle="Digite o código do produto para ver as conferências registradas."
          />
        )
      ) : items.length === 0 ? (
        <EmptyState
          icon="history"
          title="Nenhuma conferência encontrada"
          subtitle={`Nenhum registro para o código ${searchedCode}. Confira o código e tente novamente.`}
        />
      ) : (
        <>
          <div className="t-body-small muted" style={{ padding: '0 4px' }}>
            {items.length} conferência(s) encontrada(s) para o código {searchedCode}
          </div>
          <div className="spacer-8" />
          {items.map((item) => <AuditRecordCard key={item.id} item={item} />)}
        </>
      )}
    </div>
  )
}

export default function AuditScreen() {
  return (
    <div className="screen-pad screen-col">
      <AuditPanel />
      <div className="spacer-32" />
    </div>
  )
}
