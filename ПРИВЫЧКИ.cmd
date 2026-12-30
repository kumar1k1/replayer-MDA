@echo off
chcp 866 >nul
cd /d %~dp0
if not "%1"=="go" cmd /k "%~f0" go & exit /b
title Привычки и связки статов
echo.
echo Шаг 1 из 2: личный сдвиг каждого игрока по 34 решениям, около 8 минут.
echo Шаг 2 из 2: точность модели с привычками и без них, около 3 минут.
echo Окно не закрывайте.
chcp 65001 >nul
echo --- 1 / 2
set EXPORT=1
node tools\heavy_run.cjs tools\post2\habit_exam.cjs
set EXPORT=
echo --- 2 / 2
node tools\heavy_run.cjs tools\post2\habit_apply.cjs 90 8
chcp 866 >nul
echo.
echo ГОТОВО. Напишите Claude: проверь расчёт
title ГОТОВО
