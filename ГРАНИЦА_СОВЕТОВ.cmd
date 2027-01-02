@echo off
chcp 65001 >nul
title Stable advice check
cd /d "%~dp0"
echo ГРАНИЦА СОВЕТОВ: три независимых расчёта по 240 доигрываний, 60 тысяч рук
set ИМЯ=_г1
set NP=240
set SD=11
node --max-old-space-size=9000 tools\post2\full_exam.cjs 60000
if errorlevel 1 goto end
set ИМЯ=_г2
set NP=240
set SD=12
node --max-old-space-size=9000 tools\post2\full_exam.cjs 60000
if errorlevel 1 goto end
set ИМЯ=_г3
set NP=240
set SD=13
node --max-old-space-size=9000 tools\post2\full_exam.cjs 60000
if errorlevel 1 goto end
node --max-old-space-size=6000 tools\post2\full_eq.cjs pipeline\rec\пост2\общий_г1\строки.ndjson pipeline\rec\пост2\общий_г2\строки.ndjson pipeline\rec\пост2\общий_г3\строки.ndjson
:end
