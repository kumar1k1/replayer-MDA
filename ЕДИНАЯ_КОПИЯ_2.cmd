@echo off
chcp 65001 >nul
cd /d "%~dp0"
title EDINAYA KOPIYA 2
echo Единая копия игрока: тёрн и флоп, около 20 минут
echo.
echo === ТЁРН ===
set ST=1
node tools\post2\v4_one.cjs сбор
node --max-old-space-size=6000 tools\post2\v4_one_train.cjs учить единая 12 5
node --max-old-space-size=6000 tools\post2\v4_one_train.cjs учить контроль 12 5
node --max-old-space-size=9000 tools\post2\v4_one_train.cjs проверка 1 > pipeline\rec\пост2\v4\един_тёрн_подбор.txt
type pipeline\rec\пост2\v4\един_тёрн_подбор.txt
echo.
echo === ФЛОП ===
set ST=0
node tools\post2\v4_one.cjs сбор
node --max-old-space-size=6000 tools\post2\v4_one_train.cjs учить единая 12 5
node --max-old-space-size=6000 tools\post2\v4_one_train.cjs учить контроль 12 5
node --max-old-space-size=9000 tools\post2\v4_one_train.cjs проверка 1 > pipeline\rec\пост2\v4\един_флоп_подбор.txt
type pipeline\rec\пост2\v4\един_флоп_подбор.txt
echo конец > pipeline\rec\пост2\v4\един2_готово.txt
echo Готово, окно можно закрыть.
cmd /k
