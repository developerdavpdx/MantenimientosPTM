-- ============================================================================
--  SpPdxMTTOConsultaSolicitudesRefaccionesMP  -  SOLICITANTE COHERENTE
--  Schema: TEST_JUNIO_2026   (ON-PREMISE - ALTER PROCEDURE)
--  Fecha: 2026-12-02
--
--  DEFECTO (detectado por QA)
--  El listado agregaba por separado:
--      MAX(NOMBRE_EMPLEADO), MAX(NUMERO_EMPLEADO), MAX(DEPARTAMENTO), MAX(USUARIO_SOLICITA)
--  En una OT con varios peticionarios eso mezcla datos: la fila de OTMP-008 mostraba
--  el nombre de EMMA con la nomina 2904 mientras el usuario solicita era
--  p1tecmantto1@ptm.com. El vale toma esos campos tal cual y los manda a SAP y a la
--  bitacora (Solicitante / NumEmpleado / Area), asi que el movimiento quedaba con
--  datos de otra persona.
--
--  CORRECCION
--  Se numera cada renglon dentro de la OT (ROW_NUMBER por FECHA_SOLICITUD DESC,
--  ID_SOLICITUD DESC) y los 4 campos se toman del renglon 1: nombre, nomina,
--  departamento y usuario quedan SIEMPRE de la misma solicitud (la mas reciente).
--
--  VERIFICACION despues de aplicar (TEST):
--    CALL "TEST_JUNIO_2026"."SpPdxMTTOConsultaSolicitudesRefaccionesMP"
--         (NULL, '2026-01-01', '2026-12-31', '1', NULL, NULL);
--    OTMP-008: NOMBRE_EMPLEADO / NUMERO_EMPLEADO / DEPARTAMENTO / USUARIO_SOLICITA
--    deben corresponder todos a la MISMA persona.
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

        -- Solicitante COHERENTE: los 4 campos salen del MISMO renglon (la solicitud
        -- mas reciente de la OT). Antes cada uno se agregaba con MAX por separado y
        -- podia mezclar el nombre de una persona con la nomina de otra.
        MAX(CASE WHEN T."ORDR" = 1 THEN T."USUARIO_SOLICITA" END) AS "USUARIO_SOLICITA",
        MAX(CASE WHEN T."ORDR" = 1 THEN T."NOMBRE_EMPLEADO"  END) AS "NOMBRE_EMPLEADO",
        MAX(CASE WHEN T."ORDR" = 1 THEN T."NUMERO_EMPLEADO"  END) AS "NUMERO_EMPLEADO",
        MAX(CASE WHEN T."ORDR" = 1 THEN T."DEPARTAMENTO"     END) AS "DEPARTAMENTO",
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

            -- Numero de renglon dentro de la OT (1 = solicitud mas reciente)
            ROW_NUMBER() OVER (
                PARTITION BY SR."ORDEN_TRABAJO"
                ORDER BY SR."FECHA_SOLICITUD" DESC, SR."ID_SOLICITUD" DESC
            )                                                   AS "ORDR",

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

