using System;
using System.Web.Mvc;
using System.Configuration;

namespace MantenimientosPTM.Controllers
{
    public class LoginController : Controller
    {
        readonly LogicaEquipos Logic = new LogicaEquipos();

        public ActionResult Login()
        {
            // El sello del Login se deriva de la base configurada en el Web.config
            // (PTM_2022_FINAL => produccion; TEST/DBADMIN => pruebas).
            ViewBag.EsProduccion = GlobalCommands.EsAmbienteProduccion();
            return View();
        }
        public ActionResult Ended()
        {
            return View();
        }

        /// <summary>
        /// Ping ligero para que el front detecte cuando el sitio salió de mantenimiento
        /// (app_offline). Mientras esta activo, ASP.NET responde el HTML de mantenimiento
        /// y el front lo interpreta como "todavia no".
        /// </summary>
        [HttpGet]
        public JsonResult Ping()
        {
            return Json(new
            {
                Status = "OK",
                Fecha = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
            }, JsonRequestBehavior.AllowGet);
        }

        [HttpGet]
        public JsonResult ObtenerFechaVencimiento()
        {
            try
            {
                string fechaVencimientoConfig = ConfigurationManager.AppSettings["FechaVencimiento"];

                if (string.IsNullOrEmpty(fechaVencimientoConfig))
                {
                    return Json(new { Status = "ERROR", Message = "Configuración de fecha no disponible", FechaVencimiento = "", Vencido = false }, JsonRequestBehavior.AllowGet);
                }

                if (!DateTime.TryParse(fechaVencimientoConfig, out DateTime fechaVencimiento))
                {
                    return Json(new { Status = "ERROR", Message = "Formato de fecha inválido", FechaVencimiento = "", Vencido = false }, JsonRequestBehavior.AllowGet);
                }

                DateTime hoy = DateTime.Now;
                bool vencido = hoy > fechaVencimiento;

                return Json(new
                {
                    Status = "OK",
                    FechaVencimiento = fechaVencimiento.ToString("dd/MM/yyyy"),
                    Vencido = vencido,
                    Message = vencido ? "El acceso al sistema ha vencido" : "Sistema vigente"
                }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { Status = "ERROR", Message = "Error al obtener fecha de vencimiento: " + ex.Message, FechaVencimiento = "", Vencido = false }, JsonRequestBehavior.AllowGet);
            }
        }

        [HttpGet]
        public JsonResult ValidaUsuario()
        {
            GlobalCommands.JsonResponseMtto jsonResponse;
            AccesoDatosEquipos.Credenciales RequestData;

            try
            {
                string Usuario = Request.Headers["Usuario"];
                string Password = Request.Headers["Password"];
                RequestData = new AccesoDatosEquipos.Credenciales() { Email = Usuario, Pass = Password };

                // Convertir modelo a parámetros HANA
                var parameters = Logic.GlobalCommands.ConvertToHanaParameters(RequestData, false, null);
                var resultHana = Logic.GlobalCommands.ExecuteProcedureHanaAuto(Logic.AD.GCLogin, parameters);
                if (resultHana.JsonResult == "[]")
                {
                    jsonResponse = new GlobalCommands.JsonResponseMtto()
                    {

                        Status = "NO",
                        Message = "No fue posible iniciar sesión, valida tus credenciales.",
                        Data = string.Empty
                    };
                }
                else if (resultHana.JsonResult.Contains("Error"))
                {
                    jsonResponse = new GlobalCommands.JsonResponseMtto()
                    {
                        Status = "ERROR",
                        Message = "No fue posible iniciar sesión: " + resultHana.JsonResult,
                        Data = string.Empty
                    };
                }
                else
                {
                    jsonResponse = new GlobalCommands.JsonResponseMtto()
                    {

                        Status = "OK",
                        Message = "Credenciales validadas correctamente",
                        Data = resultHana.JsonResult
                    };
                }


                return Json(jsonResponse, JsonRequestBehavior.AllowGet);

            }
            catch (Exception ex)
            {
                jsonResponse = new GlobalCommands.JsonResponseMtto()
                {

                    Status = "ERROR",
                    Message = "No fue posible iniciar sesión: " + ex.ToString(),
                    Data = string.Empty
                };

                return Json(jsonResponse);
            }
        }
    }
}