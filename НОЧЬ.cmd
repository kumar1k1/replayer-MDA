@echo off
cd /d "%~dp0"
chcp 65001 >nul
node tools\post2\queue.cjs
pause
