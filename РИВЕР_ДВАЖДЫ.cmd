@echo off
chcp 866 >nul
if "%~1"=="" cmd /k ""%~f0" go" & exit /b
title èÆØ‡†¢™† ‡®¢•‡†, Ø‡Æ¢•‡™†
cd /d "%~dp0"
echo è‡Æ¢•‡Ô•¨, ≠• ®·Ø‡†¢´Ô•‚ ´® ØÆØ‡†¢™† ‡®¢•‡† Æ§≠Æ ® ‚Æ ¶• §¢†¶§Î. é™Æ´Æ 10 ¨®≠„‚.
chcp 65001 >nul
echo --- 1 / 3
node tools\heavy_run.cjs tools\post2\river_dbl.cjs 170 9 0 || goto bad
echo --- 2 / 3
node tools\heavy_run.cjs tools\post2\river_dbl.cjs 170 9 12 || goto bad
echo --- 3 / 3
node tools\heavy_run.cjs tools\post2\river_dbl.cjs 170 9 24 || goto bad
echo.
echo === –†–∞—Å—á—ë—Ç –∑–∞–∫–æ–Ω—á–µ–Ω ===
exit /b
:bad
echo === –û–°–¢–ê–ù–û–í–ö–ê, —Å–º–æ—Ç—Ä–∏—Ç–µ —Å—Ç—Ä–æ–∫—É –≤—ã—à–µ ===
exit /b
