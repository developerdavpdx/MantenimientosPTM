-- ============================================================================
--  VERIFICACION - Solicitudes de refaccion insertadas HOY en PTM_2022_FINAL
--  Fecha: 2026-12-05
--
--  Objetivo: confirmar que "Solicitar Refaccion" volvio a funcionar en
--  produccion despues de publicar el kit 20261205_1000 (bandera
--  TipoRefaccionHabilitado apagada => firma anterior del SP).
--
--  Solo lectura. La fecha se calcula en hora de Mexico (UTC-6), igual que
--  como la guarda el portal (ADD_SECONDS(CURRENT_UTCTIMESTAMP, -6*3600)).
-- ============================================================================

SET SCHEMA "PTM_2022_FINAL";

-- 1) Resumen de hoy
SELECT
    COUNT(*)                                          AS "TOTAL_SOLICITUDES",
    COUNT(DISTINCT "ORDEN_TRABAJO")                   AS "OTS",
    COUNT(DISTINCT "USUARIO_SOLICITA")                AS "USUARIOS",
    MIN("FECHA_SOLICITUD")                            AS "PRIMERA",
    MAX("FECHA_SOLICITUD")                            AS "ULTIMA"
FROM "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones"
WHERE CAST("FECHA_SOLICITUD" AS DATE) = CAST(ADD_SECONDS(CURRENT_UTCTIMESTAMP, -6*3600) AS DATE);

-- 2) Detalle de hoy (si hay)
SELECT
    "ID_SOLICITUD",
    "ORDEN_TRABAJO",
    "REFACCION_SOLICITADA",
    "CANTIDAD",
    "ESTATUS",
    "USUARIO_SOLICITA",
    "TIPO",
    TO_VARCHAR("FECHA_SOLICITUD", 'DD/MM/YYYY HH24:MI:SS') AS "FECHA_SOLICITUD"
FROM "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones"
WHERE CAST("FECHA_SOLICITUD" AS DATE) = CAST(ADD_SECONDS(CURRENT_UTCTIMESTAMP, -6*3600) AS DATE)
ORDER BY "FECHA_SOLICITUD" DESC;

-- 3) Ultimas 10 solicitudes (para ver si hay actividad reciente)
SELECT
    "ID_SOLICITUD",
    "ORDEN_TRABAJO",
    "REFACCION_SOLICITADA",
    "ESTATUS",
    "USUARIO_SOLICITA",
    TO_VARCHAR("FECHA_SOLICITUD", 'DD/MM/YYYY HH24:MI:SS') AS "FECHA_SOLICITUD"
FROM "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones"
ORDER BY "FECHA_SOLICITUD" DESC
LIMIT 10;

-- 4) Estado del script pendiente: debe dar 0 filas (la columna aun no existe)
SELECT "COLUMN_NAME"
FROM SYS.TABLE_COLUMNS
WHERE SCHEMA_NAME = 'PTM_2022_FINAL'
  AND TABLE_NAME  = 'PdxMTTOMPSolicitudRefacciones'
  AND COLUMN_NAME = 'TIPO_REFACCION';

-- ============================================================================
-- 5) Solicitudes de AYER (hora Mexico)
--    Cambia el -1 por -2, -3... para dias anteriores.
-- ============================================================================
SELECT
    COUNT(*)                                          AS "TOTAL_SOLICITUDES",
    COUNT(DISTINCT "ORDEN_TRABAJO")                   AS "OTS",
    MIN("FECHA_SOLICITUD")                            AS "PRIMERA",
    MAX("FECHA_SOLICITUD")                            AS "ULTIMA"
FROM "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones"
WHERE "FECHA_SOLICITUD" >= ADD_DAYS(CAST(ADD_SECONDS(CURRENT_UTCTIMESTAMP, -6*3600) AS DATE), -1)
  AND "FECHA_SOLICITUD" <  CAST(ADD_SECONDS(CURRENT_UTCTIMESTAMP, -6*3600) AS DATE);

SELECT
    "ID_SOLICITUD",
    "ORDEN_TRABAJO",
    "REFACCION_SOLICITADA",
    "CANTIDAD",
    "ESTATUS",
    "USUARIO_SOLICITA",
    TO_VARCHAR("FECHA_SOLICITUD", 'DD/MM/YYYY HH24:MI:SS') AS "FECHA_SOLICITUD"
FROM "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones"
WHERE "FECHA_SOLICITUD" >= ADD_DAYS(CAST(ADD_SECONDS(CURRENT_UTCTIMESTAMP, -6*3600) AS DATE), -1)
  AND "FECHA_SOLICITUD" <  CAST(ADD_SECONDS(CURRENT_UTCTIMESTAMP, -6*3600) AS DATE)
ORDER BY "FECHA_SOLICITUD" DESC;
