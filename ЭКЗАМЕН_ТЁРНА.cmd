@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Turn exam
set OPEN_EXAM=разрешил владелец
set NW=7
start "" /b /wait /low /affinity 3F00 node tools\post2\v2_exam_window.cjs
echo.
