@echo off
chcp 65001 >nul
cd /d "%~dp0"
title V1 multiway stability
start "" /b /wait /low /affinity 3F00 node tools\v3\steady.cjs 700 7 70
echo.
