export type UsbConnectionState = 'unsupported' | 'disconnected' | 'connected'

export function isWebUsbSupported(): boolean {
  return typeof navigator !== 'undefined' && 'usb' in navigator
}

export async function requestAndroidDevice(): Promise<USBDevice> {
  if (!isWebUsbSupported()) {
    throw new Error('WebUSB no está disponible. Usa Chrome o Edge en un contexto HTTPS.')
  }

  // Android ADB interface: vendor-specific class, ADB subclass/protocol.
  return navigator.usb.requestDevice({
    filters: [{ classCode: 0xff, subclassCode: 0x42, protocolCode: 0x01 }],
  })
}

export function getDeviceLabel(device: USBDevice): string {
  const vendor = device.manufacturerName ?? 'Dispositivo USB'
  const product = device.productName ?? 'Android'
  return `${vendor} · ${product}`
}