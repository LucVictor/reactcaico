import { useEffect, useRef, useState } from 'react'
import { conferenceRepository, localRepository, productRepository } from '../api/repositories'
import { ProductInfo, type ConferenceItem, type LocalItem } from '../api/models'
import { useNav, useScanResult, Routes } from '../nav'
import {
  ConfirmDeleteDialog, DateField, DraftRestoredBanner, DropdownField, EmptyState, ErrorCard, Field, Icon,
  PrimaryButton, ProductCodeField, RefreshRow, Spinner, type ProductCodeMode,
} from '../ui/components'
import { ApprovalBadge, ApprovalNote } from '../ui/Approval'
import { isHighValueAlert, useHighValueConfirmation } from '../ui/HighValueAlert'
import {
  formatNumber, formatQuantityInput, parseDecimalInput, prettyDate, sanitizeDecimalInput, todayIso,
} from '../core/format'
import { clearDraft, readDraft, DraftWriter } from '../drafts'
import type { Session } from '../session'

// ---------------- Lista de conferências ----------------

export function ConferenceListScreen({ session }: { session: Session }) {
  const { push } = useNav()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [items, setItems] = useState<ConferenceItem[]>([])
  const [locals, setLocals] = useState<LocalItem[]>([])
  const [localFilter, setLocalFilter] = useState<number | null>(session.local > 0 ? session.local : null)
  const [deletingItem, setDeletingItem] = useState<ConferenceItem | null>(null)
  const canChangeLocal = session.admin === 1
  const inited = useRef(false)

  const load = async () => {
    setLoading(true)
    setError(null)
    const result = await conferenceRepository.list(session.userId)
    if (result.ok) setItems(result.data)
    else setError(result.message)
    setLoading(false)
  }

  const loadLocals = async () => {
    const result = await localRepository.list()
    if (result.ok) setLocals(result.data)
  }

  useEffect(() => {
    if (inited.current) return
    inited.current = true
    load()
    loadLocals()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const localName = (id: number) => locals.find((l) => l.id === id)?.name ?? `Filial ${id}`
  const localOptions = (): { key: string; label: string }[] => {
    const out: { key: string; label: string }[] = [{ key: '', label: 'Todos os locais' }]
    locals.forEach((l) => out.push({ key: String(l.id), label: l.name }))
    if (locals.length === 0 && localFilter !== null) out.push({ key: String(localFilter), label: `Filial ${localFilter}` })
    return out
  }
  // Usuário comum fica sempre preso à própria filial; só admin troca o filtro.
  const activeLocalFilter = canChangeLocal ? localFilter : (session.local > 0 ? session.local : null)
  const visibleItems = activeLocalFilter === null ? items : items.filter((i) => i.local === activeLocalFilter)

  const deleteItem = async () => {
    const target = deletingItem
    if (!target) return
    setLoading(true)
    setError(null)
    const result = await conferenceRepository.delete(target.id)
    if (result.ok) setItems((prev) => prev.filter((i) => i.id !== target.id))
    else setError(result.message)
    setDeletingItem(null)
    setLoading(false)
  }

  return (
    <>
      <div className="screen-col">
        <RefreshRow onRefresh={() => { load(); loadLocals() }} refreshing={loading} subtitle="Conferências do mês atual" />

        {canChangeLocal && localOptions().length > 1 && (
          <div style={{ padding: '0 16px' }}>
            <DropdownField
              label="Filtrar por filial"
              selectedKey={localFilter !== null ? String(localFilter) : ''}
              options={localOptions()}
              onKeyChange={(k) => setLocalFilter(k === '' ? null : Number(k))}
            />
          </div>
        )}
        <div className="spacer-4" />

        <div style={{ padding: '0 16px' }}>
          <PrimaryButton text="Nova conferência" onClick={() => push(Routes.CONFERENCE_NEW)} />
        </div>
        <div className="spacer-8" />

        {error ? (
          <>
            <ErrorCard message={error} />
            <div className="spacer-12" />
            <PrimaryButton text="Tentar novamente" onClick={load} />
            <div className="spacer-16" />
          </>
        ) : loading && visibleItems.length === 0 ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Spinner /></div>
        ) : visibleItems.length === 0 ? (
          <EmptyState
            icon="fact_check"
            title="Nenhuma conferência"
            subtitle="Registre as conferências de estoque para comparar o sistema com a contagem real."
          />
        ) : (
          <div>
            {visibleItems.map((item) => (
              <div key={item.id} className="card mx my">
                <div style={{ padding: 16 }}>
                  <div className="row-top">
                    <div className="grow">
                      <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <div className="t-title-medium semibold">{item.productName ?? `Produto ${item.productCode}`}</div>
                        <ApprovalBadge status={item.approvalStatus} />
                      </div>
                      <div className="spacer-4" />
                      <div className="t-body-small muted">Código {item.productCode} • Data {prettyDate(item.date)}</div>
                      <div className="spacer-4" />
                      <div className="t-label-small outline-text">Filial: {localName(item.local)}</div>
                    </div>
                    <button type="button" className="icon-btn error" onClick={() => setDeletingItem(item)} aria-label="Excluir conferência">
                      <Icon name="delete" filled size={20} />
                    </button>
                  </div>
                  <ApprovalNote item={item} />
                  <div className="spacer-8" />
                  <div className="row" style={{ alignItems: 'flex-start', gap: 20 }}>
                    <div>
                      <div className="t-label-small muted">Sistema</div>
                      <div className="t-title-medium">{formatNumber(item.quantitySystem)}</div>
                    </div>
                    <div>
                      <div className="t-label-small muted">Real</div>
                      <div className="t-title-medium">{formatNumber(item.quantityReal)}</div>
                    </div>
                    <div>
                      <div className="t-label-small muted">Diferença</div>
                      <div
                        className={`t-title-medium${item.difference !== 0 ? ' bold' : ''}`}
                        style={item.difference !== 0 ? { color: 'var(--on-error-container)' } : undefined}
                      >
                        {formatNumber(item.difference)}
                      </div>
                    </div>
                  </div>
                  {item.costTotal !== 0 && (
                    <>
                      <div className="spacer-4" />
                      <div className="t-body-small muted">Valor total: R$ {formatNumber(item.costTotal)}</div>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {deletingItem && (
        <ConfirmDeleteDialog
          title="Excluir conferência"
          message={`Conferência de ${deletingItem.productName ?? `produto ${deletingItem.productCode}`} — ${prettyDate(deletingItem.date)}. Os pontos de ranking serão estornados. Esta ação não pode ser desfeita.`}
          onConfirm={deleteItem}
          onDismiss={() => setDeletingItem(null)}
        />
      )}
    </>
  )
}

// ---------------- Nova conferência ----------------

interface ConferenceDraftData {
  mode: string
  productCode: string
  quantitySystem: string
  quantityReal: string
}

export function ConferenceFormScreen({ session }: { session: Session }) {
  const { push, pop } = useNav()
  const [mode, setMode] = useState<ProductCodeMode>('CODE')
  const [productCode, setProductCode] = useState('')
  const [quantitySystem, setQuantitySystem] = useState('')
  const [quantityReal, setQuantityReal] = useState('')
  const [product, setProduct] = useState<ProductInfo | null>(null)
  const [lookingUp, setLookingUp] = useState(false)
  const [lookupError, setLookupError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [draftRestoredAt, setDraftRestoredAt] = useState<number | null>(null)
  const draftWriter = useRef(new DraftWriter())
  const userId = session.userId
  const currentLocal = session.local
  const inited = useRef(false)
  const { request: confirmHighValue, modal: highValueModal } = useHighValueConfirmation()

  useEffect(() => {
    if (inited.current) return
    inited.current = true
    const draft = readDraft<ConferenceDraftData>(userId, 'conference')
    if (draft) {
      const d = draft.payload
      if (d.mode === 'CODE' || d.mode === 'BARCODE') setMode(d.mode)
      setProductCode(d.productCode ?? '')
      setQuantitySystem(sanitizeDecimalInput(d.quantitySystem ?? ''))
      setQuantityReal(sanitizeDecimalInput(d.quantityReal ?? ''))
      setDraftRestoredAt(draft.updatedAt)
    }
  }, [userId])

  useEffect(() => {
    if (!saved) return
    const t = window.setTimeout(() => pop(), 1200)
    return () => window.clearTimeout(t)
  }, [saved, pop])

  const saveDraft = (next: Partial<ConferenceDraftData> = {}) => {
    draftWriter.current.schedule(userId, 'conference', {
      mode, productCode, quantitySystem, quantityReal, ...next,
    })
  }

  const doLookup = async (code: string, fromBarcode: boolean) => {
    if (!code.trim()) { setLookupError('Informe o código do produto.'); return }
    setLookingUp(true)
    setLookupError(null)
    const result = await productRepository.lookupSmart(code, fromBarcode)
    if (result.ok) {
      setProduct(result.data)
      if (result.data.code?.trim()) setProductCode(result.data.code)
      const qty = ProductInfo.quantityOf(result.data, currentLocal)
      if (qty !== null && quantitySystem.trim() === '') setQuantitySystem(formatQuantityInput(qty))
    } else {
      setProduct(null)
      setLookupError(result.message)
    }
    setLookingUp(false)
  }

  const onProductCodeChange = (v: string) => {
    const next = v.slice(0, 15)
    setProductCode(next)
    if (product) setProduct(null)
    setLookupError(null)
    saveDraft({ productCode: next })
  }

  const onModeSelected = (m: ProductCodeMode) => {
    const changed = m !== mode
    setMode(m)
    setLookupError(null)
    saveDraft({ mode: m })
    if (changed && productCode.trim()) doLookup(productCode.trim(), m === 'BARCODE')
  }

  useScanResult((code) => {
    const next = code.slice(0, 15)
    setMode('BARCODE')
    setProductCode(next)
    setProduct(null)
    setLookupError(null)
    saveDraft({ mode: 'BARCODE', productCode: next })
    doLookup(next, true)
  })

  const difference = (parseDecimalInput(quantityReal) ?? 0) - (parseDecimalInput(quantitySystem) ?? 0)

  const submit = async () => {
    if (saving || saved) return
    const code = productCode.trim()
    const system = parseDecimalInput(quantitySystem)
    const real = parseDecimalInput(quantityReal)
    if (!code) { setError('Informe o código do produto.'); return }
    if (system === null || system < 0) { setError('Informe a quantidade no sistema.'); return }
    if (real === null || real < 0) { setError('Informe a quantidade real (contada).'); return }
    setSaving(true)
    setError(null)
    const send = async (confirmed: boolean): Promise<void> => {
      const result = await conferenceRepository.create(code, system, real, session.local, confirmed)
      if (result.ok) {
        draftWriter.current.clear(userId, 'conference')
        clearDraft(userId, 'conference')
        setSaved(true)
        return
      }
      if (isHighValueAlert(result.detail)) {
        const decision = await confirmHighValue(result.detail, product?.name ?? code)
        if (decision.confirmed) { await send(true); return }
        if (decision.suggestedQuantity !== undefined) {
          const text = formatQuantityInput(decision.suggestedQuantity)
          setQuantityReal(text)
          saveDraft({ quantityReal: text })
        }
        setError('Envio cancelado. Confira a quantidade e tente novamente.')
        return
      }
      setError(result.message)
    }
    await send(false)
    setSaving(false)
  }

  return (
    <>
    <div className="screen-pad screen-col">
      {saved ? (
        <div className="card primary-container pad" style={{ alignItems: 'center', display: 'flex', flexDirection: 'column' }}>
          <Icon name="check_circle" filled className="primary-text" />
          <div className="spacer-8" />
          <span className="t-title-medium">Conferência registrada com sucesso!</span>
        </div>
      ) : (
        <>
          {draftRestoredAt !== null && (
            <>
              <DraftRestoredBanner updatedAt={draftRestoredAt} />
              <div className="spacer-12" />
            </>
          )}

          <ProductCodeField
            code={productCode}
            onCodeChange={onProductCodeChange}
            product={product}
            lookupError={lookupError}
            lookingUp={lookingUp}
            onLookup={() => doLookup(productCode.trim(), mode === 'BARCODE')}
            onScan={() => push(Routes.SCANNER)}
            label="Código do produto"
            mode={mode}
            onModeChange={onModeSelected}
          />
          <div className="spacer-12" />

          <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
            <div className="grow">
              <Field
                label="Quantidade no sistema"
                value={quantitySystem}
                onChange={(v) => { const n = sanitizeDecimalInput(v).slice(0, 14); setQuantitySystem(n); saveDraft({ quantitySystem: n }) }}
                inputMode="decimal"
              />
            </div>
            <div className="grow">
              <Field
                label="Quantidade real"
                value={quantityReal}
                onChange={(v) => { const n = sanitizeDecimalInput(v).slice(0, 14); setQuantityReal(n); saveDraft({ quantityReal: n }) }}
                inputMode="decimal"
              />
            </div>
          </div>
          <div className="spacer-12" />

          <div
            className="card"
            style={{
              padding: 16,
              background: difference !== 0 ? 'var(--secondary-container)' : 'var(--surface-variant)',
              color: difference !== 0 ? 'var(--on-secondary-container)' : 'var(--on-surface)',
              display: 'flex', alignItems: 'center',
            }}
          >
            <span className="t-body-medium grow">Diferença esperada</span>
            <span
              className="t-title-large bold"
              style={{ color: difference !== 0 ? 'var(--primary)' : 'var(--on-surface)' }}
            >
              {formatNumber(difference)}
            </span>
          </div>
          <div className="spacer-12" />

          <DateField label="Data da conferência" value={todayIso()} onValueChange={() => {}} readOnly />
          <div className="spacer-20" />

          {error && (
            <>
              <ErrorCard message={error} />
              <div className="spacer-16" />
            </>
          )}

          <PrimaryButton text="Salvar conferência" onClick={submit} loading={saving} />
          <div className="spacer-32" />
        </>
      )}
    </div>
    {highValueModal}
    </>
  )
}
