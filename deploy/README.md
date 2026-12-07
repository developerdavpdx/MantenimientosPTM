# Despliegue seguro — Mantenimientos PTM

Este directorio contiene el mínimo para **dejar de publicar a mano** (copiar archivos a `C:\inetpub\wwwroot`) y pasar a publicaciones reproducibles y seguras.

## Qué hay aquí

| Archivo | Para qué |
|---|---|
| `build.ps1` | Compila la solución y genera un **paquete Web Deploy** en `dist\MantenimientosPTM_<version>.zip` + manifiesto con commit/fecha. Con `-CarpetaPlana` además deja `dist\<version>\site\` (sitio extraído) para robocopy. |
| `deploy.ps1` | Publica ese paquete en TEST o PROD con **`app_offline` + copia incremental + warm-up + verificación** (requiere `msdeploy.exe`). |
| `deploy-robocopy.ps1` | Publica la carpeta `site` con **robocopy**: `app_offline` automático si el paquete trae DLL, **nunca toca `Web.config`**, no borra archivos ajenos, deja log y hace warm-up. |
| `app_offline.htm` | Página que ven los usuarios durante la publicación (se puede personalizar). |

## Publicar con robocopy (recomendado en el servidor)

```powershell
# 1) Construir paquete + carpeta plana
powershell -ExecutionPolicy Bypass -File deploy\build.ps1 -CarpetaPlana

# 2) EN EL SERVIDOR (o desde una máquina con acceso SMB a la carpeta del sitio)
powershell -ExecutionPolicy Bypass -File deploy\deploy-robocopy.ps1 `
    -Environment TEST `
    -Origen "D:\build\dist\20261202_1700\site" `
    -Destino "C:\inetpub\wwwroot\MantenimientosTest"

# Simulación (no copia, no toca app_offline)
powershell -ExecutionPolicy Bypass -File deploy\deploy-robocopy.ps1 `
    -Environment TEST -Origen ... -Destino ... -Simular
```

Qué hace y qué **no** hace:

- **Pre-escaneo**: corre robocopy en modo lista (`/L`) y, si no hay archivos por copiar, termina con "Sin cambios que publicar" **sin tocar el sitio** (no activa mantenimiento ni hace warm-up).
- Activa `app_offline.htm` cuando el paquete trae `bin\MantenimientosPTM.dll` (el build publica el sitio completo, así que aplica a todos los kits) o cuando se usa `-ForzarOffline`; se desactiva con `-OmitirOffline`.
- La página de mantenimiento tiene **ventana mínima** `-MinOfflineSegundos` (default **3 s**) para que se alcance a ver, y `app_offline.htm` **se recarga sola a los 6 s**.
- **Orden de copia**: `Scripts/` y `Content/` → `Views/` → resto (`bin`), para que el JS nuevo entre antes que la vista nueva.
- Excluye **`Web.config`** (la cadena de conexión del servidor no se pisa).
- **No borra** archivos que estén en el sitio y no vengan en el paquete (firmas, evidencias, logs).
- Deja log en `deploy\logs\deploy_<ambiente>_<fecha>.log` con el número de archivos detectados.
- Si la copia falla, **deja `app_offline.htm` activo** a propósito (mejor mantenimiento que un sitio a medias) y dice la ruta exacta a borrar.
- Warm-up con 5 reintentos y verificación HTTP 200; código de salida `0` OK, `2` sin respuesta, `1` error.

**Usuarios con la vista abierta:** mientras dura la ventana, `Global.js` detecta el HTML de mantenimiento en las respuestas AJAX y muestra un aviso **sin backdrop y sin recargar** ("Estamos actualizando el sitio"); hace ping a `/Login/Ping` cada 2 s y al volver cierra el aviso con "Sistema actualizado. Puedes continuar.". No se fuerza la recarga para no perder capturas en curso.

> **Requisito de red:** robocopy usa SMB (puerto **445**). Si el servidor no expone 445/RDP/Web Deploy (por ejemplo, solo publica 8081/8083), el script debe ejecutarse **en el servidor** — es el caso del runner self-hosted del workflow `deploy.yml`.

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
