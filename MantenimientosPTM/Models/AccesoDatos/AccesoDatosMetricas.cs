using Newtonsoft.Json;
using Sap.Data.Hana;
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Configuration;
using System.Data;
using System.Linq;
using System.Web.UI.WebControls;

namespace MantenimientosPTM
{
    public class AccesoDatosMetricas
    {
    
        #region GeneralCommands(Procedure declaration)
        public string GCGetMetricasOEE_PVC
        {
            get
            {
                return $"{ConfigurationManager.AppSettings["Database"]}.\"SpPdxMTTOMetricasOEE_PVC\"";
            }
        }
        public string GCGetMetricasOEE_PeadLiso
        {
            get
            {
                return $"{ConfigurationManager.AppSettings["Database"]}.\"SpPdxMTTOMetricasOEE_PeadLiso\"";
            }
        }
        public string GCGetMetricasOEE_Corrugado
        {
            get
            {
                return $"{ConfigurationManager.AppSettings["Database"]}.\"SpPdxMTTOMetricasOEE_Corrugado\"";
            }
        }
        public string GCGetMetricasOEE_INY
        {
            get
            {
                return $"{ConfigurationManager.AppSettings["Database"]}.\"SpPdxMTTOMetricasOEE_INY\"";
            }
        }

        /// <summary>
        /// Bases de calculo por (proceso, linea, anio, mes) para el reporte Excel de
        /// MTTR / MTBF / Disponibilidad tecnica. Se dejo aparte de los 4 SP del
        /// dashboard para no alterar sus numeros: este SP resuelve todo el periodo en
        /// una sola pasada (1 llamada por proceso) en vez de una por linea y mes.
        /// Script: SQL_MIGRACION/APLICADOS/TEST_JUNIO_2026/METRICAS/
        ///         20261208_METRICAS_OEE_POR_LINEA_MES_TEST_JUNIO_2026.sql
        /// </summary>
        public string GCGetMetricasOEE_PorLinea
        {
            get
            {
                return $"{ConfigurationManager.AppSettings["Database"]}.\"SpPdxMTTOMetricasOEE_PorLineaMes\"";
            }
        }
        #endregion

        #region AditionalClassModel
        public class MetricasOEEModel
        {
            public decimal TotalHoras { get; set; }
            public decimal TotalProductivo { get; set; }
            public decimal TiempoMuerto { get; set; }
            public decimal Disponibilidad { get; set; }
            public int TotalFallas { get; set; }
            public decimal MTTR { get; set; }
            public decimal MTBF { get; set; }
        }

        public class MetricasOEEDto
        {
            public double TOTAL_HORAS { get; set; }
            public double TOTAL_DISPONIBLE { get; set; }
            public double TOTAL_PRODUCTIVO { get; set; }
            public int TOTAL_FILAS { get; set; }
            public double TIEMPO_MUERTO { get; set; }

            // Bases del OEE
            public double CAP_DISPONIBLE { get; set; }
            public double CAP_PRODUCTIVA { get; set; }
            public double KG_BRUTOS { get; set; }
            public double KG_NETOS { get; set; }

            // Indicadores (nullable: el SP puede regresar NULL)
            public double? DISPONIBILIDAD { get; set; }
            public double? RENDIMIENTO { get; set; }
            public double? CALIDAD { get; set; }
            public double? OEE { get; set; }

            public double TIEMPO_REPARACION_TOTAL_HRS { get; set; }
            public int TOTAL_OTMC { get; set; }
            public int TOTAL_PAROS_MANUALES { get; set; }
            public int TOTAL_PARADAS { get; set; }
            public double? MTTR_HRS { get; set; }
            public double? MTBF_HRS { get; set; }
            public double? DT_PORCENTAJE { get; set; }

            public int TOTAL_PM_PROGRAMADOS { get; set; }
            public int TOTAL_PM_CERRADOS { get; set; }
            public double? PORCENTAJE_CUMPLIMIENTO_PM { get; set; }
        }

        /// <summary>
        /// Bases minimas para calcular los KPIs (MTTR, MTBF, DT y los componentes del
        /// OEE). Es el contrato unico entre el dashboard y el reporte por linea/mes.
        /// </summary>
        public class MetricasBasesKpi
        {
            public double HorasProgramadas { get; set; }
            public double TiempoDisponible { get; set; }
            public double TiempoProductivo { get; set; }
            public double HorasParo { get; set; }
            public double NumParadas { get; set; }
            public double CapDisponible { get; set; }
            public double CapProductiva { get; set; }
            public double KgNetos { get; set; }
            public double KgBrutos { get; set; }
        }

        /// <summary>
        /// KPIs calculados con las mismas formulas del dashboard. Null = sin base
        /// suficiente para el indicador (p.ej. sin capacidad definida).
        /// </summary>
        public class MetricasKpiResultado
        {
            public double? Disponibilidad { get; set; }
            public double? Rendimiento { get; set; }
            public double? Calidad { get; set; }
            public double? OEE { get; set; }
            public double? MTTR { get; set; }
            public double? MTBF { get; set; }
            public double? DT { get; set; }
        }

        /// <summary>
        /// Fila del SP SpPdxMTTOMetricasOEE_PorLineaMes: una por (proceso, linea, anio, mes).
        /// Todo llega como double/int (tolerante a NULL: el SP no devuelve nulls aqui).
        /// </summary>
        public class MetricasOEEPorLineaDto
        {
            public string PROCESO { get; set; }
            public string LINEA { get; set; }
            public int ANIO { get; set; }
            public int MES { get; set; }

            public double HORAS_PROGRAMADAS { get; set; }
            public double TIEMPO_DISPONIBLE { get; set; }
            public double TIEMPO_PRODUCTIVO { get; set; }
            public double HORAS_PARO { get; set; }
            public int N_OTMC { get; set; }
            public double CAP_DISPONIBLE { get; set; }
            public double CAP_PRODUCTIVA { get; set; }
            public double KG_NETOS { get; set; }
            public double KG_BRUTOS { get; set; }

            // KPIs ya calculados por LogicaMetricas.AplicarKpis
            public double? MTTR_HRS { get; set; }
            public double? MTBF_HRS { get; set; }
            public double? DT_PORCENTAJE { get; set; }
            public double? DISPONIBILIDAD { get; set; }
            public double? RENDIMIENTO { get; set; }
            public double? CALIDAD { get; set; }
            public double? OEE { get; set; }
        }
        #endregion
    }
}