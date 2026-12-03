-- ============================================================================
--  REFACCIONES - Reporte de backorder (datos para el Excel)
--  Schema: PTM_2022_FINAL   (ON-PREMISE)
--  Fecha: 2026-12-02
--
--  OBJETO
--  Reporte solicitado en Almacen > Solicitud de Refacciones:
--  lo que se pidio inicialmente, lo que se modifico, lo que se entrego y lo
--  que se devolvio por articulo, con fechas y responsables.
--
--  SP 1: SpPdxMTTORptBackorderRefacciones
--        Una fila por solicitud (linea) con el historial inicial/ultimo cambio,
--        movimientos netos, fechas, solicitante, autoriza salida, almacenista
--        que entrega/recibe y folios SAP.
--  SP 2: SpPdxMTTORptBitacoraRefacciones
--        Bitacora de cambios de las solicitudes del periodo (hoja 4 del Excel).
--
--  PERIODO: por FECHA_SOLICITUD (igual que el listado del modulo).
--  REGLA DE MOVIMIENTOS: se usa la misma del modulo (ESTATUS = 1), y se
--  suman en subconsultas pre-agregadas para no multiplicar la linea (el error
--  que inflaba cantidades en el listado).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- SP 1: Backorder por linea
-- ---------------------------------------------------------------------------
CREATE PROCEDURE "PTM_2022_FINAL"."SpPdxMTTORptBackorderRefacciones"(
    IN P_FECHA_INICIO DATE,
    IN P_FECHA_FIN    DATE,
    IN P_PLANTA       NVARCHAR(10),
    IN P_ORDEN        NVARCHAR(50),
    IN P_URGENCIA     NVARCHAR(20),
    IN P_REFACCION    NVARCHAR(50)
)
LANGUAGE SQLSCRIPT
SQL SECURITY INVOKER
AS
BEGIN

    SELECT
        SR."ID_SOLICITUD",
        SR."ORDEN_TRABAJO",
        SR."PLANTA",
        SR."NIVEL_URGENCIA",
        SR."FECHA_SOLICITUD",
        SR."REFACCION_SOLICITADA"                     AS "ITEMCODE",
        IFNULL(I."ItemName", '')                      AS "ITEMNAME",
        IFNULL(I."InvntryUom", '')                    AS "UMI",
        SR."CANTIDAD"                                 AS "CANTIDAD_FINAL",
        SR."ESTATUS"                                  AS "ESTATUS_SOLICITUD",
        SR."USUARIO_SOLICITA",
        SR."USUARIO_ATIENDE",

        -- Solicitante (mismo criterio que el listado del modulo)
        IFNULL(SOL."NOMBRE_COMPLETO", '')             AS "SOLICITANTE_NOMBRE",
        IFNULL(SOL."NUM_EMPLEADO", '')                AS "SOLICITANTE_NUMERO",
        IFNULL(DEP."Name", '')                        AS "SOLICITANTE_DEPTO",
        IFNULL(SOL."EMAIL", '')                       AS "SOLICITANTE_EMAIL",

        -- Historial: valor original
        IFNULL(AI."REFACCION", SR."REFACCION_SOLICITADA") AS "REFACCION_INICIAL",
        IFNULL(AI."CANTIDAD",  SR."CANTIDAD")             AS "CANTIDAD_INICIAL",
        AI."FECHA"                                        AS "FECHA_SOLICITUD_INICIAL",

        -- Historial: ultimo cambio
        AU."FECHA_ULTIMO_CAMBIO",
        AU."FECHA_CAMBIO",
        AU."FECHA_NO_SURTIDO",
        AU."FECHA_AUTORIZACION",
        AU."ULTIMA_ACCION",
        AU."ULTIMO_USUARIO",

        -- Movimientos netos
        IFNULL(MV."SALIDAS", 0)                       AS "CANTIDAD_ENTREGADA",
        IFNULL(MV."DEVOLUCIONES", 0)                  AS "CANTIDAD_DEVUELTA",
        IFNULL(MV."N_SALIDAS", 0)                     AS "N_SALIDAS",
        IFNULL(MV."N_DEVOLUCIONES", 0)                AS "N_DEVOLUCIONES",
        MV."FECHA_ULTIMA_SALIDA",
        MV."FECHA_ULTIMA_DEVOLUCION",

        -- Pendiente (backorder). No surtido / cerrada / eliminada no debe nada;
        -- si devolvio todo lo que salio, tampoco (el tecnico ya no necesita el material).
        CASE
            WHEN UPPER(SR."ESTATUS") IN ('ELIMINADA', 'CERRADA', 'NO SURTIDO') THEN 0
            WHEN IFNULL(MV."SALIDAS", 0) > 0
             AND IFNULL(MV."DEVOLUCIONES", 0) >= IFNULL(MV."SALIDAS", 0) THEN 0
            ELSE GREATEST(SR."CANTIDAD"
                          - (IFNULL(MV."SALIDAS", 0) - IFNULL(MV."DEVOLUCIONES", 0)), 0)
        END                                           AS "CANTIDAD_PENDIENTE",

        -- Autoriza la salida (firma "Autoriza" del vale = RECIBE de la salida)
        IFNULL(LS."ENTREGA", '')                      AS "ALMACENISTA_ENTREGA_ABREV",
        IFNULL(NE1."NOMBRE", '')                      AS "ALMACENISTA_ENTREGA_NOMBRE",
        IFNULL(LS."RECIBE", '')                       AS "AUTORIZA_SALIDA_ABREV",
        IFNULL(NE2."NOMBRE", '')                      AS "AUTORIZA_SALIDA_NOMBRE",

        -- Devolucion: quien la entrega (tecnico) y quien la recibe (almacen)
        IFNULL(LD."ENTREGA", '')                      AS "ENTREGA_DEVOLUCION_ABREV",
        IFNULL(NE3."NOMBRE", '')                      AS "ENTREGA_DEVOLUCION_NOMBRE",
        IFNULL(LD."RECIBE", '')                       AS "RECIBE_DEVOLUCION_ABREV",
        IFNULL(NE4."NOMBRE", '')                      AS "RECIBE_DEVOLUCION_NOMBRE",

        -- Folios SAP
        IFNULL(FS."FOLIOS_SALIDA", '')                AS "FOLIOS_SALIDA",
        IFNULL(FD."FOLIOS_DEVOLUCION", '')            AS "FOLIOS_DEVOLUCION",

        -- Rechazo de devolucion
        IFNULL(RD."MOTIVO", '')                       AS "MOTIVO_RECHAZO",
        IFNULL(RD."COMENTARIOS", '')                  AS "COMENTARIOS_RECHAZO",

        -- Aprobacion de mantenimiento (autorizacion de la solicitud)
        CASE WHEN SR."ACEPTADA_MANTENIMIENTO" IS NULL THEN ''
             WHEN SR."ACEPTADA_MANTENIMIENTO" = TRUE  THEN 'SI'
             ELSE 'NO'
        END                                           AS "APROBACION_MANTENIMIENTO",

        -- Clasificacion NETO de la linea (misma regla del listado)
        CASE
            WHEN UPPER(SR."ESTATUS") IN ('ELIMINADA', 'CERRADA', 'NO SURTIDO')
                THEN 'NO SURTIDO'
            WHEN IFNULL(MV."SALIDAS", 0) > 0
             AND IFNULL(MV."DEVOLUCIONES", 0) >= IFNULL(MV."SALIDAS", 0)
                THEN 'DEVUELTA'
            WHEN (IFNULL(MV."SALIDAS", 0) - IFNULL(MV."DEVOLUCIONES", 0)) >= SR."CANTIDAD"
                THEN 'ATENDIDA'
            WHEN (IFNULL(MV."SALIDAS", 0) - IFNULL(MV."DEVOLUCIONES", 0)) > 0
                THEN 'PARCIAL'
            ELSE 'PENDIENTE'
        END                                           AS "ESTADO_LINEA"

    FROM "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones" SR

    -- Articulo
    LEFT JOIN "PTM_2022_FINAL"."OITM" I
        ON I."ItemCode" = SR."REFACCION_SOLICITADA"

    -- Solicitante por email (una fila por correo)
    LEFT JOIN (
        SELECT LOWER(TRIM("email")) AS "EMAIL",
               MIN("empID")         AS "EMPID"
          FROM "PTM_2022_FINAL"."OHEM"
         WHERE IFNULL(TRIM("email"), '') <> ''
         GROUP BY LOWER(TRIM("email"))
    ) EM ON EM."EMAIL" = LOWER(TRIM(SR."USUARIO_SOLICITA"))

    LEFT JOIN (
        SELECT "empID",
               TRIM(IFNULL("firstName", '') || ' ' ||
                    IFNULL("middleName" || ' ', '') ||
                    IFNULL("lastName", ''))            AS "NOMBRE_COMPLETO",
               IFNULL("ExtEmpNo", '')                  AS "NUM_EMPLEADO",
               IFNULL("email", '')                     AS "EMAIL",
               "dept"
          FROM "PTM_2022_FINAL"."OHEM"
    ) SOL ON SOL."empID" = EM."EMPID"

    LEFT JOIN "PTM_2022_FINAL"."OUDP" DEP
        ON DEP."Code" = SOL."dept"

    -- Historial: primera fila SOLICITUD
    LEFT JOIN (
        SELECT "ID_SOLICITUD",
               MAX(CASE WHEN RN = 1 THEN "REFACCION_NUEVA" END) AS "REFACCION",
               MAX(CASE WHEN RN = 1 THEN "CANTIDAD_NUEVA"  END) AS "CANTIDAD",
               MAX(CASE WHEN RN = 1 THEN "FECHA"           END) AS "FECHA"
          FROM (
              SELECT B."ID_SOLICITUD", B."REFACCION_NUEVA", B."CANTIDAD_NUEVA", B."FECHA",
                     ROW_NUMBER() OVER (PARTITION BY B."ID_SOLICITUD"
                                        ORDER BY B."FECHA" ASC, B."ID_BITACORA" ASC) AS RN
                FROM "PTM_2022_FINAL"."PdxMTTOBitacoraSolicitudesRefacciones" B
               WHERE B."ACCION" = 'SOLICITUD'
          ) X
         GROUP BY "ID_SOLICITUD"
    ) AI ON AI."ID_SOLICITUD" = SR."ID_SOLICITUD"

    -- Historial: ultimo cambio (cambio / no surtido / autoriza / rechaza)
    LEFT JOIN (
        SELECT "ID_SOLICITUD",
               MAX("FECHA")                                             AS "FECHA_ULTIMO_CAMBIO",
               MAX(CASE WHEN "ACCION" = 'CAMBIO'     THEN "FECHA" END)  AS "FECHA_CAMBIO",
               MAX(CASE WHEN "ACCION" = 'NO_SURTIDO' THEN "FECHA" END)  AS "FECHA_NO_SURTIDO",
               MAX(CASE WHEN "ACCION" IN ('AUTORIZA', 'RECHAZA')
                        THEN "FECHA" END)                               AS "FECHA_AUTORIZACION",
               MAX(CASE WHEN RN = 1 THEN "ACCION"  END)                 AS "ULTIMA_ACCION",
               MAX(CASE WHEN RN = 1 THEN "USUARIO" END)                 AS "ULTIMO_USUARIO"
          FROM (
              SELECT B."ID_SOLICITUD", B."ACCION", B."USUARIO", B."FECHA",
                     ROW_NUMBER() OVER (PARTITION BY B."ID_SOLICITUD"
                                        ORDER BY B."FECHA" DESC, B."ID_BITACORA" DESC) AS RN
                FROM "PTM_2022_FINAL"."PdxMTTOBitacoraSolicitudesRefacciones" B
               WHERE B."ACCION" <> 'SOLICITUD'
          ) X
         GROUP BY "ID_SOLICITUD"
    ) AU ON AU."ID_SOLICITUD" = SR."ID_SOLICITUD"

    -- Movimientos netos por solicitud
    LEFT JOIN (
        SELECT "ID_SOLICITUD",
               SUM(CASE WHEN "TIPO" = 'SALIDA'     THEN IFNULL("CANTIDAD_REAL", 0) ELSE 0 END) AS "SALIDAS",
               SUM(CASE WHEN "TIPO" = 'DEVOLUCION' THEN IFNULL("CANTIDAD_REAL", 0) ELSE 0 END) AS "DEVOLUCIONES",
               SUM(CASE WHEN "TIPO" = 'SALIDA'     THEN 1 ELSE 0 END) AS "N_SALIDAS",
               SUM(CASE WHEN "TIPO" = 'DEVOLUCION' THEN 1 ELSE 0 END) AS "N_DEVOLUCIONES",
               MAX(CASE WHEN "TIPO" = 'SALIDA'     THEN "FECHA_INGRESO" END) AS "FECHA_ULTIMA_SALIDA",
               MAX(CASE WHEN "TIPO" = 'DEVOLUCION' THEN "FECHA_INGRESO" END) AS "FECHA_ULTIMA_DEVOLUCION"
          FROM "PTM_2022_FINAL"."PdxMTTOMovimientosAlmacen"
         WHERE "TIPO" IN ('SALIDA', 'DEVOLUCION')
           AND IFNULL("ESTATUS", 1) = 1
         GROUP BY "ID_SOLICITUD"
    ) MV ON MV."ID_SOLICITUD" = SR."ID_SOLICITUD"

    -- Ultima salida (quien entrega y quien autoriza/recibe)
    LEFT JOIN (
        SELECT "ID_SOLICITUD", "ENTREGA", "RECIBE", "DOCENTRY"
          FROM (
              SELECT M."ID_SOLICITUD", M."ENTREGA", M."RECIBE", M."DOCENTRY",
                     ROW_NUMBER() OVER (PARTITION BY M."ID_SOLICITUD"
                                        ORDER BY M."FECHA_INGRESO" DESC, M."ID_ALMACEN" DESC) AS RN
                FROM "PTM_2022_FINAL"."PdxMTTOMovimientosAlmacen" M
               WHERE M."TIPO" = 'SALIDA'
                 AND IFNULL(M."ESTATUS", 1) = 1
          ) Z
         WHERE RN = 1
    ) LS ON LS."ID_SOLICITUD" = SR."ID_SOLICITUD"

    -- Ultima devolucion (quien la entrega y quien la recibe)
    LEFT JOIN (
        SELECT "ID_SOLICITUD", "ENTREGA", "RECIBE", "DOCENTRY"
          FROM (
              SELECT M."ID_SOLICITUD", M."ENTREGA", M."RECIBE", M."DOCENTRY",
                     ROW_NUMBER() OVER (PARTITION BY M."ID_SOLICITUD"
                                        ORDER BY M."FECHA_INGRESO" DESC, M."ID_ALMACEN" DESC) AS RN
                FROM "PTM_2022_FINAL"."PdxMTTOMovimientosAlmacen" M
               WHERE M."TIPO" = 'DEVOLUCION'
                 AND IFNULL(M."ESTATUS", 1) = 1
          ) Z
         WHERE RN = 1
    ) LD ON LD."ID_SOLICITUD" = SR."ID_SOLICITUD"

    -- Nombre completo por abreviatura (OHEM.Pager). Se agrupa para no duplicar.
    LEFT JOIN (
        SELECT UPPER(TRIM("pager")) AS "PAGER",
               MIN(TRIM(IFNULL("firstName", '') || ' ' || IFNULL("lastName", ''))) AS "NOMBRE"
          FROM "PTM_2022_FINAL"."OHEM"
         WHERE IFNULL(TRIM("pager"), '') <> ''
         GROUP BY UPPER(TRIM("pager"))
    ) NE1 ON NE1."PAGER" = UPPER(TRIM(LS."ENTREGA"))

    LEFT JOIN (
        SELECT UPPER(TRIM("pager")) AS "PAGER",
               MIN(TRIM(IFNULL("firstName", '') || ' ' || IFNULL("lastName", ''))) AS "NOMBRE"
          FROM "PTM_2022_FINAL"."OHEM"
         WHERE IFNULL(TRIM("pager"), '') <> ''
         GROUP BY UPPER(TRIM("pager"))
    ) NE2 ON NE2."PAGER" = UPPER(TRIM(LS."RECIBE"))

    LEFT JOIN (
        SELECT UPPER(TRIM("pager")) AS "PAGER",
               MIN(TRIM(IFNULL("firstName", '') || ' ' || IFNULL("lastName", ''))) AS "NOMBRE"
          FROM "PTM_2022_FINAL"."OHEM"
         WHERE IFNULL(TRIM("pager"), '') <> ''
         GROUP BY UPPER(TRIM("pager"))
    ) NE3 ON NE3."PAGER" = UPPER(TRIM(LD."ENTREGA"))

    LEFT JOIN (
        SELECT UPPER(TRIM("pager")) AS "PAGER",
               MIN(TRIM(IFNULL("firstName", '') || ' ' || IFNULL("lastName", ''))) AS "NOMBRE"
          FROM "PTM_2022_FINAL"."OHEM"
         WHERE IFNULL(TRIM("pager"), '') <> ''
         GROUP BY UPPER(TRIM("pager"))
    ) NE4 ON NE4."PAGER" = UPPER(TRIM(LD."RECIBE"))

    -- Folios SAP de salidas (OIGE) y devoluciones (OIGN)
    LEFT JOIN (
        SELECT M."ID_SOLICITUD",
               STRING_AGG(TO_VARCHAR(G."DocNum"), ', ' ORDER BY G."DocNum") AS "FOLIOS_SALIDA"
          FROM "PTM_2022_FINAL"."PdxMTTOMovimientosAlmacen" M
          JOIN "PTM_2022_FINAL"."OIGE" G
            ON G."DocEntry" = M."DOCENTRY"
         WHERE M."TIPO" = 'SALIDA'
           AND IFNULL(M."ESTATUS", 1) = 1
         GROUP BY M."ID_SOLICITUD"
    ) FS ON FS."ID_SOLICITUD" = SR."ID_SOLICITUD"

    LEFT JOIN (
        SELECT M."ID_SOLICITUD",
               STRING_AGG(TO_VARCHAR(G."DocNum"), ', ' ORDER BY G."DocNum") AS "FOLIOS_DEVOLUCION"
          FROM "PTM_2022_FINAL"."PdxMTTOMovimientosAlmacen" M
          JOIN "PTM_2022_FINAL"."OIGN" G
            ON G."DocEntry" = M."DOCENTRY"
         WHERE M."TIPO" = 'DEVOLUCION'
           AND IFNULL(M."ESTATUS", 1) = 1
         GROUP BY M."ID_SOLICITUD"
    ) FD ON FD."ID_SOLICITUD" = SR."ID_SOLICITUD"

    -- Rechazo de devolucion (agrupado por solicitud)
    LEFT JOIN (
        SELECT "ID_SALIDA",
               MAX("MOTIVO")      AS "MOTIVO",
               MAX("COMENTARIOS") AS "COMENTARIOS"
          FROM "PTM_2022_FINAL"."PdxMTTORechazoDevolucion"
         GROUP BY "ID_SALIDA"
    ) RD ON RD."ID_SALIDA" = SR."ID_SOLICITUD"

    WHERE
        (:P_FECHA_INICIO IS NULL
            OR :P_FECHA_FIN IS NULL
            OR CAST(SR."FECHA_SOLICITUD" AS DATE)
                BETWEEN :P_FECHA_INICIO AND :P_FECHA_FIN)
        AND (:P_PLANTA IS NULL     OR SR."PLANTA" = :P_PLANTA)
        AND (:P_ORDEN IS NULL      OR SR."ORDEN_TRABAJO" = :P_ORDEN)
        AND (:P_URGENCIA IS NULL   OR SR."NIVEL_URGENCIA" = :P_URGENCIA)
        AND (:P_REFACCION IS NULL  OR SR."REFACCION_SOLICITADA" = :P_REFACCION)

    ORDER BY
        SR."FECHA_SOLICITUD" DESC,
        SR."ORDEN_TRABAJO",
        SR."REFACCION_SOLICITADA";

END;

-- ---------------------------------------------------------------------------
-- SP 2: Bitacora de cambios de las solicitudes del periodo
-- ---------------------------------------------------------------------------
CREATE PROCEDURE "PTM_2022_FINAL"."SpPdxMTTORptBitacoraRefacciones"(
    IN P_FECHA_INICIO DATE,
    IN P_FECHA_FIN    DATE,
    IN P_PLANTA       NVARCHAR(10),
    IN P_ORDEN        NVARCHAR(50),
    IN P_URGENCIA     NVARCHAR(20),
    IN P_REFACCION    NVARCHAR(50)
)
LANGUAGE SQLSCRIPT
SQL SECURITY INVOKER
AS
BEGIN

    SELECT
        B."ID_BITACORA",
        B."ID_SOLICITUD",
        B."ORDEN_TRABAJO",
        B."PLANTA",
        B."ACCION",
        B."REFACCION_ANTERIOR",
        B."REFACCION_NUEVA",
        IFNULL(IA."ItemName", '')          AS "ITEM_ANTERIOR",
        IFNULL(INU."ItemName", '')         AS "ITEM_NUEVO",
        B."CANTIDAD_ANTERIOR",
        B."CANTIDAD_NUEVA",
        B."ESTATUS_ANTERIOR",
        B."ESTATUS_NUEVO",
        B."USUARIO",
        IFNULL(USR."NOMBRE_COMPLETO", '')  AS "USUARIO_NOMBRE",
        B."FECHA",
        B."ORIGEN",
        B."COMENTARIOS"
    FROM "PTM_2022_FINAL"."PdxMTTOBitacoraSolicitudesRefacciones" B
    JOIN "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones" SR
        ON SR."ID_SOLICITUD" = B."ID_SOLICITUD"

    LEFT JOIN "PTM_2022_FINAL"."OITM" IA
        ON IA."ItemCode" = B."REFACCION_ANTERIOR"
    LEFT JOIN "PTM_2022_FINAL"."OITM" INU
        ON INU."ItemCode" = B."REFACCION_NUEVA"

    LEFT JOIN (
        SELECT LOWER(TRIM("email")) AS "EMAIL",
               MIN("empID")         AS "EMPID"
          FROM "PTM_2022_FINAL"."OHEM"
         WHERE IFNULL(TRIM("email"), '') <> ''
         GROUP BY LOWER(TRIM("email"))
    ) EM ON EM."EMAIL" = LOWER(TRIM(B."USUARIO"))

    LEFT JOIN (
        SELECT "empID",
               TRIM(IFNULL("firstName", '') || ' ' ||
                    IFNULL("middleName" || ' ', '') ||
                    IFNULL("lastName", '')) AS "NOMBRE_COMPLETO"
          FROM "PTM_2022_FINAL"."OHEM"
    ) USR ON USR."empID" = EM."EMPID"

    WHERE
        (:P_FECHA_INICIO IS NULL
            OR :P_FECHA_FIN IS NULL
            OR CAST(SR."FECHA_SOLICITUD" AS DATE)
                BETWEEN :P_FECHA_INICIO AND :P_FECHA_FIN)
        AND (:P_PLANTA IS NULL     OR SR."PLANTA" = :P_PLANTA)
        AND (:P_ORDEN IS NULL      OR SR."ORDEN_TRABAJO" = :P_ORDEN)
        AND (:P_URGENCIA IS NULL   OR SR."NIVEL_URGENCIA" = :P_URGENCIA)
        AND (:P_REFACCION IS NULL  OR SR."REFACCION_SOLICITADA" = :P_REFACCION)

    ORDER BY
        B."FECHA" DESC,
        B."ID_BITACORA" DESC;

END;

-- ============================================================================
-- VERIFICACION despues de aplicar:
--
--   CALL "PTM_2022_FINAL"."SpPdxMTTORptBackorderRefacciones"
--        ('2026-12-01', '2026-12-31', '1', NULL, NULL, NULL);
--
--   CALL "PTM_2022_FINAL"."SpPdxMTTORptBitacoraRefacciones"
--        ('2026-12-01', '2026-12-31', '1', NULL, NULL, NULL);
-- ============================================================================
