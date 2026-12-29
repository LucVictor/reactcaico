import { useEffect, useRef, useState } from 'react'
import { localRepository, receiptRepository } from '../api/repositories'
import {
  allReceiptPhotos, isDockPhoto, type LocalItem, type ReceiptHeader, type ReceiptItem, type ReceiptPhoto,
  type ReceiptProductInfo,
} from '../api/models'
import { useNav, useScanResult, Routes } from '../nav'
import {
  ConfirmDeleteDialog, DateField, Dialog, DraftRestoredBanner, EmptyState, ErrorCard, Field, Icon, PrimaryButton,
  ProductCodeField, ProtectedImage, RefreshRow, SectionCard, Spinner, useProtectedUrl, type ProductCodeMode,
} from '../ui/components'
import CameraCapture from '../ui/CameraCapture'
import {
  formatQuantity, formatQuantityInput, parseDecimalInput, prettyDate, prettyDateTimeIso, sanitizeDecimalInput,
} from '../core/format'
import { clearDraft, readDraft, DraftWriter } from '../drafts'
import { fileToUpload, pickFiles, pickImagesUpload } from '../media'
import type { UploadFile } from '../api/repositories'
import type { Session } from '../session'

const QUANTITY_EPS = 0.000001

function prettyInstant(raw?: string | null): string | null {
  if (!raw || !raw.trim()) return null
  const out = prettyDateTimeIso(raw)
  return out === '-' || out === raw ? null : out
}

function openingLabel(receipt: ReceiptHeader): string {
  return prettyInstant(receipt.timeStamp) ?? prettyInstant(receipt.createdDate) ?? prettyDate(receipt.createdDate)
}

function hasDivergence(item: ReceiptItem): boolean {
  return Math.abs(item.difference) > QUANTITY_EPS
}

// ============================================================
// Receber produto (formulário)
// ============================================================

interface ReceiptDraftData {
  mode: string
  productCode: string
  isNewProduct: boolean
  productName: string
  quantityPhysical: string
  receivedQuantity: string | null
  observations: string
}

type CaptureTarget = 'DOCK' | 'SHELF' | 'INVOICE'

export function ReceiptFormScreen({ session }: { session: Session }) {
  const { push, pop } = useNav()
  const [mode, setMode] = useState<ProductCodeMode>('CODE')
  const [productCode, setProductCode] = useState('')
  const [isNewProduct, setIsNewProduct] = useState(false)
  const [productName, setProductName] = useState('')
  const [quantityPhysical, setQuantityPhysical] = useState('')
  const [receivedQuantity, setReceivedQuantity] = useState('')
  const [quantitySystemInput, setQuantitySystemInput] = useState('')
  const [quantitySystem, setQuantitySystem] = useState(0)
  const [observations, setObservations] = useState('')
  const [productInfo, setProductInfo] = useState<ReceiptProductInfo | null>(null)
  const [lookingUp, setLookingUp] = useState(false)
  const [lookupError, setLookupError] = useState<string | null>(null)
  const [invoicePhoto, setInvoicePhoto] = useState<UploadFile | null>(null)
  const [dockPhotos, setDockPhotos] = useState<UploadFile[]>([])
  const [shelfPhotos, setShelfPhotos] = useState<UploadFile[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [draftRestoredAt, setDraftRestoredAt] = useState<number | null>(null)
  const [captureTarget, setCaptureTarget] = useState<CaptureTarget | null>(null)
  const draftWriter = useRef(new DraftWriter())
  const lookupTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const resolvedReceiptId = useRef<number | null>(null)
  const userId = session.userId
  const local = session.local
  const inited = useRef(false)

  const saveDraft = (next: Partial<ReceiptDraftData> = {}) => {
    draftWriter.current.schedule(userId, 'receipt_item', {
      mode, productCode, isNewProduct, productName, quantityPhysical, receivedQuantity, observations, ...next,
    })
  }

  const lookup = async (codeArg?: string) => {
    const code = (codeArg ?? productCode).trim()
    if (!code) { setLookupError('Informe o código ou código de barras do produto.'); return }
    setLookingUp(true)
    setLookupError(null)
    const result = await receiptRepository.productInfo(code, local > 0 ? local : null)
    if (result.ok) {
      const info = result.data
      setProductInfo(info)
      if (info.found) {
        setIsNewProduct(false)
        setProductName(info.name)
        setQuantitySystem(info.quantitySystem)
        setQuantitySystemInput(formatQuantityInput(info.quantitySystem))
        if (info.code?.trim()) setProductCode(info.code)
      } else {
        setIsNewProduct(true)
        setQuantitySystem(0)
        setQuantitySystemInput('0')
        setLookupError('Produto não encontrado no cadastro. Preencha o nome para registrar como Produto Novo.')
      }
    } else {
      setProductInfo(null)
      setLookupError(result.message)
    }
    setLookingUp(false)
  }

  useEffect(() => {
    if (inited.current) return
    inited.current = true
    const draft = readDraft<ReceiptDraftData>(userId, 'receipt_item')
    if (draft) {
      const d = draft.payload
      if (d.mode === 'CODE' || d.mode === 'BARCODE') setMode(d.mode)
      setProductCode(d.productCode ?? '')
      setIsNewProduct(!!d.isNewProduct)
      setProductName(d.productName ?? '')
      setQuantityPhysical(sanitizeDecimalInput(d.quantityPhysical ?? ''))
      setReceivedQuantity(sanitizeDecimalInput(d.receivedQuantity ?? ''))
      setObservations(d.observations ?? '')
      setDraftRestoredAt(draft.updatedAt)
      if ((d.productCode ?? '').trim() && !d.isNewProduct) lookup(d.productCode.trim())
    }
    return () => { if (lookupTimer.current) clearTimeout(lookupTimer.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!saved) return
    const t = window.setTimeout(() => pop(), 1000)
    return () => window.clearTimeout(t)
  }, [saved, pop])

  const scheduleAutoLookup = (code: string) => {
    if (lookupTimer.current) clearTimeout(lookupTimer.current)
    if (!code.trim() || isNewProduct) return
    lookupTimer.current = setTimeout(() => { lookup(code.trim()) }, 500)
  }

  const onProductCodeChange = (v: string) => {
    const next = v.slice(0, 20)
    setProductCode(next)
    setLookupError(null)
    saveDraft({ productCode: next })
    scheduleAutoLookup(next)
  }

  const onModeSelected = (m: ProductCodeMode) => {
    const changed = m !== mode
    setMode(m)
    setLookupError(null)
    saveDraft({ mode: m })
    if (changed && productCode.trim()) lookup(productCode.trim())
  }

  const onNewProductToggle = (checked: boolean) => {
    setIsNewProduct(checked)
    if (checked) {
      setQuantitySystem(0)
      setQuantitySystemInput('0')
      setLookupError(null)
    } else if (productCode.trim()) {
      lookup(productCode.trim())
    }
    saveDraft({ isNewProduct: checked })
  }

  const onQuantitySystemChange = (v: string) => {
    const next = sanitizeDecimalInput(v).slice(0, 14)
    setQuantitySystemInput(next)
    setQuantitySystem(parseDecimalInput(next) ?? 0)
    saveDraft()
  }

  useScanResult((code) => {
    if (lookupTimer.current) clearTimeout(lookupTimer.current)
    const next = code.slice(0, 20)
    setMode('BARCODE')
    setProductCode(next)
    setProductInfo(null)
    setLookupError(null)
    saveDraft({ mode: 'BARCODE', productCode: next })
    setMode('BARCODE')
    setTimeout(() => { lookup(next.trim()) }, 0)
  })

  // Fotos
  const addDock = async () => {
    const files = await pickImagesUpload(true)
    if (files.length) setDockPhotos((prev) => [...prev, ...files])
  }
  const addShelf = async () => {
    const files = await pickImagesUpload(true)
    if (files.length) setShelfPhotos((prev) => [...prev, ...files])
  }
  const pickInvoice = async () => {
    const files = await pickFiles({ accept: 'image/*' })
    if (files.length) setInvoicePhoto(fileToUpload(files[0]))
  }
  const onCaptured = (file: UploadFile) => {
    if (captureTarget === 'DOCK') setDockPhotos((prev) => [...prev, file])
    else if (captureTarget === 'SHELF') setShelfPhotos((prev) => [...prev, file])
    else if (captureTarget === 'INVOICE') setInvoicePhoto(file)
    setCaptureTarget(null)
  }

  const qtyPhysValue = parseDecimalInput(quantityPhysical)

  const submit = async () => {
    if (saving || saved) return
    const code = productCode.trim()
    const name = productName.trim()
    const qtyPhysical = parseDecimalInput(quantityPhysical)
    const qtyReceived = parseDecimalInput(receivedQuantity)
    if (!invoicePhoto) { setError('Anexe a foto da nota fiscal para salvar o recebimento.'); return }
    if (!isNewProduct && !code) { setError('Informe o código do produto ou marque como Produto Novo.'); return }
    if (isNewProduct && !name) { setError('Informe o nome do novo produto.'); return }
    if (qtyPhysical === null || qtyPhysical <= 0) { setError('Informe a quantidade física recebida (maior que zero).'); return }
    if (receivedQuantity.trim() !== '' && (qtyReceived === null || qtyReceived < 0)) {
      setError('Informe uma quantidade recebida na nota válida.')
      return
    }

    setSaving(true)
    setError(null)

    if (resolvedReceiptId.current === null) {
      const ensured = await receiptRepository.ensureToday(local > 0 ? local : null, userId, session.name)
      if (!ensured.ok) {
        setError(ensured.message)
        setSaving(false)
        return
      }
      resolvedReceiptId.current = ensured.data.id
    }

    const result = await receiptRepository.addItem({
      receiptId: resolvedReceiptId.current,
      productCode: code || null,
      isNewProduct,
      productName: name || null,
      quantityPhysical: qtyPhysical!,
      quantitySystem: isNewProduct ? 0 : quantitySystem,
      receivedQuantity: qtyReceiptValue(qtyReceived),
      invoicePhoto,
      observations: observations.trim() ? observations : null,
      dockPhotos,
      shelfPhotos,
    })
    if (result.ok) {
      draftWriter.current.clear(userId, 'receipt_item')
      clearDraft(userId, 'receipt_item')
      setSaved(true)
    } else setError(result.message)
    setSaving(false)
  }

  const qtyReceiptValue = (v: number | null) => (receivedQuantity.trim() !== '' ? v : null)

  const removeAt = (setter: React.Dispatch<React.SetStateAction<UploadFile[]>>, index: number) => {
    setter((prev) => prev.filter((_, i) => i !== index))
  }

  return (
    <>
      <div className="screen-pad screen-col">
        {saved && (
          <>
            <div className="card primary-container" style={{ padding: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
              <Icon name="check_circle" filled size={32} style={{ color: 'var(--primary)' }} />
              <div>
                <div className="t-title-medium bold" style={{ color: 'var(--on-primary-container)' }}>Produto registrado!</div>
                <div className="t-body-medium" style={{ color: 'var(--on-primary-container)' }}>
                  Item incluído com sucesso no lote de recebimento.
                </div>
              </div>
            </div>
            <div className="spacer-16" />
          </>
        )}

        {draftRestoredAt !== null && (
          <>
            <DraftRestoredBanner updatedAt={draftRestoredAt} />
            <div className="spacer-12" />
          </>
        )}

        <SectionCard title="1. Identificação do Produto">
          <div className="row">
            <div className="grow">
              <div className="t-body-medium semibold">Produto Novo</div>
              <div className="t-body-small muted">Ative caso o item ainda não possua cadastro no ERP</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isNewProduct}
              onClick={() => onNewProductToggle(!isNewProduct)}
              style={{
                width: 52, height: 32, borderRadius: 16, border: `2px solid ${isNewProduct ? 'var(--primary)' : 'var(--outline)'}`,
                background: isNewProduct ? 'var(--primary)' : 'var(--surface-variant)',
                display: 'flex', alignItems: 'center', padding: 2, justifyContent: isNewProduct ? 'flex-end' : 'flex-start',
                flexShrink: 0,
              }}
            >
              <span style={{
                width: isNewProduct ? 24 : 16, height: isNewProduct ? 24 : 16, borderRadius: '50%',
                background: isNewProduct ? 'var(--on-primary)' : 'var(--outline)', display: 'block',
              }} />
            </button>
          </div>
          <div className="spacer-12" />

          {!isNewProduct ? (
            <>
              <ProductCodeField
                code={productCode}
                onCodeChange={onProductCodeChange}
                product={null}
                lookupError={lookupError}
                lookingUp={lookingUp}
                onLookup={() => lookup()}
                onScan={() => push(Routes.SCANNER)}
                label="Código ou Código de Barras"
                mode={mode}
                onModeChange={onModeSelected}
              />
              {productName.trim() !== '' && (
                <>
                  <div className="spacer-8" />
                  <div
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12,
                      background: 'var(--secondary-container)', color: 'var(--on-secondary-container)',
                    }}
                  >
                    <Icon name="inventory_2" filled />
                    <div>
                      <div className="t-body-medium semibold">{productName}</div>
                      <div className="t-body-small">Estoque atual no sistema: {formatQuantity(quantitySystem)} un</div>
                    </div>
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              <div
                style={{
                  display: 'flex', alignItems: 'center', gap: 8, padding: 10, borderRadius: 8,
                  background: 'color-mix(in srgb, var(--tertiary-container) 50%, transparent)', color: 'var(--on-tertiary-container)',
                }}
              >
                <Icon name="new_releases" filled style={{ color: 'var(--tertiary)' }} />
                <span className="t-body-small">Cadastrando produto sem registro prévio no sistema.</span>
              </div>
              <div className="spacer-12" />
              <Field
                label="Código de Barras / Ref. Fabricante (opcional)"
                value={productCode}
                onChange={(v) => { const n = v.slice(0, 20); setProductCode(n); setLookupError(null); saveDraft({ productCode: n }) }}
                placeholder="EAN ou código da embalagem"
                inputMode="numeric"
              />
              <div className="spacer-12" />
              <Field
                label="Nome da Mercadoria *"
                value={productName}
                onChange={(v) => { const n = v.slice(0, 150); setProductName(n); saveDraft({ productName: n }) }}
                placeholder="Ex: NOVO BISCOITO CASEIRO 200G"
              />
              {lookupError && (
                <>
                  <div className="spacer-8" />
                  <div className="t-body-small error-text">{lookupError}</div>
                </>
              )}
            </>
          )}
        </SectionCard>

        <div className="spacer-16" />

        <SectionCard title="2. Quantidades e Conferência Física">
          <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
            {isNewProduct ? (
              <div
                className="grow"
                style={{ background: 'var(--surface-variant)', borderRadius: 8, padding: 12, color: 'var(--on-surface-variant)' }}
              >
                <div className="t-label-medium">Estoque Sistema</div>
                <div className="spacer-4" />
                <div className="t-title-medium bold">0 un (Novo)</div>
              </div>
            ) : (
              <div style={{ flex: 1, minWidth: 0 }}>
                <Field label="Estoque Sistema" value={quantitySystemInput} onChange={onQuantitySystemChange} placeholder="0" inputMode="decimal" />
              </div>
            )}
            <div style={{ flex: 1.2, minWidth: 0 }}>
              <Field
                label="Qtd. Física Recebida *"
                value={quantityPhysical}
                onChange={(v) => { const n = sanitizeDecimalInput(v).slice(0, 14); setQuantityPhysical(n); saveDraft({ quantityPhysical: n }) }}
                placeholder="0"
                inputMode="decimal"
              />
            </div>
          </div>
          <div className="spacer-12" />
          <Field
            label="Qtd. Recebida na Nota"
            value={receivedQuantity}
            onChange={(v) => { const n = sanitizeDecimalInput(v).slice(0, 14); setReceivedQuantity(n); saveDraft({ receivedQuantity: n }) }}
            placeholder="Igual à quantidade física"
            inputMode="decimal"
          />
          <div className="field-support">Se não informada, será usada a quantidade física.</div>
          {!isNewProduct && (
            <>
              <div className="spacer-4" />
              <div className="t-body-small muted">Estoque do sistema pode ser corrigido manualmente, se necessário.</div>
            </>
          )}
          {qtyPhysValue !== null && qtyPhysValue > 0 && (() => {
            const diff = qtyPhysValue - quantitySystem
            const color = diff === 0 ? '#2E7D32' : diff > 0 ? '#EF6C00' : 'var(--error)'
            const text = diff === 0
              ? 'Contagem bate com o estoque (diferença: 0)'
              : diff > 0
                ? `Sobra física: +${formatQuantity(diff)} un em relação ao sistema`
                : `Diferença: ${formatQuantity(diff)} un em relação ao sistema`
            return (
              <>
                <div className="spacer-12" />
                <div style={{ background: `color-mix(in srgb, ${color} 12%, transparent)`, borderRadius: 8, padding: '6px 12px', color, fontWeight: 600, fontSize: 12 }}>
                  {text}
                </div>
              </>
            )
          })()}
        </SectionCard>

        <div className="spacer-16" />

        <SectionCard title="3. Foto da Nota Fiscal (Obrigatória)">
          <div className="t-body-small" style={{ color: invoicePhoto ? 'var(--on-surface-variant)' : 'var(--error)' }}>
            Anexe ou tire uma foto da nota fiscal deste produto. Essa foto é obrigatória para salvar o recebimento.
          </div>
          <div className="spacer-8" />
          <div className="row" style={{ gap: 8, alignItems: 'stretch' }}>
            <button type="button" className="btn btn-outlined grow" onClick={pickInvoice} style={{ padding: '0 8px' }}>
              <Icon name="add_photo_alternate" filled />
              {invoicePhoto ? 'Trocar foto' : 'Galeria'}
            </button>
            <button type="button" className="btn btn-outlined grow" onClick={() => setCaptureTarget('INVOICE')} style={{ padding: '0 8px' }}>
              <Icon name="photo_camera" filled />
              Tirar foto
            </button>
          </div>
          {invoicePhoto && (
            <>
              <div className="spacer-12" />
              <div className="photo-thumb" style={{ width: 140, height: 140 }}>
                <img src={URL.createObjectURL(invoicePhoto.blob)} alt={invoicePhoto.name} />
                <button type="button" className="photo-remove" style={{ width: 24, height: 24 }} onClick={() => setInvoicePhoto(null)} aria-label="Remover foto da nota">
                  <Icon name="close" size={16} />
                </button>
              </div>
            </>
          )}
        </SectionCard>

        <div className="spacer-16" />

        <PhotosSection
          title="4. Fotos na Baia de Recebimento (Doca)"
          hint="Tire ou anexe fotos da carga descarregada na baia/doca."
          photos={dockPhotos}
          onAdd={addDock}
          onCapture={() => setCaptureTarget('DOCK')}
          onRemove={(i) => removeAt(setDockPhotos, i)}
          onClear={() => setDockPhotos([])}
        />

        <div className="spacer-16" />

        <PhotosSection
          title="5. Fotos na Prateleira / Endereço"
          hint="Tire ou anexe fotos do produto posicionado na gôndola/prateleira."
          photos={shelfPhotos}
          onAdd={addShelf}
          onCapture={() => setCaptureTarget('SHELF')}
          onRemove={(i) => removeAt(setShelfPhotos, i)}
          onClear={() => setShelfPhotos([])}
        />

        <div className="spacer-16" />

        <SectionCard title="6. Observações (Opcional)">
          <Field
            label="Observações gerais"
            value={observations}
            onChange={(v) => { const n = v.slice(0, 255); setObservations(n); saveDraft({ observations: n }) }}
            placeholder="Ex: Embalagem intacta, lote 1234, conferido com NF"
            multiline
            rows={3}
          />
        </SectionCard>

        <div className="spacer-20" />

        {error && (
          <>
            <ErrorCard message={error} />
            <div className="spacer-16" />
          </>
        )}

        <PrimaryButton text="Salvar Produto no Recebimento" onClick={submit} loading={saving} enabled={!saving} />
        <div className="spacer-32" />
      </div>

      {captureTarget && (
        <CameraCapture onDismiss={() => setCaptureTarget(null)} onCaptured={onCaptured} />
      )}
    </>
  )
}

function PhotosSection({ title, hint, photos, onAdd, onCapture, onRemove, onClear }: {
  title: string
  hint: string
  photos: UploadFile[]
  onAdd: () => void
  onCapture: () => void
  onRemove: (index: number) => void
  onClear: () => void
}) {
  return (
    <SectionCard title={title}>
      <div className="t-body-small muted">{hint}</div>
      <div className="spacer-8" />
      <div className="row" style={{ gap: 8, alignItems: 'stretch' }}>
        <button type="button" className="btn btn-outlined grow" onClick={onAdd} style={{ padding: '0 8px' }}>
          <Icon name="add_photo_alternate" filled />
          {photos.length === 0 ? 'Galeria' : 'Mais'}
        </button>
        <button type="button" className="btn btn-outlined grow" onClick={onCapture} style={{ padding: '0 8px' }}>
          <Icon name="photo_camera" filled />
          Tirar foto
        </button>
      </div>
      {photos.length > 0 && (
        <>
          <div className="spacer-12" />
          <div className="photo-strip">
            {photos.map((photo, index) => (
              <div key={`${photo.name}-${index}`} className="photo-thumb">
                <img src={URL.createObjectURL(photo.blob)} alt={photo.name} />
                <button type="button" className="photo-remove" onClick={() => onRemove(index)} aria-label="Remover">
                  <Icon name="close" />
                </button>
              </div>
            ))}
          </div>
          <div className="spacer-8" />
          <div className="row">
            <span className="t-body-small muted grow">{photos.length} foto(s) anexada(s)</span>
            <button type="button" className="btn btn-text" onClick={onClear}>Limpar fotos</button>
          </div>
        </>
      )}
    </SectionCard>
  )
}

// ============================================================
// Recebimento — lote de hoje e histórico
// ============================================================

type ReceiptTab = 'TODAY' | 'HISTORY'

function ReceiptStatusChip({ completed, inProgressLabel = 'Em andamento' }: { completed: boolean; inProgressLabel?: string }) {
  return (
    <span
      className="t-label-small bold"
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 10px', borderRadius: 16, whiteSpace: 'nowrap',
        background: completed ? 'var(--success-green-container)' : 'var(--primary-container)',
        color: completed ? 'var(--success-green)' : 'var(--on-primary-container)',
      }}
    >
      <Icon name={completed ? 'check_circle' : 'local_shipping'} filled={completed} size={14} />
      {completed ? 'Finalizado' : inProgressLabel}
    </span>
  )
}

function ReceiptStat({ label, value, valueColor }: { label: string; value: string; valueColor?: string }) {
  return (
    <div
      className="grow"
      style={{ background: 'color-mix(in srgb, var(--surface-variant) 55%, transparent)', borderRadius: 10, padding: '10px 12px', minWidth: 0 }}
    >
      <div className="t-label-small muted" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</div>
      <div className="spacer-4" />
      <div
        className="t-title-small bold"
        style={{ color: valueColor ?? 'var(--on-surface)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
      >
        {value}
      </div>
    </div>
  )
}

function ReceiptInfoLine({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="row">
      <Icon name={icon} size={15} className="muted" />
      <span className="t-label-medium muted" style={{ width: 86, marginLeft: 8, flexShrink: 0 }}>{label}</span>
      <span
        className="t-body-small semibold grow"
        style={{ textAlign: 'right', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
      >
        {value}
      </span>
    </div>
  )
}

function TagChip({ text, container, content }: { text: string; container: string; content: string }) {
  return (
    <span className="t-label-small semibold" style={{ background: container, color: content, padding: '2px 6px', borderRadius: 6 }}>
      {text}
    </span>
  )
}

function QuantityPanel({ item }: { item: ReceiptItem }) {
  return (
    <div style={{ background: 'color-mix(in srgb, var(--surface-variant) 45%, transparent)', borderRadius: 10, padding: '10px 12px' }}>
      <div className="t-label-small muted">Quantidades (un)</div>
      <div className="spacer-4" />
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="t-label-small muted">Sistema</div>
          <div className="t-title-medium semibold" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {formatQuantity(item.quantitySystem)}
          </div>
        </div>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="t-label-small muted">Físico</div>
          <div className="t-title-medium bold primary-text" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {formatQuantity(item.quantityPhysical)}
          </div>
        </div>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="t-label-small muted">Nota</div>
          <div className="t-title-medium semibold" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {formatQuantity(item.receivedQuantity)}
          </div>
        </div>
      </div>
    </div>
  )
}

function PhotoThumb({ photo, size = 38, onOpen }: { photo: ReceiptPhoto; size?: number; onOpen: () => void }) {
  const dock = isDockPhoto(photo)
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      {photo.url?.trim() ? (
        <ProtectedImage
          path={photo.url}
          alt=""
          onClick={onOpen}
          style={{ width: size, height: size, objectFit: 'cover', borderRadius: 6, display: 'block', cursor: 'pointer' }}
        />
      ) : null}
      <span
        className="t-label-small bold"
        style={{
          position: 'absolute', top: 0, left: 0, padding: '1px 4px', borderBottomRightRadius: 6,
          background: dock ? 'var(--primary-container)' : 'var(--tertiary-container)',
          color: dock ? 'var(--on-primary-container)' : 'var(--on-tertiary-container)',
        }}
      >
        {dock ? 'Baia' : 'Prat.'}
      </span>
    </div>
  )
}

function ReceiptItemCard({ item, isCompleted, onViewPhotos, onInvoice, onOpenPhoto, onEdit, onDelete }: {
  item: ReceiptItem
  isCompleted: boolean
  onViewPhotos: () => void
  onInvoice: () => void
  onOpenPhoto: (url: string, label: string) => void
  onEdit: () => void
  onDelete: () => void
}) {
  const allPhotos = allReceiptPhotos(item)
  const invoiceAttached = !!(item.invoicePhoto && item.invoicePhoto.trim())
  const receivedLabel = prettyInstant(item.receivedAt)

  return (
    <div className="card" style={{ padding: 14, boxShadow: 'var(--shadow-1)' }}>
      <div className="row-top">
        <div className="grow">
          <div className="t-body-large bold">{item.productName}</div>
          <div className="spacer-4" />
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {item.productCode?.trim() && (
              <TagChip text={`Cód. ${item.productCode}`} container="var(--surface-variant)" content="var(--on-surface-variant)" />
            )}
            {item.isNewProduct && (
              <TagChip text="Produto novo" container="var(--tertiary-container)" content="var(--on-tertiary-container)" />
            )}
          </div>
          {receivedLabel && (
            <>
              <div className="spacer-4" />
              <div className="row" style={{ gap: 4 }}>
                <Icon name="schedule" size={14} className="muted" />
                <span className="t-label-small muted">Cadastrado em {receivedLabel}</span>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="spacer-12" />
      <QuantityPanel item={item} />

      {item.observations?.trim() && (
        <>
          <div className="spacer-8" />
          <div className="t-body-small muted">Obs.: {item.observations}</div>
        </>
      )}

      <div className="spacer-12" />
      <div className="row">
        <Icon name="assignment" size={18} className="muted" />
        <div className="grow" style={{ marginLeft: 8 }}>
          <div className="t-label-medium muted">Nota fiscal</div>
          <div className="t-body-small semibold" style={{ color: invoiceAttached ? 'var(--success-green)' : 'var(--warning-amber)' }}>
            {invoiceAttached ? 'Anexada' : 'Não anexada'}
          </div>
        </div>
        {invoiceAttached && (
          <ProtectedImage
            path={item.invoicePhoto}
            alt="Foto da nota fiscal"
            onClick={() => item.invoicePhoto && onOpenPhoto(item.invoicePhoto, 'Foto da nota fiscal')}
            style={{ width: 38, height: 38, objectFit: 'cover', borderRadius: 6, marginRight: 6, cursor: 'pointer' }}
          />
        )}
        {!isCompleted && (
          <button type="button" className="btn btn-text" onClick={onInvoice} style={{ padding: '0 8px' }}>
            {invoiceAttached ? 'Ver / trocar' : 'Anexar'}
          </button>
        )}
      </div>

      {allPhotos.length > 0 ? (
        <>
          <div className="spacer-12" />
          <div className="row">
            <div className="row grow" style={{ gap: 6 }}>
              {allPhotos.slice(0, 4).map((photo) => (
                <PhotoThumb
                  key={photo.id}
                  photo={photo}
                  onOpen={() => {
                    const url = photo.url
                    if (url && url.trim()) onOpenPhoto(url, isDockPhoto(photo) ? 'Foto da baia' : 'Foto da prateleira')
                  }}
                />
              ))}
            </div>
            <button type="button" className="btn btn-text" onClick={onViewPhotos} style={{ padding: '0 8px' }}>
              <Icon name="photo_library" filled size={16} />
              Fotos ({allPhotos.length})
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="spacer-8" />
          <div className="row" style={{ gap: 6 }}>
            <Icon name="photo_library" filled size={16} className="outline-text" />
            <span className="t-label-small outline-text">Sem fotos anexadas</span>
          </div>
        </>
      )}

      {!isCompleted && (
        <>
          <div className="spacer-8" />
          <div className="drawer-sep" style={{ margin: 0 }} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
            <button type="button" className="btn btn-text" onClick={onEdit} style={{ padding: '0 8px' }}>
              <Icon name="edit" filled size={16} />
              Ajustar
            </button>
            <button type="button" className="btn btn-text danger" onClick={onDelete} style={{ padding: '0 8px' }}>
              <Icon name="delete" filled size={16} />
              Excluir
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function BatchHeaderCard({ receipt, localName, onNewItem, onComplete, completing, onReopen, reopening }: {
  receipt: ReceiptHeader
  localName: string
  onNewItem: () => void
  onComplete: () => void
  completing: boolean
  onReopen: () => void
  reopening: boolean
}) {
  const divergencias = receipt.items.filter(hasDivergence).length
  return (
    <div className="card elevated" style={{ padding: 16 }}>
      <div className="row-top">
        <div className="grow">
          <div className="t-label-medium muted">Lote de recebimento</div>
          <div style={{ fontSize: 28, lineHeight: '36px', fontWeight: 700 }}>#{receipt.id}</div>
          <div className="spacer-4" />
          <div className="t-body-small muted">{openingLabel(receipt)}</div>
        </div>
        <ReceiptStatusChip completed={receipt.completed} />
      </div>
      <div className="spacer-12" />
      <div style={{ background: 'color-mix(in srgb, var(--surface-variant) 45%, transparent)', borderRadius: 10, padding: '10px 12px' }}>
        <ReceiptInfoLine icon="storefront" label="Filial" value={localName} />
        <div className="spacer-4" />
        <ReceiptInfoLine icon="person" label="Responsável" value={receipt.userName.trim() ? receipt.userName : '-'} />
        {receipt.completed && (
          <>
            <div className="spacer-4" />
            <ReceiptInfoLine icon="check_circle" label="Finalizado em" value={prettyInstant(receipt.completedAt) ?? '-'} />
          </>
        )}
      </div>
      <div className="spacer-12" />
      <div className="row" style={{ gap: 8, alignItems: 'stretch' }}>
        <ReceiptStat label="Produtos" value={String(receipt.itemsCount)} />
        <ReceiptStat label="Unidades" value={formatQuantity(receipt.totalPhysicalQuantity)} valueColor="var(--primary)" />
        <ReceiptStat
          label="Divergências"
          value={String(divergencias)}
          valueColor={divergencias > 0 ? 'var(--warning-amber)' : 'var(--success-green)'}
        />
      </div>
      {divergencias > 0 && (
        <>
          <div className="spacer-8" />
          <div
            style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 10,
              background: 'color-mix(in srgb, var(--warning-amber-container) 55%, transparent)', color: 'var(--on-tertiary-container)',
            }}
          >
            <Icon name="warning" filled size={16} style={{ color: 'var(--warning-amber)' }} />
            <span className="t-body-small">
              {divergencias === 1
                ? '1 produto com divergência entre sistema e contagem física.'
                : `${divergencias} produtos com divergência entre sistema e contagem física.`}
            </span>
          </div>
        </>
      )}
      <div className="spacer-16" />
      {!receipt.completed ? (
        <>
          <div className="row" style={{ gap: 10, alignItems: 'stretch' }}>
            <button type="button" className="btn btn-primary grow" onClick={onNewItem} style={{ padding: '0 8px' }}>
              <Icon name="add" filled size={18} />
              Receber produto
            </button>
            <button
              type="button"
              className="btn btn-outlined grow"
              onClick={onComplete}
              disabled={receipt.items.length === 0 || completing}
              style={{ padding: '0 8px' }}
            >
              {completing ? <Spinner small /> : <Icon name="star" filled size={18} style={{ color: 'var(--warning-amber)' }} />}
              Finalizar
            </button>
          </div>
          <div className="spacer-8" />
          <div className="t-label-small muted">Finalizar concede +10 pontos no ranking de operadores.</div>
        </>
      ) : (
        <>
          <div className="drawer-sep" style={{ margin: 0 }} />
          <div className="spacer-4" />
          <div className="row">
            <div className="row grow" style={{ gap: 6 }}>
              <Icon name="lock" filled size={16} className="outline-text" />
              <span className="t-body-small outline-text">Lote bloqueado para alterações</span>
            </div>
            <button type="button" className="btn btn-text" onClick={onReopen} disabled={reopening} style={{ padding: '0 8px' }}>
              {reopening ? <Spinner small /> : <Icon name="replay" size={14} />}
              Reabrir
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function PhotoViewerDialog({ url, label, onDismiss }: { url: string; label: string; onDismiss: () => void }) {
  const src = useProtectedUrl(url)
  return (
    <Dialog onDismiss={onDismiss} style={{ padding: 12, borderRadius: 16 }}>
      <div className="row">
        <div className="t-title-small bold grow">{label}</div>
        <button type="button" className="icon-btn" onClick={onDismiss} aria-label="Fechar"><Icon name="close" filled /></button>
      </div>
      <div className="spacer-4" />
      <div style={{ maxHeight: '65dvh', overflow: 'hidden', borderRadius: 10, display: 'flex', justifyContent: 'center' }}>
        {src ? (
          <img src={src} alt={label} style={{ maxWidth: '100%', maxHeight: '65dvh', objectFit: 'contain' }} />
        ) : (
          <div style={{ padding: 32, color: 'var(--on-surface-variant)' }}>Carregando foto...</div>
        )}
      </div>
    </Dialog>
  )
}

function ReceiptEditDialog({ item, qty, receivedQty, qtySystem, obs, saving, error, onChange, onConfirm, onDismiss }: {
  item: ReceiptItem
  qty: string
  receivedQty: string
  qtySystem: string
  obs: string
  saving: boolean
  error: string | null
  onChange: (field: 'qty' | 'received' | 'system' | 'obs', value: string) => void
  onConfirm: () => void
  onDismiss: () => void
}) {
  return (
    <Dialog onDismiss={onDismiss}>
      <h2 className="dialog-title">Ajustar contagem e estoque</h2>
      <div className="t-body-medium semibold" style={{ marginBottom: 12 }}>{item.productName}</div>
      <div className="screen-col" style={{ gap: 12 }}>
        <Field label="Quantidade física recebida" value={qty} onChange={(v) => onChange('qty', v)} inputMode="decimal" />
        <Field label="Qtd. recebida na nota" value={receivedQty} onChange={(v) => onChange('received', v)} inputMode="decimal" />
        <Field label="Estoque sistema" value={qtySystem} onChange={(v) => onChange('system', v)} inputMode="decimal" />
        <Field label="Observação" value={obs} onChange={(v) => onChange('obs', v)} multiline rows={3} />
      </div>
      {error && <div className="t-body-small error-text" style={{ marginTop: 8 }}>{error}</div>}
      <div className="dialog-actions">
        <button type="button" className="btn btn-text neutral" onClick={onDismiss} disabled={saving}>Cancelar</button>
        <button type="button" className="btn btn-primary" onClick={onConfirm} disabled={saving}>
          {saving ? <Spinner small white /> : 'Salvar'}
        </button>
      </div>
    </Dialog>
  )
}

function ReceiptInvoiceDialog({ item, uploading, error, onGallery, onCamera, onDismiss }: {
  item: ReceiptItem
  uploading: boolean
  error: string | null
  onGallery: () => void
  onCamera: () => void
  onDismiss: () => void
}) {
  const hasInvoice = !!(item.invoicePhoto && item.invoicePhoto.trim())
  return (
    <Dialog onDismiss={() => { if (!uploading) onDismiss() }}>
      <h2 className="dialog-title">Nota fiscal do produto</h2>
      <div className="t-body-medium semibold">{item.productName}</div>
      <div className="spacer-12" />
      <div className="t-body-small muted">Anexe ou tire uma foto da nota fiscal deste item.</div>
      <div className="spacer-12" />
      <div className="row" style={{ gap: 8, alignItems: 'stretch' }}>
        <button type="button" className="btn btn-outlined grow" onClick={onGallery} disabled={uploading} style={{ padding: '0 8px' }}>
          <Icon name="photo_library" filled size={18} />
          Galeria
        </button>
        <button type="button" className="btn btn-outlined grow" onClick={onCamera} disabled={uploading} style={{ padding: '0 8px' }}>
          <Icon name="photo_camera" filled size={18} />
          Câmera
        </button>
      </div>
      {hasInvoice && (
        <>
          <div className="spacer-12" />
          <ProtectedImage
            path={item.invoicePhoto}
            alt="Foto da nota fiscal"
            style={{ width: '100%', height: 180, objectFit: 'cover', borderRadius: 10, display: 'block' }}
          />
        </>
      )}
      {error && (
        <>
          <div className="spacer-8" />
          <div className="t-body-small error-text">{error}</div>
        </>
      )}
      <div className="dialog-actions">
        <button type="button" className="btn btn-primary" onClick={onDismiss} disabled={uploading}>
          {uploading ? <Spinner small white /> : 'Fechar'}
        </button>
      </div>
    </Dialog>
  )
}

function ReceiptsPhotosDialog({ item, onDismiss, onOpenPhoto }: {
  item: ReceiptItem
  onDismiss: () => void
  onOpenPhoto: (photo: ReceiptPhoto) => void
}) {
  const allPhotos = allReceiptPhotos(item)
  return (
    <Dialog onDismiss={onDismiss} style={{ maxHeight: '80dvh' }}>
      <div className="row-top">
        <div className="grow">
          <div className="t-title-medium bold">Fotos do produto</div>
          <div className="t-body-small muted">{item.productName}</div>
        </div>
        <button type="button" className="btn btn-text" onClick={onDismiss}>Fechar</button>
      </div>
      <div className="spacer-12" />
      {allPhotos.length === 0 ? (
        <div className="text-center muted" style={{ padding: 24 }}>Nenhuma foto disponível para este item.</div>
      ) : (
        <>
          <div className="t-label-small muted">{allPhotos.length} foto(s) • Baia e prateleira</div>
          <div className="spacer-8" />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, maxHeight: '55dvh', overflowY: 'auto' }}>
            {allPhotos.map((photo) => {
              const dock = isDockPhoto(photo)
              return (
                <div
                  key={photo.id}
                  onClick={() => onOpenPhoto(photo)}
                  style={{ position: 'relative', width: '100%', aspectRatio: '1 / 1', borderRadius: 8, overflow: 'hidden', background: 'var(--surface-variant)', cursor: 'pointer' }}
                >
                  <ProtectedImage path={photo.url} alt={photo.filename} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  <span
                    className="t-label-small bold"
                    style={{
                      position: 'absolute', top: 0, left: 0, padding: '2px 6px', borderBottomRightRadius: 8,
                      background: dock ? 'var(--primary-container)' : 'var(--tertiary-container)',
                      color: dock ? 'var(--on-primary-container)' : 'var(--on-tertiary-container)',
                    }}
                  >
                    {dock ? 'Baia' : 'Prateleira'}
                  </span>
                </div>
              )
            })}
          </div>
        </>
      )}
    </Dialog>
  )
}

// ---------------- Tela principal do Recebimento ----------------

export function ReceiptHomeScreen({ session }: { session: Session }) {
  const { push } = useNav()
  const sessionLocal = session.local
  const [activeTab, setActiveTab] = useState<ReceiptTab>('TODAY')
  const [todayReceipt, setTodayReceipt] = useState<ReceiptHeader | null>(null)
  const [loadingToday, setLoadingToday] = useState(false)
  const [todayError, setTodayError] = useState<string | null>(null)
  const [historyList, setHistoryList] = useState<ReceiptHeader[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [historyStartDate, setHistoryStartDate] = useState<string | null>(null)
  const [historyEndDate, setHistoryEndDate] = useState<string | null>(null)
  const [completing, setCompleting] = useState(false)
  const [completeSuccessMessage, setCompleteSuccessMessage] = useState<string | null>(null)
  const [confirmCompleteOpen, setConfirmCompleteOpen] = useState(false)
  const [reopening, setReopening] = useState(false)
  const [locals, setLocals] = useState<LocalItem[]>([])
  const [selectedItemForPhotos, setSelectedItemForPhotos] = useState<ReceiptItem | null>(null)
  const [viewerPhoto, setViewerPhoto] = useState<{ url: string; label: string } | null>(null)
  const [editingItem, setEditingItem] = useState<ReceiptItem | null>(null)
  const [editQty, setEditQty] = useState('')
  const [editReceivedQty, setEditReceivedQty] = useState('')
  const [editQtySystem, setEditQtySystem] = useState('')
  const [editObs, setEditObs] = useState('')
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)
  const [invoiceItem, setInvoiceItem] = useState<ReceiptItem | null>(null)
  const [invoiceUploading, setInvoiceUploading] = useState(false)
  const [invoiceError, setInvoiceError] = useState<string | null>(null)
  const [invoiceCameraOpen, setInvoiceCameraOpen] = useState(false)
  const [deletingItem, setDeletingItem] = useState<ReceiptItem | null>(null)
  const inited = useRef(false)

  const localName = (id: number) => locals.find((l) => l.id === id)?.name ?? `Filial ${id}`

  const loadToday = async () => {
    setLoadingToday(true)
    setTodayError(null)
    const res = await receiptRepository.today(sessionLocal > 0 ? sessionLocal : null)
    if (res.ok) setTodayReceipt(res.data)
    else setTodayError(res.message)
    setLoadingToday(false)
  }

  const loadHistory = async (startArg?: string | null, endArg?: string | null) => {
    let start = (startArg !== undefined ? startArg : historyStartDate)?.trim() || null
    let end = (endArg !== undefined ? endArg : historyEndDate)?.trim() || null
    if (start && end && start > end) {
      const swap = start
      start = end
      end = swap
      setHistoryStartDate(start)
      setHistoryEndDate(end)
    }
    setLoadingHistory(true)
    setHistoryError(null)
    const res = await receiptRepository.list({
      local: sessionLocal > 0 ? sessionLocal : null,
      startDate: start,
      endDate: end,
      limit: 100,
    })
    if (res.ok) setHistoryList(res.data)
    else setHistoryError(res.message)
    setLoadingHistory(false)
  }

  useEffect(() => {
    if (inited.current) return
    inited.current = true
    localRepository.list().then((r) => { if (r.ok) setLocals(r.data) })
    loadToday()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const setTab = (tab: ReceiptTab) => {
    setActiveTab(tab)
    if (tab === 'TODAY') loadToday()
    else loadHistory()
  }

  const completeToday = async () => {
    const receipt = todayReceipt
    if (!receipt) return
    setConfirmCompleteOpen(false)
    setCompleting(true)
    setTodayError(null)
    const res = await receiptRepository.complete(receipt.id)
    if (res.ok) {
      setTodayReceipt(res.data)
      setCompleteSuccessMessage('Recebimento finalizado com sucesso! +10 pontos creditados no Ranking.')
    } else setTodayError(res.message)
    setCompleting(false)
  }

  const reopenReceipt = async (receiptId: number) => {
    setReopening(true)
    setTodayError(null)
    const res = await receiptRepository.reopen(receiptId)
    if (res.ok) setTodayReceipt(res.data)
    else setTodayError(res.message)
    setReopening(false)
  }

  // --- Edição de item ---
  const openEdit = (item: ReceiptItem) => {
    setEditingItem(item)
    setEditQty(formatQuantityInput(item.quantityPhysical))
    setEditReceivedQty(formatQuantityInput(item.receivedQuantity))
    setEditQtySystem(formatQuantityInput(item.quantitySystem))
    setEditObs(item.observations ?? '')
    setEditError(null)
  }

  const saveEdit = async () => {
    const item = editingItem
    if (!item) return
    const qty = parseDecimalInput(editQty)
    if (qty === null || qty <= 0) { setEditError('Informe uma quantidade física válida.'); return }
    const qtySystem = parseDecimalInput(editQtySystem)
    if (qtySystem === null) { setEditError('Informe um estoque do sistema válido.'); return }
    const qtyReceived = parseDecimalInput(editReceivedQty)
    if (qtyReceived === null || qtyReceived < 0) { setEditError('Informe uma quantidade recebida na nota válida.'); return }
    const systemChanged = Math.abs(qtySystem - item.quantitySystem) > QUANTITY_EPS
    const receivedChanged = Math.abs(qtyReceived - item.receivedQuantity) > QUANTITY_EPS
    setEditSaving(true)
    setEditError(null)
    const res = await receiptRepository.updateItem(
      item.id, qty, editObs.trim() ? editObs : null,
      systemChanged ? qtySystem : null, receivedChanged ? qtyReceived : null,
    )
    if (res.ok) {
      setEditingItem(null)
      await loadToday()
    } else setEditError(res.message)
    setEditSaving(false)
  }

  // --- Foto da nota ---
  const uploadInvoice = async (file: UploadFile) => {
    const item = invoiceItem
    if (!item || invoiceUploading) return
    setInvoiceUploading(true)
    setInvoiceError(null)
    const res = await receiptRepository.uploadInvoicePhoto(item.id, file)
    if (res.ok) {
      setInvoiceItem(null)
      await loadToday()
    } else setInvoiceError(res.message)
    setInvoiceUploading(false)
  }

  const pickInvoiceFromGallery = async () => {
    const files = await pickFiles({ accept: 'image/*' })
    if (files.length) uploadInvoice(fileToUpload(files[0]))
  }

  // --- Exclusão de item ---
  const confirmDelete = async () => {
    const item = deletingItem
    if (!item) return
    const res = await receiptRepository.deleteItem(item.id)
    setDeletingItem(null)
    if (res.ok) await loadToday()
    else setTodayError(res.message)
  }

  const refresh = () => {
    if (activeTab === 'TODAY') loadToday()
    else loadHistory()
  }

  const hasHistoryDateFilter = !!(historyStartDate || historyEndDate)

  return (
    <>
      <div className="screen-col">
        <RefreshRow
          onRefresh={refresh}
          refreshing={loadingToday || loadingHistory}
          subtitle={activeTab === 'TODAY' ? 'Acompanhe e finalize o lote do dia' : 'Recebimentos anteriores da sua filial'}
        />

        {/* Abas */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--outline-variant)' }}>
          {([['TODAY', 'Lote de hoje', 'local_shipping'], ['HISTORY', 'Histórico', 'history']] as [ReceiptTab, string, string][]).map(([key, label, icon]) => {
            const selected = activeTab === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                style={{
                  flex: 1, border: 'none', background: 'transparent', padding: '12px 8px 10px',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                  color: selected ? 'var(--primary)' : 'var(--on-surface-variant)',
                  fontWeight: 500, fontSize: 14,
                  borderBottom: selected ? '3px solid var(--primary)' : '3px solid transparent',
                }}
              >
                <span className="row" style={{ gap: 6 }}>
                  <Icon name={icon} filled={selected} />
                  {label}
                </span>
              </button>
            )
          })}
        </div>
        <div className="spacer-8" />

        {activeTab === 'TODAY' ? (
          <div className="screen-col">
            {completeSuccessMessage && (
              <div
                style={{
                  display: 'flex', alignItems: 'center', gap: 10, margin: '6px 16px', padding: '8px 4px 8px 14px',
                  borderRadius: 12, background: 'var(--success-green-container)', color: 'var(--success-green)',
                }}
              >
                <Icon name="check_circle" filled />
                <span className="t-body-medium semibold grow">{completeSuccessMessage}</span>
                <button type="button" className="icon-btn" onClick={() => setCompleteSuccessMessage(null)} aria-label="Fechar aviso" style={{ color: 'var(--success-green)' }}>
                  <Icon name="close" filled />
                </button>
              </div>
            )}
            {todayError && (
              <div style={{ padding: '4px 16px' }}>
                <ErrorCard message={todayError} inline />
              </div>
            )}

            {loadingToday && todayReceipt === null ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Spinner /></div>
            ) : todayReceipt === null ? (
              <div className="screen-col" style={{ alignItems: 'center', justifyContent: 'center', padding: '32px 16px', flex: 1 }}>
                <EmptyState
                  icon="local_shipping"
                  title="Nenhum recebimento em andamento hoje"
                  subtitle="Registre o primeiro produto recebido. O lote do dia será aberto automaticamente."
                />
                <PrimaryButton text="Receber primeiro produto" onClick={() => push(Routes.RECEIPT_NEW_ITEM)} />
                {todayError && (
                  <button type="button" className="btn btn-text" onClick={loadToday}>Tentar novamente</button>
                )}
              </div>
            ) : (
              <>
                <div style={{ padding: '0 16px' }}>
                  <BatchHeaderCard
                    receipt={todayReceipt}
                    localName={localName(todayReceipt.local)}
                    onNewItem={() => push(Routes.RECEIPT_NEW_ITEM)}
                    onComplete={() => setConfirmCompleteOpen(true)}
                    completing={completing}
                    onReopen={() => reopenReceipt(todayReceipt.id)}
                    reopening={reopening}
                  />
                  <div className="spacer-16" />
                  <div className="spacer-4" />

                  <div className="row">
                    <span className="t-title-medium bold">Produtos do lote</span>
                    <span
                      className="t-label-small bold"
                      style={{ marginLeft: 8, padding: '2px 8px', borderRadius: 50, background: 'var(--primary-container)', color: 'var(--on-primary-container)' }}
                    >
                      {todayReceipt.items.length}
                    </span>
                    <span className="grow" />
                    {!todayReceipt.completed && (
                      <button type="button" className="btn btn-text" onClick={() => push(Routes.RECEIPT_NEW_ITEM)} style={{ padding: '0 8px' }}>
                        <Icon name="add" filled size={16} />
                        Adicionar
                      </button>
                    )}
                  </div>
                  <div className="spacer-8" />

                  {todayReceipt.items.length === 0 ? (
                    <div
                      className="card"
                      style={{
                        display: 'flex', flexDirection: 'column', alignItems: 'center', padding: 24,
                        background: 'color-mix(in srgb, var(--surface-variant) 50%, transparent)', boxShadow: 'none',
                      }}
                    >
                      <span className="t-body-medium muted">Nenhum produto adicionado neste lote.</span>
                      <div className="spacer-12" />
                      <button type="button" className="btn btn-outlined" onClick={() => push(Routes.RECEIPT_NEW_ITEM)}>
                        <Icon name="add" filled />
                        Receber produto
                      </button>
                    </div>
                  ) : (
                    todayReceipt.items.map((item) => (
                      <div key={item.id} style={{ marginBottom: 10 }}>
                        <ReceiptItemCard
                          item={item}
                          isCompleted={todayReceipt.completed}
                          onViewPhotos={() => setSelectedItemForPhotos(item)}
                          onInvoice={() => { setInvoiceItem(item); setInvoiceError(null) }}
                          onOpenPhoto={(url, label) => setViewerPhoto({ url, label })}
                          onEdit={() => openEdit(item)}
                          onDelete={() => setDeletingItem(item)}
                        />
                      </div>
                    ))
                  )}
                  <div className="spacer-32" />
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="screen-col">
            <div className="card" style={{ margin: '4px 16px', padding: 14, boxShadow: 'var(--shadow-1)' }}>
              <div className="row">
                <span className="t-title-small bold grow">Filtrar por período</span>
                {hasHistoryDateFilter && (
                  <button
                    type="button"
                    className="btn btn-text"
                    onClick={() => { setHistoryStartDate(null); setHistoryEndDate(null); loadHistory(null, null) }}
                    style={{ padding: '0 8px' }}
                  >
                    Limpar filtro
                  </button>
                )}
              </div>
              <div className="spacer-8" />
              <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                <div className="grow">
                  <DateField
                    label="De"
                    value={historyStartDate ?? ''}
                    onValueChange={(v) => { const n = v || null; setHistoryStartDate(n); loadHistory(n, historyEndDate) }}
                  />
                </div>
                <div className="grow">
                  <DateField
                    label="Até"
                    value={historyEndDate ?? ''}
                    onValueChange={(v) => { const n = v || null; setHistoryEndDate(n); loadHistory(historyStartDate, n) }}
                  />
                </div>
              </div>
            </div>

            {historyError && (
              <div style={{ padding: '4px 16px' }}>
                <ErrorCard message={historyError} inline />
              </div>
            )}

            {loadingHistory && historyList.length === 0 ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Spinner /></div>
            ) : historyList.length === 0 ? (
              <EmptyState
                icon="history"
                title="Nenhum histórico encontrado"
                subtitle={hasHistoryDateFilter
                  ? 'Não foram encontrados recebimentos da sua filial no período selecionado.'
                  : 'Não foram encontrados recebimentos anteriores para a sua filial.'}
              />
            ) : (
              <div style={{ padding: '0 16px' }}>
                <div className="t-label-medium muted" style={{ padding: '6px 0' }}>
                  {historyList.length === 1 ? '1 lote encontrado' : `${historyList.length} lotes encontrados`}
                </div>
                {historyList.map((receipt) => (
                  <div key={receipt.id} style={{ marginBottom: 10 }}>
                    <HistoryReceiptCard receipt={receipt} localName={localName(receipt.local)} />
                  </div>
                ))}
                <div className="spacer-32" />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modais */}
      {selectedItemForPhotos && (
        <ReceiptsPhotosDialog
          item={selectedItemForPhotos}
          onDismiss={() => setSelectedItemForPhotos(null)}
          onOpenPhoto={(photo) => {
            const url = photo.url
            if (url && url.trim()) {
              setSelectedItemForPhotos(null)
              setViewerPhoto({ url, label: isDockPhoto(photo) ? 'Foto da baia' : 'Foto da prateleira' })
            }
          }}
        />
      )}

      {viewerPhoto && (
        <PhotoViewerDialog url={viewerPhoto.url} label={viewerPhoto.label} onDismiss={() => setViewerPhoto(null)} />
      )}

      {editingItem && (
        <ReceiptEditDialog
          item={editingItem}
          qty={editQty}
          receivedQty={editReceivedQty}
          qtySystem={editQtySystem}
          obs={editObs}
          saving={editSaving}
          error={editError}
          onChange={(field, value) => {
            if (field === 'qty') setEditQty(sanitizeDecimalInput(value).slice(0, 14))
            else if (field === 'received') setEditReceivedQty(sanitizeDecimalInput(value).slice(0, 14))
            else if (field === 'system') setEditQtySystem(sanitizeDecimalInput(value).slice(0, 14))
            else setEditObs(value.slice(0, 255))
          }}
          onConfirm={saveEdit}
          onDismiss={() => { if (!editSaving) { setEditingItem(null); setEditError(null) } }}
        />
      )}

      {invoiceItem && (
        <ReceiptInvoiceDialog
          item={invoiceItem}
          uploading={invoiceUploading}
          error={invoiceError}
          onGallery={pickInvoiceFromGallery}
          onCamera={() => setInvoiceCameraOpen(true)}
          onDismiss={() => { if (!invoiceUploading) { setInvoiceItem(null); setInvoiceError(null) } }}
        />
      )}

      {invoiceCameraOpen && invoiceItem && (
        <CameraCapture
          onDismiss={() => setInvoiceCameraOpen(false)}
          onCaptured={(file) => { setInvoiceCameraOpen(false); uploadInvoice(file) }}
        />
      )}

      {deletingItem && (
        <ConfirmDeleteDialog
          title="Excluir produto do recebimento"
          message={`Deseja remover "${deletingItem.productName}" (${formatQuantity(deletingItem.quantityPhysical)} un) deste recebimento?`}
          onConfirm={confirmDelete}
          onDismiss={() => setDeletingItem(null)}
        />
      )}

      {confirmCompleteOpen && (
        <Dialog onDismiss={() => setConfirmCompleteOpen(false)}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
            <Icon name="star" filled size={36} style={{ color: 'var(--warning-amber)' }} />
          </div>
          <h2 className="dialog-title">Finalizar recebimento do dia</h2>
          <div className="dialog-text" style={{ color: 'var(--on-surface)' }}>
            Tem certeza que deseja finalizar a rotina de recebimento de hoje?
          </div>
          <div className="t-body-small muted pre-wrap">
            {'• Os produtos serão consolidados.\n• O lote será marcado como concluído.\n• Você receberá +10 pontos no Ranking de operadores!'}
          </div>
          <div className="dialog-actions">
            <button type="button" className="btn btn-text neutral" onClick={() => setConfirmCompleteOpen(false)}>Cancelar</button>
            <button type="button" className="btn btn-primary" onClick={completeToday}>Sim, finalizar (+10 pts)</button>
          </div>
        </Dialog>
      )}
    </>
  )
}

function HistoryReceiptCard({ receipt, localName }: { receipt: ReceiptHeader; localName: string }) {
  return (
    <div className="card" style={{ boxShadow: 'var(--shadow-1)', overflow: 'hidden' }}>
      <div className="row" style={{ padding: 14 }}>
        <div
          style={{
            width: 42, height: 42, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: receipt.completed ? 'var(--success-green-container)' : 'var(--primary-container)',
            color: receipt.completed ? 'var(--success-green)' : 'var(--on-primary-container)',
          }}
        >
          <Icon name={receipt.completed ? 'check_circle' : 'local_shipping'} filled={receipt.completed} size={22} />
        </div>
        <div className="grow" style={{ marginLeft: 12 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="t-title-small bold">Lote #{receipt.id}</span>
            <ReceiptStatusChip completed={receipt.completed} inProgressLabel="Aberto" />
          </div>
          <div className="spacer-4" />
          <div className="t-body-small muted">{openingLabel(receipt)}</div>
          <div className="t-body-small muted" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {localName} • {receipt.userName.trim() ? receipt.userName : 'Sem responsável'}
          </div>
        </div>
      </div>
      <div className="drawer-sep" style={{ margin: 0 }} />
      <div className="row" style={{ gap: 8, padding: 12, alignItems: 'stretch' }}>
        <ReceiptStat label="Produtos" value={String(receipt.itemsCount)} />
        <ReceiptStat label="Unidades" value={formatQuantity(receipt.totalPhysicalQuantity)} valueColor="var(--primary)" />
      </div>
    </div>
  )
}
