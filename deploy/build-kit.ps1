<#
    ---------------------------------------------------------------------------
    build-kit.ps1  -  Arma el ZIP que se lleva al servidor
    ---------------------------------------------------------------------------
    Genera un ZIP con esta estructura fija (sin importar la version):

        kit_TEST\
            site\                 (sitio plano del build)
            deploy-robocopy.ps1
            desplegar.ps1         (lanzador que usa su propia ruta)
            LEEME.txt
            app_offline.htm

    Al descomprimirlo en C:\backup queda C:\backup\kit_TEST listo para
    ejecutar .\desplegar.ps1 sin editar rutas.

    Uso (despues de deploy\build.ps1 -CarpetaPlana):
        powershell -File deploy\build-kit.ps1 -Environment TEST `
            -Origen "dist\TEST_20261204_1204\site"

    Salida:
        dist\deploy-kit_TEST_<version>.zip
#>

[CmdletBinding()]
param(
    [ValidateSet('TEST', 'PROD')][string]$Environment = 'TEST',
    [Parameter(Mandatory = $true)][string]$Origen,
    [string]$Version = (Get-Date -Format 'yyyyMMdd_HHmm')
)

$ErrorActionPreference = 'Stop'

$raiz = Split-Path -Parent $PSScriptRoot
$deployDir = $PSScriptRoot
$dist = Join-Path $raiz 'dist'

if (-not (Test-Path $Origen)) { throw "No existe la carpeta del sitio: $Origen" }
$dll = Join-Path $Origen 'bin\MantenimientosPTM.dll'
if (-not (Test-Path $dll)) { throw "La carpeta no parece un sitio compilado (falta bin\MantenimientosPTM.dll): $Origen" }

$kitNombre = if ($Environment -eq 'PROD') { 'kit_PROD' } else { 'kit_TEST' }
$etiqueta = if ($Environment -eq 'PROD') { 'PRODUCCION' } else { 'TEST' }

# Si la version ya viene con el prefijo del ambiente (TEST_2026...), no duplicarlo
$Version = $Version.Trim()
if ($Version -like "$($Environment)_*") { $Version = $Version.Substring($Environment.Length + 1) }

$zip = Join-Path $dist "deploy-kit_$($Environment)_$Version.zip"
$stage = Join-Path $dist "_stage_$Version"

if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Force -Path (Join-Path $stage $kitNombre) | Out-Null

$destinoKit = Join-Path $stage $kitNombre

Write-Host "Empaquetando kit $Environment ($Version)..." -ForegroundColor Cyan
Copy-Item $Origen (Join-Path $destinoKit 'site') -Recurse -Force
Copy-Item (Join-Path $deployDir 'deploy-robocopy.ps1') $destinoKit -Force
Copy-Item (Join-Path $deployDir 'app_offline.htm') $destinoKit -Force

$lanzador = Join-Path $deployDir 'kit\desplegar.ps1'
if (-not (Test-Path $lanzador)) { throw "Falta la plantilla deploy\kit\desplegar.ps1" }
Copy-Item $lanzador $destinoKit -Force

$lanzadorBat = Join-Path $deployDir 'kit\desplegar.bat'
if (-not (Test-Path $lanzadorBat)) { throw "Falta la plantilla deploy\kit\desplegar.bat" }
Copy-Item $lanzadorBat $destinoKit -Force

$simularBat = Join-Path $deployDir 'kit\simular.bat'
if (-not (Test-Path $simularBat)) { throw "Falta la plantilla deploy\kit\simular.bat" }
Copy-Item $simularBat $destinoKit -Force

# En el kit de PRODUCCION el lanzador debe apuntar a PROD por default,
# para que un doble clic no publique en TEST por error.
if ($Environment -eq 'PROD') {
    $ps1Destino = Join-Path $destinoKit 'desplegar.ps1'
    $textoPs1 = Get-Content -Raw -Path $ps1Destino
    $textoPs1 = $textoPs1.Replace('[string]$Environment = ''TEST''', '[string]$Environment = ''PROD''')
    Set-Content -Path $ps1Destino -Value $textoPs1 -Encoding UTF8

    foreach ($bat in @('desplegar.bat', 'simular.bat')) {
        $rutaBat = Join-Path $destinoKit $bat
        $textoBat = Get-Content -Raw -Path $rutaBat
        $textoBat = $textoBat.Replace('Despliegue TEST', 'Despliegue PRODUCCION')
        $textoBat = $textoBat.Replace('(TEST)', '(PRODUCCION)')
        Set-Content -Path $rutaBat -Value $textoBat -Encoding ASCII
    }
}

$destinoSugerido = if ($Environment -eq 'PROD') {
    'C:\inetpub\wwwroot\MantenimientosRelease'
} else {
    'C:\inetpub\wwwroot\MantenimientosTest'
}

$leeme = @"
KIT DE DESPLIEGUE - MANTENIMIENTOS PTM ($etiqueta)
$('=' * 52)

IMPORTANTE - ANTES DE DESCOMPRIMIR
----------------------------------
Si ya existe  C:\backup\$kitNombre  (de un kit anterior), BORRALA primero:

    Remove-Item C:\backup\$kitNombre -Recurse -Force

Si descomprimes ENCIMA de la carpeta anterior, Windows puede conservar
archivos viejos y el despliegue publicaria versiones anteriores.

QUE HACER
---------
1) Descomprime este ZIP directamente en  C:\backup
   -> se crea la carpeta  C:\backup\$kitNombre   (no hay que renombrar nada)

2) Entra a la carpeta y elige:

     simular.bat      -> SOLO muestra que haria (no copia nada)
     desplegar.bat    -> Publica de verdad (pide permisos de administrador / UAC)

   Al terminar, la ventana queda abierta con el resultado.

   Alternativa manual (PowerShell):
     cd C:\backup\$kitNombre
     powershell -ExecutionPolicy Bypass -File .\desplegar.ps1 -Simular
     powershell -ExecutionPolicy Bypass -File .\desplegar.ps1

QUE HACE
--------
- Toma la carpeta "site" que esta junto al script (no hay rutas que editar).
- Primero ESCANEA: si no hay archivos por copiar, termina con
  "Sin cambios que publicar" sin tocar el sitio ni activar mantenimiento.
- Publica con robocopy en $destinoSugerido
- Copia en orden: Scripts/ y Content/ -> Views/ -> resto (bin).
- Coloca y retira app_offline.htm automaticamente (ventana minima 3 s).
  La pagina de mantenimiento se recarga sola a los 6 s.
- NO toca el Web.config del servidor.
- Deja log en C:\backup\$kitNombre\logs

OPCIONES
--------
  -Destino "..."          Otro sitio de IIS (por default ya es el correcto)
  -Environment PROD       Destino Release (:8083)
  -MinOfflineSegundos 10  Mantenimiento visible mas tiempo (por default 3)
  -ForzarOffline          Activa mantenimiento aunque el paquete no traiga DLL
  -OmitirWarmup

CONTENIDO
---------
  site\                 Sitio compilado (carpeta plana)
  desplegar.bat         Doble clic: eleva permisos y publica
  desplegar.ps1         Lanzador sin rutas (usa su propia ubicacion)
  deploy-robocopy.ps1   Motor de publicacion
  app_offline.htm       Pagina temporal durante la publicacion
"@

Set-Content -Path (Join-Path $destinoKit 'LEEME.txt') -Value $leeme -Encoding UTF8

if (Test-Path $zip) { Remove-Item $zip -Force }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory($stage, $zip, [System.IO.Compression.CompressionLevel]::Optimal, $false)
Remove-Item $stage -Recurse -Force

$info = Get-Item $zip
Write-Host ''
Write-Host ("Kit listo: {0} ({1:N1} MB)" -f $info.FullName, ($info.Length / 1MB)) -ForegroundColor Green
Write-Host "Al descomprimirlo en C:\backup queda: C:\backup\$kitNombre" -ForegroundColor Green
Write-Host "Luego:  cd C:\backup\$kitNombre  y  .\desplegar.ps1" -ForegroundColor Green
