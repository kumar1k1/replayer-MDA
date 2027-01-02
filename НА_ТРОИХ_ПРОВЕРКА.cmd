@echo off
chcp 65001 >nul
title Three-way check
cd /d "%~dp0"
node tools\post2\many_confirm.cjs
