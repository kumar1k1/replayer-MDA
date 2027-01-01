@echo off
chcp 65001 >nul
cd /d "%~dp0"
title OTPECHATOK
echo Копия V4: отпечаток игрока. Окно можно закрыть и открыть снова
echo.
echo ШАГ 1 из 4. Читаю историю игроков
node --max-old-space-size=8000 tools\post2\v4_fp.cjs 5
if errorlevel 1 goto end
echo ШАГ 2 из 4. Учу с отпечатком
node --max-old-space-size=8000 tools\post2\v4_net3.cjs учить отпечаток 5
if errorlevel 1 goto end
echo ШАГ 3 из 4. Учу столько же без отпечатка, для честного сравнения
node --max-old-space-size=8000 tools\post2\v4_net3.cjs учить контроль 5
if errorlevel 1 goto end
echo ШАГ 4 из 4. Проверка на чужих людях
node --max-old-space-size=8000 tools\post2\v4_net3.cjs проверка 1 контроль отпечаток линия > pipeline\rec\пост2\v4\отпечаток_итог.txt
type pipeline\rec\пост2\v4\отпечаток_итог.txt
:end
echo.
echo Готово, окно можно закрыть.
cmd /k
