import { useEffect, useRef, useState } from 'react'
import { shelfLifeRepository, productRepository, localRepository } from '../api/repositories'
import { ProductInfo, type ShelfLifeItem, type LocalItem } from '../api/models'
import { useNav, useScanResult, Routes } from '../nav'
import {
  ConfirmDeleteDialog, DateField, Dialog, DraftRestoredBanner, DropdownField, EmptyState, ErrorCard,
  Field, Icon, InfoCard, PrimaryButton, ProductCodeField, RefreshRow, Spinner, type ProductCodeMode,
} from '../ui/components'
import { isHighValueAlert, useHighValueConfirmation } from '../ui/HighValueAlert'
import {
  daysUntil, expiryLabel, formatNumber, formatQuantityInput, parseDecimalInput, prettyDate,
  sanitizeDecimalInput, todayIso,
} from '../core/format'
import { clearDraft, readDraft, DraftWriter } from '../drafts'
import {
  saveExpirationsImage, shareExpirationsImageOnWhatsApp, type ExpirationImageItem,
} from '../core/expirationImage'
import type { Session } from '../session'

// ---------------- Lista de vencimentos ----------------

export function ShelfLifeListScreen({ session }: { session: Session }) {
  const { push } = useNav()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [items, setItems] = useState<ShelfLifeItem[]>([])
  const [locals, setLocals] = useState<LocalItem[]>([])
  const [maxLocalId, setMaxLocalId] = useState(-1)
  const [localFilter, setLocalFilter] = useState<number | null>(session.local > 0 ? session.local : null)
  const [confirmDelete, setConfirmDelete] = useState<ShelfLifeItem | null>(null)
  const [editing, setEditing] = useState<ShelfLifeItem | null>(null)
  const [editingText, setEditingText] = useState('')
  const [editError, setEditError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [imageAction, setImageAction] = useState<'save' | 'whatsapp' | null>(null)
  const [imageFeedback, setImageFeedback] = useState<{ type: 'error' | 'info'; text: string } | null>(null)
  const isAdmin = session.admin === 1
  const canChangeLocal = isAdmin
  const sessionLocal = session.local
  const initialised = useRef(false)
  const { request: confirmHighValue, modal: highValueModal } = useHighValueConfirmation()

  const load = async () => {
    setLoading(true)
    setError(null)
    const result = await shelfLifeRepository.list()
    if (result.ok) {
      setItems([...result.data].sort((a, b) => a.shelflifeDate.localeCompare(b.shelflifeDate)))
    } else {
      setError(result.message)
    }
    setLoading(false)
  }

  const loadLocals = async () => {
    const result = await localRepository.list()
    if (result.ok) {
      setLocals(result.data)
      setMaxLocalId((prev) => result.data.reduce((m, l) => Math.max(m, l.id), prev))
    }
  }

  useEffect(() => {
    if (initialised.current) return
    initialised.current = true
    if (maxLocalId < sessionLocal) setMaxLocalId(sessionLocal)
    load()
    loadLocals()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const localName = (id: number) => locals.find((l) => l.id === id)?.name ?? `Filial ${id}`

  const localOptions = (): { key: string; label: string }[] => {
    const base = locals.map((l) => ({ key: String(l.id), label: l.name }))
    const out: { key: string; label: string }[] = [{ key: '', label: 'Todos os locais' }]
    if (base.length === 0 && maxLocalId >= 0) out.push({ key: String(maxLocalId), label: `Filial ${maxLocalId}` })
    return [...out, ...base]
  }

  // Usuário comum fica sempre preso à própria filial; só admin troca o filtro.
  const activeLocalFilter = canChangeLocal ? localFilter : (sessionLocal > 0 ? sessionLocal : null)
  const visibleItems = activeLocalFilter === null ? items : items.filter((i) => i.local === activeLocalFilter)
  const canManage = (item: ShelfLifeItem) => isAdmin || (sessionLocal > 0 && item.local === sessionLocal)

  const imageLocalName = activeLocalFilter === null ? 'Todos os locais' : localName(activeLocalFilter)
  const buildImageItems = (): ExpirationImageItem[] => visibleItems.map((item) => ({
    productCode: item.productCode,
    productName: item.productName ?? `Produto ${item.productCode}`,
    quantity: item.quantity,
    daysRemaining: daysUntil(item.shelflifeDate) ?? 0,
    shelflifeDate: item.shelflifeDate,
  }))

  const handleSaveImage = async () => {
    if (imageAction || loading || busy) return
    setImageAction('save')
    setImageFeedback(null)
    try {
      await saveExpirationsImage(buildImageItems(), imageLocalName)
    } catch {
      setImageFeedback({ type: 'error', text: 'Não foi possível gerar a imagem do relatório.' })
    } finally {
      setImageAction(null)
    }
  }

  const handleShareWhatsApp = async () => {
    if (imageAction || loading || busy) return
    setImageAction('whatsapp')
    setImageFeedback(null)
    try {
      const result = await shareExpirationsImageOnWhatsApp(buildImageItems(), imageLocalName)
      if (result === 'fallback') {
        setImageFeedback({ type: 'info', text: 'Imagem salva no dispositivo. Anexe-a no WhatsApp.' })
      }
    } catch {
      setImageFeedback({ type: 'error', text: 'Não foi possível gerar a imagem para compartilhar.' })
    } finally {
      setImageAction(null)
    }
  }

  const requestDelete = (item: ShelfLifeItem) => {
    if (!canManage(item)) { setError('Você só pode alterar vencimentos da sua filial.'); return }
    setConfirmDelete(item)
  }

  const confirmDeleteNow = async () => {
    const target = confirmDelete
    if (!target) return
    if (!canManage(target)) {
      setConfirmDelete(null)
      setError('Você só pode alterar vencimentos da sua filial.')
      return
    }
    setConfirmDelete(null)
    setBusy(true)
    const result = await shelfLifeRepository.delete(target.id)
    if (!result.ok) setError(result.message)
    await load()
    setBusy(false)
  }

  const requestEdit = (item: ShelfLifeItem) => {
    if (!canManage(item)) { setError('Você só pode alterar vencimentos da sua filial.'); return }
    setEditing(item)
    setEditingText(formatQuantityInput(item.quantity))
    setEditError(null)
  }

  const dismissEdit = () => {
    setEditing(null)
    setEditingText('')
    setEditError(null)
  }

  const confirmEdit = async () => {
    const target = editing
    if (!target) return
    if (!canManage(target)) {
      dismissEdit()
      setError('Você só pode alterar vencimentos da sua filial.')
      return
    }
    const quantity = parseDecimalInput(editingText)
    if (quantity === null || quantity <= 0) {
      setEditError('Informe uma quantidade válida.')
      return
    }
    setBusy(true)
    setEditError(null)
    const send = async (confirmed: boolean): Promise<boolean> => {
      const result = await shelfLifeRepository.editQuantity(target.id, quantity, confirmed)
      if (result.ok) return true
      if (isHighValueAlert(result.detail)) {
        const decision = await confirmHighValue(result.detail, target.productName ?? `Produto ${target.productCode}`)
        if (decision.confirmed) return send(true)
        if (decision.suggestedQuantity !== undefined) {
          setEditingText(formatQuantityInput(decision.suggestedQuantity))
          setEditError('Quantidade ajustada. Confira e salve novamente.')
          return false
        }
        setEditError('Envio cancelado. Confira a quantidade e tente novamente.')
        return false
      }
      setEditError(result.message)
      return false
    }
    const success = await send(false)
    setBusy(false)
    if (success) {
      dismissEdit()
      await load()
    }
  }

  return (
    <>
      <div className="screen-col">
        <RefreshRow onRefresh={() => { load(); loadLocals() }} refreshing={loading} subtitle="Vencimentos registrados" />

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
          <PrimaryButton text="Novo vencimento" onClick={() => push(Routes.SHELF_NEW)} />
        </div>
        <div className="spacer-8" />
        <div className="row" style={{ gap: 8, padding: '0 16px' }}>
          <button
            type="button"
            className="btn btn-outlined grow"
            style={{ padding: '0 12px' }}
            onClick={handleSaveImage}
            disabled={loading || busy || imageAction !== null}
          >
            {imageAction === 'save' ? <Spinner small /> : <Icon name="image" size={18} />}
            Salvar imagem
          </button>
          <button
            type="button"
            className="btn grow"
            style={{ padding: '0 12px', background: '#25d366', color: '#ffffff' }}
            onClick={handleShareWhatsApp}
            disabled={loading || busy || imageAction !== null}
          >
            {imageAction === 'whatsapp' ? <Spinner small white /> : <Icon name="share" size={18} />}
            WhatsApp
          </button>
        </div>
        {imageFeedback && (
          <>
            <div className="spacer-8" />
            <div style={{ padding: '0 16px' }}>
              {imageFeedback.type === 'error'
                ? <ErrorCard message={imageFeedback.text} inline />
                : <InfoCard message={imageFeedback.text} inline />}
            </div>
          </>
        )}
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
            icon="event_note"
            title="Nenhum vencimento"
            subtitle="Registre o vencimento de produtos para acompanhar a validade."
          />
        ) : (
          <div>
            {visibleItems.map((item) => {
              const days = daysUntil(item.shelflifeDate)
              const urgent = days !== null && days <= 7
              const warn = days !== null && days >= 8 && days <= 15
              const accentStyle = urgent
                ? { color: 'var(--on-error-container)', fontWeight: 700 }
                : warn ? { color: 'var(--tertiary)' } : { color: 'var(--on-surface-variant)' }
              return (
                <div key={item.id} className={`card mx my${urgent ? ' error-container' : ''}`}>
                  <div className="row" style={{ padding: '12px 4px 12px 16px' }}>
                    <div className="grow">
                      <div className="t-title-medium semibold">{item.productName ?? `Produto ${item.productCode}`}</div>
                      <div className="spacer-4" />
                      <div className="t-body-small muted">Código {item.productCode} • Qtd. {formatNumber(item.quantity)}</div>
                      <div className="spacer-4" />
                      <div className="t-body-small" style={accentStyle}>
                        Vencimento: {prettyDate(item.shelflifeDate)} • {expiryLabel(item.shelflifeDate)}
                      </div>
                      <div className="spacer-4" />
                      <div className="t-label-small outline-text">Filial: {localName(item.local)}</div>
                    </div>
                    {canManage(item) && (
                      <>
                        <button type="button" className="icon-btn primary" onClick={() => requestEdit(item)} aria-label="Editar quantidade">
                          <Icon name="edit" filled />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => requestDelete(item)}
                          aria-label="Excluir"
                          style={{ color: urgent ? 'var(--on-error-container)' : 'var(--error)' }}
                        >
                          <Icon name="delete" filled />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {confirmDelete && (
        <ConfirmDeleteDialog
          title="Excluir vencimento?"
          message={`Produto ${confirmDelete.productCode} — vencimento ${prettyDate(confirmDelete.shelflifeDate)}. Esta ação não pode ser desfeita.`}
          onConfirm={confirmDeleteNow}
          onDismiss={() => setConfirmDelete(null)}
        />
      )}

      {editing && (
        <Dialog onDismiss={dismissEdit}>
          <h2 className="dialog-title">Editar quantidade</h2>
          <div className="t-body-medium" style={{ marginBottom: 12 }}>{editing.productName ?? `Produto ${editing.productCode}`}</div>
          <Field
            label="Quantidade"
            value={editingText}
            onChange={(v) => setEditingText(sanitizeDecimalInput(v).slice(0, 14))}
            inputMode="decimal"
            onEnter={confirmEdit}
          />
          {editError && <div className="error-text t-body-small" style={{ marginTop: 8 }}>{editError}</div>}
          <div className="dialog-actions">
            <button type="button" className="btn btn-text neutral" onClick={dismissEdit}>Cancelar</button>
            <button type="button" className="btn btn-text" onClick={confirmEdit} disabled={busy}>Salvar</button>
          </div>
        </Dialog>
      )}
      {highValueModal}
    </>
  )
}

// ---------------- Novo vencimento ----------------

interface ShelfLifeDraftData {
  mode: string
  productCode: string
  quantity: string
  shelflifeDate: string
}

export function ShelfLifeFormScreen({ session }: { session: Session }) {
  const { push, pop } = useNav()
  const [mode, setMode] = useState<ProductCodeMode>('CODE')
  const [productCode, setProductCode] = useState('')
  const [quantity, setQuantity] = useState('')
  const [shelflifeDate, setShelflifeDate] = useState(todayIso())
  const [product, setProduct] = useState<ProductInfo | null>(null)
  const [lookingUp, setLookingUp] = useState(false)
  const [lookupError, setLookupError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [draftRestoredAt, setDraftRestoredAt] = useState<number | null>(null)
  const draftWriter = useRef(new DraftWriter())
  const userId = session.userId
  const inited = useRef(false)
  const { request: confirmHighValue, modal: highValueModal } = useHighValueConfirmation()

  useEffect(() => {
    if (inited.current) return
    inited.current = true
    const draft = readDraft<ShelfLifeDraftData>(userId, 'shelflife')
    if (draft) {
      const d = draft.payload
      if (d.mode === 'CODE' || d.mode === 'BARCODE') setMode(d.mode)
      setProductCode(d.productCode ?? '')
      setQuantity(sanitizeDecimalInput(d.quantity ?? ''))
      if (d.shelflifeDate) setShelflifeDate(d.shelflifeDate)
      setDraftRestoredAt(draft.updatedAt)
    }
  }, [userId])

  useEffect(() => {
    if (!saved) return
    const t = window.setTimeout(() => pop(), 1200)
    return () => window.clearTimeout(t)
  }, [saved, pop])

  const saveDraft = (next: Partial<ShelfLifeDraftData> = {}) => {
    draftWriter.current.schedule(userId, 'shelflife', {
      mode, productCode, quantity, shelflifeDate, ...next,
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

  const onQuantityChange = (v: string) => {
    const next = sanitizeDecimalInput(v).slice(0, 14)
    setQuantity(next)
    saveDraft({ quantity: next })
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

  const submit = async () => {
    if (saving || saved) return
    const code = productCode.trim()
    const qty = parseDecimalInput(quantity)
    if (!code) { setError('Informe o código do produto.'); return }
    if (qty === null || qty <= 0) { setError('Informe uma quantidade válida.'); return }
    if (!shelflifeDate) { setError('Informe a data de vencimento.'); return }
    setSaving(true)
    setError(null)
    const send = async (confirmed: boolean): Promise<void> => {
      const result = await shelfLifeRepository.create(code, qty, shelflifeDate, session.local, confirmed)
      if (result.ok) {
        draftWriter.current.clear(userId, 'shelflife')
        clearDraft(userId, 'shelflife')
        setSaved(true)
        return
      }
      if (isHighValueAlert(result.detail)) {
        const decision = await confirmHighValue(result.detail, product?.name ?? code)
        if (decision.confirmed) { await send(true); return }
        if (decision.suggestedQuantity !== undefined) {
          const text = formatQuantityInput(decision.suggestedQuantity)
          setQuantity(text)
          saveDraft({ quantity: text })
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
    <div className="screen-pad screen-col">
      {saved ? (
        <div className="card primary-container pad" style={{ alignItems: 'center', display: 'flex', flexDirection: 'column' }}>
          <Icon name="check_circle" filled className="primary-text" />
          <div className="spacer-8" />
          <span className="t-title-medium">Vencimento registrado com sucesso!</span>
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

          <Field label="Quantidade" value={quantity} onChange={onQuantityChange} inputMode="decimal" />
          <div className="spacer-12" />

          <DateField label="Data de vencimento" value={shelflifeDate} onValueChange={(v) => { setShelflifeDate(v); saveDraft({ shelflifeDate: v }) }} />
          <div className="spacer-20" />

          {error && (
            <>
              <ErrorCard message={error} />
              <div className="spacer-16" />
            </>
          )}

          <PrimaryButton text="Salvar vencimento" onClick={submit} loading={saving} />
          <div className="spacer-32" />
        </>
      )}
      {highValueModal}
    </div>
  )
}
