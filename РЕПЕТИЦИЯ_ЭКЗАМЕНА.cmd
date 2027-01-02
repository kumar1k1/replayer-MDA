@echo off
chcp 65001 >nul
title Full exam rehearsal
cd /d "%~dp0"
echo РЕПЕТИЦИЯ ОБЩЕГО ЭКЗАМЕНА: 450 тысяч сданных рук, вся раздача целиком
node --max-old-space-size=9000 tools\post2\full_exam.cjs 450000
if errorlevel 1 goto end
node --max-old-space-size=9000 tools\post2\full_judge.cjs
set ИТОГ=y1
node --max-old-space-size=9000 tools\post2\full_judge.cjs
:end
