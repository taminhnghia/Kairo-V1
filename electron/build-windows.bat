@echo off
title Build Kairo Browser Windows Installer (.exe)
echo ====================================================
echo   Kairo Browser - Dong goi bo cai dat Windows (.exe)
echo ====================================================
cd /d "%~dp0\.."
call npm install --legacy-peer-deps
if errorlevel 1 goto :err
call npm run build
if errorlevel 1 goto :err
cd /d "%~dp0"
call npm install --legacy-peer-deps
if errorlevel 1 goto :err
call npm run build:win
if errorlevel 1 goto :err
echo.
echo [THANH CONG] File cai dat .exe da nam trong thu muc: electron\release\
explorer "%~dp0release"
pause
exit /b 0
:err
echo.
echo [LOI] Vui long kiem tra da cai Node.js 20+ truoc khi chay!
pause
exit /b 1
