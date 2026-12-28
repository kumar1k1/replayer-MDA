@echo off
if not "%1"=="go" (
  cmd /k ""%~f0" go"
  exit /b
)
cd /d "%~dp0"
title Проверка выгоды
node tools\post2\truth.cjs
