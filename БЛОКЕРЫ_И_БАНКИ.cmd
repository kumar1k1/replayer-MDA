@echo off
chcp 866 >nul
cd /d %~dp0
if not "%1"=="go" cmd /k "%~f0" go & exit /b
title Блокеры и статы банков
echo.
echo Шаг 1 из 3: блокеры, рабочая модель. Шаг 2: блокеры, новая модель. Шаг 3: статы по всем банкам.
echo Всего около 30-40 минут. Окно не закрывайте.
set N1=Фк
set N2=pipeline\rec\пост2\день8\Фк\уверенность.json
chcp 65001 >nul
echo --- 1 / 3
node tools\heavy_run.cjs tools\post2\blockers.cjs 8000 10
set NETH=%N1%
set HFIX=1
set CONF=1
set KINDS=0
set CONFF=%N2%
echo --- 2 / 3
node tools\heavy_run.cjs tools\post2\blockers.cjs 8000 10
set NETH=
set HFIX=
set CONF=
set KINDS=
set CONFF=
echo --- 3 / 3
node tools\heavy_run.cjs --max-old-space-size=4000 pipeline\rec_banks.cjs 8
chcp 866 >nul
echo.
echo ГОТОВО. Напишите Claude: проверь расчёт
