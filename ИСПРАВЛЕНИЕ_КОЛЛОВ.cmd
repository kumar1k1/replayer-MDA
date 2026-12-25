@echo off
if not "%1"=="run" goto start
chcp 866 >nul
cd /d "%~dp0"
title Исправление коллов
echo Исправление коллов и выгоды. Claude можно закрыть, компьютером можно пользоваться.
echo Не закрывайте это окно до надписи: Расчёт закончен.
echo Если окно закрылось, запустите этот файл снова, расчёт продолжится.
echo.
node tools\post2\calib_night.cjs
echo.
echo Окно можно закрыть.
goto :eof
:start
cmd /k ""%~f0" run"
