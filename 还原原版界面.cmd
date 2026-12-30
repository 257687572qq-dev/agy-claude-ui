@echo off
chcp 65001 >nul
cd /d "%~dp0"
node bin/agy-claude-ui.mjs revert
pause
