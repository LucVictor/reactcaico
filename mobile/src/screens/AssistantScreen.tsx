import { useEffect, useRef, useState } from 'react'
import { assistantRepository } from '../api/repositories'
import type { AssistantTip, AssistantTipsResponse } from '../api/models'
import { prettyDateTimeIso } from '../core/format'
import {
  EmptyState, ErrorCard, Field, InfoRow, PrimaryButton, RefreshRow, SectionCard, Spinner,
} from '../ui/components'

type ChatEntry = { role: 'user' | 'assistant'; content: string; toolsUsed?: string[] }

function priorityMeta(priority: string): { label: string; cls: string } {
  const p = priority.toLowerCase()
  if (p === 'alta' || p === 'critica' || p === 'crítica' || p === 'high') return { label: 'Alta', cls: 'red' }
  if (p === 'media' || p === 'média' || p === 'medium') return { label: 'Média', cls: 'amber' }
  return { label: 'Baixa', cls: 'blue' }
}

function TipCard({ tip }: { tip: AssistantTip }) {
  const meta = priorityMeta(tip.prioridade)
  return (
    <div className="card pad" style={{ marginBottom: 10 }}>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <span className={`chip ${meta.cls}`}>{meta.label}</span>
        {tip.categoria?.trim() && <span className="chip gray">{tip.categoria}</span>}
      </div>
      <div className="spacer-8" />
      <div className="t-title-small bold">{tip.titulo}</div>
      <div className="spacer-4" />
      <div className="t-body-medium muted pre-wrap">{tip.mensagem}</div>
    </div>
  )
}

export default function AssistantScreen() {
  const [tab, setTab] = useState<'tips' | 'chat'>('tips')
  const [tipsLoading, setTipsLoading] = useState(false)
  const [tipsError, setTipsError] = useState<string | null>(null)
  const [tips, setTips] = useState<AssistantTipsResponse | null>(null)

  const [history, setHistory] = useState<ChatEntry[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)
  const inited = useRef(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  const loadTips = async () => {
    setTipsLoading(true)
    setTipsError(null)
    const result = await assistantRepository.tips()
    if (result.ok) setTips(result.data)
    else setTipsError(result.message)
    setTipsLoading(false)
  }

  useEffect(() => {
    if (inited.current) return
    inited.current = true
    void loadTips()
  }, [])

  useEffect(() => {
    if (tab === 'chat' && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [history, tab, sending])

  const send = async () => {
    const text = input.trim()
    if (!text || sending) return
    setChatError(null)
    const previousHistory = history
      .filter((h) => h.content.trim())
      .map((h) => ({ role: h.role, content: h.content }))
    const userEntry: ChatEntry = { role: 'user', content: text }
    setHistory((prev) => [...prev, userEntry])
    setInput('')
    setSending(true)
    const result = await assistantRepository.chat(text, previousHistory)
    setSending(false)
    if (result.ok) {
      setHistory((prev) => [...prev, {
        role: 'assistant',
        content: result.data.reply || 'O assistente não retornou resposta.',
        toolsUsed: result.data.toolsUsed,
      }])
    } else {
      setChatError(result.message)
      setHistory((prev) => [...prev, { role: 'assistant', content: 'Não foi possível responder agora. Tente novamente.' }])
    }
  }

  return (
    <div className="screen-col" style={{ minHeight: 0 }}>
      <div style={{ padding: '8px 16px 0' }}>
        <div className="segmented">
          <button type="button" className={tab === 'tips' ? 'selected' : ''} onClick={() => setTab('tips')}>Dicas</button>
          <button type="button" className={tab === 'chat' ? 'selected' : ''} onClick={() => setTab('chat')}>Chat</button>
        </div>
      </div>
      <div className="spacer-12" />

      {tab === 'tips' ? (
        <div className="screen-col">
          <RefreshRow
            onRefresh={loadTips}
            refreshing={tipsLoading}
            subtitle={tips?.dicas ? `Assistente de estoque • ${tips.dicas.length} dica(s)` : 'Assistente de estoque'}
          />
          {tipsError ? (
            <div style={{ padding: '0 16px' }}>
              <ErrorCard message={tipsError} />
              <div className="spacer-12" />
              <PrimaryButton text="Tentar novamente" onClick={loadTips} />
            </div>
          ) : tipsLoading && !tips ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Spinner /></div>
          ) : !tips || tips.dicas.length === 0 ? (
            <EmptyState
              icon="tips_and_updates"
              title="Sem dicas no momento"
              subtitle="Quando houver algo importante na sua filial, as dicas aparecerão aqui."
            />
          ) : (
            <div style={{ padding: '0 16px' }}>
              <SectionCard>
                <InfoRow label="Gerado em" value={tips.geradoEm ? prettyDateTimeIso(tips.geradoEm) : '-'} />
                {tips.filial !== null && (
                  <>
                    <div className="spacer-4" />
                    <InfoRow label="Filial" value={String(tips.filial)} />
                  </>
                )}
              </SectionCard>
              <div className="spacer-12" />
              {tips.dicas.map((tip) => <TipCard key={tip.id || `${tip.titulo}-${tip.categoria}`} tip={tip} />)}
              <div className="spacer-16" />
            </div>
          )}
        </div>
      ) : (
        <div className="screen-pad" style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
          <div
            ref={scrollRef}
            style={{
              flex: 1, minHeight: 220, maxHeight: '52dvh', overflowY: 'auto',
              display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 8,
            }}
          >
            {history.length === 0 ? (
              <div className="card pad" style={{ background: 'var(--surface-container)', boxShadow: 'none' }}>
                <div className="t-body-medium muted">
                  Pergunte ao assistente sobre estoque, avarias, vencimentos, conferências e tarefas da sua filial.
                </div>
              </div>
            ) : history.map((entry, index) => (
              <div
                key={`${entry.role}-${index}`}
                style={{
                  alignSelf: entry.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '88%',
                }}
              >
                <div
                  className="t-body-medium pre-wrap"
                  style={{
                    padding: '10px 12px',
                    borderRadius: 14,
                    background: entry.role === 'user' ? 'var(--primary)' : 'var(--surface-variant)',
                    color: entry.role === 'user' ? 'var(--on-primary)' : 'var(--on-surface)',
                  }}
                >
                  {entry.content}
                </div>
                {entry.toolsUsed && entry.toolsUsed.length > 0 && (
                  <>
                    <div className="spacer-4" />
                    <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
                      {entry.toolsUsed.map((tool) => <span key={tool} className="chip gray">{tool}</span>)}
                    </div>
                  </>
                )}
              </div>
            ))}
            {sending && (
              <div className="row" style={{ gap: 8 }}>
                <Spinner small />
                <span className="t-body-small muted">Analisando dados...</span>
              </div>
            )}
          </div>

          {chatError && <ErrorCard message={chatError} inline />}
          <div className="spacer-8" />
          <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
            <div className="grow">
              <Field
                label="Mensagem"
                value={input}
                onChange={setInput}
                placeholder="Ex.: Quais produtos vencem nos próximos dias?"
                onEnter={send}
                disabled={sending}
              />
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={send}
              disabled={sending || !input.trim()}
              style={{ padding: '0 14px', minHeight: 56 }}
            >
              <span className="material-symbols-outlined filled" aria-hidden="true">send</span>
            </button>
          </div>
          <div className="spacer-16" />
        </div>
      )}
    </div>
  )
}
