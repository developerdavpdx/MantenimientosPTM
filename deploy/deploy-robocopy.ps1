<#
    ---------------------------------------------------------------------------
    deploy-robocopy.ps1  -  Publica una carpeta plana del sitio con ROBOCOPY
    ---------------------------------------------------------------------------
    Pensado para:
      - Ejecutarse EN el servidor IIS (runner self-hosted / sesion local), o
      - Desde una maquina que SI tenga acceso SMB a la carpeta del sitio.

    Que hace (en orden):
      1. Copia app_offline.htm al sitio (si el paquete trae DLL y no se omite).
      2. Sincroniza con robocopy SOLO lo que cambio (no borra archivos ajenos).
      3. Quita app_offline.htm.
      4. Warm-up + verificacion HTTP 200.
      5. Deja log en deploy\logs.

    NO sobreescribe Web.config (se excluye siempre), salvo que lo pidas con
    -IncluirWebConfig.

    Uso (en el servidor):
        .\deploy-robocopy.ps1 -Environment TEST `
            -Origen D:\build\dist\20261202_1700\site `
            -Destino C:\inetpub\wwwroot\MantenimientosTest

        # Simulacion (no copia, no toca app_offline):
        .\deploy-robocopy.ps1 -Environment TEST -Origen ... -Destino ... -Simular

        # UNC con credenciales (si el servidor expone SMB):
        .\deploy-robocopy.ps1 -Environment TEST -Origen ... `
            -Destino "\\129.80.97.150\c$\inetpub\wwwroot\MantenimientosTest" `
            -Usuario "DOMINIO\usuario" -Password "***"

    Codigos de salida:
        0  OK
        2  OK pero el sitio no respondio 200 en el warm-up
        3  Publicado, pero el sello del Login no corresponde al ambiente
        1  Error de validacion / robocopy >= 8 / fallo de copia
#>

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][ValidateSet('TEST', 'PROD')][string]$Environment,
    [Parameter(Mandatory = $true)][string]$Origen,
    [Parameter(Mandatory = $true)][string]$Destino,

    [string]$RutaAppOffline,
    [switch]$OmitirOffline,
    [switch]$IncluirWebConfig,
    [switch]$OmitirWarmup,
    [string]$UrlTest = 'http://129.80.97.150:8081/',
    [string]$UrlProd = 'http://129.80.97.150:8083/',

    [string]$Usuario,
    [string]$Password,
    [switch]$Simular,
    [string]$LogDir
)

$ErrorActionPreference = 'Stop'

# $PSScriptRoot no siempre esta disponible al evaluar los valores por defecto.
if (-not $RutaAppOffline) { $RutaAppOffline = Join-Path $PSScriptRoot 'app_offline.htm' }
if (-not $LogDir) { $LogDir = Join-Path $PSScriptRoot 'logs' }

function Write-Paso($texto) { Write-Host "==> $texto" -ForegroundColor Cyan }
function Write-Ok($texto) { Write-Host "OK  $texto" -ForegroundColor Green }
function Write-Aviso($texto) { Write-Host "!!  $texto" -ForegroundColor Yellow }

$marca = Get-Date -Format 'yyyyMMdd_HHmmss'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$log = Join-Path $LogDir "deploy_$($Environment.ToLower())_$marca.log"
$urlWarm = if ($Environment -eq 'PROD') { $UrlProd } else { $UrlTest }

Write-Paso "Publicando en $Environment con robocopy"
Write-Host "    Origen : $Origen"
Write-Host "    Destino: $Destino"
Write-Host "    Log    : $log"
if ($Simular) { Write-Aviso 'Modo SIMULACION: no se copia nada ni se activa app_offline.' }

# ---------------------------------------------------------------------------
# 1) Validaciones
# ---------------------------------------------------------------------------
if (-not (Test-Path $Origen)) { throw "No existe la carpeta de origen: $Origen" }
if (-not (Test-Path (Join-Path $Origen 'bin\MantenimientosPTM.dll'))) {
    Write-Aviso "La carpeta de origen no tiene bin\MantenimientosPTM.dll. Verifica que sea la publicacion del sitio."
}
if (-not $Simular -and -not (Test-Path $Destino)) {
    throw "No existe la carpeta destino: $Destino (crea el sitio IIS primero)"
}

$tieneDll = Test-Path (Join-Path $Origen 'bin\MantenimientosPTM.dll')

# ---------------------------------------------------------------------------
# 2) Acceso a UNC con credenciales (opcional)
# ---------------------------------------------------------------------------
$mapeo = $null
if ($Usuario -and $Destino -match '^\\\\[^\\]+\\[^\\]+') {
    $share = ($Destino -split '\\' | Where-Object { $_ -ne '' } | Select-Object -First 2) -join '\'
    $share = "\\$share"
    Write-Paso "Abriendo conexion SMB a $share"
    if (Get-Command New-SmbMapping -ErrorAction SilentlyContinue) {
        $mapeo = New-SmbMapping -RemotePath $share -UserName $Usuario -Password $Password -Persistent $false
    }
    else {
        & net use $share $Password /user:$Usuario | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "No fue posible abrir la conexion SMB a $share" }
    }
}

$offlineActivo = $false
$exito = $false

try {
    # -----------------------------------------------------------------------
    # 3) app_offline (solo si el paquete trae DLL y no se omite)
    # -----------------------------------------------------------------------
    $necesitaOffline = $tieneDll -and (-not $OmitirOffline)
    if ($necesitaOffline) {
        if (-not (Test-Path $RutaAppOffline)) { throw "No existe la pagina de mantenimiento: $RutaAppOffline" }
        if (-not $Simular) {
            Write-Paso 'Activando app_offline.htm (los usuarios ven mantenimiento durante la copia)'
            Copy-Item $RutaAppOffline -Destination (Join-Path $Destino 'app_offline.htm') -Force
            $offlineActivo = $true
        }
    }
    elseif (-not $tieneDll) {
        Write-Host '    (Sin DLL en el paquete: publicacion solo de JS/CSS/vistas, no requiere app_offline)'
    }

    # -----------------------------------------------------------------------
    # 4) Robocopy
    # -----------------------------------------------------------------------
    $rcArgs = @(
        $Origen,
        $Destino,
        '/E',            # subcarpetas, incluidas vacias
        '/R:2',          # 2 reintentos
        '/W:2',          # 2 s de espera
        '/NP',           # sin porcentaje
        '/NFL',          # sin listar archivos
        '/NDL',          # sin listar carpetas
        '/XF', 'Web.config', 'app_offline.htm',
        "/LOG+:$log"
    )
    if ($IncluirWebConfig) { $rcArgs = $rcArgs | Where-Object { $_ -ne 'Web.config' } }
    if ($Simular) { $rcArgs += '/L' }

    Write-Paso 'Sincronizando archivos con robocopy...'
    & robocopy @rcArgs
    $rc = $LASTEXITCODE

    if ($rc -ge 8) {
        throw "robocopy fallo con codigo $rc (revisa el log: $log)"
    }
    Write-Ok "robocopy termino con codigo $rc (0-7 = correcto)"

    $exito = $true
}
catch {
    Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
    if ($offlineActivo) {
        Write-Aviso "La copia fallo y app_offline.htm se dejo ACTIVO en el sitio."
        Write-Aviso "Corrige el problema y borra manualmente: $(Join-Path $Destino 'app_offline.htm')"
    }
    exit 1
}
finally {
    # -----------------------------------------------------------------------
    # 5) Quitar app_offline (solo si la copia fue bien)
    # -----------------------------------------------------------------------
    if ($exito -and $offlineActivo -and -not $Simular) {
        $rutaOffline = Join-Path $Destino 'app_offline.htm'
        if (Test-Path $rutaOffline) { Remove-Item $rutaOffline -Force }
        Write-Ok 'app_offline.htm retirado'
    }

    if ($mapeo) {
        Remove-SmbMapping -RemotePath $mapeo.RemotePath -Force -ErrorAction SilentlyContinue
    }
}

# ---------------------------------------------------------------------------
# 6) Warm-up + verificacion
# ---------------------------------------------------------------------------
if ($Simular -or $OmitirWarmup) {
    Write-Host ''
    Write-Ok "$Environment sincronizado (sin warm-up). Log: $log"
    exit 0
}

Write-Paso "Warm-up y verificacion ($urlWarm)..."
Start-Sleep -Seconds 2
$intentos = 0
$ok = $false
while ($intentos -lt 5 -and -not $ok) {
    $intentos++
    try {
        $resp = Invoke-WebRequest -Uri $urlWarm -UseBasicParsing -TimeoutSec 30
        if ($resp.StatusCode -eq 200) { $ok = $true }
        else { Write-Warning "Intento $intentos : HTTP $($resp.StatusCode)" }
    }
    catch {
        Write-Warning "Intento $intentos : $($_.Exception.Message)"
        Start-Sleep -Seconds 3
    }
}

if (-not $ok) {
    Write-Aviso "El sitio no respondio 200 en $urlWarm. Revisa el Event Viewer / Logs de la app."
    exit 2
}

# ---------------------------------------------------------------------------
# 7) Validacion del sello del Login (ambiente)
#    El Login decide el sello con appSettings["Database"]:
#    PTM_2022_FINAL => SelloProduccion.png ; TEST/DBADMIN => SelloPruebas.png
# ---------------------------------------------------------------------------
Write-Paso 'Validando el sello del Login...'
$selloEsperado  = if ($Environment -eq 'PROD') { 'SelloProduccion.png' } else { 'SelloPruebas.png' }
$selloProhibido = if ($Environment -eq 'PROD') { 'SelloPruebas.png' } else { 'SelloProduccion.png' }

try {
    $htmlLogin = (Invoke-WebRequest -Uri $urlWarm -UseBasicParsing -TimeoutSec 30).Content

    if ($htmlLogin -notmatch [regex]::Escape($selloEsperado)) {
        Write-Aviso "El Login no muestra el sello esperado ($selloEsperado). Revisa appSettings['Database'] en el Web.config del sitio."
        exit 3
    }

    if ($htmlLogin -match [regex]::Escape($selloProhibido)) {
        Write-Aviso "El Login muestra el sello equivocado ($selloProhibido) para $Environment. Revisa appSettings['Database'] en el Web.config."
        exit 3
    }

    Write-Ok "Sello del Login correcto: $selloEsperado"
}
catch {
    Write-Aviso "No se pudo validar el sello del Login: $($_.Exception.Message)"
    exit 3
}

Write-Host ''
Write-Ok "$Environment publicado y respondiendo en $urlWarm"
Write-Host 'Recuerda: validar en el portal (login + modulo afectado) antes de cerrar el cambio.' -ForegroundColor Yellow
exit 0
