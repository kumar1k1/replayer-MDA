@echo off
chcp 866 >nul
if "%~1"=="" cmd /k ""%~f0" go" & exit /b
title è‡Æ¢•‡™† Ô§‡†, ‡®¢•‡
cd /d "%~dp0"
echo ëÆØ•‡≠®™ ®ß¢•·‚•≠ ‚ÆÁ≠Æ. ëÁ®‚†•¨, ™†™„Ó §Æ´Ó Ø‡®°Î´® ß†°®‡†•‚ ‡†·ÁÒ‚. é™Æ´Æ 20 ¨®≠„‚.
chcp 65001 >nul
node tools\heavy_run.cjs tools\post2\core_run.cjs 1000 8 || goto bad
echo.
echo === –†–∞—Å—á—ë—Ç –∑–∞–∫–æ–Ω—á–µ–Ω ===
exit /b
:bad
echo === –û–°–¢–ê–ù–û–í–ö–ê, —Å–º–æ—Ç—Ä–∏—Ç–µ —Å—Ç—Ä–æ–∫—É –≤—ã—à–µ ===
exit /b
