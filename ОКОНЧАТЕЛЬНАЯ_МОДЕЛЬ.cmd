@echo off
chcp 866 >nul
cd /d %~dp0
if not "%1"=="go" cmd /k "%~f0" go & exit /b
title Окончательная модель
echo.
echo Учу окончательную модель: большая сеть, долгое обучение. Около 45 минут.
echo Пауза - закройте окно, потом запустите этот файл снова.
chcp 65001 >nul
node tools\post2\known_final.cjs 8
