using Newtonsoft.Json;
using Sap.Data.Hana;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using static MantenimientosPTM.AccesoDatosMetricas;

namespace MantenimientosPTM
{
    public class LogicaMetricas
    {
        #region variables
        public AccesoDatosMetricas AD = new AccesoDatosMetricas();
        public LoginServiceLayer LoginService = new LoginServiceLayer();
        public GlobalCommands GlobalCommands = new GlobalCommands();
        #endregion

        #region constructor
        public LogicaMetricas() //se ejecuta al instanciar la clase
        {
            try
            {
                Console.WriteLine("LogicaMetricas inicializado correctamente");
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
            }
        }

        public MetricasOEEDto ConsolidarMetricas(IEnumerable<MetricasOEEDto> procesos)
        {
            var l = procesos.Where(x => x != null).ToList();

            var r = new MetricasOEEDto
            {
                TOTAL_HORAS = l.Sum(x => x.TOTAL_HORAS),
                TOTAL_DISPONIBLE = l.Sum(x => x.TOTAL_DISPONIBLE),
                TOTAL_PRODUCTIVO = l.Sum(x => x.TOTAL_PRODUCTIVO),
                TOTAL_FILAS = l.Sum(x => x.TOTAL_FILAS),
                CAP_DISPONIBLE = l.Sum(x => x.CAP_DISPONIBLE),
                CAP_PRODUCTIVA = l.Sum(x => x.CAP_PRODUCTIVA),
                KG_BRUTOS = l.Sum(x => x.KG_BRUTOS),
                KG_NETOS = l.Sum(x => x.KG_NETOS),
                TIEMPO_REPARACION_TOTAL_HRS = l.Sum(x => x.TIEMPO_REPARACION_TOTAL_HRS),
                TOTAL_OTMC = l.Sum(x => x.TOTAL_OTMC),
                TOTAL_PAROS_MANUALES = l.Sum(x => x.TOTAL_PAROS_MANUALES),
                TOTAL_PARADAS = l.Sum(x => x.TOTAL_PARADAS),
                TOTAL_PM_PROGRAMADOS = l.Sum(x => x.TOTAL_PM_PROGRAMADOS),
                TOTAL_PM_CERRADOS = l.Sum(x => x.TOTAL_PM_CERRADOS)
            };

            r.TIEMPO_MUERTO = r.TOTAL_HORAS - r.TOTAL_PRODUCTIVO;

            // OEE (disponibilidad/rendimiento/calidad/oee) y MTTR/MTBF/DT salen del
            // MISMO helper que usa el reporte por linea y mes, para no tener la
            // formula duplicada. Las formulas son las de los SP del dashboard:
            //   MTTR = horas de paro / n de paradas
            //   MTBF = (tiempo disponible - horas de paro) / n de paradas
            //   DT   = MTBF / (MTBF + MTTR) * 100   (sin paradas -> 100)
            //   Disp = CAP_PRODUCTIVA / CAP_DISPONIBLE, Rend = KG_BRUTOS / CAP_PRODUCTIVA,
            //   Cal  = KG_NETOS / KG_BRUTOS, OEE = KG_NETOS / CAP_DISPONIBLE
            var kpis = CalcularKpis(new MetricasBasesKpi
            {
                HorasProgramadas = r.TOTAL_HORAS,
                TiempoDisponible = r.TOTAL_DISPONIBLE,
                TiempoProductivo = r.TOTAL_PRODUCTIVO,
                HorasParo = r.TIEMPO_REPARACION_TOTAL_HRS,
                NumParadas = r.TOTAL_PARADAS,
                CapDisponible = r.CAP_DISPONIBLE,
                CapProductiva = r.CAP_PRODUCTIVA,
                KgNetos = r.KG_NETOS,
                KgBrutos = r.KG_BRUTOS
            });

            r.DISPONIBILIDAD = kpis.Disponibilidad;
            r.RENDIMIENTO = kpis.Rendimiento;
            r.CALIDAD = kpis.Calidad;
            r.OEE = kpis.OEE;
            r.MTTR_HRS = kpis.MTTR;
            r.MTBF_HRS = kpis.MTBF;
            r.DT_PORCENTAJE = kpis.DT;

            r.PORCENTAJE_CUMPLIMIENTO_PM = r.TOTAL_PM_PROGRAMADOS > 0
                ? (double)r.TOTAL_PM_CERRADOS / r.TOTAL_PM_PROGRAMADOS * 100
                : 0;

            return r;
        }

        /// <summary>
        /// UNICO lugar donde se calculan los KPIs a partir de las bases.
        /// Lo usan el dashboard (ConsolidarMetricas) y el reporte Excel por
        /// linea y mes, para que ambos den exactamente el mismo numero.
        /// Sin redondeo: el formato es responsabilidad del front.
        /// </summary>
        public MetricasKpiResultado CalcularKpis(MetricasBasesKpi b)
        {
            var r = new MetricasKpiResultado();

            if (b == null) return r;

            // Componentes del OEE (ponderados por capacidad, igual que los SP)
            r.Disponibilidad = b.CapDisponible > 0 ? b.CapProductiva / b.CapDisponible * 100 : (double?)null;
            r.Rendimiento = b.CapProductiva > 0 ? b.KgBrutos / b.CapProductiva * 100 : (double?)null;
            r.Calidad = b.KgBrutos > 0 ? b.KgNetos / b.KgBrutos * 100 : (double?)null;
            r.OEE = b.CapDisponible > 0 ? b.KgNetos / b.CapDisponible * 100 : (double?)null;

            // MTTR / MTBF / DT (universo de paros = OT correctivas)
            if (b.NumParadas > 0)
            {
                double mttr = b.HorasParo / b.NumParadas;
                double mtbf = (b.TiempoDisponible - b.HorasParo) / b.NumParadas;

                r.MTTR = mttr;
                r.MTBF = mtbf;
                r.DT = (mtbf + mttr) > 0 ? mtbf / (mtbf + mttr) * 100 : (double?)null;
            }
            else
            {
                // Sin fallas: no hay tiempo medio entre fallas, MTTR = 0 y DT = 100.
                r.MTTR = 0;
                r.MTBF = null;
                r.DT = 100;
            }

            return r;
        }

        /// <summary>
        /// Ejecuta SpPdxMTTOMetricasOEE_PorLineaMes para UN proceso y devuelve las
        /// filas (linea / mes) con los KPIs ya calculados. Una sola conexion por
        /// proceso (no una por linea y mes).
        /// </summary>
        public List<MetricasOEEPorLineaDto> ObtenerMetricasPorLinea(
            DateTime fechaInicio,
            DateTime fechaFin,
            int planta,
            string proceso,
            string clasificacion)
        {
            var parameters = new Dictionary<string, (object Value, ParameterDirection Direction, HanaDbType Type)>
            {
                { "P_FECHA_INICIO",  (fechaInicio, ParameterDirection.Input, HanaDbType.Date) },
                { "P_FECHA_FIN",     (fechaFin,    ParameterDirection.Input, HanaDbType.Date) },
                { "P_PLANTA",        (planta,      ParameterDirection.Input, HanaDbType.Integer) },
                { "P_PROCESO",       (string.IsNullOrEmpty(proceso) ? (object)null : proceso, ParameterDirection.Input, HanaDbType.NVarChar) },
                { "P_CLASIFICACION", (string.IsNullOrEmpty(clasificacion) ? (object)null : clasificacion, ParameterDirection.Input, HanaDbType.NVarChar) }
            };

            var resultHana = GlobalCommands.ExecuteProcedureHanaAuto(AD.GCGetMetricasOEE_PorLinea, parameters);

            var filas = JsonConvert.DeserializeObject<List<MetricasOEEPorLineaDto>>(resultHana.JsonResult)
                        ?? new List<MetricasOEEPorLineaDto>();

            foreach (var f in filas)
            {
                var kpis = CalcularKpis(new MetricasBasesKpi
                {
                    HorasProgramadas = f.HORAS_PROGRAMADAS,
                    TiempoDisponible = f.TIEMPO_DISPONIBLE,
                    TiempoProductivo = f.TIEMPO_PRODUCTIVO,
                    HorasParo = f.HORAS_PARO,
                    NumParadas = f.N_OTMC,
                    CapDisponible = f.CAP_DISPONIBLE,
                    CapProductiva = f.CAP_PRODUCTIVA,
                    KgNetos = f.KG_NETOS,
                    KgBrutos = f.KG_BRUTOS
                });

                f.MTTR_HRS = kpis.MTTR;
                f.MTBF_HRS = kpis.MTBF;
                f.DT_PORCENTAJE = kpis.DT;
                f.DISPONIBILIDAD = kpis.Disponibilidad;
                f.RENDIMIENTO = kpis.Rendimiento;
                f.CALIDAD = kpis.Calidad;
                f.OEE = kpis.OEE;
            }

            return filas;
        }

        public MetricasOEEDto EjecutarProceso(string sp,
        Dictionary<string, (object Value, ParameterDirection Direction, HanaDbType Type)> parameters)
        {
            var res = GlobalCommands.ExecuteProcedureHanaAuto(sp, parameters);
            var lista = JsonConvert.DeserializeObject<List<MetricasOEEDto>>(res.JsonResult);
            return lista?.FirstOrDefault();
        }
        #endregion
    }
}