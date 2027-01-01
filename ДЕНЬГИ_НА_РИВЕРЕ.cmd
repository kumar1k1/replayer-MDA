@echo off
chcp 65001 >nul
cd /d "%~dp0"
title DENGI NA RIVERE
echo Деньги на ривере: колл или пас по картам V4 против V1, несколько минут
set MON=1
node tools\post2\v4_one_range.cjs 1000
echo конец > pipeline\rec\пост2\v4\един_деньги_готово.txt
echo Готово, окно можно закрыть.
cmd /k
