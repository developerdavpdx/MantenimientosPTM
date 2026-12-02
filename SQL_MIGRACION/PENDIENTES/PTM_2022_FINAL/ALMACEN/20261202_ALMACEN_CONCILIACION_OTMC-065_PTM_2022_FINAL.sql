-- ============================================================================
--  CONCILIACION OTMC-065  —  salidas de SAP sin movimiento en la plataforma
--  Schema: PTM_2022_FINAL   (PRODUCCION - solo ejecutar con autorizacion del usuario)
--  Fecha: 2026-12-02
--
--  CASO
--  La OTMC-065 (produccion) tiene en SAP DOS salidas del articulo 43000000016
--  (CONTACTOR MAGNETICO LC1D25F7, solicitado 1 pza):
--      DocNum 10244201 / DocEntry 141496  (19/11/2026 17:15)
--      DocNum 10244209 / DocEntry 141513  (20/11/2026 12:11)
--  Ninguna se registro en PdxMTTOMovimientosAlmacen porque el INSERT fallo:
--      "string is too long: Length of input string(31) is longer than defined(30):
--       'MARTÍN ENRIQUE VALDIVIA GODINEZ'"
--  Por eso la solicitud seguia "Pendiente" y el boton de devolucion no se
--  habilitaba, permitiendo una tercera salida.
--
--  QUÉ HACE (re-ejecutable: no duplica si el movimiento ya existe)
--   1) (Opcional) respaldo en TMP_BAK_MOVS_OTMC065_20261202 — para OTMC-065 no
--      hay nada que respaldar, ver nota del paso 0.
--      (si la tabla ya existe de una corrida previa, se reemplaza).
--   2) Inserta un movimiento SALIDA por cada salida de SAP de la OT que no
--      tenga registro en la plataforma. Toma del propio documento de SAP:
--      fecha, cantidad, dimensiones (OcrCode..OcrCode4) y las abreviaturas.
--      NOTA: RECIBE se guarda con el texto que trae SAP recortado a 30
--      caracteres, porque en ese momento el empleado no tenia abreviatura
--      (campo Pager). No se inventa el dato.
--   3) Marca "Atendida" la solicitud que ya quedo cubierta.
--   4) Verificacion y barrido general (solo lectura).
--
--  NOTA: en PTM_2022_FINAL la OTMC-065 no tiene solicitudes de refacciones
--  (el caso real es de produccion). El script no hace nada ahi, pero se deja
--  para poder conciliar cualquier OT que se indique.
--
--  ROLLBACK
--   DELETE FROM "PTM_2022_FINAL"."PdxMTTOMovimientosAlmacen"
--    WHERE "COMENTARIOS" LIKE 'CONCILIACION 2026-12-02%';
--   (si se creo el respaldo opcional, restaurar desde TMP_BAK_MOVS_OTMC065_20261202)
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 0) Respaldo (OPCIONAL)
--    La tabla TMP_BAK_MOVS_OTMC065_20261202 pudo quedar creada en un intento
--    anterior. Si es asi, borrala tu antes de correr esto:
--        DROP TABLE "PTM_2022_FINAL"."TMP_BAK_MOVS_OTMC065_20261202";
--    (si marca "no existe" no importa, sigue con el script).
--    OJO: para OTMC-065 NO hay movimientos que respaldar; se concilia
--    justamente porque nunca se grabaron. Por eso el respaldo es opcional y
--    el rollback del script queda documentado mas abajo (DELETE por COMENTARIOS).
-- ---------------------------------------------------------------------------
-- CREATE TABLE "PTM_2022_FINAL"."TMP_BAK_MOVS_OTMC065_20261202" AS
-- (
--     SELECT * FROM "PTM_2022_FINAL"."PdxMTTOMovimientosAlmacen"
--     WHERE "ID_SOLICITUD" IN (
--         SELECT "ID_SOLICITUD"
--         FROM "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones"
--         WHERE "ORDEN_TRABAJO" = 'OTMC-065'
--     )
-- );

-- ---------------------------------------------------------------------------
-- 1) Salidas de SAP de la OT que no tienen movimiento en la plataforma
-- ---------------------------------------------------------------------------
INSERT INTO "PTM_2022_FINAL"."PdxMTTOMovimientosAlmacen"
(
    "ID_SOLICITUD", "TIPO", "SOLICITANTE", "NUM_EMPLEADO", "AREA", "DOCENTRY",
    "ENTREGA", "RECIBE", "FECHA_INGRESO",
    "DEPT", "PROCESO", "GASTOS", "CEDIS",
    "CANTIDAD_REAL", "ESTATUS", "COMENTARIOS"
)
SELECT
    SR."ID_SOLICITUD",
    'SALIDA',
    LEFT(TRIM(IFNULL(E."firstName", '') || ' ' ||
               IFNULL(E."middleName", '') || ' ' ||
               IFNULL(E."lastName", '')), 80),
    LEFT(IFNULL(H."U_U_PDX_SOLICITANTE", ''), 20),
    LEFT(IFNULL(D."Name", ''), 50),
    H."DocEntry",
    LEFT(TRIM(IFNULL(I."U_ALMACENISTA", '')), 30),
    LEFT(TRIM(IFNULL(I."U_EMPLEADO", '')), 30),
    H."DocDate",
    LEFT(IFNULL(I."OcrCode", ''), 30),
    LEFT(IFNULL(I."OcrCode2", ''), 10),
    LEFT(IFNULL(I."OcrCode3", ''), 10),
    LEFT(IFNULL(I."OcrCode4", ''), 10),
    I."Quantity",
    1,
    'CONCILIACION 2026-12-02: salida registrada desde SAP (la original no se pudo grabar por longitud de RECIBE)'
FROM "PTM_2022_FINAL"."OIGE" H

INNER JOIN "PTM_2022_FINAL"."IGE1" I
    ON I."DocEntry" = H."DocEntry"

INNER JOIN "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones" SR
    ON SR."ORDEN_TRABAJO" = H."U_PDX_ORDEN_TRABAJO"
   AND SR."REFACCION_SOLICITADA" = I."ItemCode"

LEFT JOIN "PTM_2022_FINAL"."OHEM" E
    ON TRIM(E."ExtEmpNo") = TRIM(H."U_U_PDX_SOLICITANTE")

LEFT JOIN "PTM_2022_FINAL"."OUDP" D
    ON CAST(E."dept" AS NVARCHAR(50)) = CAST(D."Code" AS NVARCHAR(50))

WHERE H."U_PDX_ORDEN_TRABAJO" = 'OTMC-065'

  -- Solo cuando el articulo tiene UNA sola solicitud en la OT (evita duplicar)
  AND (SELECT COUNT(*)
       FROM "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones" S2
       WHERE S2."ORDEN_TRABAJO" = 'OTMC-065'
         AND S2."REFACCION_SOLICITADA" = I."ItemCode") = 1

  -- La solicitud debe seguir viva
  AND IFNULL(SR."ESTATUS", '') NOT IN ('ELIMINADA', 'NO SURTIDO', 'Cerrada', 'Cancelada')

  -- Y el documento de SAP no debe tener ya su movimiento
  AND NOT EXISTS (
        SELECT 1
        FROM "PTM_2022_FINAL"."PdxMTTOMovimientosAlmacen" M
        WHERE M."DOCENTRY" = H."DocEntry"
          AND M."TIPO" = 'SALIDA'
  );

-- ---------------------------------------------------------------------------
-- 2) Marcar "Atendida" la solicitud que ya quedo cubierta
-- ---------------------------------------------------------------------------
UPDATE "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones" SR
SET "ESTATUS" = 'Atendida'
WHERE SR."ORDEN_TRABAJO" = 'OTMC-065'
  AND (SELECT IFNULL(SUM(M."CANTIDAD_REAL"), 0)
       FROM "PTM_2022_FINAL"."PdxMTTOMovimientosAlmacen" M
       WHERE M."ID_SOLICITUD" = SR."ID_SOLICITUD"
         AND M."TIPO" = 'SALIDA'
         AND IFNULL(M."ESTATUS", 1) = 1) >= SR."CANTIDAD";

-- ---------------------------------------------------------------------------
-- 3) Verificacion
-- ---------------------------------------------------------------------------
-- 3.1 Solicitudes de la OT y cuanto tienen surtido
SELECT
    SR."ID_SOLICITUD",
    SR."ORDEN_TRABAJO",
    SR."REFACCION_SOLICITADA" AS "ITEM",
    SR."CANTIDAD"             AS "SOLICITADA",
    SR."ESTATUS",
    IFNULL(SAL."SURTIDO", 0)  AS "SURTIDO",
    IFNULL(DEV."DEVUELTO", 0) AS "DEVUELTO"
FROM "PTM_2022_FINAL"."PdxMTTOMPSolicitudRefacciones" SR

LEFT JOIN (
    SELECT "ID_SOLICITUD", SUM("CANTIDAD_REAL") AS "SURTIDO"
    FROM "PTM_2022_FINAL"."PdxMTTOMovimientosAlmacen"
    WHERE "TIPO" = 'SALIDA' AND IFNULL("ESTATUS", 1) = 1
    GROUP BY "ID_SOLICITUD"
) SAL ON SAL."ID_SOLICITUD" = SR."ID_SOLICITUD"

LEFT JOIN (
    SELECT "ID_SOLICITUD", SUM("CANTIDAD_REAL") AS "DEVUELTO"
    FROM "PTM_2022_FINAL"."PdxMTTOMovimientosAlmacen"
    WHERE "TIPO" = 'DEVOLUCION' AND IFNULL("ESTATUS", 1) = 1
    GROUP BY "ID_SOLICITUD"
) DEV ON DEV."ID_SOLICITUD" = SR."ID_SOLICITUD"

WHERE SR."ORDEN_TRABAJO" = 'OTMC-065';

-- 3.2 Movimientos conciliados (deben aparecer los DocEntry 141496 y 141513)
SELECT "ID_SOLICITUD", "TIPO", "DOCENTRY", "CANTIDAD_REAL",
       "RECIBE", "ENTREGA", "FECHA_INGRESO", "COMENTARIOS"
FROM "PTM_2022_FINAL"."PdxMTTOMovimientosAlmacen"
WHERE "COMENTARIOS" LIKE 'CONCILIACION 2026-12-02%'
ORDER BY "DOCENTRY";

-- ---------------------------------------------------------------------------
-- 4) Barrido general (solo lectura): TODAS las salidas hechas por la interfaz
--    que no tienen movimiento registrado. Sirve para saber si hay mas casos.
-- ---------------------------------------------------------------------------
SELECT H."DocEntry", H."DocNum", TO_VARCHAR(H."DocDate") AS "FECHA",
       L."ItemCode", L."Quantity", L."U_EMPLEADO",
       H."U_PDX_ORDEN_TRABAJO" AS "OT", H."Comments"
FROM "PTM_2022_FINAL"."OIGE" H

INNER JOIN "PTM_2022_FINAL"."IGE1" L
    ON L."DocEntry" = H."DocEntry"

LEFT JOIN "PTM_2022_FINAL"."PdxMTTOMovimientosAlmacen" M
    ON M."DOCENTRY" = H."DocEntry" AND M."TIPO" = 'SALIDA'

WHERE H."U_PDX_ORDEN_TRABAJO" IS NOT NULL
  AND M."ID_SOLICITUD" IS NULL

ORDER BY H."DocEntry" DESC;


