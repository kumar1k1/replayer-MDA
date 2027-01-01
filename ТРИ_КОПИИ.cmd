@echo off
chcp 65001 >nul
cd /d "%~dp0"
title TRI KOPII
echo Копия V4: три копии на разных турнирах, чтобы проверять их друг на друге. Окно можно закрыть и открыть снова
echo.
echo ШАГ 1 из 4. Учу копию 1
node --max-old-space-size=8000 tools\post2\v4_net3.cjs учить копия0 5
if errorlevel 1 goto end
echo ШАГ 2 из 4. Учу копию 2
node --max-old-space-size=8000 tools\post2\v4_net3.cjs учить копия1 5
if errorlevel 1 goto end
echo ШАГ 3 из 4. Учу копию 3
node --max-old-space-size=8000 tools\post2\v4_net3.cjs учить копия2 5
if errorlevel 1 goto end
echo ШАГ 4 из 4. Проверка на чужих людях
node --max-old-space-size=8000 tools\post2\v4_net3.cjs проверка 1 отпечаток копия0 копия1 копия2 среднее > pipeline\rec\пост2\v4\копии3_итог.txt
type pipeline\rec\пост2\v4\копии3_итог.txt
:end
echo.
echo Готово, окно можно закрыть.
cmd /k
