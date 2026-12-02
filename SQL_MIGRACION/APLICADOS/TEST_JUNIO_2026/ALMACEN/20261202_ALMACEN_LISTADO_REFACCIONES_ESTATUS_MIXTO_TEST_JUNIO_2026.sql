-- ============================================================================
--  SpPdxMTTOConsultaSolicitudesRefaccionesMP  -  ESTATUS CONSOLIDADO POR PRIORIDAD
--  Schema: TEST_JUNIO_2026   (ON-PREMISE - ALTER PROCEDURE)
--  Fecha: 2026-12-02
--
--  DEFECTO
--  El listado tomaba MAX(SR."ESTATUS") por OT: es una comparacion ALFABETICA,
--  asi que una sola linea "NO SURTIDO" pintaba la OT completa como NO SURTIDO
--  aunque las demas estuvieran Atendidas (caso OTMP-012: 4 atendidas + 1 no surtida).
--  Ademas "Atendidas" contaba ESTATUS = 'Atendida', sin mirar el neto real.
--
--  CORRECCION
--  - Se clasifica CADA linea con el criterio NETO (salidas - devoluciones):
--        NO SURTIDO / DEVUELTA / ATENDIDA / PARCIAL / PENDIENTE
--  - "ESTATUS" de la OT se calcula por PRIORIDAD:
--        Pendiente > Parcial > No surtido > Devuelta > Atendida
--  - Se agregan contadores por estado para que el portal muestre
--        "Atendida 4/5"  +  tooltip con el desglose.
--  - TOTAL_PENDIENTE_DEVOLUCION sigue significando "cantidad de lineas que ya
--    salieron y aun no se devuelven del todo" (habilita el boton de devolucion).
--
--  VERIFICACION despues de aplicar (TEST):
--    CALL "TEST_JUNIO_2026"."SpPdxMTTOConsultaSolicitudesRefaccionesMP"
--         (NULL, '2026-01-01', '2026-12-31', '1', NULL, NULL);
--    OTMP-012 -> ESTATUS 'No surtido', TOTAL_ATENDIDAS 3, TOTAL_NO_SURTIDAS 1,
--                TOTAL_PENDIENTES 0, TOTAL_CANTIDAD 10, TOTAL_SOLICITUDES 5.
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
        T."ORDEN_TRABAJO",
        COUNT(*)                              AS "TOTAL_SOLICITUDES",
        SUM(T."CANTIDAD")                     AS "TOTAL_CANTIDAD",
        MIN(T."FECHA_SOLICITUD")              AS "FECHA_PRIMERA",
        MAX(T."FECHA_SOLICITUD")              AS "FECHA_ULTIMA",
        MAX(T."NIVEL_URGENCIA")               AS "NIVEL_URGENCIA",

        -- Estado consolidado por PRIORIDAD (antes MAX alfabetico)
        CASE
            WHEN SUM(CASE WHEN T."ESTADO_LINEA" = 'PENDIENTE'  THEN 1 ELSE 0 END) > 0 THEN 'Pendiente'
            WHEN SUM(CASE WHEN T."ESTADO_LINEA" = 'PARCIAL'    THEN 1 ELSE 0 END) > 0 THEN 'Parcial'
            WHEN SUM(CASE WHEN T."ESTADO_LINEA" = 'NO SURTIDO' THEN 1 ELSE 0 END) > 0 THEN 'No surtido'
            WHEN SUM(CASE WHEN T."ESTADO_LINEA" = 'DEVUELTA'   THEN 1 ELSE 0 END) > 0 THEN 'Devuelta'
            ELSE 'Atendida'
        END                                   AS "ESTATUS",

        SUM(CASE WHEN T."ESTADO_LINEA" = 'ATENDIDA'   THEN 1 ELSE 0 END) AS "TOTAL_ATENDIDAS",
        SUM(CASE WHEN T."ESTADO_LINEA" = 'PARCIAL'    THEN 1 ELSE 0 END) AS "TOTAL_PARCIALES",
        SUM(CASE WHEN T."ESTADO_LINEA" = 'PENDIENTE'  THEN 1 ELSE 0 END) AS "TOTAL_PENDIENTES",
        SUM(CASE WHEN T."ESTADO_LINEA" = 'NO SURTIDO' THEN 1 ELSE 0 END) AS "TOTAL_NO_SURTIDAS",
        SUM(CASE WHEN T."ESTADO_LINEA" = 'DEVUELTA'   THEN 1 ELSE 0 END) AS "TOTAL_DEVUELTAS",

        MAX(T."USUARIO_SOLICITA")             AS "USUARIO_SOLICITA",
        MAX(T."NOMBRE_EMPLEADO")              AS "NOMBRE_EMPLEADO",
        MAX(T."NUMERO_EMPLEADO")              AS "NUMERO_EMPLEADO",
        MAX(T."DEPARTAMENTO")                 AS "DEPARTAMENTO",
        MAX(T."USUARIO_ATIENDE")              AS "USUARIO_ATIENDE",
        MAX(IFNULL(T."FOLIO_COMPRA", ''))     AS "FOLIO_COMPRA",
        MAX(IFNULL(T."ESTATUS_COMPRA", ''))   AS "ESTATUS_COMPRA",

        -- Cantidad de las lineas que ya salieron y aun no se devuelven por completo
        IFNULL(SUM(
            CASE
                WHEN IFNULL(T."CANTIDAD_SALIDA", 0) > 0
                 AND IFNULL(T."CANTIDAD_DEVOLUCION", 0) < IFNULL(T."CANTIDAD_SALIDA", 0)
                THEN T."CANTIDAD"
                ELSE 0
            END
        ), 0)                                 AS "TOTAL_PENDIENTE_DEVOLUCION"

    FROM
    (
        SELECT
            SR."ID_SOLICITUD",
            SR."ORDEN_TRABAJO",
            SR."CANTIDAD",
            SR."FECHA_SOLICITUD",
            SR."NIVEL_URGENCIA",
            SR."USUARIO_SOLICITA",
            SR."USUARIO_ATIENDE",
            IFNULL(EMP."firstName" || ' ' || EMP."lastName", '') AS "NOMBRE_EMPLEADO",
            IFNULL(EMP."ExtEmpNo", '')                          AS "NUMERO_EMPLEADO",
            IFNULL(DEPT."Name", '')                             AS "DEPARTAMENTO",
            SC_AGG."FOLIO_COMPRA",
            SC_AGG."ESTATUS_COMPRA",
            IFNULL(MA."CANTIDAD_SALIDA",     0)                 AS "CANTIDAD_SALIDA",
            IFNULL(MA."CANTIDAD_DEVOLUCION", 0)                 AS "CANTIDAD_DEVOLUCION",

            -- Clasificacion NETO de la linea
            CASE
                WHEN UPPER(SR."ESTATUS") IN ('ELIMINADA', 'CERRADA', 'NO SURTIDO')
                    THEN 'NO SURTIDO'
                WHEN IFNULL(MA."CANTIDAD_SALIDA", 0) > 0
                 AND IFNULL(MA."CANTIDAD_DEVOLUCION", 0) >= IFNULL(MA."CANTIDAD_SALIDA", 0)
                    THEN 'DEVUELTA'
                WHEN (IFNULL(MA."CANTIDAD_SALIDA", 0) - IFNULL(MA."CANTIDAD_DEVOLUCION", 0)) >= SR."CANTIDAD"
                    THEN 'ATENDIDA'
                WHEN (IFNULL(MA."CANTIDAD_SALIDA", 0) - IFNULL(MA."CANTIDAD_DEVOLUCION", 0)) > 0
                    THEN 'PARCIAL'
                ELSE 'PENDIENTE'
            END                                                 AS "ESTADO_LINEA"

        FROM "TEST_JUNIO_2026"."PdxMTTOMPSolicitudRefacciones" SR

        -- Folios de compra pre-agrupados
        LEFT JOIN (
            SELECT
                D2."ID_SOLICITUD_REFACCION",
                STRING_AGG(IFNULL(SC2."FOLIO_COMPRA", ''), ', ' ORDER BY SC2."FOLIO_COMPRA") AS "FOLIO_COMPRA",
                STRING_AGG(IFNULL(SC2."ESTATUS",       ''), ', ' ORDER BY SC2."FOLIO_COMPRA") AS "ESTATUS_COMPRA"
            FROM "TEST_JUNIO_2026"."PdxMTTOMPSolicitudCompraDetalle" D2
            JOIN "TEST_JUNIO_2026"."PdxMTTOMPSolicitudCompra" SC2
                ON SC2."ID_SOLICITUD_COMPRA" = D2."ID_SOLICITUD_COMPRA"
            WHERE SC2."FOLIO_COMPRA" IS NOT NULL
            GROUP BY D2."ID_SOLICITUD_REFACCION"
        ) SC_AGG
            ON SC_AGG."ID_SOLICITUD_REFACCION" = SR."ID_SOLICITUD"

        LEFT JOIN "TEST_JUNIO_2026"."OHEM" EMP
            ON LOWER(TRIM(EMP."email")) = LOWER(TRIM(SR."USUARIO_SOLICITA"))

        LEFT JOIN "TEST_JUNIO_2026"."OUDP" DEPT
            ON DEPT."Code" = EMP."dept"

        -- Movimientos pre-agrupados por solicitud (una fila por solicitud)
        LEFT JOIN (
            SELECT
                "ID_SOLICITUD",
                SUM(CASE WHEN "TIPO" = 'SALIDA'     THEN "CANTIDAD_REAL" ELSE 0 END) AS "CANTIDAD_SALIDA",
                SUM(CASE WHEN "TIPO" = 'DEVOLUCION' THEN "CANTIDAD_REAL" ELSE 0 END) AS "CANTIDAD_DEVOLUCION"
            FROM "TEST_JUNIO_2026"."PdxMTTOMovimientosAlmacen"
            WHERE "TIPO" IN ('SALIDA', 'DEVOLUCION')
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
    ) T

    GROUP BY
        T."ORDEN_TRABAJO"

    ORDER BY
        MAX(T."FECHA_SOLICITUD") DESC;

END;
