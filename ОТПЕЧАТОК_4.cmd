@echo off
chcp 65001 >nul
cd /d "%~dp0"
title OTPECHATOK 4
echo Копия игрока: любимые размеры и похожие прошлые решения вместе, около 15 минут
echo.
echo ШАГ 1 из 2. Обучение
node --max-old-space-size=8000 tools\post2\v4_net3.cjs учить оба 5
echo.
echo ШАГ 2 из 2. Проверка на других людях
node --max-old-space-size=8000 tools\post2\v4_net3.cjs проверка 1 отпечаток2 оба внимание > pipeline\rec\пост2\v4\оба_итог.txt
type pipeline\rec\пост2\v4\оба_итог.txt
echo Готово, окно можно закрыть.
cmd /k
