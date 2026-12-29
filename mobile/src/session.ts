import { API_BASE_URL } from './config'
import { boolOrNull, intOrNull, str } from './core/json'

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

interface ProfileResponse {
  username?: string | null
  email?: string | null
  name?: string | null
  profile_photo?: string | null
  local?: number | string | null
  admin?: boolean | number | string | null
}

class ProfileFetchError extends Error {
  status: number | null
  constructor(message: string, status: number | null = null) {
    super(message)
    this.status = status
  }
}

/** Busca o perfil autenticado. Filial, nome, e-mail, foto e admin vêm daqui, não do JWT. */
async function fetchProfile(token: string): Promise<ProfileResponse> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 15_000)
  let response: Response
  try {
    response = await fetch(API_BASE_URL.replace(/\/+$/, '') + '/profile/', {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      signal: controller.signal,
      cache: 'no-store',
    })
  } catch (e: any) {
    window.clearTimeout(timer)
    if (e?.name === 'AbortError') {
      throw new ProfileFetchError('Tempo esgotado ao carregar o perfil. Tente novamente.')
    }
    throw new ProfileFetchError('Sem conexão com a internet. Verifique sua rede.')
  }
  window.clearTimeout(timer)

  if (response.status === 401) throw new ProfileFetchError('Sessão expirada. Faça login novamente.', 401)
  if (!response.ok) throw new ProfileFetchError('Não foi possível carregar os dados do seu perfil.', response.status)

  let raw: any
  try {
    raw = await response.json()
  } catch {
    throw new ProfileFetchError('Resposta inválida ao carregar o perfil.')
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ProfileFetchError('Resposta inválida ao carregar o perfil.')
  }
  return raw as ProfileResponse
}

function applyProfile(base: Session, raw: ProfileResponse): Session {
  const local = intOrNull(raw, 'local')
  const admin = boolOrNull(raw, 'admin')
  const username = str(raw, 'username')
  const name = str(raw, 'name') ?? username
  return {
    ...base,
    username: username ?? base.username,
    name: name ?? base.name,
    email: str(raw, 'email') ?? base.email,
    local: local !== null ? local : base.local,
    admin: admin !== null ? (admin ? 1 : 0) : base.admin,
    profilePhoto: str(raw, 'profile_photo') ?? base.profilePhoto,
  }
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
  // Nome, e-mail, filial e foto são carregados de GET /profile/ (não confiar no JWT).
  return {
    token,
    userId: typeof p.id === 'number' ? p.id : -1,
    username: typeof p.sub === 'string' ? p.sub : '',
    name: '',
    email: '',
    local: -1,
    admin,
    profilePhoto: null,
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
      this._state = { status: 'loading' }
      void this.refreshProfile(stored)
    } else {
      if (stored) clearStored()
      this._state = { status: 'guest' }
    }
    this.timer = window.setInterval(() => {
      if (this.current && isExpired(this.current)) this.logout(false)
    }, 15_000)
  }

  private async refreshProfile(base: Session) {
    try {
      const raw = await fetchProfile(base.token)
      if (!this.current || this.current.token !== base.token) return
      const updated = applyProfile(this.current, raw)
      writeStored(updated)
      this.current = updated
      this._state = { status: 'authed', session: updated }
      this.emit()
    } catch (e: any) {
      if (!this.current || this.current.token !== base.token) return
      if (e instanceof ProfileFetchError && e.status === 401) {
        this.logout(false)
        return
      }
      // Sem conexão momentânea: mantém a sessão salva para não derrubar o usuário.
      this._state = { status: 'authed', session: base }
      this.emit()
    }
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

  async login(token: string): Promise<Session> {
    let parsed: Session
    try {
      parsed = sessionFromToken(token)
    } catch {
      throw new Error('Token inválido. Faça login novamente.')
    }
    // Só conclui o login depois de obter a filial e o perfil real do usuário.
    const raw = await fetchProfile(token)
    const nowSec = Math.floor(Date.now() / 1000)
    const loginDeadline = nowSec + SESSION_TIMEOUT_HOURS * 3600
    const effectiveExp = parsed.exp <= 0 ? loginDeadline : Math.min(parsed.exp, loginDeadline)
    const session = applyProfile({ ...parsed, exp: effectiveExp }, raw)
    writeStored(session)
    this.current = session
    this._state = { status: 'authed', session }
    this.emit()
    return session
  }

  updateProfilePhoto(photo: string | null) {
    if (!this.current) return
    const updated = { ...this.current, profilePhoto: photo }
    writeStored(updated)
    this.current = updated
    this._state = { status: 'authed', session: updated }
    this.emit()
  }

  logout(revoke = true) {
    const token = this.current?.token
    clearStored()
    this.current = null
    this._state = { status: 'guest' }
    this.emit()
    // Revoga o token no servidor. A sessão local é apagada mesmo se a chamada falhar.
    if (revoke && token) {
      void fetch(API_BASE_URL.replace(/\/+$/, '') + '/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => { /* sem rede: sessão local já foi encerrada */ })
    }
  }

  logoutAll() {
    const token = this.current?.token
    clearStored()
    this.current = null
    this._state = { status: 'guest' }
    this.emit()
    if (token) {
      void fetch(API_BASE_URL.replace(/\/+$/, '') + '/auth/logout-all', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => { /* sem rede: sessão local já foi encerrada */ })
    }
  }
}

export const sessionManager = new SessionManager()
