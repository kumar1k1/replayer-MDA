@echo off
chcp 65001 >nul
title Full exam rehearsal 2
cd /d "%~dp0"
set ИМЯ=2
set NP=240
echo РЕПЕТИЦИЯ ОБЩЕГО ЭКЗАМЕНА, ВТОРОЙ СЧЁТ: 450 тысяч рук, добавлен колл олл-ина до флопа, 240 доигрываний
node --max-old-space-size=9000 tools\post2\full_exam.cjs 450000
if errorlevel 1 goto end
node --max-old-space-size=9000 tools\post2\full_judge.cjs pipeline\rec\пост2\общий2\строки.ndjson
:end
