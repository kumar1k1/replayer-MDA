@echo off
chcp 65001 >nul
cd /d "%~dp0"
title PERED VSTAVKOI
set MON=1
set SM=1
set REAL=1
set FISH=1
echo ШАГ 1 из 3. Ниты, фиши, суперфиши: смесь против V1 как в разборе турнира, около 6 минут
set DUMP=1
node tools\post2\v4_one_range.cjs 60
set DUMP=
echo ШАГ 2 из 3. Реги базы, около 5 минут
set REGS=1
node tools\post2\v4_one_range.cjs 60
set REGS=
set FISH=
echo ШАГ 3 из 3. Игроки с открытыми картами, отдельно Winamax
set PERS=1
node tools\post2\v4_one_range.cjs 1000
echo конец > pipeline\rec\пост2\v4\един_разбор_готово.txt
echo Готово, окно можно закрыть.
cmd /k
