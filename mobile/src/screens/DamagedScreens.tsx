import { useEffect, useRef, useState } from 'react'
import { damagedRepository, localRepository, productRepository } from '../api/repositories'
import { ProductInfo, type DamagedItem, type DamagedPhoto, type LocalItem, type NamedItem } from '../api/models'
import { useNav, useScanResult, Routes } from '../nav'
import {
  ConfirmDeleteDialog, DateField, Dialog, DraftRestoredBanner, DropdownField, EmptyState, ErrorCard, Field,
  Icon, PrimaryButton, ProductCodeField, ProtectedImage, RefreshRow, SectionCard, Spinner, type ProductCodeMode,
} from '../ui/components'
import { ApprovalBadge, ApprovalNote } from '../ui/Approval'
import { isHighValueAlert, useHighValueConfirmation } from '../ui/HighValueAlert'
import CameraCapture from '../ui/CameraCapture'
import {
  firstOfMonthIso, formatNumber, formatQuantityInput, parseDecimalInput, prettyDate, sanitizeDecimalInput, todayIso,
} from '../core/format'
import { clearDraft, readDraft, DraftWriter } from '../drafts'
import { pickCameraImageUpload, pickImagesUpload, fileToUpload, pickFiles } from '../media'
import type { UploadFile } from '../api/repositories'
import type { Session } from '../session'

// ---------------- Lista de avarias ----------------

export function DamagedListScreen({ session }: { session: Session }) {
  const { push } = useNav()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [items, setItems] = useState<DamagedItem[]>([])
  const [types, setTypes] = useState<NamedItem[]>([])
  const [origins, setOrigins] = useState<NamedItem[]>([])
  const [locals, setLocals] = useState<LocalItem[]>([])
  const [localFilter, setLocalFilter] = useState<number | null>(session.local > 0 ? session.local : null)
  const [deletingItem, setDeletingItem] = useState<DamagedItem | null>(null)
  const [photosOpen, setPhotosOpen] = useState(false)
  const [photos, setPhotos] = useState<DamagedPhoto[]>([])
  const [photosLoading, setPhotosLoading] = useState(false)
  const [photosError, setPhotosError] = useState<string | null>(null)
  const canChangeLocal = session.admin === 1
  const inited = useRef(false)

  const load = async () => {
    setLoading(true)
    setError(null)
    const result = await damagedRepository.list(firstOfMonthIso(), todayIso())
    if (result.ok) {
      setItems([...result.data].sort((a, b) => (a.damagedDate ?? '').localeCompare(b.damagedDate ?? '')))
    } else setError(result.message)
    setLoading(false)
  }

  const loadMeta = async () => {
    const [t, o, l] = await Promise.all([
      damagedRepository.types(), damagedRepository.origins(), localRepository.list(),
    ])
    if (t.ok) setTypes(t.data)
    if (o.ok) setOrigins(o.data)
    if (l.ok) setLocals(l.data)
  }

  useEffect(() => {
    if (inited.current) return
    inited.current = true
    load()
    loadMeta()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const typeName = (id: number) => types.find((t) => t.id === id)?.name ?? `Tipo ${id}`
  const originName = (id: number) => origins.find((t) => t.id === id)?.name ?? `Origem ${id}`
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

  const loadPhotos = async (damagedId: number) => {
    setPhotosLoading(true)
    setPhotosError(null)
    const result = await damagedRepository.photos(damagedId)
    if (result.ok) setPhotos(result.data)
    else { setPhotos([]); setPhotosError(result.message) }
    setPhotosLoading(false)
    setPhotosOpen(true)
  }

  const closePhotos = () => {
    setPhotosOpen(false)
    setPhotos([])
    setPhotosError(null)
  }

  const deleteItem = async () => {
    const target = deletingItem
    if (!target) return
    setLoading(true)
    setError(null)
    const result = await damagedRepository.deleteDamaged(target.id)
    if (result.ok) setItems((prev) => prev.filter((i) => i.id !== target.id))
    else setError(result.message)
    setDeletingItem(null)
    setLoading(false)
  }

  return (
    <>
      <div className="screen-col">
        <RefreshRow onRefresh={() => { load(); loadMeta() }} refreshing={loading} subtitle="Avarias do mês atual" />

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
          <PrimaryButton text="Nova avaria" onClick={() => push(Routes.DAMAGED_NEW)} />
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
            icon="warning"
            title="Nenhuma avaria"
            subtitle="Registre as avarias deste mês para acompanhar o custo e a origem das perdas."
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
                      <div className="t-body-small muted">Código {item.productCode} • {typeName(item.type)} • {originName(item.origin)}</div>
                      <div className="spacer-4" />
                      <div className="t-label-small outline-text">Filial: {localName(item.local)}</div>
                    </div>
                    <button type="button" className="icon-btn error" onClick={() => setDeletingItem(item)} aria-label="Excluir avaria">
                      <Icon name="delete" filled size={20} />
                    </button>
                  </div>
                  <ApprovalNote item={item} />
                  <div className="spacer-8" />
                  <div className="row" style={{ alignItems: 'flex-start', gap: 20 }}>
                    <div>
                      <div className="t-label-small muted">Quantidade</div>
                      <div className="t-title-medium semibold">{formatNumber(item.quantity)}</div>
                    </div>
                    <div>
                      <div className="t-label-small muted">Custo total</div>
                      <div className="t-title-medium semibold">R$ {formatNumber(item.costTotal)}</div>
                    </div>
                  </div>
                  <div className="spacer-4" />
                  <div className="t-label-small muted">
                    Avaria: {prettyDate(item.damagedDate)}
                    {item.shelflifeDate?.trim() ? ` • Validade: ${prettyDate(item.shelflifeDate)}` : ''}
                  </div>
                  {item.createdBy?.trim() && <div className="t-label-small outline-text">Registrado por: {item.createdBy}</div>}
                  <div className="spacer-8" />
                  <button type="button" className="btn btn-outlined btn-full" onClick={() => loadPhotos(item.id)}>
                    <Icon name="photo_library" filled size={18} />
                    Ver fotos
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {photosOpen && (
        <Dialog onDismiss={closePhotos}>
          <h2 className="dialog-title semibold">Fotos da Avaria</h2>
          {photosLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', minHeight: 160, alignItems: 'center' }}><Spinner /></div>
          ) : photos.length > 0 ? (
            <div className="photo-grid" style={{ maxHeight: 460, overflowY: 'auto' }}>
              {photos.map((photo) => (
                <ProtectedImage key={photo.id} path={photo.url} alt={photo.filename} />
              ))}
            </div>
          ) : photosError ? (
            <div className="error-text t-body-medium">{photosError}</div>
          ) : (
            <div className="text-center muted" style={{ padding: '24px 0' }}>Nenhuma foto disponível.</div>
          )}
          <div className="dialog-actions">
            <button type="button" className="btn btn-text neutral" onClick={closePhotos}>Fechar</button>
          </div>
        </Dialog>
      )}

      {deletingItem && (
        <ConfirmDeleteDialog
          title="Excluir avaria"
          message={`Produto ${deletingItem.productName ?? deletingItem.productCode} — avaria de ${prettyDate(deletingItem.damagedDate)}. As fotos e os pontos de ranking serão removidos. Esta ação não pode ser desfeita.`}
          onConfirm={deleteItem}
          onDismiss={() => setDeletingItem(null)}
        />
      )}
    </>
  )
}

// ---------------- Nova avaria ----------------

interface DamagedDraftData {
  mode: string
  productCode: string
  quantity: string
  damagedDate: string
  shelflifeDate: string
  typeKey: string | null
  originKey: string | null
}

const AUTO_LOOKUP_DEBOUNCE_MS = 500

export function DamagedFormScreen({ session }: { session: Session }) {
  const { push, pop } = useNav()
  const [mode, setMode] = useState<ProductCodeMode>('CODE')
  const [productCode, setProductCode] = useState('')
  const [quantity, setQuantity] = useState('')
  const [damagedDate, setDamagedDate] = useState(todayIso())
  const [shelflifeDate, setShelflifeDate] = useState('')
  const [typeKey, setTypeKey] = useState<string | null>(null)
  const [originKey, setOriginKey] = useState<string | null>(null)
  const [product, setProduct] = useState<ProductInfo | null>(null)
  const [lookingUp, setLookingUp] = useState(false)
  const [lookupError, setLookupError] = useState<string | null>(null)
  const [types, setTypes] = useState<NamedItem[]>([])
  const [origins, setOrigins] = useState<NamedItem[]>([])
  const [photos, setPhotos] = useState<UploadFile[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [draftRestoredAt, setDraftRestoredAt] = useState<number | null>(null)
  const [showCamera, setShowCamera] = useState(false)
  const draftWriter = useRef(new DraftWriter())
  const lookupTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const userId = session.userId
  const inited = useRef(false)
  const { request: confirmHighValue, modal: highValueModal } = useHighValueConfirmation()

  useEffect(() => {
    if (inited.current) return
    inited.current = true
    // Restaura rascunho
    const draft = readDraft<DamagedDraftData>(userId, 'damaged')
    let restoredType: string | null = null
    let restoredOrigin: string | null = null
    if (draft) {
      const d = draft.payload
      if (d.mode === 'CODE' || d.mode === 'BARCODE') setMode(d.mode)
      setProductCode(d.productCode ?? '')
      setQuantity(sanitizeDecimalInput(d.quantity ?? ''))
      if (d.damagedDate) setDamagedDate(d.damagedDate)
      setShelflifeDate(d.shelflifeDate ?? '')
      restoredType = d.typeKey ?? null
      restoredOrigin = d.originKey ?? null
      setTypeKey(restoredType)
      setOriginKey(restoredOrigin)
      setDraftRestoredAt(draft.updatedAt)
    }
    // Carrega tipos e origens
    ;(async () => {
      const [t, o] = await Promise.all([damagedRepository.types(), damagedRepository.origins()])
      if (t.ok) {
        setTypes(t.data)
        if (!restoredType && t.data.length > 0) setTypeKey(String(t.data[0].id))
      } else if (!restoredType) {
        setError(`Não foi possível carregar os tipos de avaria: ${t.message}`)
      }
      if (o.ok) {
        setOrigins(o.data)
        if (!restoredOrigin && o.data.length > 0) setOriginKey(String(o.data[0].id))
      } else if (!restoredOrigin) {
        setError(`Não foi possível carregar as origens de avaria: ${o.message}`)
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!saved) return
    const t = window.setTimeout(() => pop(), 1200)
    return () => window.clearTimeout(t)
  }, [saved, pop])

  useEffect(() => () => { if (lookupTimer.current) clearTimeout(lookupTimer.current) }, [])

  const saveDraft = (next: Partial<DamagedDraftData> = {}) => {
    draftWriter.current.schedule(userId, 'damaged', {
      mode, productCode, quantity, damagedDate, shelflifeDate, typeKey, originKey, ...next,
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

  const scheduleAutoLookup = (code: string) => {
    if (lookupTimer.current) clearTimeout(lookupTimer.current)
    if (!code.trim()) return
    lookupTimer.current = setTimeout(() => {
      if (!product) doLookup(code.trim(), mode === 'BARCODE')
    }, AUTO_LOOKUP_DEBOUNCE_MS)
  }

  const onProductCodeChange = (v: string) => {
    const next = v.slice(0, 15)
    setProductCode(next)
    setProduct(null)
    setLookupError(null)
    saveDraft({ productCode: next })
    scheduleAutoLookup(next)
  }

  const onModeSelected = (m: ProductCodeMode) => {
    const changed = m !== mode
    setMode(m)
    setLookupError(null)
    saveDraft({ mode: m })
    if (changed && productCode.trim()) doLookup(productCode.trim(), m === 'BARCODE')
  }

  const addGallery = async () => {
    const files = await pickImagesUpload(true)
    if (files.length === 0) return
    setPhotos((prev) => {
      const seen = new Set(prev.map((p) => `${p.name}|${(p.blob as File).size ?? 0}`))
      const out = [...prev]
      for (const f of files) {
        const key = `${f.name}|${(f.blob as File).size ?? 0}`
        if (!seen.has(key)) { seen.add(key); out.push(f) }
      }
      return out
    })
  }

  const addCaptured = (file: UploadFile) => {
    setPhotos((prev) => [...prev, file])
    setShowCamera(false)
  }

  useScanResult((code) => {
    if (lookupTimer.current) clearTimeout(lookupTimer.current)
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
    const type = typeKey !== null ? parseInt(typeKey, 10) : null
    const origin = originKey !== null ? parseInt(originKey, 10) : null
    if (!code) { setError('Informe o código do produto.'); return }
    if (qty === null || qty <= 0) { setError('Informe uma quantidade válida.'); return }
    if (!damagedDate) { setError('Informe a data da avaria.'); return }
    if (type === null || Number.isNaN(type)) { setError('Selecione o tipo de avaria.'); return }
    if (origin === null || Number.isNaN(origin)) { setError('Selecione a origem da avaria.'); return }

    setSaving(true)
    setError(null)
    const shelflife = shelflifeDate.trim() ? shelflifeDate : damagedDate

    const check = await productRepository.lookupSmart(code, mode === 'BARCODE')
    if (!check.ok) {
      setError(`Produto não encontrado. Confira o código (${check.message}).`)
      setSaving(false)
      return
    }
    setProduct(check.data)
    const productName = check.data.name ?? code

    const send = async (confirmed: boolean): Promise<void> => {
      const createResult = await damagedRepository.create(code, qty, damagedDate, shelflife, type, origin, session.local, confirmed)
      if (!createResult.ok) {
        if (isHighValueAlert(createResult.detail)) {
          const decision = await confirmHighValue(createResult.detail, productName)
          if (decision.confirmed) { await send(true); return }
          if (decision.suggestedQuantity !== undefined) {
            const text = formatQuantityInput(decision.suggestedQuantity)
            setQuantity(text)
            saveDraft({ quantity: text })
          }
          setError('Envio cancelado. Confira a quantidade e tente novamente.')
          return
        }
        setError(createResult.message)
        return
      }
      const damagedId = createResult.data
      let success = true
      if (photos.length > 0) {
        const upload = await damagedRepository.uploadPhotos(damagedId, photos)
        if (!upload.ok) {
          success = false
          const rollback = await damagedRepository.deleteDamaged(damagedId)
          setError(rollback.ok
            ? 'Erro ao enviar as fotos. A avaria foi removida. Tente novamente.'
            : `Erro ao enviar as fotos: ${upload.message}`)
        }
      }
      if (success) {
        setPhotos([])
        draftWriter.current.clear(userId, 'damaged')
        clearDraft(userId, 'damaged')
        setSaved(true)
      }
    }

    await send(false)
    setSaving(false)
  }

  const removePhoto = (index: number) => setPhotos((prev) => prev.filter((_, i) => i !== index))

  return (
    <>
      <div className="screen-pad screen-col">
        {saved ? (
          <div className="card primary-container pad" style={{ alignItems: 'center', display: 'flex', flexDirection: 'column' }}>
            <Icon name="check_circle" filled className="primary-text" />
            <div className="spacer-8" />
            <span className="t-title-medium">Avaria registrada com sucesso!</span>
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

            <Field
              label="Quantidade"
              value={quantity}
              onChange={(v) => { const n = sanitizeDecimalInput(v).slice(0, 14); setQuantity(n); saveDraft({ quantity: n }) }}
              inputMode="decimal"
            />
            <div className="spacer-12" />

            <DateField
              label="Data da avaria"
              value={damagedDate}
              onValueChange={(v) => { setDamagedDate(v); saveDraft({ damagedDate: v }) }}
            />
            <div className="spacer-12" />

            <DateField
              label="Validade (vencimento da avaria) — opcional, padrão: data da avaria"
              value={shelflifeDate}
              onValueChange={(v) => { setShelflifeDate(v); saveDraft({ shelflifeDate: v }) }}
            />
            <div className="spacer-12" />

            {types.length > 0 && origins.length > 0 ? (
              <>
                <DropdownField
                  label="Tipo de avaria"
                  selectedKey={typeKey}
                  options={types.map((t) => ({ key: String(t.id), label: t.name }))}
                  onKeyChange={(k) => { setTypeKey(k); saveDraft({ typeKey: k }) }}
                />
                <div className="spacer-12" />
                <DropdownField
                  label="Origem da avaria"
                  selectedKey={originKey}
                  options={origins.map((t) => ({ key: String(t.id), label: t.name }))}
                  onKeyChange={(k) => { setOriginKey(k); saveDraft({ originKey: k }) }}
                />
              </>
            ) : !error ? (
              <span className="t-body-small muted">Carregando tipos e origens...</span>
            ) : null}

            <div className="spacer-12" />

            <SectionCard title="Fotos da avaria (opcional)">
              <div className="row" style={{ gap: 8, alignItems: 'stretch' }}>
                <button type="button" className="btn btn-outlined grow" onClick={addGallery} style={{ padding: '0 8px' }}>
                  <Icon name="add_photo_alternate" filled />
                  {photos.length === 0 ? 'Galeria' : 'Mais da galeria'}
                </button>
                <button type="button" className="btn btn-outlined grow" onClick={() => setShowCamera(true)} style={{ padding: '0 8px' }}>
                  <Icon name="photo_camera" filled />
                  Tirar foto
                </button>
              </div>
              {photos.length > 0 && (
                <>
                  <div className="spacer-12" />
                  <div className="photo-strip">
                    {photos.map((photo, index) => {
                      const url = URL.createObjectURL(photo.blob)
                      return (
                        <div key={`${photo.name}-${index}`} className="photo-thumb">
                          <img src={url} alt={photo.name} />
                          <button type="button" className="photo-remove" onClick={() => removePhoto(index)} aria-label="Remover foto">
                            <Icon name="close" />
                          </button>
                        </div>
                      )
                    })}
                  </div>
                  <div className="spacer-8" />
                  <div className="row">
                    <span className="t-body-small muted grow">{photos.length} foto(s) selecionada(s)</span>
                    <button type="button" className="btn btn-text" onClick={() => setPhotos([])}>Limpar fotos</button>
                  </div>
                </>
              )}
            </SectionCard>

            <div className="spacer-20" />

            {error && (
              <>
                <ErrorCard message={error} />
                <div className="spacer-16" />
              </>
            )}

            <PrimaryButton
              text="Registrar avaria"
              onClick={submit}
              loading={saving}
              enabled={types.length > 0 && origins.length > 0}
            />
            <div className="spacer-32" />
          </>
        )}
      </div>

      {showCamera && (
        <CameraCapture onDismiss={() => setShowCamera(false)} onCaptured={addCaptured} />
      )}
      {highValueModal}
    </>
  )
}
