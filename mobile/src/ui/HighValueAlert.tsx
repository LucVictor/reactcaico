import { useCallback, useRef, useState } from 'react'
import { Dialog, Icon } from './components'
import { formatNumber } from '../core/format'

export interface HighValueAlert {
  code: 'HIGH_VALUE_ALERT'
  context?: 'damaged' | 'conference' | 'task_item' | string
  message?: string
  rules?: string[]
  quantity: number
  unit_cost?: number
  total?: number
  total_formatted?: string
  unit_cost_formatted?: string
  limit_total?: number
  quantity_factor?: number
  difference_limit?: number | null
  reference_quantity?: number | null
  suggested_quantity?: number | null
  confirm_field?: string
}

export interface HighValueDecision {
  /** true = reenviar com confirm_high_value. */
  confirmed: boolean
  /** Quantidade sugerida escolhida pelo operador (não confirma o cadastro). */
  suggestedQuantity?: number
}

export function isHighValueAlert(detail: unknown): detail is HighValueAlert {
  return !!detail && typeof detail === 'object' && !Array.isArray(detail)
    && (detail as any).code === 'HIGH_VALUE_ALERT'
}

const CONTEXT_TITLES: Record<string, string> = {
  damaged: 'Confirmar avaria com valor alto?',
  conference: 'Confirmar conferência com divergência alta?',
  task_item: 'Confirmar item com divergência alta?',
}

const CONTEXT_LABELS: Record<string, string> = {
  damaged: 'Avaria',
  conference: 'Conferência',
  task_item: 'Item da task',
}

function money(value: number | undefined, fallback: string | undefined): string {
  if (fallback?.trim()) return fallback
  const v = Number.isFinite(value) ? value as number : 0
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v)
}

function qty(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '-'
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 }).format(value)
}

function HighValueModal({ alert, productName, onDecision, onClose }: {
  alert: HighValueAlert
  productName?: string
  onDecision: (decision: HighValueDecision) => void
  onClose: () => void
}) {
  const context = alert.context ?? 'damaged'
  const rules = alert.rules ?? []
  const acimaDoLimite = rules.includes('TOTAL_ALTO')
  const quantidadeAcimaDoSistema = rules.includes('QUANTIDADE_MUITO_ACIMA_DO_SISTEMA')
  const divergenciaAlta = rules.includes('DIVERGENCIA_ALTA')
  const hasSuggested = alert.suggested_quantity !== null && alert.suggested_quantity !== undefined

  const row = (label: string, value: string, strong?: boolean, danger?: boolean) => (
    <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
      <span className="t-body-small muted grow">{label}</span>
      <span
        className={strong ? 't-title-large bold' : 't-body-medium semibold'}
        style={{ textAlign: 'right', color: danger ? 'var(--error)' : undefined }}
      >
        {value}
      </span>
    </div>
  )

  return (
    <Dialog onDismiss={onClose}>
      <div className="row" style={{ gap: 8, alignItems: 'center' }}>
        <Icon name="warning" filled style={{ color: 'var(--warning-amber)' }} />
        <h2 className="dialog-title" style={{ margin: 0 }}>{CONTEXT_TITLES[context] ?? 'Confirmar valor alto?'}</h2>
      </div>
      <div className="spacer-12" />
      {productName?.trim() && (
        <div className="t-body-medium semibold" style={{ marginBottom: 8 }}>{productName}</div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {row('Módulo', CONTEXT_LABELS[context] ?? context)}
        {row('Quantidade', qty(alert.quantity))}
        {row('Custo unitário', money(alert.unit_cost, alert.unit_cost_formatted))}
        {row('Custo total', money(alert.total, alert.total_formatted), true, true)}
        {alert.reference_quantity !== null && alert.reference_quantity !== undefined && (
          row('Quantidade do sistema', qty(alert.reference_quantity))
        )}
      </div>
      <div className="spacer-12" />
      <div style={{
        background: '#FFF8E1', border: '1px solid #FBC02D', borderRadius: 10, padding: '10px 12px',
        color: '#7A4F00',
      }}>
        <div className="t-body-medium semibold">
          {acimaDoLimite
            ? `Acima do limite de ${money(alert.limit_total, undefined)} permitido.`
            : quantidadeAcimaDoSistema
              ? 'Quantidade muito maior que a do sistema.'
              : divergenciaAlta
                ? `Divergência acima do limite de ${alert.difference_limit ?? 100} unidades.`
                : 'Confira os dados deste cadastro.'}
        </div>
        {quantidadeAcimaDoSistema && alert.reference_quantity !== null && alert.reference_quantity !== undefined && (
          <div className="t-body-small" style={{ marginTop: 4 }}>
            A quantidade informada é mais de {alert.quantity_factor ?? 100}x a do sistema.
          </div>
        )}
        <div className="t-label-small" style={{ marginTop: 4 }}>
          Confira se a quantidade está correta (use vírgula para decimais).
        </div>
      </div>
      {alert.message?.trim() && (
        <>
          <div className="spacer-8" />
          <div className="t-body-small muted">{alert.message}</div>
        </>
      )}
      <div className="spacer-16" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button
          type="button"
          className="btn btn-outlined btn-full"
          onClick={() => onDecision({ confirmed: false })}
        >
          Corrigir quantidade
        </button>
        {hasSuggested && (
          <button
            type="button"
            className="btn btn-outlined btn-full"
            onClick={() => onDecision({ confirmed: false, suggestedQuantity: alert.suggested_quantity ?? undefined })}
          >
            Trocar {qty(alert.quantity)} por {qty(alert.suggested_quantity)}
          </button>
        )}
        <button
          type="button"
          className="btn btn-full"
          style={{ background: 'var(--error)', color: 'var(--on-error)' }}
          onClick={() => onDecision({ confirmed: true })}
        >
          Confirmar mesmo assim
        </button>
      </div>
    </Dialog>
  )
}

export function useHighValueConfirmation() {
  const [state, setState] = useState<{ alert: HighValueAlert; productName?: string } | null>(null)
  const resolver = useRef<((decision: HighValueDecision) => void) | null>(null)

  const request = useCallback(
    (alert: HighValueAlert, productName?: string) =>
      new Promise<HighValueDecision>((resolve) => {
        resolver.current = resolve
        setState({ alert, productName })
      }),
    [],
  )

  const decide = useCallback((decision: HighValueDecision) => {
    const resolve = resolver.current
    resolver.current = null
    setState(null)
    resolve?.(decision)
  }, [])

  const modal = state ? (
    <HighValueModal
      alert={state.alert}
      productName={state.productName}
      onDecision={decide}
      onClose={() => decide({ confirmed: false })}
    />
  ) : null

  return { request, modal }
}
