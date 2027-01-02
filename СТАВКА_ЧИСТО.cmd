@echo off
chcp 65001 >nul
cd /d "%~dp0"
title STAVKA CHISTO
node tools\post2\river_clean_window.cjs
cmd /k
