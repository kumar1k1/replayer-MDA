@echo off
chcp 866 >nul
cd /d %~dp0
if not "%1"=="go" cmd /k "%~f0" go & exit /b
title Привычки в блайндах
echo.
echo Шаг 1 из 5: личный сдвиг каждого игрока, около 8 минут.
echo Шаг 2 из 5: точность, свои привычки против чужих, около 3 минут.
echo Шаг 3 из 5: блайнды без привычек, до часа.
echo Шаг 4 из 5: блайнды с привычками, до часа.
echo Шаг 5 из 5: сравнение, минута.
echo Окно не закрывайте. Если закрылось, запустите снова: шаги 3 и 4 продолжат с места.
set P1=pipeline\rec\пост2\привычки\готово2.txt
set N0=привычки_без
set N1=привычки_с
set N2=привычки
chcp 65001 >nul
if exist %P1% goto blinds
echo --- 1 / 5
set EXPORT=1
node tools\heavy_run.cjs tools\post2\habit_exam.cjs || goto bad
set EXPORT=
echo --- 2 / 5
node tools\heavy_run.cjs tools\post2\habit_apply.cjs 90 8 || goto bad
echo ok> %P1%
:blinds
set FAIR=1
set VAR=6
set NW=11
set HOURS=3
echo --- 3 / 5
set HABIT=0
set NAME=%N0%
node tools\heavy_run.cjs tools\post2\policy_run.cjs || goto bad
echo --- 4 / 5
set HABIT=1
set NAME=%N1%
node tools\heavy_run.cjs tools\post2\policy_run.cjs || goto bad
echo --- 5 / 5
set FRZ=1
set OUT=%N2%
node tools\post2\policy_three.cjs %N0% %N1% || goto bad
chcp 866 >nul
echo.
echo ГОТОВО. Напишите Claude: проверь расчёт
title ГОТОВО
exit /b
:bad
chcp 866 >nul
echo.
echo ОШИБКА. Напишите Claude: проверь окно
title ОШИБКА
