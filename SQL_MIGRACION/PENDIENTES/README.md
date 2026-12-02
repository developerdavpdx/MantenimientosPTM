# PENDIENTES

Esta carpeta debe estar **sin scripts SQL** en estado normal. Este README es solo una referencia.

- Aquí solo deben vivir scripts SQL **por aplicar**.
- Al aplicarse en TEST_JUNIO_2026 y PTM_2022_FINAL, se mueven a `../APLICADOS/<schema>/`.
- Se registran en `../MIGRACIONES_APLICADAS.md`.
- Si un script se reemplaza, se mueve a `../OBSOLETO/` con encabezado `OBSOLETO - NO EJECUTAR`.

Regla: si hay algo aquí, es porque falta aplicarlo. Si no hay nada, todo está al día.

## Estado 2026-11-19 - SP de empleados aplicado en los 3 esquemas

- **Busqueda de empleados sin acentos:** aplicado en **DBADMIN**, **TEST_JUNIO_2026**
  y **PTM_2022_FINAL**. Verificado en DBADMIN: `VICTOR`, `victor` y `AGUILERA`
  devuelven al empleado; antes `VICTOR` daba 0 filas.
  - DBADMIN: `APLICADOS/DBADMIN/SpPdxMTTOBuscarEmpleados_ACENTOS_20261118.sql`
  - On-premise: `APLICADOS/<schema>/EMPLEADOS/SpPdxMTTOBuscarEmpleados_ACENTOS_20261118_ALTER.sql`
  - Respaldo previo: `SQL_ORIGINALES/SpPdxMTTOBuscarEmpleados_ANTES_ACENTOS_20261118.sql`
- **Backfill "Maquina detenida": DESCARTADO.** `PdxMTTOTParoProduccion` no tiene
  vinculo con las OT correctivas (los paros COR se registran a mano en Paros de
  Produccion), asi que no habia datos historicos que corregir. El fix del toggle
  ya esta en codigo.
- **Verificacion de SPs faltantes:** `../VERIFICACION/CHECK_SP_FALTANTES.sql` lista,
  por schema, los SPs que el codigo referencia y no existen.

## Aplicado 2026-11-23 - Almacén: centros de costos solo activos (SP)

- Los 3 schemas aplicados y validados. En TEST/PTM se requirió re-aplicar con la
  tabla `OPRC` **calificada con el schema** (el `ALTER` sin calificar fallaba en
  on-premise con "invalid table name: OPRC" según el currentSchema del ejecutor).
- El JS `solicitud_refacciones_refactor.js` publicado en 8081 y 8083 el mismo día.
## Contenido actual

**Pendiente: PTM_2022_FINAL (2026-12-01).** `ALMACEN/20261201_REFACCIONES_NO_SURTIDO_PTM_2022_FINAL.sql` — refacciones "No surtir" (`NO SURTIDO`) en los 5 SP de liberación. Solo `ALTER PROCEDURE`. Al aplicarlo hay que publicar 3 JS + la vista `SolicitudRefacciones.cshtml` + **el DLL** (el controller `ActualizarRefaccionOT` ya no repite el update de la OT).

**Pendiente: 2026-12-02 (refacciones / abreviatura Pager) — solo PTM_2022_FINAL.** En `PTM_2022_FINAL/ALMACEN/`:
- `20261202_ALMACEN_VALIDAR_SURTIDO_SAP_PTM_2022_FINAL.sql` — nuevo SP `SpPdxMTTOValidarSurtidoSAP` (candado contra salidas repetidas). `CREATE PROCEDURE`: aplicar una sola vez.
- `20261202_ALMACEN_CONCILIACION_OTMC-065_PTM_2022_FINAL.sql` — registra en la bitácora las 2 salidas de SAP de `OTMC-065` (`10244201` / `10244209`) que no se grabaron. Re-ejecutable; respaldo en `TMP_BAK_MOVS_OTMC065_20261202`. **Producción: requiere autorización.**
- `20261202_ALMACEN_REFACCIONES_CRITERIO_NETO_PTM_2022_FINAL.sql` — criterio **neto** (`salidas - devoluciones`) en 5 SP de balance/liberación.
- `20261202_ALMACEN_SOLICITANTE_COHERENTE_TEST_JUNIO_2026.sql` — (TEST y PTM) `SpPdxMTTOConsultaSolicitudesRefaccionesMP`: nombre, nómina, departamento y usuario del solicitante salen **del mismo renglón** (la solicitud más reciente) para que el vale no mezcle personas.
- `20261202_ALMACEN_LISTADO_REFACCIONES_ESTATUS_MIXTO_PTM_2022_FINAL.sql` — `SpPdxMTTOConsultaSolicitudesRefaccionesMP`: estatus por prioridad + contadores y, **incluido**, el arreglo del listado que duplicaba cantidades (reemplaza al `..._SIN_DUPLICAR_...`).

Ambos paquetes van con **DLL** + `solicitud_refacciones_refactor.js`.

**TEST_JUNIO_2026 (2026-12-02): aplicado y validado** (candado, conciliación, listado sin duplicar, criterio neto y estatus mixto) y movido a `../APLICADOS/TEST_JUNIO_2026/ALMACEN/`. El export de `ONPREMISE` de TEST ya se actualizó con las definiciones nuevas.

**TEST_JUNIO_2026: aplicado y validado en portal el 2026-12-01**; el script se movió a `../APLICADOS/TEST_JUNIO_2026/ALMACEN/`.

**PTM_2022_FINAL (paquete del 25/11): aplicado y movido a `../APLICADOS/PTM_2022_FINAL/`.**

**TEST_JUNIO_2026: aplicado el 2026-11-26 y movido a `../APLICADOS/TEST_JUNIO_2026/`**
(4 scripts: catalogo, normalizacion, fix de herramental INY y filtro de linea de metricas).
Verificado en el portal `:8081`: bitacoras con `LÍNEA N PVC` con acento, catalogo con
`LÍNEA 13/14/15 PVC` y los 6 JS publicados identicos al repo. El SP de metricas no se
pudo probar con datos porque TEST no tiene `HORAS_PROGRAMADAS` en noviembre.

**DBADMIN: no aplicado.** El trial de HANA Cloud quedo offline y el schema de desarrollo
dejo de usarse. Los 4 scripts se conservaron en
`../OBSOLETO/DBADMIN_NO_APLICADO_20261127/` por si se retoma (con su README y el orden
de ejecucion). No afecta a TEST ni a produccion.

**JS y vistas:** `SCRIPTJS_MIGRACION_RAPIDA/<schema>/` tiene los JS de produccion (mas correctivos y preventivos) y `VIEWS_MIGRACION_RAPIDA/<schema>/` las vistas `.cshtml` con el cache-busting por ticks. En DBADMIN la app corre desde el repo, pero las copias quedan para referencia/publicacion.

> 2026-11-25 (PTM): aplicados y movidos a `../APLICADOS/PTM_2022_FINAL/`:
> filtro de linea normalizado en los 4 SP de metricas, normalizacion de nombres
> de linea en las 4 bitacoras (`Linea N PVC` -> `LÍNEA N PVC` + `CLAVE_SYNC`),
> catalogo (`LÍNEA 13/14/15 PVC` con acento y alta de `LÍNEA 9 INY`) y limpieza de
> las horas de herramental manuales en INY (2 pasadas). Los 4 JS de produccion se
> publicaron en `:8083`; las copias de `../../../SCRIPTJS_MIGRACION_RAPIDA/PTM_2022_FINAL/`
> coinciden byte a byte con el repo.

> 2026-11-23: aplicados en los 3 schemas (DBADMIN, TEST_JUNIO_2026 y PTM_2022_FINAL) los 3 paquetes
> del día - SP de correctivos (bitácora solo con máquina detenida), 4 SPs de métricas (N° de paradas)
> y saneamiento de bitácoras - y publicados los 6 JS en 8081 y 8083. Respaldo previo de tablas+SPs
> en el on-premise; rollback adicional en `TMP_BAK_*_20261123` de cada schema.

> El SP `SpPdxMTTOBuscarArticulosBatch` se agrego a TEST_JUNIO_2026 el 2026-11-19
> y quedo en `../APLICADOS/TEST_JUNIO_2026/PRODUCCION/`. Con eso los 3 esquemas
> tienen el mismo conjunto de SPs; el unico faltante es
> `SpPdxMTTOAceptarReprogramacion`, que es codigo muerto.

> **DBADMIN, TEST_JUNIO_2026 y PTM_2022_FINAL: al dia.** Lo de esos schemas se
> aplico y se movio a `../APLICADOS/<schema>/`. Los scripts de `NWSCALE`
> (SQL Server `PtmNwScale2`) y `DBADMIN/PRODUCCION` tambien quedaron aplicados
> y estan en `../APLICADOS/NWSCALE/` y `../APLICADOS/DBADMIN/PRODUCCION/`.

> Los dos scripts de `PLANEACION` llevan **ambos cambios** del SP
> `SpPdxMTTOBuscarArticulos`: (1) INSUMOS via `P_GRUPOS_ART` y (2) el nuevo
> `ORDER BY` por relevancia. Se aplican en **un solo pase**; ya no existe la
> version `..._INSUMOS_20261118_ALTER.sql` (se renombro para evitar aplicar
> dos migraciones encadenadas sobre el mismo objeto).

Motivo: los SPs `SpPdxMTTOGetArticuloSalidaM` y `SpPdxMTTOGetSalidasPorOT`
deben devolver `CostoPromedio` (`OITM.AvgPrice`) para que la devolución a SAP
se valore con el costo promedio del artículo al momento de la devolución y el
modal lo muestre antes de confirmar.

## Regla on-premise

- En **TEST_JUNIO_2026** y **PTM_2022_FINAL** usar siempre **`ALTER PROCEDURE`**.
- **`CREATE OR REPLACE PROCEDURE` no funciona en on-premise**; solo se usa en HANA Cloud (`DBADMIN`).

## Aplicados 2026-11-17 - NWSCALE / DBADMIN (Tiempos Muertos)

### HANA Cloud (`DBADMIN`)

- `APLICADOS/DBADMIN/PRODUCCION/SpPdxMTTOBuscarArticulosBatch.sql`
  - Crea/reemplaza el SP batch de artículos (una sola llamada para `KgsDia`/`PesoMinimo`).
  - Verificación: `CALL "DBADMIN"."SpPdxMTTOBuscarArticulosBatch"('1');`

### On-premise (`PTM_2022_FINAL`)

- `PTM_2022_FINAL/PRODUCCION/SpPdxMTTOBuscarArticulosBatch_CREATE.sql`
  - Primera creación del SP en on-premise.
- `PTM_2022_FINAL/PRODUCCION/SpPdxMTTOBuscarArticulosBatch_ALTER.sql`
  - Usar si el SP ya existe (re-aplicación). En on-premise `CREATE OR REPLACE` no funciona; usar `ALTER PROCEDURE`.
- Verificación: `CALL "PTM_2022_FINAL"."SpPdxMTTOBuscarArticulosBatch"('1');`
- **Importante:** el C# resuelve el schema desde `AppSettings["Database"]`. El SP debe existir en el schema al que apunta el portal: `DBADMIN` (cloud) o `PTM_2022_FINAL` (on-premise).

### SQL Server NWSCALE (`PtmNwScale2`)

- `APLICADOS/NWSCALE/20261117_INDICES_NWSCALE.sql`
  - Crea los índices de `ProductoTerminados` y `EnvioScraps`. Incluye rollback al final.
  - Índices: `IX_PT_Fecha_Planta_Linea`, `IX_PT_Linea_Fecha`, `IX_PT_Turno_Fecha_Planta_Linea`, `IX_EnvioScraps_Fecha_Planta_Linea`.
- `APLICADOS/NWSCALE/PRUEBAS/20261117_TEST_DATA_NWSCALE.sql`
  - **Solo pruebas.** Inserta 15 registros del 15–17/11/2026 en `ProductoTerminados`.
  - Borrar: `DELETE FROM dbo.ProductoTerminados WHERE OrdenFabricacion = 'TEST-NWSCALE-20261117';`

### Código

- Publicar el DLL con los cambios de `ProduccionController` y `AccesoDatosPlaneacion` (commit `6e23f34`).

### Orden de aplicación

1. HANA Cloud: `SpPdxMTTOBuscarArticulosBatch.sql`.
2. SQL Server: `20261117_INDICES_NWSCALE.sql`.
3. (Opcional, solo pruebas) `20261117_TEST_DATA_NWSCALE.sql`.
4. Publicar el DLL.

### Verificación

- `CALL "DBADMIN"."SpPdxMTTOBuscarArticulosBatch"('1');` devuelve datos.
- Endpoint `GetProductoTerminadoNewScale` en ~1–2 s para un rango de 31 días.
- El grid muestra los pendientes de NWSCALE.

### Comportamiento esperado

- `@Corte = 4` devuelve un **resumen por producto/línea para todo el rango** (totales sumados y fecha más reciente). **Este es el comportamiento esperado**: el portal de NWSCALE muestra el resumen del rango así.
- Si en el futuro se requiere una fila por día, se puede cambiar a la estrategia día por día (con los índices nuevos, cada día tarda ~0.1–0.6 s).


## Pendientes 2026-11-18 — Tiempos Muertos / NWSCALE (TEST_JUNIO_2026)

**APLICADO en TEST_JUNIO_2026 el 2026-11-18.** Paquete movido a
`APLICADOS/TEST_JUNIO_2026/PRODUCCION/BITACORAS_TIEMPOS_MUERTOS/` (antes
`TIEMPOS_MUERTOS_NWSCALE/`).

- `00` respaldo (`*_BAK_20261118`), `01` columnas/backfill, `02` reporte, `03A` preview, `03` limpieza, `04` indices, `05`/`06` SPs, `07` verificacion.
- **Orden:** 00 -> 01 -> 02 -> 03A -> 03 -> 04 -> 05 -> 06 -> 07.
- **Antes del 03:** revisar 02 y 03A (0 filas sin `CLAVE_SYNC`; `SIN_ORIGEN` sin horas).
- **Despues:** publicar DLL + 5 JS + 4 vistas + `ParosProduccion` y probar en el portal.
- Es el mismo paquete ya aplicado/validado en `PTM_2022_FINAL` el 2026-11-17.

## Aplicados recientes

- **2026-11-17 - TIEMPOS MUERTOS / NWSCALE:** aplicado en `DBADMIN` y `PTM_2022_FINAL` (4 procesos).
  - Scripts en `APLICADOS/PTM_2022_FINAL/PRODUCCION/TIEMPOS_MUERTOS_NWSCALE/` (00 a 07).
  - Resultado 07 en PTM: 0 duplicados, 0 filas sin token, 4 indices unicos y 4 SPs de guardado con 4 parametros nuevos.
  - Filas PTM: PVC 251 (190 NWSCALE / 17 MANUAL / 44 LEGACY), INY 10, Corrugado 87, PEAD Liso 197.
  - **Código publicado en PTM el 18/11/2026:** DLL + 5 JS + 4 vistas + Paros.
- **2026-11-18 - CORRECTIVOS:** índices únicos por `NUMERO_ORDEN` + token de versión + `CONFLICTO`.
  - DBADMIN aplicado/validado en portal (borrador, segundo guardado y conflicto simulado).
  - PTM_2022_FINAL aplicado/validado el 18/11/2026: 0 duplicados, 2 índices y 1 validador.
  - TEST_JUNIO_2026 aplicado/validado el 18/11/2026: OT_MC_DUPS 0, MCG_DUPS 0, INDICES 2, VALIDADOR 1.
  - Scripts movidos a `APLICADOS/TEST_JUNIO_2026/PRODUCCION/CORRECTIVOS/`.
  - Detalle en `MIGRACIONES_APLICADAS.md`.

- **2026-11-17 - PREVENTIVOS:** indices unicos, SP de rutina atomico y control de concurrencia aplicados en `DBADMIN`, `PTM_2022_FINAL` y `TEST_JUNIO_2026`.
  Scripts en `APLICADOS/DBADMIN/PREVENTIVOS/`, `APLICADOS/PTM_2022_FINAL/PREVENTIVOS/` y `APLICADOS/TEST_JUNIO_2026/PREVENTIVOS/`.
  Detalle en `MIGRACIONES_APLICADAS.md`.

## Pendientes 2026-11-18 - METRICAS (Cumplimiento PM con las 3 firmas)

Aplicado en `DBADMIN`, `TEST_JUNIO_2026` y `PTM_2022_FINAL` (2026-11-18).

- TEST_JUNIO_2026: **aplicado** -> `APLICADOS/TEST_JUNIO_2026/METRICAS/`
  (4 `ALTER PROCEDURE "TEST_JUNIO_2026".SpPdxMTTOMetricasOEE_{PVC,PeadLiso,Corrugado,INY}`).
- PTM_2022_FINAL: **aplicado** -> `APLICADOS/PTM_2022_FINAL/METRICAS/`
  (4 `ALTER PROCEDURE "PTM_2022_FINAL".SpPdxMTTOMetricasOEE_{PVC,PeadLiso,Corrugado,INY}`).
- Verificacion: `SELECT PROCEDURE_NAME FROM SYS.PROCEDURES WHERE SCHEMA_NAME = '<schema>' AND PROCEDURE_NAME LIKE 'SpPdxMTTOMetricasOEE%' AND DEFINITION LIKE '%TIENE_3_FIRMAS%';` debe devolver 4 filas.
- Antes de aplicar, respaldar `SYS.PROCEDURES.DEFINITION` de los 4 SP (la consulta viene incluida en el script).
- Version previa respaldada en `../../SQL_ORIGINALES/SpPdxMTTOMetricasOEE_*_ANTES_3_FIRMAS_20261118.sql`.
- Detalle en `../MIGRACIONES_APLICADAS.md` (seccion 9).




