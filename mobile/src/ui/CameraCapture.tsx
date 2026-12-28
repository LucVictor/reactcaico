import { useEffect, useRef, useState } from 'react'
import { Icon } from './components'
import { fileToUpload, pickFiles } from '../media'
import type { UploadFile } from '../api/repositories'

/**
 * Câmera ao vivo em tela cheia (getUserMedia). Se a câmera não abrir,
 * oferece o seletor de arquivo com captura, que abre a câmera do aparelho.
 */
export default function CameraCapture({ onDismiss, onCaptured }: {
  onDismiss: () => void
  onCaptured: (file: UploadFile) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [starting, setStarting] = useState(true)
  const [torchOn, setTorchOn] = useState(false)
  const [hasTorch, setHasTorch] = useState(false)

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }

  const start = async () => {
    setError(null)
    setStarting(true)
    stopStream()
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Câmera não disponível neste navegador.')
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      })
      streamRef.current = stream
      const track = stream.getVideoTracks()[0]
      const caps: any = track && typeof track.getCapabilities === 'function' ? track.getCapabilities() : {}
      setHasTorch(!!caps.torch)
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => {})
      }
      setStarting(false)
    } catch (e: any) {
      stopStream()
      setStarting(false)
      setError('Não foi possível abrir a câmera. Verifique a permissão ou escolha uma foto da galeria.')
    }
  }

  useEffect(() => {
    start()
    return () => stopStream()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0]
    if (!track) return
    const next = !torchOn
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] } as any)
      setTorchOn(next)
    } catch {
      setError('Não foi possível controlar a lanterna neste aparelho.')
    }
  }

  const capture = async () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
    if (!blob) {
      setError('Não foi possível capturar a foto. Tente novamente.')
      return
    }
    stopStream()
    onCaptured({ blob, name: `foto_${Date.now()}.jpg`, mimeType: 'image/jpeg' })
  }

  const fallbackPick = async () => {
    const files = await pickFiles({ accept: 'image/*', capture: true })
    if (files.length > 0) {
      stopStream()
      onCaptured(fileToUpload(files[0]))
    }
  }

  return (
    <div className="fullscreen-dark">
      {error ? (
        <div style={{ padding: 32, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, marginTop: 80 }}>
          <Icon name="no_photography" size={56} />
          <div className="t-title-medium text-center">Câmera indisponível</div>
          <div className="t-body-small text-center" style={{ color: 'rgba(255,255,255,0.8)' }}>{error}</div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" className="btn btn-primary" onClick={start}>Tentar novamente</button>
            <button type="button" className="btn btn-outlined" style={{ color: '#fff', borderColor: '#fff' }} onClick={fallbackPick}>
              Escolher foto
            </button>
          </div>
          <button type="button" className="btn btn-text" style={{ color: '#fff' }} onClick={onDismiss}>Cancelar</button>
        </div>
      ) : (
        <>
          <video ref={videoRef} playsInline muted autoPlay />
          <div className="cam-overlay-top">
            <button type="button" className="cam-icon-btn" onClick={() => { stopStream(); onDismiss() }} aria-label="Fechar">
              <Icon name="close" />
            </button>
            {hasTorch && (
              <button type="button" className="cam-icon-btn" onClick={toggleTorch} aria-label={torchOn ? 'Desligar lanterna' : 'Ligar lanterna'}>
                <Icon name={torchOn ? 'flash_on' : 'flash_off'} filled />
              </button>
            )}
          </div>
          {starting && (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span className="spinner white" />
            </div>
          )}
          <div className="cam-capture-bar">
            <button type="button" className="cam-shutter" onClick={capture} aria-label="Tirar foto" disabled={starting}>
              <Icon name="photo_camera" filled size={32} />
            </button>
          </div>
        </>
      )}
    </div>
  )
}
