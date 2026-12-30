@echo off
chcp 866 >nul
if "%~1"=="" cmd /k ""%~f0" go" & exit /b
title èÆØ‡†¢™® ØÆ ÆÁ•‡•§®, Ø‡Æ¢•‡™†
cd /d "%~dp0"
echo ÇÎ™´ÓÁ†•¨ ØÆØ‡†¢™® ¨Æ§•´® ØÆ Æ§≠Æ© ® ·¨Æ‚‡®¨, ‚ÆÁ≠•• ´® „£†§Î¢†Ó‚·Ô ‡„™®. é™Æ´Æ 15 ¨®≠„‚.
chcp 65001 >nul
node tools\heavy_run.cjs tools\post2\fix_dbl.cjs 400 9 || goto bad
echo.
echo === –†–∞—Å—á—ë—Ç –∑–∞–∫–æ–Ω—á–µ–Ω ===
exit /b
:bad
echo === –û–°–¢–ê–ù–û–í–ö–ê, —Å–º–æ—Ç—Ä–∏—Ç–µ —Å—Ç—Ä–æ–∫—É –≤—ã—à–µ ===
exit /b
