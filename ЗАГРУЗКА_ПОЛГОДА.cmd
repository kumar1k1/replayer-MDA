@echo off
chcp 65001 >nul
cd /d "%~dp0"
title ZAGRUZKA RAZDACH
echo Загружаю полгода раздач с открытыми картами. Архив не меняется.
echo Пауза: закройте окно, потом откройте этот файл снова, продолжит с того же места.
echo.
set SD_TWO=1
node --max-old-space-size=9000 pipeline\sd_load.cjs 9
if errorlevel 1 goto end
echo.
echo Сверяю турниры с нашей базой, чтобы старые не попали в экзамены.
node pipeline\sd_overlap.cjs 6
:end
echo.
echo Окно можно закрыть.
cmd /k
