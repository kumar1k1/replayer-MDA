@echo off
title MDA v2 - новая модель
cd /d "%~dp0"
if "%1"=="" cmd /k "%~f0" go & exit
node tools\post2\v2_run.cjs
