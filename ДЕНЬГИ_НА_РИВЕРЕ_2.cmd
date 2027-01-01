@echo off
chcp 65001 >nul
cd /d "%~dp0"
title DENGI NA RIVERE 2
set MON=1
echo ШАГ 1 из 2. V4 против V1 с личной подстройкой, около 5 минут
set PERS=1
node tools\post2\v4_one_range.cjs 1000
set PERS=
echo.
echo ШАГ 2 из 2. Фиши, ниты и реги по раскрытым картам базы
set FISH=1
node tools\post2\v4_one_range.cjs 60
echo конец > pipeline\rec\пост2\v4\един_деньги2_готово.txt
echo Готово, окно можно закрыть.
cmd /k
