-- ============================================================================
--  LIMPIEZA - Prueba funcional "Tipo de refaccion" (IDONEO / ALTERNATIVO)
--  Schema: TEST_JUNIO_2026
--  Fecha: 2026-12-04
--
--  Elimina SOLO los datos creados durante la prueba en el portal:
--    ID_SOLICITUD 156, 157  -> OTMP-010 (preventivo, L1 PVC - Tanque de enfriamiento)
--    ID_SOLICITUD 158       -> OTMC-010 (correctivo, L1 PVC - Acampanadora)
--
--  Tambien regresa las OT a Liberado (2), porque al crear la solicitud el
--  portal las movio a "En espera de refaccion" (3) y al borrar las filas
--  ya no hay nada que las libere automaticamente.
--
--  Ejecutar 1 sola vez (es re-ejecutable: si ya no existen, no afecta).
-- ============================================================================

SET SCHEMA "TEST_JUNIO_2026";

-- 1) Historial de cambios de esas solicitudes
DELETE FROM "TEST_JUNIO_2026"."PdxMTTOBitacoraSolicitudesRefacciones"
 WHERE "ID_SOLICITUD" IN (156, 157, 158);

-- 2) Solicitudes de refaccion creadas en la prueba
DELETE FROM "TEST_JUNIO_2026"."PdxMTTOMPSolicitudRefacciones"
 WHERE "ID_SOLICITUD" IN (156, 157, 158);

-- 3) Regresar las OT a Liberado (2) solo si quedaron en 3 y ya no tienen pendientes
UPDATE "TEST_JUNIO_2026"."PdxMTTOMPGenerados"
   SET "ESTATUS" = 2
 WHERE "NUMERO_ORDEN" = 'OTMP-010'
   AND "ESTATUS" = 3
   AND NOT EXISTS (
        SELECT 1 FROM "TEST_JUNIO_2026"."PdxMTTOMPSolicitudRefacciones" S
         WHERE S."ORDEN_TRABAJO" = 'OTMP-010'
           AND UPPER(S."ESTATUS") = 'PENDIENTE'
   );

UPDATE "TEST_JUNIO_2026"."PdxMTTOMCGenerados"
   SET "ESTATUS" = 2
 WHERE "NUMERO_ORDEN" = 'OTMC-010'
   AND "ESTATUS" = 3
   AND NOT EXISTS (
        SELECT 1 FROM "TEST_JUNIO_2026"."PdxMTTOMPSolicitudRefacciones" S
         WHERE S."ORDEN_TRABAJO" = 'OTMC-010'
           AND UPPER(S."ESTATUS") = 'PENDIENTE'
   );

-- ----------------------------------------------------------------------------
-- Verificacion: las 3 solicitudes ya no deben existir y las OT deben estar en 2
-- ----------------------------------------------------------------------------
SELECT "ID_SOLICITUD", "ORDEN_TRABAJO", "REFACCION_SOLICITADA", "TIPO_REFACCION", "ESTATUS"
  FROM "TEST_JUNIO_2026"."PdxMTTOMPSolicitudRefacciones"
 WHERE "ID_SOLICITUD" IN (156, 157, 158);

SELECT "NUMERO_ORDEN", "ESTATUS"
  FROM "TEST_JUNIO_2026"."PdxMTTOMPGenerados"
 WHERE "NUMERO_ORDEN" = 'OTMP-010';

SELECT "NUMERO_ORDEN", "ESTATUS"
  FROM "TEST_JUNIO_2026"."PdxMTTOMCGenerados"
 WHERE "NUMERO_ORDEN" = 'OTMC-010';
