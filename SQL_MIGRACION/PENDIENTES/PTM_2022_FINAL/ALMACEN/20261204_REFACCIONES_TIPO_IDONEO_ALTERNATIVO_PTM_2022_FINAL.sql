-- ============================================================================
--  REFACCIONES: TIPO DE REFACCION (IDONEO / ALTERNATIVO)
--  Schema: PTM_2022_FINAL   (ON-PREMISE - ALTER PROCEDURE, los SP ya existen)
--  Fecha: 2026-12-04
--
--  MOTIVO
--  El tecnico debe indicar, por cada articulo que solicita en la OT (Preventivos
--  y Correctivos), si la refaccion es la IDONEA o una ALTERNATIVA. El dato viaja
--  a la linea del documento de salida de mercancia en SAP (U_TIPO_REFACCION) y
--  se muestra en Almacen (vale de salida) y en el reporte de backorder.
--  Almacen tambien puede cambiarlo desde "Cambiar refaccion" y el cambio queda
--  en la bitacora de solicitudes (TIPO_ANTERIOR / TIPO_NUEVO).
--
--  CAMBIOS
--   1) ALTER TABLE PdxMTTOMPSolicitudRefacciones  -> + TIPO_REFACCION
--   2) ALTER TABLE PdxMTTOBitacoraSolicitudesRefacciones -> + TIPO_ANTERIOR, TIPO_NUEVO
--   3) ALTER PROCEDURE SpPdxMTTOInsertarSolicitudRefaccion      (+ p_TIPO_REFACCION)
--   4) ALTER PROCEDURE SpPdxMTTOActualizarSolicitudRefaccion    (+ P_TIPO_REFACCION)
--   5) ALTER PROCEDURE SpPdxMTTOConsultaArticulosPorOT          (+ TIPO_REFACCION)
--   6) ALTER PROCEDURE SpPdxMTTOGetArticuloSalidaM              (+ TIPO_REFACCION)
--   7) ALTER PROCEDURE SpPdxMTTORptBackorderRefacciones         (+ TIPO_REFACCION)
--   8) ALTER PROCEDURE SpPdxMTTORptBitacoraRefacciones          (+ TIPO_ANTERIOR/NUEVO)
--
--  NOTA: se usa ALTER TABLE simple (sin bloque DO) porque el editor del Studio
--  parte el script por ';' y no acepta bloques anonimos. Si al re-ejecutar
--  avisa que la columna ya existe, ese mensaje se ignora.
--
--  Aplicar 1 sola vez. Es re-ejecutable (salvo el aviso de columna existente).
-- ============================================================================

SET SCHEMA "PTM_2022_FINAL";

-- ----------------------------------------------------------------------------
-- 1) Columnas nuevas
-- ----------------------------------------------------------------------------
ALTER TABLE "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones"
    ADD ("TIPO_REFACCION" NVARCHAR(20) DEFAULT 'IDONEO' NOT NULL);

ALTER TABLE "PTM_2022_FINAL"."PdxMTTOBitacoraSolicitudesRefacciones"
    ADD ("TIPO_ANTERIOR" NVARCHAR(20), "TIPO_NUEVO" NVARCHAR(20));

-- Normaliza filas historicas que se hayan quedado sin valor
UPDATE "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones"
   SET "TIPO_REFACCION" = 'IDONEO'
 WHERE "TIPO_REFACCION" IS NULL OR TRIM("TIPO_REFACCION") = '';

-- ----------------------------------------------------------------------------
-- 2) Stored procedures
-- ----------------------------------------------------------------------------
-- ----------------------------------------------------------------------------
-- SpPdxMTTOInsertarSolicitudRefaccion  (+ p_TIPO_REFACCION)
-- ----------------------------------------------------------------------------
ALTER PROCEDURE "PTM_2022_FINAL"."SpPdxMTTOInsertarSolicitudRefaccion"(
    IN p_ORDEN_TRABAJO NVARCHAR(50),
    IN p_ID_EQUIPO INT,
    IN p_REFACCION_SOLICITADA NVARCHAR(200),
    IN p_CANTIDAD INT,
    IN p_NIVEL_URGENCIA NVARCHAR(20),
    IN p_DESCRIPCION_NECESIDAD NVARCHAR(500),
    IN p_USUARIO_SOLICITA NVARCHAR(50),
    IN p_PLANTA NVARCHAR(10),
    IN p_Tipo NVARCHAR(20),
    IN p_TIPO_REFACCION NVARCHAR(20) DEFAULT 'IDONEO'
)
LANGUAGE SQLSCRIPT
SQL SECURITY INVOKER
AS
BEGIN
    DECLARE V_FECHA_MEXICO LONGDATE;
    DECLARE V_ID_SOLICITUD INT;

    -- Obtener fecha/hora de Mexico (UTC-6)
    SELECT ADD_SECONDS(CURRENT_UTCTIMESTAMP, -6*3600) INTO V_FECHA_MEXICO FROM DUMMY;

    -- Insertar la nueva solicitud de refaccion
    INSERT INTO "PdxMTTOMPSolicitudRefacciones" (
        "ORDEN_TRABAJO",
        "ID_EQUIPO",
        "REFACCION_SOLICITADA",
        "CANTIDAD",
        "NIVEL_URGENCIA",
        "DESCRIPCION_NECESIDAD",
        "FECHA_SOLICITUD",
        "ESTATUS",
        "USUARIO_SOLICITA",
        "PLANTA",
        "TIPO",
        "TIPO_REFACCION"
    )
    VALUES (
        :p_ORDEN_TRABAJO,
        :p_ID_EQUIPO,
        :p_REFACCION_SOLICITADA,
        :p_CANTIDAD,
        :p_NIVEL_URGENCIA,
        :p_DESCRIPCION_NECESIDAD,
        :V_FECHA_MEXICO,
        'Pendiente',
        :p_USUARIO_SOLICITA,
        :p_PLANTA,
        :p_Tipo,
        CASE WHEN :p_TIPO_REFACCION IS NULL OR TRIM(:p_TIPO_REFACCION) = ''
             THEN 'IDONEO' ELSE UPPER(TRIM(:p_TIPO_REFACCION)) END
    );

    SELECT CURRENT_IDENTITY_VALUE() INTO V_ID_SOLICITUD FROM DUMMY;

    -- Historial: valor con el que nacio la solicitud
    INSERT INTO "PdxMTTOBitacoraSolicitudesRefacciones" (
        "ID_SOLICITUD", "ORDEN_TRABAJO", "PLANTA", "ACCION",
        "REFACCION_NUEVA", "CANTIDAD_NUEVA", "ESTATUS_NUEVO",
        "TIPO_NUEVO",
        "USUARIO", "FECHA", "ORIGEN"
    )
    VALUES (
        :V_ID_SOLICITUD,
        :p_ORDEN_TRABAJO,
        :p_PLANTA,
        'SOLICITUD',
        :p_REFACCION_SOLICITADA,
        :p_CANTIDAD,
        'Pendiente',
        CASE WHEN :p_TIPO_REFACCION IS NULL OR TRIM(:p_TIPO_REFACCION) = ''
             THEN 'IDONEO' ELSE UPPER(TRIM(:p_TIPO_REFACCION)) END,
        :p_USUARIO_SOLICITA,
        :V_FECHA_MEXICO,
        'USUARIO'
    );

    -- Retornar el ID recien insertado
    SELECT
        :V_ID_SOLICITUD AS "ID_SOLICITUD",
        :p_ORDEN_TRABAJO AS "ORDEN_TRABAJO",
        'Pendiente' AS "ESTATUS"
    FROM DUMMY;

END;

-- ----------------------------------------------------------------------------
-- SpPdxMTTOActualizarSolicitudRefaccion  (+ P_TIPO_REFACCION)
-- ----------------------------------------------------------------------------
ALTER PROCEDURE "PTM_2022_FINAL"."SpPdxMTTOActualizarSolicitudRefaccion"(
    IN P_IDSOLICITUD INT,
    IN P_ORDENTRABAJO NVARCHAR(50),
    IN P_REFACCIONSOLICITADA NVARCHAR(200),
    IN P_CANTIDAD INT,
    IN P_ESTATUS NVARCHAR(20),
    IN P_USUARIOATIENDE NVARCHAR(50),
    IN P_ACEPTADAMANTENIMIENTO BOOLEAN DEFAULT NULL,
    IN P_TIPO_REFACCION NVARCHAR(20) DEFAULT NULL
)
LANGUAGE SQLSCRIPT
SQL SECURITY INVOKER
AS
BEGIN
    DECLARE V_PENDIENTES INT;
    DECLARE V_OT NVARCHAR(50);
    DECLARE V_BLOQUEAN INT := 0;

    -- Valores ANTES del cambio (para el historial)
    DECLARE V_REF_ANT  NVARCHAR(200);
    DECLARE V_CANT_ANT INT;
    DECLARE V_EST_ANT  NVARCHAR(20);
    DECLARE V_ACE_ANT  INT;
    DECLARE V_TIPO_ANT NVARCHAR(20);
    DECLARE V_PLANTA   NVARCHAR(10);
    DECLARE V_ACCION   NVARCHAR(20) := NULL;
    DECLARE V_ACE_NUE  INT;

    SELECT
        MAX("REFACCION_SOLICITADA"),
        MAX("CANTIDAD"),
        MAX("ESTATUS"),
        MAX(CASE WHEN "ACEPTADA_MANTENIMIENTO" = TRUE  THEN 1
                 WHEN "ACEPTADA_MANTENIMIENTO" = FALSE THEN 0
            END),
        MAX("PLANTA"),
        MAX("TIPO_REFACCION")
      INTO V_REF_ANT, V_CANT_ANT, V_EST_ANT, V_ACE_ANT, V_PLANTA, V_TIPO_ANT
      FROM "PdxMTTOMPSolicitudRefacciones"
     WHERE "ID_SOLICITUD" = :P_IDSOLICITUD;

    UPDATE "PdxMTTOMPSolicitudRefacciones"
    SET
        "REFACCION_SOLICITADA" =
            CASE
                WHEN :P_REFACCIONSOLICITADA IS NOT NULL
                     AND TRIM(:P_REFACCIONSOLICITADA) <> ''
                THEN :P_REFACCIONSOLICITADA
                ELSE "REFACCION_SOLICITADA"
            END,
        "CANTIDAD" =
            CASE
                WHEN :P_CANTIDAD IS NOT NULL
                THEN :P_CANTIDAD
                ELSE "CANTIDAD"
            END,
        "ESTATUS" =
            CASE
                WHEN :P_ESTATUS IS NOT NULL
                     AND TRIM(:P_ESTATUS) <> ''
                THEN :P_ESTATUS
                ELSE "ESTATUS"
            END,
        "USUARIO_ATIENDE" =
            CASE
                WHEN :P_USUARIOATIENDE IS NOT NULL
                     AND TRIM(:P_USUARIOATIENDE) <> ''
                THEN :P_USUARIOATIENDE
                ELSE "USUARIO_ATIENDE"
            END,
        "ACEPTADA_MANTENIMIENTO" =
            CASE
                WHEN :P_ACEPTADAMANTENIMIENTO IS NOT NULL
                THEN :P_ACEPTADAMANTENIMIENTO
                ELSE "ACEPTADA_MANTENIMIENTO"
            END,
        "TIPO_REFACCION" =
            CASE
                WHEN :P_TIPO_REFACCION IS NOT NULL
                     AND TRIM(:P_TIPO_REFACCION) <> ''
                THEN UPPER(TRIM(:P_TIPO_REFACCION))
                ELSE "TIPO_REFACCION"
            END
    WHERE "ID_SOLICITUD" = :P_IDSOLICITUD;

    IF ::ROWCOUNT = 0 THEN
        SIGNAL SQL_ERROR_CODE 10001
        SET MESSAGE_TEXT = 'No se encontro la solicitud especificada';
    END IF;

    -- ------------------------------------------------------------------
    -- Historial: clasificar la accion y registrar solo si hubo cambio
    -- ------------------------------------------------------------------
    SELECT CASE WHEN :P_ACEPTADAMANTENIMIENTO = TRUE  THEN 1
                WHEN :P_ACEPTADAMANTENIMIENTO = FALSE THEN 0
           END
      INTO V_ACE_NUE
      FROM DUMMY;

    IF :P_ESTATUS IS NOT NULL
       AND UPPER(TRIM(:P_ESTATUS)) = 'NO SURTIDO'
       AND UPPER(IFNULL(:V_EST_ANT, '')) <> 'NO SURTIDO' THEN
        V_ACCION := 'NO_SURTIDO';
    ELSEIF :V_ACE_NUE IS NOT NULL
       AND (:V_ACE_ANT IS NULL OR :V_ACE_ANT <> :V_ACE_NUE) THEN
        V_ACCION := CASE WHEN :V_ACE_NUE = 1 THEN 'AUTORIZA' ELSE 'RECHAZA' END;
    ELSEIF (:P_REFACCIONSOLICITADA IS NOT NULL
            AND TRIM(:P_REFACCIONSOLICITADA) <> ''
            AND :P_REFACCIONSOLICITADA <> IFNULL(:V_REF_ANT, ''))
        OR (:P_CANTIDAD IS NOT NULL
            AND :P_CANTIDAD <> IFNULL(:V_CANT_ANT, -1))
        OR (:P_TIPO_REFACCION IS NOT NULL
            AND TRIM(:P_TIPO_REFACCION) <> ''
            AND UPPER(TRIM(:P_TIPO_REFACCION)) <> IFNULL(:V_TIPO_ANT, '')) THEN
        V_ACCION := 'CAMBIO';
    END IF;

    IF :V_ACCION IS NOT NULL THEN
        INSERT INTO "PdxMTTOBitacoraSolicitudesRefacciones" (
            "ID_SOLICITUD", "ORDEN_TRABAJO", "PLANTA", "ACCION",
            "REFACCION_ANTERIOR", "REFACCION_NUEVA",
            "CANTIDAD_ANTERIOR", "CANTIDAD_NUEVA",
            "ESTATUS_ANTERIOR", "ESTATUS_NUEVO",
            "TIPO_ANTERIOR", "TIPO_NUEVO",
            "USUARIO", "FECHA", "ORIGEN", "COMENTARIOS"
        )
        VALUES (
            :P_IDSOLICITUD,
            -- 2026-12-08: se resuelve la OT desde la solicitud; :V_OT aun no
            -- tiene valor en este punto y el INSERT fallaba al autorizar.
            IFNULL(:P_ORDENTRABAJO, (SELECT MAX("ORDEN_TRABAJO") FROM "PdxMTTOMPSolicitudRefacciones" WHERE "ID_SOLICITUD" = :P_IDSOLICITUD)),
            :V_PLANTA,
            :V_ACCION,
            :V_REF_ANT,
            CASE WHEN :P_REFACCIONSOLICITADA IS NOT NULL
                      AND TRIM(:P_REFACCIONSOLICITADA) <> ''
                 THEN :P_REFACCIONSOLICITADA
                 ELSE :V_REF_ANT END,
            :V_CANT_ANT,
            CASE WHEN :P_CANTIDAD IS NOT NULL
                 THEN :P_CANTIDAD
                 ELSE :V_CANT_ANT END,
            :V_EST_ANT,
            CASE WHEN :P_ESTATUS IS NOT NULL AND TRIM(:P_ESTATUS) <> ''
                 THEN :P_ESTATUS
                 ELSE :V_EST_ANT END,
            :V_TIPO_ANT,
            CASE WHEN :P_TIPO_REFACCION IS NOT NULL AND TRIM(:P_TIPO_REFACCION) <> ''
                 THEN UPPER(TRIM(:P_TIPO_REFACCION))
                 ELSE :V_TIPO_ANT END,
            :P_USUARIOATIENDE,
            ADD_SECONDS(CURRENT_UTCTIMESTAMP, -6*3600),
            'USUARIO',
            CASE :V_ACCION
                 WHEN 'CAMBIO'     THEN 'Cambio de refaccion, cantidad o tipo'
                 WHEN 'NO_SURTIDO' THEN 'Refaccion marcada como no surtida'
                 WHEN 'AUTORIZA'   THEN 'Solicitud autorizada por mantenimiento'
                 WHEN 'RECHAZA'    THEN 'Solicitud rechazada por mantenimiento'
                 ELSE NULL
            END
        );
    END IF;

    SELECT COUNT(*)
    INTO V_PENDIENTES
    FROM "PdxMTTOMPSolicitudRefacciones"
    WHERE "ORDEN_TRABAJO" = :P_ORDENTRABAJO
      AND UPPER("ESTATUS") = 'PENDIENTE';

    -- Liberar la OT si ya no quedan refacciones que la bloqueen
    SELECT "ORDEN_TRABAJO" INTO V_OT
      FROM "PdxMTTOMPSolicitudRefacciones"
     WHERE "ID_SOLICITUD" = :P_IDSOLICITUD;

    IF :V_OT IS NOT NULL THEN
        SELECT COUNT(*) INTO V_BLOQUEAN
          FROM "PdxMTTOMPSolicitudRefacciones" SR
          LEFT JOIN (
              SELECT "ID_SOLICITUD",
                     SUM(CASE WHEN "TIPO" = 'SALIDA'     THEN "CANTIDAD_REAL" ELSE 0 END) AS SAL,
                     SUM(CASE WHEN "TIPO" = 'DEVOLUCION' THEN "CANTIDAD_REAL" ELSE 0 END) AS DEV
                FROM "PdxMTTOMovimientosAlmacen"
               WHERE "TIPO" IN ('SALIDA', 'DEVOLUCION')
               GROUP BY "ID_SOLICITUD"
          ) MOV ON MOV."ID_SOLICITUD" = SR."ID_SOLICITUD"
          LEFT JOIN (
              SELECT "ID_SALIDA" FROM "PdxMTTORechazoDevolucion" GROUP BY "ID_SALIDA"
          ) RD ON RD."ID_SALIDA" = SR."ID_SOLICITUD"
         WHERE SR."ORDEN_TRABAJO" = :V_OT
           AND UPPER(SR."ESTATUS") NOT IN ('ELIMINADA', 'CERRADA', 'NO SURTIDO')
           AND NOT (
                 (IFNULL(MOV.SAL, 0) - IFNULL(MOV.DEV, 0)) >= SR."CANTIDAD"
                 OR (IFNULL(MOV.SAL, 0) > 0 AND IFNULL(MOV.DEV, 0) >= IFNULL(MOV.SAL, 0))
                 OR RD."ID_SALIDA" IS NOT NULL
           );

        IF :V_BLOQUEAN = 0 THEN
            UPDATE "PdxMTTOMCGenerados"
               SET "ESTATUS" = 2
             WHERE "NUMERO_ORDEN" = :V_OT
               AND "ESTATUS" = 3;

            UPDATE "PdxMTTOMPGenerados"
               SET "ESTATUS" = 2
             WHERE "NUMERO_ORDEN" = :V_OT
               AND "ESTATUS" = 3;
        END IF;
    END IF;

    SELECT
        :P_IDSOLICITUD AS "ID_SOLICITUD",
        :V_PENDIENTES AS "PENDIENTES",
        CASE
            -- "LIBERADA": ya no queda ninguna refaccion que bloquee y este SP dejo la OT en 2.
            -- "PENDIENTE": aun hay refacciones por atender o que bloquean (la OT no se libera).
            WHEN :V_PENDIENTES > 0 OR :V_BLOQUEAN > 0 THEN 'PENDIENTE'
            ELSE 'LIBERADA'
        END AS "ESTATUS_OT",
        :V_OT AS "ORDEN_TRABAJO",
        CASE
            WHEN :V_BLOQUEAN = 0 THEN 1
            ELSE 0
        END AS "OT_LIBERADA",
        'Refaccion actualizada correctamente' AS "MSG"
    FROM DUMMY;
END;

-- ----------------------------------------------------------------------------
-- SpPdxMTTOConsultaArticulosPorOT  (+ TIPO_REFACCION)
-- ----------------------------------------------------------------------------
ALTER PROCEDURE "PTM_2022_FINAL"."SpPdxMTTOConsultaArticulosPorOT"
(
    IN P_FILTRO_ORDEN NVARCHAR(50),
    IN P_FILTRO_ESTATUS NVARCHAR(200)
)
LANGUAGE SQLSCRIPT
SQL SECURITY INVOKER
AS
BEGIN
    SELECT
        SR."ID_SOLICITUD",
        SR."ORDEN_TRABAJO",
        MP."ID_MANTENIMIENTO" AS "ID_ORDENTRABAJO",
        MP."ESTATUS" AS "ESTATUSOT",
        MC."ID_MANTENIMIENTO" AS "ID_ORDENTRABAJOMC",
        MC."ESTATUS" AS "ESTATUSOTMC",
        SR."ID_EQUIPO",
        SR."REFACCION_SOLICITADA",
        A."ItemName" AS "NOMBRE_ARTICULO",
        IFNULL(W."OnHand", 0) AS "STOCK",
        CASE
            WHEN A."ByWh" = 'Y'
                THEN IFNULL(W."MinStock", 0)
            ELSE IFNULL(A."MinLevel", 0)
        END AS "MIN_STOCK",
        CASE
            WHEN A."ByWh" = 'Y'
                THEN IFNULL(W."MaxStock", 0)
            ELSE IFNULL(A."MaxLevel", 0)
        END AS "MAX_STOCK",
        SR."CANTIDAD",
        IFNULL(MA."CANTIDAD_SURTIDA",   0) AS "CANTIDAD_SURTIDA",
        IFNULL(MA."CANTIDAD_DEVUELTA",  0) AS "CANTIDAD_DEVUELTA",
        IFNULL(MA."CANTIDAD_CONSUMIDA", 0) AS "CANTIDAD_CONSUMIDA",
        CASE
            WHEN IFNULL(W."OnHand", 0) <=
                CASE
                    WHEN A."ByWh" = 'Y'
                        THEN IFNULL(W."MinStock", 0)
                    ELSE IFNULL(A."MinLevel", 0)
                END
            THEN 'Critico'
            WHEN IFNULL(W."OnHand", 0) <=
                (
                    CASE
                        WHEN A."ByWh" = 'Y'
                            THEN IFNULL(W."MinStock", 0)
                        ELSE IFNULL(A."MinLevel", 0)
                    END * 1.25
                )
            THEN 'Bajo'
            ELSE 'Normal'
        END AS "NIVEL_URGENCIA",
        SR."TIPO_REFACCION",
        SR."DESCRIPCION_NECESIDAD",
        TO_VARCHAR(
            SR."FECHA_SOLICITUD",
            'DD/MM/YYYY HH24:MI:SS'
        ) AS "FECHA_SOLICITUD",
        SR."ESTATUS",
        SR."USUARIO_SOLICITA",
        SR."USUARIO_ATIENDE",
        TO_VARCHAR(
            MA."FECHA_INGRESO",
            'DD/MM/YYYY HH24:MI:SS'
        ) AS "FECHA_ATENCION",
        IFNULL(SC_AGG."FOLIO_COMPRA", '') AS "FOLIO_COMPRA",  -- ï¿½ï¿½
        MA."DOCENTRY" AS "DOCENTRY_SALIDA",
        IFNULL(
            TO_VARCHAR(OG."DocNum"),
            ''
        ) AS "FOLIO_SALIDA",
        SR."ACEPTADA_MANTENIMIENTO"
    FROM "PdxMTTOMPSolicitudRefacciones" SR
    LEFT JOIN "OITM" A
        ON A."ItemCode" = SR."REFACCION_SOLICITADA"
    LEFT JOIN "OITW" W
        ON W."ItemCode" = SR."REFACCION_SOLICITADA"
       AND W."WhsCode" =
            CASE TRIM(SR."PLANTA")
                WHEN '1'  THEN 'COR040'
                WHEN '01' THEN 'COR040'
                WHEN '2'  THEN 'P2040'
                WHEN '02' THEN 'P2040'
                ELSE NULL
            END
    -- ï¿½ï¿½ Subquery pre-agrupado â€” reemplaza los JOINs de D + SC para evitar duplicados
    LEFT JOIN (
        SELECT
            D2."ID_SOLICITUD_REFACCION",
            STRING_AGG(IFNULL(SC2."FOLIO_COMPRA", ''), ', ' ORDER BY SC2."FOLIO_COMPRA") AS "FOLIO_COMPRA"
        FROM "PdxMTTOMPSolicitudCompraDetalle" D2
        JOIN "PdxMTTOMPSolicitudCompra" SC2
            ON SC2."ID_SOLICITUD_COMPRA" = D2."ID_SOLICITUD_COMPRA"
        WHERE SC2."FOLIO_COMPRA" IS NOT NULL
        GROUP BY D2."ID_SOLICITUD_REFACCION"
    ) SC_AGG
        ON SC_AGG."ID_SOLICITUD_REFACCION" = SR."ID_SOLICITUD"
    LEFT JOIN "PdxMTTOMPGenerados" MP
        ON MP."NUMERO_ORDEN" = SR."ORDEN_TRABAJO"
    LEFT JOIN "PdxMTTOMCGenerados" MC
        ON MC."NUMERO_ORDEN" = SR."ORDEN_TRABAJO"
    LEFT JOIN (
        SELECT
            "ID_SOLICITUD",
            SUM(CASE WHEN "TIPO" = 'SALIDA'     THEN "CANTIDAD_REAL" ELSE 0 END) AS "CANTIDAD_SURTIDA",
            SUM(CASE WHEN "TIPO" = 'DEVOLUCION' THEN "CANTIDAD_REAL" ELSE 0 END) AS "CANTIDAD_DEVUELTA",
            SUM(CASE WHEN "TIPO" = 'SALIDA'     THEN "CANTIDAD_REAL" ELSE 0 END)
          - SUM(CASE WHEN "TIPO" = 'DEVOLUCION' THEN "CANTIDAD_REAL" ELSE 0 END) AS "CANTIDAD_CONSUMIDA",
            MAX(CASE WHEN "TIPO" = 'SALIDA' THEN "DOCENTRY"      END) AS "DOCENTRY",
            MAX(CASE WHEN "TIPO" = 'SALIDA' THEN "FECHA_INGRESO" END) AS "FECHA_INGRESO"
        FROM "PdxMTTOMovimientosAlmacen"
        WHERE "TIPO" IN ('SALIDA', 'DEVOLUCION')
        GROUP BY "ID_SOLICITUD"
    ) MA ON MA."ID_SOLICITUD" = SR."ID_SOLICITUD"
    LEFT JOIN "OIGE" OG
        ON OG."DocEntry" = MA."DOCENTRY"
    WHERE
        SR."ORDEN_TRABAJO" = :P_FILTRO_ORDEN
        AND (
            :P_FILTRO_ESTATUS IS NULL
            OR ',' || :P_FILTRO_ESTATUS || ',' NOT LIKE '%,' || SR."ESTATUS" || ',%'
        )
    ORDER BY
        SR."FECHA_SOLICITUD" DESC;
END;

-- ----------------------------------------------------------------------------
-- SpPdxMTTOGetArticuloSalidaM  (+ TIPO_REFACCION)
-- ----------------------------------------------------------------------------
ALTER PROCEDURE "PTM_2022_FINAL"."SpPdxMTTOGetArticuloSalidaM"
(
    IN P_ID_SOLICITUD INT
)
LANGUAGE SQLSCRIPT
SQL SECURITY INVOKER
AS
BEGIN

    SELECT 
        T0."ID_SOLICITUD",
        T0."REFACCION_SOLICITADA",
        T0."CANTIDAD",
        T0."TIPO_REFACCION",
        T1."ItemCode",
        T1."ItemName",
        T1."DfltWH",
        T1."GLMethod",

        -- Costo promedio del articulo al momento de la devolucion
        T1."AvgPrice" AS "CostoPromedio",

        -- Cuenta contable
        CASE T1."GLMethod"
            WHEN 'I' THEN T1."ExpensAcct"
            WHEN 'W' THEN T2."ExpensesAc"
            WHEN 'C' THEN T3."ExpensesAc"
        END AS "CuentaContable",

        T1."ManBtchNum",   
        T1."ManSerNum",

        -- LOTE
        T4."DistNumber" AS "Lote",
        T5."Quantity"   AS "StockLote"

    FROM "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones" T0

    INNER JOIN "PTM_2022_FINAL"."OITM" T1 
        ON T1."ItemCode" = T0."REFACCION_SOLICITADA"

    LEFT JOIN "PTM_2022_FINAL"."OITW" T2 
        ON T2."ItemCode" = T1."ItemCode" 
        AND T2."WhsCode" = T1."DfltWH"

    LEFT JOIN "PTM_2022_FINAL"."OITB" T3 
        ON T3."ItmsGrpCod" = T1."ItmsGrpCod"

    -- JOIN LOTES
    LEFT JOIN "PTM_2022_FINAL"."OBTQ" T5
        ON T5."ItemCode" = T1."ItemCode"
        AND T5."WhsCode" = T1."DfltWH"
        AND T5."Quantity" > 0

    LEFT JOIN "PTM_2022_FINAL"."OBTN" T4
        ON T4."ItemCode" = T5."ItemCode"
        AND T4."SysNumber" = T5."SysNumber"

    WHERE T0."ID_SOLICITUD" = :P_ID_SOLICITUD;

END;

-- ----------------------------------------------------------------------------
-- SpPdxMTTORptBackorderRefacciones  (+ TIPO_REFACCION)
-- ----------------------------------------------------------------------------
--  Fecha: 2026-12-02
--
--  Aplicar 1 sola vez. Verificar:
--    CALL "PTM_2022_FINAL"."SpPdxMTTORptBackorderRefacciones"('2026-10-01','2026-10-31','2',NULL,NULL,NULL);
--    La linea DEVUELTA de OTMP-015 debe traer CANTIDAD_PENDIENTE = 0.
-- ============================================================================

ALTER PROCEDURE "PTM_2022_FINAL"."SpPdxMTTORptBackorderRefacciones"(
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
        IFNULL(SR."TIPO_REFACCION", 'IDONEO') AS "TIPO_REFACCION",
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

-- ----------------------------------------------------------------------------
-- SpPdxMTTORptBitacoraRefacciones  (+ TIPO_ANTERIOR / TIPO_NUEVO)
-- ----------------------------------------------------------------------------
ALTER PROCEDURE "PTM_2022_FINAL"."SpPdxMTTORptBitacoraRefacciones"(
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
        B."TIPO_ANTERIOR",
        B."TIPO_NUEVO",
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

-- ----------------------------------------------------------------------------
-- 3) Verificacion
-- ----------------------------------------------------------------------------
SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE_NAME, DEFAULT_VALUE, IS_NULLABLE
  FROM SYS.TABLE_COLUMNS
 WHERE SCHEMA_NAME = 'PTM_2022_FINAL'
   AND ((TABLE_NAME = 'PdxMTTOMPSolicitudRefacciones' AND COLUMN_NAME = 'TIPO_REFACCION')
     OR (TABLE_NAME = 'PdxMTTOBitacoraSolicitudesRefacciones' AND COLUMN_NAME IN ('TIPO_ANTERIOR', 'TIPO_NUEVO')));

SELECT PROCEDURE_NAME
  FROM SYS.PROCEDURES
 WHERE SCHEMA_NAME = 'PTM_2022_FINAL'
   AND PROCEDURE_NAME IN (
        'SpPdxMTTOInsertarSolicitudRefaccion',
        'SpPdxMTTOActualizarSolicitudRefaccion',
        'SpPdxMTTOConsultaArticulosPorOT',
        'SpPdxMTTOGetArticuloSalidaM',
        'SpPdxMTTORptBackorderRefacciones',
        'SpPdxMTTORptBitacoraRefacciones')
 ORDER BY PROCEDURE_NAME;

-- Muestra el tipo de las solicitudes existentes (todas deben venir en IDONEO)
SELECT "TIPO_REFACCION", COUNT(*) AS "TOTAL"
  FROM "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones"
 GROUP BY "TIPO_REFACCION";
