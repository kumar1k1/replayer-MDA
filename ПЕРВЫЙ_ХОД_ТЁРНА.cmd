@echo off
chcp 65001 >nul
cd /d "%~dp0"
title V1 first turn action
set GOAL=40000
set NW=7
start "" /b /wait /low /affinity 3F00 node tools\post2\v2_first.cjs
echo.
