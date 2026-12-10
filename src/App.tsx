import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Activity, Cable, Monitor, Smartphone, Zap, Square, Maximize2 } from 'lucide-react'
import { connectAndroid, type AndroidConnection } from './adb/connect'
import { startMirroring, type MirroringSession } from './scrcpy/session'
import { AndroidMotionEventAction, AndroidMotionEventButton } from '@yume-chan/scrcpy'

type Phase = 'idle' | 'connecting' | 'ready' | 'starting' | 'streaming' | 'error'

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const connectionRef = useRef<AndroidConnection | null>(null)
  const sessionRef = useRef<MirroringSession | null>(null)
  const pointerRef = useRef<{x:number;y:number} | null>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [deviceName, setDeviceName] = useState('Dispositivo Android')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('Conecta tu teléfono para comenzar.')
  const [fps, setFps] = useState(60)
  const [maxSize, setMaxSize] = useState(1600)
  const supported = typeof navigator !== 'undefined' && 'usb' in navigator && 'VideoDecoder' in window

  useEffect(() => () => {
    void sessionRef.current?.stop()
    void connectionRef.current?.adb.close()
  }, [])

  async function connectDevice() {
    setPhase('connecting')
    setError('')
    setMessage('Esperando el permiso USB y la autorización ADB del teléfono…')
    try {
      const connection = await connectAndroid()
      if (!connection) {
        setPhase('idle')
        setMessage('No se seleccionó ningún dispositivo.')
        return
      }
      connectionRef.current = connection
      setDeviceName(connection.name)
      setPhase('ready')
      setMessage('ADB conectado. Ya puedes iniciar la duplicación.')
    } catch (err) {
      setPhase('error')
      setError(err instanceof Error ? err.message : 'No se pudo conectar por ADB.')
      setMessage('La conexión no se pudo completar.')
    }
  }

  async function startStream() {
    const connection = connectionRef.current
    const canvas = canvasRef.current
    if (!connection || !canvas) return
    setPhase('starting')
    setError('')
    setMessage('Preparando scrcpy y el decodificador de vídeo…')
    try {
      const session = await startMirroring(connection.adb, canvas, { maxFps: fps, maxSize })
      sessionRef.current = session
      setPhase('streaming')
      setMessage('Duplicación activa. Haz clic o arrastra sobre la pantalla para controlarla.')
      void session.videoEnded.catch((err) => {
        if (sessionRef.current !== session) return
        setPhase('error')
        setError(err instanceof Error ? err.message : 'El flujo de vídeo se interrumpió.')
      })
    } catch (err) {
      setPhase('error')
      setError(err instanceof Error ? err.message : 'No se pudo iniciar scrcpy.')
      setMessage('No se pudo iniciar la duplicación.')
    }
  }

  async function stopStream() {
    const current = sessionRef.current
    sessionRef.current = null
    await current?.stop()
    setPhase(connectionRef.current ? 'ready' : 'idle')
    setMessage('Duplicación detenida.')
  }

  async function runInput(command: string) {
    const adb = connectionRef.current?.adb
    if (!adb || phase !== 'streaming') return
    try {
      const process = await adb.subprocess.noneProtocol.spawn(command)
      const reader = process.output.getReader()
      try {
        while (!(await reader.read()).done) { /* drain command output */ }
        await process.exited
      } finally {
        reader.releaseLock()
        await process.kill()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar la entrada al teléfono.')
    }
  }

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(event.currentTarget.width - 1, Math.round((event.clientX - rect.left) / rect.width * event.currentTarget.width))),
      y: Math.max(0, Math.min(event.currentTarget.height - 1, Math.round((event.clientY - rect.top) / rect.height * event.currentTarget.height))),
    }
  }

  function pointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    if (phase !== 'streaming') return
    event.currentTarget.setPointerCapture(event.pointerId)
    const position = point(event)
    pointerRef.current = position
    const canvas = event.currentTarget
    void sessionRef.current?.injectTouch(
      AndroidMotionEventAction.Down,
      position.x,
      position.y,
      canvas.width,
      canvas.height,
      AndroidMotionEventButton.Primary,
    )
  }

  function pointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!pointerRef.current || phase !== 'streaming') return
    const position = point(event)
    pointerRef.current = position
    const canvas = event.currentTarget
    void sessionRef.current?.injectTouch(
      AndroidMotionEventAction.Move,
      position.x,
      position.y,
      canvas.width,
      canvas.height,
      AndroidMotionEventButton.Primary,
    )
  }

  function pointerUp(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!pointerRef.current || phase !== 'streaming') return
    const position = point(event)
    pointerRef.current = null
    const canvas = event.currentTarget
    void sessionRef.current?.injectTouch(
      AndroidMotionEventAction.Up,
      position.x,
      position.y,
      canvas.width,
      canvas.height,
      0,
    )
  }

  function keyDown(event: KeyboardEvent<HTMLCanvasElement>) {
    const keyCodes: Record<string,string> = {
      Enter:'KEYCODE_ENTER', Escape:'KEYCODE_BACK', Backspace:'KEYCODE_DEL',
      ArrowUp:'KEYCODE_DPAD_UP', ArrowDown:'KEYCODE_DPAD_DOWN',
      ArrowLeft:'KEYCODE_DPAD_LEFT', ArrowRight:'KEYCODE_DPAD_RIGHT',
      Home:'KEYCODE_HOME', ' ':'KEYCODE_SPACE', Tab:'KEYCODE_TAB',
    }
    const code = keyCodes[event.key]
    if (code && phase === 'streaming') {
      event.preventDefault()
      void runInput(`input keyevent ${code}`)
    }
  }

  async function fullscreen() {
    const canvas = canvasRef.current
    if (!canvas) return
    if (document.fullscreenElement) await document.exitFullscreen()
    else await canvas.requestFullscreen()
  }

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="scrcpy web inicio">
          <span className="brand-mark"><Activity size={19} /></span>
          <span>scrcpy<span className="brand-light">web</span></span>
          <span className="version">BETA</span>
        </a>
        <div className="browser-status"><span className={supported ? 'dot online' : 'dot'} />{supported ? 'WebUSB + WebCodecs disponibles' : 'Usa Chrome o Edge actualizado'}</div>
      </header>

      <section className="hero">
        <div className="eyebrow"><span /> ANDROID · USB · LOW LATENCY</div>
        <h1>Tu Android.<br /><span>Directo en el navegador.</span></h1>
        <p className="intro">Duplica y controla tu dispositivo Android desde Chrome o Edge. La conexión con el teléfono se realiza directamente por USB.</p>

        <section className="connect-card">
          <div className="card-heading">
            <div className="device-icon"><Smartphone size={22} /></div>
            <div><h2>Conexión Android</h2><p>Activa las opciones de desarrollador y la depuración USB en tu teléfono.</p></div>
          </div>
          <div className="connection-row">
            <div className="usb-symbol"><Cable size={17} /></div>
            <div className="connection-copy"><strong>{deviceName}</strong><span>{message}</span></div>
            <span className={phase === 'streaming' ? 'state connected' : 'state'}>{phase === 'streaming' ? 'EN DIRECTO' : phase === 'ready' ? 'ADB LISTO' : phase.toUpperCase()}</span>
          </div>
          <div className="actions">
            <button className="connect-button" onClick={connectDevice} disabled={!supported || phase === 'connecting' || phase === 'starting' || phase === 'streaming'}>
              {phase === 'connecting' ? 'Conectando…' : connectionRef.current ? 'Conectar otro dispositivo' : 'Conectar por USB'} <span>↗</span>
            </button>
            {phase === 'ready' && <button className="secondary-button" onClick={startStream}>Iniciar pantalla</button>}
            {phase === 'streaming' && <button className="secondary-button" onClick={stopStream}><Square size={14}/> Detener</button>}
          </div>
          {error && <p className="error-message">{error}</p>}
          <p className="permission-note">Acepta «Permitir depuración USB» en la pantalla del teléfono cuando aparezca.</p>
        </section>

        <section className="screen-card">
          <div className="screen-heading">
            <div><strong><Monitor size={15}/> Pantalla del dispositivo</strong><span>{phase === 'streaming' ? 'H.264 · WebCodecs · USB' : 'Vista previa en espera'}</span></div>
            <div className="screen-tools">
              <label>FPS <select value={fps} onChange={e=>setFps(Number(e.target.value))} disabled={phase==='streaming'}><option value={30}>30</option><option value={60}>60</option><option value={120}>120</option></select></label>
              <label>Resolución <select value={maxSize} onChange={e=>setMaxSize(Number(e.target.value))} disabled={phase==='streaming'}><option value={1024}>1024</option><option value={1600}>1600</option><option value={1920}>1920</option></select></label>
              <button className="icon-button" onClick={fullscreen} title="Pantalla completa"><Maximize2 size={15}/></button>
            </div>
          </div>
          <div className="screen-viewport">
            <canvas ref={canvasRef} tabIndex={0} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onKeyDown={keyDown} aria-label="Pantalla Android: clic para tocar, arrastra para deslizar"/>
            {phase !== 'streaming' && <div className="screen-placeholder"><Smartphone size={30}/><span>{phase === 'starting' ? 'Iniciando flujo de vídeo…' : 'La pantalla aparecerá aquí'}</span></div>}
          </div>
          <p className="screen-hint">Clic = toque · Arrastrar = deslizar · Teclado: Enter, Escape y flechas</p>
        </section>

        <div className="feature-grid">
          <div className="feature"><Zap size={17} /><div><strong>60 FPS iniciales</strong><span>120 FPS disponibles para probar</span></div></div>
          <div className="feature"><Monitor size={17} /><div><strong>Decodificación H.264</strong><span>WebCodecs en el navegador</span></div></div>
          <div className="feature"><Cable size={17} /><div><strong>Sin puente local</strong><span>WebUSB directo desde Chrome/Edge</span></div></div>
        </div>
      </section>
      <footer><span>SCRCPY WEB</span><span>Vídeo y entrada táctil en desarrollo temprano · Audio desactivado</span></footer>
    </main>
  )
}