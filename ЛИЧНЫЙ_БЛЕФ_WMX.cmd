@echo off
chcp 65001 >nul
cd /d "%~dp0"
title LICHNY BLEF WMX
echo Личный прогноз пасов на Winamax: копия игрока против полной V1. Окно можно закрыть и открыть снова
echo.
node --max-old-space-size=6000 tools\post2\v4_wmx.cjs 3
echo.
echo Готово, окно можно закрыть.
cmd /k
