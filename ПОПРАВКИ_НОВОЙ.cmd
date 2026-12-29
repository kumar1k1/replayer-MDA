@echo off
chcp 866 >nul
cd /d %~dp0
if not "%1"=="go" cmd /k "%~f0" go & exit /b
title Поправки под новую сеть
echo.
echo Подгоняю поправку под новую сеть и проверяю выгоду коллов. Около получаса.
echo Пауза - закройте окно, потом запустите этот файл снова.
chcp 65001 >nul
node tools\post2\corr_new.cjs
