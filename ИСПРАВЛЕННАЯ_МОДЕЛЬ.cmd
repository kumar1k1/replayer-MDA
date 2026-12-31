@echo off
chcp 65001 >nul
cd /d "%~dp0"
title MDA v2 - corrected model
set CAND=2
node tools\post2\v2_game.cjs 2400
echo.
