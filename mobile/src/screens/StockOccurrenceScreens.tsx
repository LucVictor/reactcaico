import { useEffect, useRef, useState } from 'react'
import { stockOccurrenceRepository, localRepository, type AudioUpload } from '../api/repositories'
import type { LocalItem, StockOccurrence } from '../api/models'
import { useNav, Routes } from '../nav'
import {
  AudioPlayerButton, DateField, Dialog, DraftRestoredBanner, DropdownField, EmptyState, ErrorCard, Field,
  Icon, InfoRow, PrimaryButton, ProtectedImage, RefreshRow, SectionCard, Spinner, useProtectedUrl,
} from '../ui/components'
import CameraCapture from '../ui/CameraCapture'
import {
  firstOfMonthIso, prettyDateTimeIso, todayIso,
} from '../core/format'
import { clearDraft, readDraft, DraftWriter } from '../drafts'
import { fileToUpload, formatDuration as fmtDur, pickAudioMimeType, pickFiles, pickImagesUpload } from '../media'
import type { UploadFile } from '../api/repositories'
import type { Session } from '../session'

function ProtectedViewerImage({ path, alt }: { path: string; alt: string }) {
  const src = useProtectedUrl(path)
  if (!src) return <div style={{ color: '#fff' }}>Carregando foto...</div>
  return <img src={src} alt={alt} style={{ width: '100%', maxHeight: '100%', objectFit: 'contain' }} />
}

function audioPreview(item: StockOccurrence): string {
  if (item.transcriptionStatus === 'ok' && item.audioTranscription?.trim()) return item.audioTranscription
  if (item.transcriptionStatus === 'pendente') return 'Transcrição em andamento...'
  if (item.transcriptionStatus === 'erro') return 'Não foi possível transcrever o áudio.'
  return 'Áudio gravado.'
}

// ---------------- Lista de ocorrências ----------------

export function StockOccurrenceListScreen({ session }: { session: Session }) {
  const { push } = useNav()
  const [items, setItems] = useState<StockOccurrence[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [locals, setLocals] = useState<LocalItem[]>([])
  const canFilterLocal = session.admin === 1
  const [localFilter, setLocalFilter] = useState<number | null>(canFilterLocal ? null : (session.local > 0 ? session.local : null))
  const [startDate, setStartDate] = useState<string | null>(firstOfMonthIso())
  const [endDate, setEndDate] = useState<string | null>(todayIso())
  const inited = useRef(false)

  const load = async (opts?: { start?: string | null; end?: string | null; filter?: number | null }) => {
    const start = (opts && 'start' in opts ? opts.start : startDate)?.trim() || null
    const end = (opts && 'end' in opts ? opts.end : endDate)?.trim() || null
    const filter = opts && 'filter' in opts ? opts.filter : localFilter
    if (start && end && start > end) {
      setItems([])
      setError('A data inicial não pode ser maior que a data final.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    const result = await stockOccurrenceRepository.list({
      startDate: start,
      endDate: end,
      localId: canFilterLocal ? filter ?? null : (session.local > 0 ? session.local : null),
    })
    if (result.ok) setItems(result.data)
    else setError(result.message)
    setLoading(false)
  }

  useEffect(() => {
    if (inited.current) return
    inited.current = true
    localRepository.list().then((r) => { if (r.ok) setLocals(r.data) })
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const localName = (id: number) => locals.find((l) => l.id === id)?.name ?? `Filial ${id}`
  const localOptions = (): { key: string; label: string }[] => [
    { key: '', label: 'Todas as filiais' },
    ...locals.map((l) => ({ key: String(l.id), label: l.name })),
  ]
  // Usuário comum fica sempre preso à própria filial; só admin troca o filtro.
  const activeLocalFilter = canFilterLocal ? localFilter : (session.local > 0 ? session.local : null)
  const visibleItems = activeLocalFilter === null ? items : items.filter((i) => i.local === activeLocalFilter)
  const hasDateFilter = !!(startDate || endDate)

  return (
    <div className="screen-col">
      <RefreshRow onRefresh={() => load()} refreshing={loading} subtitle={`Ocorrências de estoque • ${visibleItems.length} registro(s)`} />

      <div style={{ padding: '0 16px' }}>
        {canFilterLocal && (
          <>
            <DropdownField
              label="Filtrar por filial"
              selectedKey={localFilter !== null ? String(localFilter) : ''}
              options={localOptions()}
              onKeyChange={(k) => {
                const next = k === '' ? null : Number(k)
                setLocalFilter(next)
                load({ filter: next })
              }}
            />
            <div className="spacer-12" />
          </>
        )}

        <SectionCard title="Período">
          <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
            <div className="grow">
              <DateField
                label="De"
                value={startDate ?? ''}
                onValueChange={(v) => { const n = v || null; setStartDate(n); load({ start: n }) }}
              />
            </div>
            <div className="grow">
              <DateField
                label="Até"
                value={endDate ?? ''}
                onValueChange={(v) => { const n = v || null; setEndDate(n); load({ end: n }) }}
              />
            </div>
          </div>
          {hasDateFilter && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
              <button
                type="button"
                className="btn btn-text"
                onClick={() => { setStartDate(null); setEndDate(null); load({ start: null, end: null }) }}
              >
                Ver todo o período
              </button>
            </div>
          )}
        </SectionCard>

        <div className="spacer-12" />
        <PrimaryButton text="Nova ocorrência" onClick={() => push(Routes.STOCK_OCCURRENCE_NEW)} />
        <div className="spacer-8" />
      </div>

      {error ? (
        <div style={{ padding: '0 16px' }}>
          <ErrorCard message={error} />
          <div className="spacer-12" />
          <PrimaryButton text="Tentar novamente" onClick={() => load()} />
        </div>
      ) : loading && visibleItems.length === 0 ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 32 }}><Spinner /></div>
      ) : visibleItems.length === 0 ? (
        <EmptyState
          icon="report"
          title="Nenhuma ocorrência registrada"
          subtitle="Registre problemas do estoque com texto, áudio e fotos para acompanhamento."
        />
      ) : (
        <div>
          {visibleItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className="card mx my"
              onClick={() => push(Routes.STOCK_OCCURRENCE_DETAIL, { occurrenceId: item.id })}
              style={{ display: 'block', width: 'calc(100% - 32px)', textAlign: 'left', border: 'none', color: 'inherit' }}
            >
              <div style={{ padding: 16 }}>
                <div className="row">
                  <div className="grow">
                    <div className="t-title-medium semibold">{prettyDateTimeIso(item.createdAt)}</div>
                    <div className="spacer-4" />
                    <div className="t-body-small muted">{item.userName?.trim() || 'Usuário'} • {localName(item.local)}</div>
                  </div>
                  <Icon name="chevron_right" filled />
                </div>

                {item.storageLocation?.trim() && (
                  <>
                    <div className="spacer-8" />
                    <div className="t-label-medium primary-text">Local: {item.storageLocation}</div>
                  </>
                )}

                {item.description?.trim() && (
                  <>
                    <div className="spacer-8" />
                    <div
                      className="t-body-medium"
                      style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                    >
                      {item.description}
                    </div>
                  </>
                )}

                {item.hasAudio && (
                  <>
                    <div className="spacer-8" />
                    <div className="row-top" style={{ gap: 6 }}>
                      <Icon name="mic" filled size={16} className="primary-text" />
                      <span
                        className="t-body-small muted"
                        style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                      >
                        {audioPreview(item)}
                      </span>
                    </div>
                  </>
                )}

                <div className="spacer-12" />
                <div style={{ display: 'flex', gap: 6, overflowX: 'auto' }}>
                  {item.products.length > 0 && (
                    <span className="chip">{item.products.length === 1 ? '1 produto' : `${item.products.length} produtos`}</span>
                  )}
                  {item.photos.length > 0 && (
                    <span className="chip">{item.photos.length === 1 ? '1 foto' : `${item.photos.length} fotos`}</span>
                  )}
                  {item.hasAudio && <span className="chip">Áudio</span>}
                  {item.managerNotified ? (
                    <span className="chip blue">Gerente avisado</span>
                  ) : (
                    <span className="chip gray">Gerente não avisado</span>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
      <div className="spacer-16" />
    </div>
  )
}

// ---------------- Detalhe da ocorrência ----------------

function ManagerChip({ notified }: { notified: boolean }) {
  return (
    <span className={`chip${notified ? ' blue' : ' gray'}`} style={{ borderRadius: 50, whiteSpace: 'nowrap' }}>
      {notified ? 'Gerente avisado' : 'Gerente não avisado'}
    </span>
  )
}

export function StockOccurrenceDetailScreen({ occurrenceId }: { occurrenceId: number }) {
  const [item, setItem] = useState<StockOccurrence | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [locals, setLocals] = useState<LocalItem[]>([])
  const [viewer, setViewer] = useState<{ url: string; label: string } | null>(null)
  const loadedId = useRef(-1)

  const load = async (force = false) => {
    if (!force && loadedId.current === occurrenceId && item) return
    loadedId.current = occurrenceId
    if (locals.length === 0) {
      localRepository.list().then((r) => { if (r.ok) setLocals(r.data) })
    }
    setLoading(true)
    setError(null)
    const result = await stockOccurrenceRepository.get(occurrenceId)
    if (result.ok) setItem(result.data)
    else setError(result.message)
    setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [occurrenceId])

  const localName = (id: number) => locals.find((l) => l.id === id)?.name ?? `Filial ${id}`

  return (
    <div className="screen-col">
      <RefreshRow onRefresh={() => load(true)} refreshing={loading} subtitle={`Ocorrência #${occurrenceId}`} />

      {item === null && loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Spinner /></div>
      ) : item === null && error ? (
        <div style={{ padding: 16 }}>
          <ErrorCard message={error} />
          <div className="spacer-12" />
          <PrimaryButton text="Tentar novamente" onClick={() => load(true)} />
        </div>
      ) : item === null ? (
        <EmptyState
          icon="report"
          title="Ocorrência não encontrada"
          subtitle="O relatório pode ter sido removido ou não está disponível para o seu usuário."
        />
      ) : (
        <div style={{ padding: 16 }}>
          {error && (
            <>
              <ErrorCard message={error} />
              <div className="spacer-12" />
              <PrimaryButton text="Tentar novamente" onClick={() => load(true)} />
              <div className="spacer-12" />
            </>
          )}

          <SectionCard>
            <div className="row-top">
              <div className="grow">
                <div className="t-title-large bold">Ocorrência #{item.id}</div>
                <div className="spacer-4" />
                <div className="t-body-medium muted">{prettyDateTimeIso(item.createdAt)}</div>
              </div>
              <div style={{ marginLeft: 8 }}><ManagerChip notified={item.managerNotified} /></div>
            </div>
            <div className="spacer-12" />
            <div className="drawer-sep" style={{ margin: 0 }} />
            <div className="spacer-12" />
            <InfoRow label="Registrado por" value={item.userName?.trim() || `Usuário #${item.userId}`} />
            <div className="spacer-4" />
            <InfoRow label="Filial" value={localName(item.local)} />
            {item.storageLocation?.trim() && (
              <>
                <div className="spacer-4" />
                <InfoRow label="Local físico" value={item.storageLocation} />
              </>
            )}
          </SectionCard>

          {item.description?.trim() && (
            <>
              <div className="spacer-12" />
              <SectionCard title="Descrição">
                <div className="t-body-large pre-wrap">{item.description}</div>
              </SectionCard>
            </>
          )}

          {item.hasAudio && (
            <>
              <div className="spacer-12" />
              <SectionCard title="Áudio">
                {item.audioUrl?.trim() ? (
                  <>
                    <AudioPlayerButton src={item.audioUrl} label="Ouvir áudio" />
                    <div className="spacer-12" />
                  </>
                ) : (
                  <>
                    <div
                      className="t-body-small"
                      style={{
                        padding: '8px 10px', borderRadius: 8,
                        background: 'color-mix(in srgb, var(--surface-variant) 55%, transparent)',
                        color: 'var(--on-surface-variant)',
                      }}
                    >
                      {item.transcriptionStatus === 'ok'
                        ? 'O áudio original foi removido após a transcrição. O texto está disponível abaixo.'
                        : 'Áudio não disponível.'}
                    </div>
                    <div className="spacer-12" />
                  </>
                )}
                <div className="t-label-large muted">Transcrição</div>
                <div className="spacer-4" />
                {item.transcriptionStatus === 'ok' ? (
                  <div className="t-body-medium">{item.audioTranscription?.trim() || 'A transcrição veio vazia.'}</div>
                ) : item.transcriptionStatus === 'pendente' ? (
                  <div className="t-body-medium muted">Transcrição em andamento. Atualize a tela em instantes.</div>
                ) : item.transcriptionStatus === 'erro' ? (
                  <div className="t-body-medium error-text">Não foi possível transcrever o áudio. O relatório e o áudio continuam salvos.</div>
                ) : (
                  <div className="t-body-medium muted">Sem transcrição.</div>
                )}
              </SectionCard>
            </>
          )}

          {item.products.length > 0 && (
            <>
              <div className="spacer-12" />
              <SectionCard title={`Produtos (${item.products.length})`}>
                {item.products.map((p, index) => (
                  <div key={`${p.id}-${index}`}>
                    {index > 0 && (
                      <>
                        <div className="spacer-8" />
                        <div className="drawer-sep" style={{ margin: 0 }} />
                        <div className="spacer-8" />
                      </>
                    )}
                    <div className="t-body-large semibold">{p.productName?.trim() || 'Produto não cadastrado'}</div>
                    <div className="spacer-4" />
                    <div className="t-body-small muted">Código {p.productCode}</div>
                  </div>
                ))}
              </SectionCard>
            </>
          )}

          {item.photos.length > 0 && (
            <>
              <div className="spacer-12" />
              <SectionCard title={`Fotos (${item.photos.length})`}>
                <div className="photo-strip">
                  {item.photos.map((photo) => (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => { if (photo.url?.trim()) setViewer({ url: photo.url, label: photo.filename }) }}
                      style={{ border: 'none', padding: 0, background: 'transparent', flexShrink: 0 }}
                    >
                      <ProtectedImage path={photo.url} alt={photo.filename} style={{ width: 120, height: 120, objectFit: 'cover', borderRadius: 8, display: 'block' }} />
                    </button>
                  ))}
                </div>
                <div className="spacer-8" />
                <div className="t-body-small muted">Toque em uma foto para ampliar.</div>
              </SectionCard>
            </>
          )}

          <div className="spacer-16" />
        </div>
      )}

      {viewer && (
        <div
          style={{ position: 'fixed', inset: 0, background: '#000', zIndex: 130, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={() => setViewer(null)}
        >
          <ProtectedViewerImage path={viewer.url} alt={viewer.label} />
          <button
            type="button"
            onClick={() => setViewer(null)}
            aria-label="Fechar"
            style={{
              position: 'absolute', top: 16, right: 16, width: 44, height: 44, borderRadius: '50%',
              border: 'none', background: 'rgba(0,0,0,0.6)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <Icon name="close" filled />
          </button>
        </div>
      )}
    </div>
  )
}

// ---------------- Nova ocorrência ----------------

interface StockOccurrenceDraftData {
  description: string
  storageLocation: string
  managerNotified: boolean
  productCodes: string[]
}

const MAX_AUDIO_BYTES = 25 * 1024 * 1024

interface RecordedAudio {
  blob: Blob
  name: string
  mimeType: string
  url: string
  duration: number
}

export function StockOccurrenceFormScreen({ session }: { session: Session }) {
  const { pop } = useNav()
  const [description, setDescription] = useState('')
  const [storageLocation, setStorageLocation] = useState('')
  const [managerNotified, setManagerNotified] = useState(false)
  const [productCodeInput, setProductCodeInput] = useState('')
  const [productCodes, setProductCodes] = useState<string[]>([])
  const [photos, setPhotos] = useState<UploadFile[]>([])
  const [audio, setAudio] = useState<RecordedAudio | null>(null)
  const [isRecording, setIsRecording] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [recordingError, setRecordingError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [draftRestoredAt, setDraftRestoredAt] = useState<number | null>(null)
  const [showCamera, setShowCamera] = useState(false)
  const draftWriter = useRef(new DraftWriter())
  const userId = session.userId
  const inited = useRef(false)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const secondsRef = useRef(0)
  const discardRef = useRef(false)

  const saveDraft = (next: Partial<StockOccurrenceDraftData> = {}) => {
    draftWriter.current.schedule(userId, 'stock_occurrence', {
      description, storageLocation, managerNotified, productCodes, ...next,
    })
  }

  useEffect(() => {
    if (inited.current) return
    inited.current = true
    const draft = readDraft<StockOccurrenceDraftData>(userId, 'stock_occurrence')
    if (draft) {
      const d = draft.payload
      setDescription(d.description ?? '')
      setStorageLocation(d.storageLocation ?? '')
      setManagerNotified(!!d.managerNotified)
      setProductCodes(Array.isArray(d.productCodes) ? d.productCodes : [])
      setDraftRestoredAt(draft.updatedAt)
    }
    return () => {
      // Libera gravação/recursos ao sair da tela.
      discardRef.current = true
      if (timerRef.current) clearInterval(timerRef.current)
      try { recorderRef.current?.state !== 'inactive' && recorderRef.current?.stop() } catch { /* ignore */ }
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!saved) return
    const t = window.setTimeout(() => pop(), 1200)
    return () => window.clearTimeout(t)
  }, [saved, pop])

  // --- Produtos ---
  const addProductCode = () => {
    const code = productCodeInput.trim()
    if (!code) return
    if (!productCodes.includes(code)) {
      const next = [...productCodes, code]
      setProductCodes(next)
      saveDraft({ productCodes: next })
    }
    setProductCodeInput('')
  }
  const removeProductCode = (code: string) => {
    const next = productCodes.filter((c) => c !== code)
    setProductCodes(next)
    saveDraft({ productCodes: next })
  }

  // --- Fotos ---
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
  const addCaptured = (file: UploadFile) => { setPhotos((prev) => [...prev, file]); setShowCamera(false) }
  const removePhoto = (index: number) => setPhotos((prev) => prev.filter((_, i) => i !== index))

  // --- Gravação de voz ---
  const startRecording = async () => {
    if (isRecording) return
    setRecordingError(null)
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        throw new Error('Este navegador não permite gravar áudio.')
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const { mimeType, ext } = pickAudioMimeType()
      const recorder = new MediaRecorder(stream, { mimeType })
      chunksRef.current = []
      discardRef.current = false
      recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunksRef.current.push(e.data) }
      recorder.onstop = () => {
        streamRef.current?.getTracks().forEach((t) => t.stop())
        streamRef.current = null
        recorderRef.current = null
        if (discardRef.current) return
        const blob = new Blob(chunksRef.current, { type: mimeType })
        chunksRef.current = []
        if (blob.size <= 0) { setRecordingError('Nenhum áudio foi gravado.'); return }
        if (blob.size > MAX_AUDIO_BYTES) { setRecordingError('O áudio passou do limite de 25 MB.'); return }
        setAudio((prev) => {
          if (prev) URL.revokeObjectURL(prev.url)
          return { blob, name: `ocorrencia_${Date.now()}.${ext}`, mimeType, url: URL.createObjectURL(blob), duration: secondsRef.current }
        })
      }
      recorder.onerror = () => {
        setRecordingError('A gravação falhou. Tente novamente.')
      }
      recorder.start(250)
      recorderRef.current = recorder
      setIsRecording(true)
      setRecordingSeconds(0)
      secondsRef.current = 0
      timerRef.current = setInterval(() => {
        secondsRef.current += 1
        setRecordingSeconds(secondsRef.current)
      }, 1000)
    } catch (e: any) {
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
      const name = e?.name
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setRecordingError('Permissão de microfone negada. Autorize o acesso ao microfone para gravar o relato.')
      } else {
        setRecordingError(`Não foi possível iniciar a gravação: ${e?.message ?? 'verifique o microfone'}`)
      }
    }
  }

  const stopRecording = () => {
    if (!isRecording) return
    setIsRecording(false)
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
    try { recorderRef.current?.stop() } catch { /* ignore */ }
  }

  const removeAudio = () => {
    if (isRecording) return
    setAudio((prev) => { if (prev) URL.revokeObjectURL(prev.url); return null })
    setRecordingSeconds(0)
    setRecordingError(null)
  }

  const submit = async () => {
    if (saving || saved || isRecording) return
    const text = description.trim()
    const location = storageLocation.trim()
    if (!text && !audio) { setError('Informe uma descrição ou grave um áudio.'); return }
    if (location.length > 255) { setError('O local físico deve ter no máximo 255 caracteres.'); return }
    setSaving(true)
    setError(null)
    const audioUpload: AudioUpload | null = audio ? { blob: audio.blob, name: audio.name, mimeType: audio.mimeType } : null
    const result = await stockOccurrenceRepository.create({
      description: text || null,
      audio: audioUpload,
      photos,
      productCodes,
      storageLocation: location || null,
      managerNotified,
    })
    if (result.ok) {
      if (audio) URL.revokeObjectURL(audio.url)
      setAudio(null)
      draftWriter.current.clear(userId, 'stock_occurrence')
      clearDraft(userId, 'stock_occurrence')
      setSaved(true)
    } else setError(result.message)
    setSaving(false)
  }

  return (
    <>
      <div className="screen-pad screen-col">
        {saved && (
          <>
            <div
              className="card primary-container"
              style={{ padding: 16, display: 'flex', alignItems: 'center', gap: 12 }}
            >
              <Icon name="check_circle" filled size={32} style={{ color: 'var(--primary)' }} />
              <div>
                <div className="t-title-medium bold" style={{ color: 'var(--on-primary-container)' }}>Ocorrência registrada!</div>
                <div className="t-body-medium" style={{ color: 'var(--on-primary-container)' }}>
                  O relatório foi enviado para a filial e o encarregado.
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

        <SectionCard title="1. Relato da ocorrência">
          <div className="t-body-small muted">Descreva o que aconteceu ou grave um áudio. Informe pelo menos um dos dois.</div>
          <div className="spacer-12" />
          <Field
            label="Descrição (opcional se houver áudio)"
            value={description}
            onChange={(v) => { setDescription(v); saveDraft({ description: v }) }}
            placeholder="Ex.: Palete molhado na câmara fria, caixa danificada no corredor 3..."
            multiline
            rows={3}
          />
          <div className="spacer-12" />

          {isRecording ? (
            <div
              className="card"
              style={{
                background: 'var(--error-container)', color: 'var(--on-error-container)', padding: '10px 12px',
                display: 'flex', alignItems: 'center', gap: 8, boxShadow: 'none',
              }}
            >
              <Icon name="fiber_manual_record" filled style={{ color: 'var(--error)' }} />
              <span className="t-body-medium semibold grow">Gravando {fmtDur(recordingSeconds)}</span>
              <button type="button" className="btn btn-outlined" onClick={stopRecording} style={{ minHeight: 36 }}>
                <Icon name="stop" filled />
                Parar
              </button>
            </div>
          ) : audio ? (
            <div className="card" style={{ background: 'var(--secondary-container)', color: 'var(--on-secondary-container)', padding: 12, boxShadow: 'none' }}>
              <div className="row" style={{ gap: 8 }}>
                <Icon name="mic" filled />
                <div className="grow">
                  <div className="t-body-medium semibold">Áudio gravado</div>
                  <div className="t-body-small">Duração {fmtDur(audio.duration)}</div>
                </div>
              </div>
              <div className="spacer-8" />
              <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div className="grow">
                  <AudioPlayerButton src={audio.url} label="Ouvir" />
                </div>
                <button type="button" className="btn btn-text" onClick={removeAudio}>Remover</button>
                <button type="button" className="btn btn-text" onClick={startRecording}>Regravar</button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn btn-outlined btn-full" onClick={startRecording}>
              <Icon name="mic" filled />
              Gravar áudio
            </button>
          )}

          {recordingError && (
            <>
              <div className="spacer-8" />
              <div className="t-body-small error-text">{recordingError}</div>
            </>
          )}
        </SectionCard>

        <div className="spacer-16" />

        <SectionCard title="2. Local e aviso">
          <Field
            label="Local físico (opcional)"
            value={storageLocation}
            onChange={(v) => { const n = v.slice(0, 255); setStorageLocation(n); saveDraft({ storageLocation: n }) }}
            placeholder="Ex.: Depósito, Câmara fria, Corredor 3"
          />
          <div className="spacer-12" />
          <div className="row">
            <div className="grow">
              <div className="t-body-medium semibold">Encarregado/gerente avisado?</div>
              <div className="t-body-small muted">Marque se a liderança já foi comunicada sobre a ocorrência.</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={managerNotified}
              onClick={() => { const next = !managerNotified; setManagerNotified(next); saveDraft({ managerNotified: next }) }}
              style={{
                width: 52, height: 32, borderRadius: 16, border: `2px solid ${managerNotified ? 'var(--primary)' : 'var(--outline)'}`,
                background: managerNotified ? 'var(--primary)' : 'var(--surface-variant)',
                display: 'flex', alignItems: 'center', padding: 2, justifyContent: managerNotified ? 'flex-end' : 'flex-start',
                flexShrink: 0,
              }}
            >
              <span style={{
                width: managerNotified ? 24 : 16, height: managerNotified ? 24 : 16, borderRadius: '50%',
                background: managerNotified ? 'var(--on-primary)' : 'var(--outline)', display: 'block',
              }} />
            </button>
          </div>
        </SectionCard>

        <div className="spacer-16" />

        <SectionCard title="3. Produtos (opcional)">
          <div className="t-body-small muted">Informe os códigos dos produtos envolvidos. Códigos ainda não cadastrados também são aceitos.</div>
          <div className="spacer-12" />
          <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
            <div className="grow">
              <Field
                label="Código do produto"
                value={productCodeInput}
                onChange={(v) => setProductCodeInput(v.slice(0, 30))}
                onEnter={addProductCode}
              />
            </div>
            <button type="button" className="btn btn-outlined" onClick={addProductCode} style={{ padding: '0 12px' }}>
              <Icon name="add" filled />
              Adicionar
            </button>
          </div>
          {productCodes.length > 0 && (
            <>
              <div className="spacer-8" />
              {productCodes.map((code) => (
                <div
                  key={code}
                  style={{
                    display: 'flex', alignItems: 'center', padding: '2px 2px 2px 12px', margin: '2px 0',
                    borderRadius: 8, background: 'color-mix(in srgb, var(--surface-variant) 50%, transparent)',
                  }}
                >
                  <span className="t-body-medium grow">Código {code}</span>
                  <button type="button" className="icon-btn error" onClick={() => removeProductCode(code)} aria-label={`Remover produto ${code}`}>
                    <Icon name="delete" filled size={20} />
                  </button>
                </div>
              ))}
            </>
          )}
        </SectionCard>

        <div className="spacer-16" />

        <SectionCard title="4. Fotos (opcional)">
          <div className="t-body-small muted">Tire ou anexe fotos da ocorrência para facilitar a análise.</div>
          <div className="spacer-8" />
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
                {photos.map((photo, index) => (
                  <div key={`${photo.name}-${index}`} className="photo-thumb">
                    <img src={URL.createObjectURL(photo.blob)} alt={photo.name} />
                    <button type="button" className="photo-remove" onClick={() => removePhoto(index)} aria-label="Remover foto">
                      <Icon name="close" />
                    </button>
                  </div>
                ))}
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
          text="Registrar ocorrência"
          onClick={submit}
          loading={saving}
          enabled={!saving && !isRecording}
        />
        <div className="spacer-32" />
      </div>

      {showCamera && (
        <CameraCapture onDismiss={() => setShowCamera(false)} onCaptured={addCaptured} />
      )}
    </>
  )
}
