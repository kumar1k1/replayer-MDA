@echo off
chcp 65001 >nul
cd /d "%~dp0"
title DENGI NA RIVERE 3
echo Реги из общей базы: V4 против V1 на ривере, несколько минут
set MON=1
set FISH=1
set REGS=1
node tools\post2\v4_one_range.cjs 60
echo конец > pipeline\rec\пост2\v4\един_деньги3_готово.txt
echo Готово, окно можно закрыть.
cmd /k
