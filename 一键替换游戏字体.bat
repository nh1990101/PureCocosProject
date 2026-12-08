@echo off
setlocal DisableDelayedExpansion
chcp 65001 >nul
title 替换游戏字体
powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File "%~dp0tools\font_subset\font_menu.ps1"
set "FONT_EXIT=%ERRORLEVEL%"
echo.
if not "%FONT_EXIT%"=="0" echo 操作失败，请查看上方的错误信息。
echo 按任意键关闭窗口。
pause >nul
exit /b %FONT_EXIT%
