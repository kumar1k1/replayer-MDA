@echo off
chcp 65001 >nul
cd /d "%~dp0"
set PLACE=ep
title EP-CO
node tools\post2\v2_pre_ep_run.cjs
echo.
