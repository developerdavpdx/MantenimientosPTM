-- ============================================================================
--  LIMPIEZA - Solicitud de diagnostico ZZTEST-REF (PTM_2022_FINAL)
--  Fecha: 2026-12-05
--
--  Se creo con un POST de diagnostico para validar que "Solicitar Refaccion"
--  ya funciona despues del kit 20261205_1000.
--
--  ID_SOLICITUD: 297
--  ORDEN_TRABAJO: ZZTEST-REF
--  USUARIO: soporte@ptmexico.com
--
--  No existe la OT, por lo que no hay estatus de mantenimiento que regresar.
--  Solo se borran la solicitud y su fila de bitacora.
-- ============================================================================

SET SCHEMA "PTM_2022_FINAL";

-- 1) Historial de la solicitud de prueba
DELETE FROM "PTM_2022_FINAL"."PdxMTTOBitacoraSolicitudesRefacciones"
 WHERE "ID_SOLICITUD" = 297
    OR "ORDEN_TRABAJO" = 'ZZTEST-REF';

-- 2) Solicitud de prueba
DELETE FROM "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones"
 WHERE "ID_SOLICITUD" = 297
    OR "ORDEN_TRABAJO" = 'ZZTEST-REF';

-- 3) Verificacion: ambas consultas deben devolver 0
SELECT COUNT(*) AS "SOLICITUDES_ZZTEST"
  FROM "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones"
 WHERE "ORDEN_TRABAJO" = 'ZZTEST-REF';

SELECT COUNT(*) AS "BITACORA_ZZTEST"
  FROM "PTM_2022_FINAL"."PdxMTTOBitacoraSolicitudesRefacciones"
 WHERE "ORDEN_TRABAJO" = 'ZZTEST-REF';
