# Contexto de sesión — MantenimientosPTM

**Fecha:** 08/12/2026 (última sesión: 08/12/2026, ver sección 65)  
**Repositorio:** `C:\Paradox\DEVELOPMENT\MantenimientosPTM`

---

## 0. Estado al 18/11/2026 (resumen)

- **Tiempos Muertos / NWSCALE (4 procesos):**
  - `DBADMIN`: aplicado y probado completo (upsert, dedupe, token/conflicto, NWSCALE día y rango, unificación correctivo+preventivo+paro).
  - `PTM_2022_FINAL`: **aplicado/validado** (07: 0 duplicados, 0 sin token, 4 índices, 4 SPs) y **código publicado** (DLL + 5 JS + 4 vistas + Paros). Paquete en `APLICADOS/PTM_2022_FINAL/PRODUCCION/TIEMPOS_MUERTOS_NWSCALE/`.
  - `TEST_JUNIO_2026`: **pendiente** (paquete 00 a 07 en `PENDIENTES/TEST_JUNIO_2026/PRODUCCION/TIEMPOS_MUERTOS_NWSCALE/`).
- **Correctivos (igual que Preventivos):** índices únicos por `NUMERO_ORDEN`, `SpPdxMTTOValidarTokenOTCorrectivo`, `TOKEN` en el GET, `CONFLICTO` en controller/JS.
  - `DBADMIN`: aplicado y probado en portal (borrador, segundo guardado y conflicto simulado).
  - `PTM_2022_FINAL`: **aplicado/validado** (`OT_MC_DUPS 0`, `MCG_DUPS 0`, `INDICES 2`, `VALIDADOR 1`). Script en `APLICADOS/PTM_2022_FINAL/PRODUCCION/CORRECTIVOS/`.
  - `TEST_JUNIO_2026`: **pendiente** en `PENDIENTES/TEST_JUNIO_2026/PRODUCCION/CORRECTIVOS/`.
- **Verificación de SPs/índices:** `SQL_MIGRACION/VERIFICACION/CHECK_TM_SP_PTM_2022_FINAL.sql` y `..._TEST_JUNIO_2026.sql`.
  - PTM: **31/31 OK**.
  - TEST: **14/31 (faltan 17)** = TM (SPs/índices/firmas) + Correctivos (validador, GET con TOKEN e índices). Preventivos ya estaba aplicado.
- **Plan inmediato (19/11/2026):** aplicar en TEST el paquete TM (00→07) + script de Correctivos, re-correr el check (debe dar 31/31) y publicar DLL/JS/vistas; luego mover los paquetes a `APLICADOS/TEST_JUNIO_2026/`.
- **Git:** rama `david_reyes`, todo commiteado y pusheado.

---

## 1. Estado actual

- **Regla de pruebas (17/11/2026):** todas las pruebas funcionales se hacen **siempre en el portal**, simulando al usuario (login por rol, formularios, modales, guardado). Ver `AGENTS.md`. La API/SQL solo se usa para verificar debajo (conteos, claves, duplicados) o para preparar datos cuando el módulo no lo permita; los datos de prueba se limpian al terminar.
- **Desarrollo:** HANA Cloud, schema `DBADMIN`. El `Web.config` activo apunta a `DBADMIN`.
- **Producción/Test destino:** `TEST_JUNIO_2026` y `PTM_2022_FINAL`.
- **Migración base BD (05/11/2026):** los scripts `MIGRACION_TEST_JUNIO_2026.sql` y `MIGRACION_PTM_2022_FINAL.sql` ya se ejecutaron en ambos schemas. Los 11 SPs y la columna `TIEMPO_MUERTO_HERRAMENTALES` de Corrugado quedaron validados por el usuario.
- **Incrementales BD (05/11/2026):** los scripts de Calendario y Reprogramación también quedaron aplicados y validados en `TEST_JUNIO_2026` y `PTM_2022_FINAL`. No quedan pendientes de base de datos.
- **App publicada (11/11/2026):** pruebas `http://129.80.97.150:8081` y producción `http://129.80.97.150:8083`. La publicación actual incluye filtros, Calendario, el hardening de Equipos/Preventivos/Baja y la corrección de reprogramación (validada por el usuario en el portal). **Sin pendientes de despliegue.**
- **Correo:** configuración única `SMTP_*` con Office365 (`smtp.office365.com`, `notificaciones@ptmexico.com`). Probado con envío real desde desarrollo.
- **Datos manuales OTMP-011:** insertados en `DBADMIN` en 5 tablas (ver sección 2.1).
- **Git (12/11/2026):** `origin/david_reyes` en `386fa35`; hay commits locales pendientes de push (documentación y corrección de rutinas). **No hacer push sin autorización del usuario.**
- **Datos de prueba:** se quedan en `DBADMIN` (NO migrar).
- **Credenciales de prueba:** `adminmantenimiento@ptmexico.com` / `AdminMTTO` (administrador de mantenimiento). Se pueden usar en DBADMIN, TEST y **en producción solo en modo consulta** (leer/navegar, nunca guardar ni autorizar).
- **Firmas de prueba:** fuera del índice de Git (`git rm --cached`), siguen en disco y `.gitignore` las excluye.
- **Equipo BCP03:** restaurado a `FECHA_INICIO_MANT = 2026-01-01`.

## 2. Prueba funcional completa (DBADMIN)

| OT | Tipo | Equipo | Clasificación | Técnico | Máq. detenida | Duración |
|---|---|---|---|---|---|---|
| OTMP-001 | Preventivo | BCP03 A 1-4 | HERRAMENTALES | Mario (7756) | — | 1.15 h |
| OTMP-002 | Preventivo | L1 PVC- Impresora | MANTENIMIENTO | Víctor (2644) | — | 0.90 h |
| OTMC-001 | Correctivo | L1 PVC- Extrusor Linea | MANTENIMIENTO | Víctor (2644) | Sí | 1.47 h |
| OTMC-002 | Correctivo | BCP03 A 1-4 | HERRAMENTALES | Mario (7756) | Sí | 1.87 h |

**Bitácora PVC guardada (05/11/2026, LÍNEA 1 PVC):**

| ID | OTMP | OTMC | Preventivo | Mtto. Correctivos | Herramental |
|---|---|---|---|---|---|
| 1 | — | OTMC-001 | 0.00 | **1.28** | 0.00 |
| 2 | — | OTMC-002 | 0.00 | 0.00 | **1.52** |
| 3 | OTMP-001 + OTMP-002 | — | **2.05** | 0.00 | 0.00 |

**Métricas (LÍNEA 1 PVC, noviembre 2026):**

| Filtro | Correctivos | Horas paro | MTTR | Cumplimiento PM |
|---|---|---|---|---|
| Todas | 2 | 2.80 h | 1.40 h | 2/2 = 100 % |
| MANTENIMIENTO | 1 | 1.28 h | 1.28 h | 1/1 = 100 % |
| HERRAMENTALES | 1 | 1.52 h | 1.52 h | 1/1 = 100 % |

> MTBF sale negativo en la prueba porque `TIEMPO_DISPONIBLE = 0` (no hay horas de producción capturadas). Con datos reales será positivo.

### 2.1 Datos manuales de prueba — OTMP-011

Equipo: **233 — L4 CORR BOMBA DE VACÍO A** (`MANTENIMIENTO`, planta 1)  
Periodicidad: **4 (cuatrimestral)**, fecha inicio mantenimiento `2026-02-01`.

| Tabla | Clave | Datos principales |
|---|---|---|
| `PdxMTTOMPGenerados` | `ID_MANTENIMIENTO = 11` | `OTMP-011`, periodo 01/10–31/10/2026, apertura 02/11 13:38, cierre 05/11 10:25, estatus 4 |
| `PdxMTTOOrdenesTrabajoMP` | `ID_OT_DETALLE = 5` | `ID_MANTENIMIENTO = 11`, `OTMP-011`, técnicos `3472,2502`, duración 6.42, `FIRMA_REALIZO = SI` |
| `PdxMTTORutinasMP` | `ID_RUTINA = 5` | `ID_MANTENIMIENTO = 11`, `ID_OT_DETALLE = OTMP-011`, comentario BUSCH |
| `PdxMTTOActividadesRutinasMP` | `ID_ACTIVIDAD = 39 a 52` | `ID_RUTINA = 5`, 14 actividades, todas `COMPLETADA = SI` |
| `PdxMTTOSolicitudesReprogramacion` | `ID_SOLICITUD = 1` | `OTMP-011`, estatus `NA`, fechas reales 04/11/2026, `ENVIAR_SIGUIENTE_MES = FALSE` |

> Los IDs 3 de `PdxMTTOOrdenesTrabajoMP` y `PdxMTTORutinasMP` ya estaban ocupados por OTMP-002; por eso se usaron 5.  
> `ID_SOLICITUD` es identity `GENERATED ALWAYS`: HANA no permite insertar un ID explícito. Se generó el 1 (la tabla estaba vacía).

## 3. Cambios aplicados en DBADMIN

### Stored procedures (11)

- `SpPdxMTTOConsultaEquipos` — filtro por `P_CLASIFICACION`.
- `SpPdxMTTOInsertaEquipo` — guarda `CLASIFICACION`.
- `SpPdxMTTOActualizaEquipo` — actualiza `CLASIFICACION`.
- `SpPdxMTTOObtenerMantenimientosPorRango` — filtros de clasificación/equipo y **filtro por posición por clasificación**:
  - TEC HERR (8, 95, 101) → `CLASIFICACION = 'HERRAMENTALES'`
  - TEC MTTO (44, 3, 82, 100) → `CLASIFICACION = 'MANTENIMIENTO'`
  - Otras posiciones → sin restricción
- `SpPdxMTTOObtenerMantenimientosCorrectivos` — filtros de clasificación/equipo + `CLASIFICACION` en el result.
- `SpPdxMTTOMetricasOEE_PVC / _PeadLiso / _Corrugado / _INY`:
  - `P_CLASIFICACION`.
  - `HORAS_PARO` según columna de la clasificación.
  - **Fix `N_OTMC`**: el divisor de MTTR/MTBF también se filtra por clasificación.
- `SpPdxMTTOGuardarTiemposMuertosCorrugado` / `SpPdxMTTOConsultarTiemposMuertosCorrugado` — columna `TIEMPO_MUERTO_HERRAMENTALES`.

### Scripts de migración

- `SQL_MIGRACION/APLICADOS/TEST_JUNIO_2026/MIGRACION_TEST_JUNIO_2026.sql` — **aplicado en `TEST_JUNIO_2026`**.
- `SQL_MIGRACION/APLICADOS/PTM_2022_FINAL/MIGRACION_PTM_2022_FINAL.sql` — **aplicado en `PTM_2022_FINAL`**.
- Usan **`ALTER PROCEDURE`** (los 11 SPs deben existir previamente).
- Incluyen `ALTER TABLE` condicional para la columna de Corrugado.
- UTF-8 con BOM, sin emojis, con acentos en comentarios.
- El filtro de INY usa `LIKE 'INYECCI%'` para evitar depender del acento de `INYECCIÓN`.
- **Nota:** los maestros se actualizaron con el fix de reprogramación de Preventivos. Para ambientes ya migrados, usar los **incrementales** listados abajo.
- **Regla on-premise:** en `TEST_JUNIO_2026` y `PTM_2022_FINAL` **`CREATE OR REPLACE PROCEDURE` no funciona**; todos los scripts de SP deben usar **`ALTER PROCEDURE`** (el SP ya existe). `CREATE OR REPLACE` solo se usa en HANA Cloud (`DBADMIN`).

### Cambios de la sesión 05/11/2026 (posteriores a la migración base)

**Calendario de Mantenimientos**

- `SpPdxMTTOObtenerMantenimientosCompletados`:
  - Parámetros nuevos: `p_ORDEN_TRABAJO`, `p_CLASIFICACION`, `p_EQUIPO`.
  - Filtros por orden (LIKE), clasificación y nombre de equipo.
  - `FUE_REPROGRAMADO = 'SI'` también cuando la solicitud está en estatus `NA`.
- App: `CalendarioController.cs`, `calendario_mantenimientos_refactor.js`, `CalendarioMantenimientos.cshtml` (filtros + cache-busting).

**Reprogramación de Preventivos**

- `SpPdxMTTOObtenerMantenimientosPorRango`:
  - `FECHA_INICIO_FINAL` / `FECHA_FIN_FINAL` usan `FECHA_REAL_INICIO` / `FECHA_REAL_FIN` cuando hay reprogramación `NA` o `Aceptada` y **no** es "enviar al siguiente mes".
  - `FUE_REPROGRAMADO = 'SI'` también cuando la solicitud está en estatus `NA`.
  - Sin reprogramación se conserva la fecha calculada por periodicidad.
- Sin cambios de app: el front ya mostraba las fechas reales.

**Correo**

- `Web.config`: un solo bloque `SMTP_*` (Office365 / `notificaciones@ptmexico.com`).
- `EmailNotificationService` y `EmailService` leen las mismas llaves `SMTP_*`.

**Scripts nuevos (incrementales)**

- `SQL_MIGRACION/APLICADOS/TEST_JUNIO_2026/MIGRACION_CALENDARIO_FILTROS_TEST_JUNIO_2026.sql`
- `SQL_MIGRACION/APLICADOS/PTM_2022_FINAL/MIGRACION_CALENDARIO_FILTROS_PTM_2022_FINAL.sql`
- `SQL_MIGRACION/OBSOLETO/MIGRACION_PREVENTIVOS_REPROGRAMACION_TEST_JUNIO_2026.sql`
- `SQL_MIGRACION/OBSOLETO/MIGRACION_PREVENTIVOS_REPROGRAMACION_PTM_2022_FINAL.sql`

### Segunda parte de la sesión 05/11/2026 — Registro de Tiempos Muertos

- **Fecha editable** en los 4 procesos (PVC, PEAD LISO, INY, CORRUGADO), incluidos los registros ya guardados. Se normaliza a `YYYY-MM-DD` al cargar y se usa `agDateStringCellEditor`.
- **Comentarios:** se validó guardar y actualizar en los 4 procesos. En Corrugado el SP de consulta no devolvía `COMENTARIOS`; ya se corrigió.
- **Duplicación al editar Fecha (corregida):** `OTMC` / `OTMP` / `ID_PARO` se normalizan al cargar y al guardar con `GestionProduccionBase.normalizarListaOT`. La unificación de OT ahora reconoce las órdenes ya presentes aunque la fecha de la fila cambie, por lo que no vuelve a crear la fila automática. Se agregó limpieza SQL para los datos ya corrompidos.
- **Eliminación desde menú contextual:**
  - Fila nueva sin `ID_REGISTRO`: se elimina al instante.
  - Registro guardado: se pide confirmación y se elimina de la BD.
- **Nuevos endpoints:** `EliminarTiempoMuertoPVC / PeadLiso / INY / Corrugado` en `ProduccionController`.
- **Nuevos SPs:** `SpPdxMTTOEliminarTiemposMuertosPVC / PeadLiso / INY / Corrugado`.
- **Scripts incrementales nuevos:**
  - `MIGRACION_COMENTARIOS_CORRUGADO_*.sql`
  - `MIGRACION_ELIMINAR_TIEMPOS_MUERTOS_*.sql`
  - `MIGRACION_NORMALIZAR_OT_TIEMPOS_MUERTOS_*.sql`
- **Estado:** aplicado y probado end-to-end en `DBADMIN`; incrementales aplicados en `TEST_JUNIO_2026` y `PTM_2022_FINAL`; app desplegada (confirmado por el usuario, 05/11/2026).

**Datos de prueba de Tiempos Muertos (DBADMIN, 05/11/2026):**

- PVC: `ID_REGISTRO` 9 (`OTMC-001`) y 10 (`OTMP-002`).
- PEAD LISO / INY / CORRUGADO: `ID_REGISTRO` 2 cada uno (`OTMC-001`).
- Comentarios `PRUEBA-VALIDACION-...`; se dejaron para validación visual.
- La columna `LINEA` se corrigió con `NCHAR(205)` porque la inserción por script había perdido el acento (`U+FFFD`).

## 4. Estado de la migración y pendientes

**Migración base (aplicada y validada):**

- [x] `TEST_JUNIO_2026` — 11 SPs + columna `TIEMPO_MUERTO_HERRAMENTALES`.
- [x] `PTM_2022_FINAL` — 11 SPs + columna `TIEMPO_MUERTO_HERRAMENTALES`.

**Cambios de esta sesión (aplicados y probados en `DBADMIN`):**

- [x] Filtros del Calendario (`SpPdxMTTOObtenerMantenimientosCompletados`).
- [x] Fechas reales de reprogramación en Preventivos (`SpPdxMTTOObtenerMantenimientosPorRango`).
- [x] `FUE_REPROGRAMADO = 'SI'` para estatus `NA` en ambos SPs.

**Incrementales aplicados en el servidor (05/11/2026):**

- [x] `MIGRACION_CALENDARIO_FILTROS_TEST_JUNIO_2026.sql` — aplicado y validado.
- [x] `MIGRACION_CALENDARIO_FILTROS_PTM_2022_FINAL.sql` — aplicado y validado.
- [x] `MIGRACION_PREVENTIVOS_REPROGRAMACION_TEST_JUNIO_2026.sql` — aplicado y validado.
- [x] `MIGRACION_PREVENTIVOS_REPROGRAMACION_PTM_2022_FINAL.sql` — aplicado y validado.

**Validación en productivo (confirmada por el usuario):**

- [x] Filtro de octubre sin OTMP-011.
- [x] Filtro de noviembre con OTMP-011.
- [x] `FUE_REPROGRAMADO = 'SI'` para la reprogramación.

**Nuevos cambios de Tiempos Muertos (05/11/2026, segunda parte):**

- [x] Aplicado y probado end-to-end en `DBADMIN`.
- [x] `MIGRACION_COMENTARIOS_CORRUGADO_*.sql` — aplicado en TEST/PTM.
- [x] `MIGRACION_ELIMINAR_TIEMPOS_MUERTOS_*.sql` — aplicado en TEST/PTM.
- [x] `MIGRACION_NORMALIZAR_OT_TIEMPOS_MUERTOS_*.sql` — aplicado en TEST/PTM.
- [x] App desplegada con los cambios de Tiempos Muertos (confirmado por el usuario).

**Pendiente (solo documentación):**

- [x] Commit/push de la actualización final de esta documentación (incluye la mejora de regex de los scripts de normalización) — 09/11/2026.

> Las migraciones anteriores quedaron completadas y validadas en `TEST_JUNIO_2026` y `PTM_2022_FINAL` el 05/11/2026. Los cambios de Tiempos Muertos quedaron aplicados en `DBADMIN`, `TEST_JUNIO_2026` y `PTM_2022_FINAL`, y la app fue desplegada.

## 5. Archivos clave

- `RESUMEN_AJUSTES.txt` — resumen de cambios funcionales.
- `SQL_MIGRACION/` — scripts organizados por ciclo de vida. Ver `SQL_MIGRACION/README.md`.
  - `PENDIENTES/` — solo scripts por aplicar (sin scripts SQL = al día).
  - `APLICADOS/DBADMIN/` — aplicados en DBADMIN (incluye `ALMACEN/` y `DEV/`).
  - `APLICADOS/TEST_JUNIO_2026/` — aplicados en TEST_JUNIO_2026.
  - `APLICADOS/PTM_2022_FINAL/` — aplicados en PTM_2022_FINAL.
  - `APLICADOS/COMUN/` — scripts canónicos que se adaptan por schema.
  - `SEEDS/DBADMIN/` — seeds y datos de prueba.
  - `OBSOLETO/` — versiones viejas que NO se deben ejecutar.
  - `HISTORIAL/` — notas de sesión y pendientes resueltos.
  - `MIGRACIONES_APLICADAS.md` — bitácora de migraciones.
- `SQL_ORIGINALES/` — versiones originales para comparar.
- `MantenimientosPTM/Web.config` — configuración SMTP única de Office365.
- `MantenimientosPTM/Models/LogicaNegocio/EmailNotificationService.cs` — lee `SMTP_*`.
- `.codegraph/` — índice de CodeGraph del proyecto.

## 6. Cómo retomar en una nueva sesión

1. Abrir el repo en `C:\Paradox\DEVELOPMENT\MantenimientosPTM`.
2. Leer este archivo.
3. Usar CodeGraph (`codegraph_explore` o `codegraph explore`) para mapear código antes de editar.
4. No truncar tablas ni tocar producción sin confirmar.
5. Recordar: datos de prueba en DBADMIN; migración base y cambios de Calendario/Reprogramación aplicados en TEST/PTM.
6. Credenciales de prueba (solo DBADMIN): `adminmantenimiento@ptmexico.com` / `AdminMTTO`.
7. La corrección de reprogramación **ya está publicada y funcionando** en el portal (validada 11/11/2026).
8. **No hacer `git push` sin autorización explícita del usuario.** Se puede hacer `commit` local, pero el push se ejecuta **solo** cuando el usuario lo indique.

## 7. Manuales técnicos

- Ruta: `C:\Paradox\PTM\DEVELOPMENT\RECORRIDO PORTAL MANTENIMIENTOS\MANUALES`.
- Versión actualizada: `MANUALES\ACTUALIZADOS_20261106\`.
- Manuales actualizados: Gestión de Equipos, Mantenimientos Correctivos & Almacén, Métricas, Planeación, Causas/Tiempos Muertos (PVC, Corrugado, PEAD Liso, INY) y Reporte de Paros.
- Manual nuevo: `Manual_Tecnico_Mantenimientos_Preventivos_Almacen.docx` — cubre Mantenimientos Preventivos (MPSINOT, rutinas, registro, firmas) y reutiliza la sección de Almacén del manual de Correctivos.
- Aprobación de Solicitud de Compra y Reporte de Stock dependen de SAP on-premise; en HANA Cloud pueden no estar disponibles y quedaron documentadas con nota.
- **Manual Preventivos actualizado (07/11/2026):** la sección 4 (antes MPSINOT, vista legacy/mock) ya documenta el flujo real "Generar Órdenes" de `MantenimientoPreventivo`: permisos, selección de equipos, generación y resultado. También se ajustaron el índice, el alcance, el menú, el glosario, la tabla de mensajes y la figura 2 (captura `11_principal_generar_ordenes.jpeg`). Se agregó la sección **3.5 Solicitar y aceptar reprogramación** (solicitud del SupervisorPlaneacion, fechas reales, enviar al siguiente mes y aceptación/rechazo del administrador). Respaldo del `.docx` previo en `MANUALES\.work\backup\`.
- **Vistas legacy/mock:** `MPSINOT`, `SolicitudOC` y `SolicitudRefacciones` de `MantenimientosPreventivos` no están en el menú; las reales son `MantenimientoPreventivo`, `Almacen/SolicitudRefacciones` y `Almacen/SolicitudOC`.

## 8. Sesión 07/11/2026 — Revisión de manuales y fixes

**Manuales técnicos (7) revisados y corregidos a versión 1.1:**

| Manual | Páginas | Correcciones principales |
|---|---:|---|
| Preventivos & Almacén | 20 | Contenido depurado, TOC automático, secciones 5.4/5.5, botones y mensajes reales |
| Causas y Tiempos Muertos | 25 | Filtros, columnas por proceso, TND/TNP, mensajes y estilos |
| Gestión de Equipos | 20 | Filtros, columnas de pausa, botones reales, estilos 3.3/4 y mensajes |
| Correctivos & Almacén | 19 | Columnas completas, estatus, 5.4/5.5 nuevas, fórmulas y estilos |
| Métricas | 12 | Filtros, fórmulas MTBF/MTTR corregidas y sección 5 |
| Planeación & Producción | 26 | Mensajes, paro activo/detalle, estatus, estilos 7.2/7.3/7.6 |
| Reporte de Paros | 17 | Fecha Registro, ventana de eliminación y mensajes |

- Todos con **índice automático de Word**, números de página correctos y **respaldo del original** en `MANUALES\.work\backup\`.
- Los archivos finales están en `MANUALES\ACTUALIZADOS_20261106\`.

**Fixes de código aplicados:**

- `MantenimientosPTM/Scripts/mantenimientos_preventivos_refactor.js` — columna **Comentarios**: ahora muestra `row.ComentariosRutina` (escapado, truncado a 80 caracteres y con tooltip). Antes devolvía `""`.
- `MantenimientosPTM/Scripts/mantenimientos_correctivos_refactor.js` — columna **Comentarios / Actividad realizada**: ahora muestra `row.TextoSecuencia` (escapado, truncado y con tooltip). Correctivos no tiene un campo propio de comentarios; se usó la actividad realizada como texto libre real.
- Ambos archivos pasaron `node --check`.

**Pendientes:**

- [x] Commit/push de `CONTEXTO_SESION.md` y de los dos archivos JS (09/11/2026).
- [ ] Opcional: capturas de **Solicitud de Compra** y **Aprobación de Solicitud de Compra** cuando haya acceso al servidor.

---

## 9. Sesión 09/11/2026 — Revisión y hardening de Gestión de Equipos

**Alcance:** revisión módulo por módulo (iniciando por Gestión de Equipos) para detectar bugs potenciales antes de seguir en productivo. Se atendieron los puntos 2 al 12 del análisis. El punto 1 (autenticación/autorización del lado del servidor) se dejó **sin cambios** por decisión del usuario.

### 9.1 Cambios de código

**`MantenimientosPTM/Controllers/EquiposController.cs`**
- Helpers `EsErrorHana()` / `EsDuplicadoHana()`: detección de errores de SP sin depender de mayúsculas/minúsculas en todo el módulo.
- `HanaTransactionScope` para alta/edición de equipo y para la solicitud de baja:
  - `InsertaEquiposProduccion`: equipo + todas sus periodicidades en una sola transacción.
  - `AcualizaEquiposProduccion`: update + insertar/desactivar periodicidades en una sola transacción.
  - `InsertaSolicitudBajaEquipoProduccion`: solicitud + cambio de estatus en una sola transacción.
- Validaciones: al menos una periodicidad, `IdEquipo` obligatorio, lista nula, consulta de periodicidades con `try/catch` y sin `.Value` sobre nulos.
- Archivos:
  - Validación de extensión, MIME y tamaño máximo 5 MB para imágenes y PDF.
  - Solo se rastrean/borran los archivos **nuevos** de la solicitud (antes se borraban también los anteriores).
  - El correo adjunta únicamente los archivos de esa solicitud.
  - La carpeta `SolicitudesBaja/{ID}` se crea solo cuando realmente hay una imagen que guardar.
  - `GuardarBaja` valida PDF, MIME, tamaño e ID.

**`MantenimientosPTM/Models/GlobalCommands.cs`**
- Nuevo `GlobalCommands.HanaTransactionScope` (conexión + transacción HANA, `Execute`, `Commit`, `Rollback` y rollback automático en `Dispose`).
- Helpers privados `AddHanaParameters` y `ReadResultJson` para reutilizar el binding/lectura de resultados.

**`MantenimientosPTM/Scripts/gestion_equipos_refactor.js`**
- `escapeHtml()` aplicado a tabla, periodicidades, estatus, comentarios, listados de tipos/áreas/líneas, correos, confirmaciones y resultados de eliminación.
- `normalizarEstatus()` y `esEnProcesoDeBaja()`: manejo robusto de estatus (texto o número) y badge “En Proceso de Baja”.
- Botón Pausar solo cuando aplica; aviso si el estatus no permite pausar/reanudar.
- Pausa, Rutina Online y `abrirModalMP` ahora usan `data('equipo-completo')` / `data('periodicidad')` en vez de `td:eq()`.
- `JSON.parse(response.Data)` protegido en `InsertarLinea` e `InsertarArea`.
- Corregido `new MantenimientoManager("Rutinas", ...)` (antes asignaba `this.URLBase`).
- Exportar Excel: botón correcto, descarga todos los registros filtrados desde el servidor y sin duplicar el No. Doc en la columna Equipo.
- Al agregar tipo/área se refrescan los catálogos del formulario y del filtro.

### 9.2 Pruebas realizadas (DBADMIN y IIS Express)

Entorno: HANA Cloud `DBADMIN` + IIS Express local (`http://localhost:54321`). **No se tocó TEST_JUNIO_2026 ni PTM_2022_FINAL.**

| Prueba | Resultado |
|---|---|
| Conexión HANA Cloud | OK |
| Alta + periodicidad con rollback | 0 equipos / 0 periodicidades (correcto) |
| Alta + periodicidad con commit | 1 / 1 y limpieza posterior a 0 / 0 |
| Update + rollback | Descripción original intacta |
| Forma de respuesta `SpPdxMTTOActualizaEstatusEquipo` | `[{"Estatus":"OK"}]` |
| Reactivación de periodicidad | SP responde “Periodicidad reactivada correctamente.” |
| `InsertaEquiposProduccion` HTTP | `SI`, aparece en `GetEquipos` |
| `AcualizaEquiposProduccion` HTTP (quitar/agregar periodicidad) | Correcto; `ESTATUS` 0 al quitar y 1 al reactivar |
| Pausar / reanudar HTTP | “En Pausa” con comentarios y fecha; luego “Activo” |
| Alta sin periodicidades | `NO` con mensaje de validación |
| Edición con error (nombre > 100 chars) | `ERROR` y sin cambios persistidos |
| Subida .txt como PDF | `ERROR`, sin solicitud y sin carpeta creada |
| Subida PDF + PNG válidos | `SI`, 1 solicitud, estatus 2, archivos creados |

**Conclusión:** los SPs no hacen COMMIT interno; el manejo transaccional funciona. Los datos de prueba (IDs 1608-1616) se eliminaron y se verificó: 0 equipos `ZZ_`, 0 periodicidades huérfanas, 0 solicitudes huérfanas y total de equipos sin cambios (1592).

### 9.3 Notas y pendientes

- El punto 1 (auth del lado del servidor) se deja **sin cambios por decisión del usuario**: es un desarrollo interno y la sesión vive en el navegador (`SessionStorage`), lo que permite publicar una nueva versión en IIS sin expulsar a los usuarios; el cambio se refleja al instante. **No se considera pendiente.**
- La numeración identity avanzó (gaps 1608-1616); es normal y no afecta.
- IIS Express mostró un warning preexistente de `log4net` (`RollingFileAppender` no encontrado), ajeno a estos cambios.
- **Desplegado en pruebas y producción (11/11/2026), sin pendientes de publicación.**
- **Pendiente opcional (requiere SP):** paginación real en `SpPdxMTTOConsultaEquipos`, filtro `P_USUARIO` (hoy comentado) y revisión de límites de tamaño en servidor.

---

## 10. Sesión 09/11/2026 — Revisión y hardening de Mantenimientos Preventivos

**Alcance:** revisión del módulo de Mantenimientos Preventivos y de `RutinasController` (usado por Preventivos para rutinas, evidencias y PDFs). El punto 1 de auth del lado del servidor sigue **sin cambios** por decisión del usuario.

### 10.1 Hallazgos críticos corregidos (confirmados con pruebas)

- **Borrado arbitrario en `GuardarRutinaBorrador`:** `imagenesEliminadas` se usaba directo en `Server.MapPath` + `File.Delete`; se confirmó borrando un archivo del app root. Ahora solo acepta rutas dentro de `~/EvidenciaRutinas` (contención canónica) y borra **después** de guardar correctamente.
- **Escritura arbitraria / path traversal en `GuardarRutina` y `GuardarRutinaBorrador`:** `Planta` y `OrdenTrabajo` se usaban sin sanitizar; se confirmó escribiendo un archivo en el app root con `Planta=".."`. Ahora se sanitizan, se valida la contención en `EvidenciaRutinas`, se usan nombres únicos y se validan extensión/MIME/tamaño (5 MB). La carpeta se crea solo cuando hay una imagen válida.
- **Borrado arbitrario en `RutinasController.EliminarImagen`:** `nombreArchivo` se concatenaba sin sanitizar; se confirmó borrando un archivo del app root. Ahora se usa `Path.GetFileName` y se valida que el archivo esté dentro de `~/ImagenesRutinas/{planta}/Rutina_{id}`.
- **XSS almacenado en plantillas de rutina:** `Rutinas/GuardarRutina` guardaba `ContenidoHTML` tal cual y `ObtenerRutinaCompleta`/`Default` lo devolvían crudo; el front lo inyecta con `.html()`. Se agregó `SanitizarHtmlRutina` (elimina scripts, iframes, objects, embeds, forms, base/link/meta/svg/math, `on*`, `javascript:`/`vbscript:`/`data:text/html`) y se aplica al guardar y al leer. `Views/web.config` bloquea el acceso directo a `.cshtml`, así que el riesgo era XSS almacenado, no RCE directo.
- **Uploads sin validación:** `GuardarRutina` aceptaba cualquier extensión. Ahora solo imágenes JPG/JPEG/PNG/GIF/WEBP/BMP con MIME y tamaño; `GuardarImagenes` y `GuardarPdfRutina` también validan tamaño/MIME.

### 10.2 Firmas (sin romper el flujo de borrador)

- OT **definitiva**: se exige la firma del rol, igual que el front: TecnicoMtto → Realizó, SupervisorProduccion → Supervisó, AdminMtto/Administrador → Mantenimiento.
- OT **borrador** (`TipoOperacion = "BORRADOR"`): **no exige firma**, conservando la lógica actual.
- `GuardarFirmaDigital` ahora escribe de forma atómica (no borra la firma anterior antes de escribir) y sanitiza el nombre de la carpeta de la orden.

### 10.3 Manejo de errores y limpieza

- `EsErrorHana` (case-insensitive) en los endpoints de Preventivos.
- `InsertarMP`: `try/catch` por equipo; un equipo inválido no tumba el lote completo.
- `InsertarSolicitudRefaccion`: solo actualiza el estatus si al menos un artículo se insertó; reporta si la actualización de estatus falla.
- `GuardarRutina`: si la validación posterior de finalización falla, la rutina ya guardada se reporta como éxito con advertencia.
- `ObtenerPeriodicidadesEquipo`: manejo de error del SP y deserialización segura.
- Evidencias nuevas se eliminan si el SP falla; las imágenes marcadas para borrar no se eliminan si el guardado falla.
- JS: `guardarRutina` respeta `response.Status`; el borrador sigue siendo best-effort; los comentarios ya no se envían como `"undefined"`; `escapeHtml` en listado, detalles, confirmaciones y data-attributes.

### 10.4 Pruebas realizadas

Entorno: HANA Cloud `DBADMIN` + IIS Express local. No se tocó `TEST_JUNIO_2026` ni `PTM_2022_FINAL`.

| Prueba | Resultado |
|---|---|
| Borrado traversal en `GuardarRutinaBorrador` | Bloqueado; archivo intacto |
| Borrado traversal en `Rutinas/EliminarImagen` | Bloqueado |
| Escritura con `Planta`/`Orden` manipulados | No escribió en app root; usó carpeta segura |
| Subida `.aspx` | Rechazada, sin carpeta |
| Sanitización HTML (`<script>`, `onerror`) | Eliminados; HTML legítimo conservado |
| OT definitiva sin firma | Rechazada con mensaje |
| **OT borrador sin firma** | Guardada correctamente |
| Borrado válido en `ImagenesRutinas` | Funciona |
| Build Debug + `node --check` | OK |

- Datos de prueba eliminados: rutina ID 7, OT `ZZ_DRAFT_TEST`, 0 actividades huérfanas, 0 archivos `__opencode*` y carpetas de prueba.

### 10.5 Notas y pendientes

- Auth del lado del servidor (#1) sin cambios por decisión del usuario (desarrollo interno; sesión en `SessionStorage` para publicar sin expulsar usuarios).
- No se envolvieron los flujos multi-paso en una sola transacción: se priorizó no perder el trabajo ya capturado (rutina, artículos, OT) y reportar advertencias. Si se requiere atomicidad estricta, se puede agregar.
- El saneador HTML es una mitigación por lista negra; para endurecimiento adicional conviene una librería de sanitización/CSP.
- `InsertarSolicitudRefaccion` y `SolicitarReprogramacion` funcionan por binding posicional de HANA (incluido el typo `p_ID_SOLIICTUD`); es frágil si cambia el orden de parámetros.
- `GCAceptarReprogramacion` apunta a un SP que no existe (constante muerta); `AceptarReprogramacion` usa correctamente `GCSolicitarReprogramacion`.
- **Desplegado en pruebas y producción (11/11/2026), sin pendientes de publicación.**

### 10.6 Archivos modificados

- `MantenimientosPTM/Controllers/MantenimientosPreventivosController.cs`
- `MantenimientosPTM/Controllers/RutinasController.cs`
- `MantenimientosPTM/Scripts/mantenimientos_preventivos_refactor.js`

---

## 11. Sesión 09/11/2026 — Revisión y ajustes del Calendario de Mantenimientos

**Alcance:** `CalendarioController.cs`, `calendario_mantenimientos_refactor.js` y `Views/Calendario/CalendarioMantenimientos.cshtml`. **No se alteró ningún stored procedure ni dato.**

### 11.1 Correcciones aplicadas

- **Fechas incompletas:** si solo venía `fechaInicio` o `fechaFin`, el controlador usaba el año completo. Ahora completa únicamente el límite faltante. Probado: solo inicio 01/12/2026 → 0; solo fin 31/01/2026 → 0; solo inicio 01/11/2026 → 5.
- **Validación de fechas:** rango invertido y formatos inválidos devuelven `Status=NO` con mensaje; también se valida en el front.
- **Parseo de fechas** con `TryParseExact("yyyy-MM-dd")` + fallback, sin depender de la cultura del servidor.
- **Parámetro `p_TIPOMANT`** corregido (antes `p_TIPOMANTENIMIENTO`), que funcionaba por posición pero era frágil.
- **Errores del SP** case-insensitive (`EsErrorHana`).
- **Tooltips:** se confirmó que funcionan; se mantuvieron y solo se escaparon los datos dinámicos para evitar XSS.
- **XSS:** tooltip y título del modal ahora usan `escapeHtml`.
- **Fechas en JS:** helpers `soloFecha`, `fechaLocal`, `sumarDiasISO` para evitar corrimientos por zona horaria (se eliminó `toISOString` del cálculo).
- **Estatus unificado** con `obtenerEstadoEvento` (Programado, Liberado, En espera de refacción, En proceso de firmas, Terminado).
- **IDs de evento** prefijados `P-` / `C-` para evitar colisiones.
- **Carrera AJAX:** token `_requestId`; las respuestas viejas se descartan y el loader solo se oculta con la petición vigente.
- **Ruido:** se quitó la alerta “Se cargaron N mantenimientos” en cada carga.
- **Limpieza:** se eliminaron `todosLosEventos` y `ContarRegistros` sin uso.
- **CSS:** cache-busting en `CalendarioMantenimientoPreventivo.css`.

### 11.2 Decisiones respetadas

- El filtro del SP por `HORA_APERTURA` y el pintado por fechas reales/siguiente mes **se dejaron como están** por decisión del usuario.
- Correctivos siguen requiriendo **2 firmas** (regla confirmada).
- El plugin/funcionamiento de tooltips se mantuvo intacto.

### 11.3 Pruebas realizadas

| Caso | Resultado |
|---|---|
| Noviembre completo | 5 registros |
| Solo inicio 01/12/2026 | 0 (antes devolvía todo el año) |
| Solo fin 31/01/2026 | 0 (antes devolvía todo el año) |
| Solo inicio 01/11/2026 | 5 |
| Rango invertido | `NO` con mensaje |
| Fecha inválida | `NO` con mensaje |
| Preventivo / Correctivo | 3 / 2 |
| HERRAMENTALES | 2 |
| Equipo BCP03 | 2 |
| Orden OTMP-011 | 1 |
| Build Debug + `node --check` | OK |

### 11.4 Notas y pendientes

- **Stored procedures alterados en esta ronda: 0.** Solo se modificó C#/JS/vista.
- `LEFT JOIN` del SP contra reprogramaciones: latente si algún día hay más de una solicitud por orden; hoy no hay duplicados. Se puede blindar con migración si se requiere.
- `addEventModal` / `guardarEvento` / `handleDateClick` quedan como código dormido (no se abren porque `dateClick` está comentado).
- Auth del lado del servidor (#1) sin cambios por decisión del usuario (desarrollo interno; sesión en `SessionStorage`).
- **Desplegado en pruebas y producción (11/11/2026), sin pendientes de publicación.**

### 11.5 Archivos modificados

- `MantenimientosPTM/Controllers/CalendarioController.cs`
- `MantenimientosPTM/Scripts/calendario_mantenimientos_refactor.js`
- `MantenimientosPTM/Views/Calendario/CalendarioMantenimientos.cshtml`

---

## 12. Sesión 09/11/2026 — Baja de equipos: borrador flexible

**Problema reportado:** al guardar la solicitud de baja como borrador aparecía:
`cannot insert NULL or update to NULL: "DBADMIN"."SpPdxMTTOInsertaSolicitudBaja": line 32 col 5`.

**Causa:** el SP hace `MERGE` y `MOTIVO_BAJA` era `NOT NULL`. El formulario no marcaba el motivo como obligatorio; al dejarlo vacío, `ConvertToHanaParameters` lo enviaba como `DBNull` y HANA rechazaba el `INSERT/UPDATE`. Los cambios previos de la sesión de Equipos (transacción, archivos, estatus) **no** modificaron los parámetros ni el SP.

### 12.1 Cambios aplicados

- **BD (DBADMIN):** se aplicó
  `ALTER TABLE "DBADMIN"."PdxMTTOSolicitudesBajaEquipos" ALTER ("MOTIVO_BAJA" NVARCHAR(500) NULL);`
- **Scripts nuevos en `SQL_MIGRACION/`:**
  - `MIGRACION_BAJA_MOTIVO_NULL_DBADMIN.sql`
  - `MIGRACION_BAJA_MOTIVO_NULL_TEST_JUNIO_2026.sql`
  - `MIGRACION_BAJA_MOTIVO_NULL_PTM_2022_FINAL.sql`
- **`EquiposController.InsertaSolicitudBajaEquipoProduccion`:**
  - Borrador (sin PDF): solo exige el equipo; si faltan, completa `FechaSolicitud` con hoy, `CodigoActivo` con el ID del equipo y `DescripcionActivo` con "Pendiente de capturar". `MOTIVO_BAJA` puede quedar `NULL`.
  - Solicitud final (con PDF): exige fecha, motivo, código y descripción; valida **antes** de escribir archivos o tocar la BD.
- **`_ModalSolicitudBajaEquipo.cshtml`:**
  - `MotivoBaja` ya no es `required`; se indica “Opcional en borrador; obligatorio al adjuntar el PDF”.
  - `CodigoActivo` y `DescripcionActivo` (readonly) dejaron de ser `required`; el servidor los completa en borrador y los valida en la solicitud final.

### 12.2 Pruebas realizadas

| Caso | Resultado |
|---|---|
| Borrador con motivo vacío | `SI`; `MOTIVO_BAJA = NULL`, código `6`, descripción “Pendiente de capturar”, estatus 4 |
| Solicitud final con PDF y motivo vacío | `NO` con “complete: el motivo de baja”; sin fila, sin archivos y equipo intacto |
| Limpieza | Solicitud de prueba eliminada y estatus del equipo restaurado (1) |

### 12.3 Notas

- **Stored procedures alterados en esta corrección: 0.** Solo hubo **1 `ALTER TABLE`** (DBADMIN).
- Scripts de TEST_JUNIO_2026 y PTM_2022_FINAL ejecutados y código desplegado en pruebas/producción (11/11/2026).
- Los cambios de esta corrección están en `EquiposController.cs`, `_ModalSolicitudBajaEquipo.cshtml` y los 3 scripts de migración.

---

## 13. Sesión 09/11/2026 — Correctivos: limpieza y endurecimiento

**Objetivo:** eliminar código muerto y aplicar protecciones/bugs potenciales **sin cambiar la lógica funcional** de Correctivos.

### 13.1 Código muerto eliminado

- Se eliminó el endpoint `GuardarRutina` de `MantenimientosCorrectivosController.cs` y los bindings `#btnGuardarRutina` / `#btnGuardarEstatus` del JS, además de las referencias a `#rutinaNombreEquipo` / `#rutinaProceso`.
- Correctivos **no guarda rutina**: la vista no tiene el botón/modal y el JS nunca definió `guardarRutina()`. El endpoint quedaba accesible por POST directo y escribía archivos antes de fallar; con su eliminación desaparece esa superficie.
- `POST /MantenimientosCorrectivos/GuardarRutina` ahora responde **404** (verificado).

### 13.2 Protecciones aplicadas

- **Firmas (`PrepararFirmaDigital` / `ConfirmarFirma` / `DescartarFirma`):**
  - Sanitización de `NumeroOrden` para evitar path traversal.
  - Validación de PNG (cabecera), tamaño máximo 2 MB y tipo de firma permitido.
  - Escritura a archivo temporal y reemplazo atómico; si la BD falla, se descartan los temporales.
  - `FIRMA_MANTENIMIENTO` / `NOMBRE_MANTENIMIENTO` se envían `NULL` para que el SP conserve lo existente y no intente guardar base64 en `NVARCHAR(500)`.
- **`InsertarOrdenTrabajoMC` y `InsertarOrdenTrabajoMCBorrador`:** null-safe en firmas, mismo comportamiento de validación (el borrador sigue sin exigir firmas), limpieza de archivos si falla la BD y registro del resultado de `GCActualizaMC` (el estatus 4 se conserva: es intencional).
- **XSS:** `escapeHtml` en listado, refacciones, carátula/impresión y PDF; `#tipoSOM` pasó de `.html()` a `.text()`; `buildDataAttributes` escapa todos los valores.
- **Fechas:** `TryParseExact("yyyy-MM-dd")` con `TryParse` de respaldo; si solo viene una fecha se completa el mes; error claro si el formato es inválido.
- **Filtros:** si el usuario capturó fechas, se envían siempre al SP (área/línea/orden ya no las anulan). Sin fechas y con filtro adicional se conserva la búsqueda en todo el historial.
- **`InsertarMC`:** error case-insensitive, `TryParse` de la solicitud y `try/catch` por equipo.
- **`InsertarSolicitudRefaccion`:** null-check, error case-insensitive y actualización de estatus solo si se insertó al menos un artículo.
- **`InsertarSolicitudMC`:** null-check y error case-insensitive.
- **Búsquedas:** los errores de `GetMantenimientoCorrectivo`, `BuscarEmpleados` y `ObtenerTecnicosOT` se registran con `Trace.TraceError`; se mantiene el contrato actual (`[]`) para no romper los llamadores.
- **Orden de trabajo:** placeholder cambiado a "Orden exacta (ej. OTMC-001)" para reflejar que el SP usa `=`.

### 13.3 Lo que NO se cambió

- Borrador: sigue sin exigir firmas y sin cambiar estatus a 4.
- OT final: mismas validaciones; **no** se agregaron firmas obligatorias.
- Estatus 4 al guardar OT: intencional, sin cambios.
- Fórmula de `calcularTiemposCierreOT`: sin cambios (queda como observación).
- Filtros de estatus/área/línea ya funcionaban: sin cambios.
- Tooltips y autenticación del servidor: sin cambios.
- **0 stored procedures alterados; 0 cambios de esquema.**

### 13.4 Pruebas

| Caso | Resultado |
|---|---|
| `POST /GuardarRutina` | 404 (endpoint eliminado) |
| Compilación | OK |
| `node --check` del JS | OK |
| `escapeHtml` (unitario) | OK (`<script>`, comillas, `&`, null, número) |
| Filtros: sin fechas / NOV+área / OCT+área / NOV+orden | 2 / 2 / **0** / 1 |
| Una sola fecha (inicio o fin) | 2 y 2 (completa el mes de la fecha enviada) |
| Fecha inválida (`abc`) | mensaje claro, sin consultar el SP |
| Orden exacta `OTMC-001` / parcial `OTMC` | 1 / 0 (exacta, como se definió) |
| OT final con 2 firmas PNG | `SI`; `FIRMA_REALIZO=SI`, `FIRMA_SUPERVISO=SI`, `FIRMA_MANTENIMIENTO=NULL`; archivos creados |
| Borrador sin firmas | `SI`; fila creada y **0** archivos |
| Firma inválida (no PNG) | `NO`; sin fila y sin archivos |
| Path traversal `../../evil` | sin archivos fuera de `FirmasOTCorrectivo`; carpeta sanitizada |
| Re-guardado de OT existente | `FIRMA_MANTENIMIENTO` se conserva (`MANT-OLD`); 2 PNG y 0 `.tmp` |

### 13.5 Archivos

- `MantenimientosPTM/Controllers/MantenimientosCorrectivosController.cs`
- `MantenimientosPTM/Scripts/mantenimientos_correctivos_refactor.js`
- `MantenimientosPTM/Views/MantenimientosCorrectivos/MantenimientoCorrectivo.cshtml`

---

## 14. Sesión 10/11/2026 — Almacén: migración de tablas y SPs desde on-premise

**Objetivo:** alinear HANA Cloud (`DBADMIN`) con on-premise para el módulo Almacén, sin tocar los SPs que ya estaban iguales.

### 14.1 Comparación de SPs (127 exportados)

| Estado | Cantidad |
|---|---|
| Iguales / solo cosméticos | 110 |
| Diferencias funcionales reales | 15 |
| Faltaban en cloud | 2 |

- Los 2 SPs de Calendario/Preventivos (`SpPdxMTTOObtenerMantenimientosCompletados`, `SpPdxMTTOObtenerMantenimientosPorRango`) resultaron **iguales**: no hay conflicto.
- Los 2 SPs de Almacén adaptados (`SpPdxMTTOGetSolicitudesCompra_filtradas`, `SpPdxMTTOConsultaSolicitudesCompraMP`) se conservaron como están.

### 14.2 Tablas creadas (15)

**Parte 1 (5):** `PdxMTTORechazoDevolucion`, `OBTN`, `OBTQ`, `NNM1`, `OPOR`.

**Parte 2 (10):** `OIGE`, `IGE1`, `OPRQ`, `PRQ1`, `OPRC`, `OUBR`, `OUSR`, `OWHS`, `PdxMTTOMCSolicitudRefacciones`, `@PDX_NOTIFICACIONES`.

- `OWHS` se creó **sin** los 3 triggers ETL (`OWHS_tracking`, `ETL_S`).
- `OUSR.UserPrefs` quedó como `BLOB`.
- Se normalizaron las DDLs con `CS_*`, `LONGDATE`, `DAYDATE`, `UNLOAD`, `WITH PARAMETERS` y `;` faltantes.

### 14.3 Columnas agregadas a tablas existentes

- `PdxMTTOMovimientosAlmacen`: `ESTATUS INTEGER`, `COMENTARIOS NVARCHAR(1000)`.
- `PdxMTTOMPSolicitudCompra`: `PLANTA NVARCHAR(10)`, `FECHA_REQUERIDA DATE`.
- `PdxMTTOMPSolicitudRefacciones`: `ACEPTADA_MANTENIMIENTO NVARCHAR(10)`.
- `PdxMTTOMPSolicitudCompraDetalle`: `CODIGO_ARTICULO NVARCHAR(50)`.

**Notas de tipo:** on-premise usa `PLANTA INT` y `ACEPTADA_MANTENIMIENTO BOOLEAN`; en cloud se dejaron como `NVARCHAR(10)` para no romper el contrato string del front-end y porque HANA convierte `BOOLEAN` a `'true'/'false'`. `FECHA_REQUERIDA` quedó como `DATE` (equivalente a `DAYDATE`).

### 14.4 SPs migrados

- **9 SPs de Almacén** creados en la primera tanda (incluye los 2 adaptados).
- **15 SPs** migrados/creados en la segunda tanda:
  - `SpPdxMTTOGetSalidasPorOT`, `GetBalanceOT`, `ConsultaArticulosPorOT`, `GetSolicitudesCompraMP`, `InsertarSolicitudCompraMP`, `GetUsuariosXPlanta`, `GetDetallesSolicitudCompraMP`, `InsertarSolicitudCompraDetalleMP`, `ActualizarSolicitudRefaccion`, `ActualizarCabeceraSolicitudCompraMP`, `ValidarProductosTerminadosExistentes`, `UpdateUDFSalida`, `CantidadesRequisicionXAlmacen`, `ConsultaOrdenesFabricacion`, `InsertarSolicitudRefaccionCorrectivo`.
- Los 110 SPs iguales/cosméticos **no se tocaron**.

### 14.5 Validación

- Compilación en staging (`ZZ_`): **19/19 OK**.
- Ejecución directa: lecturas y 2 inserts con limpieza **OK**.
- Comparación de las 30 tablas propias: **sin columnas faltantes**; solo diferencias de tipo/default/identidad.
- Scripts: `MIGRACION_ALMACEN_TABLAS.sql`, `MIGRACION_ALMACEN_TABLAS_2.sql`, `MIGRACION_ALMACEN_SP.sql`, `MIGRACION_ALMACEN_SP_FIX.sql`, `MIGRACION_ALMACEN_SP_2.sql`.
- Reportes: `REPORTE_FALTANTES_ALMACEN.md`, `SQL_ORIGEN_ALMACEN/REPORTE_DEPENDENCIAS.md`.

### 14.6 Archivos

- `SQL_MIGRACION/APLICADOS/DBADMIN/ALMACEN/MIGRACION_ALMACEN_*.sql`
- `REPORTE_FALTANTES_ALMACEN.md`
- `SQL_ORIGEN_ALMACEN/` (definiciones, DDLs, reportes)
- `SQL_ORIGEN_GENERAL/README.txt`

---

## 15. Limitación del ambiente cloud (10/11/2026)

- En **HANA Cloud no se usará SAP Service Layer** para crear documentos SAP (salidas, entradas, devoluciones, órdenes de compra, etc.).
- Solo se migraron las **tablas SAP** a `DBADMIN` para poder probar el **flujo normal del portal**.
- La **creación de movimientos en SAP no estará disponible** en cloud; es una limitación aceptada.
- Lo que **sí** se puede probar: navegación, listados, solicitudes, autorizaciones, firmas, estatus y movimientos internos del portal.
- Las tablas SAP nuevas (`OIGE`, `IGE1`, `OPRQ`, `PRQ1`, `OPRC`, `OUBR`, `OUSR`, `OWHS`, etc.) están **vacías**; se pueden poblar con un **seed de datos de ejemplo** para pruebas.
- El seed debe usar claves prefijadas (por ejemplo `ZZTEST`) para poder limpiarlo sin afectar datos reales.

---

## 16. Seed de prueba de Almacén con varios artículos reales (10/11/2026)

- **Seed principal:** `SQL_MIGRACION/SEEDS/DBADMIN/SEED_ALMACEN_PRUEBA_REAL.sql`
- **Limpieza:** `SQL_MIGRACION/SEEDS/DBADMIN/CLEANUP_ALMACEN_PRUEBA.sql`
- **No inserta** en `OITM`/`OITW`/`OITB`; usa 13 artículos reales con stock. Como es ambiente de pruebas, actualiza solo el `OITW.ExpensesAc` de esos 13 artículos (almacenes `COR040`/`P2040`) a `5-101-001-005` para que `CuentaContable` salga en el portal.
  - **Planta 1 / COR040:** `42000000001` (29/30/60), `42000000006` (4/2/4), `42000000008` (8/5/10), `42000000010` (25/5/25), `42000000018` (212/0/0), `42000000051` (269/462/923, queda pendiente).
  - **Planta 2 / P2040:** `42000000474` (484/100/200), `45000000006` (416/208/416), `42000000465` (5591/0/0), `42000002418` (1315/0/0), `42000000472` (1113/0/0), `42000000477` (1045/0/0), `45000000001` (406/208/416).
- **Datos:** 13 refacciones (12 atendidas + 1 pendiente), 2 solicitudes de compra (planta 1 y 2), 12 detalles, OC con 12 líneas, salida con 12 líneas, 12 movimientos SALIDA, 4 DEVOLUCIONES, 2 rechazos y 4 solicitudes de refacción de Correctivos.
- **Catálogos `OPRC` reales (crítico para los combos):** `SpPdxMTTOGetCostCenters` lee `OPRC` por `DimCode`: `1`=Departamento, `2`=Proceso, `3`=Gastos, `4`=Cedis.
  - Script: `SQL_MIGRACION/SEEDS/DBADMIN/SEED_OPRC_REAL.sql` — **416 filas** del export on-premise `TEST_JUNIO_2026` (DimCode 1=14, 2=11, 3=9, 4=14, 5=368).
  - Origen: `SQL_MIGRACION/SEEDS/DBADMIN/ORIGEN_OPRC_TEST_JUNIO_2026.csv`.
  - El seed de Almacén **ya no toca `OPRC`**; primero se carga el de OPRC y luego el de Almacén.
  - Valores clave que preselecciona el front: Proceso `PPVC`, Gastos `GIF`, Cedis `CCOR` (planta 1) / `PLANTA2` (planta 2), Departamento `DMAN` (MANTENIMIENTO).
  - Sin estas filas los combos muestran **“Sin opciones”** aunque el SP funcione.
- **Catálogo `OUBR` real (sucursales):** `SQL_MIGRACION/SEEDS/DBADMIN/SEED_OUBR_REAL.sql` — **14 sucursales** del export `TEST_JUNIO_2026` (origen `SQL_MIGRACION/SEEDS/DBADMIN/ORIGEN_OUBR_TEST_JUNIO_2026.csv`). El seed de Almacén ya no toca `OUBR`.
  - `SpPdxMTTOGetDepSucursal` cruza `OHEM.branch` con `OUBR.Code`; el solicitante de prueba (`branch=1`) ahora devuelve `Sucursal=CORP`.
- **Pruebas (ejecutadas en HANA Cloud):** `ConsultaArticulos` devuelve 6 filas para `OTMC-001` y 7 para `OTMC-002`; solicitudes 2 (planta 1/2 filtra 1 cada una); detalles 5/7; líneas OC/PRQ/OIGE 12/12/12; salidas 5/7; devoluciones 2/2; `GetArticuloSalidaM` devuelve `CuentaContable=5-101-001-005`. Los 4 combos de centros de costo devuelven 14/11/9/14 filas reales.
- **Nota:** el cleanup borra solo los datos transaccionales/de prueba (`ID 900001-900099`, `ZZTEST`); no revierte el `ExpensesAc` de los 13 artículos ni borra `OPRC`.
- **Seed fake opcional:** `SEED_ALMACEN_PRUEBA.sql` (artículo `ZZTEST01`) ya fue limpiado; no usar si se quieren artículos reales.

---

## 17. Preventivos: reprogramación libre, filtro de líneas y fixes finales (10-11/11/2026)

### Reprogramación
- **Se quitó** el checkbox “Enviar al siguiente mes” del modal. Ahora solo se eligen **Fecha Inicio real** y **Fecha Fin real**.
- **Rango permitido:** del **primer día del mes actual** al **último día del mes siguiente**. Si el periodo original del MP termina después, se respeta ese fin.
- **No se permiten** fechas anteriores al mes actual.
- Las fechas se comparan como texto `YYYY-MM-DD` (sin `new Date('YYYY-MM-DD')`) para evitar el corrimiento UTC.
- Al guardar, el SP `SpPdxMTTOSolicitarReprogramacion` registra las fechas reales con estatus `NA` y se aplican **de inmediato**.
- **Corrección clave:** `AceptarReprogramacion` ahora manda `p_ENVIAR_SIGUIENTE_MES = NULL`; antes mandaba `TRUE` y el SP borraba `FECHA_REAL_INICIO`/`FECHA_REAL_FIN`, provocando que el MP se fuera al siguiente mes.
- **Validación backend:** `SolicitarReprogramacion` valida el mismo rango (mes actual → mes siguiente o fin del periodo).

### Tooltip de reprogramación
- Ya **no depende** de `ENVIAR_SIGUIENTE_MES`. Se calcula comparando `FechaRealInicio` contra `FechaInicioPeriodo` (fallback `FechaInicioMantenimiento`):
  - Mismo mes → `✅ REPROGRAMADO`
  - +1 mes → `✅ SE ENVIÓ AL SIGUIENTE MES`
  - +2 meses o más → `✅ REPROGRAMADO A N MESES`
  - Mes anterior → `✅ REPROGRAMADO A N MESES ANTES`
- El texto se guarda en `data-repro-tooltip` y el CSS lo pinta con `content: attr(data-repro-tooltip)`.
- Registros viejos sin fecha real pero con bandera `ENVIAR_SIGUIENTE_MES = TRUE` conservan el badge “SE ENVIÓ AL SIGUIENTE MES”.

### Filtro de líneas
- En `mantenimientos_preventivos_refactor.js` se cambió `llenarLineas(planta, Area, 1, ...)` por `llenarLineas(planta, Area, null, ...)`.
- No se agregaron filtros nuevos.
- Ahora el combo incluye servicios y líneas auxiliares: `SERVICIOS`, `SERVICIOS EXTERNOS`, `MOLINO PEAD`, `SILOS`, `SILOS PEAD LISO`, `SILOS PEAD CORR`, `CALIDAD`, `MEZCLADO`, `FFCC`, `OTROS`.
- **Pruebas:** PEAD LISO devuelve 12 líneas; PVC devuelve 21 líneas.

### Flujo legacy de aceptar/rechazar oculto
- Se eliminó el botón `btn-aceptar-reprogramacion` del render de acciones.
- Se quitó el bloqueo de botones y el pintado amarillo (`solicitud-pendiente`) para solicitudes pendientes.
- El endpoint `AceptarReprogramacion` y sus funciones quedan por compatibilidad, pero ya no se muestran en la UI.
- Todo el flujo nuevo se aplica con estatus `NA` (inmediato), sin aprobación.

### Columnas de `PdxMTTOAreasxPlanta` (filtro Proceso)
- `STATUS`: **1 = producción, 0 = no producción**.
- `ACTIVE`: **1 = área activa, 0 = inactiva**.
- `SpPdxMTTOConsultarProcesosPorPlanta` filtra:
  ```sql
  WHERE "PLANTA" = :P_PLANTA
    AND (:P_PRODUCCION IS NULL OR "STATUS" = :P_PRODUCCION)
    AND "ACTIVE" = 1
  ```
- Si se manda `P_PRODUCCION = NULL`, solo aparecen las áreas con `ACTIVE = 1`. Las áreas de `SERVICIOS`, `MOLINO PEAD`, `CALIDAD`, `MEZCLADO`, `SILOS`, etc. tienen `ACTIVE = 0`, por eso no salen.
- Además, esas áreas **no tienen equipos asignados**: los equipos de servicios están en áreas productivas (PVC/PEAD LISO) con una **línea** cuyo `PRODUCCION = 0`. Por eso el filtro correcto para servicios es el de **Línea de Producción**, no el de Proceso.
- Recomendación: dejar `llenarProcesos(..., 1, ...)` (solo procesos productivos) y usar el filtro de líneas con `null`. Si se quisiera “SERVICIOS” como proceso, habría que asignar equipos a esa área y poner `ACTIVE = 1`.

### SP principal de rango (versión final)
- **Problema 1:** al mover un MP a +2 meses (octubre → diciembre), el colchón ±1 mes de `MANTENIMIENTOS_CALCULADOS` lo ocultaba.
- **Problema 2:** el SP solo usaba las fechas reales si `ENVIAR_SIGUIENTE_MES = FALSE`; con la bandera histórica en `TRUE` las ignoraba.
- **Problema 3:** si había varias solicitudes por `NUMERO_ORDEN`, la CTE `ESTATUS_REPROGRAMACION` duplicaba la OT en la tabla.
- **Solución final:**
  - Se quitó el colchón de fechas de `MANTENIMIENTOS_CALCULADOS`.
  - Las fechas reales mandan siempre que existan, sin importar `ENVIAR_SIGUIENTE_MES`.
  - `ESTATUS_REPROGRAMACION` toma **una sola solicitud por orden** (prioriza NA/Aceptada con fechas reales).
- **Script vigente:** `SQL_MIGRACION/APLICADOS/COMUN/MIGRACION_PREVENTIVOS_SP_RANGO.sql`.
- **Versión anterior (revertida en producción):** `SQL_MIGRACION/OBSOLETO/MIGRACION_PREVENTIVOS_SP_RANGO_VERSION_ANTERIOR.sql`.
- **Validado en DBADMIN:** con `ENVIAR_SIGUIENTE_MES=TRUE` y fechas reales, `OTMP-011` aparece en diciembre con las fechas reales; con una solicitud duplicada, aparece una sola vez.

### Safeguard de `SpPdxMTTOSolicitarReprogramacion`
- Si `P_ID_SOLICITUD` viene en 0/null, busca la última solicitud no rechazada del mismo `NUMERO_ORDEN` y la actualiza.
- Si no existe ninguna, inserta una nueva.
- Evita filas duplicadas cuando el front no manda el ID.
- Script: `SQL_MIGRACION/APLICADOS/COMUN/MIGRACION_PREVENTIVOS_SP_SOLICITAR_REPROGRAMACION.sql`.
- También se corrigió el typo `p_ID_SOLIICTUD` → `p_ID_SOLICITUD` en el controller.

### Estado final (11/11/2026)
- Correcciones aplicadas/validadas en DBADMIN, TEST_JUNIO_2026 y PTM_2022_FINAL.
- **Reprogramación de Preventivos: funcionando en el portal publicado (validado por el usuario 11/11/2026). Se marca como completada.**
- `SQL_MIGRACION/PENDIENTES/` contiene solo los 2 scripts de costo promedio de devoluciones (TEST_JUNIO_2026 y PTM_2022_FINAL), pendientes de aplicar en servidor.
- Bitácora: `SQL_MIGRACION/MIGRACIONES_APLICADAS.md`.
- Verificación: `SQL_MIGRACION/VERIFICACION/CHECK_REPROGRAMACION_FECHAS_REALES.sql`.

### Prueba E2E en portal (usuario SupervisorPlaneacion)
- Usuario: `bravoaj@ptmexico.com` (JORGE LUIS BRAVO ACOSTA, PLANEADOR PROD P1).
- Se validó:
  - Modal sin checkbox de “siguiente mes”.
  - `min=2026-11-01`, `max=2026-12-31` para un MP de noviembre.
  - Octubre rechazado con mensaje de rango permitido.
  - `OTMP-012` reprogramado a `10-12/11/2026`: guardado con `ESTATUS=NA`, fila con `✅ REPROGRAMADO`.
  - `OTMP-011` reprogramado de octubre a `10-12/12/2026`: fila con `✅ REPROGRAMADO A 2 MESES`.
  - `OTMP-011` (octubre → noviembre) mostró `✅ SE ENVIÓ AL SIGUIENTE MES`.
  - Filtro de líneas PEAD LISO mostró servicios, molino, silos, FFCC y otros.

### Archivos tocados
- `MantenimientosPTM/Views/MantenimientosPreventivos/MantenimientoPreventivo.cshtml`
- `MantenimientosPTM/Scripts/mantenimientos_preventivos_refactor.js`
- `MantenimientosPTM/Controllers/MantenimientosPreventivosController.cs`
- `MantenimientosPTM/Content/MantenimientosPreventivos.css`

---

## 18. Sesión 11/11/2026 — Devolución de refacciones con costo promedio

**Requerimiento:** al generar la devolución a SAP, el costo debe ser el **costo promedio del artículo al momento de la devolución** (`OITM.AvgPrice`).

### Situación encontrada

- `LogicaAlmacen.CrearEntradaDevolucionAsync` construía `InventoryGenEntries` **sin enviar costo** (`Price`), por lo que SAP aplicaba su valoración por defecto.
- `OITW.AvgPrice` está en **0** en DBADMIN; el costo real vive en `OITM.AvgPrice` (`EvalSystem = A`, promedio móvil).
- `SpPdxMTTOGetArticuloSalidaM` no devolvía el costo.

### Cambios aplicados

- SP `SpPdxMTTOGetArticuloSalidaM`: agrega `T1."AvgPrice" AS "CostoPromedio"`.
- SP `SpPdxMTTOGetSalidasPorOT`: agrega `I."AvgPrice" AS "CostoPromedio"` para que el modal de devolución muestre el costo antes de confirmar.
- `CrearEntradaDevolucionAsync`: lee `CostoPromedio` y lo envía en `DocumentLines[].Price`.
  - Si el costo es 0/null, registra warning y deja que SAP use su valoración por defecto.
  - Se usa `Convert.ToString(..., InvariantCulture)` + `decimal.TryParse` para evitar problemas de cultura.
- Se usa `OITM.AvgPrice` (no `OITW.AvgPrice`, que está en 0 en este ambiente).
- **UI del modal de devolución** (`SolicitudRefacciones.cshtml` + `solicitud_refacciones_refactor.js`):
  - Nuevas columnas **Costo Prom.** y **Valor**.
  - Total **Valor a devolver** en la cabecera de la tabla.
  - **Tooltip en la celda Valor** y en el icono de información del encabezado, explicando que es cantidad × costo promedio y que representa el costo de inventario para SAP.
  - El valor se recalcula al cambiar la cantidad y al seleccionar/deseleccionar filas.
  - Las columnas se leen por `data-*`, ya no por índice de `td`, para evitar rupturas si cambia el orden.

### Scripts

- `SQL_MIGRACION/APLICADOS/DBADMIN/ALMACEN/MIGRACION_ALMACEN_DEVOLUCION_COSTO_PROMEDIO.sql` — **aplicado en DBADMIN**.
- `MIGRACION_DEVOLUCION_COSTO_PROMEDIO_TEST_JUNIO_2026.sql` - **aplicado** el 18/11/2026; el script quedo en `SQL_MIGRACION/APLICADOS/TEST_JUNIO_2026/ALMACEN/`.
- `MIGRACION_DEVOLUCION_COSTO_PROMEDIO_PTM_2022_FINAL.sql` - **aplicado** el 18/11/2026; el script quedo en `SQL_MIGRACION/APLICADOS/PTM_2022_FINAL/ALMACEN/`.
- **On-premise no soporta `CREATE OR REPLACE PROCEDURE`**: en TEST_JUNIO_2026 y PTM_2022_FINAL siempre se usa `ALTER PROCEDURE` porque el SP ya existe. `CREATE OR REPLACE` solo se usó en DBADMIN (cloud).

### Validación

- SP probado en DBADMIN con las solicitudes 900003 y 900007: devuelve `CostoPromedio` 9.8589 y 4.6748, igual a `OITM.AvgPrice`.
- `GetSalidasPorOrdenTrabajo` devuelve `CostoPromedio` por fila (verificado: 10.1774, 14.0663, 9.8589, 12.3111, 27.6218).
- Prueba de UI en navegador (OTMC-001): modal con 16 columnas, costo por artículo y total **$151.13**; al bajar una cantidad de 3 a 1 el valor de la fila pasó a **$9.86** y el total a **$131.41**.
- `node --check` del JS OK; sin errores de JS propios (solo el aviso de WebSocket de SignalR, que cae a long polling).
- El POST a SAP no se puede probar en cloud (`saphaplastic:50000` inaccesible); queda pendiente validar en el servidor con Service Layer.
- Build Debug OK (solo warning preexistente de `EmailService`).

### Notas

- Si en el futuro se poblara la valuación por almacén, habría que evaluar `OITW.AvgPrice` en lugar de `OITM.AvgPrice`.
- El campo de Service Layer usado es `DocumentLines[].Price` (documento `InventoryGenEntries`).
- Archivos tocados: `LogicaAlmacen.cs`, `SolicitudRefacciones.cshtml`, `solicitud_refacciones_refactor.js` y los 3 scripts SQL de la migración.

---

## 19. Sesión 11/11/2026 — Clasificación de Abocinadores (planta 2)

**Estado:** **RESUELTO** por el usuario (confirmado 12/11/2026).

**Problema:** el técnico MIGUEL ÁNGEL MEDINA PÉREZ (posición 3, `TecnicoMtto`, planta 2) no veía la **OTMP-014** en Preventivos.

**Causa:** el equipo **Abocinador 9** (ID 435) estaba clasificado como `HERRAMENTALES`. La regla de posiciones del SP de rango solo muestra equipos `MANTENIMIENTO` a los técnicos TEC MTTO (posiciones `44,3,82,100`); los HERRAMENTALES (posiciones `8,95,101`) no le aparecen.

**Cambio en DBADMIN:** los 6 equipos `Abocinador N` de planta 2 pasaron de `HERRAMENTALES` a `MANTENIMIENTO`:

- IDs: 377, 391, 435, 465, 473, 481.

**Script aplicado:** `SQL_MIGRACION/APLICADOS/DBADMIN/FIX_CLASIFICACION_ABOCINADORES_DBADMIN.sql`.

**Validación:** con el usuario de Miguel, el listado de Preventivos ahora devuelve **OTMP-014, OTMP-015, OTMP-016 y OTMP-017**.

**Estado:** **RESUELTO** por el usuario (confirmado 12/11/2026). Se aplicó el `UPDATE` equivalente en `TEST_JUNIO_2026` (y `PTM_2022_FINAL` si aplicaba). La clasificación es un campo del portal (`PdxMTTOGestionEquipos`), no de SAP, así que no la sobrescribe la sincronización.

---

## 20. Sesión 11/11/2026 — Salida de mercancía a SAP: “Failed to initialize object data”

**Estado:** **RESUELTO** por el usuario (confirmado 12/11/2026). Se conserva el diagnóstico como referencia.

**Contexto:** Almacén → Solicitud de Refacciones → Generar Salida de Mercancía.

Flujo:
`solicitud_refacciones_refactor.js` → `POST /Almacen/GenerarSalidaMercancia` (`AlmacenController.cs:1851`) → `LogicaAlmacen.CrearSalidaMercanciaAsync` (`LogicaAlmacen.cs:325`).

### Dónde quedan los logs

- Logger: `AlmacenSolicitudCompra`.
- Appender: `AppenderAlmacenSolicitudCompra` en `Web.config`.
- Archivo: `Logs\Almacen\SolicitudCompra\LogSolicitudCompra.txtYYYYMMDD.log` (relativo a la carpeta publicada).
- Nivel `DEBUG`: incluye el JSON enviado y el body de respuesta de SAP.

### Respuesta observada

- Login a SAP **OK**.
- POST a `https://saphaplastic:50000/b1s/v1/InventoryGenExits`.
- SAP responde **HTTP 400**:

```json
{
  "error": {
    "code": -1,
    "message": {
      "lang": "en-us",
      "value": "Failed to initialize object data"
    }
  }
}
```

- Ocurrió con **OTMC-021** (items `42000000540` y `42000001604`) y **OTMP-156** (item `44000000218`), siempre con la misma respuesta.

Payload enviado (resumen):
`Series: 263`, `CostingCode: DMAN`, `CostingCode2: PPVC`, `CostingCode3: GIF`, `CostingCode4: CCOR`, `U_EMPLEADO: MPVCC`, `U_ALMACENISTA: ATA1`, `U_U_PDX_SOLICITANTE: 1606/3334`.

### Verificado que NO es la causa

- Los artículos existen, son inventariables (`InvntItem='Y'`) y su almacén es `COR040`.
- `OPRC`: `DMAN` DimCode 1, `PPVC` DimCode 2, `GIF` DimCode 3, `CCOR` DimCode 4.
- Las UDFs están en la tabla correcta según los DDLs:
  - `OIGE.U_U_PDX_SOLICITANTE` (encabezado)
  - `IGE1.U_EMPLEADO` y `IGE1.U_ALMACENISTA` (líneas)
- Login y logout de SAP funcionan.

### Sospechosos / pendiente de diagnosticar en el servidor

1. **Serie 263** en `NNM1`: debe existir en la **misma compañía** a la que se conecta el Service Layer, con `ObjectCode='60'` y `Locked='N'`.
2. **UDFs**: revisar `CUFD` / `OUFV` para `OIGE` e `IGE1`; que `U_EMPLEADO`, `U_ALMACENISTA` y `U_U_PDX_SOLICITANTE` tengan valores válidos (`MPVCC`, `ATA1`, `1606`, `3334`).
3. **`DocDueDate`**: es válido, pero se puede descartar en la prueba mínima.
4. Confirmar que el `Database` del portal y el `SapDatabase` del Service Layer apunten a la misma compañía.

### Prueba rápida para aislar el campo

POST mínimo a `InventoryGenExits` con solo:

```json
{
  "DocDate": "2026-11-11",
  "DocumentLines": [
    { "ItemCode": "44000000218", "Quantity": 1, "WarehouseCode": "COR040" }
  ]
}
```

Si funciona, agregar en este orden hasta que falle:

1. `Series: 263`
2. `CostingCode` / `CostingCode2` / `CostingCode3` / `CostingCode4`
3. `U_EMPLEADO` / `U_ALMACENISTA`
4. `U_U_PDX_SOLICITANTE`

### Hallazgo de código

`LogicaAlmacen.cs:454` lee:

```csharp
ConfigurationManager.AppSettings["ObjectTypeSalida"]
```

Pero en `Web.config` la llave es **`ObjectTypeSalidas`** (plural). Hoy no rompe porque el SP `SpPdxMTTOGetSeriesByName` asume `ObjectCode = '60'`, pero conviene corregirlo para pedir la serie explícita de Goods Issue.

### Estado

- **RESUELTO por el usuario (12/11/2026).**
- No se modificó código por este tema en la sesión; el usuario aplicó la corrección en SAP/servidor.
- Se conserva el diagnóstico de arriba como referencia.

---

## 21. Sesión 12/11/2026 — Revisión de rutinas de planta 2 y mapeo real de IDs

### Archivos y rutas

- **Excel reales (finales):**
  - `C:\Paradox\PTM\DEVELOPMENT\RutinasMantenimiento\TemplateRutinasPlanta2 27-03-2026 Herramentales.xlsx` — hoja `rutinasherr`, 68 rutinas.
  - `C:\Paradox\PTM\DEVELOPMENT\RutinasMantenimiento\TemplateRutinasPlanta2 27-03-2026 Mantenimiento.xlsx` — hoja `rutinas2`, 146 rutinas.
- **Rutinas del servidor (`.cshtml`):**
  - `C:\Paradox\PTM\DEVELOPMENT\DOCUMENTOS_DESARROLLO\RUTINAS_SERVER\Rutinas\2` — 228 archivos.
- **Backup de rutinas:**
  - `...\RUTINAS_SERVER\Rutinas_BACKUP_20261112_175135`
- **Backups de Excel:**
  - `...\RutinasMantenimiento\TemplateRutinasPlanta2 27-03-2026 Herramentales_BACKUP_20261112.xlsx`
  - `...\DOCUMENTOS_DESARROLLO\PLANTA 2\TemplateRutinasPlanta2 27-03-2026_BACKUP_20261112.xlsx`
- **Mapeos:**
  - `...\DOCUMENTOS_DESARROLLO\PERIODICIDADES_PTM_2022_FINAL.csv` — 68 herramentales, delimitador `;`.
  - `...\RUTINAS_SERVER\MAPEO_REAL_RUTINAS2_20261112.csv` — 146 filas, mapeo real de `rutinas2`.
  - `...\Views\Rutinas\PeriodicidadesEquiposPII.csv` — **desfasado**, no usar para planta 2 general.

### Corrección de rutinas

**Herramentales (`rutinasherr`):**
- 68 rutinas; **57 archivos corregidos**.
- **117 cambios de notas:** 57 nota 2 + 57 nota 4 + 3 nota 1.
- Nota 3 correcta en todas; nota 5 vacía.
- Actividades: **0 diferencias**.
- Validación final: **0 diferencias** en notas 1–4 y actividades.

**Planta 2 general (`rutinas2`):**
- 146 rutinas; notas 1–3 correctas; nota 4 no aplica (esos archivos no tienen la sección).
- **1 actividad corregida:** `Rutina_610.cshtml` (Recibidor 1, actividad 18; se quitaron los `....`).
- Actividades: **0 diferencias** después de la corrección.
- Servicios especiales: **Molino Zerma → `Rutina_277`**, **Pulverizador Zerma → `Rutina_281`**.
- Validación final: **0 diferencias** en notas y actividades.

### Desfase real de IDs en el Excel

La columna `IdEquipo` estaba mal: **144 de 146 IDs diferentes**. La llave correcta es **`NotaEncabezado2` = `NUMERO_DOC_PM_CALIDAD`**.

Ejemplos reales:

| Equipo | Excel | Real | PID | Archivo |
|---|---:|---:|---:|---|
| Recibidor 1 | 377 | **371** | **610** | `Rutina_610` |
| Recibidor 2 | 384 | **378** | **152** | `Rutina_152` |
| Recibidor 3 | 391 | **385** | **582** | `Rutina_582` |
| Recibidor 4 | 398 | **392** | **120** | `Rutina_120` |
| Recibidor 5 | 404 | **398** | **447** | `Rutina_447` |
| Tenso 2 | 387 | **381** | **159** | `Rutina_159` |
| Molino Zerma | 507 | **501** | **277** | `Rutina_277` |
| Pulverizador Zerma | 509 | **503** | **281** | `Rutina_281` |

Casos con código distinto al maestro:
- **Tenso 2:** maestro `PL2-PVC-TV2`; archivo/Excel `PL2-PVC-T2`.
- **Molino Zerma:** maestro `PL2-SER-MZ1`; archivo/Excel `PL2-SER-PULVZ`.

### Estado de los Excel

- `Herramentales.xlsx`: **68/68 IDs** llenados (ME1=518, Codo 1=548, Yee 1=564).
- `Mantenimiento.xlsx`: **145/146 IDs** correctos.
- **Pendiente: Inyectora 9** (fila 123), sin ID real. Celda vacía con comentario:
  > “Revisar ID real en el portal (Inyectora 9)”
  
  DBADMIN no tiene ese equipo; validar en `PTM_2022_FINAL`.
- El archivo combinado `...\DOCUMENTOS_DESARROLLO\PLANTA 2\TemplateRutinasPlanta2 27-03-2026.xlsx` quedó como copia de trabajo; los finales reales son los de `RutinasMantenimiento`.

### Pendiente / siguiente

- [ ] Confirmar ID real de **Inyectora 9** y llenar la fila 123 de `Mantenimiento.xlsx`.
- [ ] Copiar los **228 `.cshtml`** de `RUTINAS_SERVER\Rutinas\2` al servidor en `Views/Rutinas/2` (el usuario iba a hacerlo el 12/11/2026). Validar en portal y reciclar App Pool si no se refleja.
- [ ] Validar en portal: Yee 1, Codo 1, ME3, Recibidor 1 (actividad 18), Molino/Pulverizador.
- Sin cambios de BD ni de código por esta revisión; solo archivos `.cshtml` y Excel.

### Repo vs servidor (`Rutina_610`)

- El repo `Views/Rutinas/2` quedó con **57 archivos** de notas corregidas (commit local `d0c50c9`).
- `Rutina_610.cshtml` se **restauró a HEAD** en el repo para conservar la sección `seccion-upload-imagenes` que el archivo del servidor no trae (el servidor tiene una versión más antigua sin esa sección).
- El archivo del servidor `RUTINAS_SERVER\...\Rutina_610.cshtml` sí tiene la corrección de la actividad 18 (sin `....`), pero no la sección de upload.
- Si se vuelve a copiar el `Rutina_610` del servidor al repo, se perdería esa sección; el repo ya tiene la actividad correcta.

### Git

- `origin/david_reyes` en `386fa35`.
- Commits locales pendientes de push: `b761d4f` (documentación), `d0c50c9` (rutinas) y el commit de este contexto.
- **No hacer push sin autorización del usuario.**

---

## 22. Sesión 12/11/2026 — Planta 1: validación de rutinas y corrección de IDs

### Archivos y rutas

- **Excel reales (planta 1)** en `C:\Paradox\PTM\DEVELOPMENT\RutinasMantenimiento`:
  - `TemplateRutinasPlanta1_PVC.xlsx` — hoja `rutinas_PVC` (195 filas de datos).
  - `TemplateRutinasPlanta1_PEAD LISO AND CORR.xlsx` — hoja `rutinas` (185 filas).
  - `TemplateRutinasPlanta1_PEAD LISO AND CORR  RESTANTES.xlsx` — hoja `Hoja1` (20 filas).
- **Rutinas del servidor:** `...\DOCUMENTOS_DESARROLLO\RUTINAS_SERVER\Rutinas\1` (1341 archivos).
- **Export real:** `...\DOCUMENTOS_DESARROLLO\PERIODICIDADES_PTM_2022_FINAL_P1.csv` (1,384 filas, delimitador `;`).
- **Reportes:**
  - `...\RUTINAS_SERVER\MAPEO_REAL_PLANTA1_20261112.csv`
  - `...\RUTINAS_SERVER\VALIDACION_PLANTA1_20261112.csv`
  - `...\RUTINAS_SERVER\VALIDACION_ACTIVIDADES_SUBSET_PLANTA1_20261112.csv`
- **Backups de Excel:**
  - `...\RutinasMantenimiento\TemplateRutinasPlanta1_PVC_BACKUP_20261112.xlsx`
  - `...\TemplateRutinasPlanta1_PEAD LISO AND CORR_BACKUP_20261112.xlsx`
  - `...\TemplateRutinasPlanta1_PEAD LISO AND CORR  RESTANTES_BACKUP_20261112.xlsx`

### Resultado

- **401 filas** revisadas.
- **Notas 1–3:** coinciden en todas las filas con archivo.
- **Actividades:** los archivos son un **subconjunto en orden** del Excel. Las “extra” son encabezados de sección (`Alimentador:`, `Transmisión potencia:`, etc.) y las 3 notas de pie (residuos, químicos, MasterWeb). **0 rutinas con contenido diferente.**
- **IDs:** 360 filas con `IdEquipo` desfasado; se corrigieron **400 filas** con el ID real. `LISTA_PLANTA1` actualizada en **362 filas** (PVC y PEAD).
- Ejemplos:
  - L1 PVC- Recibidor: 7 → **1**, PID **239**.
  - L1 PVC- Extrusor Linea: 8 → **2**, PID **242**.
  - L1 PVC- Tanque de vacío: 9 → **3**, PID **246**.
  - L2 PVC- Recibidor: 15 → **9**, PID **160**.
  - L1 CORR MEZCLADOR A: 201 → **195**, PID **122**.
  - Bomba Chiller 6: 361 → **361** ✅, PID **222**.
- Duplicados resueltos por nombre exacto:
  - `Servicios- Compresor 1` (135) vs `Servicios COMPRESOR 1` (350).
  - `Servicios- Chiller 1` (138) vs `Servicios CHILLER 1` (352).

### Casos especiales / faltantes

- **Silo 2/3/4 LISO:** IDs reales **347/348/349**, PIDs **142/144/440**; **archivos de rutina faltantes** en `Rutinas/1`. Se marcaron con comentario en el Excel.
- **ALUMBRADO PLANTA:** ID **369**, PID **243**; **archivo faltante** y el Excel no trae nota 1. Marcado con comentario.
- **Hidrotester:** sin match en el export del servidor; `IdEquipo` vacío y comentario “Sin match en servidor; revisar equipo”.
- **Silo 1 LISO:** ID **346**, PID **140**; `Rutina_140` existe y coincide.

### Pendiente

- [ ] Generar/cargar las rutinas faltantes de **Silo 2–4** y **ALUMBRADO** (PIDs 142/144/440/243).
- [ ] Confirmar el equipo **Hidrotester** en el servidor.
- [ ] Copiar los Excel corregidos al servidor si aplica (los reales son los de `RutinasMantenimiento`).
- Sin cambios de BD ni de código; solo Excel de planta 1 y reportes. Las rutinas `.cshtml` no se modificaron.

### Git

- `origin/david_reyes` en `386fa35`.
- Se agrega commit local de documentación; **sin push**.

## 23. Sesión 13/11/2026 — Migración PTM_2022_FINAL → DBADMIN (HANA Cloud) y ajustes de Tiempos Muertos

### Objetivo

Dejar `DBADMIN` (HANA Cloud) como copia de `PTM_2022_FINAL` (on-premise) para las tablas del portal y sus stored procedures, y corregir dos temas de Tiempos Muertos (filtro de turno y export de comentarios).

### Migración de tablas

- **Fuente:** `...\ONPREMISE\TABLES\export\PTM_2022_FINAL` (30 tablas) + `...\ONPREMISE\TABLES\index\PTM_2022_FINAL` (4 tablas).
- **Tablas migradas:** 34 (incluye `PdxMTTOEquiposPeriodicidad` con 1,608 filas, `PdxMTTOMovimientosAlmacen` 13, `PdxMTTORechazoDevolucion` 0 y `PdxMTTOTiemposMuertosProduccionPVC_BACKUP` 0).
- **Filas cargadas:** 4,938. **Diferencias de conteo:** 0. **Checksums:** OK.
- Se normalizó el DDL: `CS_*` fuera, `DAYDATE`→`DATE`, `LONGDATE`→`TIMESTAMP`, `GENERATED ALWAYS`→`BY DEFAULT`, `NVARCHAR` sin longitud→`(1)`, schema `DBADMIN`.
- Las tablas SAP (`OITM`, `OITW`, `OCRD`, etc.) y las `@PDX_*` **no se tocaron**.

### Stored procedures

- **125 SPs on-premise** aplicados con `CREATE OR REPLACE`.
- **4 correcciones:**
  - `SpPdxMTTOCalcularMantenimientoAnual`: el `CASE` comparaba una columna INT contra textos (`'mensual'`); se normalizó a los IDs 1–7 de `PdxMTTOPeriodicidadMant`.
  - `SpPdxMTTOGetEmailsEmpleadosXModulo`: usaba `OHEM.U_PDX_MODULO`; se agregó la columna `NVARCHAR(100)`.
  - `SpPdxMTTOConsultaSolicitudesCompraMP` y `SpPdxMTTOGetSolicitudesCompra_filtradas`: se eliminaron por ser código muerto, junto con la tabla legacy `PdxMTTOMPSolicitudCompraMP`.
- **Total en DBADMIN:** 152 SPs (123 on-premise + 29 cloud-only).
- **Índices únicos:** `IDX_UQ_AREA_LINEA`, `UQ_PdxMTTOCategoriasParo_Nombre`, `UK_EQUIPO_PERIODICIDAD`.

### Respaldo y rollback

- Respaldo previo de las 30 tablas cloud: `...\EXPORT DBADMIN 2026-11-13\PORTAL_TABLES_BACKUP`.
- 33 tablas `*_BAK_20261113` conservadas para rollback.
- Limpieza posterior: `...\MIGRATION\_drop_backups.ps1 -Confirm`.

### Artefactos de la migración

Todo en `...\EXPORT DBADMIN 2026-11-13\MIGRATION\`:
- `MIGRATION_LOG.txt`, `SP_LOG.txt`, `SP_FIX_LOG.txt`.
- `PLAN.csv`, `MIGRATION_RESULTS.csv`.
- `01_TABLES.sql`, `02_INDEXES.sql`, `03_PROCEDURES.sql` (123 SPs).
- Scripts reproducibles: `_build_migration.ps1`, `_apply_migration.ps1`, `_apply_sps.ps1`, `_verify_migration.ps1`, `_verify_deep.ps1`, `_drop_backups.ps1`.
- El export completo de DBADMIN quedó incompleto (se atascó en `OIGN`); el respaldo dirigido de las 30 tablas sí está completo.

### Ajustes de frontend (Tiempos Muertos)

- **Export:** `Comentarios` no estaba en los campos de texto del exportador; se agregó en PVC, INY, Corrugado y Pead Liso. Ahora sí se descarga.
- **Filtro de turno:** los “productos terminados” de NWSCALE se mezclaban sin respetar el turno; se agregó un guard en `agregarProductosTerminadosAlGrid`. Turno “Todos” se mapea a `0` para NWSCALE.
- **Filtros unificados:** se eliminó el segundo panel de NWSCALE y se agregó el checkbox `#chkIncluirNWSCALE` en el panel de datos salvados (marcado por defecto). La búsqueda de NWSCALE usa el mismo rango y turno.
- **Fechas:** cambiar Fecha Inicio/Fin ya no dispara la búsqueda; solo valida y actualiza el título. La consulta se ejecuta con **Buscar**.
- **Limpiar:** también desmarca el checkbox.
- **Código muerto:** se eliminaron `GetDetalleSolicitudesCompra` (`AlmacenController`) y las propiedades `GCConsultaSolicitudesCompraMP` / `GCGetSolicitudesCompraFiltradoMP` (`AccesoDatosAlmacen`).
- **Archivos del último ajuste:** 8 JS (`produccion_*_refactor.js` y `produccion_*_tour.config.js`) + 4 vistas (`Views/Produccion/Produccion_*.cshtml`), con `?v=20261113-3`.

### Git

- `origin/david_reyes` actualizado con:
  - `ecff81c` — ajustes de filtros TM.
  - `c10e07d` — versiones de vistas.
  - `d279c6d` — fechas sin auto-búsqueda.
  - `37d99ac` — limpieza de código muerto (C#).
  - `0efd302` — unificación de filtros NWSCALE.
  - `807c473` — Limpiar desmarca checkbox.
  - `4f2ae3a` — checkbox marcado por defecto.

### Pendiente

- [ ] Borrar las tablas `*_BAK_20261113` después de validar (`_drop_backups.ps1 -Confirm`).
- [ ] Copiar los valores de `OHEM.U_PDX_MODULO` desde on-premise si se usa el filtro de correos por módulo.
- [ ] Ajustar el endpoint de NWSCALE para que recorra todo el rango de fechas (hoy solo usa la Fecha Inicio).
- [ ] En on-premise siguen existiendo los 2 SPs y la tabla legacy eliminados en cloud (opcional limpiarlos también).

## 24. Sesión 17/11/2026 — Actualización de OHEM y tablas @PDX_* desde on-premise

### Objetivo

Refrescar en `DBADMIN` las tablas SAP de empleados (`OHEM`) y las tablas de notificaciones/artículos (`@PDX_NOTIFICACIONES`, `@PDX_CAPPROD`) con el DDL y datos actuales de `PTM_2022_FINAL`.

### OHEM

- Recreada desde el DDL on-prem: **145 columnas**, **445 filas** (antes 448 filas / 146 columnas).
- Se eliminó la columna `U_PDX_MODULO` (ya no existe en on-prem).
- Índices recreados: `OHEM_OUSR`, `OHEM_OSLP`, `OHEM_NAME`.
- Validación: `SPPDX_LOGIN` con usuario real → status 200; `SpPdxMTTOBuscarEmpleados` → 88 filas.
- Respaldo previo: `OHEM_BACKUP_20261117\OHEM_DATA_BACKUP.csv` (448 filas).

### @PDX_NOTIFICACIONES

- Recreada desde on-prem: **6 columnas** (incluye `U_PDX_ORDEN_TRABAJO`) y **21 filas** (antes 1 fila / 5 columnas).
- Índice único `KPDX_NOTIFICACIONES_NAME`.
- Validación: `SpPdxMTTOGetUsuariosXPlanta(1, NULL, 334)` → 1 fila (MARIA SAAVEDRA SEGURA).

### @PDX_CAPPROD

- Recreada desde on-prem: **7 columnas** (`U_PDX_CODART` ahora `NVARCHAR(30)`) y **3,218 filas** (antes 2,561).
- Índice único `KPDX_CAPPROD_NAME`.
- Validación: `SpPdxMTTOBuscarArticulos` → 400 filas; `SpPdxGetCapacidadPorArticulo('5P11S10X10')` → 2 filas.

### Limpieza de código muerto

- Se eliminó el SP `SpPdxMTTOGetEmailsEmpleadosXModulo` (usaba `U_PDX_MODULO`).
- Se eliminó la propiedad `GCGetEmailsEmpleadosXModulo` y el bloque comentado en `AlmacenController`.
- Commit `ebd9a7d`.

### Respaldos y rollback

- Respaldos de datos en:
  - `MIGRATION\OHEM_BACKUP_20261117\OHEM_DATA_BACKUP.csv`
  - `MIGRATION\PDX_TABLES_BACKUP_20261117\PDX_NOTIFICACIONES_DATA_BACKUP.csv`
  - `MIGRATION\PDX_TABLES_BACKUP_20261117\PDX_CAPPROD_DATA_BACKUP.csv`
- Instrucciones de rollback en los `ROLLBACK.txt` de cada carpeta.
- Tablas `_BAK_20261117` eliminadas después de validar (0 restantes).

### Pendiente

- [ ] Publicar el DLL actualizado (commit `ebd9a7d`).

## 25. Sesión 17/11/2026 — NWSCALE: soporte de rangos multi-día y optimización

### Problema

El endpoint `GetProductoTerminadoNewScale` solo usaba `FechaInicio` y armaba una ventana de un día. Para rangos multi-día solo traía el primer día.

### Cambios

- `ProduccionController.GetProductoTerminadoNewScale`:
  - Si `FechaFin > FechaInicio` y el rango inicia antes de hoy, usa `@Corte = 4` y manda el rango completo:
    - `TurnoStar = FechaInicio 04:30:01`
    - `TurnoEnd = FechaFin + 1 día 04:30`
    - Scrap: `FechaInicio 05:45:01` → `FechaFin + 1 día 05:45`
  - `turno = NULL` para todos, o 1/2 para turno específico.
  - Se mantiene la lógica de un día para rangos de un solo día o que inician hoy.
- Se creó el SP cloud-only `SpPdxMTTOBuscarArticulosBatch(P_PLANTA)` que devuelve en una sola llamada `Codigo`, `Linea`, `KgsDia`, `PesoMinimo`.
- Se reemplazaron las llamadas a `SpPdxMTTOBuscarArticulos` por fila por un diccionario en memoria (una sola llamada batch).
- Se agregó `GCBuscarArticulosBatch` en `AccesoDatosPlaneacion`.

### Índices SQL Server (`PtmNwScale2`)

- `IX_PT_Fecha_Planta_Linea`
- `IX_PT_Linea_Fecha`
- `IX_PT_Turno_Fecha_Planta_Linea`
- `IX_EnvioScraps_Fecha_Planta_Linea`

Script: `MIGRATION\SQLSERVER_INDEXES_NWSCALE.sql`.

### Resultado medido

| Rango | Turno 0 | Turno 1 | Turno 2 |
|---|---|---|---|
| 1 día | 1.27 s | - | - |
| 5 días | 1.07 s | - | - |
| 15 días | 1.43 s | - | - |
| 31 días | 1.51 s | 1.11 s | 1.04 s |

Antes: 31 días ~14–23 s (y sin índices el SP solo tomaba 16.6 s).

### Notas

- Los índices son en SQL Server (NWSCALE), no en HANA Cloud.
- El SP batch está en `SQL_MIGRACION\PENDIENTES\DBADMIN` (cloud) y `PTM_2022_FINAL` (on-premise). `SpPdxMTTOBuscarArticulos` se conserva para el autocompletado.
- Si el rango inicia hoy, se usa la lógica de un día (el `@Corte = 4` del SP solo aplica a fechas pasadas).
- El `@Corte = 4` devuelve un **resumen por producto/línea para todo el rango**; es el comportamiento esperado del portal NWSCALE.

## 26. Sesión 18/11/2026 — Métricas: cumplimiento de PM exige las 3 firmas

**Estado:** **COMPLETADO** — aplicado en `DBADMIN`, validado en portal (QA) y auditado en rendimiento.

### Solicitud

El KPI **Cumplimiento de Mantenimiento Preventivo** tomaba como cumplido cualquier PM en `ESTATUS = 4` ("Cerrado", que incluye "En proceso de firmas" y se alcanza con solo la firma del técnico). Ahora debe contar **únicamente** los preventivos terminados con las **3 firmas requeridas**.

### Cambio aplicado (solo SQL — 0 cambios en C#/JS)

En los 4 SP `SpPdxMTTOMetricasOEE_PVC / _PeadLiso / _Corrugado / _INY` de `DBADMIN`:

- CTE `CUMPLIMIENTO_PM_FILTRADO`: nueva columna calculada `CUMPLIDO = 1` solo si `ESTATUS = 4` **y** `FIRMA_REALIZO` + `FIRMA_SUPERVISO` + `FIRMA_MANTENIMIENTO` = `'SI'`.
- `LEFT JOIN` a `PdxMTTOOrdenesTrabajoMP` agrupado por `ID_MANTENIMIENTO` con `MAX(...)` → `TIENE_3_FIRMAS` (evita inflar filas). `IFNULL` cubre PM sin OT y firmas `NULL` (139 de 174 PM de nov-2026 no tienen fila en esa tabla).
- Numerador y porcentaje usan `SUM("CUMPLIDO")`. **`TOTAL_PM_PROGRAMADOS` no cambia** por diseño: la regla redefine *qué cuenta como cumplido*, no *cuántos se programaron*.

### Impacto medido (portal, 01–30/11/2026, Planta 1)

| Filtro | Antes | Después | Programados | Cerrados |
|---|---|---|---|---|
| Todos los procesos | 23.44 % | **16.41 %** | 128 | 30 → 21 |
| PVC | 35.06 % | **27.27 %** | 77 | 27 → 21 |
| PEAD LISO | 3.45 % | **0 %** | 29 | 1 → 0 |
| PEAD CORR | 9.09 % | **0 %** | 22 | 2 → 0 |

OEE, Disponibilidad, Rendimiento, Calidad, DT, MTTR y MTBF permanecen idénticos.

### Artefactos

- **Respaldos previos:** `SQL_ORIGINALES/SpPdxMTTOMetricasOEE_{PVC,PeadLiso,Corrugado,INY}_ANTES_3_FIRMAS_20261118.sql` (+ sección nueva en `SQL_ORIGINALES/README.txt`). No se sobrescribieron los `.sql` del 04/11/2026.
- **Script aplicado:** `SQL_MIGRACION/APLICADOS/DBADMIN/METRICAS/20261118_METRICAS_OEE_CUMPLIMIENTO_PM_3_FIRMAS_DBADMIN.sql`.
- **Pendientes on-premise** (`ALTER PROCEDURE`): `SQL_MIGRACION/PENDIENTES/TEST_JUNIO_2026/METRICAS/` y `SQL_MIGRACION/PENDIENTES/PTM_2022_FINAL/METRICAS/`.
- **Bitácoras:** `SQL_MIGRACION/MIGRACIONES_APLICADAS.md` (sección 9) y `RESUMEN_AJUSTES.txt` (sección 26).

### QA (portal, `adminmantenimiento@ptmexico.com`)

**APROBADO.** Valores exactos confirmados en los 4 procesos; 0 errores de consola y 0 respuestas 4xx/5xx en `GetMetricasOEE_*`. Verificación cruzada en Preventivos: de 30 órdenes en estatus 4, las 9 con solo firma del técnico (OTMP-011, 063, 068, 157, 160, 161, 162, 173, 174) quedaron fuera del numerador. La OTMP-162 (realizó + mantenimiento, sin supervisó) también se excluye, lo que confirma que se exigen las 3 y no 2.

### Rendimiento

**Sin cuello de botella crítico.** El `LEFT JOIN` nuevo cuesta **≤ 3 ms (1.2–1.9 %)** del endpoint. El piso de cualquier llamada a HANA Cloud es ~157 ms (RTT), por lo que el 98 % del tiempo es red preexistente. `TodosLosProcesos` = 478 ms ≈ 3 × 160 ms (apilado de round trips, no cómputo). Volumen: `PdxMTTOMPGenerados` ~5.4k filas; existe índice único en `ID_MANTENIMIENTO`. **No se crearon índices.**

### Observaciones abiertas (no bloqueantes, fuera del alcance)

- **RESUELTO (18/11/2026):** `GetMetricasOEE_INY` enviaba un parámetro fantasma `"P_AREA"` (`MetricasController.cs:232`) que el SP no acepta → el endpoint devolvía `ERROR` siempre y rompía el tablero al seleccionar **INY solo** en planta 2. Corregido: ver sección 27.
- `MantenimientosPreventivos/GetMantenimientosPorRango` tarda **6.1–6.9 s** (otro módulo): candidato a optimización.
- Polling del tablero: `setInterval` de 60 s sin pausa en pestaña oculta (`metricas_mannto_refactor.js:54`).
- Filtro de área en INY: `DBADMIN` usa `A."AREA" LIKE 'INYECCI%'` (tolerante al acento). Los scripts on-premise generados preservan esa misma forma; conviene confirmarla contra la definición viva de cada schema antes de aplicar.

## 27. Sesión 18/11/2026 — Fix: `GetMetricasOEE_INY` enviaba un parámetro fantasma

**Estado:** **COMPLETADO** — corregido, compilado, validado en portal y auditado en rendimiento.

### Problema

`MetricasController.GetMetricasOEE_INY` armaba el diccionario de parámetros con **6 entradas**, incluyendo `"P_AREA"`. El SP `SpPdxMTTOMetricasOEE_INY` declara **solo 5** (`P_FECHA_INICIO`, `P_FECHA_FIN`, `P_LINEA`, `P_PLANTA`, `P_CLASIFICACION`), porque el filtro de INY es interno (`A."AREA" LIKE 'INYECCI%'`). Resultado:

```
Status: ERROR | Error: wrong number or types of parameters in call:
                too many arguments: line 1 col 57 (at pos 56)
```

El endpoint fallaba **siempre**; dentro de `TodosLosProcesos` el error se absorbía, pero el tablero se rompía al seleccionar **INY solo** en planta 2. Los otros 3 métodos (`PVC`, `PeadLiso`, `Corrugado`) ya tenían esa línea **comentada**; solo INY la tenía activa.

### Cambio aplicado (solo C# — 0 cambios en BD, JS, vistas)

`MantenimientosPTM/Controllers/MetricasController.cs` → `GetMetricasOEE_INY` (l.231-232): se comentó `P_AREA` y se quitó la coma sobrante, dejando 5 parámetros (mismo patrón que los otros 3 métodos). **Ningún SP fue alterado.**

### Verificación

| Prueba | Resultado |
|---|---|
| Firma real del SP (`SYS.PROCEDURE_PARAMETERS`) | 5 parámetros, sin `P_AREA` |
| Endpoint antes | HTTP 200, `Status: ERROR` (`too many arguments`), 176 ms |
| Endpoint después | HTTP 200, `Status: OK`, **150 ms** (media de 10 muestras) |
| Build Debug | 0 errores |
| Portal: Planta 2 + INY, 01–30/11/2026 | 108 hr, MTTR 0, 0 paradas, DT 100 %, PM **0/5**, OEE 0 % (sin producción) |
| Regla de 3 firmas en INY | Vigente: 1 PM en estatus 4 con firmas incompletas → **0** cerrados |
| Consolidado planta 2 | 293 ms (2 SP), aritméticamente consistente con PVC + INY, sin duplicar |
| Regresión planta 1 | Idéntica al baseline: PM 16.41 % (21/128), OEE 97.83 %, DT 97.72 %, MTTR 5.18 h, MTBF 221.88 h |
| Consola / red | 0 errores JS; 0 respuestas 4xx/5xx; sin reintentos ni duplicados |

**Rendimiento:** el fix no añadió costo material (≈ +13 ms en el consolidado de planta 2, +4.6 %). INY queda en **150 ms**, en línea con los otros endpoints individuales (~149 ms) y con el piso de RTT a HANA Cloud (~146 ms/SP). Sin cuello de botella crítico.

### Observaciones que quedan abiertas (nuevas, no bloqueantes)

- **El combo "Planta" es cosmético en este módulo:** `obtenerFiltros()` y `cargarMetricasPorProceso()` usan `sessionStorage.userData[0].PLANTA`; cambiar el combo no cambia la planta consultada y repuebla Proceso con las áreas de la planta del **usuario**. Solo se ve el tablero completo de planta 2 con un usuario de planta 2. Candidato a ticket aparte.
- `GetMetricasOEE_TodosLosProcesos` ejecuta los SP **en serie**: P1 442 ms (3 SP), P2 293 ms (2 SP). Paralelizarlos bajaría a ~150 ms sin tocar SQL.
- `OEE > 100 %` en varios procesos (Rendimiento > 100 %) y `MTBF = N/A` cuando no hay paradas: presentación, preexistentes.
- Desviación de dato: planta 2 "Todos" = 408 hr (PVC 300 + INY 108), no 432. El consolidado es consistente; el descuadre apunta a `SpPdxMTTOMetricasOEE_PVC`/datos de planta 2, no al fix.

## 28. Sesión 18/11/2026 — Correctivos: habilitar generación de solicitudes para SupervisorMantenimiento

**Estado:** **COMPLETADO** — cambio aplicado, validado en portal (QA) y sin impacto en rendimiento.

### Solicitud

Habilitar la **generación de solicitudes de mantenimientos correctivos** para el perfil `SupervisorMantenimiento`.

### Diagnóstico

El bloqueo era **exclusivo de UI (menú lateral)**. En `Scripts/Global.js:3143` el bloque de rol ocultaba la entrada:

```js
if (tipoUsuario === "SupervisorMantenimiento") {
    $("#GestionEquiposURL").addClass("d-none");
    $("#AlmacenURL").addClass("d-none");
    $("#PlaneacionURL").addClass("d-none");
    $("#ProduccionURL").addClass("d-none");
    $("#MCProgramarURL").addClass("d-none"); //SOLICITUD MTTO CORRECTIVO  ← bloqueo
}
```

Verificado en vivo antes del cambio: `#MCProgramarURL` tenía `d-none` / `display:none`, mientras `#MCProgramadoURL` (OT Pendientes) sí se mostraba. Es decir, el perfil **ya veía** el módulo de Correctivos, pero no la entrada de generación.

**Descartados con evidencia:** `PROGMC()` no tiene `Authorize` ni validación de rol; `InsertarSolicitudMC` / `InsertarMC` no leen `TIPOUSUARIO`; `SpPdxMTTOInsertarSolicitudMC` y `SpPdxMTTOInsertarMC` no filtran por rol ni posición. El módulo ya trataba al rol como admin (`mantenimientos_correctivos_refactor.js:422, 616, 735`). El rol se define en `OHEM."U_Pbx_Nw_TipoUsuario"` vía `SPPDX_LOGIN`.

### Cambio aplicado

`MantenimientosPTM/Scripts/Global.js:3143` — se eliminó la ocultación de `#MCProgramarURL` del bloque de `SupervisorMantenimiento`:

- **Antes:** `$("#MCProgramarURL").addClass("d-none"); //SOLICITUD MTTO CORRECTIVO`
- **Después:** `//SOLICITUD MTTO CORRECTIVO: habilitada para este perfil (genera solicitudes de correctivo)`

**Único archivo tocado. Sin cambios en BD, C#, vistas ni CSS.**

### Verificación

| Prueba | Resultado |
|---|---|
| Build Debug | 0 errores |
| `node --check Scripts/Global.js` | OK |
| Menú visible para el perfil | ✅ "Solicitud Mtto. Correctivo" → `/MantenimientosCorrectivos/PROGMC` |
| Flujo completo de alta | `InsertarSolicitudMC` 200 → `InsertarMC` 200 → `GetMantenimientoCorrectivo` 200 |
| OT generada | `OTMC-045`, estatus **Liberado**, solicitante y equipo correctos |
| Listado OT Pendientes | 1 registro |
| Consola / red | 0 errores en el módulo; 0 respuestas 4xx/5xx |
| Datos de prueba | Limpiados (`PdxMTTOSolicitudMC` 46 y `PdxMTTOMCGenerados` OTMC-045 → 0 filas) |

**Rendimiento:** no aplica auditoría. El cambio no modifica Stored Procedures, consultas SQL ni cargas de datos; es una sola línea de visibilidad en JS.

### Usuario de prueba

`supervisormantpl2@ptmexico.com` / `12345` → `SupervisorMantenimiento`, posición `SUP DE MANTENIMIENTO`, planta 2. Alterno: `p2techerramentales5@ptm.com` / `12345`.

### Observaciones abiertas (no bloqueantes, preexistentes)

- **No hay autorización por rol en servidor** para `PROGMC` / `InsertarSolicitudMC`: cualquier sesión puede invocar los endpoints. Deuda de seguridad preexistente, no se añadió validación para no inventar un patrón que el repo no usa.
- El autocomplete de **Solicitante** devuelve al mismo empleado duplicado (nómina 2388), probablemente por join con posiciones/áreas.
- La cabecera de impresión de `PROGMC` muestra fecha/hora **estáticas y obsoletas** (`26/09/2025 13:39`).
- Tras generar, el botón base cambia de "Generar Solicitud" a "Guardar", lo que puede sugerir un guardado adicional que ya ocurrió.
- El perfil sigue sin acceso a Gestión de Equipos, Almacén, Planeación y Producción (sin cambios).

## 29. Sesión 18/11/2026 — Refacciones: la búsqueda de artículos incluye INSUMOS (102)

**Estado:** **COMPLETADO** — aplicado en `DBADMIN` y validado en el portal (QA APROBADO).

### Solicitud

Al capturar una solicitud de refacción, el buscador de artículos solo filtraba el grupo **104 (REFACCIONES)**. Debe buscar también los artículos que en `OITM` tengan `ItmsGrpCod` de **INSUMOS**.

**Código confirmado en `OITB`:** `INSUMOS = 102`, `REFACCIONES = 104`.

### Diagnóstico

`SpPdxMTTOBuscarArticulos` usaba igualdad exacta:

```sql
AND ( :P_GRUPO_ART IS NULL OR A."ItmsGrpCod" = :P_GRUPO_ART )
```

El valor `104` se pasaba desde `GestionArticulosCustom` (`Scripts/Global.js:3929-3947`) instanciado en 3 sitios: Preventivos (`:84-95`), Correctivos (`:81-92`) y Almacén/SolicitudRefacciones (`:24-35`).

**Consumidores del SP:** un solo caller C# (`PlaneacionController.BuscarArticulo` → `GCBuscarArticulos`). Ese endpoint lo usan `GestionArticulosCustom` (MP/MC/Almacén, grupo 104) y `GestionArticulos` (Planeación y Paros, grupo 110 con `RestringirFabricante=true` y `ValidarCap=1`).

**Datos reales (activos, `validFor='Y'`):** INSUMOS 74 · REFACCIONES 3840 · universo `IN (102,104)` = **3914**.

### Cambio aplicado

**Opción elegida (retrocompatible):** nuevo parámetro al final de la firma, en lugar de cambiar el `SMALLINT` existente.

- **SP** `DBADMIN.SpPdxMTTOBuscarArticulos`: `IN P_GRUPOS_ART NVARCHAR(100) DEFAULT NULL` + filtro `LIKE '%,<grupo>,%'` (mismo patrón que ya usaba `P_FABRICANTES`). Las llamadas de 8 parámetros siguen funcionando por el `DEFAULT NULL`.
- **`Controllers/PlaneacionController.cs`** (`BuscarArticulo`): `int? GrupoArticulos` → `string`, con normalización (`','` `';'` `' '` `'|'`, solo valores `>0`, `Distinct`). Un valor → `P_GRUPO_ART`; varios → `P_GRUPOS_ART`; vacío/0 → ambos `NULL`.
- **JS** (3 archivos): `104` → `'102,104'` en `mantenimientos_preventivos_refactor.js:92`, `mantenimientos_correctivos_refactor.js:89` y `solicitud_refacciones_refactor.js:32`.
- `Global.js`: **sin cambios** (reenvía el valor tal cual).

**Descartadas:** dos llamadas + merge en JS (rompe el `ORDER BY stock DESC … LIMIT 400` y mueve la regla al cliente); grupo 100/"todos" (mete empaque, materias primas y producto terminado); cambiar `P_GRUPO_ART` a CSV (rompe la firma `SMALLINT` de los consumidores on-premise).

### Artefactos

- **Respaldo previo:** `SQL_ORIGINALES/SpPdxMTTOBuscarArticulos_ANTES_INSUMOS_20261118.sql` (+ sección en `SQL_ORIGINALES/README.txt`).
- **Aplicado en `DBADMIN`:** `SQL_MIGRACION/APLICADOS/DBADMIN/PLANEACION/SpPdxMTTOBuscarArticulos_INSUMOS_20261118.sql`.
- **Pendientes on-premise** (`ALTER PROCEDURE`): `SQL_MIGRACION/PENDIENTES/TEST_JUNIO_2026/PLANEACION/` y `.../PTM_2022_FINAL/PLANEACION/`. El encabezado advierte comparar contra `SYS.PROCEDURES` del schema destino y portar solo el bloque del filtro si la versión difiere.
- **Bitácoras:** `SQL_MIGRACION/MIGRACIONES_APLICADAS.md`, `SQL_MIGRACION/PENDIENTES/README.md`.

### Verificación

| Prueba | Resultado |
|---|---|
| Build Debug | 0 errores (warning preexistente `CS0168` en `EmailService.cs`) |
| `node --check` (4 JS) | OK |
| Retrocompatibilidad | 8 parámetros, `P_GRUPO_ART=110` → solo 110 ✔ |
| Endpoint `104` | 76 resultados, todos 104 |
| Endpoint `110` | 1 resultado, solo 110 |
| Endpoint `102,104` | solo grupos 102 y 104 (nunca 110, 103, 101) |
| Portal Preventivos | `COPLE PT CORR` → 5 INSUMOS `2INSUMO00*`; `RODAMIENTO 6302` → `42000002638` (104) |
| Portal Correctivos | idéntico |
| Portal Almacén | insumo seleccionable en el detalle |
| Consola / red | 0 errores nuevos; `BuscarArticulo` 200 en ~150–250 ms |

**Limpieza:** no se guardó ninguna solicitud; no hubo datos de prueba que borrar.

### Corrección posterior — `ORDER BY` por relevancia (misma fecha)

QA y la auditoría de rendimiento detectaron que con `LIMIT 400` + `ORDER BY stock DESC` los INSUMOS quedaban **fuera** en búsquedas genéricas (todos tienen `StockTotal = 0`, las refacciones tienen 12–1446). Medido antes del fix: `12` → 0 de 2 insumos; `A` → 0 de 67.

**Cambio aplicado en `DBADMIN.SpPdxMTTOBuscarArticulos`** (solo el `ORDER BY`; filtros, parámetros y `LIMIT 400` intactos):

1. Coincidencia **exacta** de `ItemCode` o `ItemName`
2. Coincidencia por **prefijo**
3. `RANK() OVER (PARTITION BY ItmsGrpCod ORDER BY stock DESC, ItemName, ItemCode)` — **intercalado por grupo**
4. Stock disponible DESC
5. `ItemName`, `ItemCode`

> El punto 3 es imprescindible: la variante sin `RANK()` (exacto → prefijo → stock) **no** rescataba los insumos (`12` seguía en 0/2, `A` en 5/67). El intercalado reparte los 400 lugares entre 102 y 104 sin quitarle lugares a nadie.

**Resultado verificado:** `12` → **2 de 2** insumos (posiciones 2 y 4); `A` → **67 de 67**; `BOL` y `COP` sin cambio. Retrocompatibilidad intacta: `GrupoArticulos=104` → solo 104; `=110` → solo 110 (Planeación/Paros conservan su conjunto de resultados, `RANK()` es no-op con un solo grupo).

**Verificado en portal** (Preventivos y Correctivos): `12` → `2INSUMO0064` TAPA 12" RD-11 en posición 2 y `2INSUMO0069` TAPA 12" RD-7 en posición 4; `AD` → `2INSUMO0005` ADITIVO 8188-4 en posición 1, con 12 insumos intercalados. 398 de 400 resultados siguen siendo refacciones; 0 grupos ajenos. Endpoint 200 en 323–415 ms.

**Artefactos:** respaldo `SQL_ORIGINALES/SpPdxMTTOBuscarArticulos_ANTES_ORDERBY_20261118.sql`; aplicado `SQL_MIGRACION/APLICADOS/DBADMIN/PLANEACION/SpPdxMTTOBuscarArticulos_ORDERBY_RELEVANCIA_20261118.sql`; los 2 pendientes on-premise se regeneraron como **un solo pase** con ambos cambios (`..._INSUMOS_Y_ORDERBY_20261118_ALTER.sql`) y se eliminaron los `..._INSUMOS_..._ALTER.sql` anteriores.

**Nota:** el portal exige **mínimo 2 caracteres** (`mantenimientos_preventivos_refactor.js:138`, `mantenimientos_correctivos_refactor.js:181`), así que `A` no es reproducible desde la UI; se validó con `AD`.

### Observaciones abiertas (no bloqueantes)

- ~~`LIMIT 400` + `ORDER BY stock DESC` ocultaba los INSUMOS~~ → **RESUELTO** con el `ORDER BY` por relevancia (ver arriba).
- Los 5 INSUMOS de `COPLE PT CORR` tienen **stock 0** y aun así se pueden agregar a la solicitud (cantidad 1 por defecto). Es razonable para una *solicitud*; confirmar si negocio exige bloquearlos.
- En `/Almacen/SolicitudRefacciones` el modal se titula **"Cambiar Refacción"** y **no tiene disparador visible** en pantalla; el endpoint y los resultados son correctos, pero ese flujo parece huérfano de UI.
- Warning preexistente en Almacén: `Elementos de autocomplete no encontrados` (`solicitud_refacciones_refactor.js:3507`) al cargar.
- Con rol **SupervisorMantenimiento** el botón "Solicitar Refacción" aparece **deshabilitado** en todas las OT; con AdminMtto se habilita. Comportamiento por permisos, ajeno a estos cambios.
- Si `GrupoArticulos` llega con tokens **no numéricos** (ej. `abc`), el controller cae a "sin filtro de grupo" y devuelve grupos no deseados, sin log ni error. Preexistente.
- El autocomplete no aborta el XHR en vuelo (`Global.js:3929-3947`): con latencias variables una respuesta vieja puede pintarse después de una nueva. El debounce de 300 ms sí funciona.

## 30. Sesión 18/11/2026 — Almacén/Correctivos: 3 ajustes de UI y permisos

**Estado:** **COMPLETADO** — aplicado y validado en portal (QA APROBADO).

### A. Cache-busting real en `SolicitudRefacciones`

`Views/Almacen/SolicitudRefacciones.cshtml:1166` cargaba el JS con `?v1.0.7` **hardcodeado**, así que al desplegar el navegador servía la versión vieja desde caché. Ahora usa el mismo patrón que Correctivos/Preventivos:

```cshtml
?solicitud_refacciones_refactor.js?v=@System.IO.File.GetLastWriteTime(HttpContext.Current.Server.MapPath("~/Scripts/solicitud_refacciones_refactor.js")).Ticks
```

Render verificado: `?v=639306178875326195`. `FileUpload.js` se dejó sin versión, igual que en las otras vistas.

### B. `SupervisorMantenimiento` puede solicitar refacciones

El botón `.btn-solicitar-refaccion` se deshabilitaba por rol en `Scripts/mantenimientos_preventivos_refactor.js:1823`:

- **Antes:** `if (estatusOrden == 4 || esSupMantenimiento || esSupProduccion || ordenFinalizada === "SI")`
- **Después:** `if (estatusOrden == 4 || esSupProduccion || ordenFinalizada === "SI")`

Se eliminó también la declaración ya sin uso `esSupMantenimiento` (l.1756).

**`mantenimientos_correctivos_refactor.js:1216` no requirió cambios:** su condición ya era `estatusOrden == 4 || ordenFinalizada === "SI" || esSupProduccion`, sin restringir a `SupervisorMantenimiento`.

**Sin validación de rol en servidor:** `InsertarSolicitudRefaccion` (ambos controllers) solo deserializa, inserta y actualiza estatus. `SupervisorProduccion` sigue bloqueado y las OT en estatus 4 / finalizadas siguen deshabilitadas.

### C. Warning de autocomplete eliminado

Causa raíz: `configurarAutoCompletados()` llamaba `UIManager.createAutoComplete($("#nombre"), $("#acNombre"), …)`, pero **`#nombre` no existe** en `SolicitudRefacciones` (solo `#acNombre`). Se condicionó la llamada (`solicitud_refacciones_refactor.js:1123-1132`). El guard de `createAutoComplete` se conserva.

### Verificación

| Prueba | Resultado |
|---|---|
| Build Debug | 0 errores, 0 warnings |
| `node --check` (2 JS) | OK |
| `?v=` del script | **numérico** `639306178875326195` (sin rastro de `1.0.7`) |
| Consola en Almacén | **0 warnings** de autocomplete |
| Preventivos (01–30/11) | **42 de 43** botones habilitados; solo `OTMP-172` ("En proceso de firmas") deshabilitada |
| Correctivos | `OTMC-019` y `OTMC-020` habilitadas; `OTMC-041` (en firmas) deshabilitada |
| Flujo completo | `OTMP-112` + `2INSUMO0063` → `POST InsertarSolicitudRefaccion` 200 `Status: SI` |

**Limpieza verificada:** `PdxMTTOMPSolicitudRefacciones` ID 32 eliminada (0 filas para `OTMP-112`) y `PdxMTTOMPGenerados.ESTATUS` de `OTMP-112` devuelto a **2 (Liberado)**.

> Nota: en la prueba se tocó temporalmente `PdxMTTOMPGenerados.USUARIO_ACTUALIZA` de `OTMP-112`; se dejó en vacío (patrón de sus vecinas).

### Observaciones abiertas (preexistentes, no bloqueantes)

- El banner "Se detectaron cambios en los datos… ¿Deseas recargar?" se renderiza **sin botones de acción**: pregunta algo que el usuario no puede responder (los botones existen en el DOM pero no se muestran).
- Inconsistencia de urgencia para la misma solicitud: el historial de la OT muestra **"Critico"** y Almacén muestra **"Urgente"**.
- El botón deshabilitado pierde `data-numeroorden` y demás `data-*` (conviven dos plantillas de render del botón).
- `data-tienesolicitudpendiente="NO"` con `data-idsolicitudpendiente="57"` en `OTMP-112`: valor stale.
- `OTMP-155` ("En espera de refacción") conserva el botón habilitado — confirmar si es intencional.
- El **modal "Cambiar Refacción"** (`#solicitarRefAlmModal`) **no está huérfano**: su disparador es `.btn-change-ref`, un botón **por fila** de la tabla (`solicitud_refacciones_refactor.js:1738-1749`) que solo existe cuando hay solicitudes cargadas y se deshabilita si la refacción ya se surtió parcialmente.
- El `console.error` de SignalR (`ws://…/signalr/connect` → 500) es preexistente; cae a longPolling y no afecta.

## 31. Sesión 19/11/2026 — 7 correcciones de OT/bitácoras, SP de acentos y cierre de PENDIENTES

**Estado:** **COMPLETADO** en código; **desplegado en TEST** (faltan 4 verificaciones en vivo).

### A. Ciclo completo probado en TEST_JUNIO_2026 (18/11)

| Fase | Resultado |
|---|---|
| **Preventivo** | **OTMP-089** cerrada con las **3 firmas** · Métricas **0 % → 50 %** (el denominador son MP **liberadas**) |
| **Correctivo** | **OTMC-011** cerrada con 2 firmas; paro `COR-17` |
| **Tiempos muertos** | Guardar 2× **no duplica** · OT unificadas en la fila manual |

### B. 7 correcciones aplicadas (probadas en local, `DBADMIN`)

| # | Fix | Archivos |
|---|---|---|
| **1** | **Borrador ya no oculta los botones.** Nueva política `_aplicarVisibilidadBotones` basada solo en **estatus + rol** (nunca en la firma), re-aplicada al abrir y después de guardar. Se **revirtió** el candado que bloqueaba guardar borrador con firma | `mantenimientos_preventivos_refactor.js`, `MantenimientosPreventivosController.cs` |
| **6** | **"Asignar Técnicos" solo en guardado definitivo**, con aviso visible + `is-invalid`; el borrador no valida | `mantenimientos_correctivos_refactor.js`, `Global.js` |
| **9** | **Búsqueda sin acentos** (SP + respaldo en C# `BusquedaEmpleadosAcentos`) | SP, 2 controllers, `Global.js` |
| **10** | **Asterisco en Scrap Real** | `MantenimientoCorrectivo.cshtml` |
| **14** | **Layout TM**: anchos compactos < 1440 px (área central 15 px → ~300 px) | `Global.js`, 4 JS de Producción |
| **6b** | **Toggle "Máquina detenida" persiste**: el JS solo marcaba el switch si `estatus != 4` y enviaba `null` al guardar. Ahora se pinta siempre y se reenvía el valor real. `TIEMPO ESPERA/REPARACIÓN/MUERTO` muestran `N/A` en vez de `null HRS` | `mantenimientos_correctivos_refactor.js` |
| **13** | **Aviso SignalR ya no cierra modales**: encola el aviso si hay captura o cambios sin guardar y **filtra por rol** | 4 JS de Producción |

**Verificación:** 7/7 en portal local · build 0 errores · `node --check` OK.

### C. SP de empleados sin acentos — aplicado en los 3 esquemas

`SpPdxMTTOBuscarEmpleados` normaliza acentos **en ambos lados** del `LIKE`.
Antes: `VICTOR` → 0 filas. Ahora: `VICTOR`, `victor` y `AGUILERA` → empleado encontrado.

- DBADMIN: `APLICADOS/DBADMIN/SpPdxMTTOBuscarEmpleados_ACENTOS_20261118.sql`
- On-premise: `APLICADOS/<schema>/EMPLEADOS/..._ALTER.sql`
- Respaldo: `SQL_ORIGINALES/SpPdxMTTOBuscarEmpleados_ANTES_ACENTOS_20261118.sql`

### D. `PENDIENTES/` cerrado

- Se agregó a **TEST_JUNIO_2026** el SP que faltaba: `SpPdxMTTOBuscarArticulosBatch` (NWSCALE).
- **`PENDIENTES/` ya no tiene scripts SQL.** Los 3 esquemas tienen el mismo conjunto.
- Único faltante en los 3: `SpPdxMTTOAceptarReprogramacion` → **código muerto** (el flujo se retiró de la UI).
- Verificador nuevo: `SQL_MIGRACION/VERIFICACION/CHECK_SP_FALTANTES.sql` (una sentencia por schema, sin tablas temporales).

### E. Hallazgos DESCARTADOS (no eran bugs)

| Hallazgo inicial | Realidad |
|---|---|
| "El paro COR no se integra a la bitácora" | Los **correctivos llegan por la ruta de la OT**; `FiltroIncluirCorrectivo=null` es **intencional** para evitar doble conteo |
| "Backfill de MAQUINA_DETENIDA" | **Premisa inválida**: `PdxMTTOTParoProduccion` no tiene vínculo con las OT y sus paros `COR` se registran **a mano**. Script eliminado |
| "Filas manual vs NWSCALE" | El paro se captura en la fila del producto/turno; el total de línea es la suma (decisión A) |
| "Métricas no cuenta el correctivo" | Depende de **guardar la bitácora** de tiempos muertos |
| Hora sobrescrita por el servidor | Así lo pidieron |

### F. Contexto para agentes (mejora de proceso)

- `AGENTS.md` → nueva sección **"Flujos esperados por módulo"** (reglas de negocio que distinguen bug de diseño).
- `qa-explorador` ya **no** tiene la regla "cero exploración": ahora abre primero y consulta mapa + flujos. Se agregó la **"regla de oro"**: no declarar un bug sin una regla de negocio que lo sustente; si no está documentada → *"requiere confirmación"*.
- `dev-ajustes` y `analista-flujo` apuntan a ambas secciones.

### G. Despliegue y pendientes

- **DLL publicada en `:8081`** por el usuario. Confirmado: cache-busting nuevo y **2 de 6** verificaciones aprobadas (asterisco Scrap Real, toggle Máquina detenida con `0.00 HRS`).
- **Verificaciones en vivo: 6/6 COMPLETADAS.** El usuario confirmó (19/11/2026) que las 4 restantes —búsqueda sin acentos en portal, borrador sin ocultar botones, layout a 1034 px y aviso SignalR— **ya quedaron validadas**. No son pendientes.
- **Pendiente único de despliegue:** ✅ **COMPLETADO el 19/11/2026.** El usuario publicó los archivos en `:8081` y `:8083`. Verificado en `:8081`: `mantenimientos_preventivos_refactor.js` servido con **308,183 bytes** (idéntico al local), `?v=639307065844169879` y contiene el fix `$('#alertOrdenContainer').empty()`.
- **⚠️ Cadena de conexión:** el `Web.config` del repo apunta a **`DBADMIN`** (sin commitear). El `:8081` debe usar **`TEST_JUNIO_2026`** y el `:8083` **`PTM_2022_FINAL`**. **No publicar el `Web.config` del repo tal cual en producción.**
- `:8083` (producción) **no se tocó** en toda la sesión.
- Conexión a HANA Cloud **intermitente** (`Cannot create SSL engine`): falla el almacén de credenciales del cliente SAP; requiere regenerar el PSE.

### H. Ajustes de UX detectados en la validación del 19/11 — ✅ TODOS RESUELTOS

> Los 3 se implementaron, validaron en portal y commitearon en **`5359bea`**. Detalle en la **sección 32**.

1. ~~**`#Comentarios` es `required` nativo en Preventivos.**~~ → **RESUELTO.** Ahora es validación del portal al finalizar (mensaje visible + `is-invalid` + foco).
2. ~~**La etiqueta del botón no se restaura tras una validación fallida.**~~ → **RESUELTO.** Helper `_restaurarBotonGuardarOT()`; el botón siempre vuelve a "Finalizar".
3. ~~**El aviso "Debe asignar al menos un técnico" se autodestruye a los 4 s.**~~ → **RESUELTO.** `AlertManager.mostrar` acepta `duracionMs` opcional; ese aviso es ahora persistente.

**Dato a limpiar en TEST:** ✅ **RESUELTO el 19/11/2026.** `OTMP-009` quedó en **estatus 4** con `Tiempo Invertido = 981.55 HRS` tras la prueba de la botonera. Se revirtió:
- `PdxMTTOOrdenesTrabajoMP` → **0** filas (DELETE).
- `PdxMTTOMPGenerados` → **ESTATUS = 2**, `HORA_CIERRE = NULL`.
- `PdxMTTORutinasMP` (ID_RUTINA **33**, comentario `QA 2026-11-19`) → **eliminada**.
- `PdxMTTOActividadesRutinasMP` (16 filas de esa rutina) → **eliminadas**.
- Verificado por el usuario: **0 y 0**.

> No se hicieron tablas de respaldo (era dato de prueba). `ID_MANTENIMIENTO = 48` **no se tocó**: es el MP de OTMP-009 y ya existía.

### I. Almacén — columnas de costo ocultas en "Artículos a Devolver"

En el modal **Artículos a Devolver** de `Almacen/SolicitudRefacciones` se quitaron de la UI (a petición del usuario):

- El resumen **"Artículos seleccionados"** y **"Valor a devolver"**.
- Las columnas **"Costo Prom."** y **"Valor"** (incluido su icono de tooltip).
- El JS asociado: render de las dos celdas, `_formatearCosto`, `_formatearMoneda`, `_inicializarTooltipsValor` y el recálculo por `input` → **−86 líneas** de código muerto.

**Se conserva intacta la lógica de negocio:** el costo promedio se sigue leyendo y enviando a SAP en `DocumentLines[].Price` al generar la devolución. Solo se ocultó en pantalla.

- Tabla resultante: **14 columnas** (`colspan` de la fila vacía coherente).
- **Se conserva** el badge de conteo `📦 Artículos a Devolver (N)` — decisión del usuario.
- Archivos: `Views/Almacen/SolicitudRefacciones.cshtml`, `Scripts/solicitud_refacciones_refactor.js`.
- Validado: `node --check` OK y build 0 errores.
- Commit `40dc7f6`.

## 32. Sesión 19/11/2026 — Preventivos: 3 ajustes de UX (comentarios y botonera)

**Estado:** ✅ **COMPLETADO Y DESPLEGADO** — implementado, validado en código (MSBuild + `node --check`), **QA en portal APROBADO (3/3)** y **publicado** en `:8081` y `:8083` (verificado en `:8081` el 19/11/2026).

### Solicitud

Cerrar los 3 ajustes de UX pendientes que quedaron abiertos en la sección 31.H.

### Cambios aplicados

**`MantenimientosPTM/Scripts/mantenimientos_preventivos_refactor.js`**

1. **Comentarios de la rutina sin `required` nativo** (vista técnico y vista readonly). La obligatoriedad se valida **en el portal** y **solo al finalizar**, dentro de `guardarRutina` (después de los dos early-return `esRutinaDefault && tienePdf` y `EstatusOrden == "Cerrado"`, junto a la validación de `sinResponder`):
   - mensaje `Captura los comentarios de la rutina antes de finalizar la orden de trabajo`;
   - `is-invalid` + `scrollIntoView` + `focus` sobre `#ComentariosRutina`;
   - el `is-invalid` se limpia al escribir (`input`/`keyup`);
   - `guardarRutinaParaBorrador` **intacto** → el borrador sigue sin exigir comentarios.
2. **Helper `_restaurarBotonGuardarOT()`**: captura el HTML original del botón una sola vez en el constructor (fallback `<i class="bi bi-floppy-fill me-1"></i> Finalizar`) y lo restaura en las **10** salidas tempranas. Ninguna validación fallida deja ya el botón como "Guardar".
3. **`#btnGuardarBorrador` alineado** a su icono original (`bi-cloud-upload`); una restauración usaba `bi-pencil-square`.

**`MantenimientosPTM/Scripts/Global.js`**

4. **`AlertManager.mostrar` acepta un 4º parámetro opcional `duracionMs`** (default `4000`, retrocompatible con los ~40 llamadores). Con `null`/`0`/negativo la alerta **no se autocierra**. El aviso *"Debe asignar al menos un técnico a la orden de trabajo"* pasa `null` → queda hasta que el usuario la cierre. Blindaje: el `setTimeout` verifica que la alerta siga en el DOM.

**`AGENTS.md`** — 2 reglas nuevas en "Flujos esperados → Mantenimientos Preventivos".

Sin cambios en BD, SPs, vistas ni `Web.config`.### Corrección de diagnóstico

El `<form id="formOrdenMantenimiento">` tiene **`novalidate`**, así que **el globo nativo del navegador nunca aparecía**. Lo que el usuario veía era: `required` → `ValidationManager.validarFormulario` falla → mensaje genérico *"Por favor, complete correctamente todos los campos"* → `return false` sin petición. El síntoma reportado era real, solo que enmascarado.

### QA en portal (DBADMIN, técnico `p1tecmantto1@ptm.com`, OTMP-100 estatus 2)

| Caso | Resultado |
|---|---|
| **A** — comentarios vacíos al finalizar (20 actividades marcadas + firma) | Alerta correcta, `is-invalid`, foco en el textarea, botón "Finalizar", **0 POST** a `GuardarRutina`/`InsertarOrdenTrabajoMP` |
| **B** — Hora Fin vacía | "Por favor, complete correctamente todos los campos" y el botón **sigue** en "Finalizar" |
| **C** — sin técnicos | El aviso **persistió más de 12 s**; una alerta de contraste sí se cerró a los ~4 s |

**Limpieza:** no se guardó nada (los 3 casos fallan antes de cualquier POST). Solo hubo 2 POST de `GetMantenimientosPorRango` (consulta del grid).

**Código 0 POST verificado** en Network; 0 errores de consola propios (solo el WebSocket de SignalR preexistente).

### QA en el servidor de pruebas (`:8081`, TEST_JUNIO_2026)

Validado por `@qa-explorador` tras el despliegue, con el técnico `p1tecmantto1@ptm.com` sobre **OTMP-007** (Liberado, 13 actividades).

| Caso | Resultado |
|---|---|
| **A** — comentarios vacíos | **APROBADO.** Alerta exacta, `is-invalid` + borde `rgb(220,53,69)`, foco, botón "Finalizar", **0 POST**, sin mensaje genérico |
| **B** — etiqueta del botón | **APROBADO** con Hora Fin vacía **y** con firma borrada |
| **C** — aviso de técnicos | **APROBADO.** Visible a **24.3 s**; la alerta de contraste se cerró a **5.0 s** |

0 errores de consola, todas las respuestas 200. Sin escrituras en BD (verificado reabriendo la OT).

### Fix posterior — la alerta persistente se "fugaba" a otra OT

**Problema detectado por el QA:** al abrir otra OT, la alerta *"Debe asignar al menos un técnico…"* seguía visible (consecuencia de hacerla persistente: antes se autodestruía a los 4 s y nadie lo notaba).

**Corrección:** en `abrirModalCaratulaOnline`, bloque **RESET** (junto a `formOrdenMantenimiento.reset()` y `ValidationManager.limpiarValidacion`), se agregó `$('#alertOrdenContainer').empty();`.

- Se limpia **al abrir**, nunca al cerrar → el usuario alcanza a leer el aviso de la OT que está trabajando.
- Verificado en local: tras Finalizar sin técnicos hay 1 alerta; tras Cancelar sigue; **al abrir OTMP-002 el contenedor queda en 0**.

### Nota de entorno

El arranque local del módulo requiere IIS Express con el `applicationhost.config` de `.vs\MantenimientosPTM\config` (sitio `MantenimientosPTM`, puerto **52538**). El `Web.config` se mantiene en `DBADMIN` y **no se commitea** (se cambia a mano al publicar, por decisión del usuario).

### Archivos a publicar — ✅ PUBLICADOS (19/11/2026)

Todo lo demás está validado. Los archivos se copiaron al servidor; los del repo son del **HEAD** (`1ed89d8`). Se conserva la lista como referencia de qué se publicó.

**Requieren compilar/publicar DLL** (cambios C# de `1893c14`):
- `bin\MantenimientosPTM.dll`

**Copiar tal cual (no requieren build):**

| Archivo | Último commit |
|---|---|
| `MantenimientosPTM\Scripts\Global.js` | `5359bea` (2026-11-19) |
| `MantenimientosPTM\Scripts\mantenimientos_preventivos_refactor.js` | `5359bea` (2026-11-19) |
| `MantenimientosPTM\Scripts\solicitud_refacciones_refactor.js` | `40dc7f6` (2026-11-19) |
| `MantenimientosPTM\Views\Almacen\SolicitudRefacciones.cshtml` | `40dc7f6` (2026-11-19) |
| `MantenimientosPTM\Scripts\mantenimientos_correctivos_refactor.js` | `1893c14` (2026-11-18) |
| `MantenimientosPTM\Scripts\produccion_pvc_refactor.js` | `1893c14` (2026-11-18) |
| `MantenimientosPTM\Scripts\produccion_peadliso_refactor.js` | `1893c14` (2026-11-18) |
| `MantenimientosPTM\Scripts\produccion_iny_refactor.js` | `1893c14` (2026-11-18) |
| `MantenimientosPTM\Scripts\produccion_corrugado_refactor.js` | `1893c14` (2026-11-18) |
| `MantenimientosPTM\Views\MantenimientosCorrectivos\MantenimientoCorrectivo.cshtml` | `1893c14` (2026-11-18) |

**⚠️ NO publicar:**
- `Web.config` del repo → apunta a `DBADMIN`. En el servidor debe quedar `TEST_JUNIO_2026` (`:8081`) y `PTM_2022_FINAL` (`:8083`).
- `AGENTS.md`, `CONTEXTO_SESION.md`, `RESUMEN_AJUSTES.txt` → documentación, no se sirven.

Después de copiar los `.js`, basta con **Ctrl+F5**: el cache-busting usa los ticks de `GetLastWriteTime`, así que el navegador pedirá la versión nueva automáticamente.

---

## 33. Sesión 20/11/2026 — Hallazgos abiertos (sin cambios aplicados)

### A. Correctivos — "Jesús Alamilla no aparece en Solicitante"

**Estado:** diagnóstico, pendiente confirmar con datos.

El autocomplete `#Solicitante` (`Global.js:723` → `GET /MantenimientosCorrectivos/BuscarEmpleados`) usa el SP **`SpPdxMTTOBuscarEmpleados`**, que **no** lista a todos los empleados. Filtra por:

```sql
E."Active" = 'Y'
AND E."U_Pdx_Nw_Planta" = :P_PLANTA
AND (:P_USUARIOWEB IS NULL OR E."U_Pbx_Nw_Usuario" = :P_USUARIOWEB)
```

El JS (`Global.js:770-778`) envía `planta` y **`usuarioWeb`**; en cambio `posicionId` y `tipoUsuario` fueron deshabilitados a propósito. El único filtro "raro" que sobrevive es `usuarioWeb`.

**Sospechoso principal:** `OHEM.U_Pbx_Nw_Usuario` inconsistente. En la captura de SAP el empleado **109 — JESUS ALAMILLA GUERRE** tiene **Usuario = `Si`**, mientras que el portal recibe `USUARIOWEB = "s"` (verificado en logins de DBADMIN: admin y técnico). Una diferencia `Si` vs `s` lo excluye por igualdad exacta y deja pasar al resto.

**Consultas de confirmación (pendientes):**

```sql
SELECT "Code","firstName","lastName","U_Pdx_Nw_Planta","U_Pbx_Nw_Usuario","Active"
FROM "PTM_2022_FINAL"."OHEM" WHERE "Code" = 109;

SELECT "U_Pbx_Nw_Usuario", COUNT(*) FROM "PTM_2022_FINAL"."OHEM"
WHERE "Active"='Y' AND "U_Pdx_Nw_Planta"=1 GROUP BY "U_Pbx_Nw_Usuario";
```

Y en el navegador: `JSON.parse(sessionStorage.getItem('userData'))[0].USUARIOWEB`.

**Datos del empleado:** código 109, posición `COOR DE PRO P`, depto `PRODUCCION P1`, sucursal `CORP`, correo `alamillag@ptmexico.com`, `SupervisorProduccion`, planta 1.

### B. Producción / Tiempos Muertos — NWSCALE sobreescribe lo guardado

**Estado:** causa raíz identificada; **pendiente decisión de negocio**.

**Síntoma reportado (Esthela Martínez):** al actualizar datos desde el 01/11 en el módulo de TM, al guardar no respeta **TR Fabricados, Producción Neta Real, Scrap y Horas Programadas**.

**Causa raíz confirmada** (`consultarDatos()` en los 4 procesos):

1. `GET /Produccion/GetTiemposMuertos*` → se pintan las filas de **BD** (`setRowData`).
2. **Inmediatamente después** se llama `agregarProductosTerminadosAlGrid(...)` (NWSCALE).
3. En la fusión, si la fila ya existe, **sobrescribe**:

```js
dataActualizada.TRFabricados       = parseFloat(item.NumTubos) || 0;
dataActualizada.ProduccionNetaReal = parseFloat(item.PesoTotal) || 0;
dataActualizada.TotalScrapKg       = parseFloat(item.ScrapTotal) || 0;
```

Ubicaciones: PVC `1360`, PEAD Liso `2157`, INY `1443`, Corrugado `1681`.

Como el guardado termina con `await this.consultarDatos()` (PVC `2889`), la tabla se repinta con los valores de NWSCALE **justo después de guardar** → el usuario percibe que "no guardó".

**Dato de BD (`DBADMIN`, 2026-11-01):** las filas son `ORIGEN = NWSCALE` con `HORAS_PROGRAMADAS = 12.00`. `HORAS_PROGRAMADAS` **no** la pisa esta fusión → si tampoco se respeta, hay que revisar si la fila no empata por clave y se recrea.

**Decisión pendiente (3 opciones):**

1. Lo guardado manda; NWSCALE solo rellena filas nuevas/vacías. *(1 línea × 4 archivos, sin BD)*
2. Igual, pero NWSCALE rellena solo si el valor está en 0/vacío.
3. Columna `EDITADO_MANUAL`: NWSCALE refresca lo automático y nunca pisa lo tocado por una persona. *(requiere migración en los 3 esquemas + SPs)*

**Pregunta abierta para negocio:** ¿las 4 columnas deben ser editables, o NWSCALE es la única fuente y deberían ser de solo lectura?

### C. NWSCALE — cómo entrega los datos ✅ RESUELTO

**Estado:** investigado a fondo (definición real del SP + datos). Conclusión: **NWSCALE es la fuente oficial para producto terminado**.

#### C.1 Tabla base: una fila por pesaje

`PtmNwScale2.dbo.ProductoTerminados` guarda **una fila por cada pesaje**:

```
Id | Id_Linea | Codigo | FechaPesaje | NumTubos | PesoTotal | TurnoPT | Planta | Desactivado
```

Evidencia real (planta 1) — sí hay muchos pesajes por producto/línea en un mismo día:

| Fecha | Línea | Código | Turno | Pesajes | TR | Kg |
|---|---|---|---|---|---|---|
| 2026-09-14 | 14 | 1MT50800 | 1 | **35** | 35 | 10,841 |
| 2026-10-01 | 14 | 1MT50800 | 2 | **34** | 34 | 10,660 |
| 2026-09-25 | 11 | 1MT50500 | 2 | **32** | 126 | 16,126 |

#### C.2 El SP SÍ fusiona: una fila por Línea + Código

`Sppdx_FiltradoProductosTerminados` (SQL Server, `PtmNwScale2`):

1. Filtra `FechaPesaje BETWEEN @FechaTurnoInicio AND @FechaTurnoFin`, `Planta`, `TurnoPT` (o ambos si `@turno` es NULL) y `Desactivado = 0 OR NULL`.
2. Calcula **agregados sobre todos los pesajes de la ventana**:
   - `SUM(NumTubos)` → **TR Fabricados**
   - `SUM(PesoTotal)` → **Producción Neta**
   - `SUM(PesoTotal)/SUM(NumTubos)` → peso unitario real
   - `COUNT(Codigo)` → atados/tarimas
   - Scrap desde `ScrapMolinos` y `EnvioScraps`
   - `SUM(PesoTotal)/(KgxHrbyPt * @Horas) * 100` → eficiencia
3. Colapsa al final:

```sql
ROW_NUMBER() OVER (PARTITION BY Id_Linea, Codigo ORDER BY FechaPesaje DESC) ... WHERE rn = 1
```

> **Resultado: una fila por Línea + Código.** Los números son la **suma de todos los pesajes** del turno; los metadatos (`Id`, `FechaPesaje`) son del **pesaje más reciente**.

#### C.3 ¿Es confiable al final del turno?

**Sí, al cerrar el turno la suma es definitiva.** Matices importantes:

| Matiz | Efecto |
|---|---|
| Durante el turno el valor es **parcial y creciente** | Cada pesaje nuevo aumenta TR y kg; la fila "se mueve" hasta que cierra el turno |
| `@Horas` usa `GETDATE()` | Para el día en curso la eficiencia se calcula con horas transcurridas; para días pasados usa el turno completo (11.5 h / 12 h) |
| `Desactivado = 1` | Desactivar un pesaje **cambia la suma retroactivamente**, incluso en días cerrados |
| El `Id` devuelto es el del **último pesaje** | Cambia durante el día; el portal lo usa como `ID_PRODUCTO_TERMINADO`, así que deja de empatar por Id y cae al emparejamiento por clave |

#### C.4 Decisión tomada (2026-11-20)

**Para producto terminado, NWSCALE manda.** Por lo tanto, en las filas de producto terminado (`ORIGEN = 'NWSCALE'` o `_origen = 'PRODUCTO_TERMINADO'`) los campos que NWSCALE alimenta dejan de ser capturables a mano:

| Módulo | Campos que NWSCALE escribe | Se bloquean |
|---|---|---|
| PVC | `TRFabricados`, `ProduccionNetaReal`, `TotalScrapKg` | los 3 |
| PEAD Liso | `TRLiberados`, `ProduccionNeta`, `TotalScrap` | los 3 |
| INY | `TRLiberados`, `ProduccionNeta`, `ScrapSinColada`, `ScrapColada` | TR y Prod. Neta (ver nota) |
| Corrugado | `TRLiberados`, `ProduccionNeta`, `ScrapSinCorteSierra`, `ScrapCorteSierra` | TR y Prod. Neta (ver nota) |

> **Nota scrape en INY/Corrugado:** NWSCALE solo aporta el total en `ScrapSinColada` / `ScrapSinCorteSierra` y pone `0` en `ScrapColada` / `ScrapCorteSierra`. Esas dos últimas son captura manual legítima y **se dejan editables**.
>
> **`HorasProgramadas` NO lo toca NWSCALE** y el usuario confirmó que **sí guarda correctamente** → se queda editable.

**Esto sustituye las 3 opciones de la sección B:** no se implementa "respetar lo capturado" ni `EDITADO_MANUAL`; se bloquea la captura y NWSCALE queda como única fuente.

**Implementación:** helper `esFilaProductoTerminado(data)` + `editable`/`cellClass` condicionales por fila.
- ✅ PVC, PEAD Liso, INY y Corrugado (`produccion_*_refactor.js`), `node --check` OK en los 4.
- ✅ Verificado en portal (DBADMIN, `:52538`):
  - PVC 01/11/2026 (11 filas `ORIGEN = NWSCALE`): TR, Prod. Neta y Scrap en **`celda-gris`**; doble clic en Scrap **no abre editor**; Horas Programadas **abre editor**.
  - Corrugado 05/11/2026 (11 filas no-producto-terminado): TR **`celda-blanca`** y editable.
  - 0 errores de JavaScript en ambos módulos.

### D. Entorno

- La conexión a **HANA Cloud ya responde** (`SELECT 1` OK) tras el ajuste del PSE.
- `hdbsql` requiere SQL por archivo (`-I`) porque PowerShell se come las comillas dobles de los identificadores.
- `SQLConnection` apunta a **`DEVELOPER-FER\MSSQLSERVER2022` / `PtmNwScale2`** (la de `SAP-PLASTIC-INT` está comentada).
- IIS Express corre en `:52538` con `Database = DBADMIN` (se arranca con el `applicationhost.config` de `.vs\MantenimientosPTM\config`, sitio `MantenimientosPTM`).

---

## 34. Sesión 20/11/2026 — Fix HORA_INICIO en Correctivos + regla pendiente del admin

**Estado:** fix **COMPLETADO, probado y publicado en TEST** (`64bc76d`). Regla del administrador **aprobada pero NO implementada**.

### A. Bug crítico: HORA_INICIO se guardaba en NULL

**Síntoma reportado:** el técnico cierra una OT correctiva, el supervisor de producción no puede firmar (error de "diferencia en horarios") y el técnico ya no puede corregir.

**Causa raíz (confirmada):** `GlobalUtil.obtenerDatosAnyFormulario` mapea los inputs **por `name`**. En la vista el campo es `name="HoraInicioTrabajo"`, pero el DTO espera **`HoraInicio`**. En `guardarOT` la asignación estaba **comentada** (solo `guardarOTBorrador` la tenía, línea 2335). Resultado: **cada "Finalizar" enviaba `HORA_INICIO = NULL`**.

**Evidencia:** de 32 OT cerradas (estatus 4) en DBADMIN, **27 tenían `HORA_INICIO` NULL**.

**Fix (`64bc76d`, `mantenimientos_correctivos_refactor.js`):**

```js
datos.HoraInicio = datos.HoraInicioTrabajo;
// + candado: si el campo es editable y el valor no llega mapeado, no guarda
```

Publicado en **TEST_JUNIO_2026 (`:8081`)**, verificado por contenido (el archivo servido contiene ambas líneas).

### B. Pruebas funcionales (5/5) — DBADMIN local, POST interceptado

Se interceptó `$.ajax` para leer el payload **sin enviarlo** (0 escrituras).

| # | Caso | Resultado |
|---|---|---|
| 1 | **Finalizar** con horas válidas | ✅ PASA — payload incluye `HoraInicio: "2026-11-05T10:00"` |
| 2 | **Finalizar** con fin < inicio | ✅ BLOQUEA — *"La fecha y hora fin no puede ser menor a la de inicio."* |
| 3 | **Finalizar** sin hora de inicio | ✅ BLOQUEA — *"Debe capturar la fecha y hora de inicio y de fin."* |
| 4 | **Borrador** con fin < inicio | ✅ BLOQUEA (sí valida cuando están las dos) |
| 5 | **Borrador** con solo Hora Fin | ✅ PERMITE (la comparación se salta si falta una) |

**Comportamiento de la validación:** `validarRangoHoras` compara solo `if (inicio && fin && ...)` → si falta una de las dos, **no valida**. En Finalizar lo cubre el `required`; en Borrador es intencional.

**Mejora pendiente (UX):** los mensajes de `validarRangoHoras` se muestran en `#alertContainer` (nivel página) y **no** en `#alertOrdenContainer` (dentro del modal), por lo que con el modal abierto pueden pasar desapercibidos.

**Verificación de no-escritura:** OTMC-003 quedó intacta en BD (`HORA_INICIO 10:35`, estatus 2, firma `NULL`).

### C. Reapertura de las 6 OT (PTM_2022_FINAL) — ✅ EJECUTADO POR EL USUARIO

OTMC **004, 009, 037, 051, 065, 066** devueltas a **estatus 2**, `HORA_CIERRE = NULL`, firmas limpiadas (`FIRMA_*`/`NOMBRE_*`) y `FECHA_ULT_MOD = CURRENT_TIMESTAMP`. Respaldos: `BAK_MC_20261120` y `BAK_OTMC_20261120`.

Las 6 tenían `HORA_INICIO` en NULL — consistente con la causa raíz.

> ⚠️ Cuidado con los paros `COR-xx`: si alguna se cerró con "Máquina detenida", ya generó un paro y al re-cerrarla podría generar otro.

### D. Regla del administrador — APROBADA, PENDIENTE DE IMPLEMENTAR

**Regla de negocio (confirmada por el usuario):**

- El **administrador** puede editar datos capturados por el técnico (horas, cierre, texto, scrap, comentarios) **mientras falte al menos una firma**:
  - **Correctivos:** estatus 4 y `FIRMA_SUPERVISO` vacía.
  - **Preventivos:** estatus 4 y falte al menos 1 de las 3 firmas.
- Cuando estén **todas** las firmas → queda bloqueado.
- **No debe afectar la lógica de finalización**: solo habilita edición.

**Hallazgo que reduce el riesgo:** ya existen **8 OT con `FIRMA_REALIZO='SI'` y `FIRMA_SUPERVISO='SI'` a la vez** → el flujo actual **ya conserva** la firma del técnico cuando el supervisor firma después. El admin reutilizaría la misma ruta.

**Riesgo a blindar:** al abrir la OT, el modal **no carga las imágenes de firma** (solo la bandera). Si el admin guarda, se podría enviar `''` y pisar la firma — revisar `MantenimientosCorrectivosController.cs:523-524` (`datos.FirmaRealizo = ... ? "SI" : ""`) y el comportamiento del SP.

**Plan de implementación (4 archivos):**

1. `mantenimientos_correctivos_refactor.js` → `configurarVistaAdministrador`: habilitar campos si `EstatusOrden == 4 && FirmaSuperviso === ''`.
2. `mantenimientos_preventivos_refactor.js` → equivalente con "falte 1 de 3".
3. Validar el rango de horas al guardar (reutilizar `validarRangoHoras`).
4. **Prueba obligatoria:** admin edita → guarda → verificar en BD que `HORA_INICIO` cambió **y** `FIRMA_REALIZO` sigue en `'SI'` con su archivo intacto.

### E. Pendiente: Solicitante / Jesús Alamilla

Ver sección **33.A**. Falta confirmar con las consultas a `OHEM` (`U_Pbx_Nw_Usuario` = `Si` vs `s`).

### F. Entorno de pruebas (TEST_JUNIO_2026)

- Usuarios admin habilitados: `adminmantenimiento@ptmexico.com` / `AdminMTTO` (planta 1) y `lunatc@ptmexico.com` / `AdminMTTO` (planta 2).
- OT Liberadas en TEST: **OTMC-002, 007 y 008**. Ojo: el técnico `p1tecmantto1@ptm.com` **no ve** la 007 (es Línea 10 PVC, fuera de su área); para probar con él hay que usar/crear una OT de su área (Línea 1 PVC).
- `adminmantenimiento` **no** existía en TEST antes del 20/11 (el login se quedaba en la pantalla).

---

## 35. Sesión 20/11/2026 — Regla del administrador implementada (Correctivos + Preventivos)

**Estado:** **implementado, probado y PUBLICADO** en `TEST_JUNIO_2026` (`:8081`) y `PTM_2022_FINAL` (`:8083`) con los commits `a979f6a` → `1d9c7a2` (rama `david_reyes`, ya en `origin`). Verificado en productivo en modo lectura (§I). Pendiente: prueba de humo con la primera firma real en productivo.

### A. Regla implementada

El **administrador** (`AdminMtto` / `Administrador`) puede corregir lo capturado por el técnico —horas, cierre de OT, texto y scrap— **mientras falte al menos una firma**. Con todas las firmas la OT queda bloqueada. **La lógica de finalización no se tocó.**

| Módulo | Condición para editar | Se bloquea cuando |
|---|---|---|
| Correctivos | estatus 4 **y** `FIRMA_SUPERVISO` vacía | `FIRMA_SUPERVISO = 'SI'` |
| Preventivos | estatus 4 **y** falte ≥1 de las 3 firmas | las 3 firmas capturadas |

### B. Correctivos — un solo botón ("Guardar")

`mantenimientos_correctivos_refactor.js`:

- `configurarVistaAdministrador`: nueva bandera `correccionAdministrador = esAdministrador && EstatusOrden==4 && FirmaSuperviso==''`. La bandera se reinicia al abrir cada OT y solo aplica a `AdminMtto`/`Administrador` (el fallback y `SupervisorMantenimiento` no la heredan).
- Helper `_habilitarCorreccionAdministrador()` → quita `readonly` de `#HoraInicioTrabajo`, `#HoraFin`, `#HoraCierreMan`, `#TextoSecuencia` y `#Scrap`. No cambia `required` ni el switch "Máquina detenida".
- El botón `#btnGuardarOT` (etiqueta **"Guardar"**) se muestra solo si la bandera está activa; si no, sigue oculto como antes.
- `guardarOT`: cuando la bandera está activa **no reenvía firmas** (manda `''` en `Firma*/Nombre*`), porque el modal las muestra desde archivo y reenviarlas regeneraría el PNG del técnico. El SP conserva lo existente. El administrador nunca firma en Correctivos (solo hay 2 firmas).

`MantenimientosCorrectivosController.cs` (líneas ~522 y ~747): cuando no llega firma nueva ahora se envía **`null`** en vez de `""`. Es equivalente en la práctica (`ConvertToHanaParameters` convierte `""` y `null` a `DBNull`, y el SP hace `WHEN :P_FIRMA… IS NULL OR = '' THEN T.FIRMA…`), pero deja explícita la intención de **conservar**.

Mejora de UX incluida (pendiente de 34.B): `validarRangoHoras` ahora manda sus avisos a `#alertOrdenContainer` cuando el modal está abierto (antes iban a `#alertContainer`, tapado por el modal). Aplica a Correctivos y Preventivos.

### C. Preventivos — se conserva "Finalizar" y se agrega "Solo actualizar datos"

**Decisión de negocio (usuario, 20/11):** no se le quita al administrador su firma como **Coordinador de Mantenimiento**; en su lugar se agrega un segundo botón que guarda **solo datos**. Las 3 firmas siguen siendo técnico + supervisor de producción + (supervisor de mantenimiento / administrador).

- `MantenimientoPreventivo.cshtml`: nuevo botón `#btnActualizarDatosOT` ("Solo actualizar datos", variante `draft`, `type="button"`, oculto por defecto).
- `_aplicarVisibilidadBotones`: el botón nuevo se muestra **solo** para `AdminMtto`/`Administrador` con estatus 4 y ≥1 firma pendiente. `#btnGuardarOT` ("Finalizar") **no cambia** su política.
- `actualizarDatosOT()` + `_guardarSoloDatos()`: validan rango de horas y formulario, y envían la OT con `TipoOperacion = "BORRADOR"` ⇒ el controlador **no exige firma** y **no ejecuta `GCActualizaMP`**, así que **el estatus no cambia**. Se mandan todas las firmas en `''` ⇒ el SP las conserva y no se reescriben los PNG.
- `_habilitarCorreccionAdministrador()` (preventivos): habilita solo `#HoraInicio`, `#HoraFin`, `#TextoSecuencia` (el módulo no captura scrap ni cierre de OT).
- `guardarOT` ahora valida el rango de horas también para `AdminMtto`/`Administrador`/`SupervisorMantenimiento` (antes solo `TecnicoMtto`).

> ⚠️ **Por qué así:** si el administrador ya firmó "Mantenimiento" y falta otra firma, `#btnGuardarOT` está oculto por diseño. Sin el botón nuevo, los campos quedarían editables sin forma de guardarlos (caso real: `OTMP-162`).

### D. Pruebas funcionales (navegador, DBADMIN)

| # | Caso | Resultado |
|---|---|---|
| 1 | **Correctivos / `OTMC-005`** (estatus 4, `FIRMA_SUPERVISO` NULL): admin edita horas, cierre, texto y scrap → **Guardar** | ✅ `HORA_INICIO` NULL → `08:00`, `HORA_FIN` 12:30, `HORA_CIERRE_MAN` 13:00, `SCRAP` 1.50, `DURACION_HRS` 4.50; **`FIRMA_REALIZO` sigue `SI`**, `NOMBRE_REALIZO` intacto y `Firma_Realizo.png` con **el mismo hash SHA256** |
| 2 | **Correctivos / `OTMC-005`** con Hora Inicio vacía → Guardar | ✅ Bloquea: *"Debe capturar la fecha y hora de inicio del trabajo antes de guardar."* (0 POST) |
| 3 | **Correctivos / `OTMC-005`** con fin < inicio → Guardar | ✅ Bloquea y el aviso se ve **dentro del modal** (0 POST) |
| 4 | **Correctivos / `OTMC-001`** (ambas firmas) | ✅ Campos `readonly`, sin botón Guardar, `correccionAdministrador=false` |
| 5 | **Preventivos / `OTMP-173`** (falta superviso y mantenimiento): admin edita y pulsa **Finalizar** (firma Mantenimiento) | ✅ Horas y texto actualizados, `FIRMA_REALIZO`/`NOMBRE_REALIZO` intactos, PNG del técnico con **mismo hash**, `NOMBRE_SUPERVISO` ya **no** se pisa con el nombre del admin |
| 6 | **Preventivos / `OTMP-162`** (`FIRMA_MANTENIMIENTO='SI'`, falta superviso): **Solo actualizar datos** | ✅ Payload `TipoOperacion="BORRADOR"`, firmas `''`; horas 14:50/18:00 y duración 3.17 guardadas; las 3 firmas y sus nombres intactos; **estatus sigue 4** |
| 7 | **Preventivos / `OTMP-163`** (3 firmas) | ✅ Campos `readonly`, sin "Finalizar" ni "Solo actualizar datos" |

**Datos de prueba restaurados** a su estado original (OTMC-005, OTMP-162, OTMP-173 + `Firma_Mantenimiento.png` eliminada).

### E. Pendiente

- Probar en **TEST_JUNIO_2026** y luego publicar (el fix `64bc76d` ya está en TEST).
- Confirmar si el **SupervisorMantenimiento** debe ver el mismo botón "Solo actualizar datos" (hoy es exclusivo del administrador).

### F. Credenciales de prueba (solo TEST_JUNIO_2026 / DBADMIN)

> ⚠️ **Uso en producción:** permitido **solo en modo consulta** (leer, filtrar, abrir modales sin guardar). Nunca ejecutar acciones que guarden, autoricen, firmen, cierren, eliminen o generen documentos en producción.

**TEST_JUNIO_2026** — `http://129.80.97.150:8081` (IIS, sitio del portal)

| Rol (`TIPOUSUARIO`) | Planta | Usuario | Contraseña |
|---|---|---|---|
| Administrador de mantenimiento (`AdminMtto`) | 1 | `adminmantenimiento@ptmexico.com` | `AdminMTTO` |
| Administrador de mantenimiento (`AdminMtto`) | 2 | `lunatc@ptmexico.com` | `AdminMTTO` |
| Técnico de mantenimiento (`TecnicoMtto`) | 1 | `p1tecmantto1@ptm.com` | `12345` |
| Técnico de mantenimiento (`TecnicoMtto`) | 2 | `p2tecmantto1@ptm.com` | `12345` |
| Supervisor | 1 | `gonzalezuc@ptmexico.com` | `12345` |
| Supervisor | 2 | `gualitosa@ptmexico.com` | `Ptm120625Z` |

**DBADMIN (local, IIS Express `:52538`)**

| Rol | Usuario | Contraseña |
|---|---|---|
| Administrador de mantenimiento | `adminmantenimiento@ptmexico.com` | `AdminMTTO` |
| Técnico | `p1tecmantto1@ptm.com` | `12345` |
| Supervisor de producción | `hernandezmj@ptmexico.com` | *(ver ambiente de pruebas)* |

> El `TIPOUSUARIO` real de cada cuenta se puede confirmar al iniciar sesión (`sessionStorage.userData[0].TIPOUSUARIO`); el nombre visible sale de `OHEM`.

### G. Ciclo completo en TEST_JUNIO_2026 (21/11)

Entorno: `http://129.80.97.150:8081`. Todos los escenarios del apartado D se repitieron aquí, más el **ciclo completo por rol**:

| Paso | Rol | Acción | Resultado |
|---|---|---|---|
| 1 | Admin | `OTMC-013`: edita Hora Inicio 08:00 → **07:30** y el texto | ✅ Guardado; `FIRMA_REALIZO` intacta |
| 2 | Supervisor producción (CRISTIAN GONZÁLEZ) | Abre `OTMC-013` y firma **Supervisó** | ✅ Ve la corrección, firma sin el error de "diferencia en horarios" |
| 3 | Admin | Reabre `OTMC-013` (2 firmas) | ✅ Bloqueado: solo lectura, sin botón |
| 4 | Admin | `OTMP-006`: **Solo actualizar datos** (16:53 → 17:05 + texto) | ✅ Estatus sigue 4, 3 firmas intactas |
| 5 | Supervisor producción | `OTMP-006` firma **Supervisó** | ✅ Corrección visible, firma guardada |
| 6 | Admin | Reabre `OTMP-006` (3 firmas) | ✅ Bloqueado: solo lectura, sin botones |
| 7 | Técnico (VÍCTOR A. AGUILERA) | Abre `OTMC-013` y `OTMP-006` | ✅ Sus firmas cargan (200) y ve los datos corregidos; sin poderes de edición |

**Hallazgo → corregido (`ea36e36`):** al **firmar**, el front reenviaba las 3 firmas y el controlador **recodificaba** el PNG ya guardado (`Firma_Realizo.png` 9,714 → 12,331 B). Ahora cada rol envía **solo su propia firma**; las demás viajan vacías y el SP las conserva. Validado en DBADMIN (`OTMP-173`): el payload del administrador lleva únicamente `FirmaMantenimiento` y `Firma_Realizo.png` queda **byte por byte idéntico** (2,976 B, mismo hash FNV), con `FIRMA_REALIZO`/`NOMBRE_REALIZO` intactos. Efecto colateral bueno: `NOMBRE_SUPERVISO` ya no se pisa con el nombre del administrador. Con "Solo actualizar datos" tampoco ocurre (ya enviaba todo vacío).

**Estado final de los datos de prueba:** `OTMC-012` restaurado (editable); `OTMC-013` cerrado con las 2 firmas y `OTMP-006` con las 3 (necesario para probar los bloqueos). Para devolverlos a "en proceso de firmas" hace falta SQL (limpiar `FIRMA_*`/`NOMBRE_*` y `HORA_INICIO`/`TEXTO_SECUENCIA` si se desea).

### H. Despliegue (21/11)

- **Publicado en `TEST_JUNIO_2026` y `PTM_2022_FINAL`** con los commits `a979f6a` → `38914a3` (rama `david_reyes`, ya en `origin`).
- Archivos desplegados en la última ronda: `Scripts/mantenimientos_correctivos_refactor.js` y `Scripts/mantenimientos_preventivos_refactor.js`. En la ronda previa: `Views/MantenimientosPreventivos/MantenimientoPreventivo.cshtml` y la DLL (`MantenimientosCorrectivosController.cs`).
- **Sin cambios de BD, SP ni tablas** → el rollback es restaurar los 2 `.js` anteriores.
- ⚠️ **Riesgo a vigilar en productivo:** todo el blindaje de firmas depende de que los SP de `PTM_2022_FINAL` conserven la columna cuando reciben vacío/NULL (`WHEN :P_FIRMA… IS NULL OR = '' THEN T."FIRMA…"`). Verificarlo en `SpPdxMTTOInsertaOrdenTrabajoMC` y `SpPdxMTTOInsertaOrdenTrabajoMP`, y hacer la prueba de humo: **que el supervisor firme una OT y la firma del técnico siga visible**.

### I. Verificación en productivo (`:8083`) — solo lectura

Comprobado el 21/11 sin escribir nada (0 POST al abrir; apertura de OT = solo lecturas):

| Comprobación | Resultado |
|---|---|
| Versión desplegada (JS + vista) | ✅ contiene `_firmaSoloDelRol`, el candado y `btnActualizarDatosOT` |
| Correctivos `OTMC-004` (estatus 4, sin `FIRMA_SUPERVISO`) | ✅ editable (horas/cierre/texto/scrap) + **Guardar**; firma del técnico carga (200) con su nombre |
| Correctivos `OTMC-005` (2 firmas) | ✅ solo lectura, sin botón |
| Preventivos `OTMP-001` (estatus 4, falta supervisor y mantenimiento) | ✅ editable + **Finalizar** + **Solo actualizar datos** |
| Preventivos `OTMP-050` (3 firmas) | ✅ solo lectura, sin botones |
| Errores JS / POST al abrir | ✅ 0 |

**Datos productivos útiles:** 57 OTMC en estatus 4, **8 sin firma de supervisor** (de las cuales **`OTMC-004`, `OTMC-009`, `OTMC-080`, `OTMC-081` tienen `HORA_INICIO` NULL** → son las que el administrador debe corregir). En Preventivos hay **11 OTMP en estatus 4** con firma pendiente (`OTMP-001` … `OTMP-011`).

### J. Cierre de la sesión

**Entregado:** la regla del administrador (corregir mientras falte una firma) en Correctivos y Preventivos, el fix del candado de Hora Inicio, el blindaje de firmas (cada rol envía solo la suya) y el aviso de validaciones dentro del modal. Todo publicado en TEST y producción y verificado en el portal.

**Pendiente (no bloquea la operación):**
1. **Prueba de humo en productivo:** que el supervisor firme una OT corregida por el admin (sugerido `OTMC-004`) y confirmar que la firma del técnico sigue visible → valida el `CASE` del SP en `PTM_2022_FINAL`.
2. Seguimiento operativo de las 4 OTMC con `HORA_INICIO` NULL y de las 11 OTMP pendientes de firma.
3. Si se quiere, en otra iteración: que el Supervisor de Mantenimiento también vea "Solo actualizar datos" (hoy exclusivo del administrador).

**Resumen funcional entregado al usuario** (para reenviar): el administrador corrige horas, cierre, texto y scrap mientras falte una firma; en Preventivos con el botón **"Solo actualizar datos"** (no firma ni cambia estatus) y **"Finalizar"** intacto; cada quien registra solo su firma, por lo que las firmas existentes nunca se pierden; con todas las firmas la OT queda bloqueada; mismas validaciones de horas dentro del modal.

---

## 36. Sesión 23/11/2026 — Tiempos muertos: paradas reales en bitácoras y métricas

**Estado:** implementado, probado en portal y **aprobado por QA** en `DBADMIN`. Paquetes listos para `TEST_JUNIO_2026` y `PTM_2022_FINAL` (el usuario ya tiene respaldos del on-premise: tablas + SPs). Commits y push al cierre de esta sesión (rama `david_reyes`).

**Problema (reportado en producción):** el KPI **"N° de paradas"** de Métricas contaba OTs correctivas donde la máquina operó normalmente (caso `OTMC-113`, "El equipo operó normalmente" pero contaba como parada). Medición en PTM: 32 OTs en bitácora PVC, **solo 3** con `MAQUINA_DETENIDA = 1`.

**Causas raíz encontradas (4):**
1. La bitácora agregaba **todas** las OTs correctivas cerradas y sumaba `HORA_APERTURA → HORA_FIN` como tiempo muerto (PeadLiso/INY/Corrugado usaban `HORA_CIERRE_MAN`). El registro puede ser posterior al fin del trabajo → 0 h o duraciones absurdas (21-24 h).
2. `GlobalUtil.calcularDiferenciaHoras` devolvía el string `"H.MM"` y los consumidores hacían `Number("0.30") = 0.3` (18 min por 30).
3. El KPI contaba todas las `OTMC-` del string JSON con clasificación "Todas" (`P_CLASIFICACION = NULL`), aunque la fila tuviera 0 horas.
4. Doble etiqueta: listado "En proceso de firmas" vs carátula "Cerrado" en la misma OT.

**Cambios (JS, sin DLL):**
- Helper → horas decimales reales; los 4 procesos calculan `HoraInicio técnico → HoraFin técnico` (fallback a apertura).
- Carátula de Correctivos: TM/TR alineados al mismo criterio + estado derivado **"En proceso de firmas (falta supervisor)"** cuando `ESTATUS=4` y `OrdenTrabajoFinalizada='NO'` (el botón ahora viaja con `data-ordenfinalizada`); "Cerrado" solo con las 2 firmas.
- INY: carga de líneas sin datos → `console.warn` + blindaje de `listaLineas`.

**Cambios (BD, aplicados en `DBADMIN`):**
- `SpPdxMTTOObtenerMantenimientosCorrectivos`: con `P_LINEA_PROD = 1` (llamadas de bitácora) exige `MAQUINA_DETENIDA = 1`. La pantalla de Correctivos no cambia.
- 4 SPs `SpPdxMTTOMetricasOEE_*`: rama `P_CLASIFICACION IS NULL` — filas sin horas de paro no cuentan paradas.
- **Saneamiento (opción B)** de las 4 tablas de bitácora: `OTMC` solo con OTs con paro, horas recalculadas, derivados y OEE recalculados con las fórmulas del front, `FECHA_ACTUALIZACION` refrescada (invalida tokens viejos). ⚠️ **INY usa `PORCENTAJE_DISPONIBILIDAD`** (invertido respecto a `DISPONIBILIDAD_PORCENTAJE` de las otras 3 tablas).

**Pruebas:** helper en Node (0.50 h); portal con `OTMC-900` (apertura 01:24, inicio 00:00, fin 00:30) → bitácora guardó 0.50 y carátula TM 0.50; Fix 1: la OT sin paro no entra a bitácora pero sí al listado; Fix 2: Métricas 2→1 parada con semillas; saneo: PVC horas 71.87→2.59, Métricas P1 noviembre **13→2 paradas**, T. inactividad 72.5→2.89 h (incluye 0.30 de una captura manual legítima), MTTR 5.58→1.45, MTBF 238.95→1587.96. **QA (subagente qa-explorador): APROBADO** — 4 cambios verificados en los 4 procesos, con casos discriminantes (11/11 `recordsTotal=0` porque OTMC-017 ya estaba sincronizada; 12/11 solo OTMC-026).

**Artefactos:** `APLICADOS/DBADMIN/{CORRECTIVOS,METRICAS,PRODUCCION}/20261123_*.sql` + `PENDIENTES/{TEST_JUNIO_2026,PTM_2022_FINAL}/{CORRECTIVOS,METRICAS,PRODUCCION}/20261123_*.sql` (orden de aplicación en `PENDIENTES/README.md`). Rollback DBADMIN: `TMP_BAK_{PVC|PEADLISO|CORRUGADO|INY}_20261123` (se conservan).

**Reglas nuevas (AGENTS.md):** bitácoras solo incorporan OTs con `MAQUINA_DETENIDA=1`; N° de paradas solo filas con horas de paro; tiempo muerto correctivo = inicio→fin técnico; etiqueta de estado derivada igual en listado y carátula.

**Despliegue cerrado (23/11, commits e02c571 → d154762):** los 3 paquetes SQL aplicados y los 6 JS publicados en TEST (8081) y PTM (8083), tras respaldo de tablas+SPs del on-premise; scripts movidos a `APLICADOS/<schema>/`. Validación funcional completa en TEST: endpoint solo devolvió OTMC-012 (con paro), acumulado 15.3667 h decimales, carátula con estado derivado, INY sin `[ERROR]`, Métricas 0 paradas (coherente: sin OTs con paro guardadas). **Verificación de PTM en lectura:** Métricas P2 noviembre **18 → 0 paradas** y **127.47 → 38 h** de inactividad; bitácora del 23/11 sin OTMC-113 y endpoint de pendientes en 0; carátula OTMC-001 con `data-ordenfinalizada` y TM=TR=0.80 HRS; INY P1 sin `[ERROR]`. El "0 paradas" es correcto: las 18 de la captura original eran OTs sin paro; las OTs con paro real contarán cuando producción las sincronice a bitácora. Las 38 h restantes son capturas manuales legítimas (paros sin OT).

**Verificación a nivel BD (23/11):** `SQL_MIGRACION/VERIFICACION/CHECK_BITACORAS_SOLO_PAROS_REALES_<schema>.sql` (commit 64f69bb) cruza cada orden de los strings `OTMC` contra `MAQUINA_DETENIDA`. Resultado en PTM: PVC **3 con paro / 0 sin paro / 0 huérfanas** (PeadLiso/Corrugado/INY en 0) y en DBADMIN PVC 2/0/0. Las 3 reales están en **planta 1**: OTMC-001 (04/11, 0.80 h), OTMC-017 (11/11, 1.79 h) y OTMC-026 (12/11, 1.29 h guardado vs 1.30 recalculado — 0.01 h de diferencia, probable actualización de la OT después del saneo). Por eso Métricas de planta 2 da 0 paradas y las 3 se ven con usuario de planta 1.

**Pendientes:**
1. Observaciones abiertas: OEE 134.65 % en P2 de TEST (Rendimiento > 100 %, revisar capacidades `@PDX_CAPPROD`); PNGs de firmas 404 (omitido: ambiente, no código); **Preventivos tiene el mismo patrón de doble etiqueta** (decidir el texto derivado con 3 firmas); menor: `OnboardingTour._positionSpotlight` lanza TypeError si el tour se cierra antes de posicionarse (visto en 8083).
2. Con negocio: **transforms de `Web.config` por ambiente** (`Web.Test.config` / `Web.Prod.config`) + sello del login por `appSetting`, para eliminar la edición manual de cadenas al publicar.









---

## 37. Sesión 23/11/2026 — Almacén: salidas rechazadas por "centro de costos inválido"

**Reporte (producción):** al ejecutar una salida de mercancía (Almacén → Solicitud de Refacciones) SAP la rechazaba por centro de costos inválido. La usuaria pidió verificar si el centro iba vinculado al usuario solicitante.

**Diagnóstico (4 causas):**
1. `SpPdxMTTOGetDepSucursal` resuelve el PrcCode del solicitante con `OPRC.PrcName = OUDP.Name` (match por nombre, sin DimCode): solo MANTENIMIENTO/HERRAMENTAL/CALIDAD calzan; **20 de 23 departamentos devuelven NULL** (PRODUCCION PVC, SERVICIO TECNICO, MATERIALES, etc.).
2. Con dept vacío, `buildOptions` no seleccionaba nada y el navegador mandaba la **primera opción** ('Centr_z') sin que nadie lo notara.
3. `SpPdxMTTOGetCostCenters` no filtraba `Active='Y'` → el dropdown ofrecía centros deshabilitados (PPEA "CODIGO ERRONEO", dim 2).
4. Proceso ('PPVC') y Gastos ('GIF') hardcodeados; Cedis preseleccionado por planta del conectado ('CCOR'/'PLANTA2'). `OHEM` no tiene UDFs de Proceso/Gastos.

**Cambios:**
- SP `SpPdxMTTOGetCostCenters`: solo `Active = 'Y'`. Aplicado y validado en los 3 schemas (ver Despliegue más abajo).
- `solicitud_refacciones_refactor.js`: aviso al abrir el modal si el solicitante no tiene dept; placeholder "— Elija el centro de costos —" en el select; el guardado se bloquea si falta cualquiera de las 4 dimensiones (0 POST a SAP).

**Pruebas (portal, DBADMIN):** OTMC-033 (MANTENIMIENTO) → preselecciona DMAN y el dropdown de Proceso ya no lista PPEA; OTMC-028 con solicitante de MATERIALES (prestado temporalmente) → aviso + placeholder + **guardado bloqueado con mensaje claro y 0 POST al servidor**. Dato de prueba restaurado.

**Despliegue (23/11, tarde):** JS publicado en 8081 y 8083; el primer `ALTER` **no quedó** en on-premise porque `FROM "OPRC"` sin calificar se valida contra el currentSchema del ejecutor y fallaba con *invalid table name: OPRC*. Corregido calificando la tabla (`d1b61ff`) y re-aplicado: TEST verificado por portal (dim 2 sin PPEA) y PTM con `CALL ...(2)` = 10 centros sin PPEA. Paquetes movidos a `APLICADOS/<schema>/ALMACEN/` (`367da24`).
**En PTM el hueco es mayor:** la consulta OUDP↔OPRC da **21 de 23 departamentos sin centro** (solo MANTENIMIENTO→DMAN y CALIDAD→DCAL); HERRAMENTALES falla porque el centro se llama "HERRAMENTAL" (sin S). Se envió a los usuarios la explicación y la lista de departamentos a mapear con contabilidad.

**Pendientes:**
1. **Fondo (decisión de negocio/contabilidad):** mapear los 20 departamentos sin centro (dim 1) a PrcCodes válidos; definir de dónde salen Proceso (dim 2) y Gastos (dim 3) — OHEM no tiene esos datos. El Cedis por planta se mantiene como preselección porque la sucursal del empleado (OUBR: CORP, PII…) **no cuadra** con los centros dim 4 (CORPORATIVO, PLANTA 2 (P2)) ni por nombre ni por código → requiere mapeo explícito.
2. Verificar en PTM al usuario de la falla:
   `SELECT T0."email", T0."dept", T1."Name", T3."PrcCode" FROM "PTM_2022_FINAL"."OHEM" T0 LEFT JOIN "PTM_2022_FINAL"."OUDP" T1 ON T0."dept" = T1."Code" LEFT JOIN "PTM_2022_FINAL"."OPRC" T3 ON T3."PrcName" = T1."Name" WHERE T0."email" = '<correo del solicitante>';`


---

## 38. Cierre de sesión (23/11/2026)

**Entregado y desplegado en los 3 esquemas (DBADMIN, TEST_JUNIO_2026 y PTM_2022_FINAL):**
1. **Tiempos muertos / paradas:** cálculo real (inicio→fin técnico, horas decimales), bitácoras solo con `MAQUINA_DETENIDA=1`, KPI sin filas de 0 h, saneamiento histórico y verificación a nivel BD. Ver §36.
2. **Almacén:** dropdowns solo con centros activos, aviso + bloqueo de salidas sin dimensiones de costeo y comunicación enviada a los usuarios. Ver §37.

**Pendientes abiertos:**
1. **Mapeo dept→centro de costos** (dims 1/2/3/4) con contabilidad; cuando confirmen, implementar tabla de mapeo + SP con fallback al join actual (propuesta enviada a los usuarios).
2. **Transforms de `Web.config`** (`Web.Test.config` / `Web.Prod.config`) + sello del login por `appSetting`, para publicar sin editar cadenas de conexión a mano.
3. Observaciones menores: OEE > 100 % en TEST P2 (capacidades `@PDX_CAPPROD`), doble etiqueta en Preventivos, `OnboardingTour` TypeError cosmético, PNGs de firmas 404 (ambiente, no código).

**Higiene del repo:** `MantenimientosPTM/Web.config` con `git update-index --skip-worktree` (los cambios locales por ambiente no se commitean); `SCRIPTJS_MIGRACION_RAPIDA/` en `.gitignore` (bandeja local de JS). Último commit: `367da24`.



---

## 39. Sesión 24/11/2026 — Bitácoras: firmas completas obligatorias y fecha del técnico

**Regla nueva (usuario):**
1. Estatus 4 **no basta**: a la bitácora solo deben sincronizarse los **preventivos con las 3 firmas** y los **correctivos con las 2** (técnico + supervisor).
2. La fecha de la fila del preventivo debe ser **la hora fin del técnico** (no la apertura ni el cierre del sistema): caso OTPM-120, apertura 05/11 4:16 pm, fin del técnico 6:00 pm, cierre del sistema 19/11.

**Implementación (solo front; SP compartidos INTACTOS):**
- 4 JS (`produccion_pvc/peadliso/iny/corrugado_refactor.js`):
  - `traerPreventivosCerrados` filtra `OrdenTrabajoFinalizada='SI'` (3 firmas) antes de agrupar.
  - `traerCorrectivosCerrados` filtra `OrdenTrabajoFinalizada='SI'` (2 firmas). El SP de correctivos ya calculaba la bandera con ambas firmas.
  - `agruparPreventivos`: fecha = `FechaRealInicio || HoraFin || HoraApertura`.
- **No se tocaron** `SpPdxMTTOObtenerMantenimientosPorRango` (lo comparten el listado de Preventivos y el Calendario) ni el SP de correctivos: el rango sigue por fecha programada/reprogramada.

**Pruebas (portal, DBADMIN):**
- Preventivos noviembre P1: el endpoint devolvió 2 no sincronizados (OTMP-070 con 3 firmas y OTMP-063 sin firmas) → el front agregó **solo OTMP-070**, pintado en **23/11** (su fecha real de reprogramación, prioridad 1).
- Correctivos 12/11: el endpoint devolvió **OTMC-026** (`MAQUINA_DETENIDA=1`, `OrdenTrabajoFinalizada='NO'`) → el front **no la agregó** (0 correctivos nuevos). OTMC-017 (2 firmas) ya estaba sincronizada.
- JS servido verificado con los 3 cambios.

**Pendiente:** publicar los 4 JS en TEST/PTM (sin SQL). Si negocio lo pide, sanear históricos que hoy tengan OTs sin firmas en bitácoras.

**Ajuste 2 (misma sesión) — la bitácora no mostraba la OTMP ejecutada antes de su fecha reprogramada:** caso OTMP-107 (reprogramada al 09/11, ejecutada por el técnico el 05/11). Causa: el SP `SpPdxMTTOObtenerMantenimientosPorRango` devuelve las ocurrencias cuyo periodo programado/reprogramado **cubre** el rango (consultar un día dentro del mes trae todo el mes) y nunca la fecha de ejecución; además, sin filtro, se agregaban filas de otros días. Solución: (1) fecha de la fila = **HORA_FIN del técnico primero**; (2) filtro en el front que descarta las OTMP cuya fecha de fila cae fuera del rango; (3) `ALTER` del SP condicionado a `P_LINEA_PROD = 1` que incluye `CAST(OT.HORA_FIN AS DATE) BETWEEN :P_FECHA_INICIO AND :P_FECHA_FIN` (el listado de Preventivos y el Calendario no cambian). Pruebas con la tablaPVC limpia: 05/11 trae 7 OTMP (incluida 107) en una sola fila de 30.17 h; guardar dos veces deja una fila (`M|1|20261105|LÍNEA 15 PVC`); 09/11 no re-agrega preventivos y no crea fila con OTMP-107 (`FILAS_CON_107 = 1`, `EN_09NOV = 0`).

---

## 40. Sesion 24/11/2026 - Paros de Produccion: el filtro Proceso no aplicaba a los correctivos

**Reporte del usuario:** con **Proceso = PVC** el reporte seguia mostrando paros `COR-xx` de otros procesos ("los filtros los sigue registrando y combinando").

**Causa:** el SP `SpPdxMTTOObtenerParosProduccion` tiene dos ramas en `UNION ALL`. La de paros manuales ya filtraba por area (`PAR.ID_AREA = :p_ID_AREA`), pero la de correctivos (`PdxMTTOSolicitudMC` + `PdxMTTOMCGenerados`) solo filtraba planta, linea, fecha y estatus, y devolvia `CAST(NULL AS INT) AS ID_AREA`. El front (`paros_produccion_refactor.js`) siempre envio `FiltroArea = $("#FiltroProceso").val()`, asi que el problema era 100% del SP.

**Cambio 1 - Proceso (solo rama de correctivos, sin tocar el front):**
1. `AND (:p_ID_AREA IS NULL OR E.AREA = :p_ID_AREA)` — area del equipo de la OT.
2. `E.AREA AS ID_AREA` (antes `CAST(NULL AS INT)`).

**Cambio 2 - Solo lineas de produccion (segunda vuelta del usuario):**
- Los `COR-xx` de equipos cuya linea es `SERVICIOS` / `MEZCLADO` seguian apareciendo porque su `AREA` en `PdxMTTOGestionEquipos` es `PVC`. Ahora la rama de correctivos exige `LE.PRODUCCION = 1` (bandera de `PdxMTTOLineasxPlanta`).
- En la rama manual se agrego `AND (:p_INCLUIR_CORRECTIVO IS NULL OR LIN.PRODUCCION = 1)`: el reporte manda `'S'` y filtra; las bitacoras mandan `NULL` y no cambian.

**Cambio 3 - Categorias del modal "Registrar Paro de Produccion" (REVERTIDO):**
- Se apagaron (`STATUS = 0`) `CORRECTIVO` (29), `MANTENIMIENTO PREVENTIVO` (1) y `MTTO CORRECTIVOS` (8) porque las asigna el sistema desde las OTs.
- **El usuario confirmo que tambien son categorias de produccion** y que se quedan como estaban: se reactivaron con `STATUS = 1`. Queda en `APLICADOS/DBADMIN/PRODUCCION/20261124_PAROS_CATEGORIAS_MANTENIMIENTO_REACTIVADAS_DBADMIN.sql`; el apagado se movio a `OBSOLETO/` y no se genero paquete para TEST/PTM.
- Respaldo del estado previo: `PdxMTTOCategoriasParo_BAK_20261124` (borrada al cerrar el tema; las categorias quedaron con `STATUS = 1`).

**Pruebas (portal, DBADMIN, Planta 1, 04-17/11/2026):**
- Proceso **PVC** -> 24 filas (43 -> 39 con el filtro de area -> 24 al quitar SERVICIOS/MEZCLADO).
- Proceso **PEAD LISO** -> 2 filas (`COR-44`, `COR-3`).
- **Sin proceso** -> 28 filas.
- **Linea 6 PVC + Proceso PVC** -> 6 filas, todas de `LINEA 6 PVC`.
- Cambiar de filtro **no acumula** resultados del anterior.
- Paros manuales `PAR-1` y `PAR-2` siguen visibles con su categoria (`CORRECTIVO`, `MTTO CORRECTIVOS`).
- Modal: las 3 categorias (`CORRECTIVO`, `MANTENIMIENTO PREVENTIVO`, `MTTO CORRECTIVOS`) siguen disponibles (reactivadas).
- Directo en BD con `p_ID_AREA = 1`: todas las filas devueltas tienen `ID_AREA = 1`.

**Aplicado:** `APLICADOS/DBADMIN/PAROS/20261124_PAROS_FILTROS_Y_DURACION_TECNICO_DBADMIN.sql` (filtros Proceso + solo lineas de produccion + duracion con horas del tecnico) y `APLICADOS/DBADMIN/PRODUCCION/20261124_PAROS_CATEGORIAS_MANTENIMIENTO_REACTIVADAS_DBADMIN.sql`.

**Pendiente:** aplicar en TEST_JUNIO_2026 y PTM_2022_FINAL (`PENDIENTES/<schema>/PAROS/20261124_PAROS_FILTROS_Y_DURACION_TECNICO_<schema>.sql`, con `SET SCHEMA` + `ALTER PROCEDURE`). Verificar antes en PTM que no haya COR con linea no productiva que negocio quiera conservar y revisar la duracion de las OT que solo tengan una de las dos horas del tecnico.




---

## 41. Sesion 24/11/2026 - Refacciones de la OT: no cerrar el modal al autorizar

**Reporte del usuario:** al autorizar una refaccion el sistema "te saca" y hay que volver a entrar; con varias refacciones en la misma OT es muy incomodo. Aplica a **Preventivos y Correctivos**.

**Causa:** en `mantenimientos_correctivos_refactor.js` y `mantenimientos_preventivos_refactor.js`, el `success` de `POST /Almacen/AutorizarRefaccion` hacia `setTimeout(2000) -> modal.hide()` sobre `#modalRefaccionesOT`. Lo mismo pasaba al rechazar y al "Cerrar solicitud". El endpoint responde JSON limpio y no toca la sesion (verificado con `Invoke-WebRequest`: 200 + `{"Status":"OK",...}`), y el aviso SignalR ignora al mismo rol, asi que el cierre era solo del front.

**Cambio (solo JS, sin DLL):**
- `Autorizar` y `Rechazar`: se quito el `setTimeout` que cerraba el modal.
- `Cerrar solicitud`: ya no cierra el modal; solo refresca el DataTable de fondo.
- El boton de la fila ya cambiaba a `Autorizada` / `Rechazada` / `Cerrada`, asi que el usuario ve el resultado y sigue con las demas.

**Pruebas (portal, DBADMIN):**
- Correctivos, `OTMC-021`: dos refacciones `Atendida`. Se autorizaron las dos seguidas y el modal siguio abierto (antes se cerraba a los 2 s). Datos de prueba revertidos (`ACEPTADA_MANTENIMIENTO = NULL` en los IDs 5 y 6).
- Preventivos, `OTMP-157`: se autorizo una refaccion y el modal siguio abierto. Dato revertido (ID 21).
- Sin errores de consola en ambas pantallas; el JS servido ya no trae el auto-cierre.

**Pendiente:** publicar los 2 JS en TEST/PTM (copiados a `SCRIPTJS_MIGRACION_RAPIDA/<schema>/`).

---

## 42. Sesion 24/11/2026 - Refacciones: la OT debe regresar a Liberado al resolverse todas

**Reporte del usuario:** `OTMC-072` se queda en **"En espera de refaccion" (ESTATUS 3)** aunque una refaccion se surtio (1) y la otra se cancelo. Deberia pasar a **Liberado (2)**. "Esto es en el servidor".

**Causas encontradas:**
1. `SpPdxMTTOGetBalanceOT` solo excluia `ELIMINADA`; una solicitud **`Cerrada`** (cancelada por el tecnico) seguia contando como bloqueante, asi que `OT_LIBERADA = 0`.
2. La liberacion solo se ejecutaba despues de una **salida de mercancia** (`CrearSalidaMercancia` -> `GetBalanceOT` -> `UpdateStatusOT`). Si la ultima accion era cerrar/eliminar una refaccion, nadie reevaluaba.
3. El endpoint que cierra la solicitud desde la OT (`Almacen/ActualizarSolicitudRefaccion`) forzaba `ESTATUS = 2` sin revisar pendientes (liberaba antes de tiempo).
4. `mantenimientos_correctivos_refactor.js` mandaba `TipoMantenimiento: "Preventivo"` al cerrar la solicitud desde un correctivo, asi que el servidor actualizaba `PdxMTTOMPGenerados` con un ID de correctivo y no pasaba nada.

**Solucion (5 SP en BD, sin DLL):**
- `SpPdxMTTOGetBalanceOT`: `Cerrada`/`ELIMINADA` cuentan como liberadas (detalle y resumen).
- `SpPdxMTTOActualizarSolicitudRefaccion`: al terminar cuenta los bloqueantes y libera la OT (solo si estaba en 3). Devuelve `ORDEN_TRABAJO` y `OT_LIBERADA` ademas de `PENDIENTES`/`ESTATUS_OT`.
- `SpPdxMTTOUpdateEstatusSolicitud`: mismo reevaluado (cubre `Atendida`/`ELIMINADA`).
- `SpPdxMTTOActualizaMC` y `SpPdxMTTOActualizaMP`: si piden `ESTATUS = 2` y quedan refacciones bloqueantes, conservan el estatus actual. Devuelven `REFACCIONES_BLOQUEAN`.
- JS: `TipoMantenimiento: "Correctivo"` en el cierre de solicitud.

**Criterio de bloqueo (igual al balance):** la solicitud no es `ELIMINADA` ni `Cerrada` y no esta completamente surtida (salida >= solicitada / devuelta completa / rechazo de devolucion).

**Pruebas (portal, DBADMIN):** `OTMC-028` con 3 refacciones `Pendiente` y OT en 3:
- Cerrar 1 -> la OT **sigue en 3**.
- Cerrar las 3 -> la OT pasa a **2 (Liberado)**.
- Datos restaurados (`Pendiente` en 26/27/28 y OT en 3). Tambien se autorizaron refacciones en `OTMC-021`/`OTMP-157` para la prueba del modal (revertidas).

**Aplicado:** `APLICADOS/DBADMIN/ALMACEN/20261124_REFACCIONES_LIBERAR_OT_AL_RESOLVER_DBADMIN.sql`.

**Historico:** los SP nuevos solo aplican a transiciones nuevas, asi que las OT que ya estaban atoradas en 3 se liberan con el barrido `APLICADOS/DBADMIN/ALMACEN/20261124_REFACCIONES_BARRIDO_OT_EN_ESPERA_DBADMIN.sql` (re-ejecutable, no toca 1/2/4). En DBADMIN no habia casos (las 6 OT en 3 tienen refacciones pendientes). Diagnostico por OT (ej. `OTMC-072`): `VERIFICACION/20261124_VERIF_REFACCIONES_ESTATUS_OT.sql`, columna `BLOQUEA`.

**Pendiente:** aplicar en TEST_JUNIO_2026 y PTM_2022_FINAL (`PENDIENTES/<schema>/ALMACEN/20261124_REFACCIONES_LIBERAR_OT_AL_RESOLVER_<schema>.sql`, con `SET SCHEMA` + `ALTER PROCEDURE`) y publicar `mantenimientos_correctivos_refactor.js`.



---

## 43. Cierre 24/11/2026 - Despliegue en PTM_2022_FINAL y validacion en produccion

**Aplicado por el usuario en `PTM_2022_FINAL` (todos los paquetes del dia):**
- `APLICADOS/PTM_2022_FINAL/PAROS/20261124_PAROS_FILTROS_Y_DURACION_TECNICO_PTM_2022_FINAL.sql` (filtro Proceso en correctivos + solo lineas de produccion + duracion con horas del tecnico).
- `APLICADOS/PTM_2022_FINAL/PAROS/20261124_PAROS_LINEA_SERVICIOS_P2_NO_PRODUCCION_PTM_2022_FINAL.sql` (catalogo: `SERVICIOS` de planta 2 a `PRODUCCION = 0`).
- `APLICADOS/PTM_2022_FINAL/ALMACEN/20261124_REFACCIONES_LIBERAR_OT_AL_RESOLVER_PTM_2022_FINAL.sql` (5 SP).
- `APLICADOS/PTM_2022_FINAL/ALMACEN/20261124_REFACCIONES_BARRIDO_OT_EN_ESPERA_PTM_2022_FINAL.sql` (barrido: libero `OTMC-072`).
- `APLICADOS/PTM_2022_FINAL/PREVENTIVOS/20261124_PREVENTIVOS_BITACORA_FECHA_EJECUCION_PTM_2022_FINAL.sql`.
- JS publicados desde `SCRIPTJS_MIGRACION_RAPIDA/PTM_2022_FINAL/` (4 de produccion + correctivos + preventivos).

**Validacion en produccion (solo consulta):**
- Planta 1 (`adminmantenimiento@ptmexico.com`): Proceso PVC 66 / PEAD CORR 4 / PEAD LISO 7 = 77, **0 lineas no productivas**.
- Planta 2 (`lunatc@ptmexico.com`): 33 filas (32 PVC + 1 INY) y **0 de `SERVICIOS`** (antes 42 con 9).
- Exportacion a Excel: identica al grid (77 filas, 68 con duracion, 9 "En curso", suma 136.5 h, min 0.04, max 42.99).
- 3 duraciones altas (`COR-15` 42.99, `COR-10` 24.62, `COR-35` 21.91) son **captura del tecnico**, no formula.
- `OTMC-028` (DBADMIN) y `OTMC-072` (PTM) regresan a Liberado.

**Regla actualizada:** las cuentas de prueba **si** se pueden usar en produccion **solo en modo consulta** (documentado en `AGENTS.md` y §0 de este archivo).

**Commits locales (sin push, lo sube el usuario):**
- `2e40455` feat(refacciones): la OT regresa a Liberado cuando ya no quedan refacciones pendientes.
- `b94b537` feat(paros): filtro de proceso en correctivos, solo lineas de produccion y duracion del tecnico.
- `4cb0cc1` docs: ajustes de paros, refacciones y regla de cuentas de prueba en produccion.

**Pendiente:** `TEST_JUNIO_2026` (5 scripts en `PENDIENTES/TEST_JUNIO_2026/` + los JS de `SCRIPTJS_MIGRACION_RAPIDA/TEST_JUNIO_2026/`). Opcional: borrar `PdxMTTOLineasxPlanta_BAK_20261124` en PTM.

---

## 44. Sesion 24/11/2026 - Correctivos por fecha del tecnico + saneamiento legacy de bitacoras (noviembre)
**Reporte del usuario:** en el portal de produccion la fila del 06/11 traia `OTMP-157`, `OTMP-160`, `OTMP-161`, `OTMP-162` y `OTMP-163`, pero el tecnico cerro la 157 el **11/11** (apertura 06/11 11:07, fin del tecnico 11/11 20:40, cierre del sistema 20/11). La regla nueva ya no los vuelve a poner ahi, pero **lo ya sincronizado no se mueve solo**: `SpPdxMTTOObtenerMantenimientosPorRango` excluye las OT ya sincronizadas, asi que una OT en el dia equivocado nunca reaparece en el dia correcto.

**Decisiones del usuario:**
1. Los correctivos tambien se van al dia de **HORA_FIN del tecnico** (antes usaban `FechaCreacion`).
2. Quitar de la bitacora las OT **sin firmas completas** (preventivos 3, correctivos 2).
3. Alcance del saneamiento: **solo noviembre 2026**.

### A. Cambios de codigo (vigentes de aqui en adelante)

- **4 JS de produccion** (`produccion_pvc/peadliso/iny/corrugado_refactor.js`):
  - `agruparCorrectivos`: fecha de la fila = `item.HoraFin || item.FechaCreacion`.
  - `traerCorrectivosCerrados`: descarta las OTMC cuya fecha de fila cae fuera del rango consultado (mismo criterio que preventivos).
  - `parsearFechaCorrectivo`: ahora acepta ISO (`YYYY-MM-DDTHH24:MI:SS`, que es como el SP manda `HORA_INICIO`/`HORA_FIN`) ademas de `DD/MM/YYYY`. Sin esto el filtro nuevo tiraba todas las OT.
- **SP `SpPdxMTTOObtenerMantenimientosCorrectivos`** (`APLICADOS/DBADMIN/CORRECTIVOS/20261124_CORRECTIVOS_BITACORA_FECHA_TECNICO_DBADMIN.sql`): el rango ahora es `(FECHA_CREACION en rango) OR (P_LINEA_PROD IS NOT NULL AND CAST(OT.HORA_FIN AS DATE) BETWEEN rango)`. El listado de Correctivos manda `P_LINEA_PROD = NULL` y no cambia.
- Build Debug OK; `node --check` OK en los 4 JS; copiados a `SCRIPTJS_MIGRACION_RAPIDA/{PTM_2022_FINAL,TEST_JUNIO_2026}/`.

### B. Diagnostico (solo lectura)

`SQL_MIGRACION/VERIFICACION/20261124_DIAG_BITACORAS_LEGACY_PTM_2022_FINAL.sql` (16 sentencias, probadas). Por proceso lista: OTMP/OTMC distintas, cuantas tienen fecha distinta a `HORA_FIN`, cuantas sin `HORA_FIN`, cuantas sin firmas completas y el detalle con `ID_FILA_DESTINO` (si no es NULL, hay que fusionar). Se corre en PTM (el usuario `DBADMIN` no tiene acceso a ese esquema desde la conexion de desarrollo).

### C. Saneamiento

`SQL_MIGRACION/APLICADOS/DBADMIN/PRODUCCION/20261124_SANEO_BITACORAS_FECHA_TECNICO_NOV_DBADMIN.sql` (4 bloques: PVC, PEAD LISO, CORRUGADO, INY). Por proceso:
1. Respaldo del mes en `TMP_BAK_SANEO_<PROCESO>_20261124`.
2. `TMP_SANEO_<PROCESO>_MAP_20261124`: una fila por OT con `FECHA_ORIGEN`, `FECHA_DESTINO` (= `CAST(HORA_FIN AS DATE)`, o la original si no hay hora fin o cae fuera de noviembre), `HORAS` (preventivos: `DURACION_HRS`; correctivos: minutos redondeados de inicio/fin del tecnico igual que `GlobalUtil.calcularDiferenciaHoras`) e `INCLUIR` (firmas completas; en correctivos ademas `MAQUINA_DETENIDA = 1`).
3. Crea la fila destino si no existe (`M|PLANTA|YYYYMMDD|LINEA`, `HORAS_PROGRAMADAS` vacia, `USUARIO = 'SANEAMIENTO'`).
4. Recalcula `OTMP`/`OTMC` (set canonico por fecha + linea), horas (`MANTENIMIENTO_PREVENTIVO`/`PREVENTIVO`, correctivos y herramentales) y los KPI del portal (TD, TP, KgNetos, KgPorTD, Rendimiento, Disponibilidad, OEE, EficienciaOperativa) con las formulas de cada proceso.
5. Borra la fila **solo** si queda sin OT, sin paro, sin horas programadas, sin produccion y sin comentarios.
6. Al final: consulta `REVISAR` (filas no tocadas), conteo de OT movidas/quitadas y resumen antes/despues por proceso.

**Blindaje:** solo `ESTATUS = 'A'` de noviembre; solo filas manuales (`ID_PRODUCTO_TERMINADO` nulo); si una fila trae un numero de OT que no existe en el catalogo o hay **dos filas manuales** para el mismo dia/linea, la fila **no se toca** y sale en `REVISAR`; re-ejecutable (segunda corrida: 0 movimientos, 0 borrados); la clave se calcula con `INSERT ... WHERE NOT EXISTS` por clave y por fecha+linea+planta.

**Pruebas (DBADMIN, datos sembrados y borrados al terminar):**
- Caso real: fila 06/11 con `OTMP-157/160/161/162/163` -> 157/160/161/162 quitadas (solo firma del tecnico) y 163 movida al 11/11; fila 11/11 con `OTMC-017` y `MP 3.83 / MTTO 1.80` (TD 4.17, TP 2.37, KgNetos 443.04, Rend 88.61, Disp 56.83, OEE 47.84, Eficiencia 47.96).
- `OTMC-026` (sin supervisor) quitada; fila que quedaba vacia y con `HORAS_PROGRAMADAS = 0` borrada; fila con produccion capturada se conserva.
- `OTMC-001` (fin 04/11) creo la fila nueva del 04/11 con sus 0.80 h.
- Duplicado de `OTMC-017` en dos filas: se queda en una sola, sin duplicar horas (la suma de llegada se ignora si la fila ya tenia la OT).
- OT inexistente (`OTMP-999`) y fila duplicada mismo dia/linea: se detectan y **no** se tocan.
- Regresion: la fila real del 05/11 (`LINEA 15 PVC`, 7 OTMP, MP 30.17) quedo **identica** (la suma de `DURACION_HRS` reproduce el valor guardado).
- Los 4 procesos con el mismo set: MP 99 -> 3.83, correctivos -> 2.60 (1.80 + 0.80), filas 4 (una borrada, una creada).

**Prueba en portal (DBADMIN, `Produccion_pvc`, adminmantenimiento):**
- Se movio temporalmente `OTMC-017` (`MAQUINA_DETENIDA=1`, 2 firmas) a `HORA_FIN = 12/11 10:00`.
- Rango **11/11-12/11**: la OT aparece en la fila **12/11** de `LÍNEA 16 PVC` (`Mantenimiento Correctivo: OTMC-017`) y `OTMP-163` en la del 11/11.
- Rango **11/11 solo**: solo `OTMP-163` (el front descarta la OTMC-017 aunque el SP la traiga por `FECHA_CREACION`).
- Revertido a `11/11 08:45`: la OT regresa a la fila del 11/11.
- Unico error de consola: WebSocket de SignalR (preexistente, cae a long polling).

### D. Validacion en produccion (24-25/11/2026, solo lectura)

Saneo **corrido por el usuario en `PTM_2022_FINAL`** (`20261124_SANEO_..._PTM_2022_FINAL.sql`). Resultados del propio script:

- `REVISAR`: vacio.
- PVC: **31 movidas / 0 quitadas**; CORRUGADO **1 quitada** (`OTMP-011`, solo firma del tecnico); PEAD/INY 0.
- PVC `MP` 667.34 -> **667.34** (nada perdido). Filas 810 -> **811** (4 nuevas `SANEAMIENTO`: 894 06/11 L6, 895 05/11 L7 p2, 896 06/11 L7 p2, 897 06/11 L8 p2; menos 3 borradas: 654, 236, 395).
- Correctivos PVC: 5 filas con +/-2 min (`298` 1.29->1.30, `235` 1.79->1.80, `856` 2.20->2.18, `859` 0.33->0.31, `874` 2.02->2.00). Causa: el administrador edito Hora Inicio/Fin despues de sincronizar y la bitacora no se habia actualizado; el saneo las alinea con la ventana del tecnico (neto -0.04 h).
- CORRUGADO `MP` 109.14 -> 0: la fila del 02/11 tenia `OTMP-011` (6.42 h) **acumulada 17 veces** (6.42 x 17 = 109.14). Mismo patron de acumulamiento del front que se debe revisar en meses anteriores.
- Fila `61` (04/11 L6) **no se borro**: tiene `PRODUCTO = 2A25160` y `TURNO = 2` con todo lo demas en 0. Regla conservadora: no se borra una fila con captura de producto.

**Validacion en el portal (`:8083`, solo consulta):**

| Planta | Filtro | Resultado |
|---|---|---|
| 1 (`adminmantenimiento`) | L6 PVC 04-06/11 | 04/11 producto turno 1 y 2 con MP 0; **06/11 manual MP 52.33** (OTMP-070) |
| 1 | L16 PVC 05-12/11 | **no existe fila del 06/11**; 11/11 manual MP **137.54**; 12/11 manual MP **32.00** (OTMP-160) |
| 2 (`lunatc`) | L7 PVC 04-06/11 | 04/11 solo producto turno 2 MP 0 (la 654 se borro); **05/11 MP 75.50**; **06/11 MP 10.02** (OTMP-124) |
| 2 | L8 PVC 05-06/11 | **06/11 MP 81.20** (OTMP-144 a 152) |
| 2 | L9 PVC 05/11 | tooltip `OTMP-112...118` (fila no tocada) |

Observacion de UI (preexistente, no del saneo): en el render de la columna `Mes` el marcador es **excluyente** — si la fila trae `OTMC` se pinta como correctivo y **el tooltip del preventivo no se muestra** (por eso el 11/11 L16 solo muestra `OTMC-017` aunque tenga 7 OTMP). En filas con solo OTMP el tooltip si sale completo.

### E. Tooltip mixto en bitacoras (4 procesos, 25/11/2026)

**Solicitud del usuario:** en una fila con preventivos y correctivos a la vez se debe ver la lista de ambos.

**Causa:** `formatearDatos` asigna `_origen`/`_marcador` con prioridad (`OTMC` > `OTMP` > producto > paro) y el render de la columna `Mes` pintaba **un solo** icono con **un solo** tooltip, por lo que el de menor prioridad se perdia.

**Cambio (solo JS, `produccion_pvc/peadliso/iny/corrugado_refactor.js`):** el render ahora arma una lista de marcas a partir del contenido real de la fila:
- `OTMC` -> 🔧 `Mantenimiento Correctivo: ...`
- `OTMP` -> 🛠️ `Mantenimiento Preventivo: ...`
- `ID_PARO` (ademas de OT) -> 🚫 `Paros Manuales: ...`
- sin OT: se conserva el comportamiento anterior (📦 `Producto Terminado` o 🚫 paro manual).

Los emojis se declaran con escapes unicode (`\u{1F6E0}\uFE0F`, `\u{1F527}`, `\u{1F4E6}`, `\u{1F6AB}`) para no depender del encoding del archivo. `node --check` OK en los 4 y build 0 errores.

**Prueba (DBADMIN, portal):** fila sembrada con `OTMP-101` + `OTMC-017` -> el HTML del render trae los dos `<span>` con sus tooltips ("Mantenimiento Correctivo: OTMC-017" y "Mantenimiento Preventivo: OTMP-101"). Fila con solo `OTMP` -> un solo icono con la lista completa (7 ordenes). Dato de prueba borrado al terminar.

### F. Limpieza de filas SIN_ORIGEN (`X|`) - DESCARTADA

El usuario decidio **conservarlas**: son filas manuales que los usuarios agregaron desde el portal (aunque esten vacias), no basura del backfill. No se aplica ninguna limpieza. Los scripts quedaron en `SQL_MIGRACION/OBSOLETO/20261124_LIMPIEZA_FILAS_SIN_ORIGEN_*.sql` con la nota de "no aplicar" (solo sirve la consulta de diagnostico). Efecto colateral aceptado: en 21/11 planta 2 quedan dos filas manuales del mismo dia+linea (478 `X|` vacia y 485 `M|` con datos); si alguna vez llegara una OT a ese dia/linea, el saneo la marcaria en `REVISAR` y el portal acumularia en la primera.

### G. Decisiones del usuario (25/11/2026)

- **`OTMP-011`**: no se borra ni se toca. Que no aparezca en bitacora es correcto (le faltan firmas) y **siempre debe seguir apareciendo en el listado de Preventivos**; ahi no se filtra por firmas. Solo queda como "en proceso de firmas" y no cuenta para el cumplimiento PM.
- **Acumulamiento de horas** (`6.42 x 17`): basta con que noviembre quede correcto; el historico anterior no se toca.
- **Filas `X|`**: se conservan (ver seccion F).
- **Tooltip mixto**: implementado en los 4 procesos (seccion E).




**Estado (25/11/2026): aplicado en los 3 esquemas y validado en produccion.**

- `DBADMIN`: aplicado y probado (saneo con datos sembrados).
- `PTM_2022_FINAL`: SP + 4 JS publicados; saneo corrido y validado en el portal (ver seccion D).
- `TEST_JUNIO_2026`: SP + saneo (sin OT en bitacora de noviembre, 29 filas intactas).
- Scripts movidos a `APLICADOS/<schema>/PRODUCCION/` (+ `CORRECTIVOS/`). `SCRIPTJS_MIGRACION_RAPIDA` quedo **vacio** (los JS ya estan publicados; la fuente es `MantenimientosPTM/Scripts/`).
- Bitacora actualizada en `SQL_MIGRACION/MIGRACIONES_APLICADAS.md`.

**Pendiente (opcional):**
- **Mañana (25/11/2026):** borrar las `TMP_SANEO_*_20261124` de PTM (16 tablas de trabajo). **Conservar** `TMP_BAK_SANEO_{PVC,PEAD,CORR,INY}_20261124` unas semanas mas.
- Los 5 scripts del 24/11 que estaban en `PENDIENTES/TEST_JUNIO_2026/` (PAROS x2, ALMACEN x2, PREVENTIVOS x1) **ya se aplicaron** y quedaron en `APLICADOS/TEST_JUNIO_2026/`; `PENDIENTES/` quedo vacio.

**Git (25/11/2026):** 3 commits en `david_reyes`, **pusheados** (`origin/david_reyes = f3ef0af`, verificado):
- `975b0b3` feat(bitacoras): correctivos por fecha del tecnico, tooltip mixto y saneo de noviembre.
- `2f1070b` chore(sql): deja PENDIENTES vacio y mueve a APLICADOS los scripts de TEST ya aplicados.
- `f3ef0af` docs: cierre del saneo de bitacoras de noviembre y despliegue en PTM/TEST.

**Correccion de sintaxis (misma sesion):** la primera version del saneo traia un bloque `DO BEGIN ... END;` al inicio de cada proceso para borrar las temporales de una corrida anterior. **HANA Studio no lo acepta** cuando sigue otra sentencia en el mismo archivo: manda el bloque y el siguiente `CREATE` como una sola instruccion y truena con `incorrect syntax near "CREATE": line 51 col 1`. Se quitaron los 4 bloques: ahora todo son sentencias simples terminadas en punto y coma. La limpieza para re-ejecutar quedo como bloque comentado al inicio (`DROP TABLE` de las 20 temporales). Probado de nuevo el archivo completo en DBADMIN con los mismos resultados (3 OT movidas, 6 quitadas por proceso).

---

## 45. Sesion 25/11/2026 - Metricas: MTTR/MTBF, filtro de linea y normalizacion de bitacoras

**Reportes del usuario:** (1) el MTTR/MTBF tomaba todos los tiempos correctivos, no solo las ordenes con paro; (2) al filtrar por linea en Metricas no devolvia datos salvo una linea; (3) el grid de bitacora y las metricas no cuadraban.

### A. Causas
- **MTTR/MTBF** leian la **columna** de la bitacora (`MTTO_CORRECTIVOS + HERRAMENTAL`), que recibia capturas manuales y horas de producto; el denominador solo contaba `OTMC` del JSON. En INY planta 2 habia **61 h de Herramental** capturadas a mano (12 filas, sin OT ni paro; 2 de ellas de producto terminado).
- En **INY y PEAD** la celda de Herramental era **editable** (en PVC/Corrugado no) y el mapeo de paros manuales de `MTTO CORRECTIVOS`/`HERRAMENTAL` sumaba a la bitacora.
- En la bitacora de PVC convivian **`Linea N PVC`** (historico, sin acento) y **`LÍNEA N PVC`** (catalogo). El grid filtraba por texto exacto; las metricas ya comparaban normalizado -> universos distintos.
- El front busca la fila por **nombre** de linea; con dos nombres creaba/duplicaba filas para el mismo dia/turno.

### B. Cambios
- **JS (4 modulos):** se quitaron del mapeo los paros manuales de `MTTO CORRECTIVOS`/`HERRAMENTAL`; la celda de Herramental queda `editable: false` en INY y PEAD; las 4 vistas de Produccion usan cache-busting por ticks. Publicados en `:8083`; hashes verificados contra el repo.
- **SQL PTM:**
  - `SpPdxMTTOMetricasOEE_*` (4): comparacion de `P_LINEA` normalizada (UPPER/TRIM + acentos) en la bitacora y en el cumplimiento PM.
  - Limpieza de las 61 h de Herramental manual en INY (2 pasadas; incluye producto terminado). TD/TP/KPI recalculados.
  - Catalogo: `LINEA 13/14/15 PVC` -> con acento; alta de `LÍNEA 9 INY`.
  - Normalizacion de las 4 bitacoras: `Linea N PVC` -> `LÍNEA N PVC`, `CLAVE_SYNC` actualizada, **sin borrar filas** (la fila vacia del 22/11 se conserva).
- **Archivos:** `APLICADOS/PTM_2022_FINAL/METRICAS/20261125_METRICAS_FILTRO_LINEA_NORMALIZADO_PTM_2022_FINAL.sql`, `APLICADOS/PTM_2022_FINAL/PRODUCCION/20261125_{NORMALIZAR_LINEAS_BITACORAS,CATALOGO_LINEA_9_INY,FIX_INY_HERRAMENTAL_MANUAL,FIX_INY_HERRAMENTAL_MANUAL_PROD}_PTM_2022_FINAL.sql`.
- **TEST aplicado el 2026-11-26** (ver §46); **DBADMIN no aplicado** (trial offline; scripts conservados en `OBSOLETO/DBADMIN_NO_APLICADO_20261127/`, ver §49).
- **Verificaciones:** `VERIFICACION/20261125_VERIF_*.sql` (MTTR/MTBF, filtro de linea, origen de horas, cuadre L5, estado INY, origen del T. disponible).
- **Infografia para usuarios:** `DOCUMENTOS/Infografia_MTTR_MTBF_2026-11-25.{html,png}`; el mensaje corto de WhatsApp quedo en el chat.

### C. Validacion (PTM, `:8083`)
- L1/L3/L10/L13 devuelven su tiempo disponible (antes 0 o solo las filas nuevas).
- L5: **49 registros** (2 turnos/dia), 540 h programadas, **495 h disponibles**, 0.32 h de reparacion, **1 parada** -> **MTTR 0.32 h / MTBF 494.68 h**.
- El delta 540 -> 495 son los paros programados (calentamiento 8.5, paro/arranque 17.5, arranque 13, falta materia 6 = 45).

### D. Pendientes
- ~~Aplicar normalizacion + filtro normalizado en **TEST_JUNIO_2026**~~ (hecho el 26/11, ver §46). **DBADMIN: descartado** (trial offline; ver §49).
- **Excel de Correctivos (implementado y validado en PTM):** boton **Exportar**, columna **"Paro de linea"** en el grid (badge rojo/gris) y export con el mismo estilo de Preventivos (iconos, encabezado degradado, filas alternadas y badge de color en Paro). 17 columnas (desde el 27/11 incluye **"Scrap real"**): orden, equipo, proceso, linea, clasificacion, estatus, fecha solicitud, hora inicio/fin y duracion **del tecnico**, paro, scrap, firmas, solicitante, actividad y texto. **N/A** si el tecnico aun no cierra; la duracion se calcula de las horas si `DURACION_HRS` viene vacia (OTMC-072 = 1.55 h). Validado en `:8083`: archivo `PK` de ~17 KB, iconos en encabezados, Paro **Sí** `FFDC3545` / **No** `FF6C757D`.
- **Horas del tecnico:** el listado de Correctivos usa `HORA_INICIO`/`HORA_FIN`/`DURACION_HRS`; Preventivos ya lo hacia y se homologo el **N/A**. La vista de Preventivos ya quedo publicada en TEST/PTM con los titulos "Hora Inicio/Fin" (ver §46).
- **Bandejas de publicacion:** `SCRIPTJS_MIGRACION_RAPIDA/<schema>/` (JS), `VIEWS_MIGRACION_RAPIDA/<schema>/` (vistas `.cshtml`) y `CSS_MIGRACION_RAPIDA/<schema>/` (CSS), locales (`.gitignore`). Copiados: los 2 JS del Excel en PTM/TEST/DBADMIN; `MantenimientoCorrectivo.cshtml` y `MantenimientoPreventivo.cshtml` en los 3; las 4 vistas de Produccion en TEST/DBADMIN (PTM ya publicadas). La bandeja PTM se recreo con los JS del Excel; los 4 de Produccion ya estan publicados.
- Borrar en PTM `TMP_NORM_*`, `TMP_NORM_*_SKIP` y `TMP_CAT_L13_20261125`; conservar `TMP_BAK_NORM_*` unas semanas.
- Commit local en `david_reyes`; **push solo con autorizacion del usuario**.

---

## 46. Sesion 26/11/2026 - Publicacion en TEST_JUNIO_2026 y sugerencia de unificacion de la bitacora

### A. Aplicado y publicado en TEST_JUNIO_2026 (por el usuario)

- **SQL:** los 4 scripts del paquete del 25/11 (`METRICAS/20261125_METRICAS_FILTRO_LINEA_NORMALIZADO_*`, `PRODUCCION/20261125_{CATALOGO_LINEA_9_INY,NORMALIZAR_LINEAS_BITACORAS,FIX_INY_HERRAMENTAL_MANUAL}_*`). Movidos a `APLICADOS/TEST_JUNIO_2026/{METRICAS,PRODUCCION}/`.
- **JS:** los 6 de `SCRIPTJS_MIGRACION_RAPIDA/TEST_JUNIO_2026/` (correctivos, preventivos y los 4 de Produccion).
- **Vistas:** `MantenimientoCorrectivo.cshtml`, `MantenimientoPreventivo.cshtml` y las 4 de Produccion.

### B. Verificacion en `:8081` (solo lectura, sin guardar)

- **6/6 JS identicos byte a byte al repo** (SHA256 servido = repo): correctivos, preventivos, pvc, peadliso, iny, corrugado.
- Las 4 vistas de Produccion sirven los JS con **cache-busting por ticks** (`?v=639312...`); las 6 vistas de la bandeja coinciden con el repo.
- **Correctivos:** boton **Exportar** y columna **"Paro de linea"** presentes.
- **Preventivos:** encabezados **"Hora Inicio" / "Hora Fin"** (ya no "Hora Apertura/Cierre").
- **Bitacora PVC de noviembre:** todas las lineas con acento (`LÍNEA N PVC`), ninguna `Linea N PVC`.
- **Catalogo:** `LÍNEA 13/14/15 PVC` con acento.
- **No verificable con datos en TEST:** filtro normalizado de Metricas (TEST no tiene `HORAS_PROGRAMADAS` en noviembre: TD 0 y MTBF N/A), `LÍNEA 9 INY` (el modulo INY no expone filtro de linea y no hay filas INY en noviembre) y limpieza de Herramental manual en INY (0 filas). Ya validados en PTM el 25/11.

### C. DBADMIN bloqueado

- El trial de HANA Cloud responde 200 en `cockpit.hanatrial.ondemand.com` y `accounts.sap.com`, y SAP for Me reporta operativo, pero el login muestra **"SAP BTP Trial (Our trial environment is temporarily offline)"** y "no tiene autorizacion para acceder". Es del lado de SAP; no es la cuenta ni la contrasena.
- Los 4 scripts de DBADMIN **no se aplicaron**; el 27/11 se movieron a `OBSOLETO/DBADMIN_NO_APLICADO_20261127/` (con README y orden de ejecucion) y `PENDIENTES/` quedo sin scripts. DBADMIN es desarrollo y ya no se usa; TEST y PTM no dependen de el.
- La publicacion en TEST y PTM es HANA on-premise, no depende del trial.

### D. Sugerencia pendiente (nuestra, no aprobada): unificar la bitacora por fecha + linea

- **Origen:** validacion de solo lectura en `:8083` del modulo Paros contra la bitacora de tiempos muertos.
- **Hallazgo:** los paros manuales no se suman a TIEMPO NO DISPONIBLE (TND). Las columnas TND se capturan a mano en la fila producto/turno, que es la unica que trae `HORAS_PROGRAMADAS`. Paros, preventivos y correctivos se agrupan en una fila por fecha + linea, sin producto, asi que sus horas no reducen TD ni MTBF. En noviembre (planta 1, PVC) solo habia 2 filas con paro (`PAR-2` MTTO CORRECTIVOS, 0.30 h) y 14 filas con `CAMBIO MOLDE (HR)`/`CALENTAMIENTO (HR)` sin paro (captura manual).
- **Sugerencia:** unificar producto, preventivos, correctivos y paros en **una sola fila por fecha + linea**. Implicaria una sola fuente de horas programadas por linea/dia, TND alimentado por los paros (sin captura manual) y recalculo de TD/MTBF. Tambien resolveria la duplicidad de nombres de linea y el acumulamiento de horas.
- **Decision:** la toma el usuario de Produccion. **No se implementa nada** hasta que la apruebe; por ahora el llenado de TND sigue manual y las columnas siguen editables.
- Se le compartio la infografia `DOCUMENTOS/Infografia_MTTR_MTBF_2026-11-25.png` para explicar las formulas.

### E. Estado de Git (26/11/2026)

- Movimiento de los 4 scripts de TEST + actualizacion de `MIGRACIONES_APLICADAS.md` y `PENDIENTES/README.md`: **sin commitear**.
- Sin push. Las 2 propuestas de `DOCUMENTOS/` (requisiciones por niveles y solicitud de material sin OT) siguen sin commitear, y el PNG de la infografia aparece renombrado en el arbol de trabajo (revisar antes de commitear).

---

## 47. Sesion 27/11/2026 - Correctivos: Scrap en el Excel y backfill de HORA_INICIO

### A. Reporte del usuario

Bajo el reporte de Correctivos y (1) no aparecia el **Scrap**, (2) algunas OT **cerradas** mostraban **"Hora inicio (tecnico) = N/A"**.

### B. Scrap

- El SP `SpPdxMTTOObtenerMantenimientosCorrectivos` ya devolvia `SCRAP` y el grid lo traia en el dato (109 de 130 filas con valor en planta 1); el **Excel** tenia 16 columnas y nunca lo incluyo.
- Se agrego la columna **"Scrap real"** (posicion 12, numerica con 2 decimales) en `mantenimientos_correctivos_refactor.js`; merges del titulo, totales y pie ajustados a 17 columnas.
- Publicado por el usuario en `:8081` y `:8083`; verificado por hash (identico al repo) y validado en TEST generando el Excel real: 17 columnas, valores 0 / 100 / 12 y badge de Paro intacto.

### C. HORA_INICIO nula

- **46 OT** con `HORA_INICIO` NULL y `HORA_FIN` capturada: **42 cerradas** con las 2 firmas y **4 en proceso de firmas**. Todas de **planta 1**, creadas entre el **07 y el 20/11/2026** (ventana del defecto que guardaba el inicio en NULL, corregido el 20/11).
- **Planta 2: 0 casos** (67 correctivos, 50 cerrados, todos con inicio). La cuenta `lunatc@ptmexico.com` se uso solo para consulta.
- **Reconstruccion:** `HORA_INICIO = HORA_FIN - DURACION_HRS`. La duracion se calculo en el portal con la ventana del tecnico (`DuracionHrs` es de solo lectura) y el defecto solo perdio la columna de inicio. Evidencia: en 40 de 42 el inicio reconstruido coincide con la apertura (0.1-0.9 min); en `OTMC-007` y `OTMC-008` difiere 37 y 40 min, lo que prueba que la duracion salio del inicio real.
- **Script:** `APLICADOS/PTM_2022_FINAL/PRODUCCION/CORRECTIVOS/20261127_CORRECTIVOS_BACKFILL_HORA_INICIO_PTM_2022_FINAL.sql` (respaldo `TMP_BAK_HORA_INICIO_20261127`, verificacion y rollback incluidos). Ejecutado por el usuario en el Studio: **44 filas** actualizadas.
- **Validacion (`:8083`, planta 1):** cerradas sin inicio **42 -> 0**; filas con fin y sin inicio **46 -> 0**; en el Excel los "N/A" de hora inicio bajaron de **65 a 20** (solo las OT que siguen en captura).
- **Casos especiales:** `OTMC-081` (17:29-17:51 = 0.37 h) y `OTMC-079` (09:45-17:27 = 7.70 h) los corrigio el usuario en el portal. `OTMC-074` estaba cerrada con 2 firmas (bloqueada) y sin duracion: se corrigio con `APLICADOS/PTM_2022_FINAL/PRODUCCION/CORRECTIVOS/20261127_CORRECTIVOS_FIX_OTMC-074_PTM_2022_FINAL.sql` usando la **hora de apertura** (12:33) y 13 min = **0.22 h**. Ojo: la caratula muestra la apertura como "hora inicio tecnico" cuando el dato viene vacio (JS linea 2155), por eso parecia tener inicio.
- **Hallazgo aparte:** `OTMC-079` tenia la ventana invertida (17:27 / 09:45); ya quedo corregida.

### D. Estado

- **PTM:** backfill aplicado (44 filas) + `OTMC-074`; **sin pendientes**. **TEST:** script equivalente listo en `APLICADOS/TEST_JUNIO_2026/PRODUCCION/CORRECTIVOS/`, pendiente de ejecutar (hay al menos `OTMC-011`; no critico). **DBADMIN:** descartado (trial offline, ver §49).
- **Sin cambios de codigo pendientes** por este tema; solo el commit de los scripts y la documentacion.

---

## 48. Sesion 27/11/2026 - Bitacoras: Descargar y Enviar respetan los filtros

### A. Reporte del usuario

Un supervisor de planta 2 puso el mes completo (01-27/11) en la bitacora de PVC y el Excel/reporte solo traia el dia de hoy. Se pidio validar los 4 procesos.

### B. Causa

- Cambiar las fechas solo actualiza el titulo (`#mesActual`); la consulta se dispara hasta pulsar **Buscar** (a proposito: "no se consulta automaticamente").
- `Descargar` y `Enviar` arman el Excel con **lo que esta cargado en el grid** (`ExcelExporterBase(this.gridApi, ...)`), no reconsultan.
- Resultado: el titulo decia "Del 01 al 27" pero el archivo llevaba las filas del dia. Reproducido en `:8083`: con 826 filas cargadas (01-27) se cambio el filtro a 20-27 sin Buscar; el titulo dijo 20-27 y el Excel trajo las 826 filas del 01-27.

### C. Correccion (4 procesos)

- `Global.js` (`GestionProduccionBase`): `leerFiltrosBitacora()` (fechas, linea, turno, producto y check NWSCALE), `guardarFiltrosAplicados()` y `asegurarFiltrosAplicados()`.
- Los 4 `produccion_*_refactor.js` guardan el snapshot al iniciar `consultarDatos()` y llaman `await this.asegurarFiltrosAplicados()` en `exportarExcel()` y en `enviarExcelPorCorreo()`. Si los filtros cambiaron desde la ultima busqueda, se reconsulta antes de generar el archivo.
- `node --check` OK en los 5 archivos. Copiados a `SCRIPTJS_MIGRACION_RAPIDA/<schema>/` y publicados por el usuario en `:8081` y `:8083` (hash identico al repo en los 5).

### D. Prueba funcional

- **TEST `:8081` (PVC):** carga inicial 14 filas (27/11); se cambiaron las fechas a 01-27 **sin pulsar Buscar** y se pulso **Descargar**: el grid se refresco a **83 filas / 25 dias** y el Excel trajo esas **83 filas del 01 al 27**.
- **Produccion `:8083` (PVC planta 2, solo consulta):** carga inicial **22 filas** (27/11); se cambio a 01-27 sin Buscar y al pulsar **Descargar** el grid se refresco a **826 filas / 27 dias** y el Excel trajo **825 filas con fecha** (01-27). Los totales del archivo coinciden con la suma de esas filas (TR 700,905; Neta 4,404,021.115; Scrap 247,468).
- **PEAD en TEST** no tiene datos de noviembre, asi que no se pudo comparar volumen; el codigo es el mismo (clase base).

### E. Solo registros guardados

- El reporte/Excel se arma con el grid, pero ahora **solo exporta filas que ya existen en la base**: se excluyen las que traen `_esNuevo = true` o id `TMP_` (producto terminado pendiente de NWSCALE, paros/OT sin guardar y capturas manuales).
- La fila de **totales se recalcula** con las filas exportadas (callback `calcularTotalesParaFilas` en cada modulo, que reutiliza `obtenerTotalesGrid`), para que no quede un total que incluya filas que no salieron.
- Aplica tanto a **Descargar** como a **Enviar por correo**.
- **Validado en produccion (`:8083`, planta 2):** se copio una fila en memoria (TMP, sin guardar; TR 5,935 / Neta 174,478.088 / Scrap 3,190). El grid movio sus totales a 706,840 / 4,578,499.203 / 250,658, pero el Excel conservo **825 filas** y totales **700,905 / 4,404,021.115 / 247,468**: la fila sin guardar no salio ni en el detalle ni en los totales.

### F. Correo validado

- **Enviar por correo probado en TEST (`:8081`) y en produccion (`:8083`)** a `pdxdesarrollo@gmail.com`; el usuario confirmo la recepcion. En ambos casos se cambio el rango a 01-27 sin pulsar Buscar: el candado reconsulto (15 -> 84 filas en TEST, 16 -> 275 en PTM) y el correo salio con el Excel del rango completo.
- Opcional: replicar el candado de filtros/guardado en Correctivos y Preventivos (su export tambien depende de haber pulsado Buscar).

---

## 49. Cierre 27/11/2026 - Limpieza de pendientes, codegraph y git

### A. Scripts pendientes

- `SQL_MIGRACION/PENDIENTES/` quedo **sin scripts** (solo su `README.md`).
- Los 4 scripts de **DBADMIN** del paquete del 25/11 (metricas normalizado, catalogo `LÍNEA 9 INY`, normalizacion de bitacoras y fix de herramental INY) **nunca se aplicaron** (trial offline) y se movieron a `OBSOLETO/DBADMIN_NO_APLICADO_20261127/` con un README que explica como retomarlos. No afecta a TEST ni a produccion.
- El respaldo de correctivos de **TEST** (`APLICADOS/TEST_JUNIO_2026/PRODUCCION/CORRECTIVOS/20261127_CORRECTIVOS_BACKFILL_HORA_INICIO_TEST_JUNIO_2026.sql`) sigue ahi, **sin ejecutar**; solo TEST, no critico.

### B. Documentacion

- `PENDIENTES/README.md`, `MIGRACIONES_APLICADAS.md` y este contexto actualizados con el estado final (sin pendientes de SQL en TEST/PTM; DBADMIN descartado).
- `AGENTS.md`: nueva regla de bitacoras sobre Descargar/Enviar (filtros + solo registros guardados).

### C. CodeGraph

- Indice actualizado al 27/11/2026 con los cambios de codigo del dia (verificacion con `codegraph status`).

### D. Git

- Commits locales en `david_reyes` (sin push; lo sube el usuario):
  - `03f946d` feat(correctivos): Scrap real en el Excel y backfill de HORA_INICIO en PTM.
  - `89e068a` chore(correctivos): cierra el caso de OTMC-074.
  - `4b45f47` feat(bitacoras): export y correo respetan filtros y solo incluyen lo guardado.
  - El cierre de esta sesion (limpieza de PENDIENTES + docs + codegraph).

### E. Pendientes reales (sin urgencia)

- Borrar respaldos viejos en PTM: `TMP_SANEO_*` se pueden ir; conservar `TMP_BAK_*` unas semanas mas (incluye `TMP_BAK_HORA_INICIO_20261127` y `TMP_BAK_OTMC074_20261127`).
- Opcional: correr el backfill de correctivos en TEST.
- Sin push hasta que el usuario lo autorice.

---

## 50. Sesion 01/12/2026 - Cumplimiento PM por periodo y aviso de OT atrasada

### A. Reporte

En planta 2, el listado de Preventivos de noviembre mostraba todas las OT cerradas, pero las Metricas decian que faltaban 4. El caso concreto era `OTMP-168` (Molde Inyeccion Yee 1): periodo **enero 2026**, abierta el **11/11/2026**, sin reprogramar, estatus 2 y sin firmas.

### B. Causa

Dos criterios distintos:
- **Listado de Preventivos:** posiciona cada ocurrencia por `FECHA_INICIO_FINAL` = fechas reales si esta reprogramada, o el **periodo** calculado si no. Por eso `OTMP-168` seguia apareciendo en enero.
- **Metricas:** el cumplimiento PM filtraba por **`HORA_APERTURA`**. Por eso la contaba en noviembre.

### C. Cambios

- **Metrica (4 SP, TEST y PTM):** `CUMPLIMIENTO_PM_FILTRADO` ahora usa `MP."FECHA_INICIO_PERIODO"` en lugar de `HORA_APERTURA`. Las **reprogramadas cuentan en su periodo original**. Scripts en `APLICADOS/{TEST_JUNIO_2026,PTM_2022_FINAL}/METRICAS/20261201_METRICAS_CUMPLIMIENTO_PM_POR_PERIODO_*.sql` (solo `ALTER PROCEDURE`). Aplicados por el usuario el 01/12.
- **Aviso en el listado (JS):** badge **"Atrasada"** en la columna Fecha Referencia para OT sin fechas reales cuya apertura es posterior al fin de su periodo. Tooltip: "OT generada el 11/11/2026 para el periodo de enero 2026, sin reprogramar". Es derivado (sin cambios de tabla) y desaparece al reprogramar.
- **Generacion:** no se pide reprogramacion; la marca es automatica (derivada). El umbral es **periodo ya vencido**.

### D. Validacion en produccion (`:8083`, solo lectura)

- **P2 noviembre:** **32/32 = 100%** (con el criterio anterior 43/45).
- **P2 enero:** **0/1** (`OTMP-168`), que es donde le corresponde.
- **Listado:** `OTMP-168` muestra el badge **"Atrasada"** con el tooltip correcto (unica fila marcada en el listado anual).
- **P1 noviembre:** 47/101 (46.53%). El listado muestra 114 con OT; los 13 de diferencia son OT reprogramadas de octubre con fechas reales en noviembre y, por decision, cuentan en su periodo original.
- El JS servido en `:8081` y `:8083` coincide con el repo.

### E. Estado

- **TEST y PTM:** SQL aplicados y JS publicado en ambos.
- **Documentacion:** `AGENTS.md` (§ Cumplimiento PM y OT atrasada), `MIGRACIONES_APLICADAS.md` y este contexto.
- **Bandejas:** `SCRIPTJS_MIGRACION_RAPIDA/{TEST_JUNIO_2026,PTM_2022_FINAL}` quedaron **solo con `mantenimientos_preventivos_refactor.js`** (lo unico ajustado hoy); `VIEWS_MIGRACION_RAPIDA/{TEST_JUNIO_2026,PTM_2022_FINAL}` quedaron **vacias**. La bandeja DBADMIN no se toco (schema descartado).
- **Sin push** hasta que el usuario lo autorice.





---

## 51. Sesion 01/12/2026 - Refacciones: "No surtir" en lugar de "Eliminar"

### A. Requerimiento

En **Almacen -> Solicitud de Refacciones** una refaccion pendiente se marcaba eliminando la solicitud (`ELIMINADA`), lo que borraba el rastro para reportes. Se pidio cambiarlo por **"No surtir"**: la solicitud se conserva con estatus `NO SURTIDO`, deja de bloquear la OT y esta queda en **Liberado (2)**. Debe existir accion por fila y **masiva**, con confirmacion (sin campo de motivo), visible solo para almacen y administrador de mantenimiento, permitida **con surtido parcial** y deshabilitada cuando la refaccion ya esta completamente surtida/devuelta/cancelada.

### B. Cambios aplicados

- **BD (5 SP, solo `ALTER PROCEDURE`):** `NO SURTIDO` se agrego a las listas de estatus que no bloquean en `SpPdxMTTOGetBalanceOT`, `SpPdxMTTOActualizarSolicitudRefaccion`, `SpPdxMTTOUpdateEstatusSolicitud`, `SpPdxMTTOActualizaMC` y `SpPdxMTTOActualizaMP`. `ELIMINADA` se conserva.
- **SP de la solicitud:** `SpPdxMTTOActualizarSolicitudRefaccion` ya liberaba la OT (`ESTATUS = 2` desde 3) cuando `V_BLOQUEAN = 0`; ahora devuelve `ESTATUS_OT = 'LIBERADA'` (antes `'COMPLETADA'`) y `'PENDIENTE'` si aun bloquea.
- **JS `solicitud_refacciones_refactor.js`:** se elimino `.btn-del-ref`; se agrego `.btn-no-surtir` por fila, boton **"No surtir seleccionadas"** en el modal de salida y modal de confirmacion propio (`#modalConfirmarNoSurtir`, icono de prohibido, sin leyenda de eliminar). `esCancelada`/`esCanceladaCheck` incluyen `NO SURTIDO` y el estatus se muestra como **"No surtido"**.
- **Vista `SolicitudRefacciones.cshtml`:** boton masivo y modal de confirmacion.
- **JS de correctivos y preventivos:** badge **"No surtido por almacén"** en el modal "Refacciones de la Orden de Trabajo".
- **Controller `AlmacenController.ActualizarRefaccionOT`:** se quito la segunda actualizacion de la OT (redundante). Ese bloque llamaba `SpPdxMTTOActualizaMC` con 4 parametros cuando el SP recibe 3 (`P_ID_MANTENIMIENTO`, `P_ESTATUS`, `P_USUARIO_ACTUALIZA`), y fallaba con `wrong number or types of parameters: too many arguments`; el SP de la solicitud ya deja la OT en 2. Se conserva el aviso SignalR a los demas roles. **Requiere publicar el DLL** (el JS/vista no bastan para ese arreglo).

### C. Diagnostico del error "too many arguments"

El primer guardado si grababa (la solicitud 133 de `OTMC-010` quedo `NO SURTIDO` y la OT paso a 2), pero la respuesta era ERROR porque despues fallaba la actualizacion redundante de la OT. Se confirmo en el portal: `OTMC-010` = Liberado. La firma de `SpPdxMTTOActualizarSolicitudRefaccion` siempre estuvo bien (6 enviados por el controller + `P_ACEPTADAMANTENIMIENTO` con DEFAULT); no hubo que recrear el SP (`20261201_FIX_CREATE_...` se elimino).

### D. Validacion funcional en TEST (`:8081`)

Se generaron refacciones reales con el tecnico `p1tecmantto1@ptm.com` sobre `OTMC-008` (la OT pasa a **3 - En espera de refaccion**).

| Caso | Resultado |
|---|---|
| Individual "No surtir" (1 de 3) | `Status: SI`; `ESTATUS_OT = PENDIENTE`; la OT sigue en **3**. Fila muestra "No surtido". |
| Masivo (2 restantes) | 2 POST `SI`; el segundo devuelve `LIBERADA` y `OT_LIBERADA = 1`; la OT pasa a **2 Liberado**. |
| Solicitud ya resuelta | Boton "No surtir" y checkbox **deshabilitados** (`OTMC-010`: 1 no surtida + 1 devuelta). |
| Badge en el modal de la OT | Las 3 refacciones muestran **"No surtido por almacén"** y sin acciones. |
| "Eliminar refaccion" | Ya no existe (`0` botones `.btn-del-ref`). |
| Cuarto caso (cantidad 2) | Se marco no surtida y la OT volvio a **2 Liberado** (`ESTATUS_OT = LIBERADA`). |
| Surtido parcial | Salida real de **1 de 2** piezas (`DocEntry 131315`); la fila queda "Atendida Parcialmente" con **"No surtir" habilitado**; al marcarla la OT regresa a **2 Liberado**. |

- **Surtido parcial: VALIDADO.** Primer intento bloqueado por ambiente: `-10 / Actualice el tipo de cambio 'USD'` (corregido por el usuario) y luego `-4013 / Periodo de contabilizacion bloqueado` para el 01/12/2026 (el vale usa `DateTime.Now` como `DocDate`, no la fecha del modal; `LogicaAlmacen.cs` ~linea 434). Al abrirse el periodo de diciembre en SAP TEST se genero la salida real de **1 de 2** piezas (`DocEntry 131315`, `DocNum 10237002`): la fila paso a **"Atendida Parcialmente"** con badge `1 pendiente` y el boton **"No surtir" siguio habilitado**; al marcarlo la respuesta fue `ESTATUS_OT = LIBERADA` y `OTMC-008` regreso a **2 Liberado**, conservando el `1` surtido en el historial.
- **Observacion (no es defecto):** la columna "Atendidas" del listado cuenta surtidas/devueltas, no las `NO SURTIDO`, por lo que una OT 100% no surtida muestra `N solicitudes / 0 atendidas` con el badge `NO SURTIDO`.

### E. Estado y pendientes

- **TEST:** SQL aplicado por el usuario; JS + vista publicados. Validado en portal.
- **PTM:** script listo en `PENDIENTES/PTM_2022_FINAL/ALMACEN/20261201_REFACCIONES_NO_SURTIDO_PTM_2022_FINAL.sql`, **sin aplicar** (produccion, solo consulta). Al publicar: 3 JS + vista + DLL (el controller tambien aplica a produccion).
- **Bandejas:** `SCRIPTJS_MIGRACION_RAPIDA/{TEST_JUNIO_2026,PTM_2022_FINAL}` con los 3 JS y `VIEWS_MIGRACION_RAPIDA/{...}` con `SolicitudRefacciones.cshtml`.
- **Sin push** hasta que el usuario lo autorice.

---

## 52. Sesion 02/12/2026 - Refacciones: abreviatura (Pager), salida duplicada y conciliacion OTMC-065

### A. Reporte del usuario

En las **salidas de inventario** el comentario llevaba el folio de la OT y no el de la salida; el campo U_EMPLEADO / Reference2 traia **a veces la abreviatura** (DMAN, ATA1) y **a veces el nombre completo** ("MARTIN ENRIQUE VALDIVIA GODINEZ"). En OTMC-065 (planta 1) SAP tenia **dos** salidas del mismo articulo (43000000016, 1 pza): DocNum **10244201** (DocEntry 141496, 19/11 17:15) y **10244209** (DocEntry 141513, 20/11 12:11). La plataforma seguia en **Pendiente / 1 pendiente**, sin habilitar la devolucion, asi que se podia dar una tercera salida.

### B. Causa raiz (un solo defecto)

- Los selects de **Entrega** y **Recibe** armaban la opcion con IDENTIFICADOR || NOMBRE_COMPLETO. IDENTIFICADOR es el campo **Pager de OHEM**; el empleado que recibia no lo tenia, asi que viajaba el nombre completo (31 caracteres).
- El INSERT del movimiento fallaba: string is too long: Length of input string(31) is longer than defined(30) (P_RECIBE NVARCHAR(30) en SpPdxMTTOInsertMovimientoAlmacen). Evidencia textual en LOGS/LogSolicitudCompra.txt20261119.log20261119.log (17:15:51) y LOGS/LogSolicitudCompra.txt20261120.log (12:12:00): *"Se registró la salida ... folio: 10244201/10244209, pero no fue posible registrar el movimiento..."*. 1 caso por dia, ambos de OTMC-065.
- AlmacenController.GenerarSalidaMercancia **solo logueaba** el error y respondia OK: el portal decia "Salida generada correctamente", la solicitud quedaba Pendiente y el almacen volvia a surtir.
- El 400 de esos intentos previos (17:15:32 y 12:09:51) fue otra cosa: -10 La cantidad recae en un inventario negativo sobre el FUSIBLE 43000000495 (3 pz). Por eso reintentaron solo con el contactor y ahi se duplico.
- El boton de devolucion no se habilita porque SpPdxMTTOGetSalidasPorOT lee PdxMTTOMovimientosAlmacen: sin movimiento no hay nada que devolver (sintoma, no causa).

### C. Decisiones del usuario

1. **Abreviatura:** opcion **(c)** — se exige el campo Pager y se **bloquea** la salida con mensaje claro (obligar a capturarlo).
2. **Comentarios:** llevan **folio de la salida** y **folio de la OT**.
3. **OTMC-065:** se **conciliar** los 2 movimientos y el excedente se **devuelve por el portal**.

### D. Cambios aplicados

- **JS solicitud_refacciones_refactor.js:**
  - El value de los selects es **solo la abreviatura**; sin Pager se marca "— sin abreviatura en SAP" y se usa data-abreviatura="0".
  - _guardarVale y guardarDevolucion: bloquean con mensaje si entrega/recibe no tiene abreviatura y validan que la cantidad a entregar no exceda lo pendiente.
  - postCreateSalidaMercancia / postEntradaDevolucionMercancia: si la respuesta no es OK pero trae folio (WARNING) refrescan el listado.
- **AlmacenController:**
  - GenerarSalidaMercancia y GenerarDevolucionMercancia validan abreviatura no vacia y <=30.
  - Si el INSERT del movimiento falla: respuesta **WARNING** con el folio y **no** libera la OT (antes OK).
  - GenerarSalidaMercancia: **candado** SpPdxMTTOValidarSurtidoSAP antes de crear el documento.
- **LogicaAlmacen.CrearSalidaMercanciaAsync:** comentarios OT + Solicitud(es); JournalMemo sin repetir la OT como solicitud; nuevo PATCH a InventoryGenExits(DocEntry) para agregar Folio salida: {DocNum} (si falla, solo log: no invalida la salida).
- **SQL nuevo:** SpPdxMTTOValidarSurtidoSAP(P_ORDEN_TRABAJO) (3 result sets: salidas en SAP por articulo, devoluciones en plataforma, solicitado en la OT).
- **SQL conciliacion:** registra las salidas de SAP sin movimiento (fecha, cantidades y centro de costos del documento; abreviaturas de IGE1 recortadas a 30), marca Atendida lo cubierto y deja respaldo TMP_BAK_MOVS_OTMC065_20261202. Trae el barrido de lectura para otros casos.

### E. Estado y pendientes

- **Compilacion:** MSBuild OK (solo el warning preexistente de EmailService.cs). 
ode --check OK en el JS.
- **Sin aplicar:** scripts en PENDIENTES/{TEST_JUNIO_2026,PTM_2022_FINAL}/ALMACEN/ (20261202_*). En PTM es produccion: la conciliacion requiere autorizacion.
- **Sin publicar:** falta DLL + solicitud_refacciones_refactor.js (copias en SCRIPTJS_MIGRACION_RAPIDA/{TEST_JUNIO_2026,PTM_2022_FINAL}).
- **Prueba pendiente en portal** (:8081): vale con empleado sin Pager (debe bloquear), vale normal (debe grabar abreviatura y comentarios con folio) y segundo intento de salida sobre el mismo articulo (debe bloquear).
- **Sin push** hasta que el usuario lo autorice.

### F. Fuente de definiciones de BD (nueva)

- El usuario dejo el export de HANA Studio en `C:\Paradox\PTM\DEVELOPMENT\HANA CLOUD\ONPREMISE` (`PROCEDURES SCHEMA <schema>` y `TABLES SCHEMA <schema>`, con datos en BINARY). Se usa **antes** de escribir SQL: ahi estan las firmas y el ancho real de las columnas.
- Con eso se confirmo que `SpPdxMTTOGetEmpleadosAlmacenPorRol` devuelve `IDENTIFICADOR = IFNULL(OHEM."pager", '')` (en los 3 roles), y el DDL de `PdxMTTOMovimientosAlmacen`: PK `ID_ALMACEN` (identity), `RECIBE`/`ENTREGA` NVARCHAR(30), `DEPT` NVARCHAR(30), `COMENTARIOS` NVARCHAR(500).
- Corregido el script de conciliacion con esos datos: dimensiones de `IGE1` son `OcrCode`..`OcrCode4` (no `CostingCode`), la existencia se valida por `DOCENTRY`/`ID_SOLICITUD` (no existe `ID_MOVIMIENTO`) y el respaldo es re-ejecutable (`DO` + `DROP` con manejador).
- En `TEST_JUNIO_2026` la `OTMC-065` **no tiene solicitudes** de refacciones (0 filas): el caso real es de PTM, ahi se corre la conciliacion.

### G. Prueba funcional en TEST (:8081, 02/12/2026)

Publicado por el usuario (DLL + JS). Resultados con el usuario adminmantenimiento@ptmexico.com:

| Caso | Resultado |
|---|---|
| Devolucion con autorizador sin Pager (OTMP-012, Julio Garcia) | **BLOQUEA** con "No se puede guardar la devolucion: quien recibe (Recibe) no tiene abreviatura configurada en SAP..." |
| Vale de salida con autorizador sin Pager (OTMP-012) | **BLOQUEA** con el mismo criterio; el select muestra "JULIO GARCIA ESPINOZA — sin abreviatura en SAP" |
| Cantidad mayor a lo pendiente (2 sobre 1) | **BLOQUEA** con "La cantidad a entregar de 42000000260 (2) es mayor a lo pendiente de surtir (1)..." |
| Salida real (OTMP-012, RETEN DE VITON 42000000260, 1 pza) | **OK** — responde Status: OK, DocNum 10237003, DocEntry 131317 (coincide con el folio previsto del vale); la solicitud pasa de 5 a 6 atendidas y la fila queda sin pendiente (ya no permite otra salida) |

- **Hallazgo de UX corregido:** los mensajes del vale se mostraban en el contenedor global (#alertContainer), o sea **detras del modal**. Ahora van a #alertValeContainer (visible dentro del vale) y la etiqueta del boton se restaura a "Guardar Vale" en lugar de "Guardar". **Requiere republicar el JS.**
- **Pendiente de verificar por el usuario en SAP:** el comentario del documento 10237003 debe traer OT: OTMP-012. Solicitud(es): ... . Folio salida: 10237003 (el PATCH posterior al POST).
- **Pendiente:** el candado SpPdxMTTOValidarSurtidoSAP no se ejercito (para reprobar el caso habria que dar salida de un articulo ya surtido). Se confirma con CALL "TEST_JUNIO_2026"."SpPdxMTTOValidarSurtidoSAP"('OTMP-012'); (debe devolver 3 result sets).
- **Dato de prueba creado en TEST:** salida 10237003 (1 pza de 42000000260 en OTMP-012). Si se quiere dejar limpio, hay que cancelar el documento en SAP y borrar el movimiento de la plataforma.

### H. Cierre del 02/12/2026 (TEST aplicado, bandejas limpias y defecto nuevo del listado)

- **TEST_JUNIO_2026:** el usuario aplico SpPdxMTTOValidarSurtidoSAP y la conciliacion de OTMC-065; los scripts se movieron a APLICADOS/TEST_JUNIO_2026/ALMACEN/20261202_*. **Bandejas limpias:** se eliminaron SCRIPTJS_MIGRACION_RAPIDA/TEST_JUNIO_2026/ y VIEWS_MIGRACION_RAPIDA/TEST_JUNIO_2026/ (ya publicados). Quedan solo las copias de **PTM** (pendiente) y las de **DBADMIN** (schema descartado, sin tocar).
- **Comentario en SAP validado por el usuario:** *"Salida de mercancia generada por interfaz PTM Mantenimientos - 02/12/2026 10:53:09. OT: OTMP-012. Solicitud(es): 148. Folio salida: 10237003"*.
- **Pager de Julio Garcia capturado en SAP TEST** y el camino completo se probo **sin simular nada**: la opcion del autorizador mostro JULIO GARCIA ESPINOZA con valor JGE1 (data-abreviatura = 1); la salida de 42000000080 (BANDA TRAPEZOIDAL, 1 pza, depto DMAN) respondio Status: OK, **DocNum 10237004 / DocEntry 131320** (coincide con el #SM-10237004 que preveia el vale). El payload viajo con Recibe: "JGE1" y Entrega: "AAA".
- **DEFECTO NUEVO detectado (preexistente):** la columna **Cantidad** y **Atendidas** del listado de refacciones se inflaban con cada salida (OTMP-012 paso de 10 a 15 en cantidad y de 5 a 7 en atendidas con 2 salidas). Causa: SpPdxMTTOConsultaSolicitudesRefaccionesMP hacia LEFT JOIN directo a PdxMTTOMovimientosAlmacen, multiplicando la solicitud por cada movimiento antes de SUM. **Corregido con subquery pre-agregada** en PENDIENTES/{TEST_JUNIO_2026,PTM_2022_FINAL}/ALMACEN/20261202_ALMACEN_LISTADO_REFACCIONES_SIN_DUPLICAR_*.sql (solo ALTER PROCEDURE, sin cambios de JS/C#). Tras aplicarlo, OTMP-012 debe mostrar **10 / 2**.

### I. Pruebas del 02/12/2026 (tarde) - listado corregido y candado validado

- **Listado sin duplicar (aplicado por el usuario):** OTMP-012 paso de **15 / 7** a **10 / 5** (5 articulos, 10 pzas solicitadas, 5 atendidas) - coincide con la suma real de las 5 solicitudes. Script movido a APLICADOS/TEST_JUNIO_2026/ALMACEN/20261202_ALMACEN_LISTADO_REFACCIONES_SIN_DUPLICAR_TEST_JUNIO_2026.sql.
- **Devolucion real con Pager:** se devolvio 1 pza de 42000000080 (BANDA) desde el modal -> Status: OK, **DocNum 10056922 / DocEntry 52725**; payload con Recibe: "JGE1", Entrega: "AAA". La fila paso a "Devolucion Parcial" y el historial muestra los folios.
- **Candado validado (bloquea):** intento de salida de 1 pza de 42000000260 (RETEN: 2 solicitadas, 3 salidas en SAP, 1 devuelta) -> **Status: ERROR** con *"el articulo 42000000260 ya salio de inventario en SAP (documento 10237003: 3 pza(s) de 2 solicitada(s), 1 devuelta(s))..."*. **No se creo documento.**
- **Candado no bloquea lo legitimo:** el intento previo sobre 42000000080 (BANDA: 4 en SAP, 2 devueltas + 1 = 3 de 3) si genero 10237005, porque el neto quedaba dentro de lo solicitado.
- **Datos de prueba creados en TEST:** salidas 10237003, 10237004, 10237005 y devolucion 10056922 (todas de OTMP-012). El neto queda consistente: RETEN 2/2 y BANDA 3/3.
- **Nota de UI (no defecto):** en el modal de devolucion la columna de pendiente muestra el saldo por devolver (bruta - devuelta), no la cantidad solicitada.

### J. Pruebas (a) "No surtir" y (b) surtido parcial - 02/12/2026

- **(a) "No surtir" (regresion, OTMP-012 / FILTRO 42000001372, id 146):** el boton de la fila abre la confirmacion propia ("La solicitud se conserva en el historial..."), responde Status: SI (PENDIENTES: 0, ESTATUS_OT: LIBERADA) y la solicitud queda NO SURTIDO; al reabrir el vale la fila muestra **"No surtido"** y el checkbox queda deshabilitado. **El candado nuevo no estorba.**
- **(b) Surtido parcial (OTMP-012 / NIPLE 44000000099, 2 solicitadas, 1 devuelta):** el vale permitio entregar la pieza pendiente -> Status: OK, **DocNum 10237006 / DocEntry 131322**; la fila queda **2 de 2** (pendiente 0). El candado lo permitio porque el neto (2 en SAP - 1 devuelta + 1 = 2) no excede lo solicitado.
- **Observaciones (preexistentes, no del cambio de hoy):**
  - El listado toma MAX(ESTATUS) por OT: con 4 lineas Atendida y 1 NO SURTIDO, la fila de OTMP-012 se pinta como **NO SURTIDO**. Candidato a mejora (prioridad de estatus en el agregado).
  - Al marcar "No surtir" el vale **no re-renderiza** la fila en el momento (si al reabrirlo); el modal se queda abierto para seguir con las demas refacciones, que es el comportamiento buscado.
  - La OT se libera aunque quede una linea parcialmente surtida (el SP cuenta bloqueantes por ESTATUS, no por cantidad pendiente).
- **Datos de prueba en TEST:** salida 10237006 y solicitud 146 en NO SURTIDO (OTMP-012).

## 53. REGLA - mantener actualizado el export de HANA (ONPREMISE)

- Cuando se **altere un SP** (o una tabla) y el usuario confirme que ya se **aplico en TEST_JUNIO_2026 o PTM_2022_FINAL y se valido**, hay que **actualizar el create.sql correspondiente** en `C:\Paradox\PTM\DEVELOPMENT\HANA CLOUD\ONPREMISE` (misma ruta del export: `PROCEDURES SCHEMA <schema>\export\<schema>\SP\<SP>\create.sql`; tablas en `TABLES SCHEMA <schema>\index\...`).
- El export guarda la definicion como **CREATE PROCEDURE** (no ALTER): al copiar la version nueva se escribe en ese formato para mantener la consistencia.
- Si el cambio se aplico en **ambos** esquemas, se actualizan los **dos** exports.
- Se hace al cerrar el cambio de BD, junto con MIGRACIONES_APLICADAS.md y este contexto. **Esta regla aplica de hoy en adelante.**

---

## 54. Sesion 02/12/2026 - Refacciones: criterio NETO, estatus mixto y refresco del vale

### A. Reporte / decisiones del usuario

1. El listado pintaba la OT completa como **NO SURTIDO** aunque solo una linea lo estuviera (era MAX(ESTATUS), comparacion alfabetica). Se pidio **estatus consolidado por prioridad** y, si hay mezcla, mostrar el conteo (ej. "4 atendidas / 1 no surtida").
2. Al marcar "No surtir" el vale quedaba con la fila vieja; se pidio **refrescar en segundo plano sin recargar**.
3. La OT se liberaba con una linea **parcialmente** surtida. Se detecto que el balance comparaba **salidas brutas** contra la cantidad (SAL >= CANTIDAD) sin restar devoluciones.

**Impacto medido (TEST, solo lectura):** 5 lineas en 3 OT con faltante real que hoy cuentan como completas -> OTMC-007 (42000000084, falta 1), OTMP-008 (42000000603 falta 1; 43000001408 falta 3) y OTMP-088 (43000001475 falta 1; 141/43000001476 falta 2). Todas por **devolucion parcial**. El cambio **no es retroactivo** (los SP solo liberan 3->2 o impiden bajar a 2).

### B. Cambios (script listo, pendiente de aplicar en TEST)

- **Criterio NETO en 5 SP** (20261202_ALMACEN_REFACCIONES_CRITERIO_NETO_<schema>.sql): (SALIDAS - DEVOLUCIONES) >= CANTIDAD en SpPdxMTTOGetBalanceOT (tambien Diferencia), SpPdxMTTOActualizarSolicitudRefaccion, SpPdxMTTOUpdateEstatusSolicitud, SpPdxMTTOActualizaMC y SpPdxMTTOActualizaMP. Se conserva "devolvio todo -> libera".
- **Listado** (20261202_ALMACEN_LISTADO_REFACCIONES_ESTATUS_MIXTO_<schema>.sql): SpPdxMTTOConsultaSolicitudesRefaccionesMP clasifica cada linea (NO SURTIDO / DEVUELTA / ATENDIDA / PARCIAL / PENDIENTE) y devuelve ESTATUS por prioridad mas TOTAL_ATENDIDAS, TOTAL_PARCIALES, TOTAL_PENDIENTES, TOTAL_NO_SURTIDAS, TOTAL_DEVUELTAS.
- **C#** AccesoDatosAlmacen.SolicitudRefaccionLIST: nuevas propiedades TotalParciales, TotalPendientes, TotalNoSurtidas, TotalDevueltas.
- **JS** solicitud_refacciones_refactor.js:
  - _renderEstatus(data, row): badge del estado dominante + contador 
/total + tooltip con desglose.
  - _marcarFilaNoSurtida(id) y _recalcularPendientesVale(): al confirmar "No surtir" (individual y masivo) la fila cambia a **No surtido** al instante, se deshabilitan checkbox/acciones, se recalcula si queda pendiente y **no se cierra el modal**; la grilla se refresca de fondo.
- **Publicacion:** DLL (por las propiedades nuevas) + el JS.

### C. Estado

- Compila (MSBuild OK, solo el warning previo de EmailService.cs) y 
ode --check OK.
- Scripts en PENDIENTES/{TEST_JUNIO_2026,PTM_2022_FINAL}/ALMACEN/20261202_* **sin aplicar**. JS copiado a SCRIPTJS_MIGRACION_RAPIDA/{TEST_JUNIO_2026,PTM_2022_FINAL}.
- **Pendiente:** aplicar en TEST, publicar DLL+JS, validar OTMP-012 (No surtido 3/1) y una devolucion parcial sobre una OT en 3; despues actualizar el export de ONPREMISE (regla de la seccion 53).

### D. Validacion en TEST (:8081) - 02/12/2026

**Aplicado por el usuario** (5 SP del criterio neto + listado con estatus mixto) y **publicado DDL + JS**.

| Caso | Resultado |
|---|---|
| Estatus consolidado | OTMP-012 -> **"No surtido 1/5"** con tooltip *"5 refacciones: 1 no surtida · 1 devuelta · 3 atendidas"*; OTMP-088 -> **"Parcial 2/4"**; OTMP-008 -> **"Parcial 2/9"**; OTMP-005 -> **"Devuelta 2/2"**. Se acabo el MAX(ESTATUS) alfabetico. |
| Refresco en vivo de "No surtir" | En OTMP-088 se marco la linea 141: la fila cambio a **"No surtido"** al instante, checkbox y acciones deshabilitados, **el modal siguio abierto** y la grilla se actualizo de fondo (Parcial 2/4 -> Parcial 1/4 con desglose nuevo). |
| **Criterio neto (no liberar con faltante)** | Se creo el escenario completo en OTMC-010: el tecnico p1tecmantto1 solicito 42000000399 (CINTA CANELA, 2 pzas) y 42000000402 (CINTA DE AISLAR, 1) -> OT a **En espera de refaccion**. Salida de CANELA (2, 10237007) -> sigue en 3. **Devolucion de 1** (10056923) -> CANELA queda neto 1 de 2. **Salida de AISLAR** (10237008) -> con el criterio anterior la OT se habria liberado; **se mantuvo en "En espera de refaccion"**. |
| Liberacion cuando el neto se completa | Salida de la pieza faltante de CANELA (10237009) -> la OT paso a **Liberado**. |

- **Datos de prueba en TEST (OTMC-010):** 2 refacciones nuevas (cintas), salidas 10237007 / 10237008 / 10237009 y devolucion 10056923. El neto queda completo (CANELA 2/2, AISLAR 1/1) y la OT en Liberado.
- **Export de ONPREMISE (regla seccion 53): actualizado para TEST** con los 6 create.sql (GetBalanceOT, ActualizarSolicitudRefaccion, UpdateEstatusSolicitud, ActualizaMC, ActualizaMP, ConsultaSolicitudesRefaccionesMP) y el SP nuevo SpPdxMTTOValidarSurtidoSAP.

### E. Ajustes del reporte de QA (02/12/2026, tarde)

QA-EXPLORADOR reviso el modulo en :8081 y encontro 2 defectos altos (preexistentes) y varios medios. **Paquete aplicado:**

- **ALTA - vale con solicitante/nomina mezclados:** el listado agregaba por separado MAX(NOMBRE_EMPLEADO) y MAX(NUMERO_EMPLEADO); en OTMP-008 (6 lineas de Victor + 3 de Emma) el vale mostraba el nombre de EMMA con la nomina 2904. **Fix:** ROW_NUMBER() por OT (fecha desc) y los 4 campos (NOMBRE, NUMERO, DEPARTAMENTO, USUARIO_SOLICITA) se toman del renglon 1 -> siempre de la misma solicitud (la mas reciente). Script 20261202_ALMACEN_SOLICITANTE_COHERENTE_<schema>.sql.
- **ALTA - "Firma Autoriza" vacia (OTMP-088):** A."U_Pdx_Nw_Planta" puede ser NULL y el modelo EmpleadoRol.Planta era int no nullable -> Json.NET tronaba y el select quedaba en "Sin autorizador disponible" (salida y devolucion bloqueadas). **Fix:** int? Planta.
- **MEDIA - cantidad a entregar precargada de mas:** el input usaba la surtida bruta (value) mientras el tope era el pendiente. **Fix:** value = cantidadPendiente.
- **MEDIA - "Guardar Vale" visible sin renglones entregables:** hayPendiente no descontaba la devolucion total. **Fix:** el boton (y el masivo) se evaluan sobre los checkbox realmente habilitados.
- **MEDIA - "No surtir"/"Cambiar refaccion" solo con clase CSS:** seguian clickeables y abrian confirmaciones con OT #undefined. **Fix:** disabled real + guardas en los handlers.
- **MEDIA - devolucion sin tope validado:** **Fix en front** (compara contra el max del input) y **en servidor** (ValidarDevolucionContraMovimientos contra salidas - devoluciones antes de crear la entrada en SAP).
- **MEDIA - "Limpiar" mezclaba plantas:** borraba la planta (combo de solo lectura) y las fechas. **Fix:** conserva la planta del usuario y repone el mes actual.
- **Bajos (solo documentados):** doble peticion de GetEmpleadosAlmacenPorRol al abrir el vale, id="alertContainer" duplicado en _Layout, y el warning unload de jQuery (ajeno).

**Publicacion:** DLL (por int? Planta + validacion de devolucion) + solicitud_refacciones_refactor.js + SolicitudRefacciones.css + SolicitudRefacciones.cshtml (cache-busting del CSS) + el script SQL nuevo del solicitante coherente.

### F. Validacion del paquete de QA en TEST (:8081) - 02/12/2026

Publicado por el usuario (SQL + DLL + JS + CSS + vista). Resultados:

| Caso | Resultado |
|---|---|
| **Solicitante coherente (OTMP-008)** | El vale muestra VÍCTOR ALFONSO AGUILERA LÓPEZ / 2644 / MANTENIMIENTO (antes mezclaba con EMMA/2904). Todas las filas del listado muestran pares coherentes. |
| **Firma Autoriza (OTMP-008)** | Carga ALFREDO ESTRADA VILLASEÑOR = MPVCC (antes "Sin autorizador disponible" por el NULL de PLANTA). |
| **Firma Autoriza (OTMP-088)** | Carga OLGA ANAYA ESTRADA — sin abreviatura en SAP: ya no truena; bloquea con el mensaje correcto hasta que le capturen el Pager. |
| **Cantidad a entregar** | Se precarga con el pendiente (3/3, 1/1); ya no arranca por arriba del tope. |
| **Guardar Vale sin renglones** | OTMP-012 (todo devuelto/no surtido): los 5 checkbox deshabilitados y el botón **oculto**; el masivo también deshabilitado. |
| **No surtir deshabilitado** | Clic en el botón gris de una fila devuelta: **no abre** la confirmación (antes abría con OT #undefined). |
| **Devolución por arriba del disponible** | Front: bloquea con "No se puede devolver 99 pza(s)… solo hay 2". Servidor (POST directo con 99): ERROR — *"…solo hay 2 disponible(s)… (salieron 3 y ya se devolvieron 1)"*. |
| **Limpiar** | Conserva Planta = 1 y repone el mes actual (01/12–31/12). |

- **Export de ONPREMISE (TEST): actualizado** con la definición nueva de SpPdxMTTOConsultaSolicitudesRefaccionesMP (ROW_NUMBER / solicitante coherente).
- **Scripts aplicados en TEST** movidos a APLICADOS/TEST_JUNIO_2026/ALMACEN/; bandejas de TEST limpias.
- **PTM_2022_FINAL:** quedan 5 scripts en PENDIENTES/PTM_2022_FINAL/ALMACEN/ (no surtir, conciliación OTMC-065, candado, criterio neto, solicitante coherente + listado con estatus mixto).

### G. Segundo barrido de QA (02/12/2026) - TODO LIMPIO

QA-EXPLORADOR reviso de nuevo el modulo en :8081 con el paquete publicado. **Los 7 arreglos quedaron confirmados:**

| Punto | Resultado |
|---|---|
| Solicitante coherente | OTMP-008 -> VÍCTOR ALFONSO AGUILERA LÓPEZ / 2644 / MANTENIMIENTO (en lista, vale y devolución); sin mezclas en el resto de OT. |
| Firma Autoriza | OTMP-008 -> ALFREDO ESTRADA VILLASEÑOR; OTMP-088 -> OLGA ANAYA ESTRADA (sin abreviatura, bloquea con el mensaje propio; ya no truena: responde Status: OK con PLANTA: null). |
| Cantidad a entregar | Se precarga igual al pendiente (3/3, 1/1); ninguna fila con valor > max. |
| Guardar Vale | Oculto en OTMP-012 y OTMP-005 (todo devuelto/no surtido); visible cuando hay pendiente. |
| Botones deshabilitados | .btn-no-surtir / .btn-change-ref con disabled real: no abren nada. |
| Tope de devolución | max = surtido - devuelto; intentar 5 sobre max=2 bloquea en front sin POST. |
| Limpiar | Conserva Planta = 1 y repone 01/12-31/12; ya no aparecen OTs de planta 2. |

- **Sin regresiones:** badge por prioridad y contador, **tooltips Bootstrap funcionando** (5 refacciones: 1 no surtida · 1 devuelta · 3 atendidas), colores legibles (No surtido 
gb(73,80,87), Devuelta 
gb(173,181,189)), columnas coherentes (7 filas), filtros, popover de folios, folio previsto. **129 peticiones, 0 códigos 4xx/5xx y 0 errores JS propios.**
- **Observaciones menores (no bloqueantes, se dejan documentadas):**
  1. En un vale sin renglones entregables, #firmaAlmacen, #firmaAutoriza y #numAjuste quedan habilitados (los reactiva llenarFirmas despues del render). Solo cosmetico: no hay boton para enviar.
  2. Cada apertura de vale/devolucion sigue disparando **2 llamadas identicas** a GetEmpleadosAlmacenPorRol (eficiencia).
- **No se genero ningun documento SAP** en el barrido (el camino feliz de devolucion se probo con un mock de Playwright).

### H. Cierre TEST (02/12/2026) - tooltip siempre visible

- Se ajusto _renderEstatus para que el **tooltip del badge se muestre siempre** (antes solo cuando la OT tenia estados mezclados, y en un filtro de mes con OT homogeneas parecia que no funcionaba). Validado en :8081: Atendida 2/2 -> "2 refacciones: 2 atendidas"; No surtido 5/5 -> "5 refacciones: 5 no surtidas"; OTMP-012 conserva "5 refacciones: 1 no surtida · 1 devuelta · 3 atendidas". Publicado por el usuario. Commit 1e88854.
- **TEST_JUNIO_2026: CERRADO.** Todo el paquete de refacciones aplicado, publicado y validado (2 barridos de QA). Bandejas de TEST limpias; export de ONPREMISE (TEST) al dia.

## 55. 02/12/2026 - Oportunidad NO confirmada: TR/Neta/Scrap editables en filas NWSCALE

- **Duda del usuario:** en las bitacoras, TR Fabricados / Produccion Neta Real / Total Scrap (Kg) se pueden capturar en INY pero **no en PVC** (ahi las filas vienen de NWSCALE y estan bloqueadas por diseno).
- **Por que estan bloqueadas:** la fusion de NWSCALE reescribe esos 3 campos en **cada Buscar**; si se editaran sin mas, el valor se perderia en la siguiente busqueda y el KPI quedaria inconsistente.
- **Validacion hecha (solo lectura, PTM :8083):** confirmadas editables todas las columnas de captura de TND en los 4 procesos (PVC p1, PEAD p1, Corrugado p1 e INY p2). Bloqueadas, por diseno: MTTO. PREVENTIVO, MTTO. CORRECTIVOS y HERRAMENTAL/TIEMPO MUERTO* (vienen de las OT). La edicion es con **doble clic**.
- **Propuesta de override (NO aprobada):** marcar la fila como PRODUCCION_MANUAL = 1 al editar cualquiera de los tres campos, y que la fusion de NWSCALE respete esa marca. Implicaria: columna nueva en las 4 tablas, 8 SP (consultar/guardar), 4 modelos y JS en los 4 procesos. Se dejo **como oportunidad, sin confirmar con el usuario final**.
- **Estado:** se habia empezado por PVC y **se revirtio** (produccion_pvc_refactor.js sin cambios); no se aplico nada en BD ni se publico nada. El DLL verificado contiene los cambios de refacciones (candado y validacion de devolucion) y **no** incluye PRODUCCION_MANUAL.

## 56. 02/12/2026 - Aplicacion en PTM_2022_FINAL y propuesta de despliegue

- **PTM_2022_FINAL: los 5 SQL ejecutados por el usuario** (NO SURTIDO, candado, conciliacion OTMC-065, criterio neto y solicitante coherente). Scripts movidos a APLICADOS/PTM_2022_FINAL/ALMACEN/; PENDIENTES/ sin scripts.
- **Export de ONPREMISE (PTM) actualizado** (regla §53): SpPdxMTTOGetBalanceOT, ActualizarSolicitudRefaccion, UpdateEstatusSolicitud, ActualizaMC, ActualizaMP, ConsultaSolicitudesRefaccionesMP y el nuevo SpPdxMTTOValidarSurtidoSAP, todos en formato CREATE PROCEDURE.
- **Pendiente de publicar en PTM:** DLL + solicitud_refacciones_refactor.js + mantenimientos_correctivos_refactor.js + mantenimientos_preventivos_refactor.js + SolicitudRefacciones.css + SolicitudRefacciones.cshtml. Hasta entonces el listado no muestra los contadores nuevos (el modelo del DLL viejo los ignora) y no hay candado ni validaciones nuevas.
- **Correccion del script de conciliacion:** se quito el bloque DO BEGIN ... END; del respaldo porque el cliente SQL lo pegaba con el CREATE TABLE y fallaba (syntax error near "CREATE"). El respaldo quedo como paso manual opcional.
- **Oportunidad abierta (no confirmada):** override de TR/Neta/Scrap en filas NWSCALE — ver seccion 55.

### Validacion en produccion (PTM :8083, solo lectura) - 02/12/2026

- **Archivos servidos:** solicitud_refacciones_refactor.js y SolicitudRefacciones.css con la version nueva (contiene _marcarFilaNoSurtida, badge-nosurtido, badge-devuelta); la vista sirve el CSS y el JS con ?v=ticks.
- **DLL activo:** el listado devuelve y pinta los contadores nuevos (prueba de que el modelo actualizado esta cargado).
- **Listado (50 filas):** badges correctos y **con tooltip siempre**. Ejemplos reales: OTMP-174 "Pendiente 2/3" (2 pendientes · 1 no surtida); OTMP-075 "No surtido 1/4" (1 no surtida · 3 atendidas); OTMP-063 "Parcial 2/7" (2 parciales · 5 atendidas); OTMC-173 "Pendiente 1/6"; singulares como "1 refaccion: 1 atendida".
- **Conciliacion OTMC-065 validada:** CONTACTOR MAGNETICO 43000000016 quedo **Atendida** (pendiente 0) y su historial muestra los dos folios de SAP **10244201 y 10244209**; el FUSIBLE 43000000495 sigue **Pendiente 3** (nunca salio, correcto). La OT se ve como "Pendiente 1/2" (1 pendiente + 1 atendida). El excedente de 1 pza del contactor ya se puede devolver desde el portal.
- **Pendiente de ejercitar:** el candado SpPdxMTTOValidarSurtidoSAP (necesita una salida real) y las validaciones de abreviatura/devolucion (necesitan guardar).
- **Nota de despliegue:** los archivos se copiaron en caliente (sin app_offline). Funciono, pero es la practica a cambiar: ver propuesta de despliegue (aplicar app_offline.htm + robocopy + warm-up, o blue-green).

---

## 57. 02/12/2026 - Despliegue seguro (CI/CD) y regla de cierre de sesion

### A. Scripts de despliegue creados (commit 890c4ba)

| Archivo | Para que |
|---|---|
| `deploy/build.ps1` | Compila con MSBuild (`/p:DeployOnBuild=true /p:WebPublishMethod=Package`) y deja `dist\MantenimientosPTM_<version>.zip` + manifiesto con commit y fecha. |
| `deploy/deploy.ps1` | Publica en TEST o PROD con **msdeploy**: `-enableRule:AppOffline`, `-enableRule:DoNotDeleteRule`, `-skip` del `Web.config`, warm-up y verificacion HTTP 200. Soporta modo local (en el servidor) y remoto (8172). |
| `deploy/app_offline.htm` | Pagina de mantenimiento que ven los usuarios durante la publicacion. |
| `deploy/README.md` | Flujo, requisitos, reglas y plan de blue-green. |
| `.github/workflows/deploy.yml` | Plantilla de CI/CD: build + deploy en runner self-hosted, con `environment: production` para aprobacion manual. |

- **Requisito unico:** Web Deploy 3.6 en el servidor (`msdeploy.exe`).
- **Por que msdeploy y no robocopy:** hace el `app_offline`, sincroniza solo lo que cambio y no intenta copiar archivos bloqueados por IIS.
- **Ruta recomendada:** estos scripts ahora -> blue-green con dos carpetas/sitios (`ptm_blue` 8083 / `ptm_green` 8084) sobre la misma base -> GitHub Actions u Octopus Deploy para la capa de releases/aprobaciones. La app es stateless (el usuario vive en `sessionStorage`), asi que dos instancias pueden correr a la vez.

### B. Regla de cierre de sesion (en `AGENTS.md`)

Cuando el usuario diga **"Actualiza el contexto por favor"**:
1. Actualizar `CONTEXTO_SESION.md` (seccion de la sesion + fecha del encabezado).
2. Actualizar `AGENTS.md` si cambio una regla de negocio.
3. Ejecutar **`codegraph sync`** en la raiz y confirmar con `codegraph status`.
4. Mover los SQL aplicados a `APLICADOS/<schema>/` y actualizar el export de `ONPREMISE`.
5. Commit local con `docs:` (sin push salvo autorizacion).

### C. CodeGraph

- `codegraph sync` ejecutado al cierre: **6 archivos cambiados, 577 nodos** actualizados.

### D. Correccion del propio contexto

- Se detectaron y repararon **5 lineas con caracteres de control** en este contexto: al escribirlo desde PowerShell con here-strings de comilla doble, los backticks se interpretaron como escapes (`` `b `` = backspace, `` `v `` = tab vertical, `` `a `` = alerta) y se comieron letras (`value` -> `alue`, `badge` -> `adge`, `app_offline` -> `pp_offline`). Queda la nota en `AGENTS.md` para usar here-strings de comilla simple.

### E. Publicacion en PTM de los archivos web (02/12/2026)

- El usuario publico en PTM los archivos web (copia en caliente). **Verificado por hash**: los tres JS servidos en `:8083` (`solicitud_refacciones_refactor.js`, `mantenimientos_correctivos_refactor.js`, `mantenimientos_preventivos_refactor.js`) y la CSS `SolicitudRefacciones.css` son **identicos al repo**; la vista sirve ambos con `?v=ticks`.
- **Bandejas limpias:** se borraron `SCRIPTJS_MIGRACION_RAPIDA/{TEST_JUNIO_2026,PTM_2022_FINAL}`, `CSS_MIGRACION_RAPIDA/PTM_2022_FINAL` y `VIEWS_MIGRACION_RAPIDA/PTM_2022_FINAL` (todo publicado).
- **Quedan** solo las copias de `DBADMIN` en las tres bandejas (esquema descartado); se pueden borrar cuando el usuario lo indique.
- **Estado:** refacciones queda publicado y validado en TEST y en PTM. Pendiente de ejercitar en produccion (requiere guardar): candado de salida duplicada y validaciones de abreviatura / devolucion.

---

## 58. Sesion 02/12/2026 - Refacciones: historial de cambios y reporte de backorder (Excel)

### A. Requerimiento

En **Almacen -> Solicitud de Refacciones** un reporte exportable a Excel con lo que se solicito inicialmente, lo que se modifico, lo que se entrego y lo que se devolvio por cada articulo, agrupado, con fecha de solicitud, fecha de modificacion, fecha de entrega, quien solicita, quien autoriza y el almacenista que entrega y recibe. Debe generarse en el periodo seleccionado.

### B. Hallazgo

`SpPdxMTTOActualizarSolicitudRefaccion` **sobrescribia** `REFACCION_SOLICITADA` y `CANTIDAD` (cambiar refaccion, no surtir y la aprobacion de mantenimiento); no habia historial ni fecha de modificacion. Sin cambio de BD el reporte no podia mostrar "inicial vs modificado". El resto de los datos si existia: `PdxMTTOMovimientosAlmacen` (salidas/devoluciones con `ENTREGA`/`RECIBE`, `CANTIDAD_REAL`, `FECHA_INGRESO` y `DOCENTRY`) y los folios en `OIGE`/`OIGN`.

### C. Cambios aplicados

- **BD (TEST_JUNIO_2026 aplicado por el usuario el 02/12/2026):**
  - Tabla nueva `PdxMTTOBitacoraSolicitudesRefacciones` (append-only, `ACCION` = `SOLICITUD`/`CAMBIO`/`NO_SURTIDO`/`AUTORIZA`/`RECHAZA`, valores anterior/nuevo, usuario, fecha y `ORIGEN`) + indice por `ORDEN_TRABAJO`/`ID_SOLICITUD`/`FECHA`.
  - **Backfill:** una fila `SOLICITUD` por solicitud existente con `ORIGEN='BACKFILL'` (los cambios previos no son recuperables; el Excel lo advierte en el Resumen).
  - `SpPdxMTTOInsertarSolicitudRefaccion` y `SpPdxMTTOActualizarSolicitudRefaccion` (`ALTER PROCEDURE`): registran el historial y solo insertan cuando el valor cambio.
  - `SpPdxMTTORptBackorderRefacciones` (nuevo): una fila por linea con inicial/modificado, entregado/devuelto/pendiente **neto**, fechas, solicitante (nombre/nomina/depto), autoriza salida (`RECIBE`), almacenista que entrega (`ENTREGA`), recibe/entrega de devolucion, folios SAP y estatus por prioridad. Movimientos en subconsultas pre-agregadas (sin duplicar lineas).
  - `SpPdxMTTORptBitacoraRefacciones` (nuevo): cambios de las solicitudes del periodo.
- **C#:** `AccesoDatosAlmacen` (constantes `GCRptBackorderRefacciones` y `GCRptBitacoraRefacciones` + modelos `BackorderRefaccionLIST` y `BackorderBitacoraLIST`); `AlmacenController.GetBackorderRefacciones` (POST, mismos filtros del listado, sin paginar; sin fechas usa el mes actual).
- **JS:** clase `ExcelExporterBackorder` en `solicitud_refacciones_refactor.js` (4 hojas con ExcelJS: Resumen con tarjetas de KPI **sin graficas**, Backorder por articulo, Detalle por OT y Bitacora) + handler del boton.
- **Vista:** boton **Exportar Excel** en el header de `SolicitudRefacciones.cshtml`.
- **Scripts:** `APLICADOS/TEST_JUNIO_2026/ALMACEN/20261202_ALMACEN_BACKORDER_BITACORA_TEST_JUNIO_2026.sql` y `..._RPT_BACKORDER_REFACCIONES_TEST_JUNIO_2026.sql`. PTM listo en `PENDIENTES/PTM_2022_FINAL/ALMACEN/20261202_*`.

### D. Decisiones del usuario

1. Historial en **tabla de bitacora nueva** (no columnas en la tabla actual).
2. "Quien autoriza" = **firma Autoriza del vale** (campo `RECIBE` de la salida), no la aprobacion de mantenimiento.
3. Periodo por **fecha de solicitud** (igual que el listado).
4. **4 hojas** y Resumen **sin graficas** (solo tarjetas de numeros).

### E. Validaciones y estado

- **Compila** (MSBuild OK; solo el warning previo de `EmailService.cs`). **`node --check` OK.**
- **Arnes local con ExcelJS 4.3** (datos simulados): genera las 4 hojas con encabezado azul PTM, autofiltro, paneles congelados, formatos de fecha/numero y rellenos por estatus. Las fechas se arman con componentes UTC para que Excel muestre la hora de Mexico sin corrimiento.
- No se pudo usar `DBADMIN` como sandbox (trial de HANA Cloud offline) ni el HANA on-premise (la red no lo alcanza desde el equipo).
- **TEST:** SQL aplicado. **Pendiente publicar DLL + JS + vista** y validar en portal (`:8081`): OTMP-012 (mixta), OTMP-008 (solicitante coherente), OTMP-088 (parcial), OTMC-010 (neto) y un cambio de refaccion nuevo para ver "inicial vs modificado" y la bitacora; descargar el Excel y revisar el archivo.
- **PTM:** scripts listos, sin aplicar (despues de validar TEST).
- **Bandejas:** `SCRIPTJS_MIGRACION_RAPIDA/TEST_JUNIO_2026/solicitud_refacciones_refactor.js` y `VIEWS_MIGRACION_RAPIDA/TEST_JUNIO_2026/SolicitudRefacciones.cshtml`.
- **Export de ONPREMISE (TEST):** tabla nueva + los 4 `create.sql` de SP.
- **Git:** commit local; **sin push** (no autorizado).
---

## 59. Sesion 03/12/2026 - Primer despliegue con robocopy en TEST y QA del backorder

### A. Despliegue (CI/CD con robocopy)

- **Nuevo script `deploy/deploy-robocopy.ps1`** y **`build.ps1 -CarpetaPlana`** (extrae `dist\<version>\site` del paquete Web Deploy). Workflow `deploy.yml` con metodo `robocopy|msdeploy` y variables `PTM_SITIO_TEST`/`PTM_SITIO_PROD`. Commits `b988575` y `3e5c25e`.
- **Ruta real del sitio TEST:** `C:\inetpub\wwwroot\MantenimientosTest` (confirmada con el hash del JS servido y `Web.config` -> `TEST_JUNIO_2026`).
- **Primer uso real:** kit `dist\deploy-kit_TEST_20261202_1638.zip` (22.9 MB) ejecutado en el servidor. `robocopy` codigo 3, `app_offline.htm` colocado y retirado, warm-up 200 en `http://129.80.97.150:8081/`. **No toco `Web.config`** y no borro archivos ajenos. Respaldo previo en `C:\backup\ptm_test_20261202`.
- **Verificado desde desarrollo por HTTP:** JS servido == repo (hash) y `POST /Almacen/GetBackorderRefacciones` en UPPER_SNAKE.
- **Nota de red:** desde la maquina de desarrollo el servidor solo expone 8081/8083 (445/3389/8172 cerrados), por eso el script se ejecuta EN el servidor (modelo del runner self-hosted).

### B. Correcciones del reporte

- **`3c533f7`:** el controller serializaba con `JavaScriptSerializer` (ignoraba los `[JsonProperty]`) y el Excel salia en ceros. Ahora responde con Json.NET (`Content(json, "application/json")`) y la accion es `ActionResult`. El logo usa ruta absoluta (`/Content/Images/LogoPTM.png`) porque la relativa daba 404 contra `/Almacen/`.
- **`8277b50` + `330e72e`:** una refaccion **DEVUELTA** completa ya no cuenta como pendiente (`CANTIDAD_PENDIENTE = 0`). Script `ALTER PROCEDURE` aplicado en TEST por el usuario y validado (`OTMP-015` -> DEVUELTA con pendiente 0); movido a `APLICADOS/TEST_JUNIO_2026/ALMACEN/` y export de ONPREMISE actualizado.

### C. QA (Partes A, B y C validadas)

- **Parte A (planta 1, diciembre) - OK:** 4 hojas, KPIs == endpoint (2 OTs, 7 lineas, 10 solicitadas, 5 entregadas, 1 devuelta, 0 pendientes, 5 no surtidas, 40% neto), fechas `dd/mm/yyyy` con valor de fecha, rellenos por estatus, `% Surtido` con formato porcentaje, bitacora de 7 `SOLICITUD` y **logo incrustado** (1 imagen).
- **Parte B (planta 2, octubre) - OK:** `OTMP-015` -> Devuelta con pendiente 0; `OTMC-003` y `OTMC-004` -> Pendiente con pendiente 1. Validado por HTTP y generando el Excel con el mismo codigo (sin navegador).
- **Rendimiento del endpoint:** 7 lineas ~296 ms, 30 lineas ~550 ms, 3 lineas ~251 ms (promedios de 4 llamadas; pico aislado 1.2 s).
- **Parte C (cambio de refaccion OTMC-003) - OK, por endpoint:** el navegador del QA murio dos veces (`ReadBuffer exceeded maximum size of 10485760 bytes` al leer el Excel por `browser_evaluate`; el proceso del MCP salio con code 1 y OpenCode no lo reinicia solo). Con autorizacion del usuario el cambio se hizo con el mismo payload del boton (`POST /Almacen/ActualizarRefaccionOT`, JSON con `ID_SOLICITUD=128`, `REFACCIONSOLICITADA=43000000099`, `CANTIDAD=2`, `ORDENTRABAJO=OTMC-003`; respuesta `Status=SI`, `ESTATUS_OT=PENDIENTE`).
  - **Resultado:** bitacora `CAMBIO 1 -> 2` (usuario `CARLOS LUNA / lunatc@ptmexico.com`), Detalle `Solicitado inicial 1 / Modificado 2 / Dif +1` y backorder por articulo `inicial 1 / modificado 2 / pendiente 2`.
  - **Limpieza:** se regreso la solicitud 128 a cantidad 1 con el mismo endpoint; la bitacora conserva los dos cambios (`1 -> 2` y `2 -> 1`) y el dato quedo como estaba. **Sin datos de prueba pendientes.**
  - **Prevencion:** que el QA descargue el archivo y se inspeccione con Node/ExcelJS; no traer archivos/historiales por `browser_evaluate`.

### E. Cierre del QA por UI y estado "Con no surtidas"

- **Modal "Cambiar refaccion" probado en el portal** (tras reiniciar OpenCode para revivir el MCP): el lapiz esta **dentro del vale de salida** (`.btn-change-ref` en `#bodyArticulosSalida`), no en la fila del listado. Flujo: salida de OTMC-003 -> lapiz -> buscar `43000000099` -> seleccionar -> cantidad 2 -> Guardar. Resultado: toast **"Refaccion reemplazada correctamente"**, los modales se cierran solos (~2 s) y la grilla se refresca. El historial registro `CAMBIO 1 -> 2` con `lunatc@ptmexico.com`.
- **Mejora "Con no surtidas"** (commit `c2adae6`): en la hoja **Backorder por articulo**, si el articulo tiene piezas entregadas y ademas lineas `NO SURTIDO`, se muestra **`Con no surtidas`** (glifo `◑`) en lugar de "Atendida" con % bajo. Validado con la exportacion real desde el portal: `42000000399` (7 solicitadas / 4 entregadas / 1 devuelta / 0 pendientes) -> `Con no surtidas`; `42000000402` -> `Atendida`; los no surtidos -> `No surtida`. Leyenda del Resumen actualizada. Se agregaron las columnas **No surtidas** (piezas netas de las lineas no surtidas) y **Faltante** (pendiente + no surtidas), y el Top 10 del Resumen se ordena por **Faltante** y muestra tambien **Devuelto** (commits `94f208e` y el del 03/12). El Resumen se alineo a los mismos conceptos: tarjetas de piezas (solicitadas, entregadas, devueltas, pendientes, no surtidas y faltante), cobertura neta como linea y desglose por estatus con las mismas columnas. Ademas: columna `% Surtido neto`, notas emergentes en los encabezados clave del Detalle y de la hoja por articulo, y `Aprob. mtto.` muestra un guion cuando aun no aplica: CINTA CANELA queda 7 solicitadas / 4 entregadas / 1 devuelta / 0 pendientes / **4 no surtidas** / **4 faltante**. **Validado en el portal el 03/12** con la exportacion real (archivo `Backorder-Refacciones-P1-20261203-0953.xlsx`): 13 columnas, Top 10 ordenado por Faltante y nota al pie con las definiciones.
- **Limpieza:** la solicitud 128 se regreso a cantidad 1 (por API). La bitacora conserva los 4 `CAMBIO` (1->2 y 2->1 de las pruebas) y el dato quedo como estaba.

- **Ciclo completo "No surtir" (03/12, TEST):** con `lunatc` (planta 2), OTMC-003 -> vale de salida -> "No surtir" (solicitud 128). Resultado: la solicitud quedo **NO SURTIDO**, la OT paso a **Liberado (2)** en Correctivos, la fila del listado muestra **"No surtido"** y el reporte lo refleja: articulo `43000000099` -> **No surtida** (1 solicitada / 1 no surtida / 1 faltante); Detalle `OTMC-003` -> `No surtida` con pendiente 0; Bitacora `NO_SURTIDO` con estatus `Pendiente -> NO SURTIDO` y usuario. `OTMC-004` sigue **Pendiente** y su OT en 3 (no se libero). El historial de OTMC-003 conserva los 4 `CAMBIO` de las pruebas anteriores.
### F. Publicacion en PTM_2022_FINAL (03/12/2026)

- **BD aplicada por el usuario** en `PTM_2022_FINAL`: tabla `PdxMTTOBitacoraSolicitudesRefacciones` + indice + backfill, los 2 `ALTER` y los 2 SP del reporte. Scripts movidos a `APLICADOS/PTM_2022_FINAL/ALMACEN/`.
- **Publicacion:** kit `deploy-kit_PTM_20261203_1035.zip` con `deploy-robocopy.ps1` en `C:\inetpub\wwwroot\MantenimientosRelease` (`:8083`). `app_offline` automatico, `Web.config` del servidor intacto, warm-up 200. Respaldo previo en `C:\backup\ptm_20261203`.
- **Verificacion:** JS servido == repo (hash), vista con el boton y endpoint en UPPER_SNAKE (30 lineas en diciembre). Exportacion de lectura en produccion: 4 hojas, 18 OTs, 30 lineas, 68 solicitadas / 35 entregadas / 0 devueltas / 28 pendientes / 5 no surtidas / 33 faltante, % Surtido neto 51.5%.
- **Export de ONPREMISE (PTM) actualizado** con la tabla y los 4 SP (2 con historial + 2 del reporte).
- **Pipeline:** el build y el kit ya **no incluyen `Web.config`** (se conserva el del servidor); `deploy-robocopy.ps1` valida por `bin\MantenimientosPTM.dll` y usa `129.80.97.150` para el warm-up.

### D. Pendientes

1. **Git:** commits `c5d352b`, `3c533f7`, `b988575`, `3e5c25e`, `8277b50`, `330e72e`, `fbab132`, `36a2d78`, `c2adae6`, `db7c974`, `3865aed`, `94f208e`, `f8a436e`, `bfff978`, `273f578`, `4b47b97`, `08e27f9`, `6fc122c`, `ba49af0`, `555e82a`, `f90dc37` y los del cierre; **sin push** (no autorizado).
2. **Datos de prueba en TEST:** `OTMC-003` quedo Liberado y la solicitud 128 `NO SURTIDO` por el ciclo de prueba; opcional restaurarlos con SQL.

---

## 60. Sesion 04/12/2026 - Cierre: devoluciones capturadas directo en SAP y estado final

### A. Duda del usuario: devolucion directa en SAP

- **Pregunta:** si capturan una devolucion directo en SAP (InventoryGenEntries / OIGN) con la OT y las referencias, el portal la reconoce?
- **Respuesta: NO.** El portal lee las devoluciones **solo** de `PdxMTTOMovimientosAlmacen` (`TIPO='DEVOLUCION'`). De ahi salen: el balance (`SpPdxMTTOGetBalanceOT`), el listado (`SpPdxMTTOConsultaSolicitudesRefaccionesMP`), la liberacion (`SpPdxMTTOActualizarSolicitudRefaccion`, `SpPdxMTTOUpdateEstatusSolicitud`, `ActualizaMC/MP`), el modal de devolucion (`GetSalidasPorOT`/`GetDevolucionesPorOT`), el reporte de backorder y el candado `SpPdxMTTOValidarSurtidoSAP` (consulta salidas en `OIGE` por `U_PDX_ORDEN_TRABAJO`, pero resta **solo** las devoluciones de la plataforma).
- **Efecto:** el inventario se mueve en SAP, pero el saldo de la solicitud no cambia, la columna **Devuelto** del reporte queda en 0, el boton de devolucion sigue disponible y el candado de salida puede bloquear una salida legitima (es conservador, no duplica).
- **Dato util:** el documento de devolucion del portal graba en la cabecera `U_PDX_ORDEN_TRABAJO` y `U_U_PDX_SOLICITANTE`, y por linea `U_EMPLEADO` (recibe), `U_ALMACENISTA` (entrega), los 4 `CostingCode` y la cantidad; el `JournalMemo` lleva la solicitud y la OT. Con eso **una conciliacion es viable** (mismo patron que la conciliacion de salidas de `OTMC-065`).
- **Riesgo de conciliar:** SAP no guarda el `ID_SOLICITUD` por linea; si el mismo articulo esta en dos solicitudes de la misma OT hay ambiguedad. Mejora propuesta: agregar `U_PDX_SOLICITUD` por linea en el documento de devolucion.
- **Recomendacion:** devolver **siempre por el portal**. Si van a capturar en SAP, construir la conciliacion + reporte de diferencias. **No implementado:** queda como oportunidad.

### B. Estado final de la sesion

- **TEST_JUNIO_2026 y PTM_2022_FINAL:** paquete del backorder (tabla de bitacora + 4 SP + reporte Excel) **aplicado, publicado y validado**.
  - PTM (`:8083`, solo lectura): 18 OTs, 30 lineas, 68 solicitadas / 35 entregadas / 0 devueltas / 28 pendientes / 5 no surtidas / 33 faltante, **% Surtido neto 51.5 %**.
- **Despliegue:** `build.ps1 -CarpetaPlana` + `deploy-robocopy.ps1` (app_offline, **sin tocar `Web.config`**, valida por DLL, IP real `129.80.97.150`, log y warm-up). Rutas confirmadas: TEST `C:\inetpub\wwwroot\MantenimientosTest` (`:8081`), PROD `C:\inetpub\wwwroot\MantenimientosRelease` (`:8083`). Respaldos en `C:\backup\ptm_test_20261202` y `C:\backup\ptm_20261203`.
- **QA:** ciclo completo "No surtir" validado (solicitud `NO SURTIDO`, **OTMC-003 a Liberado**, listado y bitacora del reporte reflejandolo). Exportaciones reales validadas en TEST y en PTM.
- **MCP de Playwright:** recordar la regla de 10 MB (no serializar archivos por `browser_evaluate`); si muere, `opencode service restart` + `opencode mcp list` desde la raiz del proyecto. Config con `--caps=network` (sin `devtools`).

### C. Pendientes

1. **Push:** los commits de la sesion estan locales; **sin push** (no autorizado).
2. **Datos de prueba en TEST:** `OTMC-003` quedo **Liberado** y la solicitud **128** en `NO SURTIDO` por el ciclo de prueba; opcional restaurarlos con SQL.
3. **Conciliacion de devoluciones SAP:** oportunidad (no implementada) + `U_PDX_SOLICITUD` por linea para mapeo exacto.
4. **DBADMIN atrasado (trial offline desde el 27/11):** cuando vuelva hay que aplicarle **todo lo posterior al 27/11** con `CREATE OR REPLACE` (HANA Cloud) y schema `DBADMIN`:
   - normalizacion de metricas y bitacoras (scripts en `OBSOLETO/DBADMIN_NO_APLICADO_20261127/`);
   - "No surtir" en los 5 SP (01/12);
   - `SpPdxMTTOValidarSurtidoSAP` + criterio NETO en 5 SP + solicitante coherente + listado con estatus mixto (02/12);
   - paquete del backorder: tabla `PdxMTTOBitacoraSolicitudesRefacciones` + 2 SP con historial + 2 SP del reporte (03/12).
   Los scripts actuales estan calificados a `TEST_JUNIO_2026`/`PTM_2022_FINAL` y usan `ALTER PROCEDURE`; para DBADMIN hay que adaptarlos a `CREATE OR REPLACE` y schema `DBADMIN`. Mientras tanto, el `Web.config` local sigue apuntando a DBADMIN (no corre sin el trial).
5. **Commits sin subir:** `c5d352b`, `3c533f7`, `b988575`, `3e5c25e`, `8277b50`, `330e72e`, `fbab132`, `36a2d78`, `c2adae6`, `db7c974`, `3865aed`, `94f208e`, `f8a436e`, `bfff978`, `273f578`, `4b47b97`, `08e27f9`, `6fc122c`, `ba49af0`, `555e82a`, `f90dc37`, `2b296d9` y este cierre.
---

## 61. Sesion 04/12/2026 (segunda parte) - Tipo de refaccion IDONEO/ALTERNATIVO y respaldo de rutinas

### A. Tipo de refaccion (IDONEO / ALTERNATIVO) por articulo

- **Captura:** el tecnico elige, por articulo, en el modal "Solicitar Refaccion" de Preventivos y Correctivos (componente compartido `GestionArticulosCustom` en `Global.js`). Default `IDONEO`.
- **BD:** `PdxMTTOMPSolicitudRefacciones.TIPO_REFACCION` (NVARCHAR(20), default 'IDONEO') y `PdxMTTOBitacoraSolicitudesRefacciones.TIPO_ANTERIOR` / `TIPO_NUEVO`.
  - Columna + 6 SP: `InsertarSolicitudRefaccion`, `ActualizarSolicitudRefaccion`, `ConsultaArticulosPorOT`, `GetArticuloSalidaM`, `RptBackorderRefacciones`, `RptBitacoraRefacciones`.
  - **TEST_JUNIO_2026:** aplicado y validado. Script en `APLICADOS/TEST_JUNIO_2026/ALMACEN/20261204_REFACCIONES_TIPO_IDONEO_ALTERNATIVO_TEST_JUNIO_2026.sql`. Export de ONPREMISE actualizado.
  - **PTM_2022_FINAL: PENDIENTE (URGENTE).** El sitio de produccion ya tiene el codigo que manda `TipoRefaccion`; mientras no se aplique `PENDIENTES/PTM_2022_FINAL/ALMACEN/20261204_REFACCIONES_TIPO_IDONEO_ALTERNATIVO_PTM_2022_FINAL.sql`, "Solicitar Refaccion" falla en produccion.
  - **DBADMIN:** pendiente (trial offline).
- **Pantallas:** vale de Almacen (columna Tipo), Historial de Refacciones de la OT, bitacora de cambios y Excel del backorder (Tipo en Detalle; Idoneos/Alternativos por articulo; Tipo anterior/nuevo en Bitacora).
- **Almacen** puede cambiarlo desde "Cambiar refaccion" (registra accion `CAMBIO`).
- **SAP:** UDF de linea configurable con `appSettings["SapUdfTipoRefaccion"]`. En TEST se configuro `U_PDX_CLASITEM` (Titulo `PDX_CLASITEM`, valores IDONEO/ALTERNATIVO). Si la llave no existe o esta vacia, **no se envia**. **PROD aun no tiene el UDF ni la llave.**
- **Validado:** salida de OTMP-010 en TEST => DocNum **10237010** (DocEntry 131329), 2 lineas, UDF confirmado en SAP; solicitudes Atendidas y OTMP-010 de vuelta a Liberado (2).

### B. Rutinas: respaldo cuando la periodicidad no tiene archivo

- **Problema:** la rutina se guarda por `ID_EQUIPO_PERIODICIDAD` (`Rutina_<id>.cshtml`); al cambiar la periodicidad, la fila vieja queda inactiva y la nueva no tiene archivo => plantilla default.
- **BD:** `SpPdxMTTOConsultarPeriodicidadesXEquipo` con `P_INCLUIR_INACTIVAS INTEGER DEFAULT 0` y devuelve `ESTATUS`. **Aplicado y validado en TEST y PTM**; scripts en `APLICADOS/{TEST_JUNIO_2026,PTM_2022_FINAL}/EQUIPOS/`; export de ONPREMISE actualizado en ambos. DBADMIN pendiente (`PENDIENTES/DBADMIN/EQUIPOS/`).
- **Codigo:** `RutinasController.ResolverRutaRutina`: (1) periodicidad solicitada, (2) `Rutina_<equipo>`, (3) rutina de una periodicidad **inactiva** solo si el equipo quedo con **una sola activa** (reemplazo), (4) `Default`. Si hay varias activas, la nueva muestra plantilla + aviso (warning).
- **Validado en portal PROD:** 426 (Sierra 8) mensual -> 17 actividades (respaldo de la 386); 421 (Extrusor 8) trimestral -> 25; mensual -> plantilla (rutina no cargada).
- **Nota:** 426 = "Sierra 8" y 421 = "Extrusor 8" (planta 2, LINEA 8 PVC).

### C. Herramientas de despliegue

- `deploy/build-kit.ps1`: arma `dist/deploy-kit_<ENV>_<version>.zip` con carpeta fija `kit_TEST` / `kit_PROD`, `desplegar.ps1`, `desplegar.bat`, `simular.bat`, `app_offline.htm` y el sitio. En PROD el lanzador apunta a PROD.
- `deploy/kit/desplegar.bat` (auto-eleva UAC y publica) y `deploy/kit/simular.bat` (solo simula). Probados: simular 0 archivos; desplegar 2,340 archivos.
- Kits de la sesion: `20261204_1500` (rutinas), `20261204_1530` (regla de respaldo), `20261204_1610` (UDF configurable + aviso warning; solo TEST).

### D. Pruebas y datos

- Preventivos (OTMP-010) y Correctivos (OTMC-010) con articulos IDONEO/ALTERNATIVO; vale, historial, cambio de tipo por almacen, bitacora y Excel validados.
- Datos de prueba en TEST: solicitudes **156** (CINTA CANELA, IDONEO) y **157** (CINTA DE AISLAR, ALTERNATIVO) con salida **10237010**; **158** (OTMC-010, ALTERNATIVO) pendiente. OTMP-010 quedo en Liberado (2); OTMC-010 en 3.
- `SQL_MIGRACION/SEEDS/TEST_JUNIO_2026/CLEANUP_PRUEBA_TIPO_REFACCION.sql` ya no aplica tal cual (hay movimientos y documento SAP). Acordado con el usuario: dejar los datos.

### E. Pendientes

1. **URGENTE - PTM:** aplicar `PENDIENTES/PTM_2022_FINAL/ALMACEN/20261204_REFACCIONES_TIPO_IDONEO_ALTERNATIVO_PTM_2022_FINAL.sql` (el sitio PROD ya trae el codigo).
2. **PROD UDF:** dar de alta `PDX_CLASITEM` en la compania de produccion, agregar `<add key="SapUdfTipoRefaccion" value="U_PDX_CLASITEM" />` al Web.config de Release y publicar el kit `20261204_1610`.
3. **DBADMIN:** todo lo posterior al 27/11 + el SP de periodicidades + el paquete del tipo de refaccion (adaptar a `CREATE OR REPLACE`).
4. **Commit/push:** commits locales sin push (no autorizado).
---

## 62. Sesion 05/12/2026 - Sello del ambiente en el Login y validacion del despliegue

- **Problema:** `Login.cshtml` tenia el sello hardcodeado a `SelloPruebas.png`, por lo que PROD (`:8083`) mostraba el sello de pruebas y confundia al usuario.
- **Fix:** `GlobalCommands.EsAmbienteProduccion()` lee `appSettings["Database"]` (`PTM_2022_FINAL` => produccion; `TEST_JUNIO_2026`/`DBADMIN` => pruebas). `LoginController.Login` expone `ViewBag.EsProduccion` y la vista elige `SelloProduccion.png` / `SelloPruebas.png` con `Url.Content`.
- **Validacion en el despliegue:** `deploy-robocopy.ps1` revisa el HTML del Login al final y exige el sello del ambiente; si no coincide termina con **codigo 3** (el sitio queda publicado, hay que corregir el `Web.config`). Nuevo codigo de salida documentado en el script.
- **Validado localmente (IIS Express):** con `Database=DBADMIN` => `SelloPruebas.png`; con `Database=PTM_2022_FINAL` => `SelloProduccion.png` (HTTP 200 en ambos).
- **Kits:** `20261205_0915` (TEST y PROD). **Pendiente publicarlos** en ambos sitios para corregir PROD.
- **Nota:** el sello depende del `Web.config` del servidor (no se publica): TEST debe apuntar a `TEST_JUNIO_2026` y PROD a `PTM_2022_FINAL`.
---

## 63. Sesion 05/12/2026 - Bandera para apagar el tipo de refaccion en PROD (urgente)

- **Contexto:** al publicar en PROD los kits de rutinas (`1500`/`1530`) se fue tambien el codigo del tipo de refaccion, pero PTM no tenia la columna ni los SP. Efecto: la columna se veia y `Solicitar Refaccion`, `Cambiar refaccion` y `No surtir` fallaban.
- **Fix (bandera):** `appSettings["TipoRefaccionHabilitado"]`. Apagada por default (si no existe o no vale `SI`/`1`/`TRUE`):
  - Front: `body.sin-tipo-refaccion` + clase `tipo-refaccion-col` ocultan la columna; `window.TIPO_REFACCION_HABILITADO=false` evita las columnas en el Excel.
  - Controllers: no envian `TipoRefaccion` (Preventivos, Correctivos y Almacen) y `ActualizarRefaccionOT` no agrega `P_TIPO_REFACCION` (queda la firma anterior del SP).
- **TEST:** agregar `<add key="TipoRefaccionHabilitado" value="SI" />` al Web.config (si no, la funcion se oculta tambien ahi).
- **PROD:** dejar la llave ausente => funcion oculta y compatible con el SP viejo.
- **Validado local (IIS Express):** sin llave el body sale con `sin-tipo-refaccion` y la bandera en `false`; con `SI` sale normal y en `true` (HTTP 200 en ambos).
- **Kits:** `20261205_1000` (TEST y PROD).
- **Validado en PROD (05/12):** despues de publicar, un POST de diagnostico inserto correctamente la solicitud **297** (`ZZTEST-REF`) con el SP viejo; los 26 intentos de la manana fueron **antes** de la publicacion (DLL 11:26). La solicitud de prueba se limpio con `VERIFICACION/CLEANUP_DIAGNOSTICO_ZZTEST_REF_PTM.sql`. **Confirmado con usuario real:** primera solicitud real a las **12:23** (1 solicitud, 1 OT, 1 usuario).
- **Pendiente:** cuando se apruebe en PROD, aplicar el SQL de PTM y agregar `TipoRefaccionHabilitado=SI` y `SapUdfTipoRefaccion=U_PDX_CLASITEM` al Web.config de Release.
- **Verificacion:** `VERIFICACION/CHECK_SOLICITUDES_REFACCIONES_HOY_PTM.sql` (solicitudes de hoy / ayer / ultimas 10) y `VERIFICACION/CLEANUP_DIAGNOSTICO_ZZTEST_REF_PTM.sql` (limpieza del diagnostico, ya ejecutada).
- **Commits locales (sin push):** `ff428b1`, `b445c65`, `610e167`, `b60eab5`, `2855934`, `53d9732`, `8dd92a7`, `d3466e7`.

---

## 64. Sesion 07/12/2026 - Chips en bitacoras, tiempo muerto en el Excel y despliegue transparente

### A. Chips de origen en las 4 bitacoras

- Se reemplazo el emoji de la columna `Mes` por un **chip con Bootstrap Icons** en PVC, PEAD Liso, INY y Corrugado (`produccion_{pvc,peadliso,iny,corrugado}_refactor.js`).
- Colores: **correctivo naranja** (`bi-wrench-adjustable`), **preventivo azul** (`bi-hammer`), **producto terminado verde** (`bi-box-seam-fill`), **paro manual rojo** (`bi-cone-striped`).
- Estilos en `Content/Custom.css` (`.marca-ot`, 18x18). Se conserva el tooltip (`data-bs-toggle`) y el punto pulsante de filas nuevas.
- El texto del tour se actualizo en los 4 `*_tour.config.js` y la version del tour en las 4 vistas (`?v=20261207-chips`), porque antes tenia version fija y quedaba cacheado.
- Motivo: el emoji de la llave salia gris plata y no se distinguia en la celda gris.

### B. Tiempo muerto en el Excel de Correctivos

- Nueva columna **"Tiempo muerto (h)"** despues de "Paro de línea": se llena solo cuando `Paro de línea = Sí`, con la ventana del tecnico (la misma de la bitacora); sin paro muestra `—` y con paro sin horas `N/A`.
- **Fila de totales** (tono naranja): `TOTAL: n OT`, `x con paro` y la suma de tiempo muerto, que **solo cuenta OT con paro y las 2 firmas** (lo que entra a bitacora/metricas), con nota emergente que lo explica.
- Nota tambien en el encabezado. Los indices de columna se calculan (no estan fijos) y los merges llegan hasta la ultima columna (R).

### C. Validacion de datos en PROD (solo lectura)

- **OTMC-276**: 0.17 h en MTTO. CORRECTIVOS del 02/12. Es correcto con la formula actual (ventana del tecnico 00:00-00:10); la OT se abrio a las 02:51 y cerro 16:56, pero eso no se usa para el tiempo muerto.
- **OTMC-299**: 3.30 h, pero en **HERRAMENTAL** (molde, area `MANTENIMIENTO HERRAMENTALES`). Es el 3.30 que se ve en la fila del 03/12 de LINEA 7.
- **OTMC-304** (Pulverizador, LINEA SERVICIOS): no entra a la bitacora; le falta la firma del supervisor y su linea no es productiva.
- **Metricas**: 2 paradas y 3:47 h = OTMC-276 (0.17) + OTMC-299 (3.30).
- En Correctivos (diciembre, planta 2) hay **3** OT con paro (276, 299, 304). Los "4" que se veian son eventos del **reporte de Paros** de LINEA 7 (299, 286, 277 y 346), que lista todos los correctivos.

### D. Despliegue transparente (deploy/)

- `deploy-robocopy.ps1`:
  - **Pre-escaneo** con `/L` y `/XX`: no cuenta archivos "extra" del destino (firmas, evidencias, logs). Si son 0, termina con "Sin cambios que publicar" sin activar mantenimiento.
  - Mantenimiento con **ventana minima** (`-MinOfflineSegundos`, default 3 s) y `-ForzarOffline`.
  - **Orden de copia**: `Scripts/` y `Content/` -> `Views/` -> resto (`bin`).
  - Mensajes reales: archivos detectados, ventana en segundos.
- `deploy/app_offline.htm`: **se recarga sola a los 6 s**.
- `Global.js` (`DeployWatcher`): detecta el HTML de mantenimiento en respuestas AJAX, muestra un aviso **sin backdrop y sin recargar** (pointer-events none, no roba foco), hace ping a `/Login/Ping` cada 2 s y al volver cierra el aviso con el toast "Sistema actualizado. Puedes continuar.".
- `LoginController.Ping`: endpoint JSON nuevo.
- **Cache-busting** `?v=ticks` en `FileUpload.js`, `ProductosTerminadosHelper.js`, `HeaderFixedManager.js`, `main.js`, `Login.js`, `reporte_stock_refactor.js`, `entrada_mercancia_refactor.js` y `solicitud_ordenes_compra_refactor.js`; se corrigio `?=v1.2.1` mal escrito en `SolicitudOC`.
- `build-kit.ps1`: el `LEEME.txt` advierte **borrar la carpeta destino antes de descomprimir**; el lanzador acepta `-MinOfflineSegundos` y `-ForzarOffline`.

### E. Pruebas

- **TEST**: chips y tooltips; export de Correctivos (18 columnas, OTMC-004 24.08 h, fila de totales y notas); prueba real del aviso copiando `app_offline.htm` (56 peticiones recibieron el HTML, aviso a los 44 s, toast y cierre a los ~73 s); segunda corrida del mismo kit: **0 / "Sin cambios"**.
- **PROD**: deploy de 17 archivos con ventana de 3.5 s y sello `SelloProduccion.png`; verificado `Global.js` con `DeployWatcher`, `/Login/Ping` 200, `Custom.css` con `.deploy-aviso` y chips (OTMC-299 naranja el 03/12 de LINEA 7). Segunda corrida: **0 / "Sin cambios"**.
- **Incidente**: el kit `20261207_1333` se empaqueto por error desde `dist\TEST_20261204_1204\site` (archivos del 4/12) y revirtio TEST. Se rearmo como `20261207_1348` con el origen correcto. Leccion: revisar los timestamps del ZIP y **borrar la carpeta antes de descomprimir** (el descompresor fusiona y conserva archivos viejos).

### F. Estado y pendientes

- PROD y TEST quedaron con los ajustes (kits `deploy-kit_TEST_20261207_1348.zip` y `deploy-kit_PROD_20261207_1356.zip`).
- **Fase 2 opcional**: aviso previo por SignalR antes de publicar (solo valdria la pena para kits con DLL, donde la ventana es mas larga). Blue-green sigue documentado en `deploy/README.md`.
- **Datos de prueba en TEST**: solicitudes 156/157/158 y OTMP-010/OTMC-010 sin limpiar (por acuerdo).
- **DBADMIN (trial HANA Cloud), estado al 07/12 14:30:**
  - El cockpit ya responde 200 y **ya no** muestra *"Our trial environment is temporarily offline"*.
  - Pero la instancia `MANTENIMIENTOS` (Free Tier, HANA Database 2026.28.17 QRC 3/2026) esta **Stopped** y el control plane rechaza el arranque: *"An error occurred while attempting to start an instance… The requested change is not allowed at this time. Please contact support."* Reference ID: `c924b1df2ef44b49b904`.
  - **Decision:** dejarlo "en la mira", sin accion por ahora. No bloquea nada: TEST y PTM son on-premise y no dependen del trial; los scripts de DBADMIN del 27/11 siguen en `OBSOLETO/DBADMIN_NO_APLICADO_20261127/`.
- **Respaldo de TEST/PTM:** se evaluo sacar export nuevo para tener los SP al dia y **no es necesario**. El export de `ONPREMISE` ya esta actualizado con lo ultimo aplicado (TEST 04/12: SPs de tipo de refaccion y periodicidades; PTM 03-04/12: backorder, `ValidarSurtidoSAP` y periodicidades) y el 07/12 **no hubo cambios de BD** (solo codigo). Regla vigente: el `create.sql` se actualiza en el mismo cierre en que se aplica y valida.
- **Push**: los commits siguen locales, sin push.
- **Commits de la sesion**: `8033791` (codigo) y los commits `docs:` de este cierre.

---

## 65. Sesiones 07-08/12/2026 - Calendario (falso error y filtros) y nombres en Refacciones

### A. Calendario: falso error de HANA (07/12)

- **Sintoma:** el Calendario de Mantenimientos marcaba error y no mostraba eventos.
- **Causa:** `EsErrorHana` buscaba la palabra "ERROR" en TODO el JSON; una OT con el texto *"...se baja difusor para limpieza por quemado por error de operacion..."* marcaba una respuesta valida como falla. El chequeo era del 09/11, asi que el bug estaba latente y lo disparo ese texto.
- **Fix:** `GlobalCommands.EsErrorHana` (nuevo, comun) solo considera error:
  - el mensaje del driver (`"Error: ..."`), o
  - la bandera **`"ERROR": 1`** que devuelven varios SP de negocio (por ejemplo `UpdateStatusOT`).
  El texto libre ya no influye. Los 4 controllers delegan en el: **Calendario, Equipos, Preventivos y Rutinas**.
- **Validado en PROD:** calendario Status OK con 253 registros y 152 eventos; Equipos 217, Preventivos 52, Rutinas carga, Correctivos 71 filas; consola limpia. Commit `16c78c5`.

### B. Calendario: filtros con el mes actual (07/12)

- Al abrir la vista, `#FiltroFechaInicio` y `#FiltroFechaFin` se llenan con el **mes actual** (01/12/2026 - 31/12/2026) y **Limpiar** los regresa a ese periodo.
- La carga inicial sigue trayendo el **anio completo**, para que las flechas de mes conserven los eventos (si solo se cargara el mes, al navegar se veria vacio).
- Publicado en TEST y PROD (solo JS, por bandeja). Commit `9f1931e`.

### C. Refacciones: "Usuario Solicita" y "Usuario Atiende" con nombre (08/12)

- **Problema:** las solicitudes surtidas por el **vale de salida** quedaban **"Sin asignar"** en "Usuario Atiende", porque la salida solo registra `ENTREGA`/`RECIBE` en `PdxMTTOMovimientosAlmacen` y nunca actualiza `PdxMTTOMPSolicitudRefacciones.USUARIO_ATIENDE`. Ademas "Usuario Solicita" mostraba el correo.
- **SP `SpPdxMTTOConsultaSolicitudesRefaccionesMP`** (`ALTER PROCEDURE`):
  - `USUARIO_ATIENDE`: ultimo almacenista que **entrego** (`ENTREGA` de la SALIDA mas reciente), resuelto a **nombre** con `OHEM."pager"`; agrega **`(+N)`** si intervinieron mas.
  - `USUARIO_ATIENDE_DETALLE`: lista `nombre (fecha)` de cada entrega, para el **tooltip**.
  - Si la solicitud no tiene salidas, respeta el usuario capturado a mano (cambiar refaccion / no surtir / cierre), tambien convertido a nombre (correo -> `OHEM.email`).
  - Ojo tecnico: en `OHEM` la columna es **`"pager"`** en minusculas; se resuelve con `MIN(TRIM(IFNULL(...)))` igual que `SpPdxMTTORptBackorderRefacciones`.
  - **TEST_JUNIO_2026:** aplicado y validado. Script en `APLICADOS/TEST_JUNIO_2026/ALMACEN/20261208_SOLICITUDES_USUARIO_ATIENDE_TEST_JUNIO_2026.sql`; export de `ONPREMISE` actualizado.
  - **PTM_2022_FINAL: PENDIENTE.** Falta aplicar `PENDIENTES/PTM_2022_FINAL/ALMACEN/20261208_SOLICITUDES_USUARIO_ATIENDE_PTM_2022_FINAL.sql` y publicar el kit.
- **Codigo:**
  - `AccesoDatosAlmacen.cs`: `SolicitudRefaccionLIST.UsuarioAtiendeDetalle` (`JsonProperty("USUARIO_ATIENDE_DETALLE")`).
  - `solicitud_refacciones_refactor.js`: "Usuario Atiende" con tooltip del detalle; "Usuario Solicita" muestra el **nombre** y deja el **correo en el tooltip**.
- **Validado en TEST:** OTMP-015 -> `AMADOR CAMARILLO RODRIGUEZ`, tooltip `AMADOR CAMARILLO RODRIGUEZ (20/10 17:38)`; OTMC-003 (no surtir) -> `CARLOS LUNA`; sin atender sigue "Sin asignar"; el Detalle de Solicitud ya muestra nombres.
- **Pendiente en PROD:** aplicar el SQL de PTM, publicar `deploy-kit_PROD_20261208_1013.zip`, validar **OTMC-280** (el caso reportado) y actualizar el export de `ONPREMISE` de PTM.

### D. Otros

- **Baja de equipos (consulta):** el estado final es **`ESTATUS = 2` (Inactivo)** con `FECHA_BAJA` (lo hace `SpPdxMTTOActualizaEstatusEquipo`). Catalogo `PdxMTTOEstatusEquipos`: 1 Activo, 2 Inactivo, 3 En Pausa, 4 En Proceso De Baja (el 4 no lo escribe ningun SP). Si se hace directo en BD, actualizar tambien `FECHA_BAJA`/`FECHA_ULT_MOD` con hora de Mexico; la solicitud de baja con PDF no se crea.
- **DBADMIN:** sigue sin recuperarse. El cockpit responde y ya no muestra "temporarily offline", pero la instancia `MANTENIMIENTOS` esta **Stopped** y el arranque se rechaza (reference ID `c924b1df2ef44b49b904`). Sin accion.
- **Pendientes:** push (commits locales), fase 2 del aviso previo por SignalR, datos de prueba en TEST, plan de pruebas de regresion (quedo pendiente de ubicar documento).
---

## 66. Sesión 08/12/2026 - Reporte Excel de Métricas y fix de autorización de refacciones

### A. Reporte Excel en Métricas (solo TEST)
- Botón **Exportar Excel** en `MetricasMtto`: MTTR / MTBF / **Disponibilidad técnica (DT)** por línea y mes, con el rango de los filtros de pantalla. Una hoja por proceso (P1: PVC / PEAD Liso / Corrugado · P2: PVC / Inyección) + hoja Detalle con D/R/C/OEE y bases de auditoría.
- Reglas: filtro de **Línea se ignora** (con leyenda); clasificación y proceso sí aplican; sin fallas → MTTR 0 / MTBF = T. disponible / DT 100; celda vacía sin bitácora; fila **PROMEDIOS = promedio simple** de líneas con datos.
- SP nuevo **aditivo** `SpPdxMTTOMetricasOEE_PorLineaMes` (1 llamada por proceso, ~150 ms); los 4 SP del dashboard no se tocaron. `LogicaMetricas.CalcularKpis` es la fórmula única compartida.
- Gate: paridad exacta contra el dashboard en oct/2026 (P1 PVC 87.2084 %, LÍNEA 1 74.6853 %; P2 PVC e INY también). Sept/2026 no existe en TEST; por eso se validó contra el dashboard en un mes con datos.
- QA en navegador: descarga, spinner, sin recarga, 4 hojas, orden natural, filtro ignorado, consola limpia. Se corrigió el autofiltro del Detalle (`A4:O49` en vez de `A4:O4`) y se verificó en el archivo descargado.
- Publicado: `dist\deploy-kit_TEST_20261208_1340.zip` (solo TEST). **PROD no lo recibió.**

### B. Error al autorizar refacciones (PROD) - causado por la migración de bitácora del 02/12, NO por el change de Métricas
- Síntoma en `:8083`: OTMP-263, refacción `4400000242`, toast `Error al autorizar la refacción.` y solicitud sin autorizar.
- Causa: `SpPdxMTTOActualizarSolicitudRefaccion` inserta en `PdxMTTOBitacoraSolicitudesRefacciones` con `ORDEN_TRABAJO = IFNULL(:P_ORDENTRABAJO, :V_OT)`; el controller manda NULL y `V_OT` se asigna después del INSERT → NULL en columna NOT NULL. TEST no lo mostraba porque su SP era más viejo y no tenía ese INSERT.
- Reproducido en TEST con el SP de PROD (solicitud 156 de OTMP-010): mismo toast y `{"Status":"ERROR","Message":"Error al autorizar la refacción.","Data":""}`. Con el fix: `Status OK`, botón "Autorizada", bitácora ID 46 `AUTORIZA` / OTMP-010, SignalR OK, consola limpia.
- Aplicado en `PTM_2022_FINAL` por el usuario el 08/12/2026. Solo SQL, sin DLL ni kit. Scripts: `APLICADOS/TEST_JUNIO_2026/ALMACEN/20261208_AUTORIZA_REFACCION_ORDEN_TRABAJO_FIX_TEST_JUNIO_2026.sql` y `APLICADOS/PTM_2022_FINAL/ALMACEN/20261208_AUTORIZA_REFACCION_ORDEN_TRABAJO_PTM_2022_FINAL.sql`. Respaldo en `SQL_ORIGINALES/SpPdxMTTOActualizarSolicitudRefaccion_ANTES_ORDEN_TRABAJO_20261208_PTM_2022_FINAL.sql`. Repro en `OBSOLETO/`.
- **No se aplicaron** `TIPO_REFACCION` ni `USUARIO_ATIENDE` en PROD. Al script pendiente de TIPO se le parcheó la misma línea para que no reintroduzca el error.

### C. Estado / pendientes
- Commits de Métricas y del fix siguen **locales, sin push**.
- Falta registrar la sesión en `AGENTS.md` (ya se hicieron entradas de mapa y reglas) y correr `codegraph sync`.
- Pendientes de siempre: push, fase 2 del aviso previo por SignalR en deploy, datos de prueba en TEST (156/157/158, OTMP-010/OTMC-010), plan de pruebas de regresión por ubicar, DBADMIN trial detenido.

---

## 67. Sesión 08/12/2026 (continuación) - Reprogramación blindada, nombres en PROD y DataTables

### A. Reprogramación de preventivos (TEST y PROD)
- **Regla de estatus:** solo `Liberado (2)` y `En espera de refacción (3)` pueden reprogramar. Cerrado (4, con o sin firmas) queda bloqueado: botón **deshabilitado** con tooltip *"Orden cerrada"* y el SP aborta con `ORDEN_NO_REPROGRAMABLE`; el controller responde con mensaje claro.
- **Bug de periodo de un día:** el controller validaba las fechas **originales** con `inicio >= fin`, así que toda MP de un solo día fallaba con *"La fecha de inicio no puede ser mayor o igual a la fecha de fin."*. Caso real en PROD: **OTMP-219** (01/12–01/12). Corregido a `>`.
- **IdSolicitud desactualizado:** el SP solo acepta `P_ID_SOLICITUD` si pertenece a la misma OT; si no, resuelve por `NUMERO_ORDEN` (MERGE y SELECT final). El flujo aceptar/rechazar sigue resolviendo por ID.
- **SignalR best-effort:** `SolicitarReprogramacion`, `AceptarReprogramacion` y `AutorizarRefaccion` notifican dentro de try/catch con log; un fallo del hub ya no convierte un guardado en error.
- **SQL aplicado:** `APLICADOS/TEST_JUNIO_2026/PREVENTIVOS/` y `APLICADOS/PTM_2022_FINAL/PREVENTIVOS/` (`20261208_REPROGRAMACION_BLINDAJE_*`). Export de ONPREMISE actualizado en ambos esquemas.
- **Validado:** TEST (OTMP-005/006 cerradas rechazadas; OTMP-088 estatus 3 permitido; OTMP-012 simulando periodo de un día guarda) y PROD (usuario probó OTMP-225 y OTMP-219).

### B. Nombres en Refacciones publicados en PROD
- Se autorizó y aplicó `20261208_SOLICITUDES_USUARIO_ATIENDE_PTM_2022_FINAL.sql` (movido a `APLICADOS/PTM_2022_FINAL/ALMACEN/`; export de ONPREMISE actualizado).
- Kit PROD `deploy-kit_PROD_20261208_1535.zip` publicado: DLL (3 controllers) + `mantenimientos_preventivos_refactor.js` + `solicitud_refacciones_refactor.js` (nombres). Construido desde `9f1931e` + 5 archivos, sin arrastrar Métricas.
- **Verificado en PROD:** `metricas_mannto_refactor.js` sigue en 27,162 B y la vista no tiene el botón → el Excel de Métricas no viajó.

### C. DataTables y despliegues
- `Global.js`: `$.fn.dataTable.ext.errMode = 'none'` + `console.warn('[DataTables] ...')`. Ya no aparece el `alert()` *"DataTables warning: Ajax error"* cuando un AJAX cae en la ventana de `app_offline`; queda el aviso de `DeployWatcher`.
- Validado en TEST (error 404 controlado: 0 alerts, warning en consola, tabla intacta) y copiado a PROD por bandeja (`SCRIPTJS_MIGRACION_RAPIDA/PTM_2022_FINAL/Global.js`), verificado en vivo (223,076 B con el fix).

### D. Métricas (solo TEST)
- Kit `deploy-kit_TEST_20261208_1514.zip` con el autofiltro del Detalle corregido (`A4:O49`). PROD **pendiente de autorización**; el SP gemelo sigue en `PENDIENTES/PTM_2022_FINAL/METRICAS/`.

### E. Estado / pendientes
- Commits locales de esta continuación: `100a031`, `197864b`, `c60e6f3`, `d90827a`, `1c1f586`, `743eba9` (+ los del cierre anterior). **Sin push.**
- Pendientes: push; Excel de Métricas en PROD (no autorizado); TIPO_REFACCION (sigue en `PENDIENTES`, ya parcheado para no reintroducir el fallo de autorización); DBADMIN trial detenido; datos de prueba en TEST (solicitudes 13, 14, 16, 17, 156/157/158 y OTMP-010/011/012/088).
- Kits vigentes: TEST `1514` y `1543`; PROD `1535`.
- **Pendiente para la próxima publicación — control de bandejas:** implementar `deploy/verificar-bandejas.ps1` (hashes SHA-256 contra `:8081`/`:8083`, marcadores para vistas), `deploy/publicar-bandeja.ps1` (respaldo → copia → verifica → registra → mueve) y `deploy/PUBLICACIONES.md`; convención: **la bandeja contiene solo lo pendiente** y al publicarse se mueve a `PUBLICADOS/<yyyyMMdd>/` dentro de la misma bandeja. Arrancar migrando lo ya verificado del 08/12 (`Global.js` TEST/PROD, `MetricasMtto.cshtml` y `Custom.css` de TEST). Detalle y reglas acordadas en la conversación del 08/12/2026.
