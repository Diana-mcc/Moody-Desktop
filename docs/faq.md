# Moody — Frequently Asked Questions

Short, direct answers. For the full guide see the [English README](../README.md) and the [中文指南](../README.zh-CN.md).

## What is Moody?

Moody is a free, open-source Electron desktop widget for Windows 10 and 11. It places a 320×420 frameless rounded pastel glass window on the desktop containing a mood tracker, a micro-journal, a short to-do list, a daily healing quote and a focus countdown.

## Does Moody work offline? Where does it save my data?

Yes. Moody makes no network requests at runtime. Moods, notes, todos, quote state and timer state are saved to `%APPDATA%\Moody\moody-data.json`; window position and collapse state to `%APPDATA%\Moody\moody-window.json`. Writes use a temporary file plus atomic rename with 120 ms coalescing, so a crash cannot corrupt the store. Keep that folder when upgrading.

## Does Moody collect telemetry or require an account?

No. There is no login, no analytics, no telemetry and no external service. Everything runs in the local Electron process.

## Which Windows versions are supported?

Windows 10 and Windows 11, 64-bit. The NSIS installer targets `x64` and uses `requestedExecutionLevel: asInvoker`, so it installs for the current user without administrator rights.

## Why does Windows warn about an unknown publisher?

The installer is unsigned. Choose **More info → Run anyway**, or verify the SHA-256 checksum before running it:

```powershell
Get-FileHash .\Moody-Setup-1.0.0-Windows.exe -Algorithm SHA256
```

Expected: `83e21b2bf350154915d76b1cbed191eb704c321c4135a85c3fb36063ab3b5131`

## Can I run Moody without installing?

Yes. `npm run pack` produces `dist/win-unpacked/Moody.exe`; run it directly from that folder (keep the surrounding DLLs and `resources/` in place).

## How do I collapse or hide the window?

Drag the top bar to move it. The collapse button toggles between 320×420 and 76×320. `–` and `×` hide the window to the system tray instead of quitting; click the tray icon to bring it back. The tray menu also toggles always-on-top and autostart, and has a Quit item.

## Does the countdown survive a restart?

Yes. The remaining time is stored as an absolute `endAt` timestamp rather than a decremented counter, so Moody recomputes the remaining time on launch.

## How many notes, todos and quotes are there?

Up to 30 notes, up to 20 todos, 24 original healing quotes (one per day, date-stable, with a "换一句" button), and one mood entry per calendar day with a seven-day bar chart.

## Can I build the installer myself?

Yes, on Windows x64 with Node.js 22 or later: `npm ci`, then `npm run dist`. The first build downloads Electron, electron-builder and NSIS tooling. `.npmrc` points to npmmirror for mainland-China networks; delete it for default registries.

## What license is Moody under?

MIT. It uses Electron and electron-builder; no third-party UI framework or runtime service.
