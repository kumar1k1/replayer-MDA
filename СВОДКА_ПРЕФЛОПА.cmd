@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Preflop summary
node tools\post2\v2_pre_sum.cjs
echo.
