@echo off
chcp 65001 >nul
title Flop night
cd /d "%~dp0"
node tools\post2\flop_night.cjs
