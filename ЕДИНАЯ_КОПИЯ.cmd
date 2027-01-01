@echo off
chcp 65001 >nul
cd /d "%~dp0"
title EDINAYA KOPIYA
echo Единая копия игрока, ривер: карты и ход вместе, около 10 минут
echo.
echo ШАГ 1 из 4. Собираю решения с открытыми картами
node tools\post2\v4_one.cjs сбор
echo.
echo ШАГ 2 из 4. Учу единую копию
node --max-old-space-size=6000 tools\post2\v4_one_train.cjs учить единая 12 5
echo.
echo ШАГ 3 из 4. Учу контроль без личных частот
node --max-old-space-size=6000 tools\post2\v4_one_train.cjs учить контроль 12 5
echo.
echo ШАГ 4 из 4. Проверка на людях подбора
node --max-old-space-size=6000 tools\post2\v4_one_train.cjs проверка 1 > pipeline\rec\пост2\v4\един_подбор.txt
type pipeline\rec\пост2\v4\един_подбор.txt
echo конец > pipeline\rec\пост2\v4\един_готово.txt
echo Готово, окно можно закрыть.
cmd /k
