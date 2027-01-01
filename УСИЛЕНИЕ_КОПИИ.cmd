@echo off
chcp 65001 >nul
cd /d "%~dp0"
title USILENIE KOPII
echo Чем усилить копию: 4 варианта, около 25 минут. Окно можно закрыть и открыть снова
echo.
echo ШАГ 1 из 5. Прежняя сеть, для сравнения
node --max-old-space-size=6000 tools\post2\v4_net2.cjs учить м 5
echo ШАГ 2 из 5. Плюс статы второго игрока
node --max-old-space-size=6000 tools\post2\v4_net2.cjs учить мс 5
echo ШАГ 3 из 5. Та же сеть, учится вдвое дольше
node --max-old-space-size=6000 tools\post2\v4_net2.cjs учить д 5
echo ШАГ 4 из 5. Сеть вдвое шире
node --max-old-space-size=6000 tools\post2\v4_net2.cjs учить б 5
echo ШАГ 5 из 5. Проверка на чужих людях
node --max-old-space-size=6000 tools\post2\v4_net2.cjs проверка м мс д б прежняя > pipeline\rec\пост2\v4\усиление_итог.txt
type pipeline\rec\пост2\v4\усиление_итог.txt
echo.
echo Готово, окно можно закрыть.
cmd /k
