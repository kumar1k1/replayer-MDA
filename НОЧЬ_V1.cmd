@echo off
chcp 65001 >nul
cd /d "%~dp0"
title V1 night checks
echo 1 / 3
start "" /b /wait /low /affinity 3F00 node tools\v3\many3.cjs 2400 6
echo 2 / 3
start "" /b /wait /low /affinity 3F00 node tools\v3\three_way_all.cjs
echo 3 / 3
set OLDM=1
set OLDV=3
start "" /b /wait /low /affinity 3F00 node tools\post2\v2_game.cjs 2400
echo.
