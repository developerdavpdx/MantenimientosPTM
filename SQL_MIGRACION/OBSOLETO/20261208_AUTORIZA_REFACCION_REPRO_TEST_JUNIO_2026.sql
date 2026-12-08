-- OBSOLETO - NO EJECUTAR
-- Script temporal de reproduccion del error de autorizacion (2026-12-08).
-- Se aplico en TEST_JUNIO_2026 para reproducir el fallo y ya fue reemplazado
-- por el fix en APLICADOS/TEST_JUNIO_2026/ALMACEN/.-- ============================================================================
-- REPRO en TEST_JUNIO_2026 - NO DEJAR APLICADO
-- 2026-12-08
-- Copia del SP tal como esta en PROD (incluye el bug de ORDEN_TRABAJO nulo)
-- mas el parametro P_TIPO_REFACCION que ya existia en TEST.
-- Objetivo: reproducir en el portal de TEST el mismo toast de error y validar
-- que la correccion (script siguiente) lo resuelve.
-- Despues de reproducir, aplicar:
--   20261208_AUTORIZA_REFACCION_ORDEN_TRABAJO_FIX_TEST_JUNIO_2026.sql
-- ============================================================================
ALTER PROCEDURE "TEST_JUNIO_2026"."SpPdxMTTOActualizarSolicitudRefaccion"(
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
            AND :P_CANTIDAD <> IFNULL(:V_CANT_ANT, -1)) THEN
        V_ACCION := 'CAMBIO';
    END IF;

    IF :V_ACCION IS NOT NULL THEN
        INSERT INTO "PdxMTTOBitacoraSolicitudesRefacciones" (
            "ID_SOLICITUD", "ORDEN_TRABAJO", "PLANTA", "ACCION",
            "REFACCION_ANTERIOR", "REFACCION_NUEVA",
            "CANTIDAD_ANTERIOR", "CANTIDAD_NUEVA",
            "ESTATUS_ANTERIOR", "ESTATUS_NUEVO",
            "USUARIO", "FECHA", "ORIGEN", "COMENTARIOS"
        )
        VALUES (
            :P_IDSOLICITUD,
            IFNULL(:P_ORDENTRABAJO, :V_OT),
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
            :P_USUARIOATIENDE,
            ADD_SECONDS(CURRENT_UTCTIMESTAMP, -6*3600),
            'USUARIO',
            CASE :V_ACCION
                 WHEN 'CAMBIO'     THEN 'Cambio de refaccion o cantidad'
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


