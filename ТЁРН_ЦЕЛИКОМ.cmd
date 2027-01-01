@echo off
chcp 65001 >nul
cd /d "%~dp0"
title MDA v2 - whole turn answer
set CAND=2
set WHOLE=2
start "" /b /wait /low /affinity 3F00 node tools\post2\v2_game.cjs 2400
echo.
