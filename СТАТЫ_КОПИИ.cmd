@echo off
chcp 65001 >nul
cd /d "%~dp0"
title STATY KOPII V4
echo Шаг 1 из 2: считаю статы игроков по базе
node tools\post2\v4_stats.cjs сбор 3
echo Шаг 2 из 2: выбираю лучший набор
node --max-old-space-size=8000 tools\post2\v4_stats.cjs > pipeline\rec\пост2\v4\набор_статов.txt
type pipeline\rec\пост2\v4\набор_статов.txt
echo.
echo Окно можно закрыть.
cmd /k
