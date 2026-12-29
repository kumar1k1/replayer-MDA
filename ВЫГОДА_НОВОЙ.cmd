@echo off
chcp 866 >nul
cd /d %~dp0
if not "%1"=="go" cmd /k "%~f0" go & exit /b
title Выгода новой модели
echo.
echo Проверяю, сколько модель обещает и сколько выходит на деле. Около часа после обучения.
echo Пауза - закройте окно, потом запустите этот файл снова.
chcp 65001 >nul
node tools\post2\gain_new.cjs
