import type { Adb } from '@yume-chan/adb'
import { ReadableStream } from '@yume-chan/stream-extra'
import { AdbScrcpyClient, AdbScrcpyOptionsLatest } from '@yume-chan/adb-scrcpy'
import {
  AndroidMotionEventAction,
  AndroidMotionEventButton,
  DefaultServerPath,
  ScrcpyInstanceId,
  ScrcpyPointerId,
} from '@yume-chan/scrcpy'
import {
  BitmapVideoFrameRenderer,
  WebCodecsVideoDecoder,
  WebGLVideoFrameRenderer,
} from '@yume-chan/scrcpy-decoder-webcodecs'

const SERVER_URL = '/vendor/scrcpy-server-v3.3.3'
const SERVER_SHA256 = '7e70323ba7f259649dd4acce97ac4fefbae8102b2c6d91e2e7be613fd5354be0'

export interface StreamSettings {
  maxFps: number
  maxSize: number
}

export interface MirroringSession {
  videoEnded: Promise<void>
  injectTouch(
    action: AndroidMotionEventAction,
    x: number,
    y: number,
    screenWidth: number,
    screenHeight: number,
    buttons: number,
  ): Promise<void>
  stop(): Promise<void>
}

async function loadServer(): Promise<Uint8Array> {
  const response = await fetch(SERVER_URL)
  if (!response.ok) throw new Error(`No se pudo descargar scrcpy-server (${response.status}).`)
  const bytes = new Uint8Array(await response.arrayBuffer())
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
    .map(value => value.toString(16).padStart(2, '0')).join('')
  if (digest !== SERVER_SHA256) throw new Error('La verificación SHA-256 de scrcpy-server falló.')
  return bytes
}

export async function startMirroring(
  adb: Adb,
  canvas: HTMLCanvasElement,
  settings: StreamSettings,
): Promise<MirroringSession> {
  const serverBytes = await loadServer()
  const serverStream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(serverBytes)
      controller.close()
    },
  })
  await AdbScrcpyClient.pushServer(adb, serverStream, DefaultServerPath)

  const options = new AdbScrcpyOptionsLatest({
    scid: ScrcpyInstanceId.random(),
    logLevel: 'info',
    video: true,
    audio: false,
    control: true,
    cleanup: true,
    maxSize: settings.maxSize,
    maxFps: settings.maxFps,
    videoBitRate: 8_000_000,
    videoCodec: 'h264',
    sendDeviceMeta: true,
    sendCodecMeta: true,
    sendFrameMeta: true,
  })

  const client = await AdbScrcpyClient.start(adb, DefaultServerPath, options)
  try {
    const video = await client.videoStream
    if (!video) throw new Error('scrcpy no inició el flujo de vídeo.')
    const controller = client.controller
    if (!controller) throw new Error('El canal de control nativo de scrcpy no está disponible.')
    const renderer = WebGLVideoFrameRenderer.isSupported
      ? new WebGLVideoFrameRenderer(canvas)
      : new BitmapVideoFrameRenderer(canvas)
    const decoder = new WebCodecsVideoDecoder({
      codec: video.metadata.codec,
      renderer,
    })
    const videoEnded = video.stream.pipeTo(decoder.writable)
    videoEnded.catch(() => {})
    return {
      videoEnded,
      injectTouch(action, x, y, screenWidth, screenHeight, buttons) {
        return controller.injectTouch({
          action,
          pointerId: ScrcpyPointerId.Finger,
          pointerX: x,
          pointerY: y,
          videoWidth: screenWidth,
          videoHeight: screenHeight,
          pressure: action === AndroidMotionEventAction.Up ? 0 : 1,
          actionButton: AndroidMotionEventButton.Primary,
          buttons,
        })
      },
      async stop() {
        try { await client.close() } finally { decoder.dispose() }
      },
    }
  } catch (error) {
    await client.close().catch(() => {})
    throw error
  }
}
