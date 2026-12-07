<#
    ---------------------------------------------------------------------------
    desplegar.ps1  -  Lanza la publicacion del kit sin escribir rutas
    ---------------------------------------------------------------------------
    Toma la carpeta "site" que esta junto a este script y llama a
    deploy-robocopy.ps1 con el ambiente y destino ya resueltos.

    Uso (desde la carpeta donde se descomprimio el kit):
        .\desplegar.ps1
        .\desplegar.ps1 -Simular
        .\desplegar.ps1 -Destino "C:\inetpub\wwwroot\MantenimientosTest"
#>

[CmdletBinding()]
param(
    [ValidateSet('TEST', 'PROD')][string]$Environment = 'TEST',
    [string]$Destino,
    [switch]$Simular,
    [switch]$OmitirWarmup,
    [switch]$ForzarOffline,
    [int]$MinOfflineSegundos
)

$ErrorActionPreference = 'Stop'

$raiz = $PSScriptRoot
$site = Join-Path $raiz 'site'
$deploy = Join-Path $raiz 'deploy-robocopy.ps1'

if (-not (Test-Path $site)) {
    throw "No se encontro la carpeta 'site' junto a este script ($raiz). Descomprime el kit completo."
}

if (-not (Test-Path $deploy)) {
    throw "No se encontro 'deploy-robocopy.ps1' junto a este script ($raiz)."
}

if ([string]::IsNullOrWhiteSpace($Destino)) {
    $Destino = if ($Environment -eq 'PROD') {
        'C:\inetpub\wwwroot\MantenimientosRelease'
    } else {
        'C:\inetpub\wwwroot\MantenimientosTest'
    }
}

Write-Host "Kit:     $raiz" -ForegroundColor Cyan
Write-Host "Origen:  $site" -ForegroundColor Cyan
Write-Host "Destino: $Destino" -ForegroundColor Cyan
Write-Host "Ambiente: $Environment" -ForegroundColor Cyan

$parametros = @{
    Environment = $Environment
    Origen      = $site
    Destino     = $Destino
}

if ($Simular)       { $parametros.Simular = $true }
if ($OmitirWarmup)  { $parametros.OmitirWarmup = $true }
if ($ForzarOffline) { $parametros.ForzarOffline = $true }
if ($PSBoundParameters.ContainsKey('MinOfflineSegundos')) { $parametros.MinOfflineSegundos = $MinOfflineSegundos }

& $deploy @parametros
exit $LASTEXITCODE
