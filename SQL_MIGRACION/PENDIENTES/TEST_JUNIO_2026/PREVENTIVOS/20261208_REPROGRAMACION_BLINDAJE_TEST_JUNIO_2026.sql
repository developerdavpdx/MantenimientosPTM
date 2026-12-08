-- ============================================================================
-- BLINDAJE - SpPdxMTTOSolicitarReprogramacion - TEST_JUNIO_2026 - 2026-12-08
--
-- 1) ID_SOLICITUD: el portal manda P_ID_SOLICITUD con el valor de la pantalla.
--    Si el listado se recargo (SignalR) y ese ID ya no existe o es de otra OT,
--    el COALESCE lo tomaba como valido: el MERGE no actualizaba y el SELECT
--    final devolvia 0 filas ("No se recibieron datos de la solicitud.").
--    FIX: el ID solo se acepta si pertenece a la MISMA orden; si no, se
--    resuelve por NUMERO_ORDEN. El flujo de ACEPTAR/RECHAZAR (NUMERO_ORDEN
--    NULL) sigue resolviendo por ID_SOLICITUD.
--
-- 2) ESTATUS: solo se permite solicitar reprogramacion con la OT en
--    Liberado (2) o En espera de refaccion (3). Si esta cerrada (4) o en
--    cualquier otro estatus, aborta con ORDEN_NO_REPROGRAMABLE y no escribe.
--    El controller traduce ese token a un mensaje entendible.
--
-- ALTER PROCEDURE (on-premise). Re-ejecutable. No cambia reglas de negocio.
-- ============================================================================
ALTER PROCEDURE "TEST_JUNIO_2026"."SpPdxMTTOSolicitarReprogramacion" (
    IN P_ID_SOLICITUD     INTEGER,
    IN P_ID_EQUIPO        INTEGER,
    IN P_NUMERO_ORDEN     NVARCHAR(50),
    IN P_FECHA_REP_INICIO TIMESTAMP,
    IN P_FECHA_REP_FIN    TIMESTAMP,
    IN P_ENVIAR_SIGUIENTE_MES BOOLEAN,
    IN P_MOTIVO           NVARCHAR(500),
    IN P_USUARIO_SOLICITA NVARCHAR(150),
    IN P_ID_PERIODICIDAD  INTEGER,
    IN P_PLANTA           INTEGER,
    IN P_ESTATUS          NVARCHAR(20)   -- ✅ NULL = crear/editar | 'Aceptada'/'Rechazada' = resolver
)
LANGUAGE SQLSCRIPT
SQL SECURITY INVOKER
AS
BEGIN

    DECLARE V_FECHA_MEXICO LONGDATE;
    DECLARE V_ESTATUS_OT INTEGER;

    SELECT ADD_SECONDS(CURRENT_UTCTIMESTAMP, -6*3600)
    INTO V_FECHA_MEXICO
    FROM DUMMY;

    -- 2026-12-08: solo se puede (re)programar una OT en Liberado (2) o en
    -- En espera de refaccion (3). Cerrada (4, con o sin todas las firmas) ya no
    -- se mueve. La ruta de aceptar/rechazar no se valida aqui.
    IF IFNULL(UPPER(TRIM(:P_ESTATUS)), '') NOT IN ('ACEPTADA', 'RECHAZADA') THEN
        SELECT MAX("ESTATUS") INTO V_ESTATUS_OT
          FROM "PdxMTTOMPGenerados"
         WHERE "NUMERO_ORDEN" = :P_NUMERO_ORDEN;

        IF IFNULL(:V_ESTATUS_OT, 0) NOT IN (2, 3) THEN
            SIGNAL SQL_ERROR_CODE 10002
            SET MESSAGE_TEXT = 'ORDEN_NO_REPROGRAMABLE';
        END IF;
    END IF;
    MERGE INTO "PdxMTTOSolicitudesReprogramacion" AS T
    USING (
        SELECT COALESCE(
            (
                SELECT MAX("ID_SOLICITUD")
                FROM "PdxMTTOSolicitudesReprogramacion"
                WHERE "ID_SOLICITUD" = NULLIF(:P_ID_SOLICITUD, 0)
                  AND (:P_NUMERO_ORDEN IS NULL OR "NUMERO_ORDEN" = :P_NUMERO_ORDEN)
            ),
            (
                SELECT MAX("ID_SOLICITUD")
                FROM "PdxMTTOSolicitudesReprogramacion"
                WHERE "NUMERO_ORDEN" = :P_NUMERO_ORDEN
                  AND "ESTATUS" <> 'Rechazada'
            )
        ) AS ID_SOLICITUD
        FROM DUMMY
    ) AS S
    ON T."ID_SOLICITUD" = S.ID_SOLICITUD

    WHEN MATCHED
        -- ✅ solo se puede tocar (editar o resolver) si sigue Pendiente
         AND (T."ESTATUS" = 'Aceptada' OR T."ESTATUS" = 'Pendiente' OR T."ESTATUS" = 'NA')
    THEN
    UPDATE SET

        "ID_EQUIPO" = CASE
            WHEN :P_ID_EQUIPO IS NULL
            THEN T."ID_EQUIPO"
            ELSE :P_ID_EQUIPO
        END,

        "NUMERO_ORDEN" = CASE
            WHEN :P_NUMERO_ORDEN IS NULL OR :P_NUMERO_ORDEN = ''
            THEN T."NUMERO_ORDEN"
            ELSE :P_NUMERO_ORDEN
        END,
        
		"FECHA_REAL_INICIO" = CASE
		    WHEN :P_ENVIAR_SIGUIENTE_MES = TRUE THEN NULL
		    WHEN :P_FECHA_REP_INICIO IS NULL THEN T."FECHA_REAL_INICIO"
		    ELSE :P_FECHA_REP_INICIO
		END,
		"FECHA_REAL_FIN" = CASE
		    WHEN :P_ENVIAR_SIGUIENTE_MES = TRUE THEN NULL
		    WHEN :P_FECHA_REP_FIN IS NULL THEN T."FECHA_REAL_FIN"
		    ELSE :P_FECHA_REP_FIN
		END,

        "MOTIVO" = CASE
            WHEN :P_MOTIVO IS NULL OR :P_MOTIVO = ''
            THEN T."MOTIVO"
            ELSE :P_MOTIVO
        END,
        
        "ENVIAR_SIGUIENTE_MES" = CASE
		    WHEN :P_ENVIAR_SIGUIENTE_MES IS NULL THEN T."ENVIAR_SIGUIENTE_MES"
		    ELSE :P_ENVIAR_SIGUIENTE_MES
		END,

        "USUARIO_SOLICITA" = CASE
            WHEN :P_USUARIO_SOLICITA IS NULL OR :P_USUARIO_SOLICITA = ''
            THEN T."USUARIO_SOLICITA"
            ELSE :P_USUARIO_SOLICITA
        END,

        "ID_PERIODICIDAD" = CASE
            WHEN :P_ID_PERIODICIDAD IS NULL
            THEN T."ID_PERIODICIDAD"
            ELSE :P_ID_PERIODICIDAD
        END,

        "PLANTA" = CASE
            WHEN :P_PLANTA IS NULL
            THEN T."PLANTA"
            ELSE :P_PLANTA
        END,

        -- ✅ solo cambia ESTATUS si viene explícito 'Aceptada' o 'Rechazada'
		"ESTATUS" = CASE

		    -- Si no viene estatus, no modificar el actual
		    WHEN :P_ESTATUS IS NULL
		    THEN T."ESTATUS"
		
		    -- Solo si viene explícitamente
		    WHEN :P_ESTATUS IN ('Aceptada', 'Rechazada')
		    THEN :P_ESTATUS
		
		    WHEN :P_ENVIAR_SIGUIENTE_MES = TRUE  -- ✅ si marca siguiente mes → Pendiente
		    THEN 'Pendiente'
		
		    WHEN :P_ENVIAR_SIGUIENTE_MES = FALSE
		         AND :P_FECHA_REP_INICIO IS NOT NULL
		         AND :P_FECHA_REP_FIN IS NOT NULL
		    THEN 'NA'
		
		    ELSE T."ESTATUS"
		
		END,
        "FECHA_ULT_MOD" = :V_FECHA_MEXICO

    WHEN NOT MATCHED THEN
        INSERT (
            "ID_EQUIPO",
            "NUMERO_ORDEN",
            "MOTIVO",
            "USUARIO_SOLICITA",
            "ID_PERIODICIDAD",
            "PLANTA",
            "ESTATUS",
            "FECHA_CREACION",
            "FECHA_ULT_MOD",
            "FECHA_REAL_INICIO",
			"FECHA_REAL_FIN",
			"ENVIAR_SIGUIENTE_MES"
        )
        VALUES (
            :P_ID_EQUIPO,
            IFNULL(NULLIF(:P_NUMERO_ORDEN, ''), 'S/N'),
            IFNULL(NULLIF(:P_MOTIVO, ''), 'S/N'),
            IFNULL(NULLIF(:P_USUARIO_SOLICITA, ''), 'S/N'),
            :P_ID_PERIODICIDAD,
            :P_PLANTA,
            CASE 
	            WHEN :P_ENVIAR_SIGUIENTE_MES = FALSE AND :P_FECHA_REP_INICIO IS NOT NULL AND :P_FECHA_REP_FIN IS NOT NULL 
	            THEN 'NA'
	            ELSE 'Pendiente'
	        END,
            :V_FECHA_MEXICO,
            :V_FECHA_MEXICO,
            :P_FECHA_REP_INICIO,
			:P_FECHA_REP_FIN,
			:P_ENVIAR_SIGUIENTE_MES
        );

    -- RETORNO: soporta ambos casos (crear/editar por equipo+orden, o resolver por ID_SOLICITUD)
    SELECT "ID_SOLICITUD", "ESTATUS" AS "ESTATUS_ACTUAL"
    FROM "PdxMTTOSolicitudesReprogramacion"
    WHERE "ID_SOLICITUD" = COALESCE(
	    (
	        SELECT MAX("ID_SOLICITUD")
	        FROM "PdxMTTOSolicitudesReprogramacion"
	        WHERE "ID_SOLICITUD" = NULLIF(:P_ID_SOLICITUD, 0)
	          AND (:P_NUMERO_ORDEN IS NULL OR "NUMERO_ORDEN" = :P_NUMERO_ORDEN)
	    ),
	    (
	        SELECT "ID_SOLICITUD"
	        FROM "PdxMTTOSolicitudesReprogramacion"
	        WHERE "ID_EQUIPO" = :P_ID_EQUIPO
	          AND "NUMERO_ORDEN" = IFNULL(NULLIF(:P_NUMERO_ORDEN, ''), 'S/N')
	        ORDER BY "ID_SOLICITUD" DESC
	        LIMIT 1
	    )
	);
END
