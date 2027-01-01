@echo off
chcp 65001 >nul
cd /d "%~dp0"
title KOPIYA V4 DANNYE
echo Копия V4: больше раздач и вся линия раздачи. Окно можно закрыть и открыть снова
echo.
echo ШАГ 1 из 3. Собираю решения из базы
node --max-old-space-size=4000 tools\post2\v4_rows.cjs 5
if errorlevel 1 goto end
echo ШАГ 2 из 3. Учу сеть
node --max-old-space-size=8000 tools\post2\v4_net3.cjs учить линия 5
if errorlevel 1 goto end
echo ШАГ 3 из 3. Проверка на чужих людях
node --max-old-space-size=8000 tools\post2\v4_net3.cjs проверка 1 прежняя линия > pipeline\rec\пост2\v4\линия_итог.txt
type pipeline\rec\пост2\v4\линия_итог.txt
:end
echo.
echo Готово, окно можно закрыть.
cmd /k
