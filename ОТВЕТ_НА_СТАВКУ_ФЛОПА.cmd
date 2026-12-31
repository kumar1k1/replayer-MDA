@echo off
chcp 65001 >nul
cd /d "%~dp0"
title MDA v2 - flop answer
node tools\post2\v2_window.cjs
echo.
