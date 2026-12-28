import { useEffect, useRef, useState } from 'react'
import { BrowserMultiFormatReader } from '@zxing/browser'
import { useNav } from '../nav'
import { Icon, Spinner } from '../ui/components'

export default function ScannerScreen() {
  const { pop, deliverScanResult } = useNav()
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const scannedRef = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(true)
  const [torchOn, setTorchOn] = useState(false)
  const [hasTorch, setHasTorch] = useState(false)

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }

  const deliver = (code: string | null) => {
    stop()
    deliverScanResult(code)
    pop()
  }

  const start = async () => {
    setError(null)
    setChecking(true)
    stop()
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Este navegador não oferece acesso à câmera. Digite o código manualmente.')
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      })
      if (scannedRef.current) { stream.getTracks().forEach((t) => t.stop()); return }
      streamRef.current = stream
      const track = stream.getVideoTracks()[0]
      const caps: any = track && typeof track.getCapabilities === 'function' ? track.getCapabilities() : {}
      setHasTorch(!!caps.torch)
      const video = videoRef.current
      if (!video) return
      video.srcObject = stream
      await video.play().catch(() => {})
      setChecking(false)

      // 1) BarcodeDetector nativo (Chrome Android), quando disponível.
      const BD: any = (window as any).BarcodeDetector
      if (BD) {
        try {
          const supported: string[] = typeof BD.getSupportedFormats === 'function' ? await BD.getSupportedFormats() : []
          const formats = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_39', 'code_93', 'code_128', 'itf', 'qr_code', 'data_matrix', 'pdf417']
            .filter((f) => supported.length === 0 || supported.includes(f))
          const detector = new BD({ formats })
          const tick = async () => {
            if (scannedRef.current || !streamRef.current) return
            try {
              const codes = await detector.detect(video)
              const raw = codes && codes[0] && codes[0].rawValue
              if (raw && String(raw).trim()) {
                scannedRef.current = true
                deliver(String(raw).trim())
                return
              }
            } catch { /* tenta de novo */ }
            if (!scannedRef.current && streamRef.current) window.requestAnimationFrame(tick)
          }
          window.requestAnimationFrame(tick)
          return
        } catch { /* cai para o ZXing */ }
      }

      // 2) Fallback: leitor ZXing sobre o vídeo.
      const reader = new BrowserMultiFormatReader()
      reader.decodeFromVideoElement(video, (result) => {
        if (scannedRef.current) return
        const text = result?.getText?.()?.trim()
        if (text) {
          scannedRef.current = true
          deliver(text)
        }
      }).catch(() => {
        if (!scannedRef.current) setError('Não foi possível iniciar a leitura de códigos. Digite o código manualmente.')
      })
    } catch (e: any) {
      stop()
      setChecking(false)
      const name = e?.name
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setError('Permissão de câmera necessária. O app usa a câmera apenas para escanear códigos de barras. Nenhuma imagem é armazenada.')
      } else {
        setError(e?.message || 'Não foi possível abrir a câmera. Digite o código manualmente.')
      }
    }
  }

  useEffect(() => {
    scannedRef.current = false
    start()
    return () => stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0]
    if (!track) return
    const next = !torchOn
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] } as any)
      setTorchOn(next)
    } catch { /* lanterna indisponível */ }
  }

  return (
    <div className="fullscreen-dark" style={{ zIndex: 1 }}>
      {error ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, padding: 32, gap: 12 }}>
          <Icon name="no_photography" size={56} />
          <div className="t-title-medium text-center">Permissão de câmera necessária</div>
          <div className="t-body-small text-center" style={{ color: 'rgba(255,255,255,0.8)' }}>{error}</div>
          <button type="button" className="btn btn-primary btn-full" style={{ marginTop: 8 }} onClick={start}>
            Conceder permissão
          </button>
          <button type="button" className="btn btn-text" style={{ color: '#fff' }} onClick={() => deliver(null)}>
            Voltar e digitar o código
          </button>
        </div>
      ) : (
        <>
          <video ref={videoRef} playsInline muted autoPlay style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          <div className="cam-overlay-top">
            <button type="button" className="cam-icon-btn" onClick={() => deliver(null)} aria-label="Fechar">
              <Icon name="close" size={28} />
            </button>
            {hasTorch && (
              <button type="button" className="cam-icon-btn" onClick={toggleTorch} aria-label={torchOn ? 'Desligar lanterna' : 'Ligar lanterna'}>
                <Icon name={torchOn ? 'flash_on' : 'flash_off'} filled size={28} />
              </button>
            )}
          </div>
          {checking && (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Spinner white />
            </div>
          )}
          <div className="cam-hint">Posicione o código de barras dentro da área da câmera</div>
        </>
      )}
    </div>
  )
}
