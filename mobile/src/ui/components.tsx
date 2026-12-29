import { useEffect, useRef, useState, type ReactNode, type CSSProperties, type ImgHTMLAttributes } from 'react'
import { ProductInfo } from '../api/models'
import { formatNumber, prettyDate, prettyDateTime } from '../core/format'
import { API_BASE_URL } from '../config'
import { photoUrl, sessionManager, type Session } from '../session'

export function Icon({ name, filled, size, className, style }: {
  name: string; filled?: boolean; size?: number; className?: string; style?: CSSProperties
}) {
  return (
    <span
      className={`material-symbols-outlined${filled ? ' filled' : ''}${className ? ' ' + className : ''}`}
      style={{ fontSize: size ? `${size}px` : undefined, ...style }}
      aria-hidden="true"
    >
      {name}
    </span>
  )
}

export function Spinner({ small, white }: { small?: boolean; white?: boolean }) {
  return <span className={`spinner${small ? ' sm' : ''}${white ? ' white' : ''}`} />
}

export function PrimaryButton({ text, onClick, loading, enabled = true, style, block = true }: {
  text: string; onClick: () => void; loading?: boolean; enabled?: boolean; style?: CSSProperties; block?: boolean
}) {
  return (
    <button
      type="button"
      className={`btn btn-primary${block ? ' block' : ''}`}
      style={{ minHeight: 40, ...style }}
      onClick={onClick}
      disabled={!enabled || loading}
    >
      {loading ? <Spinner small white /> : text}
    </button>
  )
}

export function ErrorCard({ message, inline }: { message: string; inline?: boolean }) {
  return (
    <div className={`err-card${inline ? ' inline' : ''}`}>
      <Icon name="warning" filled />
      <span>{message}</span>
    </div>
  )
}

export function InfoCard({ message, inline }: { message: string; inline?: boolean }) {
  return (
    <div className={`info-card${inline ? ' inline' : ''}`} style={inline ? { borderRadius: 8, padding: 12 } : undefined}>
      <Icon name="restore" filled />
      <span>{message}</span>
    </div>
  )
}

export function DraftRestoredBanner({ updatedAt }: { updatedAt: number }) {
  return <InfoCard message={`Rascunho recuperado de ${prettyDateTime(updatedAt)}. Confira antes de salvar.`} />
}

export function EmptyState({ icon, title, subtitle }: { icon: string; title: string; subtitle?: string }) {
  return (
    <div className="empty-state">
      <Icon name={icon} />
      <div className="t-title-medium">{title}</div>
      {subtitle && <div className="t-body-medium">{subtitle}</div>}
    </div>
  )
}

export function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="info-row">
      <div className="info-label">{label}</div>
      <div className="info-value">{value}</div>
    </div>
  )
}

export function SectionCard({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="card pad">
      {title && <div className="t-title-medium primary-text" style={{ marginBottom: 8 }}>{title}</div>}
      {children}
    </div>
  )
}

export function RefreshRow({ onRefresh, refreshing, subtitle }: {
  onRefresh: () => void; refreshing: boolean; subtitle: string
}) {
  return (
    <div className="row" style={{ padding: '4px 16px', width: '100%' }}>
      <div className="t-label-medium muted grow">{subtitle}</div>
      <button type="button" className="icon-btn primary" onClick={onRefresh} disabled={refreshing} aria-label="Atualizar">
        {refreshing ? <Spinner small /> : <Icon name="refresh" filled />}
      </button>
    </div>
  )
}

// ---------------- Campos ----------------

export function Field({
  label, value, onChange, placeholder, type = 'text', inputMode, multiline, readOnly, trailing,
  maxLength, onEnter, autoFocus, name, autoComplete, disabled, rows, style,
}: {
  label: string
  value: string
  onChange?: (v: string) => void
  placeholder?: string
  type?: string
  inputMode?: 'text' | 'numeric' | 'decimal' | 'tel' | 'email' | 'search' | 'url'
  multiline?: boolean
  readOnly?: boolean
  trailing?: ReactNode
  maxLength?: number
  onEnter?: () => void
  autoFocus?: boolean
  name?: string
  autoComplete?: string
  disabled?: boolean
  rows?: number
  style?: CSSProperties
}) {
  return (
    <div className="field-wrap" style={style}>
      <div className={`field${multiline ? ' textarea' : ''}${readOnly ? ' readonly' : ''}`}>
        <span className="field-label">{label}</span>
        {multiline ? (
          <textarea
            value={value}
            onChange={(e) => onChange?.(e.target.value)}
            placeholder={placeholder}
            rows={rows ?? 3}
            maxLength={maxLength}
            readOnly={readOnly}
            disabled={disabled}
            name={name}
            autoFocus={autoFocus}
          />
        ) : (
          <input
            value={value}
            onChange={(e) => onChange?.(e.target.value)}
            placeholder={placeholder}
            type={type}
            inputMode={inputMode}
            maxLength={maxLength}
            readOnly={readOnly}
            disabled={disabled}
            name={name}
            autoComplete={autoComplete}
            autoFocus={autoFocus}
            enterKeyHint={onEnter ? 'search' : undefined}
            onKeyDown={(e) => { if (e.key === 'Enter' && onEnter) { e.preventDefault(); onEnter() } }}
          />
        )}
        {trailing && <div className="field-trailing">{trailing}</div>}
      </div>
    </div>
  )
}

export function DateField({ label, value, onValueChange, readOnly }: {
  label: string; value: string; onValueChange: (iso: string) => void; readOnly?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const open = () => {
    if (readOnly) return
    const el = inputRef.current
    if (!el) return
    try {
      if (typeof (el as any).showPicker === 'function') (el as any).showPicker()
      else el.click()
    } catch {
      el.click()
    }
  }
  return (
    <div className="field-wrap" style={{ position: 'relative' }}>
      <div className={`field readonly${readOnly ? '' : ''}`} onClick={open}>
        <span className="field-label">{label}</span>
        <input
          value={value ? prettyDate(value) : ''}
          placeholder="dd/mm/aaaa"
          readOnly
          tabIndex={-1}
          style={{ pointerEvents: 'none' }}
        />
        <div className="field-trailing">
          <span className="icon-btn primary" aria-hidden="true"><Icon name="calendar_month" filled /></span>
        </div>
      </div>
      {!readOnly && (
        <input
          ref={inputRef}
          type="date"
          value={value || ''}
          onChange={(e) => onValueChange(e.target.value)}
          aria-label={label}
          style={{
            position: 'absolute', inset: 0, width: '100%', height: '100%',
            opacity: 0, border: 'none', padding: 0, cursor: 'pointer',
          }}
        />
      )}
    </div>
  )
}

export function DropdownField({ label, selectedKey, options, onKeyChange, placeholder = 'Selecione' }: {
  label: string
  selectedKey: string | null | undefined
  options: { key: string; label: string }[]
  onKeyChange: (key: string) => void
  placeholder?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const selectedLabel = options.find((o) => o.key === selectedKey)?.label ?? placeholder

  useEffect(() => {
    if (!open) return
    const onDoc = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDoc)
    return () => document.removeEventListener('pointerdown', onDoc)
  }, [open])

  const rect = ref.current?.getBoundingClientRect()
  const openUp = rect ? rect.bottom + 340 > window.innerHeight && rect.top > 340 : false

  return (
    <div className="menu-anchor" ref={ref}>
      <div className="field readonly" onClick={() => setOpen((v) => !v)}>
        <span className="field-label">{label}</span>
        <input value={selectedLabel} readOnly tabIndex={-1} style={{ pointerEvents: 'none' }} />
        <div className="field-trailing">
          <span className="icon-btn primary" aria-hidden="true"><Icon name="keyboard_arrow_down" filled /></span>
        </div>
      </div>
      {open && (
        <div className={`menu${openUp ? ' up' : ''}`} role="listbox">
          {options.map((opt) => (
            <button
              type="button"
              key={opt.key}
              className="menu-item"
              role="option"
              aria-selected={opt.key === selectedKey}
              onClick={() => { onKeyChange(opt.key); setOpen(false) }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function Dialog({ children, onDismiss, style }: { children: ReactNode; onDismiss?: () => void; style?: CSSProperties }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onDismiss?.() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onDismiss])
  return (
    <div className="dialog-overlay" onClick={(e) => { if (e.target === e.currentTarget) onDismiss?.() }}>
      <div className="dialog" style={style}>{children}</div>
    </div>
  )
}

export function AlertDialog({ title, message, confirmText = 'OK', dismissText, onConfirm, onDismiss, confirmDanger }: {
  title: string
  message?: ReactNode
  confirmText?: string
  dismissText?: string
  onConfirm: () => void
  onDismiss: () => void
  confirmDanger?: boolean
}) {
  return (
    <Dialog onDismiss={onDismiss}>
      <h2 className="dialog-title">{title}</h2>
      {message && <div className="dialog-text" style={{ color: 'var(--on-surface)' }}>{message}</div>}
      <div className="dialog-actions">
        {dismissText && <button type="button" className="btn btn-text neutral" onClick={onDismiss}>{dismissText}</button>}
        <button
          type="button"
          className={`btn btn-text${confirmDanger ? ' danger' : ''}`}
          onClick={() => { onConfirm(); }}
        >
          {confirmText}
        </button>
      </div>
    </Dialog>
  )
}

export function ConfirmDeleteDialog({ title, message, onConfirm, onDismiss }: {
  title: string; message: string; onConfirm: () => void; onDismiss: () => void
}) {
  return (
    <Dialog onDismiss={onDismiss}>
      <h2 className="dialog-title">{title}</h2>
      <div className="dialog-text">{message}</div>
      <div className="dialog-actions">
        <button type="button" className="btn btn-text neutral" onClick={onDismiss}>Cancelar</button>
        <button type="button" className="btn btn-text danger" onClick={() => { onConfirm(); onDismiss() }}>Excluir</button>
      </div>
    </Dialog>
  )
}

// ---------------- Código do produto ----------------

export type ProductCodeMode = 'CODE' | 'BARCODE'

export function ProductCodeField({
  code, onCodeChange, product, lookupError, lookingUp, onLookup, onScan,
  label = 'Código do produto', mode, onModeChange,
}: {
  code: string
  onCodeChange: (v: string) => void
  product: ProductInfo | null
  lookupError: string | null
  lookingUp: boolean
  onLookup: (code: string) => void
  onScan: () => void
  label?: string
  mode?: ProductCodeMode
  onModeChange?: (m: ProductCodeMode) => void
}) {
  return (
    <div className="screen-col">
      {mode && onModeChange && (
        <>
          <div className="segmented">
            <button type="button" className={mode === 'CODE' ? 'selected' : ''} onClick={() => onModeChange('CODE')}>Código</button>
            <button type="button" className={mode === 'BARCODE' ? 'selected' : ''} onClick={() => onModeChange('BARCODE')}>Código de barras</button>
          </div>
          <div className="spacer-8" />
        </>
      )}
      <Field
        label={label}
        value={code}
        onChange={onCodeChange}
        placeholder="Digite o código"
        inputMode="numeric"
        onEnter={() => { if (code.trim()) onLookup(code) }}
        trailing={
          <>
            <button type="button" className="icon-btn primary" onClick={onScan} aria-label="Escanear código de barras">
              <Icon name="qr_code_scanner" filled />
            </button>
            <button type="button" className="icon-btn primary" onClick={() => { if (code.trim()) onLookup(code) }} aria-label="Buscar produto">
              <Icon name="search" filled />
            </button>
          </>
        }
      />
      {lookingUp && (
        <>
          <div className="spacer-8" />
          <div className="row" style={{ gap: 8 }}>
            <Spinner small />
            <span className="t-body-small muted">Consultando produto...</span>
          </div>
        </>
      )}
      {lookupError && (
        <>
          <div className="spacer-8" />
          <span className="t-body-small error-text">{lookupError}</span>
        </>
      )}
      {product && (
        <>
          <div className="spacer-8" />
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px',
            borderRadius: 12, background: 'var(--secondary-container)', color: 'var(--on-secondary-container)',
          }}>
            <Icon name="inventory_2" filled />
            <div className="grow">
              <div className="t-body-medium">{product.name ?? product.code ?? 'Produto'}</div>
              {(() => {
                const parts: string[] = []
                if (product.code) parts.push(`Código ${product.code}`)
                const firstBarcode = product.barcodes[0]?.code
                if (firstBarcode) parts.push(`EAN ${firstBarcode}`)
                const secondary = parts.join(' • ')
                return secondary ? <div className="t-label-small">{secondary}</div> : null
              })()}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export function ProductResultCard({ product, highlightBranch, localName }: {
  product: ProductInfo
  highlightBranch?: number | null
  localName: (id: number) => string
}) {
  return (
    <div className="card primary-container pad">
      <div className="row" style={{ gap: 8 }}>
        <Icon name="inventory_2" filled />
        <span className="t-title-large">{product.name ?? 'Produto'}</span>
      </div>
      {product.code && (
        <>
          <div className="spacer-8" />
          <div className="row" style={{ alignItems: 'center', gap: 4 }}>
            <Icon name="inventory_2" filled />
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span className="t-label-small">Código</span>
              <span className="t-title-medium">{product.code}</span>
            </div>
          </div>
        </>
      )}
      {product.price != null && (
        <>
          <div className="spacer-8" />
          <div className="row" style={{ gap: 6 }}>
            <Icon name="attach_money" filled />
            <span className="t-body-large">Custo: R$ {product.price}</span>
          </div>
        </>
      )}
      {product.lastVerification != null && (
        <>
          <div className="spacer-4" />
          <span className="t-label-small">Última verificação: {product.lastVerification}</span>
        </>
      )}
      {product.stocks.length > 0 && (
        <>
          <div className="spacer-12" />
          <div className="card pad" style={{ background: 'var(--surface)', padding: 12 }}>
            <div className="t-title-small primary-text">Estoque por filial</div>
            <div className="spacer-8" />
            {product.stocks.map((stock, idx) => {
              const hi = stock.branchCode === highlightBranch
              return (
                <div key={`${stock.branchCode}-${idx}`} style={{ marginBottom: 4 }}>
                  <div className="row">
                    <span
                      className={`t-body-medium grow${hi ? ' bold primary-text' : ''}`}
                      style={{ fontWeight: hi ? 700 : 400 }}
                    >
                      {localName(stock.branchCode)}
                    </span>
                    <span
                      className="t-title-medium"
                      style={{ fontWeight: hi ? 700 : 600, color: hi ? 'var(--primary)' : 'var(--on-surface)' }}
                    >
                      {formatNumber(stock.quantity)}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
      {product.barcodes.length > 0 && (
        <>
          <div className="spacer-12" />
          <div className="card pad" style={{ background: 'var(--surface)', padding: 12 }}>
            <div className="t-title-small primary-text">Códigos de barras</div>
            <div className="spacer-8" />
            {product.barcodes.map((b, idx) => (
              <div key={idx} style={{ marginBottom: 4 }}>
                <div className="row" style={{ gap: 8 }}>
                  <Icon name="qr_code" filled />
                  <span className="t-body-medium">{b.code + (b.unit ? ` (${b.unit})` : '')}</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// ---------------- Arquivos protegidos (/uploads exige Bearer) ----------------

function resolveMediaUrl(pathOrUrl: string): string {
  const raw = pathOrUrl.trim()
  if (!raw) return ''
  if (/^(https?:|blob:|data:)/i.test(raw)) return raw
  return API_BASE_URL.replace(/\/+$/, '') + '/' + raw.replace(/^\/+/, '')
}

export async function fetchProtectedBlob(pathOrUrl: string): Promise<Blob> {
  const url = resolveMediaUrl(pathOrUrl)
  if (!url) throw new Error('Arquivo inválido')
  const token = sessionManager.session?.token
  const response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    cache: 'no-store',
  })
  if (response.status === 401) sessionManager.logout(false)
  if (!response.ok) throw new Error(`Falha ao carregar arquivo (${response.status})`)
  return response.blob()
}

export async function fetchProtectedObjectUrl(pathOrUrl: string): Promise<string> {
  const blob = await fetchProtectedBlob(pathOrUrl)
  return URL.createObjectURL(blob)
}

/** Devolve um blob: autenticado para o caminho informado; blob:/data: locais passam direto. */
export function useProtectedUrl(path?: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    let objectUrl: string | null = null
    const raw = path?.trim()
    if (!raw) { setUrl(null); return }
    if (/^(blob:|data:)/i.test(raw)) { setUrl(raw); return }
    setUrl(null)
    fetchProtectedObjectUrl(raw)
      .then((created) => {
        if (active) { objectUrl = created; setUrl(created) }
        else URL.revokeObjectURL(created)
      })
      .catch(() => { if (active) setUrl(null) })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [path])

  return url
}

export function ProtectedImage({ path, fallback, alt = '', ...rest }: Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  path?: string | null
  fallback?: string
}) {
  const url = useProtectedUrl(path)
  const src = url ?? fallback ?? ''
  if (!src) return null
  return <img {...rest} src={src} alt={alt} />
}

export function AudioPlayerButton({ src, label = 'Ouvir áudio' }: { src: string; label?: string }) {
  const audioSrc = useProtectedUrl(src)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'playing'>('idle')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      audioRef.current?.pause()
      audioRef.current = null
      setState('idle')
    }
  }, [audioSrc])

  const stop = () => {
    const a = audioRef.current
    if (a) { a.pause(); a.currentTime = 0 }
    audioRef.current = null
    setState('idle')
  }

  const toggle = () => {
    if (state !== 'idle') { stop(); return }
    if (!audioSrc) { setError('Não foi possível carregar o áudio.'); return }
    setError(null)
    setState('loading')
    try {
      const a = new Audio(audioSrc)
      audioRef.current = a
      a.addEventListener('canplaythrough', () => { setState('playing'); a.play().catch(() => { setError('Falha ao reproduzir o áudio.'); stop() }) }, { once: true })
      a.addEventListener('ended', () => { setState('idle'); audioRef.current = null })
      a.addEventListener('error', () => { setError('Não foi possível abrir o áudio.'); stop() })
      a.load()
    } catch (e: any) {
      setError(`Não foi possível abrir o áudio: ${e?.message ?? 'tente novamente'}`)
      stop()
    }
  }

  return (
    <div className="audio-player">
      <button type="button" className="btn btn-outlined" onClick={toggle}>
        <Icon name={state === 'idle' ? 'play_arrow' : 'stop'} filled />
        {state === 'loading' ? 'Carregando...' : state === 'playing' ? 'Parar áudio' : label}
      </button>
      {error && <span className="t-body-small error-text" style={{ marginTop: 4 }}>{error}</span>}
    </div>
  )
}

export function ProfileAvatar({ session, size = 40 }: { session: Session; size?: number }) {
  const [failed, setFailed] = useState(false)
  const url = useProtectedUrl(photoUrl(session))
  useEffect(() => setFailed(false), [url])
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', overflow: 'hidden', flexShrink: 0,
      background: 'var(--surface-variant)', color: 'var(--on-surface-variant)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      {url && !failed ? (
        <img src={url} alt="Foto de perfil" onError={() => setFailed(true)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        <Icon name="person" filled size={Math.round(size * 0.6)} />
      )}
    </div>
  )
}

export function fullPhotoUrl(url?: string | null): string {
  if (!url) return ''
  return resolveMediaUrl(url)
}
