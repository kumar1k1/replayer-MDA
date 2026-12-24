@echo off
rem файл в кодировке cp866; окно не закрывается после ошибки
if "%~1"=="run" goto :main
cmd /k ""%~f0" run %~1"
exit /b
:main
setlocal
rem ============================================================================
rem  ЗАПИСЬ_БАЗЫ.cmd - вся база раздач целиком в pipeline\rec, один раз.
rem  Пауза - закрыть окно или выключить компьютер. Продолжить - запустить снова.
rem  После включения компьютера и входа в Windows продолжает сама.
rem ============================================================================
cd /d "%~dp0"
title Запись базы раздач
set "REC=%~dp0pipeline\rec"
set "LAUNCH=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\РЕПЛЕЕР_ЗАПИСЬ.cmd"
if not exist "%REC%" mkdir "%REC%"
if exist "%REC%\итог.json" goto :ready
where node >nul 2>nul
if errorlevel 1 goto :nonode
if /i "%~2"=="auto" goto :automode
echo Режим работы:
echo   Enter - фон: компьютером удобно пользоваться
echo   м     - максимум: быстрее всего
set "MODE="
set /p "MODE=Режим: "
> "%REC%\режим.txt" echo.%MODE%
goto :modeset
:automode
echo Компьютер включён - продолжаю запись.
set "MODE="
if exist "%REC%\режим.txt" set /p MODE=<"%REC%\режим.txt"
:modeset
set "NW=8"
set "PR=/low"
if /i "%MODE%"=="м" set "NW=12"
if /i "%MODE%"=="м" set "PR=/belownormal"
if /i "%MODE%"=="v" set "NW=12"
if /i "%MODE%"=="v" set "PR=/belownormal"
> "%LAUNCH%" echo @start "" "%~f0" auto
echo.
echo Интернет не нужен. Пауза - закройте окно, готовое сохранится.
echo.
start "" /b %PR% /wait node --max-old-space-size=14000 pipeline\rec_build.cjs %NW%
if not exist "%REC%\итог.json" goto :err
:ready
if exist "%LAUNCH%" del /q "%LAUNCH%"
echo.
echo ГОТОВО. Напишите Claude: проверь запись.
goto :eof
:err
echo.
echo Остановилось. Запустите файл снова - продолжит с того же места. Если повторяется, напишите Claude: проверь.
goto :eof
:nonode
echo Не найден Node.js.
goto :eof
