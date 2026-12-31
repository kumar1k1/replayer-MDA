@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Both models on real hands
node tools\post2\v2_people.cjs флоп2
echo.
