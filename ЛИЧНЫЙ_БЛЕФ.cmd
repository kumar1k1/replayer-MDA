@echo off
chcp 65001 >nul
cd /d "%~dp0"
title LICHNY BLEF
echo Личный прогноз пасов: копия игрока против полной V1. Окно можно закрыть и открыть снова
echo.
node --max-old-space-size=4000 tools\post2\v4_v1pers.cjs 4
echo.
echo Готово, окно можно закрыть.
cmd /k
