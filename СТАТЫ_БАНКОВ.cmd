@echo off
chcp 866 >nul
cd /d %~dp0
if not "%1"=="go" cmd /k "%~f0" go & exit /b
title Статы по всем банкам
echo.
echo Личные статы всех игроков по всем банкам. Около 10-20 минут. Окно не закрывайте.
echo Пауза - закройте окно, потом запустите этот файл снова.
chcp 65001 >nul
node tools\heavy_run.cjs --max-old-space-size=4000 pipeline\rec_banks.cjs 8
