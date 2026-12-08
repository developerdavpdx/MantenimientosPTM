-- ============================================================================
-- SpPdxMTTOMetricasOEE_PorLineaMes
-- Reporte Excel de Metricas (MTTR / MTBF / Disponibilidad tecnica por linea y mes)
--
-- 2026-12-08
--
-- QUE HACE
--   Devuelve las BASES de calculo por (proceso, linea, anio, mes) para que el
--   portal calcule MTTR, MTBF, DT y los componentes del OEE con la MISMA
--   formula de LogicaMetricas. Es de solo lectura y NO modifica los 4 SP del
--   dashboard (SpPdxMTTOMetricasOEE_PVC / _PeadLiso / _Corrugado / _INY).
--
-- POR QUE NO SE LLAMAN LOS 4 SP POR CADA LINEA
--   Cada llamada abre su propia conexion HANA; 14 lineas x 12 meses x proceso
--   son ~300 conexiones (1-2 minutos). Este SP resuelve todo el periodo en una
--   sola pasada por tabla.
--
-- PARIDAD CON EL DASHBOARD (validar al aplicar)
--   HORAS_PARO, N_OTMC, CAP_DISPONIBLE y CAP_PRODUCTIVA replican EXACTAMENTE
--   el CASE de clasificacion, el conteo de "OTMC-" y el filtro
--   KG_HR_PRODUCTO > 0 de los 4 SP del dashboard. Agrupado por linea y mes, la
--   suma de las lineas de un mes debe dar el valor del dashboard sin filtro de
--   linea (referencias documentadas en esos SP):
--     - sept/2026 PVC todas las lineas: Disponibilidad OEE = 57.53
--     - sept/2026 PVC LINEA 1:          Disponibilidad OEE = 41.74
--
-- COLUMNAS DE SALIDA (bases, sin KPIs)
--   PROCESO, LINEA, ANIO, MES,
--   HORAS_PROGRAMADAS, TIEMPO_DISPONIBLE, TIEMPO_PRODUCTIVO,
--   HORAS_PARO, N_OTMC,
--   CAP_DISPONIBLE, CAP_PRODUCTIVA, KG_NETOS, KG_BRUTOS
--
-- KPIs (los calcula el portal, no el SP):
--   MTTR = HORAS_PARO / N_OTMC                     (sin paradas -> 0)
--   MTBF = (TIEMPO_DISPONIBLE - HORAS_PARO) / N_OTMC (sin paradas -> TIEMPO_DISPONIBLE)
--   DT   = MTBF / (MTBF + MTTR) * 100
--   Disp. OEE = CAP_PRODUCTIVA / CAP_DISPONIBLE * 100
--
-- NOTA: solo devuelve lineas/meses CON bitacora. El portal deja la celda vacia
--       cuando no hay fila (sin datos != sin fallas).
-- ============================================================================

CREATE PROCEDURE "TEST_JUNIO_2026"."SpPdxMTTOMetricasOEE_PorLineaMes" (
    IN P_FECHA_INICIO  DATE,
    IN P_FECHA_FIN     DATE,
    IN P_PLANTA        INT          DEFAULT NULL,
    IN P_PROCESO       NVARCHAR(20) DEFAULT NULL,
    IN P_CLASIFICACION NVARCHAR(50) DEFAULT NULL
)
LANGUAGE SQLSCRIPT
SQL SECURITY INVOKER
AS
BEGIN

WITH

-- ----------------------------------------------------------------------------
-- ITEM por proceso: una fila por registro de bitacora, con las bases ya
-- resueltas (mismos CASE que el SP del dashboard).
-- ----------------------------------------------------------------------------
PVC_ITEM AS (
    SELECT
        'PVC' AS "PROCESO",
        REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(UPPER(TRIM("LINEA")),'Á','A'),'É','E'),'Í','I'),'Ó','O'),'Ú','U') AS "LINEA",
        YEAR("FECHA")  AS "ANIO",
        MONTH("FECHA") AS "MES",
        IFNULL("HORAS_PROGRAMADAS", 0) AS "HORAS_PROGRAMADAS",
        IFNULL("TIEMPO_DISPONIBLE", 0) AS "TIEMPO_DISPONIBLE",
        IFNULL("TIEMPO_PRODUCTIVO", 0) AS "TIEMPO_PRODUCTIVO",
        CASE
            WHEN :P_CLASIFICACION = 'MANTENIMIENTO' THEN IFNULL("MTTO_CORRECTIVOS", 0)
            WHEN :P_CLASIFICACION = 'HERRAMENTALES' THEN IFNULL("HERRAMENTAL", 0)
            ELSE IFNULL("MTTO_CORRECTIVOS", 0) + IFNULL("HERRAMENTAL", 0)
        END AS "HORAS_PARO",
        CASE
            WHEN :P_CLASIFICACION = 'MANTENIMIENTO'
                 AND IFNULL("MTTO_CORRECTIVOS", 0) = 0 THEN 0
            WHEN :P_CLASIFICACION = 'HERRAMENTALES'
                 AND IFNULL("HERRAMENTAL", 0) = 0 THEN 0
            WHEN :P_CLASIFICACION IS NULL
                 AND IFNULL("MTTO_CORRECTIVOS", 0) + IFNULL("HERRAMENTAL", 0) = 0 THEN 0
            ELSE IFNULL(OCCURRENCES_REGEXPR('OTMC-' IN TO_NVARCHAR("OTMC")), 0)
        END AS "N_OTMC",
        CASE WHEN IFNULL("KG_HR_PRODUCTO", 0) > 0
             THEN IFNULL("KG_POR_TIEMPO_DISPONIBLE", 0) ELSE 0 END AS "CAP_DISPONIBLE",
        CASE WHEN IFNULL("KG_HR_PRODUCTO", 0) > 0
             THEN IFNULL("TIEMPO_PRODUCTIVO", 0) * "KG_HR_PRODUCTO" ELSE 0 END AS "CAP_PRODUCTIVA",
        IFNULL("PRODUCCION_NETA_REAL", 0) AS "KG_NETOS",
        IFNULL("PRODUCCION_NETA_REAL", 0) + IFNULL("TOTAL_SCRAP_KG", 0) AS "KG_BRUTOS"
    FROM "PdxMTTOTiemposMuertosProduccionPVC"
    WHERE "ESTATUS" = 'A'
      AND ((:P_FECHA_INICIO IS NULL OR :P_FECHA_FIN IS NULL)
           OR ("FECHA" BETWEEN :P_FECHA_INICIO AND :P_FECHA_FIN))
      AND (:P_PLANTA IS NULL OR "PLANTA" = TO_NVARCHAR(:P_PLANTA))
      AND "LINEA" IS NOT NULL
      AND TRIM("LINEA") <> ''
),

PEADLISO_ITEM AS (
    SELECT
        'PEAD_LISO' AS "PROCESO",
        REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(UPPER(TRIM("LINEA")),'Á','A'),'É','E'),'Í','I'),'Ó','O'),'Ú','U') AS "LINEA",
        YEAR("FECHA")  AS "ANIO",
        MONTH("FECHA") AS "MES",
        IFNULL("HORAS_PROGRAMADAS", 0) AS "HORAS_PROGRAMADAS",
        IFNULL("TIEMPO_DISPONIBLE", 0) AS "TIEMPO_DISPONIBLE",
        IFNULL("TIEMPO_PRODUCTIVO", 0) AS "TIEMPO_PRODUCTIVO",
        CASE
            WHEN :P_CLASIFICACION = 'MANTENIMIENTO' THEN IFNULL("TIEMPO_MUERTO_CORRECTIVOS", 0)
            WHEN :P_CLASIFICACION = 'HERRAMENTALES' THEN IFNULL("TIEMPO_MUERTO_HERRAMENTALES", 0)
            ELSE IFNULL("TIEMPO_MUERTO_CORRECTIVOS", 0) + IFNULL("TIEMPO_MUERTO_HERRAMENTALES", 0)
        END AS "HORAS_PARO",
        CASE
            WHEN :P_CLASIFICACION = 'MANTENIMIENTO'
                 AND IFNULL("TIEMPO_MUERTO_CORRECTIVOS", 0) = 0 THEN 0
            WHEN :P_CLASIFICACION = 'HERRAMENTALES'
                 AND IFNULL("TIEMPO_MUERTO_HERRAMENTALES", 0) = 0 THEN 0
            WHEN :P_CLASIFICACION IS NULL
                 AND IFNULL("TIEMPO_MUERTO_CORRECTIVOS", 0) + IFNULL("TIEMPO_MUERTO_HERRAMENTALES", 0) = 0 THEN 0
            ELSE IFNULL(OCCURRENCES_REGEXPR('OTMC-' IN TO_NVARCHAR("OTMC")), 0)
        END AS "N_OTMC",
        CASE WHEN IFNULL("KG_HR_PRODUCTO", 0) > 0
             THEN IFNULL("KG_POR_TIEMPO_DISPONIBLE", 0) ELSE 0 END AS "CAP_DISPONIBLE",
        CASE WHEN IFNULL("KG_HR_PRODUCTO", 0) > 0
             THEN IFNULL("TIEMPO_PRODUCTIVO", 0) * "KG_HR_PRODUCTO" ELSE 0 END AS "CAP_PRODUCTIVA",
        IFNULL("PRODUCCION_NETA", 0) AS "KG_NETOS",
        IFNULL("PRODUCCION_NETA", 0) + IFNULL("TOTAL_SCRAP", 0) AS "KG_BRUTOS"
    FROM "PdxMTTOTiemposMuertosProduccionPeadLiso"
    WHERE "ESTATUS" = 'A'
      AND ((:P_FECHA_INICIO IS NULL OR :P_FECHA_FIN IS NULL)
           OR ("FECHA" BETWEEN :P_FECHA_INICIO AND :P_FECHA_FIN))
      AND (:P_PLANTA IS NULL OR "PLANTA" = TO_NVARCHAR(:P_PLANTA))
      AND "LINEA" IS NOT NULL
      AND TRIM("LINEA") <> ''
),

CORRUGADO_ITEM AS (
    SELECT
        'PEAD_CORR' AS "PROCESO",
        REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(UPPER(TRIM("LINEA")),'Á','A'),'É','E'),'Í','I'),'Ó','O'),'Ú','U') AS "LINEA",
        YEAR("FECHA")  AS "ANIO",
        MONTH("FECHA") AS "MES",
        IFNULL("HORAS_PROGRAMADAS", 0) AS "HORAS_PROGRAMADAS",
        IFNULL("TIEMPO_DISPONIBLE", 0) AS "TIEMPO_DISPONIBLE",
        IFNULL("TIEMPO_PRODUCTIVO", 0) AS "TIEMPO_PRODUCTIVO",
        CASE
            WHEN :P_CLASIFICACION = 'MANTENIMIENTO' THEN IFNULL("TIEMPO_MUERTO_CORRECTIVOS", 0)
            WHEN :P_CLASIFICACION = 'HERRAMENTALES' THEN IFNULL("TIEMPO_MUERTO_HERRAMENTALES", 0)
            ELSE IFNULL("TIEMPO_MUERTO_CORRECTIVOS", 0) + IFNULL("TIEMPO_MUERTO_HERRAMENTALES", 0)
        END AS "HORAS_PARO",
        CASE
            WHEN :P_CLASIFICACION = 'MANTENIMIENTO'
                 AND IFNULL("TIEMPO_MUERTO_CORRECTIVOS", 0) = 0 THEN 0
            WHEN :P_CLASIFICACION = 'HERRAMENTALES'
                 AND IFNULL("TIEMPO_MUERTO_HERRAMENTALES", 0) = 0 THEN 0
            WHEN :P_CLASIFICACION IS NULL
                 AND IFNULL("TIEMPO_MUERTO_CORRECTIVOS", 0) + IFNULL("TIEMPO_MUERTO_HERRAMENTALES", 0) = 0 THEN 0
            ELSE IFNULL(OCCURRENCES_REGEXPR('OTMC-' IN TO_NVARCHAR("OTMC")), 0)
        END AS "N_OTMC",
        CASE WHEN IFNULL("KG_HR_PRODUCTO", 0) > 0
             THEN IFNULL("KG_POR_TIEMPO_DISPONIBLE", 0) ELSE 0 END AS "CAP_DISPONIBLE",
        CASE WHEN IFNULL("KG_HR_PRODUCTO", 0) > 0
             THEN IFNULL("TIEMPO_PRODUCTIVO", 0) * "KG_HR_PRODUCTO" ELSE 0 END AS "CAP_PRODUCTIVA",
        IFNULL("PRODUCCION_NETA", 0) AS "KG_NETOS",
        IFNULL("PRODUCCION_NETA", 0) + IFNULL("SCRAP_TOTAL", 0) AS "KG_BRUTOS"
    FROM "PdxMTTOTiemposMuertosProduccionCorrugado"
    WHERE "ESTATUS" = 'A'
      AND ((:P_FECHA_INICIO IS NULL OR :P_FECHA_FIN IS NULL)
           OR ("FECHA" BETWEEN :P_FECHA_INICIO AND :P_FECHA_FIN))
      AND (:P_PLANTA IS NULL OR "PLANTA" = :P_PLANTA)
      AND "LINEA" IS NOT NULL
      AND TRIM("LINEA") <> ''
),

INY_ITEM AS (
    SELECT
        'INY' AS "PROCESO",
        REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(UPPER(TRIM("LINEA")),'Á','A'),'É','E'),'Í','I'),'Ó','O'),'Ú','U') AS "LINEA",
        YEAR("FECHA")  AS "ANIO",
        MONTH("FECHA") AS "MES",
        IFNULL("HORAS_PROGRAMADAS", 0) AS "HORAS_PROGRAMADAS",
        IFNULL("TIEMPO_DISPONIBLE", 0) AS "TIEMPO_DISPONIBLE",
        IFNULL("TIEMPO_PRODUCTIVO", 0) AS "TIEMPO_PRODUCTIVO",
        CASE
            WHEN :P_CLASIFICACION = 'MANTENIMIENTO' THEN IFNULL("TIEMPO_MUERTO_CORRECTIVOS", 0)
            WHEN :P_CLASIFICACION = 'HERRAMENTALES' THEN IFNULL("TIEMPO_MUERTO_HERRAMENTALES", 0)
            ELSE IFNULL("TIEMPO_MUERTO_CORRECTIVOS", 0) + IFNULL("TIEMPO_MUERTO_HERRAMENTALES", 0)
        END AS "HORAS_PARO",
        CASE
            WHEN :P_CLASIFICACION = 'MANTENIMIENTO'
                 AND IFNULL("TIEMPO_MUERTO_CORRECTIVOS", 0) = 0 THEN 0
            WHEN :P_CLASIFICACION = 'HERRAMENTALES'
                 AND IFNULL("TIEMPO_MUERTO_HERRAMENTALES", 0) = 0 THEN 0
            WHEN :P_CLASIFICACION IS NULL
                 AND IFNULL("TIEMPO_MUERTO_CORRECTIVOS", 0) + IFNULL("TIEMPO_MUERTO_HERRAMENTALES", 0) = 0 THEN 0
            ELSE IFNULL(OCCURRENCES_REGEXPR('OTMC-' IN TO_NVARCHAR("OTMC")), 0)
        END AS "N_OTMC",
        CASE WHEN IFNULL("KG_HR_PRODUCTO", 0) > 0
             THEN IFNULL("KG_POR_TIEMPO_DISPONIBLE", 0) ELSE 0 END AS "CAP_DISPONIBLE",
        CASE WHEN IFNULL("KG_HR_PRODUCTO", 0) > 0
             THEN IFNULL("TIEMPO_PRODUCTIVO", 0) * "KG_HR_PRODUCTO" ELSE 0 END AS "CAP_PRODUCTIVA",
        IFNULL("PRODUCCION_NETA", 0) AS "KG_NETOS",
        IFNULL("PRODUCCION_NETA", 0) + IFNULL("TOTAL_SCRAP", 0) AS "KG_BRUTOS"
    FROM "PdxMTTOTiemposMuertosProduccionINY"
    WHERE "ESTATUS" = 'A'
      AND ((:P_FECHA_INICIO IS NULL OR :P_FECHA_FIN IS NULL)
           OR ("FECHA" BETWEEN :P_FECHA_INICIO AND :P_FECHA_FIN))
      AND (:P_PLANTA IS NULL OR "PLANTA" = TO_NVARCHAR(:P_PLANTA))
      AND "LINEA" IS NOT NULL
      AND TRIM("LINEA") <> ''
),

-- ----------------------------------------------------------------------------
-- BASE: union de los 4 procesos (mismo orden de columnas)
-- ----------------------------------------------------------------------------
BASE AS (
    SELECT * FROM PVC_ITEM
    UNION ALL
    SELECT * FROM PEADLISO_ITEM
    UNION ALL
    SELECT * FROM CORRUGADO_ITEM
    UNION ALL
    SELECT * FROM INY_ITEM
),

-- ----------------------------------------------------------------------------
-- RESUMEN: agregacion por proceso + linea + mes
-- ----------------------------------------------------------------------------
RESUMEN AS (
    SELECT
        "PROCESO",
        "LINEA",
        "ANIO",
        "MES",
        SUM("HORAS_PROGRAMADAS") AS "HORAS_PROGRAMADAS",
        SUM("TIEMPO_DISPONIBLE") AS "TIEMPO_DISPONIBLE",
        SUM("TIEMPO_PRODUCTIVO") AS "TIEMPO_PRODUCTIVO",
        SUM("HORAS_PARO")        AS "HORAS_PARO",
        SUM("N_OTMC")            AS "N_OTMC",
        SUM("CAP_DISPONIBLE")    AS "CAP_DISPONIBLE",
        SUM("CAP_PRODUCTIVA")    AS "CAP_PRODUCTIVA",
        SUM("KG_NETOS")          AS "KG_NETOS",
        SUM("KG_BRUTOS")         AS "KG_BRUTOS"
    FROM BASE
    WHERE (:P_PROCESO IS NULL OR :P_PROCESO = '' OR "PROCESO" = :P_PROCESO)
    GROUP BY "PROCESO", "LINEA", "ANIO", "MES"
)

SELECT
    "PROCESO",
    "LINEA",
    "ANIO",
    "MES",
    "HORAS_PROGRAMADAS",
    "TIEMPO_DISPONIBLE",
    "TIEMPO_PRODUCTIVO",
    "HORAS_PARO",
    "N_OTMC",
    "CAP_DISPONIBLE",
    "CAP_PRODUCTIVA",
    "KG_NETOS",
    "KG_BRUTOS"
FROM RESUMEN
ORDER BY "PROCESO", "ANIO", "MES", "LINEA";
END;

-- ============================================================================
-- VERIFICACION (ejecutar despues de crear el SP)
-- ============================================================================
-- 1) El SP existe
-- SELECT PROCEDURE_NAME FROM SYS.PROCEDURES
--  WHERE SCHEMA_NAME = 'TEST_JUNIO_2026'
--    AND PROCEDURE_NAME = 'SpPdxMTTOMetricasOEE_PorLineaMes';
--
-- 2) Una fila por linea y mes (septiembre 2026, PVC planta 1)
-- CALL "TEST_JUNIO_2026"."SpPdxMTTOMetricasOEE_PorLineaMes"('2026-09-01','2026-09-30', 1, 'PVC', NULL);
--
-- 3) Cuadre contra el dashboard (septiembre 2026, PVC, todas las lineas):
--    Disponibilidad OEE = SUM(CAP_PRODUCTIVA) / SUM(CAP_DISPONIBLE) * 100 = 57.53
--    LINEA 1 PVC      = 41.74
-- SELECT SUM("CAP_PRODUCTIVA") / SUM("CAP_DISPONIBLE") * 100 AS DISP_OEE
--   FROM (SELECT * FROM ... ) -- usar el CALL del punto 2 para revisar por linea
-- ============================================================================
