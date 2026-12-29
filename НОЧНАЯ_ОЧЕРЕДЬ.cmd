@echo off
chcp 866 >nul
cd /d %~dp0
if not "%1"=="go" cmd /k "%~f0" go & exit /b
title Ночная очередь
echo.
echo Ночная очередь: 21 шаг, около 7 часов. Окно не закрывайте.
echo Пауза - закройте окно, потом запустите этот файл снова.
chcp 65001 >nul
node tools\post2\night7.cjs
