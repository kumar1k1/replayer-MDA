@echo off
chcp 866 >nul
cd /d %~dp0
if not "%1"=="go" cmd /k "%~f0" go & exit /b
title Руки фишей и точные диапазоны
echo.
echo Проверка в блайндах, всего около часа.
echo Шаг 1 из 5: против фишей, нынешняя модель, около 15 минут.
echo Шаг 2 из 5: против фишей, новая поправка, около 15 минут.
echo Шаг 3 из 5: точные диапазоны до флопа, все соперники, около 40 минут.
echo Шаги 4 и 5: сравнение, минута.
echo Окно не закрывайте. Если закрылось, запустите снова: продолжит с места.
set N0=фиши_было
set N1=фиши_новое
set N2=точный_без
set N3=привычки_без
set O1=фиши_блайнды
set O2=точный_блайнды
set CF=pipeline\rec\пост2\уверенность_фиши.json
chcp 65001 >nul
set FAIR=1
set VAR=6
set NW=8
set HOURS=3
set PRETAB=1
set RTA=0.25,1,1,1
echo --- 1 / 5
set VT=2,3
set NAME=%N0%
node tools\heavy_run.cjs tools\post2\policy_run.cjs || goto bad
echo --- 2 / 5
set NAME=%N1%
set CONFF=%CF%
node tools\heavy_run.cjs tools\post2\policy_run.cjs || goto bad
echo --- 3 / 5
set CONFF=
set VT=
set HABIT=0
set NAME=%N2%
node tools\heavy_run.cjs tools\post2\policy_run.cjs || goto bad
set FRZ=1
set POT=1
echo --- 4 / 5
set OUT=%O1%
node tools\post2\policy_three.cjs %N0% %N1% || goto bad
echo --- 5 / 5
set OUT=%O2%
node tools\post2\policy_three.cjs %N3% %N2% || goto bad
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
