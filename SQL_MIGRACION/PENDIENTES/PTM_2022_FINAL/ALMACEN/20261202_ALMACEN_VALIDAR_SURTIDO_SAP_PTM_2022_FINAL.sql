-- ============================================================================
--  SpPdxMTTOValidarSurtidoSAP
--  Schema: PTM_2022_FINAL   (PRODUCCION - solo ejecutar con autorizacion - usar CREATE PROCEDURE la primera vez)
--  Fecha: 2026-12-02
--
--  MOTIVO
--  El 19 y 20/11/2026 se generaron DOS salidas en SAP para el mismo artículo de
--  la OTMC-065 (DocNum 10244201 y 10244209) porque la bitácora no registraba el
--  movimiento: el nombre de quien recibe ("MARTÍN ENRIQUE VALDIVIA GODINEZ",
--  31 caracteres) no cabía en P_RECIBE NVARCHAR(30) del SP
--  SpPdxMTTOInsertMovimientoAlmacen. Como la solicitud seguía "Pendiente", el
--  almacén podía volver a dar salida.
--
--  Este SP compara, por artículo:
--      solicitado en la OT            (PdxMTTOMPSolicitudRefacciones)
--   -  salidas que YA existen en SAP (OIGE/IGE1 por U_PDX_ORDEN_TRABAJO)
--   +  devoluciones registradas       (PdxMTTOMovimientosAlmacen)
--
--  El portal (AlmacenController.GenerarSalidaMercancia) lo usa como candado
--  ANTES de crear el documento: si (salidas SAP - devoluciones + nueva) supera
--  lo solicitado, no genera otra salida y avisa con el folio del documento.
--
--  Devuelve 3 result sets:
--    1) ItemCode, CANTIDAD_SALIDA, ULTIMO_DOCNUM, ULTIMA_FECHA   (lo que salió de SAP)
--    2) ItemCode, CANTIDAD_DEVUELTA                             (devoluciones en plataforma)
--    3) ItemCode, CANTIDAD_SOLICITADA                           (lo pedido en la OT)
--
--  Verificación después de crear:
--    CALL "PTM_2022_FINAL"."SpPdxMTTOValidarSurtidoSAP"('OTMC-065');
--    (debe devolver 3 result sets; en el primero debe aparecer 43000000016)
--
--  Si el SP no existe, el portal NO se detiene: solo registra el aviso en el log.
-- ============================================================================

CREATE PROCEDURE "PTM_2022_FINAL"."SpPdxMTTOValidarSurtidoSAP"
(
    IN P_ORDEN_TRABAJO NVARCHAR(50)
)
LANGUAGE SQLSCRIPT
SQL SECURITY INVOKER
AS
BEGIN

    -- ------------------------------------------------------------------
    -- 1) Salidas que YA existen en SAP para esta OT
    -- ------------------------------------------------------------------
    SELECT
        I."ItemCode"                  AS "ItemCode",
        SUM(I."Quantity")             AS "CANTIDAD_SALIDA",
        MAX(H."DocNum")               AS "ULTIMO_DOCNUM",
        MAX(TO_VARCHAR(H."DocDate"))  AS "ULTIMA_FECHA"
    FROM "PTM_2022_FINAL"."OIGE" H

    INNER JOIN "PTM_2022_FINAL"."IGE1" I
        ON I."DocEntry" = H."DocEntry"

    WHERE H."U_PDX_ORDEN_TRABAJO" = :P_ORDEN_TRABAJO

    GROUP BY I."ItemCode";

    -- ------------------------------------------------------------------
    -- 2) Devoluciones registradas en la plataforma para esta OT
    -- ------------------------------------------------------------------
    SELECT
        SR."REFACCION_SOLICITADA"            AS "ItemCode",
        SUM(IFNULL(MOV."CANTIDAD_REAL", 0))  AS "CANTIDAD_DEVUELTA"
    FROM "PTM_2022_FINAL"."PdxMTTOMovimientosAlmacen" MOV

    INNER JOIN "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones" SR
        ON SR."ID_SOLICITUD" = MOV."ID_SOLICITUD"

    WHERE SR."ORDEN_TRABAJO" = :P_ORDEN_TRABAJO
      AND MOV."TIPO" = 'DEVOLUCION'
      AND IFNULL(MOV."ESTATUS", 1) = 1

    GROUP BY SR."REFACCION_SOLICITADA";

    -- ------------------------------------------------------------------
    -- 3) Total solicitado por artículo en esta OT (sin canceladas)
    -- ------------------------------------------------------------------
    SELECT
        SR."REFACCION_SOLICITADA"          AS "ItemCode",
        SUM(IFNULL(SR."CANTIDAD", 0))      AS "CANTIDAD_SOLICITADA"
    FROM "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones" SR

    WHERE SR."ORDEN_TRABAJO" = :P_ORDEN_TRABAJO
      AND IFNULL(SR."ESTATUS", '') NOT IN ('ELIMINADA', 'NO SURTIDO', 'Cerrada', 'Cancelada')

    GROUP BY SR."REFACCION_SOLICITADA";

END;

