import { useState } from 'react'
import { Activity, Cable, Monitor, Smartphone, Zap } from 'lucide-react'
import { getDeviceLabel, isWebUsbSupported, requestAndroidDevice } from './adb/usb'

export default function App() {
  const [deviceName, setDeviceName] = useState<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle')
  const [error, setError] = useState<string | null>(null)

  async function connectDevice() {
    setStatus('connecting')
    setError(null)
    try {
      const device = await requestAndroidDevice()
      setDeviceName(getDeviceLabel(device))
      setStatus('connected')
    } catch (err) {
      setStatus('error')
      setError(err instanceof Error ? err.message : 'No se pudo seleccionar el dispositivo.')
    }
  }

  const supported = isWebUsbSupported()

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="scrcpy web inicio">
          <span className="brand-mark"><Activity size={19} /></span>
          <span>scrcpy<span className="brand-light">web</span></span>
          <span className="version">PRE-ALPHA</span>
        </a>
        <div className="browser-status"><span className={supported ? 'dot online' : 'dot'} />{supported ? 'WebUSB disponible' : 'WebUSB no disponible'}</div>
      </header>

      <section className="hero">
        <div className="eyebrow"><span /> ANDROID · USB · LOW LATENCY</div>
        <h1>Tu Android.<br /><span>Directo en el navegador.</span></h1>
        <p className="intro">Duplica y controla tu dispositivo Android desde Chrome o Edge. Sin instalar una aplicación de escritorio.</p>

        <section className="connect-card">
          <div className="card-heading">
            <div className="device-icon"><Smartphone size={22} /></div>
            <div><h2>Conectar dispositivo</h2><p>Conecta tu Android por USB con la depuración USB activada.</p></div>
          </div>
          <div className="connection-row">
            <div className="usb-symbol"><Cable size={17} /></div>
            <div className="connection-copy"><strong>{deviceName ?? 'Dispositivo Android'}</strong><span>{status === 'connected' ? 'Dispositivo seleccionado' : 'Esperando conexión USB'}</span></div>
            <span className={status === 'connected' ? 'state connected' : 'state'}>{status === 'connected' ? 'SELECCIONADO' : 'SIN CONECTAR'}</span>
          </div>
          <button className="connect-button" onClick={connectDevice} disabled={!supported || status === 'connecting'}>
            {status === 'connecting' ? 'Esperando dispositivo…' : status === 'connected' ? 'Seleccionar otro dispositivo' : 'Seleccionar dispositivo USB'}
            <span>↗</span>
          </button>
          {error && <p className="error-message">{error}</p>}
          <p className="permission-note">El navegador solicitará permiso para acceder al dispositivo USB.</p>
        </section>

        <div className="feature-grid">
          <div className="feature"><Zap size={17} /><div><strong>Hasta 120 FPS</strong><span>Objetivo de alta fluidez</span></div></div>
          <div className="feature"><Monitor size={17} /><div><strong>Imagen en tiempo real</strong><span>Decodificación en el navegador</span></div></div>
          <div className="feature"><Cable size={17} /><div><strong>Conexión USB</strong><span>WebUSB, sin servidor local</span></div></div>
        </div>
      </section>
      <footer><span>SCRCPY WEB</span><span>El streaming y control ADB todavía están en desarrollo.</span></footer>
    </main>
  )
}