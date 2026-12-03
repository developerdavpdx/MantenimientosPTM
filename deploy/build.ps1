<#
    ---------------------------------------------------------------------------
    build.ps1  -  Genera el paquete de despliegue (zip de Web Deploy)
    ---------------------------------------------------------------------------
    Requisitos en la maquina de build:
      - Visual Studio / MSBuild (viene con VS; el proyecto es .NET Framework MVC5)
      - MSDeploy (Web Deploy) solo para el despliegue, no para el paquete

    Uso:
        powershell -ExecutionPolicy Bypass -File deploy\build.ps1
        powershell -ExecutionPolicy Bypass -File deploy\build.ps1 -Configuration Release

    Salida:
        dist\MantenimientosPTM_<version>.zip      (paquete Web Deploy)
        dist\<version>\deploy-manifest.txt        (que se construyo y cuando)
#>

[CmdletBinding()]
param(
    [string]$Configuration = 'Release',
    [string]$Version = (Get-Date -Format 'yyyyMMdd_HHmm'),
    [string]$Solution = 'MantenimientosPTM.sln',
    [string]$Project = 'MantenimientosPTM\MantenimientosPTM.csproj',
    [switch]$CarpetaPlana
)

$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz

$dist = Join-Path $raiz 'dist'
$carpetaVersion = Join-Path $dist $Version
$zip = Join-Path $dist "MantenimientosPTM_$Version.zip"

New-Item -ItemType Directory -Force -Path $carpetaVersion | Out-Null

# --- 1) Localizar MSBuild (vswhere es lo mas estable)
$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
$msbuild = $null

if (Test-Path $vswhere) {
    $msbuild = & $vswhere -latest -products * -requires Microsoft.Component.MSBuild -find 'MSBuild\**\Bin\MSBuild.exe' | Select-Object -First 1
}

if (-not $msbuild) {
    $candidato = Get-ChildItem 'C:\Program Files\Microsoft Visual Studio' -Recurse -Filter MSBuild.exe -ErrorAction SilentlyContinue |
                 Where-Object { $_.FullName -like '*\Current\Bin\MSBuild.exe' } |
                 Select-Object -First 1 -ExpandProperty FullName
    $msbuild = $candidato
}

if (-not $msbuild -or -not (Test-Path $msbuild)) {
    throw 'No se encontro MSBuild.exe. Abre una "Developer Command Prompt" o instala Visual Studio.'
}

Write-Host "MSBuild: $msbuild" -ForegroundColor Cyan
Write-Host "Version: $Version" -ForegroundColor Cyan

# --- 2) Compilar y empaquetar en un solo paso (Web Publish - Package)
$args = @(
    $Project,
    "/p:Configuration=$Configuration",
    '/p:DeployOnBuild=true',
    '/p:WebPublishMethod=Package',
    '/p:PackageAsSingleFile=true',
    '/p:SkipInvalidConfigurations=true',
    "/p:PackageLocation=$zip",
    '/v:m',
    '/nologo'
)

& $msbuild @args

if ($LASTEXITCODE -ne 0) {
    throw "MSBuild fallo con codigo $LASTEXITCODE"
}

if (-not (Test-Path $zip)) {
    throw "No se genero el paquete: $zip"
}

# --- 3) Manifiesto (para saber que se publico y cuando)
$carpetaSitio = Join-Path $carpetaVersion 'site'

# --- 3.1) Carpeta plana para robocopy (opcional)
if ($CarpetaPlana) {
    Write-Host ''
    Write-Host "Extrayendo el sitio (carpeta plana) desde el paquete: $carpetaSitio" -ForegroundColor Cyan

    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zipObj = [System.IO.Compression.ZipFile]::OpenRead($zip)
    try {
        # El paquete de Web Deploy guarda el sitio en Content/C_C/.../PackageTmp/
        $prefijo = $null
        foreach ($e in $zipObj.Entries) {
            $m = [regex]::Match($e.FullName, '^(Content/C_C/.+?/PackageTmp)/')
            if ($m.Success) { $prefijo = $m.Groups[1].Value; break }
        }
        if (-not $prefijo) { throw 'No se encontro la carpeta PackageTmp dentro del paquete.' }

        if (Test-Path $carpetaSitio) { Remove-Item $carpetaSitio -Recurse -Force }
        New-Item -ItemType Directory -Force -Path $carpetaSitio | Out-Null

        foreach ($e in $zipObj.Entries) {
            if (-not $e.FullName.StartsWith($prefijo + '/')) { continue }
            $rel = $e.FullName.Substring($prefijo.Length + 1).Replace('/', '\')
            if ([string]::IsNullOrWhiteSpace($rel)) { continue }

            $destinoArchivo = Join-Path $carpetaSitio $rel
            if ($e.FullName.EndsWith('/')) {
                New-Item -ItemType Directory -Force -Path $destinoArchivo | Out-Null
            }
            else {
                New-Item -ItemType Directory -Force -Path (Split-Path -Parent $destinoArchivo) | Out-Null
                [System.IO.Compression.ZipFileExtensions]::ExtractToFile($e, $destinoArchivo, $true)
            }
        }
    }
    finally {
        $zipObj.Dispose()
    }

    # El Web.config del build es el de DESARROLLO (DBADMIN). Nunca debe publicarse:
    # el deploy conserva el del servidor. Se quita del paquete para evitar confusiones.
    $webConfig = Join-Path $carpetaSitio 'Web.config'
    if (Test-Path $webConfig) { Remove-Item $webConfig -Force }

    if (-not (Test-Path (Join-Path $carpetaSitio 'bin\MantenimientosPTM.dll'))) {
        throw "No se genero la carpeta del sitio: $carpetaSitio"
    }
    Write-Host "Carpeta plana lista: $carpetaSitio (sin Web.config; se conserva el del servidor)" -ForegroundColor Green
}

$manifest = Join-Path $carpetaVersion 'deploy-manifest.txt'
@(
    "Fecha:        $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')",
    "Version:      $Version",
    "Config:       $Configuration",
    "Paquete:      $(Split-Path $zip -Leaf)",
    "Tamano:       $([math]::Round((Get-Item $zip).Length / 1MB, 2)) MB",
    "Commit:       $(git rev-parse --short HEAD 2>$null)",
    "Rama:         $(git branch --show-current 2>$null)",
    "Sitio plano:  $(if ($CarpetaPlana) { "dist\$Version\site" } else { '(no generado)' })"
) | Set-Content $manifest -Encoding UTF8

Write-Host ''
Write-Host "Paquete listo: $zip" -ForegroundColor Green
Write-Host "Manifiesto:    $manifest" -ForegroundColor Green
if ($CarpetaPlana) { Write-Host "Sitio (robocopy): $carpetaSitio" -ForegroundColor Green }
Write-Host ''
Write-Host 'Siguiente paso:' -ForegroundColor Yellow
if ($CarpetaPlana) {
    Write-Host "  powershell -File deploy\deploy-robocopy.ps1 -Environment TEST -Origen `"$carpetaSitio`" -Destino C:\inetpub\wwwroot\MantenimientosTest" -ForegroundColor Yellow
}
Write-Host "  powershell -File deploy\deploy.ps1 -Environment TEST -Package `"$zip`"" -ForegroundColor Yellow
