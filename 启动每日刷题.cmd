@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Daily OI - 每日刷题本地服务
if not exist "runtime\node.exe" (
  echo 未找到运行环境。请先完整解压压缩包，再运行本文件。
  pause
  exit /b 1
)
echo 正在启动每日刷题，请保留此窗口。
echo 浏览器未自动打开时，请访问 http://127.0.0.1:19257
"%~dp0runtime\node.exe" "%~dp0server.mjs" --open
if errorlevel 1 pause
