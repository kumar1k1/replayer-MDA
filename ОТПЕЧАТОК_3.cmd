@echo off
chcp 65001 >nul
cd /d "%~dp0"
title OTPECHATOK 3
echo Копия V4: отпечаток по ситуации - сеть сама вспоминает похожие прошлые решения игрока
echo Окно можно закрыть и открыть снова
echo.
echo Жду, пока закончит окно OTPECHATOK 2
node tools\post2\wait_file.cjs пост2/v4/отпечаток2_итог.txt
echo ШАГ 1 из 3. Читаю историю игроков, около 12 минут
node --max-old-space-size=8000 tools\post2\v4_att.cjs история 5
if errorlevel 1 goto end
echo ШАГ 2 из 3. Учу сеть вспоминать похожее
node --max-old-space-size=8000 tools\post2\v4_net3.cjs учить внимание 5
if errorlevel 1 goto end
echo ШАГ 3 из 3. Проверка на чужих людях
node --max-old-space-size=8000 tools\post2\v4_net3.cjs проверка 1 контроль2 внимание > pipeline\rec\пост2\v4\внимание_итог.txt
type pipeline\rec\пост2\v4\внимание_итог.txt
:end
echo.
echo Готово, окно можно закрыть.
cmd /k
