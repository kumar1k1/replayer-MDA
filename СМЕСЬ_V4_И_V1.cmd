@echo off
chcp 65001 >nul
cd /d "%~dp0"
title SMES V4 I V1
set MON=1
set FISH=1
echo ШАГ 1 из 5. Собираю раскрытые ставки ривера, около 6 минут
set FIT=1
node tools\post2\v4_one_range.cjs 60
set FIT=
echo ШАГ 2 из 5. Подбираю смесь для регов, нитов, фишей, суперфишей
node --max-old-space-size=6000 tools\post2\v4_one_fix.cjs > pipeline\rec\пост2\v4\един_ривер.txt
type pipeline\rec\пост2\v4\един_ривер.txt
set SM=1
echo ШАГ 3 из 5. Деньги: все типы
node tools\post2\v4_one_range.cjs 60
echo ШАГ 4 из 5. Деньги: реги базы
set REGS=1
node tools\post2\v4_one_range.cjs 60
set REGS=
set FISH=
echo ШАГ 5 из 5. Деньги: игроки с открытыми картами
set PERS=1
node tools\post2\v4_one_range.cjs 1000
echo конец > pipeline\rec\пост2\v4\един_смесь_готово.txt
echo Готово, окно можно закрыть.
cmd /k
