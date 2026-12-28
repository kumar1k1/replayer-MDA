@echo off
if "%~1"=="run" goto run
cmd /k "%~f0" run
exit /b
:run
chcp 866 >nul
title Экзамен: блеф ривера
cd /d "%~dp0"
echo Экзамен модели: меньше блефа на ривере против прежней игры.
echo Те же раздачи, соперники: рег, нит, фиш, суперфиш. Около 50 минут.
chcp 65001 >nul
set WR=bluff_exam
set PAIR=Q
node tools\duel\winrate.cjs 50 8
echo ok> pipeline\rec\bluff_ok.txt
chcp 866 >nul
echo Расчёт закончен. Окно можно закрыть.
