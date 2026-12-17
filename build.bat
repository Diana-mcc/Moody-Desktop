@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo ============================================
echo   Moody - Windows 安装包构建脚本
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 未找到 Node.js，请先安装 Node.js 18 或更高版本。
  pause
  exit /b 1
)

set "ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/"
set "ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/"

if not exist "node_modules\electron\dist\electron.exe" (
  echo [1/2] 安装依赖...
  call npm install --no-audit --no-fund
  if errorlevel 1 goto :fail
) else (
  echo [1/2] 依赖已就绪，跳过安装。
)

echo [2/2] 打包 NSIS 安装程序...
call npm run dist
if errorlevel 1 goto :fail

echo.
echo 打包完成！安装包位于 dist\ 目录：
dir /b "dist\*.exe"
echo.
pause
exit /b 0

:fail
echo.
echo [失败] 构建未成功，请查看上方错误输出。
pause
exit /b 1
