@echo off
title SMW - keep this window open
cd /d "%~dp0"
"C:\Program Files\nodejs\node.exe" scripts\share.js
echo.
echo The website has stopped. You can close this window.
pause >nul
