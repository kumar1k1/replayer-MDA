@echo off
rem файл в кодировке cp866; окно не закрывается после ошибки
if "%~1"=="run" goto :main
cmd /k ""%~f0" run %~1"
exit /b
:main
setlocal
rem ============================================================================
rem  СТАТЫ_ИГРОКОВ.cmd - постфлоп-статы всех игроков по записи базы.
rem  Пауза - закрыть окно или выключить компьютер. Продолжить - запустить снова.
rem  После включения компьютера и входа в Windows продолжает сама.
rem ============================================================================
cd /d "%~dp0"
title Статы игроков
mode con: cols=120 lines=30 >nul 2>nul
set "REC=%~dp0pipeline\rec\статы"
set "LAUNCH=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\РЕПЛЕЕР_СТАТЫ.cmd"
if not exist "%REC%" mkdir "%REC%"
if exist "%REC%\итог.json" goto :ready
where node >nul 2>nul
if errorlevel 1 goto :nonode
if /i "%~2"=="auto" goto :automode
echo.
echo   СТАТЫ ВСЕХ ИГРОКОВ
echo.
echo   1 - фон: компьютером удобно пользоваться
echo   2 - максимум: быстрее всего
echo.
echo   Ничего не нажмёте - через 10 секунд начну в фоне.
set "MODE=1"
choice /c 12 /t 10 /d 1 /n /m "Режим 1 или 2: "
if errorlevel 2 set "MODE=2"
(echo %MODE%)> "%REC%\режим.txt"
goto :modeset
:automode
echo Компьютер включён - продолжаю подсчёт.
set "MODE="
if exist "%REC%\режим.txt" set /p MODE=<"%REC%\режим.txt"
:modeset
set "NW=8"
set "PR=/low"
if "%MODE%"=="2" set "NW=12"
if "%MODE%"=="2" set "PR=/belownormal"
> "%LAUNCH%" echo @start "" "%~f0" auto
echo.
echo Интернет не нужен. Пауза - закройте окно, готовые проходы сохранятся.
echo.
start "" /b %PR% /wait node --max-old-space-size=6000 pipeline\rec_stats.cjs %NW%
if not exist "%REC%\итог.json" goto :err
:ready
if exist "%LAUNCH%" del /q "%LAUNCH%"
echo.
echo ГОТОВО. Напишите Claude: проверь статы.
goto :eof
:err
echo.
echo Остановилось. Запустите файл снова - продолжит с последнего готового прохода. Если повторяется, напишите Claude: проверь.
goto :eof
:nonode
echo Не найден Node.js.
goto :eof
