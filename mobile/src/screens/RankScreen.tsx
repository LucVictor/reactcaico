import { useEffect, useRef, useState } from 'react'
import { rankRepository } from '../api/repositories'
import type { RankAnonymousItem, RankBoostUser, RankPoint } from '../api/models'
import type { Session } from '../session'
import {
  DropdownField, EmptyState, ErrorCard, InfoCard, PrimaryButton, RefreshRow, SectionCard, Spinner,
} from '../ui/components'
import { currentMonthIso, monthsOfYearUntilNow, prettyDateTimeIso } from '../core/format'

const MONTH_NAMES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

function monthOptions(): { key: string; label: string }[] {
  return monthsOfYearUntilNow().map((key) => {
    const [year, month] = key.split('-')
    return { key, label: `${MONTH_NAMES[Number(month) - 1] ?? month} de ${year}` }
  })
}

function points(value: number): string {
  return (Number(value) || 0).toFixed(1)
}

function multiplier(point: RankPoint): number {
  return (1 + (Number(point.boost) || 0) / 100) * (1 + (Number(point.streakBoost) || 0) / 100)
}

type Tab = 'points' | 'boost' | 'anonymous'

export default function RankScreen({ session, localName }: {
  session: Session
  localName: (id: number) => string
}) {
  const [tab, setTab] = useState<Tab>('points')
  const [month, setMonth] = useState(currentMonthIso())

  const [pointsLoading, setPointsLoading] = useState(false)
  const [pointsError, setPointsError] = useState<string | null>(null)
  const [pointList, setPointList] = useState<RankPoint[]>([])

  const [boostLoading, setBoostLoading] = useState(false)
  const [boostError, setBoostError] = useState<string | null>(null)
  const [boosts, setBoosts] = useState<RankBoostUser[]>([])

  const [anonLoading, setAnonLoading] = useState(false)
  const [anonError, setAnonError] = useState<string | null>(null)
  const [anonList, setAnonList] = useState<RankAnonymousItem[]>([])

  const inited = useRef(false)

  const loadPoints = async (targetMonth = month) => {
    setPointsLoading(true)
    setPointsError(null)
    const result = await rankRepository.points(targetMonth)
    if (result.ok) setPointList(result.data)
    else { setPointList([]); setPointsError(result.message) }
    setPointsLoading(false)
  }

  const loadBoost = async () => {
    setBoostLoading(true)
    setBoostError(null)
    const result = await rankRepository.boost(session.local > 0 ? session.local : null)
    if (result.ok) {
      const sorted = [...result.data].sort((a, b) => b.multiplicadorAtual - a.multiplicadorAtual)
      setBoosts(sorted)
    } else {
      setBoosts([])
      setBoostError(result.message)
    }
    setBoostLoading(false)
  }

  const loadAnonymous = async (targetMonth = month) => {
    setAnonLoading(true)
    setAnonError(null)
    const result = await rankRepository.anonymous(targetMonth)
    if (result.ok) setAnonList([...result.data].sort((a, b) => a.posicao - b.posicao))
    else { setAnonList([]); setAnonError(result.message) }
    setAnonLoading(false)
  }

  const loadActive = () => {
    if (tab === 'points') void loadPoints()
    else if (tab === 'boost') void loadBoost()
    else void loadAnonymous()
  }

  useEffect(() => {
    if (inited.current) return
    inited.current = true
    void loadPoints()
  }, [])

  useEffect(() => {
    if (tab === 'boost') void loadBoost()
    else if (tab === 'anonymous') void loadAnonymous()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  const totalMonth = pointList.reduce((sum, p) => sum + (Number(p.value) || 0), 0)
  const myBoost = boosts.find((b) => b.userId === session.userId) ?? null

  return (
    <div className="screen-col">
      <RefreshRow
        onRefresh={loadActive}
        refreshing={pointsLoading || boostLoading || anonLoading}
        subtitle={tab === 'points' ? 'Seus pontos no mês' : tab === 'boost' ? 'Multiplicadores ativos' : 'Ranking do mês'}
      />

      <div style={{ padding: '0 16px' }}>
        <div className="segmented">
          <button type="button" className={tab === 'points' ? 'selected' : ''} onClick={() => setTab('points')}>Pontos</button>
          <button type="button" className={tab === 'boost' ? 'selected' : ''} onClick={() => setTab('boost')}>Boost</button>
          <button type="button" className={tab === 'anonymous' ? 'selected' : ''} onClick={() => setTab('anonymous')}>Ranking</button>
        </div>
      </div>
      <div className="spacer-12" />

      {tab === 'points' && (
        <div style={{ padding: '0 16px' }}>
          <DropdownField
            label="Filtro de mês"
            selectedKey={month}
            options={monthOptions()}
            onKeyChange={(key) => { setMonth(key); void loadPoints(key) }}
          />
          <div className="spacer-12" />
          {pointsError ? (
            <>
              <ErrorCard message={pointsError} />
              <div className="spacer-12" />
              <PrimaryButton text="Tentar novamente" onClick={() => loadPoints()} />
            </>
          ) : pointsLoading && pointList.length === 0 ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Spinner /></div>
          ) : (
            <>
              <SectionCard>
                <div className="t-label-medium muted">Total no mês</div>
                <div className="spacer-4" />
                <div className="t-title-large bold primary-text">{points(totalMonth)} pts</div>
                <div className="spacer-4" />
                <div className="t-body-small muted">
                  Os pontos são creditados após a aprovação do administrador.
                </div>
              </SectionCard>
              <div className="spacer-12" />
              {pointList.length === 0 ? (
                <EmptyState icon="emoji_events" title="Nenhum ponto no mês" subtitle="Selecione outro mês ou registre suas atividades." />
              ) : pointList.map((p) => (
                <div key={p.id} className="card pad" style={{ marginBottom: 10 }}>
                  <div className="row-top" style={{ gap: 8 }}>
                    <div className="grow">
                      <div className="t-title-small semibold">{p.name || `Usuário #${p.userId}`}</div>
                      <div className="spacer-4" />
                      <div className="t-body-small muted">
                        {p.timestamp ? prettyDateTimeIso(p.timestamp) : 'Sem data'}
                        {p.productCode ? ` • Cód. ${p.productCode}` : ''}
                      </div>
                    </div>
                    <div className="t-title-medium bold primary-text">+{points(p.value)}</div>
                  </div>
                  <div className="spacer-8" />
                  <div className="t-body-small muted">
                    Base {points(p.baseValue)} • Fator {points(p.effortFactor)} •
                    Boost {points(p.boost)}% • Sequência {points(p.streakBoost)}% •
                    Multiplicador ×{multiplier(p).toFixed(2)}
                  </div>
                </div>
              ))}
            </>
          )}
          <div className="spacer-16" />
        </div>
      )}

      {tab === 'boost' && (
        <div style={{ padding: '0 16px' }}>
          {boostError ? (
            <>
              <ErrorCard message={boostError} />
              <div className="spacer-12" />
              <PrimaryButton text="Tentar novamente" onClick={loadBoost} />
            </>
          ) : boostLoading && boosts.length === 0 ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Spinner /></div>
          ) : boosts.length === 0 ? (
            <EmptyState icon="bolt" title="Sem boosts ativos" subtitle="Os multiplicadores aparecem quando há atraso ou sequência de dias." />
          ) : (
            <>
              {myBoost && (
                <>
                  <SectionCard title="Seu boost atual">
                    <div className="t-title-large bold primary-text">×{myBoost.multiplicadorAtual.toFixed(2)}</div>
                    <div className="spacer-8" />
                    <div className="t-body-medium">Boost por atraso: {myBoost.boostAtrasoAtual}%</div>
                    <div className="t-body-medium">Boost por sequência: {myBoost.boostDiasAtual}%</div>
                    <div className="spacer-8" />
                    <div className="t-body-small muted">
                      Fórmula: (1 + boost/100) × (1 + sequência/100)
                    </div>
                  </SectionCard>
                  <div className="spacer-12" />
                </>
              )}
              {boosts.map((b) => {
                const me = b.userId === session.userId
                return (
                  <div
                    key={b.userId}
                    className="card pad"
                    style={{
                      marginBottom: 10,
                      border: me ? '2px solid var(--primary)' : undefined,
                    }}
                  >
                    <div className="row-top">
                      <div className="grow">
                        <div className="t-title-small semibold">
                          {me ? 'Você' : `Usuário #${b.userId}`}
                        </div>
                        <div className="spacer-4" />
                        <div className="t-body-small muted">
                          Atraso {b.boostAtrasoAtual}% • Sequência {b.boostDiasAtual}%
                        </div>
                      </div>
                      <div className="t-title-medium bold primary-text">×{b.multiplicadorAtual.toFixed(2)}</div>
                    </div>
                  </div>
                )
              })}
            </>
          )}
          <div className="spacer-16" />
        </div>
      )}

      {tab === 'anonymous' && (
        <div style={{ padding: '0 16px' }}>
          <DropdownField
            label="Filtro de mês"
            selectedKey={month}
            options={monthOptions()}
            onKeyChange={(key) => { setMonth(key); void loadAnonymous(key) }}
          />
          <div className="spacer-12" />
          {anonError ? (
            <>
              <ErrorCard message={anonError} />
              <div className="spacer-12" />
              <PrimaryButton text="Tentar novamente" onClick={() => loadAnonymous()} />
            </>
          ) : anonLoading && anonList.length === 0 ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Spinner /></div>
          ) : anonList.length === 0 ? (
            <EmptyState icon="leaderboard" title="Ranking indisponível" subtitle="Nenhum resultado encontrado para o mês selecionado." />
          ) : (
            <>
              {anonList.some((u) => u.souEu) && (
                <>
                  <InfoCard message="As posições são anonimizadas; sua linha aparece destacada." inline />
                  <div className="spacer-12" />
                </>
              )}
              {anonList.map((u, index) => (
                <div
                  key={`${u.posicao}-${u.nome}-${index}`}
                  className="card pad"
                  style={{
                    marginBottom: 10,
                    border: u.souEu ? '2px solid var(--primary)' : undefined,
                  }}
                >
                  <div className="row" style={{ gap: 10 }}>
                    <div
                      className="t-title-medium bold"
                      style={{
                        width: 42, height: 42, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                        background: u.posicao <= 3 ? 'var(--warning-amber-container)' : 'var(--surface-variant)',
                        flexShrink: 0,
                      }}
                    >
                      {u.posicao}º
                    </div>
                    <div className="grow">
                      <div className="t-title-small semibold">{u.nome}{u.souEu ? ' (Você)' : ''}</div>
                      {u.localId !== null && (
                        <>
                          <div className="spacer-4" />
                          <div className="t-body-small muted">{localName(u.localId)}</div>
                        </>
                      )}
                    </div>
                    <div className="t-title-medium bold primary-text">{points(u.total)}</div>
                  </div>
                </div>
              ))}
            </>
          )}
          <div className="spacer-16" />
        </div>
      )}
    </div>
  )
}
