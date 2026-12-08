using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using Sap.Data.Hana;
using System;
using System.Collections.Generic;
using System.Data;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Web.Mvc;
using static MantenimientosPTM.AccesoDatosMetricas;
using static MantenimientosPTM.EmailNotificationService;

namespace MantenimientosPTM.Controllers
{
    public class MetricasController : Controller
    {
        readonly LogicaMetricas Logic = new LogicaMetricas();

        #region Views
        public ActionResult MetricasMtto()
        {
            return View();
        }
        public ActionResult CalendarioPlaneacion()
        {
            return View();
        }
        #endregion

        #region Métricas OEE

        // ========================================
        // PVC
        // ========================================
        [HttpGet]
        public JsonResult GetMetricasOEE_PVC(
            DateTime? FiltroFechaInicio,
            DateTime? FiltroFechaFin,
            string FiltroLinea,
            string FiltroPlanta,
            string FiltroProceso,
            string FiltroClasificacion)
        {
            GlobalCommands.JsonResponseMtto jsonResponse;

            try
            {
                DateTime dtFechaInicio, dtFechaFin;

                if (FiltroFechaInicio == null || FiltroFechaFin == null)
                {
                    DateTime hoy = DateTime.Now;
                    dtFechaInicio = new DateTime(hoy.Year, hoy.Month, 1);
                    dtFechaFin = dtFechaInicio.AddMonths(1).AddDays(-1);
                }
                else
                {
                    dtFechaInicio = (DateTime)FiltroFechaInicio;
                    dtFechaFin = (DateTime)FiltroFechaFin;
                }

                var parameters = new Dictionary<string, (object Value, ParameterDirection Direction, HanaDbType Type)>
                {
                    { "P_FECHA_INICIO", (dtFechaInicio, ParameterDirection.Input, HanaDbType.Date) },
                    { "P_FECHA_FIN",    (dtFechaFin,    ParameterDirection.Input, HanaDbType.Date) },
                    { "P_LINEA",        (string.IsNullOrEmpty(FiltroLinea)  ? (object)null : FiltroLinea,  ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_PLANTA",       (string.IsNullOrEmpty(FiltroPlanta) ? (object)null : FiltroPlanta, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CLASIFICACION", (string.IsNullOrEmpty(FiltroClasificacion) ? (object)null : FiltroClasificacion, ParameterDirection.Input, HanaDbType.NVarChar) }
                    //{ "P_AREA",       (string.IsNullOrEmpty(FiltroProceso) ? (object)null : FiltroProceso, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCGetMetricasOEE_PVC,
                    parameters
                );

                jsonResponse = BuildResponse(resultHana.JsonResult);
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new GlobalCommands.JsonResponseMtto { Status = "ERROR", Message = ex.ToString() });
            }
        }

        // ========================================
        // PEAD LISO
        // ========================================
        [HttpGet]
        public JsonResult GetMetricasOEE_PeadLiso(
            DateTime? FiltroFechaInicio,
            DateTime? FiltroFechaFin,
            string FiltroLinea,
            string FiltroPlanta,
            string FiltroProceso,
            string FiltroClasificacion)
        {
            GlobalCommands.JsonResponseMtto jsonResponse;

            try
            {
                DateTime dtFechaInicio, dtFechaFin;

                if (FiltroFechaInicio == null || FiltroFechaFin == null)
                {
                    DateTime hoy = DateTime.Now;
                    dtFechaInicio = new DateTime(hoy.Year, hoy.Month, 1);
                    dtFechaFin = dtFechaInicio.AddMonths(1).AddDays(-1);
                }
                else
                {
                    dtFechaInicio = (DateTime)FiltroFechaInicio;
                    dtFechaFin = (DateTime)FiltroFechaFin;
                }

                var parameters = new Dictionary<string, (object Value, ParameterDirection Direction, HanaDbType Type)>
        {
            { "P_FECHA_INICIO", (dtFechaInicio, ParameterDirection.Input, HanaDbType.Date) },
            { "P_FECHA_FIN",    (dtFechaFin,    ParameterDirection.Input, HanaDbType.Date) },
            { "P_LINEA",        (string.IsNullOrEmpty(FiltroLinea)  ? (object)null : FiltroLinea,  ParameterDirection.Input, HanaDbType.NVarChar) },
            { "P_PLANTA",       (string.IsNullOrEmpty(FiltroPlanta) ? (object)null : FiltroPlanta, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CLASIFICACION", (string.IsNullOrEmpty(FiltroClasificacion) ? (object)null : FiltroClasificacion, ParameterDirection.Input, HanaDbType.NVarChar) }
            //{ "P_AREA",         (string.IsNullOrEmpty(FiltroProceso) ? (object)null : FiltroProceso, ParameterDirection.Input, HanaDbType.NVarChar) }
        };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCGetMetricasOEE_PeadLiso,
                    parameters
                );

                jsonResponse = BuildResponse(resultHana.JsonResult);
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new GlobalCommands.JsonResponseMtto { Status = "ERROR", Message = ex.ToString() });
            }
        }

        // ========================================
        // CORRUGADO
        // ========================================
        [HttpGet]
        public JsonResult GetMetricasOEE_Corrugado(
            DateTime? FiltroFechaInicio,
            DateTime? FiltroFechaFin,
            string FiltroLinea,
            int? FiltroPlanta,   // 🔥 INT porque PLANTA en Corrugado es INT
            string FiltroProceso,
            string FiltroClasificacion)
        {
            GlobalCommands.JsonResponseMtto jsonResponse;

            try
            {
                DateTime dtFechaInicio, dtFechaFin;

                if (FiltroFechaInicio == null || FiltroFechaFin == null)
                {
                    DateTime hoy = DateTime.Now;
                    dtFechaInicio = new DateTime(hoy.Year, hoy.Month, 1);
                    dtFechaFin = dtFechaInicio.AddMonths(1).AddDays(-1);
                }
                else
                {
                    dtFechaInicio = (DateTime)FiltroFechaInicio;
                    dtFechaFin = (DateTime)FiltroFechaFin;
                }

                var parameters = new Dictionary<string, (object Value, ParameterDirection Direction, HanaDbType Type)>
                {
                    { "P_FECHA_INICIO", (dtFechaInicio,                ParameterDirection.Input, HanaDbType.Date) },
                    { "P_FECHA_FIN",    (dtFechaFin,                   ParameterDirection.Input, HanaDbType.Date) },
                    { "P_LINEA",        (string.IsNullOrEmpty(FiltroLinea) ? (object)null : FiltroLinea, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_PLANTA",       (FiltroPlanta ?? (object)null,  ParameterDirection.Input, HanaDbType.Integer) },
                    { "P_CLASIFICACION", (string.IsNullOrEmpty(FiltroClasificacion) ? (object)null : FiltroClasificacion, ParameterDirection.Input, HanaDbType.NVarChar) }
                    //{ "P_AREA",         (string.IsNullOrEmpty(FiltroProceso) ? (object)null : FiltroProceso, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCGetMetricasOEE_Corrugado,
                    parameters
                );

                jsonResponse = BuildResponse(resultHana.JsonResult);
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new GlobalCommands.JsonResponseMtto { Status = "ERROR", Message = ex.ToString() });
            }
        }

        // ========================================
        // INYECCIÓN
        // ========================================
        [HttpGet]
        public JsonResult GetMetricasOEE_INY(
            DateTime? FiltroFechaInicio,
            DateTime? FiltroFechaFin,
            string FiltroLinea,
            string FiltroPlanta,
            string FiltroProceso,
            string FiltroClasificacion)
        {
            GlobalCommands.JsonResponseMtto jsonResponse;

            try
            {
                DateTime dtFechaInicio, dtFechaFin;

                if (FiltroFechaInicio == null || FiltroFechaFin == null)
                {
                    DateTime hoy = DateTime.Now;
                    dtFechaInicio = new DateTime(hoy.Year, hoy.Month, 1);
                    dtFechaFin = dtFechaInicio.AddMonths(1).AddDays(-1);
                }
                else
                {
                    dtFechaInicio = (DateTime)FiltroFechaInicio;
                    dtFechaFin = (DateTime)FiltroFechaFin;
                }

                var parameters = new Dictionary<string, (object Value, ParameterDirection Direction, HanaDbType Type)>
                {
                    { "P_FECHA_INICIO", (dtFechaInicio, ParameterDirection.Input, HanaDbType.Date) },
                    { "P_FECHA_FIN",    (dtFechaFin,    ParameterDirection.Input, HanaDbType.Date) },
                    { "P_LINEA",        (string.IsNullOrEmpty(FiltroLinea)  ? (object)null : FiltroLinea,  ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_PLANTA",       (string.IsNullOrEmpty(FiltroPlanta) ? (object)null : FiltroPlanta, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CLASIFICACION", (string.IsNullOrEmpty(FiltroClasificacion) ? (object)null : FiltroClasificacion, ParameterDirection.Input, HanaDbType.NVarChar) }
                    //{ "P_AREA",         (string.IsNullOrEmpty(FiltroProceso) ? (object)null : FiltroProceso, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCGetMetricasOEE_INY,
                    parameters
                );

                jsonResponse = BuildResponse(resultHana.JsonResult);
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new GlobalCommands.JsonResponseMtto { Status = "ERROR", Message = ex.ToString() });
            }
        }

        // ========================================
        // INYECCIÓN
        // ========================================
        [HttpGet]
        public JsonResult GetMetricasOEE_TodosLosProcesos(
            DateTime? FiltroFechaInicio,
            DateTime? FiltroFechaFin,
            string FiltroPlanta,
            string FiltroProceso,
            string FiltroLinea = null,
            string FiltroClasificacion = null)
        {
            GlobalCommands.JsonResponseMtto jsonResponse;

            try
            {
                DateTime dtFechaInicio, dtFechaFin;

                if (FiltroFechaInicio == null || FiltroFechaFin == null)
                {
                    DateTime hoy = DateTime.Now;
                    dtFechaInicio = new DateTime(hoy.Year, hoy.Month, 1);
                    dtFechaFin = dtFechaInicio.AddMonths(1).AddDays(-1);
                }
                else
                {
                    dtFechaInicio = (DateTime)FiltroFechaInicio;
                    dtFechaFin = (DateTime)FiltroFechaFin;
                }

                var parameters = new Dictionary<string, (object Value, ParameterDirection Direction, HanaDbType Type)>
                {
                    { "P_FECHA_INICIO", (dtFechaInicio, ParameterDirection.Input, HanaDbType.Date) },
                    { "P_FECHA_FIN",    (dtFechaFin,    ParameterDirection.Input, HanaDbType.Date) },
                    { "P_LINEA",        (string.IsNullOrEmpty(FiltroLinea)  ? (object)null : FiltroLinea,  ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_PLANTA",       (string.IsNullOrEmpty(FiltroPlanta) ? (object)null : FiltroPlanta, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CLASIFICACION", (string.IsNullOrEmpty(FiltroClasificacion) ? (object)null : FiltroClasificacion, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var procesos = new Dictionary<string, MetricasOEEDto>();

                switch (FiltroPlanta)
                {
                    case "1":
                        procesos["PVC"] = Logic.EjecutarProceso(Logic.AD.GCGetMetricasOEE_PVC, parameters);
                        procesos["PEAD_CORR"] = Logic.EjecutarProceso(Logic.AD.GCGetMetricasOEE_Corrugado, parameters);
                        procesos["PEAD_LISO"] = Logic.EjecutarProceso(Logic.AD.GCGetMetricasOEE_PeadLiso, parameters);
                        break;
                    case "2":
                        procesos["PVC"] = Logic.EjecutarProceso(Logic.AD.GCGetMetricasOEE_PVC, parameters);
                        procesos["INY"] = Logic.EjecutarProceso(Logic.AD.GCGetMetricasOEE_INY, parameters);
                        break;
                }


                var consolidado = Logic.ConsolidarMetricas(procesos.Values);


                // Mismo formato que PVC (arreglo de 1 objeto) para reutilizar el front
                jsonResponse = BuildResponse(JsonConvert.SerializeObject(new[] { consolidado }));
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new GlobalCommands.JsonResponseMtto { Status = "ERROR", Message = ex.ToString() });
            }
        }

        // ========================================
        // REPORTE EXCEL — MTTR / MTBF / DISPONIBILIDAD TÉCNICA POR LÍNEA Y MES
        // ========================================
        /// <summary>
        /// Devuelve las bases + KPIs por (proceso, línea, mes) del periodo filtrado.
        /// ADITIVO: no toca los 4 SP del dashboard ni sus números.
        ///
        /// Filtros: FiltroFechaInicio / FiltroFechaFin (si faltan, mes actual),
        /// FiltroPlanta (planta del usuario), FiltroProceso (PVC / PEAD_LISO /
        /// PEAD_CORR / INY / TODOS / vacío), FiltroClasificacion.
        /// El filtro de LÍNEA se ignora a propósito: el reporte siempre desglosa
        /// todas las líneas del proceso.
        ///
        /// Se hace 1 llamada al SP por proceso (máx. 3), no una por línea y mes:
        /// cada llamada abre su propia conexión HANA.
        /// </summary>
        [HttpGet]
        public JsonResult GetMetricasOEE_PorLinea(
            DateTime? FiltroFechaInicio,
            DateTime? FiltroFechaFin,
            string FiltroPlanta,
            string FiltroProceso,
            string FiltroClasificacion)
        {
            try
            {
                DateTime dtFechaInicio, dtFechaFin;

                if (FiltroFechaInicio == null || FiltroFechaFin == null)
                {
                    DateTime hoy = DateTime.Now;
                    dtFechaInicio = new DateTime(hoy.Year, hoy.Month, 1);
                    dtFechaFin = dtFechaInicio.AddMonths(1).AddDays(-1);
                }
                else
                {
                    dtFechaInicio = (DateTime)FiltroFechaInicio;
                    dtFechaFin = (DateTime)FiltroFechaFin;
                }

                int planta = 0;
                int.TryParse(FiltroPlanta, out planta);
                if (planta == 0) planta = 1;

                var procesos = ProcesosDelReporte(FiltroProceso, planta);
                var filas = new List<MetricasOEEPorLineaDto>();

                foreach (var p in procesos)
                {
                    var parcial = Logic.ObtenerMetricasPorLinea(
                        dtFechaInicio,
                        dtFechaFin,
                        planta,
                        p.Clave,
                        string.IsNullOrEmpty(FiltroClasificacion) ? null : FiltroClasificacion);

                    if (parcial != null) filas.AddRange(parcial);
                }

                var payload = new
                {
                    Planta = planta,
                    FechaInicio = dtFechaInicio.ToString("yyyy-MM-dd"),
                    FechaFin = dtFechaFin.ToString("yyyy-MM-dd"),
                    Clasificacion = string.IsNullOrEmpty(FiltroClasificacion) ? null : FiltroClasificacion,
                    Procesos = procesos,
                    Filas = filas
                };

                return Json(new GlobalCommands.JsonResponseMtto
                {
                    Status = "OK",
                    Message = filas.Count > 0
                        ? "Métricas por línea obtenidas correctamente."
                        : "No se encontraron bitácoras en el periodo seleccionado.",
                    Data = JsonConvert.SerializeObject(payload)
                }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                // Mensaje corto: si el SP no está aplicado en el esquema activo el
                // driver devuelve "invalid procedure name". Avisar de forma clara
                // (el reporte por línea y mes es aditivo y requiere su script).
                var mensaje = ex.Message ?? "Error al obtener las métricas por línea.";
                var tecnico = mensaje;

                if (mensaje.IndexOf("procedure", StringComparison.OrdinalIgnoreCase) >= 0
                    || mensaje.IndexOf("SpPdxMTTOMetricasOEE_PorLineaMes", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    mensaje = "El reporte por línea y mes requiere el SP SpPdxMTTOMetricasOEE_PorLineaMes, "
                            + "que aún no está aplicado en el esquema activo. "
                            + "Script: SQL_MIGRACION/PENDIENTES/<esquema>/METRICAS/20261208_METRICAS_OEE_POR_LINEA_MES_<esquema>.sql";
                }

                return Json(new GlobalCommands.JsonResponseMtto
                {
                    Status = "ERROR",
                    Message = mensaje,
                    Data = tecnico
                });
            }
        }

        private class ProcesoReporte
        {
            public string Clave { get; set; }
            public string Nombre { get; set; }
            public int Orden { get; set; }
        }

        /// <summary>
        /// Catálogo de procesos del reporte por planta y normalización del filtro.
        /// Planta 1: PVC, PEAD Liso, Corrugado.  Planta 2: PVC, Inyección.
        /// Acepta también los IDs del combo (#FiltroProceso) por si llegan sin mapear.
        /// </summary>
        private List<ProcesoReporte> ProcesosDelReporte(string filtroProceso, int planta)
        {
            var todos = planta == 2
                ? new List<ProcesoReporte>
                {
                    new ProcesoReporte { Clave = "PVC", Nombre = "PVC",         Orden = 1 },
                    new ProcesoReporte { Clave = "INY", Nombre = "Inyección",   Orden = 2 }
                }
                : new List<ProcesoReporte>
                {
                    new ProcesoReporte { Clave = "PVC",       Nombre = "PVC",        Orden = 1 },
                    new ProcesoReporte { Clave = "PEAD_LISO", Nombre = "PEAD Liso",  Orden = 2 },
                    new ProcesoReporte { Clave = "PEAD_CORR", Nombre = "Corrugado",  Orden = 3 }
                };

            var clave = (filtroProceso ?? string.Empty).Trim().ToUpperInvariant();

            // IDs del combo (mapaProcesosP1 / mapaProcesosP2 del JS)
            if (clave == "1" || clave == "14") clave = "PVC";
            else if (clave == "7") clave = "PEAD_CORR";
            else if (clave == "9") clave = "PEAD_LISO";
            else if (clave == "15") clave = "INY";

            // Alias / textos del combo
            if (clave == "PEAD CORRUGADO" || clave == "CORRUGADO" || clave == "PEAD_CORRUGADO") clave = "PEAD_CORR";
            else if (clave == "PEAD LISO" || clave == "LISO" || clave == "LAMINA" || clave == "LÁMINA") clave = "PEAD_LISO";
            else if (clave == "INYECCION" || clave == "INYECCIÓN" || clave == "INY") clave = "INY";

            // Vacío o TODOS -> todos los de la planta
            if (string.IsNullOrEmpty(clave) || clave == "TODOS" || clave == "NONE")
                return todos;

            var encontrado = todos.FirstOrDefault(x => x.Clave == clave);
            return encontrado != null ? new List<ProcesoReporte> { encontrado } : todos;
        }

        // ========================================
        // 🔥 HELPER — evita repetir el if/else en los 3
        // ========================================
        private GlobalCommands.JsonResponseMtto BuildResponse(string jsonResult)
        {
            if (jsonResult == "[]")
                return new GlobalCommands.JsonResponseMtto
                {
                    Status = "NO",
                    Message = "No se encontraron métricas.",
                    Data = string.Empty
                };

            if (jsonResult.Contains("Error"))
                return new GlobalCommands.JsonResponseMtto
                {
                    Status = "ERROR",
                    Message = jsonResult,
                    Data = string.Empty
                };

            return new GlobalCommands.JsonResponseMtto
            {
                Status = "OK",
                Message = "Métricas obtenidas correctamente.",
                Data = jsonResult
            };
        }

        #endregion
    }
}