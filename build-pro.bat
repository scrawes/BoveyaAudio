@echo off
cd /d "%~dp0"
call npm install
call npm run tauri:pro
echo.
echo Pro kurulum dosyasi: src-tauri\target\release\bundle\nsis\Boveya Audio Pro_*_x64-setup.exe
pause
