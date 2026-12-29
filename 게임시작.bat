@echo off
chcp 65001 >nul
title The Mafia
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js가 필요합니다. https://nodejs.org 에서 설치한 뒤 다시 실행해 주세요. & pause & exit /b 1)
if not exist node_modules call npm install
start "" /min cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000"
node server/index.js
pause
