@echo off
chcp 65001 >nul
title Turn and flop raises
cd /d "%~dp0"
set GT=50000
set GF=25000
set GR=100000
node tools\post2\raise_window.cjs
