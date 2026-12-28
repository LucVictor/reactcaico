// Rascunhos por usuário no localStorage (mesma chave do DraftStore.kt).
// A sessão é limpa no logout; os rascunhos nunca são apagados pelo logout.

export type DraftType =
  | 'lookup'
  | 'shelflife'
  | 'damaged'
  | 'conference'
  | 'task_new'
  | 'task_detail'
  | 'receipt_item'
  | 'stock_occurrence'

export interface Draft<T> {
  type: string
  instanceId: string
  updatedAt: number
  payload: T
}

export const DRAFT_DEBOUNCE_MS = 400

const PREFIX = 'ferramentas_estoque_draft:'

function keyOf(userId: number, type: DraftType, instanceId: string): string {
  return `${PREFIX}${userId}|${type}|${instanceId}`
}

export function readDraft<T>(userId: number, type: DraftType, instanceId = ''): Draft<T> | null {
  try {
    const raw = localStorage.getItem(keyOf(userId, type, instanceId))
    if (!raw) return null
    const env = JSON.parse(raw)
    if (!env || env.payload === undefined || env.payload === null) return null
    return {
      type,
      instanceId,
      updatedAt: Number(env.updatedAt ?? 0),
      payload: env.payload as T,
    }
  } catch {
    return null
  }
}

export function writeDraft<T>(userId: number, type: DraftType, instanceId: string, payload: T) {
  try {
    localStorage.setItem(
      keyOf(userId, type, instanceId),
      JSON.stringify({ updatedAt: Date.now(), payload }),
    )
  } catch {
    /* armazenamento cheio ou indisponível */
  }
}

export function clearDraft(userId: number, type: DraftType, instanceId = '') {
  try {
    localStorage.removeItem(keyOf(userId, type, instanceId))
  } catch {
    /* ignore */
  }
}

/** Grava com debounce de 400 ms; clear cancela a gravação pendente. */
export class DraftWriter {
  private timer: ReturnType<typeof setTimeout> | null = null

  schedule<T>(userId: number, type: DraftType, payload: T, instanceId = '') {
    if (userId < 0) return
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      this.timer = null
      writeDraft(userId, type, instanceId, payload)
    }, DRAFT_DEBOUNCE_MS)
  }

  clear(userId: number, type: DraftType, instanceId = '') {
    if (userId < 0) return
    if (this.timer) {
      clearTimeout(this.timer)
      this.timer = null
    }
    clearDraft(userId, type, instanceId)
  }
}
