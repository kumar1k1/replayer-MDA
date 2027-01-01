@echo off
chcp 65001 >nul
cd /d "%~dp0"
title REYZ BLEF 2
echo Личный прогноз паса на рейз против полной V1. Окно можно закрыть и открыть снова
echo.
echo ЧАСТЬ 1 из 2. Winamax
set RZ=1
node --max-old-space-size=6000 tools\post2\v4_wmx.cjs 3
set RZ=
echo.
echo ЧАСТЬ 2 из 2. Общая база
node --max-old-space-size=4000 tools\post2\v4_raise2.cjs 4
echo.
echo Готово, окно можно закрыть.
cmd /k
