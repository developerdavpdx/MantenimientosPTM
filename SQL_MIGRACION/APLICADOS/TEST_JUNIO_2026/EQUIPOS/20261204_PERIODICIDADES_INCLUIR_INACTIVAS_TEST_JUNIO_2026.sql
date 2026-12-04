-- ============================================================================
--  SpPdxMTTOConsultarPeriodicidadesXEquipo
--  Schema: TEST_JUNIO_2026   (ON-PREMISE - ALTER PROCEDURE)
--  Fecha: 2026-12-04
--
--  MOTIVO
--  La rutina de un equipo se guarda por periodicidad (Rutina_<ID_EQUIPO_PERIODICIDAD>.cshtml).
--  Cuando se agrega/cambia una periodicidad, la fila vieja queda inactiva (ESTATUS=0)
--  y el archivo de rutina sigue existiendo bajo ese ID. Para poder reutilizar esa
--  rutina como respaldo (y no mostrar la plantilla default), el portal necesita
--  poder consultar tambien las periodicidades inactivas.
--
--  CAMBIO
--  Nuevo parametro opcional P_INCLUIR_INACTIVAS (default 0 = solo activas, como hoy).
--  Se agrega ESTATUS al resultado (antes no se devolvia).
--
--  Aplicar 1 sola vez. Re-ejecutable.
-- ============================================================================

SET SCHEMA "TEST_JUNIO_2026";

ALTER PROCEDURE "TEST_JUNIO_2026"."SpPdxMTTOConsultarPeriodicidadesXEquipo"
(
    IN P_IDEQUIPO         INTEGER,
    IN P_INCLUIR_INACTIVAS INTEGER DEFAULT 0
)
LANGUAGE SQLSCRIPT
SQL SECURITY INVOKER
AS
BEGIN

    SELECT
        EP."ID_EQUIPO_PERIODICIDAD",
        EP."ID_EQUIPO",
        EP."ID_PERIODICIDAD",
        PM."DESCRIPCION" AS "DESCRIPCION_PERIODICIDAD",
        EP."ESTATUS",
        EP."USUARIO",
        EP."FECHA_CREACION"
    FROM "PdxMTTOEquiposPeriodicidad" EP
    INNER JOIN "PdxMTTOPeriodicidadMant" PM
        ON PM."ID_PERIODICIDAD" = EP."ID_PERIODICIDAD"
       AND PM."STATUS" = 1
    WHERE (:P_INCLUIR_INACTIVAS = 1 OR EP."ESTATUS" = 1)
      AND (:P_IDEQUIPO IS NULL OR EP."ID_EQUIPO" = :P_IDEQUIPO)
    ORDER BY EP."ID_EQUIPO_PERIODICIDAD";

END;

-- ----------------------------------------------------------------------------
-- Verificacion
-- ----------------------------------------------------------------------------
SELECT PROCEDURE_NAME
  FROM SYS.PROCEDURES
 WHERE SCHEMA_NAME = 'TEST_JUNIO_2026'
   AND PROCEDURE_NAME = 'SpPdxMTTOConsultarPeriodicidadesXEquipo';

-- Solo activas (comportamiento del modal de equipos)
CALL "TEST_JUNIO_2026"."SpPdxMTTOConsultarPeriodicidadesXEquipo"(426, 0);

-- Todas (para el respaldo de rutina): debe traer tambien la inactiva
CALL "TEST_JUNIO_2026"."SpPdxMTTOConsultarPeriodicidadesXEquipo"(426, 1);
