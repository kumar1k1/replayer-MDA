@echo off
chcp 866 >nul
if "%~1"=="" cmd /k ""%~f0" go" & exit /b
title ���� ��
cd /d "%~dp0"
echo ��筠� �஢�ઠ �� ������.
chcp 65001 >nul
node tools\post2\core_night.cjs || goto bad
echo.
echo === Расчёт закончен ===
exit /b
:bad
echo === ОСТАНОВКА, смотрите строку выше ===
exit /b
