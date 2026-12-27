@echo off
if "%~1"=="run" goto run
cmd /k "%~f0" run
exit /b
:run
chcp 866 >nul
title Лики по спотам
cd /d "%~dp0"
chcp 65001 >nul
node tools\post2\spots_run.cjs
