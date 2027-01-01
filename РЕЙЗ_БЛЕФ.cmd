@echo off
chcp 65001 >nul
cd /d "%~dp0"
title REYZ BLEF
echo Личный прогноз паса на рейз: копия игрока и V1. Около 5 минут, при перезапуске считает сначала
echo.
node --max-old-space-size=4000 tools\post2\v4_raise.cjs 100
echo.
echo Готово, окно можно закрыть.
cmd /k
