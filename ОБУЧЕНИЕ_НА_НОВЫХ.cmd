@echo off
if not "%~1"=="go" (
  start "" cmd /k ""%~f0" go"
  exit /b
)
cd /d "%~dp0"
title Обучение модели на новых раздачах
echo Обучение на новых раздачах. Рабочая модель не меняется.
echo При новом запуске продолжит с последнего готового шага.
node tools\post2\known_plan.cjs 8
echo Окно можно закрывать.
