# scrcpy-web

Browser-based Android screen mirroring over WebUSB, ADB and the scrcpy protocol.

## Current implementation

- WebUSB device chooser through `@yume-chan/adb-daemon-webusb`.
- ADB RSA authentication with a browser credential store (IndexedDB).
- Bundled scrcpy-server 3.3.3, verified by SHA-256 before deployment to Android.
- H.264 video stream decoded with WebCodecs and rendered through WebGL when available.
- Initial stream defaults: 60 FPS, 1600 px maximum dimension, 8 Mbps, audio off.
- Basic touch input (tap/swipe) and navigation key input via ADB shell commands.

## Requirements

- Desktop Chrome or Edge with WebUSB and WebCodecs.
- HTTPS in production, or localhost for development.
- Android with Developer options and USB debugging enabled.
- Data-capable USB cable. Unlock the phone and accept the RSA debugging prompt.

## Run locally

```bash
npm install
npm run dev
npm run build
```

## Notes

The first stream implementation uses the stable ya-webadb 2.x packages with scrcpy-server 3.3.3. The scrcpy client/server protocol is version-sensitive; keep these versions aligned. The browser requests USB access and stores the ADB key locally in the browser origin. It does not use a Windows ADB process or a backend to carry the video.

On Windows, close native ADB/scrcpy and other programs that may own the USB interface. Depending on the phone's USB driver, Windows may need a WinUSB-compatible driver for WebUSB to claim the ADB interface.

60 FPS is the default for stability. 120 FPS is an optional setting and depends on the phone encoder, USB link, browser decoder and display refresh rate. It is not guaranteed.

## Third-party components

- [scrcpy](https://github.com/Genymobile/scrcpy), including scrcpy-server 3.3.3, is by Genymobile and distributed under Apache-2.0.
- [ya-webadb](https://github.com/yume-chan/ya-webadb) provides the browser-side ADB and scrcpy protocol libraries.
- See package metadata for each dependency's license.
