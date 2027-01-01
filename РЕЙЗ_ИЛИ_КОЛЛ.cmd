@echo off
chcp 65001 >nul
cd /d "%~dp0"
title REYZ ILI KOLL
echo П10. Слабой рукой против ставки: рейз или колл. Настоящие итоги рук, несколько минут
echo.
node --max-old-space-size=6000 tools\post2\v4_rvc.cjs
echo.
echo Готово, окно можно закрыть.
cmd /k
