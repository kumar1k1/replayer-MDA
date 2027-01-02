@echo off
chcp 65001 >nul
title Playouts check
cd /d "%~dp0"
echo СВЕРКА: хватает ли 60 доигрываний на решение. 60 тысяч рук, три прохода
set ИМЯ=_д60
set NP=60
set SD=0
node --max-old-space-size=9000 tools\post2\full_exam.cjs 60000
if errorlevel 1 goto end
set ИМЯ=_д60б
set NP=60
set SD=1
node --max-old-space-size=9000 tools\post2\full_exam.cjs 60000
if errorlevel 1 goto end
set ИМЯ=_д240
set NP=240
set SD=0
node --max-old-space-size=9000 tools\post2\full_exam.cjs 60000
if errorlevel 1 goto end
echo 60 ПРОТИВ 240
node --max-old-space-size=9000 tools\post2\full_np.cjs pipeline\rec\пост2\общий_д60\строки.ndjson pipeline\rec\пост2\общий_д240\строки.ndjson
echo 60 ПРОТИВ 60 С ДРУГОЙ СЛУЧАЙНОСТЬЮ
node --max-old-space-size=9000 tools\post2\full_np.cjs pipeline\rec\пост2\общий_д60\строки.ndjson pipeline\rec\пост2\общий_д60б\строки.ndjson
:end
