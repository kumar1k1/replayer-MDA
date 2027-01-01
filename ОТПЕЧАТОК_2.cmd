@echo off
chcp 65001 >nul
cd /d "%~dp0"
title OTPECHATOK 2
echo Копия V4: выученный отпечаток игрока. Окно можно закрыть и открыть снова
echo.
echo Жду, пока окно TRI KOPII закончит, чтобы не перегревать компьютер
node tools\post2\wait_file.cjs пост2/v4/копии3_итог.txt
echo ШАГ 1 из 5. Целые раздачи заново, серии ставок строго
node --max-old-space-size=4000 tools\post2\v4_lines.cjs 5 > pipeline\rec\пост2\v4\целые2.log
if errorlevel 1 goto end
echo ШАГ 2 из 5. Читаю историю игроков, около 12 минут
set FP2=1
node --max-old-space-size=8000 tools\post2\v4_fp.cjs 5
if errorlevel 1 goto end
set FP2=
echo ШАГ 3 из 5. Учу с выученным отпечатком
node --max-old-space-size=8000 tools\post2\v4_net3.cjs учить отпечаток2 5
if errorlevel 1 goto end
echo ШАГ 4 из 5. Учу столько же без него, для честного сравнения
node --max-old-space-size=8000 tools\post2\v4_net3.cjs учить контроль2 5
if errorlevel 1 goto end
echo ШАГ 5 из 5. Проверка на чужих людях
node --max-old-space-size=8000 tools\post2\v4_net3.cjs проверка 1 контроль2 отпечаток2 отпечаток > pipeline\rec\пост2\v4\отпечаток2_итог.txt
type pipeline\rec\пост2\v4\отпечаток2_итог.txt
:end
echo.
echo Готово, окно можно закрыть.
cmd /k
