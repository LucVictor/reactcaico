import { useEffect, useState } from 'react'
import { warningRepository } from '../api/repositories'
import type { WarningItem } from '../api/models'
import { Dialog, Icon, Spinner } from './components'

export default function WarningBar() {
  const [warnings, setWarnings] = useState<WarningItem[]>([])
  const [current, setCurrent] = useState<WarningItem | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [marking, setMarking] = useState(false)

  const load = async () => {
    const result = await warningRepository.list()
    if (!result.ok) return
    const unread = result.data.filter((w) => !w.read)
    setWarnings(unread)
    setCurrent(unread[0] ?? null)
  }

  useEffect(() => {
    void load()
  }, [])

  const markRead = async () => {
    if (!current || marking) return
    setMarking(true)
    const result = await warningRepository.markRead(current.id)
    setMarking(false)
    if (!result.ok) return
    setDialogOpen(false)
    const remaining = warnings.filter((w) => w.id !== current.id)
    setWarnings(remaining)
    setCurrent(remaining[0] ?? null)
  }

  if (!current) return null

  return (
    <>
      <div
        className="row"
        style={{
          gap: 8, padding: '8px 12px', background: 'var(--warning-amber-container)',
          color: 'var(--on-surface)', flexShrink: 0, borderBottom: '1px solid var(--outline-variant)',
        }}
      >
        <Icon name="campaign" filled style={{ color: 'var(--warning-amber)' }} />
        <button
          type="button"
          onClick={() => setDialogOpen(true)}
          style={{
            border: 'none', background: 'transparent', padding: 0, textAlign: 'left',
            color: 'inherit', flex: 1, minWidth: 0,
          }}
        >
          <div className="t-body-small semibold" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {current.title?.trim() || 'Aviso'}
          </div>
          <div
            className="t-body-small muted"
            style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
          >
            {current.message}
          </div>
        </button>
        <button type="button" className="btn btn-text" onClick={markRead} disabled={marking} style={{ padding: '0 8px' }}>
          {marking ? <Spinner small /> : 'OK'}
        </button>
      </div>

      {dialogOpen && (
        <Dialog onDismiss={() => { if (!marking) setDialogOpen(false) }}>
          <h2 className="dialog-title">{current.title?.trim() || 'Aviso'}</h2>
          <div className="t-body-medium pre-wrap" style={{ color: 'var(--on-surface)' }}>{current.message}</div>
          <div className="dialog-actions">
            <button type="button" className="btn btn-primary" onClick={markRead} disabled={marking}>
              {marking ? <Spinner small white /> : 'OK, entendi'}
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}
