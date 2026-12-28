import type { UploadFile } from './api/repositories'

/** Abre o seletor de arquivos (galeria no celular). */
export function pickFiles(opts: { accept?: string; capture?: boolean; multiple?: boolean } = {}): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = opts.accept ?? 'image/*'
    if (opts.capture) input.setAttribute('capture', 'environment')
    if (opts.multiple) input.multiple = true
    input.style.display = 'none'
    document.body.appendChild(input)
    input.addEventListener('change', () => {
      const files = input.files ? Array.from(input.files) : []
      input.remove()
      resolve(files)
    })
    input.addEventListener('cancel', () => { input.remove(); resolve([]) })
    input.click()
  })
}

export function fileToUpload(file: File): UploadFile {
  const mime = file.type || 'image/jpeg'
  return { blob: file, name: file.name || `foto_${Date.now()}.jpg`, mimeType: mime }
}

export async function pickImagesUpload(multiple = true): Promise<UploadFile[]> {
  const files = await pickFiles({ accept: 'image/*', multiple })
  return files.map(fileToUpload)
}

export async function pickCameraImageUpload(): Promise<UploadFile[]> {
  const files = await pickFiles({ accept: 'image/*', capture: true })
  return files.map((f) => ({ blob: f, name: `avaria_${Date.now()}.jpg`, mimeType: f.type || 'image/jpeg' }))
}

/** Melhor tipo de áudio disponível para o MediaRecorder no navegador. */
export function pickAudioMimeType(): { mimeType: string; ext: string } {
  const candidates: { mimeType: string; ext: string }[] = [
    { mimeType: 'audio/mp4', ext: 'm4a' },
    { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
    { mimeType: 'audio/webm', ext: 'webm' },
    { mimeType: 'audio/ogg;codecs=opus', ext: 'ogg' },
  ]
  const MR: any = typeof window !== 'undefined' ? (window as any).MediaRecorder : null
  if (MR && typeof MR.isTypeSupported === 'function') {
    for (const c of candidates) {
      if (MR.isTypeSupported(c.mimeType)) return c
    }
  }
  return candidates[1]
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const m = Math.floor(s / 60)
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
