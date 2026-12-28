@echo off
if "%~1"=="run" goto :main
cmd /k ""%~f0" run"
exit /b
:main
setlocal
cd /d "%~dp0"
title Статистика с новыми раздачами
mode con: cols=120 lines=30 >nul 2>nul
set "REC2=%~dp0pipeline\rec_new\общая"
set "ST_OUT=%~dp0pipeline\rec_new\статы"
set "TY_OUT=%~dp0pipeline\rec_new\типы"
echo.
echo Пересчёт статистики игроков с новыми раздачами, около 50 минут.
echo Пауза - закройте окно, потом запустите этот файл снова.
echo.
if exist "%TY_OUT%\итог.json" goto :st
echo Шаг 1 из 2: типы игроков и топы
start "" /b /low /wait node --max-old-space-size=16000 pipeline\rec_types.cjs 9
if not exist "%TY_OUT%\итог.json" goto :err
:st
if exist "%ST_OUT%\итог.json" goto :ready
echo.
echo Шаг 2 из 2: постфлоп-статы игроков
start "" /b /low /wait node --max-old-space-size=6000 pipeline\rec_stats.cjs 9
if not exist "%ST_OUT%\итог.json" goto :err
:ready
echo.
echo ГОТОВО. Расчёт закончен.
goto :eof
:err
echo.
echo Остановилось. Запустите файл снова, продолжит.
goto :eof
