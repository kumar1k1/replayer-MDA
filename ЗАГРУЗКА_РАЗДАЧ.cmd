@echo off
chcp 866 >nul
cd /d "%~dp0"
title Загрузка раздач
echo Загружаю новые раздачи с открытыми картами. Окно не закрывайте.
echo Пауза: закройте окно, потом запустите этот файл снова, продолжит с того же места.
echo.
node --max-old-space-size=9000 pipeline\sd_load.cjs 9
echo.
echo Работа окна закончена.
cmd /k
