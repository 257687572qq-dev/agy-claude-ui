@echo off
chcp 65001 >nul
cd /d "%~dp0"
node bin/agy-claude-ui.mjs autostart on
node bin/agy-claude-ui.mjs watch --bg
node bin/agy-claude-ui.mjs status
pause
