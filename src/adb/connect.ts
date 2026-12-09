import { Adb, AdbDaemonTransport } from '@yume-chan/adb'
import AdbWebCredentialStore from '@yume-chan/adb-credential-web'
import { AdbDaemonWebUsbDeviceManager } from '@yume-chan/adb-daemon-webusb'

export interface AndroidConnection {
  adb: Adb
  name: string
}

export async function connectAndroid(): Promise<AndroidConnection | undefined> {
  const manager = AdbDaemonWebUsbDeviceManager.BROWSER
  if (!manager) throw new Error('WebUSB no está disponible. Abre esta página en Chrome o Edge mediante HTTPS.')
  const device = await manager.requestDevice()
  if (!device) return undefined

  const connection = await device.connect()
  const transport = await AdbDaemonTransport.authenticate({
    serial: device.serial,
    connection,
    credentialStore: new AdbWebCredentialStore('scrcpy-web'),
  })
  const adb = new Adb(transport)
  const name = adb.banner.model || adb.banner.product || device.name || 'Android conectado'
  return { adb, name }
}