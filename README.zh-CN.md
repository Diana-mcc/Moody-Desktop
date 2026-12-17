# Moody · 心情小窗（中文指南）

**Moody 是一款免费、开源的 Windows 10/11（x64）治愈系桌面悬浮小应用。** 它以 320×420 的无边框圆角毛玻璃窗口常驻桌面，提供心情打卡、碎碎念记录、简短待办清单、每日治愈短句和专注倒计时，所有数据本地持久化，无需账号、不联网、不上传。

[English README](README.md) · [下载 Windows 安装包](../../releases/download/v1.0.0/Moody-Setup-1.0.0-Windows.exe) · [项目主页](https://diana-mcc.github.io/Moody-Desktop/) · [常见问题](docs/faq.md) · [技术架构](docs/architecture.md)

## 怎么把 Moody 放到桌面上？

1. 下载 [v1.0.0 Windows 安装包](../../releases/download/v1.0.0/Moody-Setup-1.0.0-Windows.exe)（Windows 10/11，64 位）。NSIS 安装向导为简体中文，仅当前用户安装，无需管理员权限。安装包未签名，见[下载与校验](#下载与校验)。
2. 启动 **Moody**，桌面上出现 320×420 的圆角小窗。拖动顶部栏即可移动；默认置顶。点 `–` 隐藏到系统托盘，点托盘图标再呼出。
3. 点折叠按钮可收窄为 76×320 的竖条；托盘菜单里可切换「置顶」「开机自启」和「退出」。

`npm run pack` 还会生成免安装版 `dist/win-unpacked/Moody.exe`，双击即可运行。

## 界面与视觉

- 背景：`#D7EBFA` 淡蓝 → `#FCE4EF` 淡粉柔和渐变，叠加 `backdrop-filter` 毛玻璃
- 强调色：低饱和淡蓝 `#A7C7E7` 与淡粉 `#F6B7CF`
- 卡片：`rgba(255,255,255,0.6)` 半透明白
- 整体浅色、柔和、不刺眼；底部四个分页：今日 / 心事 / 清单 / 专注

## 五个功能

| 功能 | 说明 |
| --- | --- |
| 心情打卡 | 每天一条，按日期存储；显示连续打卡天数与近 7 日条形图，当天可改 |
| 碎碎念 | 带时间戳的短记录，最多保留 30 条，一键删除，无标签无压力 |
| 简短待办 | 最多 20 条，回车添加、勾选完成、一键清除已完成，带进度计数 |
| 每日治愈短句 | 24 条原创短句，按日期确定性选取，可「换一句」，重启后保持稳定 |
| 专注倒计时 | 预设与自定义时长、圆环进度、结束提示音与系统通知；`endAt` 时间戳持久化，重启后续算 |

## 常见问题

**Moody 是什么？**
一个基于 Electron、本地优先的 Windows 桌面悬浮小组件，把心情记录、微日记、简短待办、每日治愈短句与专注计时合并在一个淡彩毛玻璃小窗里。

**离线能用吗？数据存在哪？**
能。运行时不发起任何网络请求。数据写入 `%APPDATA%\Moody\moody-data.json`，窗口位置与折叠状态写入 `%APPDATA%\Moody\moody-window.json`。采用临时文件 + 原子重命名、120ms 合并写入，崩溃不会写坏数据。升级时保留该文件夹即可。

**会不会收集数据或需要登录？**
不会。无账号、无统计、无遥测、无外部服务。

**Windows SmartScreen 提示「未知发布者」？**
安装包未签名，点「更多信息 → 仍要运行」，或先按下方 SHA-256 校验。

## 下载与校验

v1.0.0 安装包大小 78,417,628 字节，未签名。运行前可在 PowerShell 校验：

```powershell
Get-FileHash .\Moody-Setup-1.0.0-Windows.exe -Algorithm SHA256
```

期望 SHA-256：`83e21b2bf350154915d76b1cbed191eb704c321c4135a85c3fb36063ab3b5131`

## 从源码构建

Windows x64 + Node.js 22 及以上（参考构建使用 Node 22.22.2）。

```bash
git clone https://github.com/Diana-mcc/Moody-Desktop.git
cd Moody-Desktop
npm ci
npm start       # 开发模式运行
npm run dist    # 生成 NSIS 安装包与 dist/win-unpacked/
```

`.npmrc` 把 npm、Electron 与 electron-builder 二进制指向 npmmirror 以加速国内下载，删掉即可走默认源。`scripts/make_icons.py` 仅用 Python 标准库生成多尺寸 `icon.ico`、`icon.png` 与 `tray.png`。

## 许可

[MIT License](LICENSE)。使用 [Electron](https://www.electronjs.org/) 与 [electron-builder](https://www.electron.build/)。
