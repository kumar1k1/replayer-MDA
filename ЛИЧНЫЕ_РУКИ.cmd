@echo off
chcp 866 >nul
cd /d "%~dp0"
title Личные руки и размеры
echo Собираю вскрытые руки и размеры каждого игрока, около 5 минут.
echo Окно можно закрыть, потом запустить снова.
node --max-old-space-size=6000 tools\post2\v2_pre_pers.cjs прошлое 9
echo.
echo Расчёт закончен.
