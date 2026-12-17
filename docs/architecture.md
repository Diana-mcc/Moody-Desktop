# Moody — Architecture

Moody is a small Electron application with no frontend framework and no runtime dependencies beyond Electron itself.

## Process model

| Layer | File | Responsibility |
| --- | --- | --- |
| Main process | `src/main/main.js` | `BrowserWindow` creation, IPC handlers, tray, drag, collapse animation, single-instance lock, always-on-top, autostart |
| Preload | `src/main/preload.js` | `contextBridge.exposeInMainWorld('moody', api)` — a narrow, explicit API surface |
| Persistence | `src/main/store.js` | Zero-dependency JSON store with atomic writes |
| Renderer | `src/renderer/index.html`, `styles.css`, `app.js` | UI, state rendering, the five features |

`contextIsolation` is on and `nodeIntegration` is off in the renderer. All filesystem access goes through IPC exposed by the preload bridge.

## Window

- `frame: false`, `transparent: true`, `resizable: false`; CSS `border-radius: 22px` produces the rounded corners.
- Default size 320×420, always-on-top by default. The collapse animation runs in 12 eased steps to 76×320 while keeping the right edge anchored.
- The top bar is the drag region. Closing is intercepted into `hide()`; the tray icon and its context menu restore, toggle flags or quit.
- `app.requestSingleInstanceLock()` focuses the existing window on a second launch.
- Position and collapsed state persist in `moody-window.json`.

## Persistence

`src/main/store.js` implements a `Store` class over `fs`:

- On construction, read the JSON file (or `DEFAULT_DATA` if absent) and merge missing keys so older data files upgrade cleanly.
- `set()` writes to a temporary file then `rename()`s it into place — atomic on NTFS, so a crash never leaves a half-written store.
- Writes are coalesced with a 120 ms debounce; `flush()` forces an immediate write, called before quit.
- Data file: `%APPDATA%\Moody\moody-data.json`. Shape: `version`, `moods` (keyed by `YYYY-MM-DD`), `notes`, `todos`, `quote`/`quoteDate`, `timer` (`duration`, `remaining`, `endAt`, `running`, `label`), `tab`.

## Timer correctness

The countdown stores an absolute `endAt` epoch timestamp. On launch the renderer recomputes `remaining = endAt - Date.now()`; no interval state is persisted. Completion fires a WebAudio chime and an Electron `Notification`.

## Packaging

`electron-builder.yml`:

- `appId`, `productName: Moody`, `artifactName: Moody-Setup-${version}-Windows.${ext}`
- `win.target: nsis`, `arch: x64`, `requestedExecutionLevel: asInvoker`, `verifyUpdateCodeSignature: false`
- NSIS: `oneClick: false`, `perMachine: false`, `allowToChangeInstallationDirectory: true`, `language: 2052` (Simplified Chinese), desktop and Start Menu shortcuts, `runAfterFinish: true`
- `files` excludes build artefacts; `asar` packaging is on.

`.npmrc` sets `registry`, `ELECTRON_MIRROR` and `ELECTRON_BUILDER_BINARIES_MIRROR` to npmmirror mirrors for mainland-China networks.

`scripts/make_icons.py` generates `assets/icon.ico` (7 sizes), `icon.png` and `tray.png` using only the Python standard library (PNG and ICO containers written by hand).

## Visual system

Defined in `src/renderer/styles.css`: linear gradient `#D7EBFA → #FCE4EF`, `backdrop-filter: blur()` glass surfaces, accent colors `#A7C7E7` and `#F6B7CF`, cards at `rgba(255,255,255,0.6)`, soft shadows and low-contrast text. Four bottom tabs: Today / Notes / List / Focus.
