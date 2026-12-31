@echo off
chcp 65001 >nul
cd /d "%~dp0"
title MDA v2 - first action again
node tools\post2\v2_first_window.cjs
echo.
