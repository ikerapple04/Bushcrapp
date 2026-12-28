@echo off
title Rutas de montana
cd /d "%~dp0"
if not exist "app\index.html" (
  echo Primero descomprime el archivo: clic derecho, Extraer todo.
  pause
  exit /b
)
where node >nul 2>nul
if errorlevel 1 (
  echo Falta Node.js. Instalalo desde https://nodejs.org y vuelve a abrir este archivo.
  start "" https://nodejs.org
  pause
  exit /b
)
node servidor.mjs
pause
