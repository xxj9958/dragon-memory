@echo off
setlocal
cd /d "%~dp0" || exit /b 1
node install.cjs remove
if errorlevel 1 goto fail
echo Restart Codex. Your local database was preserved.
pause
exit /b 0
:fail
echo Unable to remove hooks. See the error above.
pause
exit /b 1
