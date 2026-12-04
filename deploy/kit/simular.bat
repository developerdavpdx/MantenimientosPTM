@echo off
setlocal EnableExtensions
title Mantenimientos PTM - Simulacion (no publica)
cd /d "%~dp0"

echo ============================================================
echo   SIMULACION de despliegue - Mantenimientos PTM
echo   Carpeta: %~dp0
echo ============================================================
echo.
echo No se copia nada y no se activa app_offline.
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0desplegar.ps1" -Simular %*
set "RC=%ERRORLEVEL%"

echo.
if "%RC%"=="0" (
    echo Simulacion terminada. Revisa el detalle en la carpeta logs.
) else (
    echo La simulacion termino con codigo %RC%.
)
echo.
pause
exit /b %RC%
