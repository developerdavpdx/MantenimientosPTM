-- ============================================================================
-- 08/12/2026 - USUARIO QUE ATIENDE EN LA LISTA DE SOLICITUDES DE REFACCIONES
-- Esquema: TEST_JUNIO_2026
--
-- Problema: la solicitud se surte por el vale (salida de mercancia) y queda
-- "Atendida", pero "Usuario Atiende" sale "Sin asignar" porque la salida solo
-- registra ENTREGA/RECIBE en PdxMTTOMovimientosAlmacen y NUNCA actualiza
-- PdxMTTOMPSolicitudRefacciones.USUARIO_ATIENDE.
--
-- Solucion: la lista toma al almacenista que ENTREGO la refaccion desde los
-- movimientos de SALIDA:
--   - resuelve la abreviatura (OHEM.Pager) a NOMBRE completo,
--   - muestra al ULTIMO que atendio y agrega " (+N)" si intervinieron mas,
--   - devuelve la lista completa (nombre + fecha) en USUARIO_ATIENDE_DETALLE
--     para el tooltip de la columna,
--   - si la solicitud trae usuario capturado a mano (cambiar refaccion /
--     no surtir / cierre) y no hay salidas, se respeta ese valor, tambien
--     convertido a nombre.
--
-- Aplicar en HANA Studio sobre TEST_JUNIO_2026. El SP ya existe: ALTER.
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

        -- Estado consolidado por PRIORIDAD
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

        -- Solicitante COHERENTE (misma solicitud mas reciente)
        MAX(CASE WHEN T."ORDR" = 1 THEN T."USUARIO_SOLICITA" END) AS "USUARIO_SOLICITA",
        MAX(CASE WHEN T."ORDR" = 1 THEN T."NOMBRE_EMPLEADO"  END) AS "NOMBRE_EMPLEADO",
        MAX(CASE WHEN T."ORDR" = 1 THEN T."NUMERO_EMPLEADO"  END) AS "NUMERO_EMPLEADO",
        MAX(CASE WHEN T."ORDR" = 1 THEN T."DEPARTAMENTO"     END) AS "DEPARTAMENTO",

        -- Quien atendio: primero el almacenista real de las salidas (ultimo + "(+N)");
        -- si no hubo salidas, el usuario capturado a mano en la solicitud.
        CASE
            WHEN MAX(AT_OT."N_ALMACENISTAS") > 0 THEN MAX(AT_OT."TEXTO")
            ELSE MAX(T."ATIENDE_MANUAL")
        END                                   AS "USUARIO_ATIENDE",

        -- Detalle para el tooltip: nombre (fecha) de cada entrega
        MAX(AT_OT."DETALLE")                  AS "USUARIO_ATIENDE_DETALLE",

        MAX(IFNULL(T."FOLIO_COMPRA", ''))     AS "FOLIO_COMPRA",
        MAX(IFNULL(T."ESTATUS_COMPRA", ''))   AS "ESTATUS_COMPRA",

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

            -- Usuario capturado a mano (cambiar refaccion / no surtir / cierre).
            -- Se resuelve a nombre cuando viene como correo.
            IFNULL(
                (SELECT MAX(TRIM(IFNULL(O3."firstName", '') || ' ' || IFNULL(O3."lastName", '')))
                   FROM "TEST_JUNIO_2026"."OHEM" O3
                  WHERE LOWER(TRIM(O3."email")) = LOWER(TRIM(SR."USUARIO_ATIENDE"))
                    AND IFNULL(TRIM(O3."email"), '') <> ''),
                NULLIF(TRIM(SR."USUARIO_ATIENDE"), '')
            )                                                   AS "ATIENDE_MANUAL",

            ROW_NUMBER() OVER (
                PARTITION BY SR."ORDEN_TRABAJO"
                ORDER BY SR."FECHA_SOLICITUD" DESC, SR."ID_SOLICITUD" DESC
            )                                                   AS "ORDR",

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

    -- Almacenistas que entregaron, agregados por OT (una fila por OT)
    LEFT JOIN (
        SELECT
            X."ORDEN_TRABAJO",
            X."N_ALMACENISTAS",
            X."DETALLE",
            CASE
                WHEN X."N_ALMACENISTAS" > 1
                    THEN SUBSTRING(X."ULT", LOCATE(X."ULT", '~') + 1)
                         || ' (+' || TO_VARCHAR(X."N_ALMACENISTAS" - 1) || ')'
                ELSE SUBSTRING(X."ULT", LOCATE(X."ULT", '~') + 1)
            END AS "TEXTO"
        FROM (
            SELECT
                SR2."ORDEN_TRABAJO",
                COUNT(DISTINCT M."ENTREGA") AS "N_ALMACENISTAS",
                MAX(TO_VARCHAR(M."FECHA_INGRESO", 'YYYYMMDDHH24MISS')
                    || '~' || IFNULL(O2."NOMBRE", M."ENTREGA")) AS "ULT",
                STRING_AGG(
                    IFNULL(O2."NOMBRE", M."ENTREGA")
                    || ' (' || TO_VARCHAR(M."FECHA_INGRESO", 'DD/MM HH24:MI') || ')',
                    ', ' ORDER BY M."FECHA_INGRESO"
                ) AS "DETALLE"
            FROM "TEST_JUNIO_2026"."PdxMTTOMovimientosAlmacen" M
            INNER JOIN "TEST_JUNIO_2026"."PdxMTTOMPSolicitudRefacciones" SR2
                    ON SR2."ID_SOLICITUD" = M."ID_SOLICITUD"
            LEFT JOIN (
                SELECT
                    UPPER(TRIM("pager")) AS "PAGER",
                    MIN(TRIM(IFNULL("firstName", '') || ' ' || IFNULL("lastName", ''))) AS "NOMBRE"
                FROM "TEST_JUNIO_2026"."OHEM"
                WHERE IFNULL(TRIM("pager"), '') <> ''
                GROUP BY UPPER(TRIM("pager"))
            ) O2 ON O2."PAGER" = UPPER(TRIM(M."ENTREGA"))
            WHERE M."TIPO" = 'SALIDA'
              AND IFNULL(M."ESTATUS", 1) = 1
              AND M."ENTREGA" IS NOT NULL
              AND TRIM(M."ENTREGA") <> ''
            GROUP BY SR2."ORDEN_TRABAJO"
        ) X
    ) AT_OT
        ON AT_OT."ORDEN_TRABAJO" = T."ORDEN_TRABAJO"

    GROUP BY
        T."ORDEN_TRABAJO"

    ORDER BY
        MAX(T."FECHA_SOLICITUD") DESC;

END;

