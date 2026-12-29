import { useEffect, useRef, useState } from 'react'
import { taskRepository, localRepository } from '../api/repositories'
import type { TaskHeader, TaskProductItem, LocalItem } from '../api/models'
import { useNav, Routes } from '../nav'
import {
  ConfirmDeleteDialog, DraftRestoredBanner, DropdownField, EmptyState, ErrorCard, Field, Icon,
  PrimaryButton, RefreshRow, Spinner,
} from '../ui/components'
import { ApprovalBadge, ApprovalNote } from '../ui/Approval'
import { isHighValueAlert, useHighValueConfirmation } from '../ui/HighValueAlert'
import { formatNumber, formatQuantityInput, parseDecimalInput, prettyDate, sanitizeDecimalInput, todayIso } from '../core/format'
import { clearDraft, readDraft, DraftWriter } from '../drafts'
import type { Session } from '../session'

function StatusChip({ completed }: { completed: boolean }) {
  return (
    <span
      className="t-label-medium"
      style={{
        borderRadius: 50, padding: '4px 10px', whiteSpace: 'nowrap',
        background: completed ? '#DCEDC8' : '#FFECB3',
        color: completed ? '#2E7D32' : '#B45309',
      }}
    >
      {completed ? 'Concluída' : 'Pendente'}
    </span>
  )
}

// ---------------- Lista de tarefas ----------------

export function TaskListScreen({ session }: { session: Session }) {
  const { push } = useNav()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tasks, setTasks] = useState<TaskHeader[]>([])
  const [locals, setLocals] = useState<LocalItem[]>([])

  const loadAll = async () => {
    if (loading) return
    setLoading(true)
    setError(null)
    const [localsRes, listRes] = await Promise.all([
      localRepository.list().catch(() => null),
      taskRepository.list(),
    ])
    if (localsRes && localsRes.ok) setLocals(localsRes.data)
    if (listRes.ok) setTasks(listRes.data)
    else setError(listRes.message)
    setLoading(false)
  }

  useEffect(() => { loadAll(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [])

  const localName = (code: number) => locals.find((l) => l.id === code)?.name ?? `Filial ${code}`

  return (
    <div className="screen-col">
      <RefreshRow onRefresh={loadAll} refreshing={loading} subtitle="Tarefas de conferência" />

      <div style={{ padding: '0 16px' }}>
        <PrimaryButton text="Nova tarefa" onClick={() => push(Routes.TASK_NEW)} />
      </div>
      {session.admin === 1 && (
        <div style={{ padding: '0 16px' }}>
          <button type="button" className="btn btn-outlined btn-full" onClick={() => push(Routes.TASK_ADMIN_LIST)}>
            <Icon name="fact_check" filled size={18} />
            Acompanhamento da equipe
          </button>
        </div>
      )}
      <div className="spacer-8" />

      {error ? (
        <>
          <ErrorCard message={error} />
          <div className="spacer-12" />
          <PrimaryButton text="Tentar novamente" onClick={loadAll} />
          <div className="spacer-16" />
        </>
      ) : loading && tasks.length === 0 ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Spinner /></div>
      ) : tasks.length === 0 ? (
        <EmptyState icon="fact_check" title="Nenhuma tarefa" subtitle="Gere uma tarefa para conferir produtos sorteado pela filial." />
      ) : (
        <div>
          {tasks.map((task) => (
            <button
              key={task.id}
              type="button"
              className="card mx my"
              onClick={() => push(Routes.TASK_DETAIL, { taskId: task.id })}
              style={{ display: 'block', width: 'calc(100% - 32px)', textAlign: 'left', border: 'none', color: 'inherit' }}
            >
              <div style={{ padding: 16 }}>
                <div className="row">
                  <div className="grow">
                    <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <div className="t-title-medium semibold">Tarefa #{task.id}</div>
                      <ApprovalBadge status={task.approvalStatus} />
                    </div>
                    <div className="spacer-4" />
                    <div className="t-body-small muted">Criada em {prettyDate(task.createdDate)} • Filial: {localName(task.branchCode)}</div>
                  </div>
                  <StatusChip completed={task.completed} />
                </div>
                <ApprovalNote item={task} />
                <div className="spacer-8" />
                <div
                  className="t-body-medium"
                  style={{ color: task.completed ? 'var(--on-surface-variant)' : 'var(--primary)' }}
                >
                  {task.quantity} produto(s) para conferir
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ---------------- Nova tarefa ----------------

interface TaskNewDraftData {
  branchKey: string | null
  targetUserId: string
  customMode: boolean
  productCodesInput: string
  quantity: string
  days: string
}

export function TaskNewScreen({ session }: { session: Session }) {
  const { push, replaceTop } = useNav()
  const isAdmin = session.admin === 1
  const fixedBranchKey = session.local > 0 ? String(session.local) : null
  const [quantity, setQuantity] = useState('')
  const [days, setDays] = useState('')
  const [targetUserId, setTargetUserId] = useState('')
  const [customMode, setCustomMode] = useState(false)
  const [productCodesInput, setProductCodesInput] = useState('')
  const [branchKey, setBranchKey] = useState<string | null>(fixedBranchKey)
  const [locals, setLocals] = useState<LocalItem[]>([])
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [createdTask, setCreatedTask] = useState<TaskHeader | null>(null)
  const [draftRestoredAt, setDraftRestoredAt] = useState<number | null>(null)
  const draftWriter = useRef(new DraftWriter())
  const userId = session.userId
  const inited = useRef(false)

  const saveDraft = (next: Partial<TaskNewDraftData> = {}) => {
    draftWriter.current.schedule(userId, 'task_new', {
      branchKey, targetUserId, customMode, productCodesInput, quantity, days, ...next,
    })
  }

  useEffect(() => {
    if (inited.current) return
    inited.current = true
    const draft = readDraft<TaskNewDraftData>(userId, 'task_new')
    let restoredBranch: string | null = null
    if (draft) {
      const d = draft.payload
      if (d.branchKey) { restoredBranch = d.branchKey; setBranchKey(d.branchKey) }
      setTargetUserId(d.targetUserId ?? '')
      setCustomMode(!!d.customMode)
      setProductCodesInput(d.productCodesInput ?? '')
      setQuantity(d.quantity ?? '')
      setDays(d.days ?? '')
      setDraftRestoredAt(draft.updatedAt)
    }
    localRepository.list().then((result) => {
      if (!result.ok) return
      setLocals(result.data)
      if (result.data.length > 0 && restoredBranch && result.data.every((l) => String(l.id) !== restoredBranch)) {
        setBranchKey(null)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!createdTask) return
    const t = window.setTimeout(() => replaceTop(Routes.TASK_DETAIL, { taskId: createdTask.id }), 1200)
    return () => window.clearTimeout(t)
  }, [createdTask, replaceTop])

  const branchOptions = (): { key: string; label: string }[] => {
    const out: { key: string; label: string }[] = [{ key: '', label: 'Selecione a filial' }]
    locals.forEach((l) => out.push({ key: String(l.id), label: l.name }))
    if (locals.length === 0 && branchKey) out.push({ key: branchKey, label: `Filial ${branchKey}` })
    return out
  }

  const localName = (id: number) => locals.find((l) => l.id === id)?.name ?? `Filial ${id}`
  // Usuário comum só gera tarefa para a própria filial; admin pode escolher.
  const effectiveBranchKey = isAdmin ? branchKey : fixedBranchKey

  const onTaskCreated = (task: TaskHeader) => {
    draftWriter.current.clear(userId, 'task_new')
    clearDraft(userId, 'task_new')
    setCreatedTask(task)
  }

  const generate = async () => {
    if (generating) return
    const branch = effectiveBranchKey ? parseInt(effectiveBranchKey, 10) : NaN
    if (Number.isNaN(branch)) {
      setError(isAdmin ? 'Selecione a filial.' : 'Sua filial não foi identificada no perfil. Saia e entre novamente.')
      return
    }

    if (isAdmin && customMode) {
      const target = targetUserId ? parseInt(targetUserId, 10) : NaN
      if (Number.isNaN(target)) { setError('Informe o ID do usuário que receberá a tarefa.'); return }
      const codes = Array.from(new Set(
        productCodesInput.split(/[,\n;]/).map((c) => c.trim()).filter(Boolean),
      ))
      if (codes.length === 0) { setError('Informe ao menos um código de produto.'); return }
      setGenerating(true)
      setError(null)
      const result = await taskRepository.generateAdminCustom(target, branch, codes)
      if (result.ok) onTaskCreated(result.data)
      else setError(result.message)
      setGenerating(false)
      return
    }

    const quantityInt = quantity ? parseInt(quantity, 10) : NaN
    if (Number.isNaN(quantityInt) || quantityInt <= 0) { setError('Informe a quantidade de produtos a sortear.'); return }
    let daysInt: number | null = null
    if (days.trim() !== '') {
      const value = parseInt(days, 10)
      if (Number.isNaN(value) || value < 1) {
        setError('A janela de dias deve ser maior ou igual a 1 (ou deixe em branco para o padrão de 30).')
        return
      }
      daysInt = value
    }
    const target = targetUserId ? parseInt(targetUserId, 10) : NaN
    setGenerating(true)
    setError(null)
    const result = (isAdmin && !Number.isNaN(target))
      ? await taskRepository.generateAdmin(target, quantityInt, branch, daysInt)
      : await taskRepository.generate(quantityInt, branch, daysInt)
    if (result.ok) onTaskCreated(result.data)
    else setError(result.message)
    setGenerating(false)
  }

  return (
    <div className="screen-pad screen-col">
      {draftRestoredAt !== null && (
        <>
          <DraftRestoredBanner updatedAt={draftRestoredAt} />
          <div className="spacer-12" />
        </>
      )}

      <div
        className="card"
        style={{ background: 'var(--secondary-container)', color: 'var(--on-secondary-container)', padding: 16, display: 'flex', alignItems: 'center', gap: 12 }}
      >
        <Icon name="task_alt" filled />
        <div>
          <div className="t-title-medium semibold">Tarefa de conferência</div>
          <div className="t-body-small">
            {isAdmin ? 'Sorteio ou atribuição para qualquer usuário' : 'Sorteio de produtos da sua filial'}
          </div>
        </div>
      </div>
      <div className="spacer-16" />

      {isAdmin ? (
        <DropdownField
          label="Filial"
          selectedKey={branchKey ?? ''}
          options={branchOptions()}
          onKeyChange={(k) => { setBranchKey(k === '' ? null : k); setError(null); saveDraft({ branchKey: k === '' ? null : k }) }}
        />
      ) : (
        <Field
          label="Filial"
          value={session.local > 0 ? localName(session.local) : 'Filial não identificada'}
          readOnly
        />
      )}
      <div className="spacer-12" />

      {isAdmin && (
        <>
          <Field
            label="ID do usuário (opcional — em branco gera para você)"
            value={targetUserId}
            onChange={(v) => { const n = v.replace(/\D/g, '').slice(0, 12); setTargetUserId(n); setError(null); saveDraft({ targetUserId: n }) }}
            inputMode="numeric"
          />
          <div className="spacer-12" />
          <div className="row">
            <div className="grow">
              <div className="t-body-medium semibold">Atribuir produtos específicos</div>
              <div className="t-body-small muted">Escolhe quais produtos conferir, sem sorteio.</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={customMode}
              onClick={() => { const next = !customMode; setCustomMode(next); setError(null); saveDraft({ customMode: next }) }}
              style={{
                width: 52, height: 32, borderRadius: 16, border: `2px solid ${customMode ? 'var(--primary)' : 'var(--outline)'}`,
                background: customMode ? 'var(--primary)' : 'var(--surface-variant)',
                display: 'flex', alignItems: 'center', padding: 2, justifyContent: customMode ? 'flex-end' : 'flex-start',
                transition: 'background 0.15s', flexShrink: 0,
              }}
            >
              <span style={{
                width: customMode ? 24 : 16, height: customMode ? 24 : 16, borderRadius: '50%',
                background: customMode ? 'var(--on-primary)' : 'var(--outline)', display: 'block',
              }} />
            </button>
          </div>
          <div className="spacer-12" />
        </>
      )}

      {isAdmin && customMode ? (
        <Field
          label="Códigos dos produtos (separados por vírgula)"
          value={productCodesInput}
          onChange={(v) => { setProductCodesInput(v); setError(null); saveDraft({ productCodesInput: v }) }}
          placeholder="EX: C-003, C-001"
          multiline
          rows={3}
        />
      ) : (
        <>
          <Field
            label="Quantidade de produtos (sorteio)"
            value={quantity}
            onChange={(v) => { const n = v.replace(/\D/g, '').slice(0, 4); setQuantity(n); setError(null); saveDraft({ quantity: n }) }}
            inputMode="numeric"
          />
          <div className="spacer-12" />
          <Field
            label="Dias sem verificação (opcional)"
            value={days}
            onChange={(v) => { const n = v.replace(/\D/g, '').slice(0, 4); setDays(n); setError(null); saveDraft({ days: n }) }}
            placeholder="30"
            inputMode="numeric"
          />
          <div className="field-support">
            Só entram no sorteio produtos sem conferência há pelo menos esse número de dias. Em branco usa o padrão do servidor (30).
          </div>
        </>
      )}

      <div className="spacer-20" />

      {error && (
        <>
          <ErrorCard message={error} />
          <div className="spacer-16" />
        </>
      )}

      <PrimaryButton text="Gerar tarefa" onClick={generate} loading={generating} />
      <div className="spacer-32" />

      {createdTask && (
        <div
          className="card"
          style={{ background: 'var(--primary-container)', color: 'var(--on-primary-container)', padding: 16, display: 'flex', alignItems: 'center', gap: 12 }}
        >
          <Icon name="check_circle" filled className="primary-text" style={{ color: 'var(--primary)' }} />
          <span className="t-body-medium">Tarefa criada! Abrindo os itens...</span>
        </div>
      )}
    </div>
  )
}

// ---------------- Detalhe da tarefa ----------------

interface TaskDetailDraftData {
  taskId: number
  systemInputs: Record<string, string>
  realInputs: Record<string, string>
}

export function TaskDetailScreen({ session, taskId }: { session: Session; taskId: number }) {
  const { pop } = useNav()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [items, setItems] = useState<TaskProductItem[]>([])
  const [systemInputs, setSystemInputs] = useState<Record<number, string>>({})
  const [realInputs, setRealInputs] = useState<Record<number, string>>({})
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [draftRestoredAt, setDraftRestoredAt] = useState<number | null>(null)
  const draftWriter = useRef(new DraftWriter())
  const userId = session.userId
  const instanceId = String(taskId)
  const inited = useRef(false)
  const { request: confirmHighValue, modal: highValueModal } = useHighValueConfirmation()

  const saveDraft = (sys: Record<number, string>, real: Record<number, string>) => {
    const sysStr: Record<string, string> = {}
    const realStr: Record<string, string> = {}
    Object.entries(sys).forEach(([k, v]) => { sysStr[k] = v })
    Object.entries(real).forEach(([k, v]) => { realStr[k] = v })
    draftWriter.current.schedule(userId, 'task_detail', { taskId, systemInputs: sysStr, realInputs: realStr }, instanceId)
  }

  const load = async () => {
    if (loading) return
    setLoading(true)
    setError(null)
    const result = await taskRepository.items(taskId)
    if (result.ok) {
      const list = result.data
      setItems(list)
      setSystemInputs((prev) => {
        const next: Record<number, string> = {}
        for (const item of list) {
          next[item.id] = prev[item.id] ?? (item.quantitySystem !== null ? formatQuantityInput(item.quantitySystem) : '')
        }
        return next
      })
      setRealInputs((prev) => {
        const next: Record<number, string> = {}
        for (const item of list) {
          next[item.id] = prev[item.id] ?? (item.quantityReal !== null ? formatQuantityInput(item.quantityReal) : '')
        }
        return next
      })
    } else setError(result.message)
    setLoading(false)
  }

  useEffect(() => {
    if (inited.current) return
    inited.current = true
    if (taskId <= 0) return
    const draft = readDraft<TaskDetailDraftData>(userId, 'task_detail', instanceId)
    if (draft) {
      const sys: Record<number, string> = {}
      const real: Record<number, string> = {}
      Object.entries(draft.payload.systemInputs ?? {}).forEach(([k, v]) => {
        const id = parseInt(k, 10)
        if (!Number.isNaN(id)) sys[id] = sanitizeDecimalInput(String(v))
      })
      Object.entries(draft.payload.realInputs ?? {}).forEach(([k, v]) => {
        const id = parseInt(k, 10)
        if (!Number.isNaN(id)) real[id] = sanitizeDecimalInput(String(v))
      })
      if (Object.keys(sys).length > 0 || Object.keys(real).length > 0) {
        setSystemInputs(sys)
        setRealInputs(real)
        setDraftRestoredAt(draft.updatedAt)
      }
    }
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId])

  useEffect(() => {
    if (!saved) return
    const t = window.setTimeout(() => pop(), 1800)
    return () => window.clearTimeout(t)
  }, [saved, pop])

  const allAnswered = items.length > 0 && items.every((i) => i.answered)
  const answeredCount = items.filter((i) => i.answered).length

  const onSystemChange = (id: number, value: string) => {
    const next = { ...systemInputs, [id]: sanitizeDecimalInput(value).slice(0, 14) }
    setSystemInputs(next)
    setError(null)
    saveDraft(next, realInputs)
  }

  const onRealChange = (id: number, value: string) => {
    const next = { ...realInputs, [id]: sanitizeDecimalInput(value).slice(0, 14) }
    setRealInputs(next)
    setError(null)
    saveDraft(systemInputs, next)
  }

  const submit = async () => {
    if (saving || saved || items.length === 0) return
    const answers = items.map((item) => ({
      id: item.id,
      quantity_system: systemInputs[item.id] !== undefined && systemInputs[item.id] !== ''
        ? parseDecimalInput(systemInputs[item.id]) : null,
      quantity_real: realInputs[item.id] !== undefined && realInputs[item.id] !== ''
        ? parseDecimalInput(realInputs[item.id]) : null,
    }))
    if (answers.some((a) => a.quantity_system === null || a.quantity_real === null)) {
      setError('Preencha as quantidades (sistema e real) de todos os itens.')
      return
    }
    setSaving(true)
    setError(null)
    const send = async (confirmed: boolean): Promise<void> => {
      const result = await taskRepository.answer(answers, confirmed)
      if (result.ok) {
        setItems(result.data)
        draftWriter.current.clear(userId, 'task_detail', instanceId)
        clearDraft(userId, 'task_detail', instanceId)
        setSaved(true)
        return
      }
      if (isHighValueAlert(result.detail)) {
        const decision = await confirmHighValue(result.detail, `Tarefa #${taskId}`)
        if (decision.confirmed) { await send(true); return }
        setError('Envio cancelado. Revise as quantidades e envie novamente.')
        return
      }
      setError(result.message)
    }
    await send(false)
    setSaving(false)
  }

  const readOnly = allAnswered && !saved

  return (
    <div className="screen-col">
      <RefreshRow onRefresh={load} refreshing={loading} subtitle="Itens da tarefa" />

      {saved && (
        <div
          className="card primary-container"
          style={{ margin: '0 16px', padding: 16, display: 'flex', alignItems: 'center', gap: 12 }}
        >
          <Icon name="check_circle" filled style={{ color: 'var(--primary)' }} />
          <span className="t-body-medium">Conferência enviada com sucesso!</span>
        </div>
      )}
      {saved && <div className="spacer-8" />}
      {draftRestoredAt !== null && (
        <>
          <div style={{ padding: '0 16px' }}>
            <DraftRestoredBanner updatedAt={draftRestoredAt} />
          </div>
          <div className="spacer-8" />
        </>
      )}

      {error ? (
        <>
          <ErrorCard message={error} />
          <div className="spacer-12" />
          <PrimaryButton text="Tentar novamente" onClick={load} />
          <div className="spacer-16" />
        </>
      ) : loading && items.length === 0 ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Spinner /></div>
      ) : items.length === 0 ? (
        <EmptyState icon="fact_check" title="Nenhum item" subtitle="Esta tarefa não possui produtos para conferir." />
      ) : (
        <>
          <div style={{ padding: '0 16px' }}>
            <div
              className="t-label-large"
              style={{ color: allAnswered ? 'var(--primary)' : 'var(--on-surface-variant)' }}
            >
              {allAnswered ? `Conferência concluída (${items.length} itens)` : `${answeredCount} de ${items.length} conferidos`}
            </div>
            <div className="spacer-4" />
          </div>
          <div>
            {items.map((item) => (
              <div
                key={item.id}
                className="card mx my"
                style={{ background: item.answered && readOnly ? 'var(--surface-variant)' : 'var(--card)' }}
              >
                <div style={{ padding: 16 }}>
                  <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <div className="t-title-medium semibold">{item.productName ?? 'Produto'}</div>
                    <ApprovalBadge status={item.approvalStatus} />
                  </div>
                  <ApprovalNote item={item} />
                  <div className="spacer-4" />
                  <div className="t-body-small muted">
                    {item.displayCode ? `Código ${item.displayCode}` : `Item #${item.id}`}
                  </div>
                  <div className="spacer-12" />
                  {readOnly ? (
                    <div className="row" style={{ alignItems: 'flex-start', gap: 20 }}>
                      <div>
                        <div className="t-label-small muted">Sistema</div>
                        <div className="t-title-medium">{formatNumber(item.quantitySystem ?? 0)}</div>
                      </div>
                      <div>
                        <div className="t-label-small muted">Real</div>
                        <div className="t-title-medium">{formatNumber(item.quantityReal ?? 0)}</div>
                      </div>
                      <div>
                        <div className="t-label-small muted">Diferença</div>
                        <div
                          className={`t-title-medium${item.difference !== null && item.difference !== 0 ? ' bold error-text' : ''}`}
                        >
                          {item.difference !== null ? formatNumber(item.difference) : '—'}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                      <div className="grow">
                        <Field
                          label="Qtd. sistema"
                          value={systemInputs[item.id] ?? ''}
                          onChange={(v) => onSystemChange(item.id, v)}
                          inputMode="decimal"
                        />
                      </div>
                      <div className="grow">
                        <Field
                          label="Qtd. contada"
                          value={realInputs[item.id] ?? ''}
                          onChange={(v) => onRealChange(item.id, v)}
                          inputMode="decimal"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
            <div className="spacer-8" />
            {!allAnswered && (
              <div style={{ padding: '0 16px' }}>
                <PrimaryButton text="Enviar conferência" onClick={submit} loading={saving} />
              </div>
            )}
            <div className="spacer-32" />
          </div>
        </>
      )}
      {highValueModal}
    </div>
  )
}

// ---------------- Acompanhamento (admin) ----------------

type TaskFilter = 'ALL' | 'PENDING' | 'COMPLETED'

export function TaskAdminListScreen() {
  const { push } = useNav()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tasks, setTasks] = useState<TaskHeader[]>([])
  const [locals, setLocals] = useState<LocalItem[]>([])
  const [filter, setFilter] = useState<TaskFilter>('ALL')
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const inited = useRef(false)

  const load = async (filterOverride?: TaskFilter) => {
    if (loading) return
    const useFilter = filterOverride ?? filter
    setLoading(true)
    setError(null)
    if (locals.length === 0) {
      const l = await localRepository.list()
      if (l.ok) setLocals(l.data)
    }
    const completed = useFilter === 'ALL' ? null : useFilter === 'PENDING' ? false : true
    const result = await taskRepository.adminTasks(null, completed)
    if (result.ok) setTasks(result.data)
    else setError(result.message)
    setLoading(false)
  }

  useEffect(() => {
    if (inited.current) return
    inited.current = true
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onFilterSelected = (value: TaskFilter) => {
    if (filter === value) return
    setFilter(value)
    load(value)
  }

  const localName = (code: number) => locals.find((l) => l.id === code)?.name ?? `Filial ${code}`

  const deleteTask = async () => {
    const id = deletingId
    if (id === null) return
    setLoading(true)
    setError(null)
    const result = await taskRepository.deleteTask(id)
    if (result.ok) setTasks((prev) => prev.filter((t) => t.id !== id))
    else setError(result.message)
    setDeletingId(null)
    setLoading(false)
  }

  return (
    <>
      <div className="screen-col">
        <RefreshRow onRefresh={() => load()} refreshing={loading} subtitle="Acompanhamento de tarefas da equipe" />

        <div className="row" style={{ padding: '0 16px', gap: 8, flexWrap: 'wrap' }}>
          {([['ALL', 'Todas'], ['PENDING', 'Pendentes'], ['COMPLETED', 'Concluídas']] as [TaskFilter, string][]).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className="btn"
              onClick={() => onFilterSelected(key)}
              style={{
                minHeight: 36, padding: '0 16px',
                background: filter === key ? 'var(--secondary-container)' : 'transparent',
                color: filter === key ? 'var(--on-secondary-container)' : 'var(--on-surface-variant)',
                border: filter === key ? 'none' : '1px solid var(--outline-variant)',
              }}
            >
              {filter === key && <Icon name="check" size={18} />}
              {label}
            </button>
          ))}
        </div>
        <div className="spacer-8" />

        {error ? (
          <>
            <ErrorCard message={error} />
            <div className="spacer-12" />
          </>
        ) : loading && tasks.length === 0 ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Spinner /></div>
        ) : tasks.length === 0 ? (
          <EmptyState icon="fact_check" title="Nenhuma tarefa" subtitle="Não há tarefas para o filtro selecionado." />
        ) : (
          <div>
            {tasks.map((task) => (
              <div
                key={task.id}
                className="card mx my"
                onClick={() => push(Routes.TASK_DETAIL, { taskId: task.id })}
                role="button"
                tabIndex={0}
                style={{ cursor: 'pointer' }}
              >
                <div style={{ padding: 16 }}>
                  <div className="row">
                    <div className="grow">
                      <div className="t-title-medium semibold">{task.userName ?? `Usuário #${task.userId}`}</div>
                      <div className="spacer-4" />
                      <div className="t-body-small muted">
                        Tarefa #{task.id} • Criada em {prettyDate(task.createdDate)} • {localName(task.branchCode)}
                      </div>
                    </div>
                    <StatusChip completed={task.completed} />
                    <button
                      type="button"
                      className="icon-btn error"
                      onClick={(e) => { e.stopPropagation(); setDeletingId(task.id) }}
                      aria-label="Excluir tarefa"
                    >
                      <Icon name="delete" filled size={20} />
                    </button>
                  </div>
                  <div className="spacer-8" />
                  <div
                    className="t-body-medium"
                    style={{ color: task.completed ? 'var(--on-surface-variant)' : 'var(--primary)' }}
                  >
                    {task.itemsConfirmed !== null
                      ? `${task.itemsConfirmed} de ${task.quantity} item(s) conferidos`
                      : `${task.quantity} item(s)`}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {deletingId !== null && (
        <ConfirmDeleteDialog
          title="Excluir tarefa"
          message={`A task #${deletingId} e suas conferências serão removidas. Os produtos voltam a ser candidatos para novas conferências na filial.`}
          onConfirm={deleteTask}
          onDismiss={() => setDeletingId(null)}
        />
      )}
    </>
  )
}
