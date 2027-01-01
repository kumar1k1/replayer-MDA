@echo off
chcp 65001 >nul
cd /d "%~dp0"
title V1 night checks
echo 1 / 4
set LABCAL=1
start "" /b /wait /low /affinity 3F00 node tools\post2\v2_game.cjs 5000
set LABCAL=
echo 2 / 4
start "" /b /wait /low /affinity 3F00 node tools\v3\many3.cjs 2400 6
echo 3 / 4
start "" /b /wait /low /affinity 3F00 node tools\v3\three_way_all.cjs
echo 4 / 4
set OLDM=1
set OLDV=3
start "" /b /wait /low /affinity 3F00 node tools\post2\v2_game.cjs 2400
echo.
