-- ============================================================================
--  SpPdxMTTOConsultaSolicitudesRefaccionesMP  -  listado SIN duplicar cantidades
--  Schema: TEST_JUNIO_2026   (ON-PREMISE - ALTER PROCEDURE)
--  Fecha: 2026-12-02
--
--  DEFECTO
--  El SP hacia LEFT JOIN directo a PdxMTTOMovimientosAlmacen (solo SALIDA).
--  Cada movimiento agregaba una fila a la solicitud, asi que SUM(SR."CANTIDAD")
--  contaba la solicitud una vez por cada salida, y
--  SUM(CASE WHEN ESTATUS = 'Atendida' THEN 1 ELSE 0 END) tambien:
--  las columnas "Cantidad" y "Atendidas" del listado crecian con cada salida.
--  Medido en TEST con OTMP-012: 10 -> 12 -> 15 despues de dos salidas (2 y 3 pzas).
--
--  CORRECCION
--  El JOIN de movimientos ahora va pre-agrupado por ID_SOLICITUD (una fila por
--  solicitud) y el indicador TOTAL_PENDIENTE_DEVOLUCION usa
--  MA."CANTIDAD_SALIDA" > 0 en lugar de MA."TIPO" = 'SALIDA'.
--
--  VERIFICACION despues de aplicar (TEST):
--    CALL "TEST_JUNIO_2026"."SpPdxMTTOConsultaSolicitudesRefaccionesMP"
--         (NULL, '2026-01-01', '2026-12-31', '1', NULL, NULL);
--    OTMP-012 debe devolver TOTAL_CANTIDAD = 10 y TOTAL_ATENDIDAS = 2
--    (antes de la correccion: 15 y 7).
--
--  VERSION ANTERIOR: export de HANA Studio (PROCEDURES SCHEMA TEST_JUNIO_2026).
-- ============================================================================
ALTER PROCEDURE "TEST_JUNIO_2026"."SpPdxMTTOConsultaSolicitudesRefaccionesMP"
(
    IN P_FILTRO_ORDEN        NVARCHAR(50),
    IN P_FILTRO_FECHA_INICIO DATE,
    IN P_FILTRO_FECHA_FIN    DATE,
    IN P_FILTRO_PLANTA       NVARCHAR(10),
    IN P_FILTRO_URGENCIA     NVARCHAR(20),
    IN P_FILTRO_REFACCION    NVARCHAR(50)
)
LANGUAGE SQLSCRIPT
SQL SECURITY INVOKER
AS
BEGIN
    SELECT
        SR."ORDEN_TRABAJO",
        COUNT(DISTINCT SR."ID_SOLICITUD") AS "TOTAL_SOLICITUDES",
        SUM(SR."CANTIDAD") AS "TOTAL_CANTIDAD",
        MIN(SR."FECHA_SOLICITUD") AS "FECHA_PRIMERA",
        MAX(SR."FECHA_SOLICITUD") AS "FECHA_ULTIMA",
        MAX(SR."NIVEL_URGENCIA") AS "NIVEL_URGENCIA",
        MAX(SR."ESTATUS") AS "ESTATUS",
        SUM(
            CASE
                WHEN SR."ESTATUS" = 'Atendida'
                THEN 1
                ELSE 0
            END
        ) AS "TOTAL_ATENDIDAS",
        MAX(SR."USUARIO_SOLICITA") AS "USUARIO_SOLICITA",
        MAX(IFNULL(EMP."firstName" || ' ' || EMP."lastName", '')) AS "NOMBRE_EMPLEADO",
        MAX(IFNULL(EMP."ExtEmpNo", '')) AS "NUMERO_EMPLEADO",
        MAX(IFNULL(DEPT."Name", '')) AS "DEPARTAMENTO",
        MAX(SR."USUARIO_ATIENDE") AS "USUARIO_ATIENDE",
        MAX(IFNULL(SC_AGG."FOLIO_COMPRA", ''))    AS "FOLIO_COMPRA",    -- ï¿½ï¿½
        MAX(IFNULL(SC_AGG."ESTATUS_COMPRA", ''))  AS "ESTATUS_COMPRA",  -- ï¿½ï¿½
        IFNULL(
            SUM(
                CASE
                    WHEN IFNULL(MA."CANTIDAD_SALIDA", 0) > 0
                    THEN SR."CANTIDAD"
                    ELSE 0
                END
            ), 0
        ) AS "TOTAL_PENDIENTE_DEVOLUCION"
    FROM "PdxMTTOMPSolicitudRefacciones" SR
    -- ï¿½Subquery pre-agrupado: concatena todos los folios y estatus por solicitud de refacciÃ³n
    LEFT JOIN (
        SELECT
            D2."ID_SOLICITUD_REFACCION",
            STRING_AGG(IFNULL(SC2."FOLIO_COMPRA", ''), ', ' ORDER BY SC2."FOLIO_COMPRA") AS "FOLIO_COMPRA",
            STRING_AGG(IFNULL(SC2."ESTATUS",       ''), ', ' ORDER BY SC2."FOLIO_COMPRA") AS "ESTATUS_COMPRA"
        FROM "PdxMTTOMPSolicitudCompraDetalle" D2
        JOIN "PdxMTTOMPSolicitudCompra" SC2
            ON SC2."ID_SOLICITUD_COMPRA" = D2."ID_SOLICITUD_COMPRA"
        WHERE SC2."FOLIO_COMPRA" IS NOT NULL
        GROUP BY D2."ID_SOLICITUD_REFACCION"
    ) SC_AGG
        ON SC_AGG."ID_SOLICITUD_REFACCION" = SR."ID_SOLICITUD"
    LEFT JOIN "OHEM" EMP
        ON LOWER(TRIM(EMP."email")) = LOWER(TRIM(SR."USUARIO_SOLICITA"))
    LEFT JOIN "OUDP" DEPT
        ON DEPT."Code" = EMP."dept"
    -- Subquery pre-agrupado: una fila por solicitud. El JOIN directo antes
    -- multiplicaba la solicitud por cada movimiento y SUM(SR.CANTIDAD)
    -- contaba de mas (columnas "Cantidad" y "Atendidas" del listado).
    LEFT JOIN (
        SELECT
            "ID_SOLICITUD",
            SUM("CANTIDAD_REAL") AS "CANTIDAD_SALIDA"
        FROM "PdxMTTOMovimientosAlmacen"
        WHERE "TIPO" = 'SALIDA'
          AND IFNULL("ESTATUS", 1) = 1
        GROUP BY "ID_SOLICITUD"
    ) MA
        ON MA."ID_SOLICITUD" = SR."ID_SOLICITUD"
    WHERE
        (:P_FILTRO_ORDEN IS NULL
            OR SR."ORDEN_TRABAJO" = :P_FILTRO_ORDEN)
        AND (:P_FILTRO_PLANTA IS NULL
            OR SR."PLANTA" = :P_FILTRO_PLANTA)
        AND (:P_FILTRO_URGENCIA IS NULL
            OR SR."NIVEL_URGENCIA" = :P_FILTRO_URGENCIA)
        AND (:P_FILTRO_REFACCION IS NULL
            OR SR."REFACCION_SOLICITADA" = :P_FILTRO_REFACCION)
        AND (
            :P_FILTRO_FECHA_INICIO IS NULL
            OR :P_FILTRO_FECHA_FIN IS NULL
            OR CAST(SR."FECHA_SOLICITUD" AS DATE)
                BETWEEN :P_FILTRO_FECHA_INICIO
                    AND :P_FILTRO_FECHA_FIN
        )
    GROUP BY
        SR."ORDEN_TRABAJO"
    ORDER BY
        MAX(SR."FECHA_SOLICITUD") DESC;
END