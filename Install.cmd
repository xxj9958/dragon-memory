@echo off
setlocal
cd /d "%~dp0" || exit /b 1
where node >nul 2>nul || goto missing
node --test test.cjs
if errorlevel 1 goto fail
node install.cjs
if errorlevel 1 goto fail
echo.
echo Dragon Memory installed. Restart Codex and review both commands in /hooks.
echo If hooks show "untrusted", approve only the two dragon-memory commands.
pause
exit /b 0
:missing
echo Node.js 22.13 or newer is required.
:fail
echo Installation failed. Check the message above.
pause
exit /b 1
