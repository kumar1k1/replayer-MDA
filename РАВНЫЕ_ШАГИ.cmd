@echo off
chcp 866 >nul
cd /d %~dp0
if not "%1"=="go" cmd /k "%~f0" go & exit /b
title Равные шаги
echo.
echo Честное сравнение сетей: одинаковое число шагов. Около 20 минут.
echo Пауза - закройте окно, потом запустите этот файл снова.
chcp 65001 >nul
node tools\post2\known_fair.cjs 8
