@echo off
echo Uruchamianie Generatora ofert i faktur...
cd /d "%~dp0"
start http://localhost:3000
node server.js
pause