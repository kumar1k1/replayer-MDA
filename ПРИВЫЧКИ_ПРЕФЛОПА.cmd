@echo off
title Префлоп: привычки каждого игрока
cd /d "%~dp0"
echo Собираю прошлое каждого игрока до флопа. Около 5 минут.
echo Окно можно закрыть и запустить снова.
node --max-old-space-size=6000 tools\post2\v2_pre_habit.cjs прошлое 9
pause
