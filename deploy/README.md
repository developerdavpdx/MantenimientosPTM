# Despliegue seguro — Mantenimientos PTM

Este directorio contiene el mínimo para **dejar de publicar a mano** (copiar archivos a `C:\inetpub\wwwroot`) y pasar a publicaciones reproducibles y seguras.

## Qué hay aquí

| Archivo | Para qué |
|---|---|
| `build.ps1` | Compila la solución y genera un **paquete Web Deploy** en `dist\MantenimientosPTM_<version>.zip` + manifiesto con commit/fecha. |
| `deploy.ps1` | Publica ese paquete en TEST o PROD con **`app_offline` + copia incremental + warm-up + verificación**. |
| `app_offline.htm` | Página que ven los usuarios durante la publicación (se puede personalizar). |

## Requisitos (una sola vez)

1. **En el servidor:** instalar **Web Deploy 3.6** (incluye `msdeploy.exe`).
   Ruta por defecto: `C:\Program Files\IIS\Microsoft Web Deploy V3\msdeploy.exe`.
2. **En la máquina de build:** Visual Studio / MSBuild (ya lo usan).
3. Ajustar en `deploy.ps1` las rutas reales de los sitios (`-RutaSitioTest`, `-RutaSitioProd`) y los puertos del warm-up.

## Flujo recomendado (hoy)

```powershell
# 1) SQL primero (scripts idempotentes, en orden)
#    SQL_MIGRACION/PENDIENTES/<schema>/...

# 2) Construir el paquete
powershell -ExecutionPolicy Bypass -File deploy\build.ps1

# 3) Publicar en TEST
powershell -ExecutionPolicy Bypass -File deploy\deploy.ps1 -Environment TEST `
    -Package .\dist\MantenimientosPTM_20261202_2100.zip

# 4) Validar en el portal (login + módulo afectado)

# 5) Publicar en PROD
powershell -ExecutionPolicy Bypass -File deploy\deploy.ps1 -Environment PROD `
    -Package .\dist\MantenimientosPTM_20261202_2100.zip
```

**Por qué es más seguro que copiar en caliente**
- `-enableRule:AppOffline`: IIS descarga la app antes de copiar el DLL; el usuario ve la página de mantenimiento (3–10 s), no un error de ensamblado.
- Solo se sincroniza lo que cambió.
- `-skip:...Web\.config$`: **no** se sobreescribe la configuración del servidor (cadena de conexión de producción) salvo que pases `-IncluirWebConfig`.
- Warm-up + verificación 200: si algo quedó mal, lo sabes al instante.

## Reglas del proyecto (no cambiar)

1. **SQL antes del código.** Las migraciones deben ser compatibles hacia atrás (si el código viejo sigue unos minutos, no debe romperse).
2. **Nunca** copiar el `Web.config` de desarrollo a producción.
3. Si el cambio es **solo JS/CSS/vista**, no hace falta `app_offline`: se publican y el `?v=ticks` refresca el navegador.
4. Validar siempre: login, módulo tocado y un caso de escritura si aplica.

## Siguiente nivel

### A) Cero interrupción (blue-green) — recomendado después
Dos sitios sobre la misma base:

| Sitio | Puerto | Carpeta |
|---|---|---|
| `PTM-blue` | 8083 | `C:\inetpub\ptm_blue` |
| `PTM-green` | 8084 | `C:\inetpub\ptm_green` |

1. Publicar con `deploy.ps1` en el **inactivo** (carpeta/puerto que no usan).
2. Probar con `http://localhost:8084/`.
3. Conmutar el binding público (o el *reverse proxy* ARR) al nuevo.
4. Si algo falla, conmutar de regreso: **rollback en segundos**.

La app es *stateless* (el usuario vive en `sessionStorage`), así que las dos instancias pueden correr a la vez sin conflicto.

### B) CI/CD automatizado
- **GitHub Actions** (el repo ya está en GitHub): build + `deploy.ps1` en un **runner self-hosted** en el servidor, con `environment: production` para aprobación manual.
- **Octopus Deploy**: si prefieren una app con UI de *releases*, ambientes, aprobaciones y rollback, en lugar de YAML. Se conecta igual: el paso de IIS puede llamar a este mismo `deploy.ps1` o usar su plantilla nativa de IIS (que también hace `app_offline`).

Cualquiera de las dos usa estos scripts como base, así que no hay trabajo perdido.
