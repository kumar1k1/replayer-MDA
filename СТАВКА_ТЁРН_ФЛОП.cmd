@echo off
chcp 65001 >nul
title Turn and flop bets
cd /d "%~dp0"
set GT=50000
set GF=12000
node tools\post2\first_bet_window.cjs
