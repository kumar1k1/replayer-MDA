@echo off
if "%~1"=="run" goto run
cmd /k "%~f0" run
exit /b
:run
chcp 866 >nul
title Префлоп: все матрицы
cd /d "%~dp0"
echo Считаю матрицы всех ситуаций до флопа.
chcp 65001 >nul
node tools\post2\pf_matrix.cjs 9
echo ok> pipeline\rec\pf_ok.txt
chcp 866 >nul
echo Расчёт закончен. Окно можно закрыть.
