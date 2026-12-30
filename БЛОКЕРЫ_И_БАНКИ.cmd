@echo off
chcp 866 >nul
cd /d %~dp0
if not "%1"=="go" cmd /k "%~f0" go & exit /b
title Блокеры и статы игроков
echo.
echo Шаг 1 из 4: блокеры, рабочая модель. Шаг 2: блокеры, новая модель.
echo Шаг 3: статы после флопа по всем банкам. Шаг 4: статы до флопа.
echo Всего около часа. Окно не закрывайте.
echo Пауза - закройте окно, потом запустите этот файл снова.
set N1=Фк
set N2=pipeline\rec\пост2\день8\Фк\уверенность.json
chcp 65001 >nul
echo --- 1 / 4
node tools\heavy_run.cjs tools\post2\blockers.cjs 8000 10
set NETH=%N1%
set HFIX=1
set CONF=1
set KINDS=0
set CONFF=%N2%
echo --- 2 / 4
node tools\heavy_run.cjs tools\post2\blockers.cjs 8000 10
set NETH=
set HFIX=
set CONF=
set KINDS=
set CONFF=
echo --- 3 / 4
node tools\heavy_run.cjs --max-old-space-size=4000 pipeline\rec_banks.cjs 8
set PRE=1
echo --- 4 / 4
node tools\heavy_run.cjs --max-old-space-size=4000 pipeline\rec_banks.cjs 8
set PRE=
chcp 866 >nul
echo.
echo ГОТОВО. Напишите Claude: проверь расчёт
title ГОТОВО
