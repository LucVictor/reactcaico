import { useEffect, useRef, useState } from 'react'
import { messageRepository } from '../api/repositories'
import type { MailboxMessage } from '../api/models'
import { prettyDateTimeIso } from '../core/format'
import { Dialog, EmptyState, ErrorCard, InfoCard, RefreshRow, Spinner } from '../ui/components'

type Filter = 'all' | 'unread' | 'read'

export default function MailboxScreen() {
  const [messages, setMessages] = useState<MailboxMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [selected, setSelected] = useState<MailboxMessage | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const inited = useRef(false)

  const load = async () => {
    setLoading(true)
    setError(null)
    const result = await messageRepository.mailbox()
    if (result.ok) {
      const sorted = [...result.data].sort((a, b) => {
        const da = new Date(a.timestamp || 0).getTime()
        const db = new Date(b.timestamp || 0).getTime()
        return db - da
      })
      setMessages(sorted)
    } else {
      setError(result.message)
    }
    setLoading(false)
  }

  useEffect(() => {
    if (inited.current) return
    inited.current = true
    void load()
  }, [])

  const visible = messages.filter((m) => {
    if (filter === 'unread') return !m.read
    if (filter === 'read') return m.read
    return true
  })

  const markRead = async (id: number) => {
    const result = await messageRepository.update(id, { read: true })
    if (result.ok) {
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, read: true } : m)))
    }
  }

  const openMessage = (message: MailboxMessage) => {
    setSelected(message)
    setActionError(null)
    if (!message.read) void markRead(message.id)
  }

  const confirmOk = async () => {
    if (!selected || confirming) return
    setConfirming(true)
    setActionError(null)
    const patch: { ok_: boolean; read?: boolean } = { ok_: true }
    if (!selected.read) patch.read = true
    const result = await messageRepository.update(selected.id, patch)
    setConfirming(false)
    if (!result.ok) { setActionError(result.message); return }
    const updated = { ...selected, ok: true, read: true }
    setMessages((prev) => prev.map((m) => (m.id === selected.id ? updated : m)))
    setSelected(updated)
  }

  return (
    <div className="screen-col">
      <RefreshRow onRefresh={load} refreshing={loading} subtitle={`Mensagens • ${visible.length} de ${messages.length}`} />

      <div style={{ padding: '0 16px' }}>
        <div className="segmented">
          {([['all', 'Todas'], ['unread', 'Não lidas'], ['read', 'Lidas']] as [Filter, string][]).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={filter === key ? 'selected' : ''}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="spacer-12" />

      {error ? (
        <div style={{ padding: '0 16px' }}>
          <ErrorCard message={error} />
        </div>
      ) : loading && messages.length === 0 ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Spinner /></div>
      ) : visible.length === 0 ? (
        <EmptyState icon="mail" title="Nenhuma mensagem" subtitle="Não há mensagens para este filtro." />
      ) : (
        <div style={{ padding: '0 16px' }}>
          {visible.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => openMessage(m)}
              className="card"
              style={{
                display: 'block', width: '100%', textAlign: 'left', padding: 14, marginBottom: 10,
                border: 'none', color: 'inherit', borderLeft: m.read ? '4px solid transparent' : '4px solid var(--primary)',
              }}
            >
              <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                <div className="grow">
                  <div className="t-title-small semibold">{m.title}</div>
                  <div className="spacer-4" />
                  <div className="t-label-small muted">{m.timestamp ? prettyDateTimeIso(m.timestamp) : 'Sem data'}</div>
                </div>
                {!m.ok && <span className="chip amber">Pendente de ciência</span>}
              </div>
              <div className="spacer-8" />
              <div
                className="t-body-small muted"
                style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
              >
                {m.message}
              </div>
              {!m.read && <div className="t-label-small primary-text semibold" style={{ marginTop: 6 }}>Não lida</div>}
            </button>
          ))}
          <div className="spacer-16" />
        </div>
      )}

      {selected && (
        <Dialog onDismiss={() => setSelected(null)}>
          <h2 className="dialog-title">{selected.title}</h2>
          <div className="t-label-small muted" style={{ marginBottom: 12 }}>
            {selected.timestamp ? prettyDateTimeIso(selected.timestamp) : 'Sem data'}
          </div>
          <div className="t-body-medium pre-wrap" style={{ color: 'var(--on-surface)' }}>{selected.message}</div>
          <div className="spacer-12" />
          {selected.ok ? (
            <InfoCard message="Você já confirmou ciência desta mensagem." inline />
          ) : actionError ? (
            <ErrorCard message={actionError} inline />
          ) : null}
          <div className="dialog-actions">
            {!selected.ok && (
              <button type="button" className="btn btn-primary" onClick={confirmOk} disabled={confirming}>
                {confirming ? <Spinner small white /> : 'OK - estou ciente'}
              </button>
            )}
            <button type="button" className="btn btn-text neutral" onClick={() => setSelected(null)}>Fechar</button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
