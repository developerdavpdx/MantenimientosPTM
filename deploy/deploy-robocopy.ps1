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
    [switch]$ForzarOffline,
    [int]$MinOfflineSegundos = 3,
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
$reloj = [System.Diagnostics.Stopwatch]::new()
$archivosPorCopiar = -1

try {
    # -----------------------------------------------------------------------
    # 2.5) Pre-escaneo: que hay realmente para copiar (sin tocar nada)
    #      Robocopy /L solo lista; sirve para no activar mantenimiento en balde.
    # -----------------------------------------------------------------------
    $rcScan = @(
        $Origen,
        $Destino,
        '/E', '/R:1', '/W:1',
        '/L',            # solo listar
        '/NJH', '/NJS',  # sin cabecera ni resumen
        '/NDL',          # sin carpetas
        '/NC',           # sin clase de archivo
        '/FP',           # ruta completa
        '/XX',           # excluir "extras" del destino (firmas, evidencias, logs)
        '/XF', 'Web.config', 'app_offline.htm'
    )
    if ($IncluirWebConfig) { $rcScan = $rcScan | Where-Object { $_ -ne 'Web.config' } }

    $listado = & robocopy @rcScan 2>$null
    $archivosPorCopiar = @($listado | Where-Object { $_ -and $_.Trim() -ne '' }).Count
    Add-Content -Path $log -Value "Archivos por copiar: $archivosPorCopiar"

    Write-Host "    Archivos por copiar: $archivosPorCopiar"

    if ($archivosPorCopiar -eq 0) {
        Write-Ok 'Sin cambios que publicar: no se activa mantenimiento ni se copia nada.'
        Write-Host "    (El sitio no se toca. Log: $log)"
        exit 0
    }

    # -----------------------------------------------------------------------
    # 3) app_offline
    #    - Si el paquete trae DLL: se activa (salvo -OmitirOffline).
    #    - Si no trae DLL: solo con -ForzarOffline.
    # -----------------------------------------------------------------------
    $necesitaOffline = (-not $OmitirOffline) -and ($tieneDll -or $ForzarOffline)
    if ($necesitaOffline) {
        if (-not (Test-Path $RutaAppOffline)) { throw "No existe la pagina de mantenimiento: $RutaAppOffline" }
        if (-not $Simular) {
            Write-Paso "Activando mantenimiento para $archivosPorCopiar archivo(s) (ventana minima ${MinOfflineSegundos}s)"
            Copy-Item $RutaAppOffline -Destination (Join-Path $Destino 'app_offline.htm') -Force
            $offlineActivo = $true
            $reloj.Start()
        }
    }
    elseif (-not $tieneDll) {
        Write-Aviso 'El paquete no trae bin\MantenimientosPTM.dll y no se uso -ForzarOffline: se publica sin mantenimiento.'
    }

    # -----------------------------------------------------------------------
    # 4) Robocopy en orden: primero JS/CSS, luego vistas y al final el resto.
    #    Asi, si algun dia se publica sin mantenimiento, el JS nuevo entra
    #    antes que la vista nueva (compatible hacia atras).
    # -----------------------------------------------------------------------
    function Copiar-Carpeta([string]$src, [string]$dst, [string]$etiqueta) {
        if (-not (Test-Path $src)) { return }
        New-Item -ItemType Directory -Force -Path $dst | Out-Null
        $rcArgs = @(
            $src, $dst,
            '/E', '/R:2', '/W:2', '/NP', '/NFL', '/NDL',
            '/XF', 'Web.config', 'app_offline.htm',
            "/LOG+:$log"
        )
        if ($IncluirWebConfig) { $rcArgs = $rcArgs | Where-Object { $_ -ne 'Web.config' } }
        if ($Simular) { $rcArgs += '/L' }
        Write-Host "    -> $etiqueta"
        & robocopy @rcArgs | Out-Null
        if ($LASTEXITCODE -ge 8) { throw "robocopy fallo en $etiqueta (codigo $LASTEXITCODE)" }
    }

    Write-Paso 'Sincronizando archivos con robocopy...'
    Copiar-Carpeta (Join-Path $Origen 'Scripts') (Join-Path $Destino 'Scripts') 'Scripts (JS)'
    Copiar-Carpeta (Join-Path $Origen 'Content') (Join-Path $Destino 'Content') 'Content (CSS e imagenes)'
    Copiar-Carpeta (Join-Path $Origen 'Views')   (Join-Path $Destino 'Views')   'Views'

    # Resto del sitio (bin, imagenes del root, etc.), sin repetir lo ya copiado.
    $rcArgs = @(
        $Origen,
        $Destino,
        '/E', '/R:2', '/W:2', '/NP', '/NFL', '/NDL',
        '/XD', (Join-Path $Origen 'Scripts'), (Join-Path $Origen 'Content'), (Join-Path $Origen 'Views'),
        '/XF', 'Web.config', 'app_offline.htm',
        "/LOG+:$log"
    )
    if ($IncluirWebConfig) { $rcArgs = $rcArgs | Where-Object { $_ -ne 'Web.config' } }
    if ($Simular) { $rcArgs += '/L' }
    Write-Host '    -> resto del sitio'
    & robocopy @rcArgs | Out-Null
    $rc = $LASTEXITCODE

    if ($rc -ge 8) {
        throw "robocopy fallo con codigo $rc (revisa el log: $log)"
    }
    Write-Ok "robocopy termino con codigo $rc (0-7 = correcto)"

    # Ventana minima de mantenimiento: que la pagina alcance a verse.
    if ($offlineActivo -and $MinOfflineSegundos -gt 0) {
        $faltan = $MinOfflineSegundos - $reloj.Elapsed.TotalSeconds
        if ($faltan -gt 0) {
            Write-Host ("    Mantenimiento visible: esperando {0:N1}s" -f $faltan)
            Start-Sleep -Milliseconds ([int]([math]::Ceiling($faltan) * 1000))
        }
    }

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
        $reloj.Stop()
        Write-Ok ("app_offline retirado (ventana de mantenimiento: {0:N1}s)" -f $reloj.Elapsed.TotalSeconds)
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
