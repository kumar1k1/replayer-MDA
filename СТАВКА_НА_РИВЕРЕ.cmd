@echo off
chcp 65001 >nul
cd /d "%~dp0"
title STAVKA NA RIVERE
node tools\post2\river_bet_window.cjs
cmd /k
