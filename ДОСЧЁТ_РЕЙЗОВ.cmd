@echo off
chcp 65001 >nul
title Raises, the rest
cd /d "%~dp0"
node tools\post2\raise_rest.cjs
