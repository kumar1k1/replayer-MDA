@echo off
if "%~1"=="run" goto run
if "%~1"=="" goto ask
set "TFILE=%~1"
goto start
:ask
echo Перетащите файл с раздачами турнира в это окно и нажмите Enter.
set /p TFILE=
set "TFILE=%TFILE:"=%"
:start
cmd /k ""%~f0" run"
goto :eof
:run
title Разбор турнира
chcp 866 >nul
cd /d "%~dp0"
echo Разбор турнира. Отчет откроется сам примерно через полчаса. Окно не закрывайте, компьютером можно пользоваться.
echo Если окно закрылось, запустите снова с тем же файлом: он продолжит.
echo.
node --max-old-space-size=4000 tools\post2\one.cjs "%TFILE%"
echo.
echo Окно можно закрыть.
