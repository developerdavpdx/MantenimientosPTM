<#
    ---------------------------------------------------------------------------
    deploy.ps1  -  Publica un paquete en un sitio IIS de forma segura
    ---------------------------------------------------------------------------
    Que hace (en este orden):
      1. Deja el sitio en "app_offline" (los usuarios ven una pagina de mantenimiento,
         no un error)  -> lo hace MSDeploy con -enableRule:AppOffline
      2. Sincroniza SOLO los archivos que cambiaron
      3. Quita el app_offline y hace warm-up (primera peticion para compilar vistas)
      4. Verifica que el sitio responda 200

    Modos:
      - Local (recomendado): ejecutar EN el servidor; copia a la carpeta del sitio.
      - Remoto: por el servicio de Web Deploy (puerto 8172) desde otra maquina.

    Requisitos:
      - Web Deploy 3.6 instalado en el servidor (msdeploy.exe).
      - Modo local: los permisos de escritura en la carpeta del sitio.
      - Modo remoto: Servicio de implementacion web habilitado + usuario.

    Uso:
        # TEST (local en el servidor)
        .\deploy.ps1 -Environment TEST -Package .\dist\MantenimientosPTM_20261202_2100.zip

        # PRODUCCION (local en el servidor)
        .\deploy.ps1 -Environment PROD -Package .\dist\MantenimientosPTM_20261202_2100.zip

        # Remoto a produccion
        .\deploy.ps1 -Environment PROD -Package .\...zip -Remoto -ComputerName "https://129.80.97.150:8172/msdeploy.axd?site=PTM" -Usuario "deploy" -Password "***"

    IMPORTANTE:
      - El SQL va ANTES (scripts idempotentes). Este script solo publica archivos.
      - No sobreescribe Web.config: usa -skip:objectName=filePath,absolutePath="\\Web\.config$"
        salvo que pases -IncluirWebConfig.
#>

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][ValidateSet('TEST', 'PROD')][string]$Environment,
    [Parameter(Mandatory = $true)][string]$Package,

    # Rutas locales de los sitios (modo local)
    [string]$RutaSitioTest = 'C:\inetpub\wwwroot\MantenimientosTest',
    [string]$RutaSitioProd = 'C:\inetpub\wwwroot\MantenimientosRelease',

    # URLs para el warm-up
    [string]$UrlTest = 'http://129.80.97.150:8081/',
    [string]$UrlProd = 'http://129.80.97.150:8083/',

    [switch]$Remoto,
    [string]$ComputerName,
    [string]$Usuario,
    [string]$Password,

    [switch]$IncluirWebConfig,
    [string]$MsDeploy = 'C:\Program Files\IIS\Microsoft Web Deploy V3\msdeploy.exe'
)

$ErrorActionPreference = 'Stop'

function Write-Paso($texto) { Write-Host "==> $texto" -ForegroundColor Cyan }

if (-not (Test-Path $Package)) { throw "No existe el paquete: $Package" }
if (-not (Test-Path $MsDeploy)) { throw "No se encontro msdeploy.exe en: $MsDeploy  (instala Web Deploy 3.6)" }

$rutaSitio = if ($Environment -eq 'PROD') { $RutaSitioProd } else { $RutaSitioTest }
$urlWarm   = if ($Environment -eq 'PROD') { $UrlProd } else { $UrlTest }

Write-Paso "Publicando en $Environment"
Write-Host "    Paquete: $Package"
if ($Remoto) { Write-Host "    Destino: $ComputerName" } else { Write-Host "    Destino: $rutaSitio" }

# --- Destino
if ($Remoto) {
    if (-not $ComputerName) { throw 'Falta -ComputerName para el modo remoto' }
    $destino = "auto,computerName=`"$ComputerName`""
    if ($Usuario) { $destino += ",userName=$Usuario,password=$Password,authType=Basic" }
} else {
    $destino = "contentPath=`"$rutaSitio`""
}

# --- Argumentos de msdeploy
$msdeployArgs = @(
    '-verb:sync',
    "-source:package=`"$Package`"",
    "-dest:$destino",
    '-enableRule:AppOffline',       # muestra app_offline.htm durante la copia
    '-enableRule:DoNotDeleteRule'   # no borra archivos que no vienen en el paquete
)

if (-not $IncluirWebConfig) {
    # No tocar el Web.config del servidor (cadena de conexion/productivo)
    $msdeployArgs += '-skip:objectName=filePath,absolutePath="\\Web\.config$"'
}

Write-Paso 'Sincronizando archivos (app_offline activo durante la copia)...'
& $MsDeploy @msdeployArgs

if ($LASTEXITCODE -ne 0) {
    throw "msdeploy fallo con codigo $LASTEXITCODE. El sitio conserva la version anterior."
}

Write-Paso 'Warm-up (primera peticion para compilar vistas)...'
Start-Sleep -Seconds 2

$intentos = 0
$ok = $false
while ($intentos -lt 5 -and -not $ok) {
    $intentos++
    try {
        $resp = Invoke-WebRequest -Uri $urlWarm -UseBasicParsing -TimeoutSec 30
        if ($resp.StatusCode -eq 200) { $ok = $true }
        else { Write-Warning "Intento $intentos : HTTP $($resp.StatusCode)" }
    } catch {
        Write-Warning "Intento $intentos : $($_.Exception.Message)"
        Start-Sleep -Seconds 3
    }
}

if (-not $ok) {
    Write-Warning "El sitio no respondio 200 en $urlWarm. Revisa el Event Viewer / log de la app."
    exit 2
}

Write-Host ''
Write-Host "OK - $Environment publicado y respondiendo en $urlWarm" -ForegroundColor Green
Write-Host 'Recuerda: validar en el portal (login + modulo afectado) antes de cerrar el cambio.' -ForegroundColor Yellow
