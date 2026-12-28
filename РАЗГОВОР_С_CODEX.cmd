@echo off
cd /d "%~dp0"
title Claude ¨ Codex
powershell -NoProfile -ExecutionPolicy Bypass -File tools\codex_view.ps1
