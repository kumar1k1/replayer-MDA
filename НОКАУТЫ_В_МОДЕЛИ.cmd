@echo off
chcp 866 >nul
cd /d %~dp0
if not "%1"=="go" cmd /k "%~f0" go & exit /b
title Нокауты в модели
echo.
echo Учу модель видеть нокауты и пробую сеть побольше. Около 30 минут.
echo Пауза - закройте окно, потом запустите этот файл снова.
chcp 65001 >nul
node tools\post2\known_plus.cjs 8
