@echo off
setlocal EnableExtensions
title Mantenimientos PTM - Despliegue TEST
cd /d "%~dp0"

rem ---------------------------------------------------------------------------
rem  Verifica permisos de administrador y se auto-eleva (UAC).
rem ---------------------------------------------------------------------------
net session >nul 2>&1
if errorlevel 1 (
    echo Solicitando permisos de administrador...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)

echo ============================================================
echo   Despliegue Mantenimientos PTM  (TEST)
echo   Carpeta: %~dp0
echo ============================================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0desplegar.ps1" %*
set "RC=%ERRORLEVEL%"

echo.
if "%RC%"=="0" (
    echo Despliegue terminado correctamente.
) else (
    echo El despliegue termino con codigo %RC%.
    echo Revisa el detalle en la carpeta logs.
)
echo.
pause
exit /b %RC%
