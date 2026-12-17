# Moody · 心情小窗

**Moody is a free, open-source healing desktop widget for Windows 10 and 11 (x64).** It stays on your desktop as a 320×420 frameless, rounded, pastel glass window for mood check-ins, fleeting thoughts, a short to-do list, a daily comforting quote and a focus countdown. All data is saved locally — no account, no cloud, no telemetry.

**Moody（心情小窗）** 是一款开源的 Windows 桌面治愈系悬浮小应用：淡蓝到淡粉的渐变毛玻璃界面，包含心情打卡、碎碎念、简短待办、每日治愈短句与专注倒计时，全部数据本地持久化保存。[阅读中文指南](README.zh-CN.md)

[Download for Windows x64](../../releases/download/v1.0.0/Moody-Setup-1.0.0-Windows.exe) · [Project website](https://diana-mcc.github.io/Moody-Desktop/) · [FAQ](docs/faq.md) · [Architecture](docs/architecture.md) · [Diana-mcc/Moody-Desktop](https://github.com/Diana-mcc/Moody-Desktop)

---

## How do I get Moody on my Windows desktop?

1. Download the [v1.0.0 Windows installer](../../releases/download/v1.0.0/Moody-Setup-1.0.0-Windows.exe) (Windows 10 or 11, x64). The NSIS wizard is in Simplified Chinese, installs for the current user and needs no administrator rights. The installer is unsigned; see [Downloads and verification](#downloads-and-verification).
2. Start **Moody**. A 320×420 rounded window appears on top of your desktop. Drag it by the top bar; it stays above other windows by default. Click the `–` button to hide it to the system tray, and click the tray icon to bring it back.
3. Press the collapse button to shrink Moody into a 76×320 vertical strip, or use the tray menu to toggle **always on top**, **start with Windows** and **quit**.

A portable build is also produced by `npm run pack`: `dist/win-unpacked/Moody.exe` runs without installing.

## What can I do with Moody?

### Check in with a mood

Pick one of the mood faces on the **Today** tab. Moody stores one entry per calendar day, shows your current streak and draws a seven-day bar so a week of feelings is visible at a glance. Changing your mind simply overwrites today's entry.

### Write down fleeting thoughts

**Notes** (碎碎念) keeps short, low-pressure journal entries with timestamps. Up to 30 notes are retained locally; delete any entry with one click. There are no folders, tags or required prompts.

### Keep a short to-do list

**List** holds up to 20 short tasks with a progress counter. Add with Enter, tick to complete, and clear finished items in one action. It is deliberately small — a calming companion, not a project manager.

### Read a daily comforting quote

Moody shows one of 24 short healing quotes per day, selected deterministically from the date, and offers a **换一句** button for another. The quote is cached by date so it stays stable through restarts.

### Run a focus countdown

**Focus** offers preset and custom durations with a circular progress ring. The remaining time is stored as an absolute `endAt` timestamp, so the countdown keeps running correctly across app restarts. On completion Moody plays a gentle chime and shows a system notification.

## Window controls at a glance

| Control | Action |
| --- | --- |
| Drag the top bar | Move the frameless window |
| Collapse button | Toggle between 320×420 and 76×320 |
| `–` / `×` | Hide to the system tray instead of quitting |
| Tray icon | Show / hide the window, toggle always-on-top, autostart, quit |
| Bottom tabs | Today · Notes · List · Focus |

## Frequently asked questions

**What is Moody?**
Moody is an Electron-based, local-first desktop widget for Windows 10/11 that combines a mood tracker, micro-journal, short to-do list, daily affirmation and focus timer in one small pastel glass window.

**Does Moody work offline? Where does it save my data?**
Yes. Moody has no network requests at runtime. Moods, notes, todos, quote state and timer state are written to `%APPDATA%\Moody\moody-data.json`; window position and collapse state go to `%APPDATA%\Moody\moody-window.json`. Writes use a temporary file plus atomic rename with 120 ms coalescing, so a crash cannot corrupt the store. Keep that folder when upgrading.

**Does Moody collect telemetry or require an account?**
No. There is no login, no analytics, no telemetry and no external service. Everything runs in the local Electron process.

**Which Windows versions are supported?**
Windows 10 and Windows 11, 64-bit. The installer targets `x64` and uses `requestedExecutionLevel: asInvoker`, so it runs as a normal user.

**Why does Windows warn about an unknown publisher?**
The installer is unsigned. Windows may show a SmartScreen warning; choose **More info → Run anyway**, or verify the SHA-256 checksum below before running it.

**Can I build the installer myself?**
Yes. See [Build from source](#build-from-source). The first build needs internet access to download Electron, electron-builder and NSIS tooling.

## Downloads and verification

The v1.0.0 Windows installer is **unsigned** and 78,417,628 bytes. Verify it in PowerShell before running:

```powershell
Get-FileHash .\Moody-Setup-1.0.0-Windows.exe -Algorithm SHA256
```

Expected SHA-256: `83e21b2bf350154915d76b1cbed191eb704c321c4135a85c3fb36063ab3b5131`

[Release notes and all downloads](../../releases/tag/v1.0.0) · [Report a bug](../../issues)

## Build from source

Use Windows x64 and Node.js 22 or later. Node 22.22.2 and npm were used for the reference build.

```bash
git clone https://github.com/Diana-mcc/Moody-Desktop.git
cd Moody-Desktop
npm ci
npm start          # run the development app
npm run dist       # produces the NSIS installer and dist/win-unpacked/
```

`electron-builder.yml` defines the NSIS target (Simplified Chinese, `oneClick: false`, per-user install, desktop and Start Menu shortcuts), the artifact name `Moody-Setup-${version}-Windows.exe`, and the application icon. `.npmrc` points npm, Electron and electron-builder binaries at npmmirror for faster downloads in mainland China; delete it to use the default registries. `build.bat` is a one-click alternative on Windows.

Icon assets are generated from scratch by `scripts/make_icons.py` using only the Python standard library — it writes a multi-size `icon.ico`, `icon.png` and `tray.png`.

## Project structure

| Path | Responsibility |
| --- | --- |
| `src/main/main.js` | Frameless transparent window, drag, collapse animation, tray, single-instance lock, always-on-top, autostart |
| `src/main/preload.js` | `contextBridge` API exposing a narrow, typed IPC surface |
| `src/main/store.js` | Zero-dependency JSON persistence with atomic writes and debounced flush |
| `src/renderer/` | `index.html`, `styles.css`, `app.js` — the glass UI and the five features |
| `assets/` | Application, installer and tray icons |
| `docs/` | Project website, FAQ, architecture notes, `llms.txt` |
| `electron-builder.yml` | Windows NSIS packaging configuration |

**Tech stack:** Electron 31.7.7, electron-builder 26.0.12, vanilla HTML/CSS/JavaScript (no frontend framework), Node.js `fs` for storage, NSIS for the installer. MIT licensed.

## License and credits

Moody's code is available under the [MIT License](LICENSE). It uses [Electron](https://www.electronjs.org/) and [electron-builder](https://www.electron.build/). The pastel glass visual language — `#D7EBFA` to `#FCE4EF` gradient, `#A7C7E7` / `#F6B7CF` accents and `rgba(255,255,255,0.6)` cards — is defined in `src/renderer/styles.css`. The 24 healing quotes are short original lines included in `src/renderer/app.js`.
