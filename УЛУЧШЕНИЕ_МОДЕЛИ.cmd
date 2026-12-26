@echo off
if not "%1"=="run" goto start
chcp 866 >nul
cd /d "%~dp0"
title Улучшение модели
echo Улучшение модели. Claude можно закрыть, компьютером можно пользоваться.
echo Окно не закрывайте. Если закрыли, запустите этот файл снова, расчет продолжится.
echo.
node tools\post2\plan4.cjs
echo.
echo Окно можно закрыть.
goto :eof
:start
cmd /k ""%~f0" run"
