@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Both models on real hands - turn, part 1
node tools\post2\v2_people.cjs тёрн2
echo.
