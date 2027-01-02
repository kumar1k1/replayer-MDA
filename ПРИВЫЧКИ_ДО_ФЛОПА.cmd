@echo off
chcp 65001 >nul
title Preflop habits
cd /d "%~dp0"
node tools\post2\pf_pers.cjs сбор 2 440
