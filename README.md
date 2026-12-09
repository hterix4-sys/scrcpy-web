# scrcpy-web

Browser-based Android mirroring and control using WebUSB and the scrcpy protocol.

## Current status

This repository contains the initial React + TypeScript + Vite interface and a first WebUSB device-selection step.

**Not implemented yet:** ADB authentication and transport, scrcpy-server startup, video/audio streaming, decoding, touch and keyboard input. Selecting a USB device does not mean that screen mirroring is working yet.

## Requirements

- Chrome or Edge with WebUSB support.
- A secure context (HTTPS or localhost).
- Android device with Developer options and USB debugging enabled.
- USB data cable.

## Development

```bash
npm install
npm run dev
```

Create a production build:

```bash
npm run build
```

## Planned milestones

1. WebUSB device discovery and ADB interface handling.
2. ADB authentication and shell/sync transport.
3. Start a version-matched scrcpy-server on Android.
4. Receive and decode H.264 video with WebCodecs.
5. Render frames efficiently and add touch/keyboard control.
6. Add H.265 where browser/device support permits, then tune for high refresh rates.

## Important notes

- WebUSB requires an explicit user permission and a secure browser context.
- The browser must be able to claim the Android ADB USB interface. Driver configuration can affect access on Windows.
- The scrcpy client/server protocol is version-sensitive; keep the server binary and client implementation aligned.
- 120 FPS is a performance target, not a guarantee. Actual results depend on the phone, browser, USB connection, codec and display.
