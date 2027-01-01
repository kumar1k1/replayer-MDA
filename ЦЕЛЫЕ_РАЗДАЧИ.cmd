@echo off
chcp 65001 >nul
cd /d "%~dp0"
title CELYE RAZDACHI
echo Копия V4 сама доигрывает настоящие раздачи с флопа. Сверяем с тем, что было на деле
echo Окно можно закрыть и открыть снова, продолжит с того же места
echo.
node --max-old-space-size=4000 tools\post2\v4_lines.cjs 4
echo.
echo Готово, окно можно закрыть.
cmd /k
