@echo off
chcp 65001 >nul
cd /d "%~dp0"
title STAVKA V4
node tools\post2\river_bet4_window.cjs
cmd /k
