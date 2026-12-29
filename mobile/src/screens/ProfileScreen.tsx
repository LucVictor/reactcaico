import { useRef, useState } from 'react'
import { profileRepository } from '../api/repositories'
import { sessionManager, type Session } from '../session'
import {
  AlertDialog, Dialog, ErrorCard, Field, InfoRow, PrimaryButton, ProfileAvatar, SectionCard, Spinner,
} from '../ui/components'
import { fileToUpload, pickFiles } from '../media'
import type { UploadFile } from '../api/repositories'

const FOTO_EXT = ['jpg', 'jpeg', 'png', 'webp']
const MAX_FOTO_BYTES = 10 * 1024 * 1024

function extension(name: string): string {
  const parts = name.split('.')
  return parts.length > 1 ? parts.pop()!.toLowerCase() : ''
}

function validateNewPassword(password: string, username?: string): string | null {
  if (password.length < 12) return 'A nova senha deve ter pelo menos 12 caracteres.'
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'A nova senha deve ter pelo menos uma letra e um número.'
  }
  if (username && username.trim() && password.toLowerCase().includes(username.trim().toLowerCase())) {
    return 'A nova senha não pode conter o seu nome de usuário.'
  }
  return null
}

export default function ProfileScreen({ session, localName }: { session: Session; localName: string }) {
  const [photoDialog, setPhotoDialog] = useState(false)
  const [photoFile, setPhotoFile] = useState<UploadFile | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [photoUploading, setPhotoUploading] = useState(false)

  const [passwordDialog, setPasswordDialog] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null)
  const [passwordSaving, setPasswordSaving] = useState(false)

  const [logoutAllDialog, setLogoutAllDialog] = useState(false)
  const previewUrl = useRef<string | null>(null)

  const clearPhoto = () => {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current)
    previewUrl.current = null
    setPhotoPreview(null)
    setPhotoFile(null)
  }

  const openPhotoDialog = () => {
    clearPhoto()
    setPhotoError(null)
    setPhotoDialog(true)
  }

  const choosePhoto = async () => {
    setPhotoError(null)
    const files = await pickFiles({ accept: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp' })
    if (files.length === 0) return
    const file = files[0]
    if (!FOTO_EXT.includes(extension(file.name))) {
      setPhotoError('Foto inválida. Use arquivos jpg, jpeg, png ou webp.')
      return
    }
    if (file.size > MAX_FOTO_BYTES) {
      setPhotoError('A foto deve ter no máximo 10 MB.')
      return
    }
    clearPhoto()
    previewUrl.current = URL.createObjectURL(file)
    setPhotoPreview(previewUrl.current)
    setPhotoFile(fileToUpload(file))
  }

  const uploadPhoto = async () => {
    if (!photoFile) { setPhotoError('Escolha uma foto para enviar.'); return }
    setPhotoUploading(true)
    setPhotoError(null)
    const result = await profileRepository.uploadPhoto(photoFile)
    setPhotoUploading(false)
    if (!result.ok) { setPhotoError(result.message); return }
    clearPhoto()
    setPhotoDialog(false)
  }

  const changePassword = async () => {
    setPasswordError(null)
    setPasswordSuccess(null)
    if (!currentPassword) { setPasswordError('Informe a senha atual.'); return }
    const problem = validateNewPassword(newPassword, session.username)
    if (problem) { setPasswordError(problem); return }
    setPasswordSaving(true)
    const result = await profileRepository.changePassword(currentPassword, newPassword)
    setPasswordSaving(false)
    if (!result.ok) { setPasswordError(result.message); return }
    setCurrentPassword('')
    setNewPassword('')
    setPasswordDialog(false)
    setPasswordSuccess(
      result.data.sessionsRevoked > 0
        ? `Senha alterada com sucesso! ${result.data.sessionsRevoked} outro(s) aparelho(s) foram desconectados.`
        : 'Senha alterada com sucesso!',
    )
  }

  return (
    <div className="screen-pad screen-col">
      <div className="card pad" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <ProfileAvatar session={session} size={88} />
        <div className="spacer-12" />
        <div className="t-title-large bold">{session.name || session.username}</div>
        <div className="t-body-small muted">{session.email}</div>
        <div className="spacer-4" />
        <div className="t-label-medium primary-text">{localName} • @{session.username}</div>
        <div className="spacer-16" />
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn-outlined" onClick={openPhotoDialog}>Trocar foto</button>
          <button type="button" className="btn btn-outlined" onClick={() => { setPasswordError(null); setPasswordDialog(true) }}>
            Alterar senha
          </button>
        </div>
      </div>

      {passwordSuccess && (
        <>
          <div className="spacer-12" />
          <div
            className="row"
            style={{
              gap: 8, padding: '10px 12px', borderRadius: 10,
              background: 'var(--success-green-container)', color: 'var(--success-green)',
            }}
          >
            <span className="t-body-medium semibold grow">{passwordSuccess}</span>
            <button type="button" className="icon-btn" onClick={() => setPasswordSuccess(null)} style={{ color: 'inherit', width: 32, height: 32 }}>
              <span className="material-symbols-outlined" aria-hidden="true">close</span>
            </button>
          </div>
        </>
      )}

      <div className="spacer-12" />
      <SectionCard title="Dados da conta">
        <InfoRow label="Nome" value={session.name || '-'} />
        <div className="spacer-8" />
        <InfoRow label="Usuário" value={session.username || '-'} />
        <div className="spacer-8" />
        <InfoRow label="E-mail" value={session.email || '-'} />
        <div className="spacer-8" />
        <InfoRow label="Filial" value={localName} />
      </SectionCard>

      <div className="spacer-12" />
      <SectionCard title="Segurança">
        <div className="t-body-small muted">
          Encerra a sessão em todos os aparelhos onde sua conta está conectada, incluindo este. Você precisará fazer login novamente.
        </div>
        <div className="spacer-12" />
        <button type="button" className="btn btn-outlined btn-full" onClick={() => setLogoutAllDialog(true)} style={{ color: 'var(--error)' }}>
          Sair de todos os aparelhos
        </button>
      </SectionCard>
      <div className="spacer-32" />

      {photoDialog && (
        <Dialog onDismiss={() => { if (!photoUploading) { clearPhoto(); setPhotoDialog(false) } }}>
          <h2 className="dialog-title">Foto de perfil</h2>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            {photoPreview ? (
              <img src={photoPreview} alt="Pré-visualização" style={{ width: 128, height: 128, borderRadius: '50%', objectFit: 'cover' }} />
            ) : (
              <ProfileAvatar session={session} size={128} />
            )}
            <button type="button" className="btn btn-outlined" onClick={choosePhoto} disabled={photoUploading}>
              {photoFile ? 'Escolher outra foto' : 'Escolher foto'}
            </button>
            <div className="t-body-small muted text-center">JPG, JPEG, PNG ou WEBP, até 10 MB.</div>
            {photoFile && <div className="t-body-small semibold">{photoFile.name}</div>}
            {photoError && <ErrorCard message={photoError} inline />}
            <div className="dialog-actions" style={{ width: '100%' }}>
              <button type="button" className="btn btn-text neutral" onClick={() => { clearPhoto(); setPhotoDialog(false) }} disabled={photoUploading}>
                Cancelar
              </button>
              <button type="button" className="btn btn-primary" onClick={uploadPhoto} disabled={photoUploading || !photoFile}>
                {photoUploading ? <Spinner small white /> : 'Enviar foto'}
              </button>
            </div>
          </div>
        </Dialog>
      )}

      {passwordDialog && (
        <Dialog onDismiss={() => { if (!passwordSaving) setPasswordDialog(false) }}>
          <h2 className="dialog-title">Alterar senha</h2>
          <div className="screen-col" style={{ gap: 12 }}>
            <Field label="Senha atual" type="password" value={currentPassword} onChange={setCurrentPassword} autoComplete="current-password" />
            <Field label="Nova senha" type="password" value={newPassword} onChange={setNewPassword} autoComplete="new-password" />
            <div className="t-body-small muted" style={{ marginTop: -4 }}>
              Mínimo de 12 caracteres, com pelo menos uma letra e um número. Não pode conter o seu nome de usuário.
            </div>
            {passwordError && <ErrorCard message={passwordError} inline />}
          </div>
          <div className="dialog-actions">
            <button type="button" className="btn btn-text neutral" onClick={() => setPasswordDialog(false)} disabled={passwordSaving}>
              Cancelar
            </button>
            <button type="button" className="btn btn-primary" onClick={changePassword} disabled={passwordSaving}>
              {passwordSaving ? <Spinner small white /> : 'Salvar'}
            </button>
          </div>
        </Dialog>
      )}

      {logoutAllDialog && (
        <AlertDialog
          title="Sair de todos os aparelhos?"
          message="Todos os acessos à sua conta serão encerrados, inclusive neste aparelho."
          confirmText="Sair de todos"
          dismissText="Cancelar"
          confirmDanger
          onConfirm={() => { setLogoutAllDialog(false); sessionManager.logoutAll() }}
          onDismiss={() => setLogoutAllDialog(false)}
        />
      )}
    </div>
  )
}
