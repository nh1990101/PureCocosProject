@echo off
setlocal
chcp 65001 >nul
title 生成游戏字体
echo 正在收集游戏文本并生成字体，请稍候……
call "%~dp0tools\font_subset\generate.cmd" %*
set "FONT_EXIT=%ERRORLEVEL%"
echo.
if "%FONT_EXIT%"=="0" (
    echo 生成完成。字体文件位于：
    echo "%~dp0assets\remote\Res\font\songti-game.ttf"
) else (
    echo 生成失败，请查看上方的错误信息。
)
echo 按任意键关闭窗口。
pause >nul
exit /b %FONT_EXIT%
