@echo off
chcp 65001 >nul
cd /d "%~dp0"
title KOPIYA V4
echo Учу копию: большая сеть, 38 статов. Окно можно закрыть и открыть снова
node --max-old-space-size=6000 tools\post2\v4_net.cjs учить 5 5
echo Проверяю на людях, которых копия не видела
node --max-old-space-size=7000 tools\post2\v4_sets.cjs итог 1 н14 н38 сеть > pipeline\rec\пост2\v4\сеть_итог.txt
type pipeline\rec\пост2\v4\сеть_итог.txt
echo.
echo Окно можно закрыть.
cmd /k
