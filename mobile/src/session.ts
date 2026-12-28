import { API_BASE_URL } from './config'

/** Duração máxima da sessão, alinhada à validade do token no backend. */
export const SESSION_TIMEOUT_HOURS = 2

export interface Session {
  token: string
  userId: number
  username: string
  name: string
  email: string
  local: number
  admin: number
  profilePhoto: string | null
  exp: number
}

export type SessionState =
  | { status: 'loading' }
  | { status: 'guest' }
  | { status: 'authed'; session: Session }

const STORAGE_KEY = 'ferramentas_estoque_session'

export function isAdmin(session: Session): boolean {
  return session.admin === 1
}

export function isExpired(session: Session): boolean {
  const nowSec = Math.floor(Date.now() / 1000)
  return session.exp >= 1 && session.exp <= nowSec
}

export function remainingSeconds(session: Session): number {
  return Math.max(0, session.exp - Math.floor(Date.now() / 1000))
}

export function photoUrl(session: Session): string | null {
  const photo = session.profilePhoto?.trim()
  if (!photo) return null
  if (photo.startsWith('http://') || photo.startsWith('https://')) return photo
  return API_BASE_URL.replace(/\/+$/, '') + '/' + photo.replace(/^\/+/, '')
}

function decodeJwtPayload(token: string): any {
  const parts = token.split('.')
  if (parts.length < 2) throw new Error('Token JWT inválido')
  const payload = parts[1].replace(/-/g, '+').replace(/_/g, '/')
  const padded = payload + '='.repeat((4 - (payload.length % 4)) % 4)
  const json = decodeURIComponent(
    Array.from(atob(padded)).map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join(''),
  )
  return JSON.parse(json)
}

export function sessionFromToken(token: string): Session {
  const p = decodeJwtPayload(token)
  const exp = typeof p.exp === 'number' ? p.exp : null
  if (exp === null) throw new Error('Token sem data de expiração')
  let admin = 0
  if (typeof p.admin === 'boolean') admin = p.admin ? 1 : 0
  else if (typeof p.admin === 'number') admin = p.admin
  return {
    token,
    userId: typeof p.id === 'number' ? p.id : -1,
    username: typeof p.sub === 'string' ? p.sub : '',
    name: typeof p.name === 'string' ? p.name : '',
    email: typeof p.email === 'string' ? p.email : '',
    local: typeof p.local === 'number' ? p.local : -1,
    admin,
    profilePhoto: typeof p.profile_photo === 'string' ? p.profile_photo : null,
    exp,
  }
}

function readStored(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const s = JSON.parse(raw)
    if (!s || typeof s.token !== 'string') return null
    return {
      token: s.token,
      userId: Number(s.userId ?? -1),
      username: String(s.username ?? ''),
      name: String(s.name ?? ''),
      email: String(s.email ?? ''),
      local: Number(s.local ?? -1),
      admin: Number(s.admin ?? 0),
      profilePhoto: s.profilePhoto ?? null,
      exp: Number(s.exp ?? 0),
    }
  } catch {
    return null
  }
}

function writeStored(session: Session) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
  } catch {
    /* armazenamento indisponível */
  }
}

function clearStored() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
}

type Listener = (state: SessionState) => void

class SessionManager {
  private _state: SessionState = { status: 'loading' }
  private current: Session | null = null
  private listeners = new Set<Listener>()
  private timer: number | null = null

  constructor() {
    const stored = readStored()
    if (stored && !isExpired(stored)) {
      this.current = stored
      this._state = { status: 'authed', session: stored }
    } else {
      if (stored) clearStored()
      this._state = { status: 'guest' }
    }
    this.timer = window.setInterval(() => {
      if (this.current && isExpired(this.current)) this.logout()
    }, 15_000)
  }

  get state(): SessionState {
    return this._state
  }

  get session(): Session | null {
    return this.current
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private emit() {
    this.listeners.forEach((l) => l(this._state))
  }

  login(token: string): Session {
    let parsed: Session
    try {
      parsed = sessionFromToken(token)
    } catch {
      throw new Error('Token inválido. Faça login novamente.')
    }
    const nowSec = Math.floor(Date.now() / 1000)
    const loginDeadline = nowSec + SESSION_TIMEOUT_HOURS * 3600
    const effectiveExp = parsed.exp <= 0 ? loginDeadline : Math.min(parsed.exp, loginDeadline)
    const session = { ...parsed, exp: effectiveExp }
    writeStored(session)
    this.current = session
    this._state = { status: 'authed', session }
    this.emit()
    return session
  }

  logout() {
    clearStored()
    this.current = null
    this._state = { status: 'guest' }
    this.emit()
  }
}

export const sessionManager = new SessionManager()
