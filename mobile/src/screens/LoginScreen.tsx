import { useState } from 'react'
import { authRepository } from '../api/repositories'
import { useNav, Routes } from '../nav'
import { ErrorCard, Field, Icon, Spinner } from '../ui/components'

export default function LoginScreen() {
  const { push } = useNav()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const login = async () => {
    if (loading) return
    const user = username.trim()
    const pass = password
    if (!user || !pass) {
      setError('Informe usuário e senha.')
      return
    }
    setLoading(true)
    setError(null)
    const result = await authRepository.login(user, pass)
    if (!result.ok) setError(result.message)
    setLoading(false)
  }

  const onBlue = '#ffffff'
  const onBlueSoft = 'rgba(255,255,255,0.92)'

  return (
    <div className="login-root">
      <div className="spacer-32" />
      <div style={{ height: 16 }} />
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 2, color: onBlueSoft }}>CAICÓ DISTRIBUIDORA</div>
      <div className="spacer-20" />
      <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Logo Caicó Distribuidora" className="login-logo" />
      <div className="spacer-16" />
      <div style={{ fontSize: 28, lineHeight: '36px', fontWeight: 700, color: onBlue }}>Ferramentas de Estoque</div>
      <div className="spacer-4" />
      <div style={{ fontSize: 16, fontWeight: 600, color: onBlueSoft }}>Acesse com seu usuário interno</div>
      <div className="spacer-20" />
      <div className="spacer-8" />

      <div className="login-card">
        <Field
          label="Usuário"
          value={username}
          onChange={setUsername}
          name="username"
          autoComplete="username"
          trailing={<span style={{ width: 24 }} />}
        />
        <Field
          label="Senha"
          value={password}
          onChange={setPassword}
          type={passwordVisible ? 'text' : 'password'}
          name="password"
          autoComplete="current-password"
          onEnter={login}
          trailing={
            <button
              type="button"
              className="icon-btn"
              onClick={() => setPasswordVisible((v) => !v)}
              aria-label={passwordVisible ? 'Ocultar senha' : 'Mostrar senha'}
            >
              <Icon name={passwordVisible ? 'visibility_off' : 'visibility'} filled />
            </button>
          }
        />

        {error && <ErrorCard message={error} inline />}

        <button type="button" className="login-btn" onClick={login} disabled={loading}>
          {loading ? <Spinner white /> : 'Entrar'}
        </button>
      </div>

      <div className="spacer-12" />
      <button
        type="button"
        className="btn btn-outlined"
        onClick={() => push(Routes.PUBLIC_EXPIRATIONS)}
        style={{ color: onBlue, borderColor: 'rgba(255,255,255,0.65)' }}
      >
        <Icon name="event_available" />
        Ver vencimentos públicos
      </button>

      <div className="spacer-32" />
      <div style={{ fontSize: 14, fontWeight: 600, color: onBlue }}>Programado por Lucas Victor</div>
      <div className="spacer-4" />
      <div style={{ fontSize: 12, color: onBlueSoft }}>github.com/LucVcitor</div>
      <div className="spacer-16" />
    </div>
  )
}
