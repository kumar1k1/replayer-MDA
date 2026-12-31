@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Answer to 3-bet exam
node tools\post2\v2_pre_ep_run.cjs r3
echo.
