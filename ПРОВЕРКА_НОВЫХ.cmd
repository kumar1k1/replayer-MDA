@echo off
chcp 65001 >nul
cd /d "%~dp0"
title PROVERKA V1 I V2
node --max-old-space-size=4000 tools\post2\v2_calib_window.cjs
echo.
echo Окно можно закрыть.
cmd /k
