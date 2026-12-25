@echo off
rem файл в кодировке cp866; окно не закрывается после ошибки
if "%~1"=="run" goto :main
cmd /k ""%~f0" run %~1"
exit /b
:main
setlocal
rem ============================================================================
rem  НОЧНОЙ_РАСЧЁТ.cmd - улучшение модели, эксплойты по всей базе, турнир.
rem  Claude и интернет не нужны. Пауза - закрыть окно. Продолжить - запустить снова.
rem ============================================================================
cd /d "%~dp0"
title Ночной расчёт
mode con: cols=120 lines=40 >nul 2>nul
set "MET=%~dp0pipeline\rec\пост2\метки"
set "LAUNCH=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\РЕПЛЕЕР_НОЧЬ.cmd"
if exist "%MET%\конец.json" goto :ready
where node >nul 2>nul
if errorlevel 1 goto :nonode
> "%LAUNCH%" echo @start "" "%~f0" auto
echo.
echo   НОЧНОЙ РАСЧЁТ: 8 шагов
echo   Claude можно закрыть, интернет не нужен.
echo   Это окно не закрывайте. Закрыли - запустите файл снова, готовые шаги не повторятся.
echo   Компьютер сам не уснёт, пока идёт расчёт. Крышку ноутбука не закрывайте.
echo.
start "" /b /low /wait node tools\post2\night.cjs
if not exist "%MET%\конец.json" goto :err
:ready
if exist "%LAUNCH%" del /q "%LAUNCH%"
echo.
echo ГОТОВО. Напишите Claude: проверь ночной расчёт.
goto :eof
:err
echo.
echo Остановилось. Запустите файл снова - продолжит. Если повторяется, напишите Claude: проверь ночной расчёт.
goto :eof
:nonode
echo Не найден Node.js.
goto :eof
