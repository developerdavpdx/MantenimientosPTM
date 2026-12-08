using log4net;
using MantenimientosPTM.Hubs;
using MantenimientosPTM.Models.Dto;
using MantenimientosPTM.Models.LogicaNegocio;
using MantenimientosPTM.Service.Email.Implementations;
using MantenimientosPTM.Service.Email.Models;
using Microsoft.Ajax.Utilities;
using Microsoft.AspNet.SignalR;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using Sap.Data.Hana;
using System;
using System.Collections.Generic;
using System.Configuration;
using System.Data;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Security.Cryptography;
using System.Threading.Tasks;
using System.Web;
using System.Web.Mvc;
using System.Web.UI.WebControls;
using static MantenimientosPTM.AccesoDatosAlmacen;
using static MantenimientosPTM.AccesoDatosPlaneacion;

namespace MantenimientosPTM.Controllers
{
    public class AlmacenController : Controller
    {
        readonly LogicaAlmacen Logic = new LogicaAlmacen();
        readonly LogicaMantenimientosPreventivos LogicMP = new LogicaMantenimientosPreventivos();
        readonly LogicaMantenimientosCorrectivos LogicMC = new LogicaMantenimientosCorrectivos();
        private static readonly ILog log = LogManager.GetLogger("AlmacenSolicitudCompra");


        #region Views
        public ActionResult SolicitudRefacciones()
        {
            return View();
        }
        public ActionResult SolicitudOC()
        {

            return View();
        }
        public ActionResult EntradasMercancia()
        {
            return View();
        }
        public ActionResult ReporteStock()
        {
            return View();
        }
        #endregion

        #region Endpoints
        [HttpGet]
        public JsonResult BuscarProveedor(string query, string Usuario)
        {
            try
            {
                if (string.IsNullOrEmpty(query))
                {
                    return Json(new List<object>(), JsonRequestBehavior.AllowGet);
                }

                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_QUERY",   (query,   ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_USUARIO", (Usuario, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCConsultaProveedores,
                    parameters
                );

                List<AccesoDatosAlmacen.Proveedores> proveedores = new List<AccesoDatosAlmacen.Proveedores>();
                if (!string.IsNullOrEmpty(resultHana.JsonResult) && resultHana.JsonResult != "[]")
                {
                    proveedores = JsonConvert.DeserializeObject<List<AccesoDatosAlmacen.Proveedores>>(resultHana.JsonResult);
                }

                return Json(proveedores, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                string MethodName = MethodBase.GetCurrentMethod().Name;
                string ControllerName = this.ControllerContext.RouteData.Values["controller"].ToString();
                string msg = $"Error al buscar proveedores en {MethodName} de {ControllerName}. Error: {ex.Message}";
                return Json(new List<object>(), JsonRequestBehavior.AllowGet);
            }
        }
        public JsonResult GetSolicitudesRefacciones()
        {
            try
            {
                // ✅ Parámetros DataTables
                string draw = Request.Form["draw"];
                int NroPeticion = Convert.ToInt32(!string.IsNullOrEmpty(draw) ? draw : "0");

                string lenght = Request.Form["length"];
                int CantidadRegistros = Convert.ToInt32(!string.IsNullOrEmpty(lenght) ? lenght : "10");

                string start = Request.Form["start"];
                int OmitirRegistros = Convert.ToInt32(!string.IsNullOrEmpty(start) ? start : "0");

                // ✅ Parámetros de filtros
                string FiltroOrden = Request.Form["FiltroOrdenTrabajo"];
                string FiltroFechaInicio = Request.Form["FiltroFechaInicio"];
                string FiltroFechaFin = Request.Form["FiltroFechaFin"];
                string FiltroPlanta = Request.Form["FiltroPlanta"];
                string FiltroNivelUrgencia = Request.Form["FiltroNivelUrgencia"];
                string FiltroRefaccion = Request.Form["FiltroRefaccion"];


                // ✅ Si no vienen fechas, usar mes actual (igual que tu otro método)
                DateTime dtFechaInicio;
                DateTime dtFechaFin;

                if (string.IsNullOrEmpty(FiltroFechaInicio) || string.IsNullOrEmpty(FiltroFechaFin))
                {
                    DateTime hoy = DateTime.Now;
                    dtFechaInicio = new DateTime(hoy.Year, hoy.Month, 1);
                    dtFechaFin = dtFechaInicio.AddMonths(1).AddDays(-1);
                }
                else
                {
                    dtFechaInicio = DateTime.Parse(FiltroFechaInicio);
                    dtFechaFin = DateTime.Parse(FiltroFechaFin);
                }

                // ✅ Parameters
                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_FILTRO_ORDEN",        (string.IsNullOrEmpty(FiltroOrden) ? (object)null : FiltroOrden, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_FILTRO_FECHA_INICIO", (dtFechaInicio, ParameterDirection.Input, HanaDbType.Date) },
                    { "P_FILTRO_FECHA_FIN",    (dtFechaFin,    ParameterDirection.Input, HanaDbType.Date) },
                    { "P_FILTRO_PLANTA",    (string.IsNullOrEmpty(FiltroPlanta) ? (object)null : FiltroPlanta, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_FILTRO_URGENCIA", (string.IsNullOrEmpty(FiltroNivelUrgencia) ? (object)null : FiltroNivelUrgencia, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_FILTRO_REFACCION", (string.IsNullOrEmpty(FiltroRefaccion) ? (object)null : FiltroRefaccion, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCConsultaSolicitudesRefaccionesMP, // ⚠️ Agrega esta constante en tu AD
                    parameters
                );

                // ✅ Deserializar resultado
                List<SolicitudRefaccionLIST> solicitudes = new List<SolicitudRefaccionLIST>();

                if (!string.IsNullOrEmpty(resultHana.JsonResult) && resultHana.JsonResult != "[]")
                {
                    solicitudes = JsonConvert.DeserializeObject<List<SolicitudRefaccionLIST>>(resultHana.JsonResult);
                }

                // ✅ Paginación en memoria (igual que tu método de mantenimientos)
                int totalRegistros = solicitudes.Count();
                var solicitudesPaginadas = solicitudes.Skip(OmitirRegistros).Take(CantidadRegistros).ToList();

                // ✅ Retornar formato DataTables
                var resultado = Json(new
                {
                    draw = NroPeticion,
                    recordsTotal = totalRegistros,
                    recordsFiltered = totalRegistros,
                    data = solicitudesPaginadas
                }, JsonRequestBehavior.AllowGet);

                resultado.MaxJsonLength = 2147483644;

                return resultado;
            }
            catch (Exception ex)
            {
                string MethodName = MethodBase.GetCurrentMethod().Name;
                string ControllerName = this.ControllerContext.RouteData.Values["controller"].ToString();
                string msg = $"No es posible obtener las solicitudes de refacción en {MethodName} de {ControllerName}. Error: ";

                return Json(new
                {
                    draw = 0,
                    recordsTotal = 0,
                    recordsFiltered = 0,
                    data = new List<object>(),
                    error = msg + ex.Message
                }, JsonRequestBehavior.AllowGet);
            }
        }

        /// <summary>
        /// Reporte de backorder de refacciones para exportar a Excel:
        /// lo solicitado inicialmente, lo modificado, lo entregado y lo devuelto,
        /// con fechas y responsables. Usa los mismos filtros del listado y el
        /// periodo se aplica sobre FECHA_SOLICITUD.
        /// </summary>
        [HttpPost]
        public ActionResult GetBackorderRefacciones()
        {
            try
            {
                string FiltroOrden = Request.Form["FiltroOrdenTrabajo"];
                string FiltroFechaInicio = Request.Form["FiltroFechaInicio"];
                string FiltroFechaFin = Request.Form["FiltroFechaFin"];
                string FiltroPlanta = Request.Form["FiltroPlanta"];
                string FiltroNivelUrgencia = Request.Form["FiltroNivelUrgencia"];
                string FiltroRefaccion = Request.Form["FiltroRefaccion"];

                // Sin fechas se usa el mes actual (mismo criterio que el listado)
                DateTime dtFechaInicio;
                DateTime dtFechaFin;

                if (string.IsNullOrEmpty(FiltroFechaInicio) || string.IsNullOrEmpty(FiltroFechaFin))
                {
                    DateTime hoy = DateTime.Now;
                    dtFechaInicio = new DateTime(hoy.Year, hoy.Month, 1);
                    dtFechaFin = dtFechaInicio.AddMonths(1).AddDays(-1);
                }
                else
                {
                    dtFechaInicio = DateTime.Parse(FiltroFechaInicio);
                    dtFechaFin = DateTime.Parse(FiltroFechaFin);
                }

                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_FECHA_INICIO", (dtFechaInicio, ParameterDirection.Input, HanaDbType.Date) },
                    { "P_FECHA_FIN",    (dtFechaFin,    ParameterDirection.Input, HanaDbType.Date) },
                    { "P_PLANTA",       (string.IsNullOrEmpty(FiltroPlanta) ? (object)null : FiltroPlanta, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_ORDEN",        (string.IsNullOrEmpty(FiltroOrden) ? (object)null : FiltroOrden, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_URGENCIA",     (string.IsNullOrEmpty(FiltroNivelUrgencia) ? (object)null : FiltroNivelUrgencia, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_REFACCION",    (string.IsNullOrEmpty(FiltroRefaccion) ? (object)null : FiltroRefaccion, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var resultBackorder = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCRptBackorderRefacciones,
                    parameters
                );

                if (!string.IsNullOrEmpty(resultBackorder.JsonResult) && resultBackorder.JsonResult.Contains("ERROR"))
                {
                    return Json(new
                    {
                        Status = "ERROR",
                        Message = "No fue posible generar el reporte de backorder: " + resultBackorder.JsonResult,
                        Data = new { Lineas = new List<object>(), Bitacora = new List<object>() }
                    }, JsonRequestBehavior.AllowGet);
                }

                var resultBitacora = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCRptBitacoraRefacciones,
                    parameters
                );

                List<BackorderRefaccionLIST> lineas = new List<BackorderRefaccionLIST>();
                List<BackorderBitacoraLIST> bitacora = new List<BackorderBitacoraLIST>();

                if (!string.IsNullOrEmpty(resultBackorder.JsonResult) && resultBackorder.JsonResult != "[]")
                {
                    lineas = JsonConvert.DeserializeObject<List<BackorderRefaccionLIST>>(resultBackorder.JsonResult);
                }

                if (!string.IsNullOrEmpty(resultBitacora.JsonResult) && resultBitacora.JsonResult != "[]")
                {
                    bitacora = JsonConvert.DeserializeObject<List<BackorderBitacoraLIST>>(resultBitacora.JsonResult);
                }

                var resultado = new
                {
                    Status = "OK",
                    Message = "Reporte de backorder generado correctamente",
                    Periodo = new
                    {
                        Inicio = dtFechaInicio.ToString("yyyy-MM-dd"),
                        Fin = dtFechaFin.ToString("yyyy-MM-dd")
                    },
                    Data = new
                    {
                        Lineas = lineas,
                        Bitacora = bitacora
                    }
                };

                // Se serializa con Json.NET (no con JavaScriptSerializer) para que se
                // respeten los [JsonProperty] de los modelos y el exportador reciba
                // las columnas con el mismo nombre que devuelve el SP (UPPER_SNAKE).
                string json = JsonConvert.SerializeObject(resultado);
                return Content(json, "application/json", System.Text.Encoding.UTF8);
            }
            catch (Exception ex)
            {
                string MethodName = MethodBase.GetCurrentMethod().Name;
                string ControllerName = this.ControllerContext.RouteData.Values["controller"].ToString();
                string msg = $"No es posible generar el reporte de backorder en {MethodName} de {ControllerName}. Error: ";

                return Json(new
                {
                    Status = "ERROR",
                    Message = msg + ex.Message,
                    Data = new { Lineas = new List<object>(), Bitacora = new List<object>() }
                }, JsonRequestBehavior.AllowGet);
            }
        }

        [HttpGet]
        public JsonResult GetObtenerDatosSolicitante(string planta, string nombreSolicitante, string numeroNomina)
        {
            try
            {
                // Limpiar valores
                nombreSolicitante = (nombreSolicitante ?? "").Trim();
                numeroNomina = (numeroNomina ?? "").Trim();
                planta = (planta ?? "").Trim();

                // Si no viene ni nómina ni nombre, no buscar
                if (string.IsNullOrEmpty(numeroNomina) && string.IsNullOrEmpty(nombreSolicitante))
                {
                    return Json(null, JsonRequestBehavior.AllowGet);
                }

                // Parámetros para el SP
                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    {
                        "P_PLANTA", (string.IsNullOrEmpty(planta) ? (object)null : planta, ParameterDirection.Input, HanaDbType.Integer)
                    },
                    {
                        "P_NOMBRE", ( string.IsNullOrEmpty(nombreSolicitante) ? (object)null : nombreSolicitante, ParameterDirection.Input, HanaDbType.NVarChar)
                    },
                    {
                        "P_NUM_NOMINA", (string.IsNullOrEmpty(numeroNomina) ? (object)null : numeroNomina, ParameterDirection.Input, HanaDbType.NVarChar)
                    }

                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCBuscarDatosSolicitante,
                    parameters
                );

                // Lista de resultados
                List<Solicitante> solicitantes = new List<Solicitante>();

                if (!string.IsNullOrEmpty(resultHana.JsonResult) &&
                    resultHana.JsonResult != "[]")
                {
                    solicitantes = JsonConvert.DeserializeObject<List<Solicitante>>(
                        resultHana.JsonResult
                    );
                }

                // Regresar solamente el primer resultado encontrado
                var solicitante = solicitantes.FirstOrDefault();

                if (solicitante == null)
                {
                    return Json(new
                    {
                        encontrado = false,
                        mensaje = "No se encontró un usuario con los datos ingresados o no pertenece a la planta seleccionada.",
                        datos = (object)null
                    }, JsonRequestBehavior.AllowGet);
                }

                return Json(new
                {
                    encontrado = true,
                    mensaje = "",
                    datos = solicitante
                }, JsonRequestBehavior.AllowGet);

            }
            catch (Exception ex)
            {
                string MethodName = MethodBase.GetCurrentMethod().Name;
                string ControllerName = this.ControllerContext.RouteData.Values["controller"].ToString();

                string msg =
                    $"Error al buscar datos del solicitante en {MethodName} de {ControllerName}. Error: {ex.Message}";

                log.Error(msg, ex);

                return Json(null, JsonRequestBehavior.AllowGet);
            }
        }

        public JsonResult GetOrdenesCompra()
        {
            try
            {
                // ✅ Parámetros DataTables
                string draw = Request.Form["draw"];
                int NroPeticion = Convert.ToInt32(!string.IsNullOrEmpty(draw) ? draw : "0");

                string lenght = Request.Form["length"];
                int CantidadRegistros = Convert.ToInt32(!string.IsNullOrEmpty(lenght) ? lenght : "10");

                string start = Request.Form["start"];
                int OmitirRegistros = Convert.ToInt32(!string.IsNullOrEmpty(start) ? start : "0");

                // ✅ Parámetros de filtros
                string FiltroOC = Request.Form["FiltroOC"];
                string FiltroCardName = Request.Form["FiltroCN"];
                string FiltroFechaInicio = Request.Form["FiltroFechaInicio"];
                string FiltroFechaFin = Request.Form["FiltroFechaFin"];
                string FiltroPlanta = Request.Form["FiltroPlanta"];



                // ✅ Si no vienen fechas, usar mes actual (igual que tu otro método)
                DateTime dtFechaInicio;
                DateTime dtFechaFin;

                if (string.IsNullOrEmpty(FiltroFechaInicio) || string.IsNullOrEmpty(FiltroFechaFin))
                {
                    DateTime hoy = DateTime.Now;
                    dtFechaInicio = new DateTime(hoy.Year, hoy.Month, 1);
                    dtFechaFin = dtFechaInicio.AddMonths(1).AddDays(-1);
                }
                else
                {
                    dtFechaInicio = DateTime.Parse(FiltroFechaInicio);
                    dtFechaFin = DateTime.Parse(FiltroFechaFin);
                }

                // ✅ Parameters
                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_FECHA_INI", (dtFechaInicio, ParameterDirection.Input, HanaDbType.Date) },
                    { "P_FECHA_FIN",    (dtFechaFin,    ParameterDirection.Input, HanaDbType.Date) },
                    //{ "P_FILTRO_PLANTA",    (string.IsNullOrEmpty(FiltroPlanta) ? (object)null : FiltroPlanta, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_DOCNUM", (string.IsNullOrEmpty(FiltroOC) ? (object)null : FiltroOC, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CARDNAME", (string.IsNullOrEmpty(FiltroCardName) ? (object)null : FiltroCardName, ParameterDirection.Input, HanaDbType.NVarChar) }

                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCGetOrdenesCompraAbiertas,
                    parameters
                );

                // ✅ Deserializar resultado
                List<OrdenCompraDTO> ordenesCompra = new List<OrdenCompraDTO>();

                if (!string.IsNullOrEmpty(resultHana.JsonResult) && resultHana.JsonResult != "[]")
                {
                    ordenesCompra = JsonConvert.DeserializeObject<List<OrdenCompraDTO>>(resultHana.JsonResult);
                }

                // ✅ Paginación en memoria (igual que tu método de mantenimientos)
                int totalRegistros = ordenesCompra.Count();
                var solicitudesPaginadas = ordenesCompra.Skip(OmitirRegistros).Take(CantidadRegistros).ToList();

                // ✅ Retornar formato DataTables
                var resultado = Json(new
                {
                    draw = NroPeticion,
                    recordsTotal = totalRegistros,
                    recordsFiltered = totalRegistros,
                    data = solicitudesPaginadas
                }, JsonRequestBehavior.AllowGet);

                resultado.MaxJsonLength = 2147483644;

                return resultado;
            }
            catch (Exception ex)
            {
                string MethodName = MethodBase.GetCurrentMethod().Name;
                string ControllerName = this.ControllerContext.RouteData.Values["controller"].ToString();
                string msg = $"No es posible obtener las ordenes de compra en {MethodName} de {ControllerName}. Error: ";

                return Json(new
                {
                    draw = 0,
                    recordsTotal = 0,
                    recordsFiltered = 0,
                    data = new List<object>(),
                    error = msg + ex.Message
                }, JsonRequestBehavior.AllowGet);
            }
        }
        public JsonResult GetSolicitudesCompraMP()
        {
            try
            {
                // ✅ Parámetros DataTables
                string draw = Request.Form["draw"];
                int NroPeticion = Convert.ToInt32(!string.IsNullOrEmpty(draw) ? draw : "0");
                string lenght = Request.Form["length"];
                int CantidadRegistros = Convert.ToInt32(!string.IsNullOrEmpty(lenght) ? lenght : "10");
                string start = Request.Form["start"];
                int OmitirRegistros = Convert.ToInt32(!string.IsNullOrEmpty(start) ? start : "0");

                // ✅ Parámetros de filtros
                string FiltroFolio = Request.Form["FiltroFolio"];
                string FiltroFechaInicio = Request.Form["FiltroFechaInicio"];
                string FiltroFechaFin = Request.Form["FiltroFechaFin"];
                string FiltroPlanta = Request.Form["FiltroPlanta"];

                // ✅ Si no vienen fechas, usar mes actual
                DateTime dtFechaInicio;
                DateTime dtFechaFin;
                if (string.IsNullOrEmpty(FiltroFechaInicio) || string.IsNullOrEmpty(FiltroFechaFin))
                {
                    DateTime hoy = DateTime.Now;
                    dtFechaInicio = new DateTime(hoy.Year, hoy.Month, 1);
                    dtFechaFin = dtFechaInicio.AddMonths(1).AddDays(-1);
                }
                else
                {
                    dtFechaInicio = DateTime.Parse(FiltroFechaInicio);
                    dtFechaFin = DateTime.Parse(FiltroFechaFin);
                }

                // ✅ Parameters — ajustados al nuevo stored (sin P_FILTRO_URGENCIA)
                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_FILTRO_FOLIO",       (string.IsNullOrEmpty(FiltroFolio) ? (object)null : FiltroFolio, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_FILTRO_FECHA_INICIO", (dtFechaInicio,ParameterDirection.Input, HanaDbType.Date)},
                    { "P_FILTRO_FECHA_FIN",    (dtFechaFin,ParameterDirection.Input, HanaDbType.Date)},
                    { "P_PLANTA",    (string.IsNullOrEmpty(FiltroPlanta) ? (object)null : FiltroPlanta,ParameterDirection.Input, HanaDbType.NVarChar)}
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCGetSolicitudesCompraAgrupadoMP,
                    parameters
                );

                // ✅ Deserializar resultado con el modelo correcto
                List<SolicitudCompraResume> solicitudes = new List<SolicitudCompraResume>();
                if (!string.IsNullOrEmpty(resultHana.JsonResult) && resultHana.JsonResult != "[]")
                {
                    solicitudes = JsonConvert.DeserializeObject<List<SolicitudCompraResume>>(resultHana.JsonResult);
                }

                // ✅ Paginación en memoria
                int totalRegistros = solicitudes.Count();
                var solicitudesPaginadas = solicitudes.Skip(OmitirRegistros).Take(CantidadRegistros).ToList();

                // ✅ Retornar formato DataTables
                var resultado = Json(new
                {
                    draw = NroPeticion,
                    recordsTotal = totalRegistros,
                    recordsFiltered = totalRegistros,
                    data = solicitudesPaginadas
                }, JsonRequestBehavior.AllowGet);
                resultado.MaxJsonLength = 2147483644;
                return resultado;
            }
            catch (Exception ex)
            {
                string MethodName = MethodBase.GetCurrentMethod().Name;
                string ControllerName = this.ControllerContext.RouteData.Values["controller"].ToString();
                string msg = $"No es posible obtener las solicitudes de compra en {MethodName} de {ControllerName}. Error: ";
                return Json(new
                {
                    draw = 0,
                    recordsTotal = 0,
                    recordsFiltered = 0,
                    data = new List<object>(),
                    error = msg + ex.Message
                }, JsonRequestBehavior.AllowGet);
            }
        }
        public JsonResult GetDetallesSolicitudCompraMP()
        {
            try
            {
                // ✅ Parámetros DataTables
                string draw = Request.Form["draw"];
                int NroPeticion = Convert.ToInt32(!string.IsNullOrEmpty(draw) ? draw : "0");

                string lenght = Request.Form["length"];
                int CantidadRegistros = Convert.ToInt32(!string.IsNullOrEmpty(lenght) ? lenght : "10");

                string start = Request.Form["start"];
                int OmitirRegistros = Convert.ToInt32(!string.IsNullOrEmpty(start) ? start : "0");

                // ✅ Parámetro principal
                string IdSolicitudCompra = Request.Form["IdSolicitudCompra"];

                if (string.IsNullOrEmpty(IdSolicitudCompra))
                    throw new Exception("No se recibió el ID de la solicitud de compra.");

                // ✅ Parameters
                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_ID_SOLICITUD_COMPRA", (int.Parse(IdSolicitudCompra), ParameterDirection.Input, HanaDbType.Integer) }
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCGetDetallesSolicitudCompraMP,
                    parameters
                );

                // ✅ Deserializar resultado
                List<SolicitudCompraDetalle> detalle = new List<SolicitudCompraDetalle>();

                if (!string.IsNullOrEmpty(resultHana.JsonResult) && resultHana.JsonResult != "[]")
                {
                    detalle = JsonConvert.DeserializeObject<List<SolicitudCompraDetalle>>(resultHana.JsonResult);
                }

                // ✅ Paginación en memoria
                int totalRegistros = detalle.Count();
                var detallePaginado = detalle.Skip(OmitirRegistros).Take(CantidadRegistros).ToList();

                // ✅ Retornar formato DataTables
                var resultado = Json(new
                {
                    draw = NroPeticion,
                    recordsTotal = totalRegistros,
                    recordsFiltered = totalRegistros,
                    data = detallePaginado
                }, JsonRequestBehavior.AllowGet);

                resultado.MaxJsonLength = 2147483644;

                return resultado;
            }
            catch (Exception ex)
            {
                string MethodName = MethodBase.GetCurrentMethod().Name;
                string ControllerName = this.ControllerContext.RouteData.Values["controller"].ToString();
                string msg = $"No es posible obtener el detalle de solicitud de compra en {MethodName} de {ControllerName}. Error: ";

                return Json(new
                {
                    draw = 0,
                    recordsTotal = 0,
                    recordsFiltered = 0,
                    data = new List<object>(),
                    error = msg + ex.Message
                }, JsonRequestBehavior.AllowGet);
            }
        }
        /// <summary>
        /// Obtiene el listado de los proveedores para un articulo
        /// Usado para llenar de forma dinamica el autocomplete de proveedores
        /// en SolicitudOC al completar la requisición de la solicitud
        /// </summary>
        /// <param name="FiltroItemCode"></param>
        /// <returns></returns>
        public JsonResult GetProveedoresArticulo(string FiltroItemCode)
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();

            try
            {
                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_ITEMCODE",(string.IsNullOrEmpty(FiltroItemCode) ? (object)null : FiltroItemCode, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCGetProveedorArticulo,
                    parameters
                );


                var resultError = resultHana.JsonResult.Contains("ERROR");

                jsonResponse.Status = resultError ? "ERROR" : "OK";
                jsonResponse.Message = resultError
                    ? "No fue posible obtener el detalle de los proveedores"
                    : $"Detalle de proveedores obtenida correctamente";
                jsonResponse.Data = resultHana.JsonResult;

                return Json(jsonResponse, JsonRequestBehavior.AllowGet);

            }
            catch (Exception ex)
            {
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "No fue posible obtener el detalle de los proveedores: " + ex.Message;
                jsonResponse.Data = string.Empty;
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
        }
        [HttpGet]
        public JsonResult GetCentroCostos(int dimCode)
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();
            try
            {
                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_DIMCODE", (dimCode, ParameterDirection.Input, HanaDbType.Integer) }
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCGetCentrosCosto,
                    parameters
                );

                var resultError = resultHana.JsonResult.Contains("ERROR");
                jsonResponse.Status = resultError ? "ERROR" : "OK";
                jsonResponse.Message = resultError
                    ? "No fue posible obtener el detalle de los centros de costos"
                    : "Detalle de centro de costos obtenida correctamente";
                jsonResponse.Data = resultHana.JsonResult;

                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "No fue posible obtener los centros de costos: " + ex.Message;
                jsonResponse.Data = string.Empty;
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
        }
        [HttpPost]
        public JsonResult InsertarSolicitudOrdenCompraMP()
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();
            PurchaseRequest RequestData;

            try
            {
                Request.InputStream.Position = 0;
                using (var reader = new StreamReader(Request.InputStream))
                {
                    string jsonData = reader.ReadToEnd();
                    if (string.IsNullOrEmpty(jsonData))
                        throw new Exception("No se recibió información.");
                    RequestData = JsonConvert.DeserializeObject<PurchaseRequest>(jsonData);
                }

                if (RequestData.Solicitudes == null || !RequestData.Solicitudes.Any())
                    throw new Exception("No se recibieron solicitudes.");

                var paramsEncabezado = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_COMENTARIOS",     (RequestData.Comentarios,     ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_USUARIOSOLICITA", (RequestData.UsuarioSolicita, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_PLANTA",          (RequestData.Planta,          ParameterDirection.Input, HanaDbType.Integer) },
                    { "P_ESTATUS",         ("Pendiente",    ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CENTRO_COSTO_1",  ((object)null,    ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CENTRO_COSTO_2",  ((object)null,    ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CENTRO_COSTO_3",  ((object)null,    ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CENTRO_COSTO_4",  ((object)null,    ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_FECHA_REQUERIDA", (DBNull.Value, ParameterDirection.Input, HanaDbType.Date) }
                };

                var resultEncabezado = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCInsertarSolicitudCompraMP, paramsEncabezado
                );

                string resultadoEnc = resultEncabezado.JsonResult.ToString();
                if (resultadoEnc.Contains("ERROR"))
                    throw new Exception("Error al crear el encabezado: " + resultadoEnc);

                // Extraer el ID del encabezado del JSON retornado
                var encabezadoData = JsonConvert.DeserializeObject<List<Dictionary<string, object>>>(resultadoEnc);
                int idSolicitudCompra = Convert.ToInt32(encabezadoData[0]["ID_SOLICITUD_COMPRA"]);
                var Planta = RequestData.Planta;
                var codigoEmpleado = RequestData.CodigoEmpleadoSolicita;
                string FolioCompra = encabezadoData[0]["FOLIO_COMPRA"].ToString();
                //List<ArticuloRequisicionModel> articulos = new List<ArticuloRequisicionModel>();


                // 2️⃣ Insertar cada línea de detalles
                var errores = new List<string>();
                var insertados = 0;

                foreach (var linea in RequestData.Solicitudes)
                {
                    var paramsDetalle = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_ID_SOLICITUD_COMPRA",    (idSolicitudCompra,        ParameterDirection.Input, HanaDbType.Integer) },
                    { "P_ID_SOLICITUD_REFACCION", (linea.IdSolicitud,        ParameterDirection.Input, HanaDbType.Integer) },
                    { "P_CANTIDAD_ENCARGAR",      (linea.CantidadEncargar,   ParameterDirection.Input, HanaDbType.Integer) },
                    { "P_CARD_CODE", ((object)null,ParameterDirection.Input, HanaDbType.Integer) },
                    { "P_CODIGO_ARTICULO",      ((object)null,   ParameterDirection.Input, HanaDbType.Integer) }
                };

                    var resultDetalle = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                        Logic.AD.GCInsertarSolicitudCompraDetalleMP, paramsDetalle
                    );

                    //articulos.Add(new ArticuloRequisicionModel
                    //{
                    //    CodigoArticulo = linea.CodigoArticulo,
                    //    NombreArticulo = linea.Articulo,
                    //    CantidadTotal = linea.CantidadEncargar,
                    //    CodigoProveedor = string.Empty,
                    //    NombreProveedor = string.Empty
                    //});


                    string resultadoDet = resultDetalle.JsonResult.ToString();
                    if (resultadoDet.Contains("ERROR"))
                        errores.Add($"Solicitud {linea.IdSolicitud}: {resultadoDet}");
                    else
                        insertados++;
                }



                //Enviar notificacion de autorizacion
                //var notificacionEmail = await EnviarSolicitudCompraAutorizacion(idSolicitudCompra, FolioCompra, articulos, Planta.ToString(), codigoEmpleado);
                //if (notificacionEmail == null || notificacionEmail.Status != "OK")
                //{
                //    log.Warn($"Notificación de autorización no enviada o con error: {notificacionEmail?.Message ?? "Sin respuesta"}");
                //}

                // 3️ Respuesta
                if (errores.Any() && insertados == 0)
                {
                    jsonResponse.Status = "NO";
                    jsonResponse.Message = "No fue posible insertar el detalle de la solicitud.";
                    jsonResponse.Data = string.Join(" | ", errores);
                }
                else if (errores.Any())
                {
                    jsonResponse.Status = "PARCIAL";
                    jsonResponse.Message = $"{insertados} línea(s) insertada(s), {errores.Count} con error.";
                    jsonResponse.Data = string.Join(" | ", errores);
                }
                else
                {
                    jsonResponse.Status = "SI";
                    jsonResponse.Message = $"Solicitud de compra #{idSolicitudCompra} generada con {insertados} línea(s). En espera de autorización.";
                    jsonResponse.Data = idSolicitudCompra.ToString();
                }

                return Json(jsonResponse);
            }
            catch (Exception ex)
            {
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "No fue posible procesar la solicitud: " + ex.Message;
                jsonResponse.Data = string.Empty;
                return Json(jsonResponse);
            }
        }
        public async Task<JsonResult> InsertarSolicitudOrdenCompraMPUndependent()
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();
            UpdatePurchaseRequest RequestData;
            try
            {
                Request.InputStream.Position = 0;
                using (var reader = new StreamReader(Request.InputStream))
                {
                    string jsonData = reader.ReadToEnd();
                    if (string.IsNullOrEmpty(jsonData))
                        throw new Exception("No se recibió información.");
                    RequestData = JsonConvert.DeserializeObject<UpdatePurchaseRequest>(jsonData);
                }

                if (RequestData?.Requisicion == null)
                    throw new Exception("No se recibió la información de la requisición.");

                var paramsEncabezado = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_COMENTARIOS",     (RequestData.Comentarios,     ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_USUARIOSOLICITA", (RequestData.UsuarioSolicita, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_PLANTA",          (RequestData.Planta,          ParameterDirection.Input, HanaDbType.Integer) },
                    { "P_ESTATUS",         ("Espera Autorizacion",       ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CENTRO_COSTO_1",  (RequestData.Requisicion.Contabilizacion.Departamento,ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CENTRO_COSTO_2",  (RequestData.Requisicion.Contabilizacion.Proceso,ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CENTRO_COSTO_3",  (RequestData.Requisicion.Contabilizacion.Gastos,ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CENTRO_COSTO_4",  (RequestData.Requisicion.Contabilizacion.Cedis,ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_FECHA_REQUERIDA", ((object)RequestData.Requisicion.FechaRequerida ?? DBNull.Value, ParameterDirection.Input, HanaDbType.Date) }
                };

                var resultEncabezado = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCInsertarSolicitudCompraMP, paramsEncabezado
                );

                if (resultEncabezado.JsonResult.IndexOf("error", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "Error al generar requisición de compra: " + resultEncabezado.JsonResult;
                    return Json(jsonResponse);
                }
                //Obtener el ID de solicitud independiente
                JArray EncabezadoSolicitud = JArray.Parse(resultEncabezado.JsonResult);
                var idSolicitudCompra = int.Parse(EncabezadoSolicitud[0]["ID_SOLICITUD_COMPRA"].ToString());
                var Planta = RequestData.Planta;
                var codigoEmpleado = RequestData.CodigoEmpleado;
                var contabilizacion = RequestData.Requisicion.Contabilizacion;
                var articulos = RequestData.Requisicion.Articulos ?? new List<ArticuloRequisicionModel>();
                string FolioCompra = EncabezadoSolicitud[0]["FOLIO_COMPRA"].ToString();


                // 2️ Insertar cada línea de detalle
                var errores = new List<string>();
                var insertados = 0;

                foreach (var linea in RequestData.Requisicion.Articulos)
                {
                    var paramsDetalle = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_ID_SOLICITUD_COMPRA",    (idSolicitudCompra,        ParameterDirection.Input, HanaDbType.Integer) },
                    { "P_ID_SOLICITUD_REFACCION", ((object)null,ParameterDirection.Input, HanaDbType.Integer) }, //no aplica la solicitud de refaccion
                    { "P_CANTIDAD_ENCARGAR",      (linea.CantidadTotal,   ParameterDirection.Input, HanaDbType.Integer) },
                    { "P_CARD_CODE",      (linea.CodigoProveedor,   ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CODIGO_ARTICULO",      (linea.CodigoArticulo,   ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                    var resultDetalle = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                        Logic.AD.GCInsertarSolicitudCompraDetalleMP, paramsDetalle
                    );

                    string resultadoDet = resultDetalle.JsonResult.ToString();
                    if (resultadoDet.IndexOf("error", StringComparison.OrdinalIgnoreCase) >= 0)
                        errores.Add($"Error en detalle: {resultadoDet}");
                    else
                        insertados++;
                }
                if (errores.Count > 0)
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "Error al generar requisición de compra: " + errores.ToString();
                    return Json(jsonResponse);
                }

                //Enviar notificacion de autorizacion
                var fechaRequerida = RequestData.Requisicion.FechaRequerida;
                var notificacionEmail = await EnviarSolicitudCompraAutorizacion(idSolicitudCompra, FolioCompra, articulos, Planta.ToString(), codigoEmpleado, fechaRequerida);
                if (notificacionEmail == null || notificacionEmail.Status != "OK")
                {
                    log.Warn($"Notificación de autorización no enviada o con error: {notificacionEmail?.Message ?? "Sin respuesta"}");
                }

                jsonResponse.Status = "SI";
                jsonResponse.Message = $"Solicitud de autorización para requisición de compra #{idSolicitudCompra} generada correctamente. En espera de autorización.";
                jsonResponse.Data = idSolicitudCompra.ToString();
                return Json(jsonResponse);
            }
            catch (Exception ex)
            {
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "No fue posible procesar la solicitud: " + ex.Message;
                jsonResponse.Data = string.Empty;
                return Json(jsonResponse);
            }
        }

        public async Task<JsonResult> ActualizarSolicitudOrdenCompraMP()
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();
            UpdatePurchaseRequest RequestData;
            try
            {
                Request.InputStream.Position = 0;
                using (var reader = new StreamReader(Request.InputStream))
                {
                    string jsonData = reader.ReadToEnd();
                    if (string.IsNullOrEmpty(jsonData))
                        throw new Exception("No se recibió información.");
                    RequestData = JsonConvert.DeserializeObject<UpdatePurchaseRequest>(jsonData);
                }

                if (RequestData?.Requisicion == null)
                    throw new Exception("No se recibió la información de la requisición.");

                var idSolicitudCompra = RequestData.Requisicion.IdSolicitudCompra;
                var Planta = RequestData.Planta;
                var requisicion = RequestData.Requisicion;
                var contabilizacion = RequestData.Requisicion.Contabilizacion;
                var articulos = RequestData.Requisicion.Articulos ?? new List<ArticuloRequisicionModel>();

                // ───────────────────────────────────────────
                // 1️⃣ Actualizar CABECERA
                // ───────────────────────────────────────────
                var paramsEstatus = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_ID_SOLICITUD_COMPRA", (idSolicitudCompra, ParameterDirection.Input, HanaDbType.Integer) },
                    { "P_CENTRO_COSTO_1", ((object)contabilizacion?.Departamento ?? DBNull.Value, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CENTRO_COSTO_2", ((object)contabilizacion?.Proceso ?? DBNull.Value, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CENTRO_COSTO_3", ((object)contabilizacion?.Gastos ?? DBNull.Value, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CENTRO_COSTO_4", ((object)contabilizacion?.Cedis ?? DBNull.Value, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_FECHA_REQUERIDA", ((object)requisicion?.FechaRequerida ?? DBNull.Value, ParameterDirection.Input, HanaDbType.Date) },
                    { "P_ESTATUS", ("Espera Autorizacion", ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_DOC_NUM", ((object)null, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_DOC_ENTRY", ((object)null, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_RESPONSE_SAP", ((object)null, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var resultEstatus = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCActualizarCabeceraSolicitudCompraMP, paramsEstatus
                );

                if (resultEstatus.JsonResult.Contains("ERROR"))
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "Error al actualizar el estatus de la solicitud.";
                    return Json(jsonResponse);
                }
                JArray CabeceraCompra = JArray.Parse(resultEstatus.JsonResult);
                string FolioCompra = CabeceraCompra[0]["FOLIO_COMPRA"].ToString();
                int codigoEmpleado = RequestData.CodigoEmpleado;
                // ───────────────────────────────────────────
                // 2️⃣ Actualizar DETALLE — recorrer artículos y sus IdsDetalle
                // ───────────────────────────────────────────
                foreach (var articulo in articulos)
                {
                    if (articulo.IdsDetalle == null || !articulo.IdsDetalle.Any())
                        continue;

                    foreach (var idDetalle in articulo.IdsDetalle)
                    {
                        var paramsDetalle = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                    {
                        { "P_ID_DETALLE", (idDetalle, ParameterDirection.Input, HanaDbType.Integer) },
                        { "P_CARD_CODE", ((object)articulo.CodigoProveedor ?? DBNull.Value, ParameterDirection.Input, HanaDbType.NVarChar) }
                    };

                        var resultDetalle = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                            Logic.AD.GCActualizarSolicitudCompraDetalleMP, paramsDetalle
                        );

                        if (resultDetalle.JsonResult.Contains("ERROR"))
                        {
                            jsonResponse.Status = "ERROR";
                            jsonResponse.Message = $"Error al actualizar el detalle ID_DETALLE={idDetalle} (artículo {articulo.CodigoArticulo}).";
                            return Json(jsonResponse);
                        }
                    }
                }

                //Enviar notificacion de autorizacion
                var fechaRequerida = RequestData.Requisicion.FechaRequerida;
                var notificacionEmail = await EnviarSolicitudCompraAutorizacion(idSolicitudCompra, FolioCompra, articulos, Planta.ToString(), codigoEmpleado, fechaRequerida);
                if (notificacionEmail == null || notificacionEmail.Status != "OK")
                {
                    log.Warn($"Notificación de autorización no enviada o con error: {notificacionEmail?.Message ?? "Sin respuesta"}");
                }

                jsonResponse.Status = "SI";
                jsonResponse.Message = $"Solicitud de autorización para requisición de compra #{idSolicitudCompra} generada correctamente. En espera de autorización.";
                jsonResponse.Data = idSolicitudCompra.ToString();
                return Json(jsonResponse);
            }
            catch (Exception ex)
            {
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "No fue posible procesar la solicitud: " + ex.Message;
                jsonResponse.Data = string.Empty;
                return Json(jsonResponse);
            }
        }

        [HttpPost]
        public JsonResult ActualizarRefaccionOT()
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();
            CambioRefaccion RequestData;

            try
            {
                // Leer el cuerpo de la solicitud JSON
                Request.InputStream.Position = 0;
                using (var reader = new StreamReader(Request.InputStream))
                {
                    string jsonData = reader.ReadToEnd();
                    if (string.IsNullOrEmpty(jsonData))
                        throw new Exception("No se recibió información.");

                    // Deserializar JSON al modelo con múltiples artículos
                    RequestData = JsonConvert.DeserializeObject<CambioRefaccion>(jsonData);
                }

                // Convertir modelo a parámetros HANA
                // Se arma el diccionario de forma explícita para poder enviar
                // P_TIPO_REFACCION (IDONEO / ALTERNATIVO) por separado del resto.
                string pOrdTrabajo = string.IsNullOrWhiteSpace(RequestData.OrdenTrabajo) ? null : RequestData.OrdenTrabajo.Trim();
                string pRefaccion = string.IsNullOrWhiteSpace(RequestData.RefaccionSolicitada) ? null : RequestData.RefaccionSolicitada.Trim();
                string pCantidad = string.IsNullOrWhiteSpace(RequestData.Cantidad) ? null : RequestData.Cantidad.Trim();
                string pEstatus = string.IsNullOrWhiteSpace(RequestData.Estatus) ? null : RequestData.Estatus.Trim();
                string pUsuarioAtiende = string.IsNullOrWhiteSpace(RequestData.UsuarioAtiende) ? null : RequestData.UsuarioAtiende.Trim();
                string pTipoRefaccion = string.IsNullOrWhiteSpace(RequestData.TipoRefaccion) ? null : RequestData.TipoRefaccion.Trim().ToUpper();
                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_IDSOLICITUD",          (RequestData.IdSolicitud, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_ORDENTRABAJO",         (pOrdTrabajo, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_REFACCIONSOLICITADA",  (pRefaccion, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CANTIDAD",             (pCantidad, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_ESTATUS",              (pEstatus, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_USUARIOATIENDE",       (pUsuarioAtiende, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_ACEPTADAMANTENIMIENTO", (null, ParameterDirection.Input, HanaDbType.Boolean) }
                };
                // El parametro del tipo de refaccion solo se manda si la bandera esta encendida.
                if (GlobalCommands.TipoRefaccionHabilitado())
                {
                    parameters.Add("P_TIPO_REFACCION", (pTipoRefaccion, ParameterDirection.Input, HanaDbType.NVarChar));
                }

                // Ejecutar stored procedure para insertar artículo
                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(Logic.AD.GCActualizaSolicitudRefaccion, parameters);

                if (resultHana.JsonResult.Contains("ERROR"))
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "No es posible actualizar la solicitud de refacción: " + resultHana.JsonResult;
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }
                // El SP SpPdxMTTOActualizarSolicitudRefaccion ya regresa la OT a Liberado (2)
                // cuando ya no quedan refacciones que la bloqueen (ESTATUS_OT = "LIBERADA"),
                // por lo que no hay que volver a actualizar el mantenimiento aqui: ese segundo
                // update era redundante y en MC fallaba porque SpPdxMTTOActualizaMC solo recibe
                // (P_ID_MANTENIMIENTO, P_ESTATUS, P_USUARIO_ACTUALIZA) y aqui solo se tiene el
                // numero de orden. Solo se notifica a los demas roles por SignalR.
                JArray EstatusRefaccion = JArray.Parse(resultHana.JsonResult);

                if (EstatusRefaccion[0]["ESTATUS_OT"].ToString() == "LIBERADA")
                {
                    string rolQueCambio = Request.Headers["X-Rol-Usuario"] ?? "Desconocido";
                    var contextRefaccion = GlobalHost.ConnectionManager.GetHubContext<MantenimientoHub>();
                    contextRefaccion.Clients.All.actualizarTablaMantenimientosCorrectivos(rolQueCambio);
                    contextRefaccion.Clients.All.actualizarTablaMantenimientosPreventivos(rolQueCambio);
                }

                jsonResponse.Status = "SI";
                jsonResponse.Message = "Refaccción actualizada con exito";
                jsonResponse.Data = resultHana.JsonResult;


                return Json(jsonResponse);
            }
            catch (Exception ex)
            {
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "No fue posible actualizar la refacción: " + ex.Message;
                jsonResponse.Data = string.Empty;
                return Json(jsonResponse);
            }
        }

        [HttpPost]
        public async Task<GlobalCommands.JsonResponseMtto> EnviarSolicitudCompraAutorizacion(int idSolicitudCompra, string folio, List<ArticuloRequisicionModel> articulos, string Planta, int? codigoEmpleado, DateTime? FechaRequerida)
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();
            try
            {
                string baseUrl = Request.Url.GetLeftPart(UriPartial.Authority) + Url.Content("~");

                // ✅ Preparar parámetros para el SP
                var parametersEmail = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
            {
                { "P_PLANTA", (null, ParameterDirection.Input, HanaDbType.Integer) },
                { "P_TIPO", (ConfigurationManager.AppSettings["Email.ReqCom"], ParameterDirection.Input, HanaDbType.NVarChar) },
                { "P_CODE", (codigoEmpleado, ParameterDirection.Input, HanaDbType.Integer) }
            };

                // Ejecutar stored procedure de actualización
                var resultEmails = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCGetUsuariosXPlanta,
                    parametersEmail
                );

                //Correos para notificaciones por cambio de plan
                List<string> emails = new List<string>();

                if (!resultEmails.JsonResult.ToString().Contains("ERROR") && resultEmails.JsonResult.ToString() != "[]")
                {
                    var emailsData = JsonConvert.DeserializeObject<List<Dictionary<string, object>>>(resultEmails.JsonResult.ToString());
                    emails = emailsData.Select(e => e["Email"].ToString()).ToList();
                }

                //Si no hay emails retornar respuesta OK (sin destinatarios)
                if (emails.Count == 0)
                {
                    jsonResponse.Status = "OK";
                    jsonResponse.Message = "No hay destinatarios configurados para esta planta.";
                    jsonResponse.Data = string.Empty;
                    return jsonResponse;
                }

                // ✅ 2. Codificar parámetros para URL
                string idEncoded = HttpUtility.UrlEncode(Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(idSolicitudCompra.ToString())));
                string tokenAutorizar = HttpUtility.UrlEncode(Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes("Autorizar")));
                string tokenRechazar = HttpUtility.UrlEncode(Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes("NoAutorizar")));

                string urlAutorizar = $"{baseUrl}Almacen/AprobarSolicitudCompra?id={idEncoded}&token={tokenAutorizar}";
                string urlRechazar = $"{baseUrl}Almacen/AprobarSolicitudCompra?id={idEncoded}&token={tokenRechazar}";

                // ✅ 3. Paleta de colores basada en el logo PTM
                string colorPrimario = "#0B4A8A"; // azul oscuro (texto/headers)
                string colorSecundario = "#29ABE2"; // azul claro (acentos/bordes)
                string colorFondoHead = "#EAF4FC"; // azul muy claro (fondo encabezados)

                // ✅ 4. Construir tabla de artículos (compatible con Outlook/Gmail/Apple Mail)
                var tablaArticulos = $@"
                    <table cellpadding='0' cellspacing='0' border='0' width='100%' style='border-collapse: collapse; width: 100%; margin: 20px 0; border: 1px solid {colorSecundario};'>
                        <tr style='background-color: {colorFondoHead};'>
                            <th style='padding: 10px; border: 1px solid {colorSecundario}; text-align: left; color: {colorPrimario}; font-family: Arial, sans-serif; font-size: 13px;'>Código</th>
                            <th style='padding: 10px; border: 1px solid {colorSecundario}; text-align: left; color: {colorPrimario}; font-family: Arial, sans-serif; font-size: 13px;'>Artículo</th>
                            <th style='padding: 10px; border: 1px solid {colorSecundario}; text-align: center; color: {colorPrimario}; font-family: Arial, sans-serif; font-size: 13px;'>Cantidad</th>
                            <th style='padding: 10px; border: 1px solid {colorSecundario}; text-align: left; color: {colorPrimario}; font-family: Arial, sans-serif; font-size: 13px;'>Proveedor</th>
                        </tr>";

                string fechaRequeridaTexto = FechaRequerida.HasValue
                ? FechaRequerida.Value.ToString("dd/MM/yyyy")
                : "No especificada";

                bool alterno = false;
                foreach (var articulo in articulos)
                {
                    string codigo = articulo.CodigoArticulo.ToString() ?? "N/A";
                    string nombre = articulo.NombreArticulo?.ToString() ?? "N/A";
                    string cantidad = articulo.CantidadTotal.ToString() ?? "0";
                    string proveedor = articulo.NombreProveedor.ToString() ?? "N/A";
                    string bgFila = alterno ? "#F7FBFE" : "#FFFFFF";

                    tablaArticulos += $@"
                    <tr style='background-color: {bgFila};'>
                        <td style='padding: 8px; border: 1px solid #ddd; font-family: Arial, sans-serif; font-size: 13px; color: #444;'>{codigo}</td>
                        <td style='padding: 8px; border: 1px solid #ddd; font-family: Arial, sans-serif; font-size: 13px; color: #444;'>{nombre}</td>
                        <td style='padding: 8px; border: 1px solid #ddd; text-align: center; font-family: Arial, sans-serif; font-size: 13px; color: #444;'>{cantidad}</td>
                        <td style='padding: 8px; border: 1px solid #ddd; font-family: Arial, sans-serif; font-size: 13px; color: #444;'>{proveedor}</td>
                    </tr>";
                    alterno = !alterno;
                }
                tablaArticulos += "</table>";

                // ✅ 5. Construir HTML del cuerpo del correo
                var cuerpoHtml = $@"
                <table cellpadding='0' cellspacing='0' border='0' width='100%'>
                <tr><td style='font-family: Arial, sans-serif; color: #444444; font-size: 14px; padding: 0 0 10px 0;'>
                    Se ha generado una solicitud de compra que requiere su autorización.
                </td></tr>
                <tr><td>
                    <table cellpadding='0' cellspacing='0' border='0' width='100%' style='border-collapse: collapse; margin: 10px 0 20px 0;'>
                        <tr>
                            <td style='padding: 10px; border: 1px solid {colorSecundario}; background-color: {colorFondoHead}; font-family: Arial, sans-serif; font-size: 13px; color: {colorPrimario}; font-weight: bold; width: 130px;'>Folio</td>
                            <td style='padding: 10px; border: 1px solid {colorSecundario}; font-family: Arial, sans-serif; font-size: 13px; color: #444;'>{folio}</td>
                        </tr>
                        <tr>
                            <td style='padding: 10px; border: 1px solid {colorSecundario}; background-color: {colorFondoHead}; font-family: Arial, sans-serif; font-size: 13px; color: {colorPrimario}; font-weight: bold; width: 130px;'>Fecha requerida</td>
                            <td style='padding: 10px; border: 1px solid {colorSecundario}; font-family: Arial, sans-serif; font-size: 13px; color: #444;'>{fechaRequeridaTexto}</td>
                        </tr>
                    </table>
                </td></tr>
                <tr><td style='font-family: Arial, sans-serif; font-size: 14px; color: {colorPrimario}; font-weight: bold; padding: 10px 0;'>
                    Artículos:
                </td></tr>
                <tr><td>{tablaArticulos}</td></tr>
                <tr><td style='font-family: Arial, sans-serif; font-size: 14px; color: #444; padding: 20px 0 10px 0;'>
                    Por favor seleccione una opción:
                </td></tr>
                <tr><td>
                        <table cellpadding='0' cellspacing='0' border='0' width='100%'>
                        <tr>
                            <td align='left' padding: 0;'>
                                <a href='{urlAutorizar}' style='display: inline-block; padding: 12px 24px; font-family: Arial, sans-serif; font-size: 14px; color: #FFFFFF; text-decoration: none; font-weight: bold;border-radius: 5px; background-color: #28a745;'>Autorizar</a>
                            </td>
                            <td width='16'>&nbsp;</td>
                            <td align='right' style='padding: 0;'>
                                <a href='{urlRechazar}' style='border-radius: 5px; background-color: #dc3545;display: inline-block; padding: 12px 24px; font-family: Arial, sans-serif; font-size: 14px; color: #FFFFFF; text-decoration: none; font-weight: bold;'>No Autorizar</a>
                            </td>
                        </tr>
                        </table>
                    </td></tr>
                </table>";

                // ✅ 6. Leer plantilla de correo
                string plantilla = System.IO.File.ReadAllText(Server.MapPath("~/Service/Email/Templates/CorreoBase.html"));
                string htmlFinal = plantilla
                    .Replace("{{TITLE}}", "Solicitud de Compra - Autorización")
                    .Replace("{{BODY}}", cuerpoHtml)
                    .Replace("{{LINK}}", baseUrl + "/Almacen/SolicitudOC")
                    .Replace("{{TEXT_FOOTER}}", DateTime.Now.Year.ToString());

                // ✅ 7. Enviar correo
                var emailService = new EmailService();
                var emailMessage = new EmailMessage
                {
                    To = emails,
                    Subject = $"Solicitud de Compra #{folio} - Autorización Requerida",
                    Body = htmlFinal,
                    Alias = "PTM - Sistema de Mantenimientos",
                    ImagePath = "~/Content/Images/LogoPTM.png"
                };

                bool enviado = await emailService.SendAsync(emailMessage);

                if (!enviado)
                    throw new Exception("Error al enviar el correo de autorización.");

                jsonResponse.Status = "OK";
                jsonResponse.Message = "Correo de autorización enviado correctamente.";
                jsonResponse.Data = idSolicitudCompra.ToString();
                return jsonResponse;
            }
            catch (Exception ex)
            {
                string MethodName = MethodBase.GetCurrentMethod().Name;
                string ControllerName = this.ControllerContext.RouteData.Values["controller"].ToString();
                log.Error($"Error en {ControllerName}.{MethodName}: {ex.Message}");
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = ex.Message;
                jsonResponse.Data = string.Empty;
                return jsonResponse;
            }
        }

        [HttpGet]
        public async Task<ActionResult> AprobarSolicitudCompra(string id, string token)
        {
            try
            {
                // ✅ 1. Decodificar parámetros
                string idDecoded = System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(HttpUtility.UrlDecode(id)));
                string accionDecoded = System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(HttpUtility.UrlDecode(token)));

                int idSolicitudCompra = int.Parse(idDecoded);
                string accion = accionDecoded;

                // ✅ 2. Verificar estado actual
                var paramsEstatus = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_ID_SOLICITUD_COMPRA", (idSolicitudCompra, ParameterDirection.Input, HanaDbType.Integer) }
                };
                var resultEstatus = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCGetEstatusAuthSC, paramsEstatus
                );

                if (resultEstatus.JsonResult.ToString().Contains("ERROR"))
                    throw new Exception("Error al verificar el estado de la solicitud.");

                if (resultEstatus.JsonResult.ToString().Contains("[]"))
                {
                    ViewBag.Estado = "Sin existencia";
                    ViewBag.Folio = $"Solicitud: {idSolicitudCompra}";
                    ViewBag.Mensaje = "La solicitud no fue encontrada.";
                    return View("AprobacionSolicitud");
                }

                var estadoData = JsonConvert.DeserializeObject<List<Dictionary<string, object>>>(resultEstatus.JsonResult.ToString());
                var estadoActual = estadoData.FirstOrDefault();

                string currentStatus = estadoActual != null && estadoActual.ContainsKey("ESTATUS")
                    ? estadoActual["ESTATUS"].ToString()
                    : "";
                string folio = estadoActual != null && estadoActual.ContainsKey("FOLIO_COMPRA")
                    ? estadoActual["FOLIO_COMPRA"].ToString()
                    : idSolicitudCompra.ToString();

                string planta = estadoActual != null && estadoActual.ContainsKey("PLANTA")
                   ? estadoActual["PLANTA"].ToString()
                   : string.Empty;

                string docentry = estadoActual != null && estadoActual.ContainsKey("DOCENTRY")
                   ? estadoActual["DOCENTRY"].ToString()
                   : string.Empty;

                string docnum = estadoActual != null && estadoActual.ContainsKey("DOCNUM")
                   ? estadoActual["DOCNUM"].ToString()
                   : string.Empty;

                string fechaRequeridaTexto = ObtenerFechaGuardada(estadoActual)?.ToString("dd/MM/yyyy") ?? string.Empty;

                // Si ya fue procesada, mostrar vista con estado actual
                if (currentStatus == "Aprobado" || currentStatus == "No Aprobado")
                {
                    ViewBag.Estado = currentStatus;
                    ViewBag.Folio = folio;
                    ViewBag.DocEntry = docentry;
                    ViewBag.DocNum = docnum;
                    ViewBag.FechaRequerida = fechaRequeridaTexto;
                    ViewBag.Mensaje = currentStatus == "Aprobado"
                        ? "Esta solicitud ya fue autorizada anteriormente."
                        : "Esta solicitud ya fue rechazada anteriormente.";

                    return View("AprobacionSolicitud");
                }

                // ✅ 3. Procesar según acción
                if (accion == "Autorizar")
                {
                    DateTime? fechaGuardada = ObtenerFechaGuardada(estadoActual);

                    ViewBag.EncodedId = id;
                    ViewBag.EncodedToken = token;
                    ViewBag.Folio = folio;
                    ViewBag.Estado = currentStatus;

                    if (fechaGuardada.HasValue && fechaGuardada.Value >= DateTime.Today)
                    {
                        // ✅ Solo confirmar, NO se crea nada en el GET
                        ViewBag.RequiereConfirmacion = true;
                        ViewBag.FechaRequeridaTexto = fechaGuardada.Value.ToString("dd/MM/yyyy");
                        ViewBag.Mensaje = "Confirma la autorización de la solicitud de compra:";
                    }
                    else
                    {
                        // Respaldo: solicitudes viejas sin fecha, o con fecha vencida
                        ViewBag.RequiereFecha = true;
                        ViewBag.FechaMinima = DateTime.Today.ToString("yyyy-MM-dd");
                        ViewBag.Mensaje = fechaGuardada.HasValue
                            ? "La fecha requerida original ya venció. Selecciona una nueva fecha:"
                            : "Selecciona la fecha requerida para la solicitud de compra:";
                    }
                    return View("AprobacionSolicitud");
                }
                else if (accion == "NoAutorizar")
                {
                    // Mostrar formulario de comentario para rechazo
                    ViewBag.RequiereComentario = true;
                    ViewBag.EncodedId = id;
                    ViewBag.EncodedToken = token;
                    ViewBag.Folio = folio;
                    ViewBag.Estado = currentStatus;
                    ViewBag.Mensaje = "Ingrese la razón del rechazo (máximo 100 caracteres):";
                    return View("AprobacionSolicitud");
                }
                else
                {
                    throw new Exception("Acción no válida.");
                }
            }
            catch (Exception ex)
            {
                log.Error($"Error al procesar aprobación: {ex.Message}");
                ViewBag.Estado = "Error";
                ViewBag.Mensaje = "Error al procesar la solicitud: " + ex.Message;
                return View("AprobacionSolicitud");
            }
        }

        //SE UTILIZA UTILIZA PARA APROBAR O RECHAZAR LA SOLICITUD CON LA FECHA DE ENTREGA
        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult> AprobarSolicitudCompra(string id, string token, string comentario, string fechaRequerida)
        {
            try
            {
                // 1. Decodificar parámetros
                string idDecoded = System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(HttpUtility.UrlDecode(id)));
                string accion = System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(HttpUtility.UrlDecode(token)));
                int idSolicitudCompra = int.Parse(idDecoded);

                // 2. Validar comentario si es rechazo
                if (accion == "NoAutorizar")
                {
                    if (string.IsNullOrWhiteSpace(comentario))
                        throw new Exception("El comentario de rechazo es obligatorio.");

                    comentario = comentario.Trim();
                    if (comentario.Length > 100)
                        comentario = comentario.Substring(0, 100);
                }

                // 3. Verificar estado actual
                var paramsEstatus = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_ID_SOLICITUD_COMPRA", (idSolicitudCompra, ParameterDirection.Input, HanaDbType.Integer) }
                };
                var resultEstatus = Logic.GlobalCommands.ExecuteProcedureHanaAuto(Logic.AD.GCGetEstatusAuthSC, paramsEstatus);

                if (resultEstatus.JsonResult.ToString().Contains("ERROR"))
                    throw new Exception("Error al verificar el estado de la solicitud.");

                if (resultEstatus.JsonResult.ToString().Contains("[]"))
                {
                    ViewBag.Estado = "Sin existencia";
                    ViewBag.Folio = $"Solicitud: {idSolicitudCompra}";
                    ViewBag.Mensaje = "La solicitud no fue encontrada.";
                    return View("AprobacionSolicitud");
                }

                var estadoData = JsonConvert.DeserializeObject<List<Dictionary<string, object>>>(resultEstatus.JsonResult.ToString());
                var estadoActual = estadoData.FirstOrDefault();

                string currentStatus = estadoActual != null && estadoActual.ContainsKey("ESTATUS") ? estadoActual["ESTATUS"].ToString() : "";
                string folio = estadoActual != null && estadoActual.ContainsKey("FOLIO_COMPRA") ? estadoActual["FOLIO_COMPRA"].ToString() : idSolicitudCompra.ToString();
                string planta = estadoActual != null && estadoActual.ContainsKey("PLANTA") ? estadoActual["PLANTA"].ToString() : string.Empty;
                string docentry = estadoActual != null && estadoActual.ContainsKey("DOCENTRY") ? estadoActual["DOCENTRY"].ToString() : string.Empty;
                string docnum = estadoActual != null && estadoActual.ContainsKey("DOCNUM") ? estadoActual["DOCNUM"].ToString() : string.Empty;
                DateTime? fechaGuardada = ObtenerFechaGuardada(estadoActual);

                // Si ya fue procesada, mostrar estado actual
                if (currentStatus == "Aprobado" || currentStatus == "No Aprobado")
                {
                    ViewBag.Estado = currentStatus;
                    ViewBag.Folio = folio;
                    ViewBag.DocEntry = docentry;
                    ViewBag.DocNum = docnum;
                    ViewBag.Mensaje = currentStatus == "Aprobado"
                        ? "Esta solicitud ya fue autorizada anteriormente."
                        : "Esta solicitud ya fue rechazada anteriormente.";
                    return View("AprobacionSolicitud");
                }

                // 4A. AUTORIZAR: validar fecha y crear en SAP
                if (accion == "Autorizar")
                {
                    // ✅ Fecha guardada y vigente → directo a SAP
                    if (fechaGuardada.HasValue && fechaGuardada.Value >= DateTime.Today)
                        return await EjecutarAutorizacion(idSolicitudCompra, folio, planta, fechaGuardada.Value);

                    // ⚠️ Respaldo: usar la fecha capturada en el formulario
                    if (!DateTime.TryParseExact(fechaRequerida, "yyyy-MM-dd", CultureInfo.InvariantCulture,
                            DateTimeStyles.None, out DateTime fechaReq) || fechaReq.Date < DateTime.Today)
                    {
                        ViewBag.RequiereFecha = true;
                        ViewBag.EncodedId = id;
                        ViewBag.EncodedToken = token;
                        ViewBag.Folio = folio;
                        ViewBag.Estado = currentStatus;
                        ViewBag.FechaMinima = DateTime.Today.ToString("yyyy-MM-dd");
                        ViewBag.ErrorFecha = string.IsNullOrEmpty(fechaRequerida)
                            ? null
                            : "Selecciona una fecha válida (hoy o posterior).";
                        ViewBag.Mensaje = "Selecciona la fecha requerida para la solicitud de compra:";
                        return View("AprobacionSolicitud");
                    }

                    return await EjecutarAutorizacion(idSolicitudCompra, folio, planta, fechaReq);
                }

                // 4B. NO AUTORIZAR: tu lógica actual de rechazo
                if (accion == "NoAutorizar")
                {
                    var paramsUpdate = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                    {
                        { "P_ID_SOLICITUD_COMPRA", (idSolicitudCompra, ParameterDirection.Input, HanaDbType.Integer) },
                        { "P_ESTATUS", ("No Aprobado", ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_COMENTARIO_RECHAZO", (comentario, ParameterDirection.Input, HanaDbType.NVarChar) }
                    };
                    var resultUpdate = Logic.GlobalCommands.ExecuteProcedureHanaAuto(Logic.AD.GCUpdateEstatusCommAuthSC, paramsUpdate);

                    if (resultUpdate.JsonResult.Contains("ERROR"))
                        throw new Exception("Error al actualizar el estatus de la solicitud.");

                    // ✅ Parameters
                    var parametersDetails = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                    {
                        { "P_ID_SOLICITUD_COMPRA", (idSolicitudCompra, ParameterDirection.Input, HanaDbType.Integer) }
                    };

                    var resultHanaDetails = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                        Logic.AD.GCGetDetallesSolicitudCompraMP,
                        parametersDetails
                    );

                    // ✅ Deserializar resultado
                    List<SolicitudCompraDetalle> SolicitudCompraDetalle = new List<SolicitudCompraDetalle>();

                    if (!string.IsNullOrEmpty(resultHanaDetails.JsonResult) && resultHanaDetails.JsonResult != "[]")
                    {
                        SolicitudCompraDetalle = JsonConvert.DeserializeObject<List<SolicitudCompraDetalle>>(resultHanaDetails.JsonResult);
                    }
                    //Retornar el estatus de las refaccciones
                    foreach (var item in SolicitudCompraDetalle)
                    {
                        //Actualizar las solicitudes de refaccion a Pendiente de nuevo
                        var paramsRefaccion = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                        {
                            { "P_IDSOLICITUD",(item.IdSolicitudRefaccion,ParameterDirection.Input, HanaDbType.Integer)  },
                            { "P_ORDENTRABAJO",(null, ParameterDirection.Input, HanaDbType.NVarChar) },
                            { "P_REFACCIONSOLICITADA",(null,ParameterDirection.Input, HanaDbType.NVarChar) },
                            { "P_CANTIDAD",(null,ParameterDirection.Input, HanaDbType.NVarChar) },
                            { "P_ESTATUS",("Pendiente",ParameterDirection.Input, HanaDbType.NVarChar) },
                            { "P_USUARIOATIENDE",(null,ParameterDirection.Input, HanaDbType.NVarChar) },
                            { "P_ACEPTADAMANTENIMIENTO",(null,ParameterDirection.Input, HanaDbType.NVarChar) },
                        };

                        if (item.IdSolicitudRefaccion != null)
                            Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                               Logic.AD.GCActualizaSolicitudRefaccion,
                               paramsRefaccion
                           );
                    }

                    var contextSC = GlobalHost.ConnectionManager.GetHubContext<MantenimientoHub>();
                    contextSC.Clients.All.actualizarTablaSolicitudCompra(planta);

                    ViewBag.Estado = "No Aprobado";
                    ViewBag.Folio = folio;
                    ViewBag.Mensaje = "La solicitud de compra ha sido rechazada correctamente.";
                    log.Info($"Solicitud {idSolicitudCompra} rechazada con comentario: {comentario}");
                    return View("AprobacionSolicitud");
                }

                throw new Exception("Acción no válida.");
            }
            catch (Exception ex)
            {
                log.Error($"Error al procesar aprobación/rechazo: {ex.Message}");
                ViewBag.Estado = "Error";
                ViewBag.Mensaje = "Error al procesar la solicitud: " + ex.Message;
                return View("AprobacionSolicitud");
            }
        }

        private async Task<ActionResult> EjecutarAutorizacion(int idSolicitudCompra, string folio, string planta, DateTime fechaReq)
        {
            var sapResp = await GenerarSolicitudCompra(idSolicitudCompra, folio, int.Parse(planta), fechaReq);

            if (sapResp != null && !sapResp.IsError)
            {
                var paramsAprobar = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
            {
                { "P_ID_SOLICITUD_COMPRA", (idSolicitudCompra, ParameterDirection.Input, HanaDbType.Integer) },
                { "P_ESTATUS", ("Aprobado", ParameterDirection.Input, HanaDbType.NVarChar) }
            };
                var resultAprobar = Logic.GlobalCommands.ExecuteProcedureHanaAuto(Logic.AD.GCUpdateEstatusAuthSC, paramsAprobar);

                if (resultAprobar.JsonResult.Contains("ERROR"))
                    throw new Exception("Error al actualizar el estatus de la solicitud.");

                ViewBag.Estado = "Aprobado";
                ViewBag.Folio = folio;
                ViewBag.Mensaje = "La solicitud de compra ha sido autorizada correctamente," + Environment.NewLine
                                  + " Folio de solicitud de compra generado en SAP: " + sapResp.DocNum;

                var ctx = GlobalHost.ConnectionManager.GetHubContext<MantenimientoHub>();
                ctx.Clients.All.actualizarTablaSolicitudCompra(planta);
            }
            else
            {
                ViewBag.Estado = "Error";
                ViewBag.Folio = folio;
                ViewBag.Mensaje = "No fue posible actualizar solicitud de compra: " + Environment.NewLine + sapResp?.Message;
            }

            return View("AprobacionSolicitud");
        }

        private DateTime? ObtenerFechaGuardada(Dictionary<string, object> estado)
        {
            if (estado == null || !estado.TryGetValue("FECHA_REQUERIDA", out var obj) || obj == null)
                return null;

            if (obj is DateTime dt) return dt.Date;

            return DateTime.TryParse(obj.ToString(), CultureInfo.InvariantCulture, DateTimeStyles.None, out var f)
                ? f.Date
                : (DateTime?)null;
        }

        [HttpGet]
        public JsonResult ObtenerEstadoSolicitud(string id)
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();
            try
            {
                string idDecoded = System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(HttpUtility.UrlDecode(id)));
                int idSolicitudCompra = int.Parse(idDecoded);

                var paramsEstatus = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_ID_SOLICITUD_COMPRA", (idSolicitudCompra, ParameterDirection.Input, HanaDbType.Integer) }
                };
                var resultEstatus = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCGetEstatusAuthSC, paramsEstatus
                );

                if (resultEstatus.JsonResult.ToString().Contains("ERROR"))
                    throw new Exception("Error al obtener el estado de la solicitud.");

                var estadoData = JsonConvert.DeserializeObject<List<Dictionary<string, object>>>(resultEstatus.JsonResult.ToString());
                var estado = estadoData.FirstOrDefault();

                jsonResponse.Status = "OK";
                jsonResponse.Data = JsonConvert.SerializeObject(new
                {
                    Estatus = estado != null && estado.ContainsKey("ESTATUS") ? estado["ESTATUS"].ToString() : "Desconocido",
                    Folio = estado != null && estado.ContainsKey("FOLIO_COMPRA") ? estado["FOLIO_COMPRA"].ToString() : idSolicitudCompra.ToString()
                });

                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "Error al obtener el estado: " + ex.Message;
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
        }

        //public async Task<bool> SendNotificacionAlmacen(string folio, string rev)
        //{
        //    try
        //    {
        //        var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
        //        { };

        //        var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
        //            Logic.AD.GCGetUsuariosAuthCompras,
        //            parameters
        //        );

        //        List<EmailUser> listaEmails = new List<EmailUser>();

        //        if (!string.IsNullOrEmpty(resultHana.JsonResult) && resultHana.JsonResult != "[]")
        //        {
        //            listaEmails = JsonConvert.DeserializeObject<List<EmailUser>>(resultHana.JsonResult);
        //        }


        //        string plantilla = System.IO.File.ReadAllText(
        //            Server.MapPath("~/Service/Templates/CorreoBase.html"));

        //        var cuerpo = $@"
        //            Estimado usuario,<br><br>
        //            Se generó un nuevo plan de embarques.<br><br>
        //            <strong>Folio:</strong> {folio}<br>
        //            <strong>Revisión:</strong> {rev}
        //        ";

        //        var html = plantilla
        //            .Replace("{{TITLE}}", "Nuevo plan")
        //            .Replace("{{BODY}}", cuerpo);

        //        var email = new EmailMessage
        //        {
        //            To = listaEmails.Select(x => x.Email).ToList(),
        //            Subject = $"Plan {folio} Rev {rev}",
        //            Body = html,
        //            Alias = "Almacén",
        //            ImagePath = "~/Images/logo.png"
        //        };

        //        var emailService = new EmailService();

        //        return await emailService.SendAsync(email);
        //    }
        //    catch
        //    {
        //        return false;
        //    }
        //}

        [HttpPost]
        public async Task<GlobalCommands.SapResponse> GenerarSolicitudCompra(int IdSolicitudCompra, string Folio, int Planta, DateTime? fechaRequerida = null)
        {
            try
            {
                // ✅ 1 — Enviar a SAP
                // ✅ Parameters — ajustados al nuevo stored (sin P_FILTRO_URGENCIA)
                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_FILTRO_FOLIO",       (Folio, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_FILTRO_FECHA_INICIO", ((object)null,ParameterDirection.Input, HanaDbType.Date)},
                    { "P_FILTRO_FECHA_FIN",    ((object)null,ParameterDirection.Input, HanaDbType.Date)},
                    { "P_PLANTA",    ((object)null,ParameterDirection.Input, HanaDbType.Integer)}
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCGetSolicitudesCompraAgrupadoMP,
                    parameters
                );

                // ✅ Deserializar resultado con el modelo correcto
                List<SolicitudCompraResume> SolicitudCompraHeader = new List<SolicitudCompraResume>();
                if (!string.IsNullOrEmpty(resultHana.JsonResult) && resultHana.JsonResult != "[]")
                {
                    SolicitudCompraHeader = JsonConvert.DeserializeObject<List<SolicitudCompraResume>>(resultHana.JsonResult);

                    SolicitudCompraHeader[0].Planta = Planta; // Asignar la planta al primer elemento
                    SolicitudCompraHeader[0].FechaEntrega = fechaRequerida; // Asignar la planta al primer elemento
                }

                // ✅ Parameters
                var parametersDetails = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_ID_SOLICITUD_COMPRA", (IdSolicitudCompra, ParameterDirection.Input, HanaDbType.Integer) }
                };

                resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCGetDetallesSolicitudCompraMP,
                    parametersDetails
                );

                // ✅ Deserializar resultado
                List<SolicitudCompraDetalle> SolicitudCompraDetalle = new List<SolicitudCompraDetalle>();

                if (!string.IsNullOrEmpty(resultHana.JsonResult) && resultHana.JsonResult != "[]")
                {
                    SolicitudCompraDetalle = JsonConvert.DeserializeObject<List<SolicitudCompraDetalle>>(resultHana.JsonResult);
                }

                var logicaAlmacen = new LogicaAlmacen();

                var sapResult = await logicaAlmacen.CrearPurchaseRequestAsync(SolicitudCompraHeader, SolicitudCompraDetalle);
                // Al guardar el error en la cabecera
                var responseSap = sapResult.Message?.Length > 1000
                    ? sapResult.Message.Substring(0, 1000)
                    : sapResult.Message;


                if (sapResult.IsError)
                {
                    // ⚠️ Guardar el error en la cabecera pero no bloquear
                    var paramsError = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                    {
                        { "P_ID_SOLICITUD_COMPRA", (SolicitudCompraHeader[0].IdSolicitudCompra,            ParameterDirection.Input, HanaDbType.Integer)  },
                        { "P_CENTRO_COSTO_1",      (SolicitudCompraHeader[0].Departamento, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_CENTRO_COSTO_2",      (SolicitudCompraHeader[0].Proceso,      ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_CENTRO_COSTO_3",      (SolicitudCompraHeader[0].Gastos,       ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_CENTRO_COSTO_4",      (SolicitudCompraHeader[0].Cedis,        ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_ESTATUS",             ("Espera Autorizacion",                          ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_DOC_NUM",             (string.Empty,                         ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_DOC_ENTRY",           (string.Empty,                         ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_RESPONSE_SAP",        (responseSap,                          ParameterDirection.Input, HanaDbType.NVarChar) }
                    };

                    var resultCabeceraSap = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCActualizarCabeceraSolicitudCompraMP,
                    paramsError
                    );

                    if (resultCabeceraSap.JsonResult.Contains("ERROR"))
                    {
                        return new GlobalCommands.SapResponse { IsError = true, Message = resultCabeceraSap.JsonResult.ToString() };
                    }

                    return sapResult;
                }

                // ✅ 4 — Actualizar cabecera con DocNum, DocEntry y estatus Aprobado
                var paramsOk = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_ID_SOLICITUD_COMPRA", (SolicitudCompraHeader[0].IdSolicitudCompra,            ParameterDirection.Input, HanaDbType.Integer)  },
                    { "P_CENTRO_COSTO_1",      (SolicitudCompraHeader[0].Departamento, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CENTRO_COSTO_2",      (SolicitudCompraHeader[0].Proceso,      ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CENTRO_COSTO_3",      (SolicitudCompraHeader[0].Gastos,       ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CENTRO_COSTO_4",      (SolicitudCompraHeader[0].Cedis,        ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_ESTATUS",             ("Completado",                           ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_DOC_NUM",             (sapResult.DocNum,                     ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_DOC_ENTRY",           (sapResult.DocEntry,                   ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_RESPONSE_SAP",        (sapResult.Message,                    ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var resultCabeceraSapOK = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCActualizarCabeceraSolicitudCompraMP,
                    paramsOk
                    );

                if (resultCabeceraSapOK.JsonResult.Contains("ERROR"))
                {
                    return new GlobalCommands.SapResponse { IsError = true, Message = resultCabeceraSapOK.JsonResult.ToString() };
                }

                // ✅ Todo OK
                return sapResult;

            }
            catch (Exception ex)
            {
                string MethodName = MethodBase.GetCurrentMethod().Name;
                string ControllerName = this.ControllerContext.RouteData.Values["controller"].ToString();
                string msg = $"Error en {MethodName} de {ControllerName}: {ex.Message}";
                return new GlobalCommands.SapResponse { IsError = true, Message = msg };
            }
        }
        [HttpPost]
        public async Task<JsonResult> GenerarEntradaMercancia()
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();
            try
            {
                // ✅ Leer body JSON
                string body = await new StreamReader(Request.InputStream).ReadToEndAsync();
                var payload = JsonConvert.DeserializeObject<EntradasMercanciaRequest>(body);

                if (payload == null)
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "Payload inválido.";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                // ✅ Enviar a SAP
                var logicaAlmacen = new LogicaAlmacen();
                var sapResult = await logicaAlmacen.CrearEntradaMercanciaAsync(payload);

                var responseSap = sapResult.Message?.Length > 1000
                    ? sapResult.Message.Substring(0, 1000)
                    : sapResult.Message;

                if (sapResult.IsError)
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "No fue posible generar la entrada de mercancía en SAP: " + responseSap;
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                var data = new
                {
                    DocNum = sapResult.DocNum,
                    DocEntry = sapResult.DocEntry
                };


                // ✅ Todo OK
                jsonResponse.Status = "OK";
                jsonResponse.Message = "Entrada de mercancía generada correctamente en SAP.";
                jsonResponse.Data = JsonConvert.SerializeObject(data);
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                string MethodName = MethodBase.GetCurrentMethod().Name;
                string ControllerName = this.ControllerContext.RouteData.Values["controller"].ToString();
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "Error al generar la entrada de mercancía: " + ex.Message;
                jsonResponse.Data = string.Empty;
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
        }
        [HttpPost]
        public async Task<JsonResult> GenerarSalidaMercancia()
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();
            try
            {
                // ✅ Leer body JSON
                string body = await new StreamReader(Request.InputStream).ReadToEndAsync();
                var payload = JsonConvert.DeserializeObject<AccesoDatosAlmacen.SalidasMercanciaRequest>(body);

                if (payload == null)
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "Payload inválido.";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                // ✅ El nombre del que entrega/recibe NO debe viajar a SAP ni a la bitácora:
                //    ahí va la abreviatura configurada en el campo Pager del empleado (OHEM).
                //    Si viene vacía se bloquea para no generar un documento que luego no se
                //    puede registrar (el INSERT de la bitácora limita el campo a 30 caracteres).
                var recibe = (payload.DataMovimiento?.Recibe ?? string.Empty).Trim();
                var entrega = (payload.DataMovimiento?.Entrega ?? string.Empty).Trim();

                if (recibe.Length == 0)
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "El autorizador (RECIBE) no tiene abreviatura configurada en SAP " +
                                           "(campo Pager del empleado). Capture la abreviatura en el maestro de empleados y vuelva a intentar.";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                if (entrega.Length == 0)
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "El almacenista (ENTREGA) no tiene abreviatura configurada en SAP " +
                                           "(campo Pager del empleado). Capture la abreviatura en el maestro de empleados y vuelva a intentar.";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                if (recibe.Length > 30 || entrega.Length > 30)
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "La abreviatura del autorizador o del almacenista excede 30 caracteres. " +
                                           "Revise el campo Pager del empleado en SAP.";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                // ✅ Candado: si el artículo ya salió de inventario en SAP para esta OT,
                //    no se genera otro documento (caso: salida anterior que no alcanzó a
                //    registrarse en la plataforma y se volvió a surtir).
                var bloqueo = ValidarSurtidoContraSAP(payload);
                if (!string.IsNullOrWhiteSpace(bloqueo))
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = bloqueo;
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                // ✅ Enviar a SAP
                var logicaAlmacen = new LogicaAlmacen();
                var sapResult = await logicaAlmacen.CrearSalidaMercanciaAsync(payload);

                var responseSap = sapResult.Message?.Length > 1000
                    ? sapResult.Message.Substring(0, 1000)
                    : sapResult.Message;

                if (sapResult.IsError)
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "No fue posible generar la salida de mercancía en SAP: " + responseSap;
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                var data = new
                {
                    sapResult.DocNum,
                    sapResult.DocEntry
                };

                JArray balance = new JArray();
                var erroresRegistro = new List<string>();

                foreach (var articulo in payload.Contabilizacion)
                {


                    if (articulo.AddAlm == "true")
                    {
                        //Agregar nueva refaccion
                        // Crear modelo individual para cada artículo
                        var solicitudIndividual = new AccesoDatosMantenimientosPreventivos.SolicitudRefaccion
                        {
                            OrdenTrabajo = payload.OrdenTrabajo,
                            IdEquipo = payload.IdEquipo.ToString(),
                            RefaccionSolicitada = articulo.ItemCode,
                            Cantidad = int.Parse(articulo.Cantidad),
                            NivelUrgencia = "Normal", //La urgencia sera calculada basado en stock
                            DescripcionNecesidad = "Refacción agregada por almacen",
                            UsuarioSolicita = payload.DataMovimiento.Solicitante,
                            Estatus = 1,
                            IdMantenimiento = payload.IdMantenimiento,
                            Planta = payload.Planta.ToString(),
                            Tipo = "3",
                            // La refaccion que agrega almacen nace como IDONEA.
                            TipoRefaccion = "IDONEO"
                        };

                        // Convertir modelo a parámetros HANA
                        var param = Logic.GlobalCommands.ConvertToHanaParameters(solicitudIndividual, false, null);
                        // Si la bandera esta apagada se envia la firma anterior del SP.
                        if (!GlobalCommands.TipoRefaccionHabilitado())
                            param.Remove("TipoRefaccion");
                        // Ejecutar stored procedure para insertar artículo
                        var resultInsertHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(Logic.AD.GCInsertarSolicitudRefaccion, param);
                    }




                    var parametros = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                    {
                        { "P_ID_SOLICITUD",     (articulo.IdSolicitud, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_TIPO", ("SALIDA", ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_SOLICITANTE",     (payload.DataMovimiento.Solicitante, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_NUM_EMPLEADO",     (payload.DataMovimiento.NumEmpleado, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_AREA",     (payload.DataMovimiento.Area, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_DOCENTRY",     (data.DocEntry, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_ENTREGA",     (payload.DataMovimiento.Entrega, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_RECIBE",     (payload.DataMovimiento.Recibe, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_DEPT",     (articulo.Departamento, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_PROCESO",     (articulo.Proceso, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_GASTOS",     (articulo.Gastos, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_CEDIS",     (articulo.Cedis, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_CANTIDAD_REAL",     (articulo.Cantidad, ParameterDirection.Input, HanaDbType.Decimal) },
                        { "P_ESTATUS",     (1, ParameterDirection.Input, HanaDbType.Integer) }

                    };


                    var resultInsert = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                        Logic.AD.GCInsertarMovimientoAlm, parametros
                    );


                    if (resultInsert.JsonResult.Contains("ERROR") || resultInsert.JsonResult.Contains("Error"))
                    {
                        log.Info($"🚀 ═══════════════════════════════════════════════════");
                        log.Info($"🚀 Error CrearSalidaMercancia — OT: {payload.Referencia}");
                        log.Info($"🚀 ═══════════════════════════════════════════════════");

                        log.Error($"❌ Se registró la salida de mercancía generada en sap con folio: {data.DocNum} , pero no fue posible registrar el movimiento en la bitácora con la siguiente estructura: " + parametros.ToString() + resultInsert.JsonResult);

                        erroresRegistro.Add(articulo.ItemCode);
                    }
                    else
                    {
                        var paramUpdate = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                        {
                            { "P_ID_SOLICITUD",     ( articulo.IdSolicitud, ParameterDirection.Input, HanaDbType.Integer) },
                            { "P_ESTATUS", ("Atendida", ParameterDirection.Input, HanaDbType.NVarChar) },
                        };

                        var resultUpdate = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                            Logic.AD.GCUpdateEstatusSolicitud, paramUpdate
                        );

                        if (resultUpdate.JsonResult.Contains("ERROR") || resultUpdate.JsonResult.Contains("Error"))
                        {
                            log.Info($"🚀 ═══════════════════════════════════════════════════");
                            log.Info($"🚀 Error CrearSalidaMercancia — OT: {payload.Referencia}");
                            log.Info($"🚀 ═══════════════════════════════════════════════════");

                            log.Error($"❌ Se registró la salida de mercancía generada en sap con folio: {data.DocNum} ,pero no fue posible actualizar el estatus de la refacción: " + resultUpdate.JsonResult);
                        }
                    }
                }

                //Enviar Correo Autorizacion Salida Mercancia
                //var resultEmtail = EnviarAutorizacionSalida(payload);


                // Validar que TODOS tengan Diferencia = 0

                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_ORDEN_TRABAJO", (payload.OrdenTrabajo, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                //SE QUITO DE ESTA VERSION POR LA MULTIPLE SOLICITUD DE REFACCIONES SIMULTANEAS
                var resultBalance = Logic.GlobalCommands.ExecuteProcedureHanaMultiResult(
                    Logic.AD.GCGetBalanceOT,
                    parameters
                );


                if (erroresRegistro.Count > 0)
                {
                    // El documento SI se creó en SAP pero no se pudo registrar en la plataforma:
                    // no se libera la OT y se avisa con el folio para conciliar.
                    log.Error($"❌ Salida {data.DocNum} creada en SAP sin registro local — artículos: {string.Join(", ", erroresRegistro)}");
                }
                else if (resultBalance.JsonResult.Contains("ERROR") || resultBalance.JsonResult.Contains("Error"))
                {
                    log.Info($"🚀 ═══════════════════════════════════════════════════");
                    log.Info($"🚀 Error CrearSalidaMercancia — OT: {payload.Referencia}");
                    log.Info($"🚀 ═══════════════════════════════════════════════════");

                    log.Error($"❌ Se registró la salida de mercancía generada en sap con folio: {data.DocNum} ,pero no fue posible validar el balance de el estatus de la refacción: " + resultBalance.JsonResult);
                }

                else
                {
                    var sets = JsonConvert.DeserializeObject<List<List<Dictionary<string, object>>>>(resultBalance.JsonResult);
                    var detalle = sets[0]; // solicitudes
                    var resumen = sets[1][0]; // fila unica del resumen
                    bool otLiberada = Convert.ToInt32(resumen["OT_LIBERADA"]) == 1;


                    bool todosCompletos = otLiberada;

                    if (todosCompletos)
                    { //Los balances con 0s todas las salidas ok
                        var paramUpdateOT = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                    {
                        { "P_OT",     ( payload.OrdenTrabajo, ParameterDirection.Input, HanaDbType.Integer) },
                        { "P_ESTATUS", (2, ParameterDirection.Input, HanaDbType.NVarChar) },
                    };

                        var resultUpdateOT = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                            Logic.AD.GCUpdateStatusOT, paramUpdateOT
                        );

                        if (resultUpdateOT.JsonResult.Contains("Error") || resultUpdateOT.JsonResult.Contains("ERROR"))
                        {
                            JArray OrdenTrabajoResult = JArray.Parse(resultUpdateOT.JsonResult);
                            string Error = OrdenTrabajoResult[0]["ERROR"].ToString();
                            if (Error != "0")
                            {
                                log.Info($"🚀 ═══════════════════════════════════════════════════");
                                log.Info($"🚀 Error CrearSalidaMercancia — OT: {payload.Referencia}");
                                log.Info($"🚀 ═══════════════════════════════════════════════════");

                                log.Error($"❌ Se registró la salida de mercancía generada en sap con folio: {data.DocNum} ,pero no fue posible actualizar el estatus de la OT, " + resultBalance.JsonResult);
                            }
                        }
                    }
                }

                //NOTIFICAR EN LA WEB SOBRE ACTUALIZACIONES (SIGNAL R)
                string rolQueCambio = Request.Headers["X-Rol-Usuario"] ?? "Desconocido";
                var context = GlobalHost.ConnectionManager.GetHubContext<MantenimientoHub>();
                if (payload.OrdenTrabajo.Contains("MP"))
                    context.Clients.All.actualizarTablaMantenimientosPreventivos(rolQueCambio);
                else
                    context.Clients.All.actualizarTablaMantenimientosCorrectivos(rolQueCambio);

                // ✅ Todo OK
                if (erroresRegistro.Count > 0)
                {
                    jsonResponse.Status = "WARNING";
                    jsonResponse.Message =
                        $"La salida {data.DocNum} SÍ se generó en SAP, pero NO se pudo registrar en la plataforma " +
                        $"(artículo(s): {string.Join(", ", erroresRegistro)}). " +
                        "NO vuelva a dar salida de estos artículos: avise a sistemas para conciliar el movimiento.";
                    jsonResponse.Data = JsonConvert.SerializeObject(data);
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                jsonResponse.Status = "OK";
                jsonResponse.Message = "Salida de mercancía generada correctamente en SAP.";
                jsonResponse.Data = JsonConvert.SerializeObject(data);
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                string MethodName = MethodBase.GetCurrentMethod().Name;
                string ControllerName = this.ControllerContext.RouteData.Values["controller"].ToString();
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "Error al generar la salida de mercancía: " + ex.Message;
                jsonResponse.Data = string.Empty;
                log.Error($"EXCECPION SALIDA MERCANCIA: {jsonResponse.Status} | {jsonResponse.Message}");
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
        }

        /// <summary>
        /// Compara lo que se va a surtir contra lo que YA salió de inventario en SAP para la OT
        /// (OIGE/IGE1 por U_PDX_ORDEN_TRABAJO) menos las devoluciones registradas en la plataforma.
        /// Devuelve el mensaje de bloqueo, o cadena vacía si se puede surtir.
        /// Si el SP falla NO bloquea (no se frena la operación por un candado).
        /// </summary>
        private string ValidarSurtidoContraSAP(AccesoDatosAlmacen.SalidasMercanciaRequest payload)
        {
            try
            {
                var parametros = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_ORDEN_TRABAJO", (payload.OrdenTrabajo, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var result = Logic.GlobalCommands.ExecuteProcedureHanaMultiResult(Logic.AD.GCValidarSurtidoSAP, parametros);

                if (string.IsNullOrWhiteSpace(result.JsonResult) ||
                    result.JsonResult.Contains("ERROR") || result.JsonResult.Contains("Error"))
                {
                    log.Warn($"⚠️ No se pudo validar el surtido contra SAP para {payload.OrdenTrabajo}: {result.JsonResult}");
                    return string.Empty;
                }

                var sets = JsonConvert.DeserializeObject<List<List<Dictionary<string, object>>>>(result.JsonResult);
                if (sets == null || sets.Count < 3) return string.Empty;

                var salidasSap = sets[0] ?? new List<Dictionary<string, object>>();
                var devoluciones = sets[1] ?? new List<Dictionary<string, object>>();
                var solicitado = sets[2] ?? new List<Dictionary<string, object>>();

                foreach (var articulo in payload.Contabilizacion)
                {
                    var item = (articulo.ItemCode ?? string.Empty).Trim();
                    if (item.Length == 0) continue;

                    decimal yaSalio = salidasSap
                        .Where(r => Convert.ToString(r["ItemCode"]).Trim() == item)
                        .Select(r => Convert.ToDecimal(r["CANTIDAD_SALIDA"]))
                        .DefaultIfEmpty(0m).Sum();

                    if (yaSalio <= 0) continue;

                    decimal devuelto = devoluciones
                        .Where(r => Convert.ToString(r["ItemCode"]).Trim() == item)
                        .Select(r => Convert.ToDecimal(r["CANTIDAD_DEVUELTA"]))
                        .DefaultIfEmpty(0m).Sum();

                    decimal pedido = solicitado
                        .Where(r => Convert.ToString(r["ItemCode"]).Trim() == item)
                        .Select(r => Convert.ToDecimal(r["CANTIDAD_SOLICITADA"]))
                        .DefaultIfEmpty(0m).Sum();

                    decimal nuevo = 0m;
                    decimal.TryParse(articulo.Cantidad, NumberStyles.Any, CultureInfo.InvariantCulture, out nuevo);

                    if (pedido > 0 && (yaSalio - devuelto + nuevo) > pedido)
                    {
                        var doc = salidasSap
                            .Where(r => Convert.ToString(r["ItemCode"]).Trim() == item)
                            .Select(r => Convert.ToString(r["ULTIMO_DOCNUM"]))
                            .FirstOrDefault();

                        log.Warn($"⛔ Bloqueo de salida duplicada — OT {payload.OrdenTrabajo} artículo {item}: " +
                                 $"SAP {yaSalio} - devuelto {devuelto} + nuevo {nuevo} > solicitado {pedido} (doc {doc})");

                        return $"No se puede generar la salida: el artículo {item} ya salió de inventario en SAP " +
                               $"(documento {doc}: {yaSalio:0.##} pza(s) de {pedido:0.##} solicitada(s)" +
                               (devuelto > 0 ? $", {devuelto:0.##} devuelta(s)" : "") + "). " +
                               "Revise el documento en SAP y regístrelo en la plataforma antes de volver a surtir.";
                    }
                }

                return string.Empty;
            }
            catch (Exception ex)
            {
                log.Error($"❌ Excepción al validar el surtido contra SAP para {payload.OrdenTrabajo}: {ex.Message}");
                return string.Empty;
            }
        }

        /// <summary>
        /// Valida que lo que se quiere devolver no exceda lo disponible en la plataforma
        /// (salidas registradas - devoluciones ya registradas) para cada solicitud.
        /// Es el mismo tope que muestra el modal; el servidor lo vuelve a validar antes
        /// de crear la entrada en SAP.
        /// Devuelve el mensaje de bloqueo o cadena vacía.
        /// </summary>
        private string ValidarDevolucionContraMovimientos(DevolucionMercanciaRequest payload)
        {
            try
            {
                if (payload?.Articulos == null || payload.Articulos.Count == 0) return string.Empty;

                var parametros = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_ORDEN_TRABAJO", (payload.OrdenTrabajo, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var res = Logic.GlobalCommands.ExecuteProcedureHanaAuto(Logic.AD.GCGetSalidasPorOrdenTrabajo, parametros);

                if (string.IsNullOrWhiteSpace(res.JsonResult) ||
                    res.JsonResult.Contains("Error") || res.JsonResult.Contains("ERROR"))
                {
                    log.Warn($"⚠️ No se pudo validar el disponible para devolver de {payload.OrdenTrabajo}: {res.JsonResult}");
                    return string.Empty;
                }

                var filas = JsonConvert.DeserializeObject<List<Dictionary<string, object>>>(res.JsonResult);
                if (filas == null || filas.Count == 0) return string.Empty;

                foreach (var articulo in payload.Articulos)
                {
                    var deSolicitud = filas
                        .Where(f => Convert.ToInt32(f["ID_SOLICITUD"]) == articulo.IdSolicitud)
                        .ToList();

                    if (deSolicitud.Count == 0) continue;

                    decimal salida = deSolicitud
                        .Sum(f => Convert.ToDecimal(f["CANTIDAD_SALIDA"] ?? 0));

                    decimal devuelta = deSolicitud
                        .Select(f => Convert.ToDecimal(f["CANTIDAD_DEVUELTA"] ?? 0))
                        .DefaultIfEmpty(0m).Max();

                    decimal disponible = salida - devuelta;

                    if (articulo.CantidadDevolver > disponible)
                    {
                        log.Warn($"⛔ Devolución bloqueada — OT {payload.OrdenTrabajo} artículo {articulo.Codigo}: " +
                                 $"intenta {articulo.CantidadDevolver} y solo hay {disponible} disponible(s).");

                        return $"No se puede devolver {articulo.CantidadDevolver} pza(s) de {articulo.Codigo}: " +
                               $"solo hay {disponible:0.##} disponible(s) para devolver en esa solicitud " +
                               $"(salieron {salida:0.##} y ya se devolvieron {devuelta:0.##}).";
                    }
                }

                return string.Empty;
            }
            catch (Exception ex)
            {
                log.Error($"❌ Excepción al validar el disponible para devolver de {payload?.OrdenTrabajo}: {ex.Message}");
                return string.Empty;
            }
        }

        [HttpPost]
        public async Task<JsonResult> EnviarAutorizacionSalida(AccesoDatosAlmacen.SalidasMercanciaRequest paylaod)
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();
            try
            {
                Request.InputStream.Position = 0;
                using (var reader = new StreamReader(Request.InputStream))
                {
                    string baseUrl = Request.Url.GetLeftPart(UriPartial.Authority) + Url.Content("~");

                    // ✅ Preparar parámetros para el SP
                    var parametersEmail = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                    {
                        { "P_PLANTA", (paylaod.Planta, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_TIPO", ("SM", ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_CODE", ("SM", ParameterDirection.Input, HanaDbType.NVarChar) }
                    };
                    // Ejecutar stored procedure de actualización
                    var resultHanaEmails = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                        Logic.AD.GCGetUsuariosXPlanta,
                        parametersEmail
                    );

                    if (resultHanaEmails.JsonResult.Contains("ERROR") || resultHanaEmails.JsonResult.Contains("Error"))
                    {
                        jsonResponse.Status = "SI";
                        jsonResponse.Message = $"La salida de mercancía fue generada correctamente, pero la notificación no pudo ser enviada.";
                        jsonResponse.Data = string.Empty;
                        return Json(jsonResponse);
                    }
                    //Correos para notificaciones por cambio de plan
                    JArray ListaEmails = JArray.Parse(resultHanaEmails.JsonResult);
                    List<string> emails = new List<string>();

                    foreach (var itemEmail in ListaEmails)
                    {
                        emails.Add(itemEmail["Email"].ToString());
                    }

                    if (emails.Count == 0)
                        throw new Exception("No se encontraron destinatarios para el correo.");

                    // ✅ 2. Codificar parámetros para URL
                    string idEncoded = HttpUtility.UrlEncode(Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(paylaod.OrdenTrabajo.ToString())));
                    string tokenAutorizar = HttpUtility.UrlEncode(Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes("Autorizar")));
                    string tokenRechazar = HttpUtility.UrlEncode(Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes("NoAutorizar")));

                    string urlAutorizar = $"{baseUrl}Almacen/AprobarSalidaMercancia?id={idEncoded}&token={tokenAutorizar}";
                    string urlRechazar = $"{baseUrl}Almacen/AprobarSalidaMercancia?id={idEncoded}&token={tokenRechazar}";

                    // ✅ 3. Construir tabla de artículos
                    var tablaArticulos = "<table style='border-collapse: collapse; width: 100%; margin: 20px 0; border: 1px solid #ddd;'>";
                    tablaArticulos += "<tr style='background-color: #f8f9fa;'>";
                    tablaArticulos += "<th style='padding: 10px; border: 1px solid #ddd; text-align: left;'>Código</th>";
                    tablaArticulos += "<th style='padding: 10px; border: 1px solid #ddd; text-align: left;'>Artículo</th>";
                    tablaArticulos += "<th style='padding: 10px; border: 1px solid #ddd; text-align: center;'>Cantidad</th>";
                    tablaArticulos += "</tr>";

                    foreach (var articulo in paylaod.Contabilizacion)
                    {
                        string codigo = articulo.ItemCode?.ToString() ?? "N/A";
                        string nombre = articulo.NombreArticulo?.ToString() ?? "N/A";
                        string cantidad = articulo.Cantidad?.ToString() ?? "0";

                        tablaArticulos += "<tr>";
                        tablaArticulos += $"<td style='padding: 8px; border: 1px solid #ddd;'>{codigo}</td>";
                        tablaArticulos += $"<td style='padding: 8px; border: 1px solid #ddd;'>{nombre}</td>";
                        tablaArticulos += $"<td style='padding: 8px; border: 1px solid #ddd; text-align: center;'>{cantidad}</td>";
                        tablaArticulos += "</tr>";
                    }
                    tablaArticulos += "</table>";

                    // ✅ 4. Construir HTML del cuerpo del correo
                    var cuerpoHtml = $@"
                        <div style='font-family: Arial, sans-serif; color: #444444;'>
                            <p>Se ha generado una entrega de mercancía que requiere su autorización.</p>
                            <table style='border-collapse: collapse; width: 100%; margin: 20px 0;'>
                                <tr>
                                    <td style='padding: 8px; border: 1px solid #ddd;'><strong>👨‍🔧Orden Trabajo:</strong></td>
                                    <td style='padding: 8px; border: 1px solid #ddd;'>{paylaod.OrdenTrabajo}</td>
                                </tr>
                            </table>
                            <h4 style='margin-top: 20px; margin-bottom: 10px;'> Artículos:</h4>
                            {tablaArticulos}
                            <p style='margin-top: 20px;'>Por favor seleccione una opción:</p>
                            <div style='margin-top: 15px;'>
                                <a href='{urlAutorizar}' style='background-color: #28a745; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block; margin-right: 10px; font-weight: bold;'>Autorizar</a>
                                <a href='{urlRechazar}' style='background-color: #dc3545; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;'>No Autorizar</a>
                            </div>
                        </div>";

                    // ✅ 5. Leer plantilla de correo
                    string plantilla = System.IO.File.ReadAllText(Server.MapPath("~/Service/Email/Templates/CorreoBase.html"));
                    string htmlFinal = plantilla
                        .Replace("{{TITLE}}", "Entrega Mercancía - Autorización")
                        .Replace("{{BODY}}", cuerpoHtml)
                        .Replace("{{LINK}}", baseUrl + "/Almacen/SolicitudOC")
                        .Replace("{{TEXT_FOOTER}}", DateTime.Now.Year.ToString());

                    // ✅ 6. Enviar correo
                    var emailService = new EmailService();
                    var emailMessage = new EmailMessage
                    {
                        To = emails,
                        Subject = $"Entrega Mercancía #{paylaod.OrdenTrabajo} - Autorización Requerida",
                        Body = htmlFinal,
                        Alias = "PTM - Sistema de Mantenimientos",
                        ImagePath = "~/Content/Images/LogoPTM.png"
                    };

                    bool enviado = await emailService.SendAsync(emailMessage);

                    if (!enviado)
                        throw new Exception("Error al enviar el correo de autorización.");

                    jsonResponse.Status = "OK";
                    jsonResponse.Message = "Solicitud enviada para autorización correctamente.";
                    jsonResponse.Data = paylaod.OrdenTrabajo;
                    return Json(jsonResponse);
                }
            }
            catch (Exception ex)
            {
                string MethodName = MethodBase.GetCurrentMethod().Name;
                string ControllerName = this.ControllerContext.RouteData.Values["controller"].ToString();
                log.Error($"Error en {ControllerName}.{MethodName}: {ex.Message}");
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "Error al enviar la solicitud para autorización: " + ex.Message;
                return Json(jsonResponse);
            }
        }

        [HttpPost]
        public async Task<JsonResult> GenerarDevolucionMercancia()
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();

            try
            {
                // ✅ Leer body JSON
                string body = await new StreamReader(Request.InputStream).ReadToEndAsync();
                var payload = JsonConvert.DeserializeObject<DevolucionMercanciaRequest>(body);

                if (payload == null || payload.Articulos == null || payload.Articulos.Count == 0)
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "Payload inválido. No se encontraron artículos a devolver.";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                if (payload.DataMovimiento == null)
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "Datos de movimiento inválidos.";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                // ✅ Igual que en la salida: a SAP y a la bitácora va la abreviatura (campo Pager),
                //    nunca el nombre completo (el INSERT de la bitácora limita a 30 caracteres).
                var recibeDev = (payload.DataMovimiento.Recibe ?? string.Empty).Trim();
                var entregaDev = (payload.DataMovimiento.Entrega ?? string.Empty).Trim();

                if (recibeDev.Length == 0 || entregaDev.Length == 0)
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "Quien entrega o quien recibe no tiene abreviatura configurada en SAP " +
                                           "(campo Pager del empleado). Capture la abreviatura en el maestro de empleados y vuelva a intentar.";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                if (recibeDev.Length > 30 || entregaDev.Length > 30)
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "La abreviatura de quien entrega o recibe excede 30 caracteres. " +
                                           "Revise el campo Pager del empleado en SAP.";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                // ✅ No se puede devolver más de lo que realmente salió y sigue sin devolverse
                var bloqueoDevolucion = ValidarDevolucionContraMovimientos(payload);
                if (!string.IsNullOrWhiteSpace(bloqueoDevolucion))
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = bloqueoDevolucion;
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                // ✅ Convertir DevolucionMercanciaRequest a SalidasMercanciaRequest para compatibilidad con la lógica existente
                var salidaRequest = new SalidasMercanciaRequest
                {
                    Referencia = payload.Referencia,
                    OrdenTrabajo = payload.OrdenTrabajo,
                    DataMovimiento = payload.DataMovimiento,
                    Planta = payload.Planta,
                    Contabilizacion = new List<Contabilizacion>()
                };

                // Por cada artículo, crear una entrada en Contabilizacion
                foreach (var articulo in payload.Articulos)
                {
                    salidaRequest.Contabilizacion.Add(new Contabilizacion
                    {
                        IdSolicitud = articulo.IdSolicitud,
                        ItemCode = articulo.Codigo,
                        Cantidad = articulo.CantidadDevolver.ToString(),
                        Departamento = articulo.Departamento.ToString(),
                        Proceso = articulo.Proceso.ToString(),
                        Gastos = articulo.Gastos.ToString(),
                        Cedis = articulo.Cedis.ToString()
                    });
                }

                // ✅ Enviar a SAP (InventoryGenEntries)
                var logicaAlmacen = new LogicaAlmacen();
                var sapResult = await logicaAlmacen.CrearEntradaDevolucionAsync(salidaRequest);

                var responseSap = sapResult.Message?.Length > 1000
                    ? sapResult.Message.Substring(0, 1000)
                    : sapResult.Message;

                if (sapResult.IsError)
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "No fue posible generar la devolución en SAP: " + responseSap;
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                var data = new
                {
                    sapResult.DocNum,
                    sapResult.DocEntry
                };

                var erroresDevolucion = new List<string>();

                // ✅ Obtener las dimensiones (Departamentos, Procesos, etc.) de las OTs
                // Usar la primera OT para obtener las dimensiones (asumiendo que todas las devoluciones son de la misma OT o similar)
                //var primeraOT = payload.Articulos.FirstOrDefault()?.IdSolicitud;

                //if (primeraOT > 0)
                //{
                //    // Obtener la información de la salida para las dimensiones
                //    var paramSalida = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                //    {
                //        { "P_ID_SOLICITUD", (primeraOT, ParameterDirection.Input, HanaDbType.NVarChar) }
                //    };
                //    var resultSalida = Logic.GlobalCommands.ExecuteProcedureHanaAuto(Logic.AD.GCSGetLastMovimientoSalida, paramSalida);

                //    if (!resultSalida.JsonResult.ToString().Contains("ERROR") && resultSalida.JsonResult.ToString() != "[]")
                //    {
                //        //var salidas = JsonConvert.DeserializeObject<List<Dictionary<string, object>>>(
                //        //    resultSalida.JsonResult.ToString().Replace("[", "").Replace("]", ""));

                //        dynamic salidas = JsonConvert.DeserializeObject(resultSalida.JsonResult);
                //        //int idSol = result[0].IdSol;

                //        if (salidas.Count > 0)
                //        {

                //        }
                //    }
                //}

                // ✅ Actualizar estatus de cada artículo a "Devuelto"
                foreach (var articulo in payload.Articulos)
                {

                    var parametros = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                    {
                        { "P_ID_SOLICITUD", (articulo.IdSolicitud, ParameterDirection.Input, HanaDbType.Integer) },
                        { "P_TIPO", ("DEVOLUCION", ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_SOLICITANTE", (payload.DataMovimiento.Solicitante, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_NUM_EMPLEADO", (payload.DataMovimiento.NumEmpleado, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_AREA", (payload.DataMovimiento.Area, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_DOCENTRY", (data.DocEntry, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_ENTREGA", (payload.DataMovimiento.Entrega, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_RECIBE", (payload.DataMovimiento.Recibe, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_DEPT", (articulo.Departamento, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_PROCESO", (articulo.Proceso, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_GASTOS", (articulo.Gastos, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_CEDIS", (articulo.Cedis, ParameterDirection.Input, HanaDbType.NVarChar) },
                        { "P_CANTIDAD_REAL",     (articulo.CantidadDevolver, ParameterDirection.Input, HanaDbType.Decimal) },
                        { "P_ESTATUS",(1, ParameterDirection.Input, HanaDbType.Integer) },
                        { "P_COMENTARIOS",(payload.DataMovimiento.Comentarios, ParameterDirection.Input, HanaDbType.NVarChar) }
                    };

                    var resultInsert = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                        Logic.AD.GCInsertarMovimientoAlm, parametros
                    );

                    if (resultInsert.JsonResult.Contains("Error") || resultInsert.JsonResult.Contains("ERROR"))
                    {
                        log.Info($"🚀 ═══════════════════════════════════════════════════");
                        log.Info($"🚀 Error CrearDevoluciónMercancia — OT: {payload.Referencia}");
                        log.Info($"🚀 ═══════════════════════════════════════════════════");

                        log.Error($"❌ Se registró la devolución de mercancía generada en sap con folio: {data.DocNum} ,pero no fue posible registrar el movimiento en almacén, " + resultInsert.JsonResult);

                        erroresDevolucion.Add(articulo.Codigo);
                    }

                    //var paramUpdate = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                    //{
                    //    { "P_ID_SOLICITUD", (articulo.IdSolicitud, ParameterDirection.Input, HanaDbType.Integer) },
                    //    { "P_ESTATUS", ("Devuelto", ParameterDirection.Input, HanaDbType.NVarChar) },
                    //};

                    //var resultUpdate = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    //    Logic.AD.GCUpdateEstatusSolicitud, paramUpdate
                    //);

                    //if (resultUpdate.JsonResult.Contains("Error") || resultUpdate.JsonResult.Contains("ERROR"))
                    //{
                    //    log.Info($"🚀 ═══════════════════════════════════════════════════");
                    //    log.Info($"🚀 Error CrearDevoluciónMercancia — OT: {payload.Referencia}");
                    //    log.Info($"🚀 ═══════════════════════════════════════════════════");

                    //    log.Error($"❌ Se registró la devolución de mercancía generada en sap con folio: {data.DocNum} ,pero no fue posible actualizar la solicitud de refacción, " + resultUpdate.JsonResult);
                    //}
                }

                //NOTIFICAR EN LA WEB SOBRE ACTUALIZACIONES (SIGNAL R)
                string rolQueCambio = Request.Headers["X-Rol-Usuario"] ?? "Desconocido";
                var context = GlobalHost.ConnectionManager.GetHubContext<MantenimientoHub>();
                if (payload.OrdenTrabajo.Contains("MP"))
                    context.Clients.All.actualizarTablaMantenimientosPreventivos(rolQueCambio);
                else
                    context.Clients.All.actualizarTablaMantenimientosCorrectivos(rolQueCambio);

                // ✅ Todo OK
                if (erroresDevolucion.Count > 0)
                {
                    jsonResponse.Status = "WARNING";
                    jsonResponse.Message =
                        $"La devolución {data.DocNum} SÍ se generó en SAP, pero NO se pudo registrar en la plataforma " +
                        $"(artículo(s): {string.Join(", ", erroresDevolucion)}). " +
                        "No vuelva a devolver estos artículos: avise a sistemas para conciliar el movimiento.";
                    jsonResponse.Data = JsonConvert.SerializeObject(data);
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                jsonResponse.Status = "OK";
                jsonResponse.Message = "Devolución de mercancía generada correctamente en SAP.";
                jsonResponse.Data = JsonConvert.SerializeObject(data);

                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                string MethodName = MethodBase.GetCurrentMethod().Name;
                string ControllerName = this.ControllerContext.RouteData.Values["controller"].ToString();
                log.Error($"Error en {ControllerName}.{MethodName}: {ex.Message}");
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "Error al procesar la devolución de mercancía: " + ex.Message;
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
        }

        public JsonResult GetOrdenCompraFilter(string ParamB)
        {
            //ParamB es DocNum
            var jsonResponse = new GlobalCommands.JsonResponseMtto();

            try
            {
                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_DocNumFilter",(string.IsNullOrEmpty(ParamB) ? (object)null : ParamB, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCSGetOCByDocNum,
                    parameters
                );


                var resultError = resultHana.JsonResult.Contains("ERROR");

                jsonResponse.Status = resultError ? "ERROR" : "OK";
                jsonResponse.Message = resultError
                    ? "No fue posible obtener el detalle de las ordenes de compra"
                    : $"Detalle de ordenes compra obtenidas correctamente";
                jsonResponse.Data = resultHana.JsonResult;

                return Json(jsonResponse, JsonRequestBehavior.AllowGet);

            }
            catch (Exception ex)
            {
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "No fue posible obtener el detalle de ordnes compra: " + ex.Message;
                jsonResponse.Data = string.Empty;
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
        }

        public JsonResult GetOrdenDetalleOC(string DocEntry)
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();

            try
            {
                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_DocEntry",(string.IsNullOrEmpty(DocEntry) ? (object)null : DocEntry, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCSGetDetalleOC,
                    parameters
                );


                var resultError = resultHana.JsonResult.Contains("ERROR");

                jsonResponse.Status = resultError ? "ERROR" : "OK";
                jsonResponse.Message = resultError
                    ? "No fue posible obtener el detalle de la orden de compra"
                    : $"Detalle de orden compra obtenida correctamente";
                jsonResponse.Data = resultHana.JsonResult;

                return Json(jsonResponse, JsonRequestBehavior.AllowGet);

            }
            catch (Exception ex)
            {
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "No fue posible obtener el detalle de ordnes compra: " + ex.Message;
                jsonResponse.Data = string.Empty;
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
        }

        public JsonResult GetLastDocEntrySM()
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();

            try
            {
                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                { };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCSGetLastSalidaInventario,
                    parameters
                );


                var resultError = resultHana.JsonResult.Contains("ERROR");

                jsonResponse.Status = resultError ? "ERROR" : "OK";
                jsonResponse.Message = resultError
                    ? "No fue posible obtener el ultimo docentry"
                    : $"Ultimo DocEntry de salida de mercancia obtenido correctamente";
                jsonResponse.Data = resultHana.JsonResult;

                return Json(jsonResponse, JsonRequestBehavior.AllowGet);

            }
            catch (Exception ex)
            {
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "No fue posible obtener el detalle de la salida mercancia: " + ex.Message;
                jsonResponse.Data = string.Empty;
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
        }

        public JsonResult GetDepSucursalUser(string email)
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();

            try
            {

                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_EMAIL",(string.IsNullOrEmpty(email) ? (object)null : email, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCSGetDepartamentSucursalUser,
                    parameters
                );


                var resultError = resultHana.JsonResult.Contains("ERROR");

                jsonResponse.Status = resultError ? "ERROR" : "OK";
                jsonResponse.Message = resultError
                    ? "No fue posible obtener l departamento y sucursal"
                    : $"Departamento y sucursal obtenida corretamente";
                jsonResponse.Data = resultHana.JsonResult;

                return Json(jsonResponse, JsonRequestBehavior.AllowGet);

            }
            catch (Exception ex)
            {
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "No fue posible obtener el departamento y sucursal: " + ex.Message;
                jsonResponse.Data = string.Empty;
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
        }

        public JsonResult GetMovimientoSalida(string idSol)
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();

            try
            {

                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_ID_SOLICITUD",(string.IsNullOrEmpty(idSol) ? (object)null : idSol, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCSGetLastMovimientoSalida,
                    parameters
                );


                var resultError = resultHana.JsonResult.Contains("ERROR");

                jsonResponse.Status = resultError ? "ERROR" : "OK";
                jsonResponse.Message = resultError
                    ? "No fue posible obtenerla informacion de la salida"
                    : $"Informacion de salida obtenida correctamente";
                jsonResponse.Data = resultHana.JsonResult;

                return Json(jsonResponse, JsonRequestBehavior.AllowGet);

            }
            catch (Exception ex)
            {
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "No fue posible obtener informacion de salida: " + ex.Message;
                jsonResponse.Data = string.Empty;
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
        }

        [HttpPost]
        public JsonResult GuardarRechazoDevolucion()
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();

            try
            {
                // Datos de texto
                string motivo = Request.Form["Motivo"];
                string comentario = Request.Form["Comentario"];
                string idsSeleccionadosJson = Request.Form["IdsSeleccionados"];

                // ✅ NUEVO: Deserializar array de IDs
                List<int> idsSeleccionados = new List<int>();
                if (!string.IsNullOrEmpty(idsSeleccionadosJson))
                {
                    try
                    {
                        idsSeleccionados = JsonConvert.DeserializeObject<List<int>>(idsSeleccionadosJson);
                    }
                    catch (Exception ex)
                    {
                        jsonResponse.Status = "ERROR";
                        jsonResponse.Message = "Error al procesar los IDs seleccionados: " + ex.Message;
                        return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                    }
                }

                if (idsSeleccionados == null || idsSeleccionados.Count == 0)
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "No se seleccionaron solicitudes para rechazar.";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                // ✅ NUEVO: Procesar cada ID
                var rechazosCreados = new List<int>();
                var erroresGuardado = new List<string>();

                foreach (int idSalida in idsSeleccionados)
                {
                    try
                    {
                        var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                        {
                            { "P_ID_SALIDA", (idSalida, ParameterDirection.Input, HanaDbType.Integer) },
                            { "P_MOTIVO", (motivo, ParameterDirection.Input, HanaDbType.NVarChar) },
                            { "P_COMENTARIOS", (comentario, ParameterDirection.Input, HanaDbType.NVarChar) }
                        };

                        var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                            Logic.AD.GCInsertRechazoDev,
                            parameters
                        );

                        log.Info($"Resultado insert para ID {idSalida}: {resultHana.JsonResult}");

                        if (resultHana.JsonResult.Contains("ERROR") || resultHana.JsonResult.Contains("Error"))
                        {
                            erroresGuardado.Add($"ID {idSalida}: {resultHana.JsonResult}");
                            continue;
                        }

                        // ✅ NUEVO: Extraer ID del rechazo desde la respuesta
                        dynamic result = JsonConvert.DeserializeObject(resultHana.JsonResult);
                        int ID_RECHAZO = result[0].ID_RECHAZO;
                        rechazosCreados.Add(ID_RECHAZO);

                        // ── Paso 2: Crear carpeta con ese ID ──
                        string rutaBase = Server.MapPath("~/Rechazos");
                        string rutaCarpeta = Path.Combine(rutaBase, $"Rech_{ID_RECHAZO}");

                        if (!Directory.Exists(rutaCarpeta))
                            Directory.CreateDirectory(rutaCarpeta);

                        // ── Paso 3: Guardar imágenes dentro de la carpeta ──
                        var imagenesGuardadas = new List<string>();

                        for (int i = 0; i < Request.Files.Count; i++)
                        {
                            var archivo = Request.Files[i];
                            if (archivo == null || archivo.ContentLength == 0) continue;

                            // Validar archivo
                            string extension = Path.GetExtension(archivo.FileName).ToLower();
                            List<string> allowedExtensions = new List<string> { ".jpg", ".jpeg", ".png", ".gif", ".webp" };
                            int maxFileSize = 5 * 1024 * 1024; // 5MB

                            if (!allowedExtensions.Contains(extension))
                            {
                                jsonResponse.Status = "ERROR";
                                jsonResponse.Message = $"Archivo no válido: {archivo.FileName}. Extensiones permitidas: {string.Join(", ", allowedExtensions)}";
                                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                            }

                            if (archivo.ContentLength > maxFileSize)
                            {
                                jsonResponse.Status = "ERROR";
                                jsonResponse.Message = $"Archivo {archivo.FileName} es demasiado grande. Tamaño máximo: 5MB.";
                                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                            }

                            // Sanitizar nombre y hacerlo único para evitar sobreescrituras
                            string nombreArchivo = $"img_{i + 1}_{DateTime.Now.Ticks}{extension}";
                            string rutaArchivo = Path.Combine(rutaCarpeta, nombreArchivo);

                            archivo.SaveAs(rutaArchivo);
                            imagenesGuardadas.Add(nombreArchivo);
                        }

                        log.Info($"Imágenes guardadas para rechazo ID {ID_RECHAZO}: {string.Join(", ", imagenesGuardadas)}");
                    }
                    catch (Exception exInner)
                    {
                        erroresGuardado.Add($"ID {idSalida}: Excepción - {exInner.Message}");
                        log.Error($"Error al procesar rechazo para ID {idSalida}: {exInner.Message}");
                        continue;
                    }
                }

                // ✅ NUEVO: Respuesta consolidada
                if (rechazosCreados.Count == 0)
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "No fue posible guardar la información del rechazo para ningún registro.";
                    jsonResponse.Data = string.Join(" | ", erroresGuardado);
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                if (erroresGuardado.Count > 0)
                {
                    jsonResponse.Status = "PARCIAL";
                    jsonResponse.Message = $"{rechazosCreados.Count} rechazo(s) guardado(s) exitosamente. {erroresGuardado.Count} con error.";
                    jsonResponse.Data = JsonConvert.SerializeObject(new
                    {
                        Guardados = rechazosCreados,
                        Errores = erroresGuardado
                    });
                }
                else
                {
                    jsonResponse.Status = "OK";
                    jsonResponse.Message = $"{rechazosCreados.Count} rechazo(s) guardado(s) exitosamente.";
                    jsonResponse.Data = JsonConvert.SerializeObject(new { Guardados = rechazosCreados });
                }

                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "No fue posible guardar la información del rechazo: " + ex.Message;
                jsonResponse.Data = string.Empty;
                log.Error($"Error general en GuardarRechazoDevolucion: {ex.Message}");

                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
        }

        [HttpGet]
        public JsonResult GetArticulosPorOrdenTrabajo(string ordenTrabajo, int? planta, string Estatus)
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();

            try
            {
                if (string.IsNullOrEmpty(ordenTrabajo))
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "La orden de trabajo es requerida.";
                    jsonResponse.Data = "[]";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }


                string codPlanta = planta == 1 ? ConfigurationManager.AppSettings["AlmacenP1"] : ConfigurationManager.AppSettings["AlmacenP2"];

                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_FILTRO_ORDEN", (ordenTrabajo, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_FILTRO_ESTATUS", (Estatus != null ? Estatus : null, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCGetArticulosPorOrdenTrabajo,
                    parameters
                );

                if (resultHana.JsonResult.Contains("ERROR"))
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "No fue posible obtener los artículos de la solicitud.";
                    jsonResponse.Data = "[]";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                List<ArticuloSolicitudRefaccion> articulos = new List<ArticuloSolicitudRefaccion>();
                if (!string.IsNullOrEmpty(resultHana.JsonResult) && resultHana.JsonResult != "[]")
                {
                    articulos = JsonConvert.DeserializeObject<List<ArticuloSolicitudRefaccion>>(resultHana.JsonResult);
                }

                jsonResponse.Status = "OK";
                jsonResponse.Message = $"Se obtuvierón {articulos.Count} artículo(s).";
                jsonResponse.Data = JsonConvert.SerializeObject(articulos);

                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "Error al obtener los artículos: " + ex.Message;
                jsonResponse.Data = "[]";
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
        }

        [HttpGet]
        public JsonResult GetEmpleadosAlmacenPorRol(int planta, string rol, string codigoEmpleado)
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();
            try
            {
                if (string.IsNullOrEmpty(rol))
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "El rol es requerido.";
                    jsonResponse.Data = "[]";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_PLANTA", (planta, ParameterDirection.Input, HanaDbType.Integer)  },
                    { "P_ROL",    (rol,    ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CODIGO_EMPLEADO", (codigoEmpleado,    ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCGetEmpleadosAlmacenPorRol,
                    parameters
                );

                if (resultHana.JsonResult.Contains("ERROR"))
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "No fue posible obtener los empleados.";
                    jsonResponse.Data = "[]";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                List<EmpleadoRol> empleados = new List<EmpleadoRol>();
                if (!string.IsNullOrEmpty(resultHana.JsonResult) && resultHana.JsonResult != "[]")
                {
                    empleados = JsonConvert.DeserializeObject<List<EmpleadoRol>>(resultHana.JsonResult);
                }

                jsonResponse.Status = "OK";
                jsonResponse.Message = $"Se obtuvieron {empleados.Count} empleado(s).";
                jsonResponse.Data = JsonConvert.SerializeObject(empleados);
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "Error al obtener los empleados: " + ex.Message;
                jsonResponse.Data = "[]";
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
        }


        [HttpPost]
        public JsonResult GetReporteStock()
        {
            try
            {
                string draw = Request.Form["draw"];
                int NroPeticion = Convert.ToInt32(!string.IsNullOrEmpty(draw) ? draw : "0");

                string lenght = Request.Form["length"];
                int CantidadRegistros = Convert.ToInt32(!string.IsNullOrEmpty(lenght) ? lenght : "10");

                string start = Request.Form["start"];
                int OmitirRegistros = Convert.ToInt32(!string.IsNullOrEmpty(start) ? start : "0");

                string FiltroPlanta = Request.Form["FiltroPlanta"];
                string FiltroCodigoArticulo = Request.Form["FiltroCodigoArticulo"];
                string FiltroNombreArticulo = Request.Form["FiltroNombreArticulo"];

                string almacen = string.Empty;
                if (FiltroPlanta == "1")
                    almacen = "COR040";
                else if (FiltroPlanta == "2")
                    almacen = "P2040";
                else
                    almacen = "COR040";

                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_WHSCODE", (almacen, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_ITEMCODE", (string.IsNullOrEmpty(FiltroCodigoArticulo) ? (object)null : FiltroCodigoArticulo, ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_ITEMNAME", (string.IsNullOrEmpty(FiltroNombreArticulo) ? (object)null : FiltroNombreArticulo, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCConsultaStockAlmacen,
                    parameters
                );

                List<ReporteStock> datos = new List<ReporteStock>();

                if (!string.IsNullOrEmpty(resultHana.JsonResult) && resultHana.JsonResult != "[]")
                {
                    datos = JsonConvert.DeserializeObject<List<ReporteStock>>(resultHana.JsonResult);
                }

                int totalRegistros = datos.Count;
                var datosPaginados = datos.Skip(OmitirRegistros).Take(CantidadRegistros).ToList();

                var resultado = Json(new
                {
                    draw = NroPeticion,
                    recordsTotal = totalRegistros,
                    recordsFiltered = totalRegistros,
                    data = datosPaginados
                }, JsonRequestBehavior.AllowGet);

                resultado.MaxJsonLength = 2147483644;
                return resultado;
            }
            catch (Exception ex)
            {
                string MethodName = MethodBase.GetCurrentMethod().Name;
                string ControllerName = this.ControllerContext.RouteData.Values["controller"].ToString();
                string msg = $"No es posible obtener el reporte de stock en {MethodName} de {ControllerName}. Error: ";

                return Json(new
                {
                    draw = 0,
                    recordsTotal = 0,
                    recordsFiltered = 0,
                    data = new List<object>(),
                    error = msg + ex.Message
                }, JsonRequestBehavior.AllowGet);
            }
        }


        [HttpGet]
        public JsonResult GetSalidasPorOrdenTrabajo(string ordenTrabajo)
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();

            try
            {
                if (string.IsNullOrEmpty(ordenTrabajo))
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "La orden de trabajo es requerida.";
                    jsonResponse.Data = "[]";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_ORDEN_TRABAJO", (ordenTrabajo, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCGetSalidasPorOrdenTrabajo,
                    parameters
                );

                if (resultHana.JsonResult.Contains("ERROR"))
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "No fue posible obtener los artículos de la solicitud.";
                    jsonResponse.Data = "[]";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }


                jsonResponse.Status = "OK";
                jsonResponse.Message = $"Información obtenida correctamente";
                jsonResponse.Data = resultHana.JsonResult;

                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "Error al obtener los artículos: " + ex.Message;
                jsonResponse.Data = "[]";
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
        }

        [HttpGet]
        public JsonResult GetDevolucionesPorOrdenTrabajo(string ordenTrabajo)
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();

            try
            {
                if (string.IsNullOrEmpty(ordenTrabajo))
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "La orden de trabajo es requerida.";
                    jsonResponse.Data = "[]";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_ORDEN_TRABAJO", (ordenTrabajo, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCGetDevolucionesPorOrdenTrabajo,
                    parameters
                );

                if (resultHana.JsonResult.Contains("ERROR"))
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "No fue posible obtener las devoluciones de la solicitud.";
                    jsonResponse.Data = "[]";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }


                jsonResponse.Status = "OK";
                jsonResponse.Message = $"Información obtenida correctamente";
                jsonResponse.Data = resultHana.JsonResult;

                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "Error al obtener las devoluciones de la solicitud: " + ex.Message;
                jsonResponse.Data = "[]";
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
        }


        [HttpGet]
        public JsonResult GetDevoPorOrdenTrabajo(string ordenTrabajo)
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();

            try
            {
                if (string.IsNullOrEmpty(ordenTrabajo))
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "La orden de trabajo es requerida.";
                    jsonResponse.Data = "[]";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }

                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_ORDEN_TRABAJO", (ordenTrabajo, ParameterDirection.Input, HanaDbType.NVarChar) }
                };

                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCGetDevoPorOrdenTrabajo,
                    parameters
                );

                if (resultHana.JsonResult.Contains("ERROR"))
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "No fue posible obtener los artículos de la solicitud.";
                    jsonResponse.Data = "[]";
                    return Json(jsonResponse, JsonRequestBehavior.AllowGet);
                }


                jsonResponse.Status = "OK";
                jsonResponse.Message = $"Información obtenida correctamente";
                jsonResponse.Data = resultHana.JsonResult;

                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "Error al obtener los artículos: " + ex.Message;
                jsonResponse.Data = "[]";
                return Json(jsonResponse, JsonRequestBehavior.AllowGet);
            }
        }

        [HttpGet]
        public JsonResult ObtenerFacturasPTM(string oc)
        {
            var response = new GlobalCommands.JsonResponseMtto();

            try
            {
                var resultado = new LogicaOCFacturacion().ObtenerFacturasPorOC(oc);

                response.Status = "OK";
                response.Message = "Consulta exitosa";
                response.Data = JsonConvert.SerializeObject(resultado);
            }
            catch (Exception ex)
            {
                response.Status = "ERROR";
                response.Message = ex.Message;
                response.Data = "";
            }

            return Json(response, JsonRequestBehavior.AllowGet);

        }


        /// <summary>
        /// Avisa a los demás roles por SignalR que cambió una refacción de OT.
        /// Best-effort: si el hub no responde se registra en el log y se sigue,
        /// para que un cambio ya guardado en la base no se reporte como error.
        /// </summary>
        private void NotificarCambiosRefacciones(string rolOrigen)
        {
            try
            {
                var context = GlobalHost.ConnectionManager.GetHubContext<MantenimientoHub>();
                string rol = string.IsNullOrEmpty(rolOrigen) ? "Desconocido" : rolOrigen;
                context.Clients.All.actualizarTablaMantenimientosPreventivos(rol);
                context.Clients.All.actualizarTablaMantenimientosCorrectivos(rol);
            }
            catch (Exception ex)
            {
                log.Warn("No se pudo notificar por SignalR el cambio de refacciones de OT: " + ex.Message);
            }
        }

        [HttpPost]
        public JsonResult AutorizarRefaccion(int idSolicitud, bool aceptadaMantenimiento)
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();
            try
            {
                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
                {
                    { "P_IDSOLICITUD",            (idSolicitud,            ParameterDirection.Input, HanaDbType.Integer)  },
                    { "P_ORDENTRABAJO",           (null,           ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_REFACCIONSOLICITADA",    (null,                     ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_CANTIDAD",               (null,                      ParameterDirection.Input, HanaDbType.Integer)  },
                    { "P_ESTATUS",                (null,                     ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_USUARIOATIENDE",         (null,                     ParameterDirection.Input, HanaDbType.NVarChar) },
                    { "P_ACEPTADAMANTENIMIENTO",  (aceptadaMantenimiento,  ParameterDirection.Input, HanaDbType.Boolean)  }
                };

                var result = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCActualizaSolicitudRefaccion,
                    parameters
                );

                if (result.JsonResult.Contains("ERROR") || result.JsonResult.Contains("Error"))
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "Error al autorizar la refacción.";
                    jsonResponse.Data = string.Empty;
                    return Json(jsonResponse);
                }

                // Notificar en tiempo real (SignalR). Best-effort: si el hub falla
                // NO debe convertir una autorizacion que ya se grabo en error.
                NotificarCambiosRefacciones(Request.Headers["X-Rol-Usuario"]);

                jsonResponse.Status = "OK";
                jsonResponse.Message = aceptadaMantenimiento
                    ? "Refacción autorizada correctamente."
                    : "Refacción rechazada correctamente.";
                jsonResponse.Data = result.JsonResult;
                return Json(jsonResponse);
            }
            catch (Exception ex)
            {
                string methodName = MethodBase.GetCurrentMethod().Name;
                string controllerName = this.ControllerContext.RouteData.Values["controller"].ToString();
                log.Error($"Error en {controllerName}.{methodName}: {ex.Message}");
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "Error al procesar la autorización: " + ex.Message;
                return Json(jsonResponse);
            }
        }

        [HttpPost]
        public JsonResult ActualizarSolicitudRefaccion(int idSolicitud, string Usuario, int IdOrdenTrabajo, string TipoMantenimiento)
        {
            var jsonResponse = new GlobalCommands.JsonResponseMtto();
            try
            {
                var parameters = new Dictionary<string, (object value, ParameterDirection direction, HanaDbType type)>
            {
                { "P_IDSOLICITUD",            (idSolicitud,            ParameterDirection.Input, HanaDbType.Integer)  },
                { "P_ORDENTRABAJO",           (null,           ParameterDirection.Input, HanaDbType.NVarChar) },
                { "P_REFACCIONSOLICITADA",    (null,                     ParameterDirection.Input, HanaDbType.NVarChar) },
                { "P_CANTIDAD",               (null,                      ParameterDirection.Input, HanaDbType.Integer)  },
                { "P_ESTATUS",                ("Cerrada",                     ParameterDirection.Input, HanaDbType.NVarChar) },
                { "P_USUARIOATIENDE",         (Usuario,                     ParameterDirection.Input, HanaDbType.NVarChar) },
                { "P_ACEPTADAMANTENIMIENTO",  (null,  ParameterDirection.Input, HanaDbType.Boolean)  }
            };

                var result = Logic.GlobalCommands.ExecuteProcedureHanaAuto(
                    Logic.AD.GCActualizaSolicitudRefaccion,
                    parameters
                );

                if (result.JsonResult.Contains("ERROR") || result.JsonResult.Contains("Error"))
                {
                    jsonResponse.Status = "ERROR";
                    jsonResponse.Message = "Error al actualizar la solicitud de la refacción.";
                    jsonResponse.Data = string.Empty;
                    return Json(jsonResponse);
                }

                switch (TipoMantenimiento)
                {

                    case "Preventivo":
                        //Marcar la orden de trabajo como liberada
                        var parametrosFinOT = new
                        {
                            P_ID_MANTENIMIENTO = IdOrdenTrabajo,
                            P_ORDENTRABAJO = string.Empty,
                            P_ESTATUS = 2,
                            P_USUARIOACTUALIZA = Usuario
                        };

                        var allparameters = Logic.GlobalCommands.ConvertToHanaParameters(parametrosFinOT, false, null);
                        var ActualizaOT = Logic.GlobalCommands.ExecuteProcedureHanaAuto(Logic.AD._datosPreventivos.GCActualizaMP, allparameters);

                        //NOTIFICAR EN LA WEB SOBRE ACTUALIZACIONES (SIGNAL R)
                        string rolQueCambio = Request.Headers["X-Rol-Usuario"] ?? "Desconocido";
                        var context = GlobalHost.ConnectionManager.GetHubContext<MantenimientoHub>();
                        context.Clients.All.actualizarTablaMantenimientosPreventivos(rolQueCambio);
                        break;

                    case "Correctivo":
                        //Marcar la orden de trabajo como liberada
                        var parametrosFinOTMC = new
                        {
                            P_ID_MANTENIMIENTO = IdOrdenTrabajo,
                            P_ESTATUS = 2,
                            P_USUARIOACTUALIZA = Usuario
                        };

                        var allparametersMC = Logic.GlobalCommands.ConvertToHanaParameters(parametrosFinOTMC, false, null);
                        var ActualizaOTMC = Logic.GlobalCommands.ExecuteProcedureHanaAuto(Logic.AD._datosCorrectivos.GCActualizaMC, allparametersMC);

                        //NOTIFICAR EN LA WEB SOBRE ACTUALIZACIONES (SIGNAL R)
                        string rolQueCambioMC = Request.Headers["X-Rol-Usuario"] ?? "Desconocido";
                        var contextMC = GlobalHost.ConnectionManager.GetHubContext<MantenimientoHub>();
                        contextMC.Clients.All.actualizarTablaMantenimientosCorrectivos(rolQueCambioMC);
                        break;
                }

                jsonResponse.Status = "OK";
                jsonResponse.Message = "Solicitud de refacción cerrada correctamente.";
                jsonResponse.Data = result.JsonResult;
                return Json(jsonResponse);
            }
            catch (Exception ex)
            {
                string methodName = MethodBase.GetCurrentMethod().Name;
                string controllerName = this.ControllerContext.RouteData.Values["controller"].ToString();
                log.Error($"Error en {controllerName}.{methodName}: {ex.Message}");
                jsonResponse.Status = "ERROR";
                jsonResponse.Message = "Error al procesar la autorización: " + ex.Message;
                return Json(jsonResponse);
            }
        }

        #endregion
    }
}