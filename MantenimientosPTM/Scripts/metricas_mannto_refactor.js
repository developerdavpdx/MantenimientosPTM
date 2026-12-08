// ========================================
// APLICACIÓN PRINCIPAL - MÉTRICAS
// ========================================
class MetricasApp {
    constructor() {
        this.URLBase = "Metricas";
        this.datos_usuario = GlobalUtil.getDatosUsuario();
        this.metricasManager = new MetricasManager(this.URLBase, this.datos_usuario);
        this.filtrosManager = new FiltrosManager(this.URLBase, this.datos_usuario);
        this.excelManager = new ExcelMetricasPorLinea(this.URLBase, this.datos_usuario);
        window.AppMetricas = this;
    }

    inicializar() {
        UIManager.inicializarUI(this.datos_usuario);
        this.filtrosManager.inicializar();
        this.metricasManager.inicializar();
        this.configurarEventosFiltros();
        this.configurarActualizacionAutomatica();
        console.log('✅ Sistema de Métricas inicializado correctamente');
    }

    configurarEventosFiltros() {

        $('#btnAplicarFiltros').on('click', () => {
            this.metricasManager.cargarMetricasPorProceso(true);
        });

        // Reporte Excel: MTTR / MTBF / Disponibilidad técnica por línea y mes
        $('#btnExportarExcelMetricas').on('click', () => {
            this.excelManager.exportar();
        });

        // Filtro por clasificación de equipos: recarga automáticamente
        $('#FiltroClasificacion').off('change').on('change', () => {
            this.metricasManager.cargarMetricasPorProceso(true);
        });

        $("#FiltroProceso")
            .off('change')
            .on('change', (e) => {

                let Area = $(e.currentTarget).val();
                let ShouldDehabiliteField = (Area == "TODOS" ? true : false); //Determina si se debe deshabilitar el select de las lineas

                EquiposUtil.llenarLineas(
                    this.datos_usuario[0].PLANTA,
                    Area,
                    null,
                    "FiltroLinea",
                    null,
                    null,
                    null,
                    ShouldDehabiliteField
                );
            });
    }

    configurarActualizacionAutomatica() {
        setInterval(() => {
            this.metricasManager.cargarMetricasPorProceso();
            console.log('🔄 Métricas actualizadas automáticamente');
        }, 60000);
    }
}

// ========================================
// GESTOR DE UI
// ========================================
class UIManager {

    static inicializarUI(datos_usuario) {
        $("#MetricasURL").addClass("selected");
        $("#MetricasURL a").addClass("whiteText");

        // Actualizar inmediatamente
        this.actualizarFechaHora();

        // Actualizar cada segundo
        setInterval(() => this.actualizarFechaHora(), 1000);

        $('#FiltroFechaInicio').val(DateUtils.obtenerPrimerDiaMesActual());
        $('#FiltroFechaFin').val(DateUtils.obtenerUltimoDiaMesActual());

        console.log('✅ UI inicializada');
    }

    static actualizarFechaHora() {
        const ahora = new Date();

        $('#fechaActual').text(
            ahora.toLocaleDateString('es-MX', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
            })
        );

        $('#horaActual').text(
            ahora.toLocaleTimeString('es-MX', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false // 24 horas
            })
        );
    }

    static mostrarError(idMetrica) {
        $(`#metric-${idMetrica}`).html('<i class="bi bi-exclamation-triangle text-warning"></i>');
    }

    static actualizarMetrica(idMetrica, valor, unidad = '') {
        $(`#metric-${idMetrica}`).text(valor + (unidad ? ' ' + unidad : ''));
        $(`#${idMetrica}-update`).text(DateUtils.obtenerHoraActualCorta());
    }

    static mostrarSkeletons() {
        const skeleton = '<div class="skeleton-card"></div>';
        $("#metric-disponibilidad, #metric-rendimiento, #metric-calidad, #metric-oee, #metric-tiempomuerto, #metric-mtta, #metric-cumplimientopm, #metric-mttr, #metric-mtbf, #metric-dt")
            .empty()
            .append(skeleton);
    }

    static mostrarSinProceso() {
        $("#metric-disponibilidad, #metric-rendimiento, #metric-calidad, #metric-oee, #metric-tiempomuerto, #metric-mtta, #metric-cumplimientopm, #metric-mttr, #metric-mtbf, #metric-dt")
            .html('<span class="text-muted small">Selecciona un proceso</span>');
    }

    static mostrarSinDatos() {
        $("#metric-disponibilidad, #metric-rendimiento, #metric-calidad, #metric-oee, #metric-tiempomuerto, #metric-mtta, #metric-cumplimientopm, #metric-mttr, #metric-mtbf, #metric-dt")
            .html('<span class="text-muted small">Sin datos</span>');
    }

    static fmt(v, max = 2) {
        return Number.isFinite(v) ? Number(v.toFixed(max)).toString() : '--';
    }
}

// ========================================
// GESTOR DE FILTROS
// ========================================
class FiltrosManager {
    constructor(URLBase, datos_usuario) {
        this.URLBase = URLBase;
        this.datos_usuario = datos_usuario;
    }

    inicializar() {
        EquiposUtil.llenarLineas(this.datos_usuario[0].PLANTA, "none", "FiltroLinea");
        EquiposUtil.llenarProcesos(this.datos_usuario[0].PLANTA, 1, "none", "FiltroProceso",true);
        console.log('✅ FiltrosManager inicializado');
    }

    obtenerFiltros() {
        return {
            fechaInicio: $('#FiltroFechaInicio').val() || null,
            fechaFin: $('#FiltroFechaFin').val() || null,
            linea: $('#FiltroLinea').val() != '' ? $('#FiltroLinea option:selected').text() : null,
            proceso: $('#FiltroProceso').val() || null,
            planta: this.datos_usuario[0].PLANTA || null,
            clasificacion: $('#FiltroClasificacion').val() || null
        };
    }
}

// ========================================
// GESTOR DE MÉTRICAS
// ========================================
class MetricasManager {

    constructor(URLBase, datos_usuario) {
        this.URLBase = URLBase;
        this.datos_usuario = datos_usuario;
        this.oeeDonutChart = null;
        this.tiempoMuertoDonutChart = null; // 🔥 nuevo
        this.tiempoEsperaDonutChart = null; // 🔥 nuevo
        this.cumplimientoPMDonutChart = null; // 🔥 nuevo
        this.mttrDonutChart = null; // 🔥 nuevo
        this.mtbfDonutChart = null; // 🔥 nuevo
        this.dtDonutChart = null; // 🔥 nuevo


        // 🔥 Mapa ID → clave de proceso
        this.mapaProcesosP1 = {
            '1': 'PVC',
            '7': 'PEAD_CORR',
            '9': 'PEAD_LISO',
            '':'TODOS'
        };

        // 🔥 Mapa ID → clave de proceso
        this.mapaProcesosP2 = {
            '14': 'PVC',
            '15': 'INY',
            '': 'TODOS'
        };

        // 🔥 Mapa proceso → endpoint
        this.endpointsPorProceso = {
            'PVC': 'GetMetricasOEE_PVC',
            'PEAD_LISO': 'GetMetricasOEE_PeadLiso',
            'PEAD_CORR': 'GetMetricasOEE_Corrugado',
            'INY': 'GetMetricasOEE_INY',
            'TODOS': 'GetMetricasOEE_TodosLosProcesos'// 🔥 nuevo
        };
    }


    inicializar() {
        this.inicializarGraficaOEE();
        this.inicializarGraficaTiempoMuerto();
        this.inicializarGraficaTiempoEspera();
        this.inicializarGraficaCumplimientoPM(); // 🔥 nuevo
        this.inicializarGraficaMTTR(); // 🔥 nuevo
        this.inicializarGraficaMTBF(); // 🔥 nuevo
        this.inicializarGraficaDT(); // 🔥 nuevo
        // 🔥 Carga inicial — si no hay proceso seleccionado muestra aviso
        this.cargarMetricasPorProceso();
        $("#FiltroPlanta").val(this.datos_usuario[0].PLANTA);
        console.log('✅ MetricasManager inicializado');
        window.addEventListener('resize', () => this.ajustarTextosCentrales());
    }

    // ========================================
    // 🔥 NUEVO: decide qué endpoint llamar según proceso
    // ========================================
    cargarMetricasPorProceso(showwarning = false) {

        const filtros = window.AppMetricas.filtrosManager.obtenerFiltros();
        const proceso = filtros.proceso;

        // Sin proceso seleccionado
        // if (!proceso) {
        //     if (showwarning)
        //         AlertManager.mostrar('Selecciona un proceso', 'warning', 'alertMainContainer');
        //     return;
        // }

        const Planta = this.datos_usuario[0].PLANTA;
        // 🔥 Si viene como ID numérico, lo convierte a clave
        let clavesProceso;

        switch (Planta) {
            case 1:
                clavesProceso = this.mapaProcesosP1[String(proceso)] ?? proceso;
                break;
            case 2:
                clavesProceso = this.mapaProcesosP2[String(proceso)] ?? proceso;
                break;
        }

        const endpoint = this.endpointsPorProceso[clavesProceso];

        if (!endpoint) {
            console.warn(`Proceso no reconocido: ${proceso} → ${clavesProceso}`);
            UIManager.mostrarSinProceso();
            return;
        }

        UIManager.mostrarSkeletons();
        this.cargarMetricasOEE(endpoint, filtros);
    }


    // ========================================
    // GRÁFICA DONUT OEE
    // ========================================
    inicializarGraficaOEE() {
        const ctx = document.getElementById('oeeDonutChart');
        if (!ctx) return;

        this.oeeDonutChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Disponibilidad', 'Rendimiento', 'Calidad'],
                datasets: [{
                    data: [0, 0, 0],
                    backgroundColor: ['#2a78d6', '#1baf7a', '#eda100'],
                    borderWidth: 3,
                    borderColor: 'transparent'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '68%',
                plugins: { legend: { display: false } },
                animation: { duration: 600 }
            }
        });
    }

    // ========================================
    // GRÁFICA DONUT TIEMPO MUERTO
    // ========================================
    inicializarGraficaTiempoMuerto() {
        const ctx = document.getElementById('tiempoMuertoDonutChart');
        if (!ctx) return;

        this.tiempoMuertoDonutChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Tiempo No Disponible', 'Tiempo No Productivo'],
                datasets: [{
                    data: [0, 0],
                    backgroundColor: ['#2a78d6', '#c0d8f5'],
                    borderWidth: 3,
                    borderColor: 'transparent'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '68%',
                plugins: { legend: { display: false } },
                animation: { duration: 600 }
            }
        });
    }

    // ========================================
    // GRÁFICA TIEMPO ESPERA
    // ========================================
    inicializarGraficaTiempoEspera() {
        const ctx = document.getElementById('tiempoEsperaDonutChart');
        if (!ctx) return;

        this.tiempoEsperaDonutChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Tiempo Espera Total', 'Promedio por OT'],
                datasets: [{
                    data: [0, 0],
                    backgroundColor: ['#eda100', '#f5d78c'],
                    borderWidth: 3,
                    borderColor: 'transparent'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '68%',
                plugins: { legend: { display: false } },
                animation: { duration: 600 }
            }
        });
    }

    // ========================================
    // 🔥 NUEVO: GRÁFICA CUMPLIMIENTO PM
    // ========================================
    inicializarGraficaCumplimientoPM() {
        const ctx = document.getElementById('cumplimientoPMDonutChart');
        if (!ctx) return;

        this.cumplimientoPMDonutChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Cerrados', 'Pendientes'],
                datasets: [{
                    data: [0, 0],
                    backgroundColor: ['#1baf7a', '#e0e0e0'],
                    borderWidth: 3,
                    borderColor: 'transparent'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '68%',
                plugins: { legend: { display: false } },
                animation: { duration: 600 }
            }
        });
    }

    // ========================================
    // 🔥 NUEVO: GRÁFICA MTTR
    // ========================================
    inicializarGraficaMTTR() {
        const ctx = document.getElementById('mttrDonutChart');
        if (!ctx) return;

        this.mttrDonutChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Paros Correctivo', 'Paros manuales'],
                datasets: [{
                    data: [0, 0],
                    backgroundColor: ['#eda100', '#fde5a0'],
                    borderWidth: 3,
                    borderColor: 'transparent'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '68%',
                plugins: { legend: { display: false } },
                animation: { duration: 600 }
            }
        });
    }

    // ========================================
    // 🔥 NUEVO: GRÁFICA MTBF
    // ========================================
    inicializarGraficaMTBF() {
        const ctx = document.getElementById('mtbfDonutChart');
        if (!ctx) return;

        this.mtbfDonutChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['T. Total Disponible', 'T. de inactividad'],
                datasets: [{
                    data: [0, 0],
                    backgroundColor: ['#0dcaf0', '#a8eaf7'],
                    borderWidth: 3,
                    borderColor: 'transparent',
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '68%',
                plugins: { legend: { display: false } },
                animation: { duration: 600 }
            }
        });
    }

    // ========================================
    // 🔥 NUEVO: GRÁFICA DT (Disponibilidad Técnica)
    // ========================================
    inicializarGraficaDT() {
        const ctx = document.getElementById('dtDonutChart');
        if (!ctx) return;

        this.dtDonutChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['MTBF', 'MTTR'],
                datasets: [{
                    data: [0, 0],
                    backgroundColor: ['#1baf7a', '#eda100'],
                    borderWidth: 3,
                    borderColor: 'transparent'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '68%',
                plugins: { legend: { display: false } },
                animation: { duration: 600 }
            }
        });
    }

    actualizarGraficaDT(mtbfVal, mttrVal, sinParadas = false) {
        if (!this.dtDonutChart) return;

        this.dtDonutChart.data.datasets[0].data = sinParadas ? [1, 0] : [mtbfVal, mttrVal];
        this.dtDonutChart.update();

        $('#lbl-dt-mtbf').text(sinParadas ? 'N/A' : UIManager.fmt(mtbfVal) + ' hr');
        $('#lbl-dt-mttr').text(UIManager.fmt(mttrVal) + ' hr');
    }

    actualizarGraficaMTBF(operativo, paro) {
        if (!this.mtbfDonutChart) return;
        this.mtbfDonutChart.data.labels = ['T. operativo', 'T. de inactividad'];
        this.mtbfDonutChart.data.datasets[0].data = [operativo, paro];
        this.mtbfDonutChart.update();
        $('#lbl-mtbf-disponible').text(UIManager.fmt(operativo) + ' hr');
        $('#lbl-mtbf-correctivos').text(UIManager.fmt(paro) + ' hr');
    }

    actualizarGraficaMTTR(otmc, manuales, tiemporeparaciontotalval) {
        if (!this.mttrDonutChart) return;
        this.mttrDonutChart.data.labels = ['Paros Correctivo', 'Tiempo Reparación'];
        this.mttrDonutChart.data.datasets[0].data = [otmc, tiemporeparaciontotalval];
        this.mttrDonutChart.update();
        $('#lbl-mttr-correctivos').text(otmc);
        // $('#lbl-mttr-productivo').text(manuales);
    }

    actualizarGraficaOEE(disponibilidad, rendimiento, calidad) {
        if (!this.oeeDonutChart) return;

        this.oeeDonutChart.data.datasets[0].data = [disponibilidad, rendimiento, calidad];
        this.oeeDonutChart.update();

        document.getElementById('lbl-disp-oee').textContent = UIManager.fmt(disponibilidad) + '%';
        document.getElementById('lbl-rend-oee').textContent = UIManager.fmt(rendimiento) + '%';
        document.getElementById('lbl-cal-oee').textContent = UIManager.fmt(calidad) + '%';
    }

    actualizarGraficaTiempoMuerto(tiempoNoDisponible, tiempoNoProductivo) {
        if (!this.tiempoMuertoDonutChart) return;

        this.tiempoMuertoDonutChart.data.datasets[0].data = [tiempoNoDisponible, tiempoNoProductivo];
        this.tiempoMuertoDonutChart.update();

        $('#lbl-tiempo-no-disponible').text(UIManager.fmt(tiempoNoDisponible) + ' hr');
        $('#lbl-tiempo-no-productivo').text(UIManager.fmt(tiempoNoProductivo) + ' hr');
    }

    actualizarGraficaTiempoEspera(totalHrs, promedioHrs) {
        if (!this.tiempoEsperaDonutChart) return;

        this.tiempoEsperaDonutChart.data.datasets[0].data = [totalHrs, promedioHrs];
        this.tiempoEsperaDonutChart.update();
    }

    actualizarGraficaCumplimientoPM(totalProgramados, totalCerrados) {
        if (!this.cumplimientoPMDonutChart) return;

        const pendientes = Math.max(totalProgramados - totalCerrados, 0);
        this.cumplimientoPMDonutChart.data.datasets[0].data = [totalCerrados, pendientes];
        this.cumplimientoPMDonutChart.update();
    }

    // ========================================
    // 🔥 LLAMADA AL ENDPOINT SEGÚN PROCESO
    // ========================================
    cargarMetricasOEE(endpoint, filtros) {
        $.ajax({
            url: `/${this.URLBase}/${endpoint}`,
            type: 'GET',
            data: {
                FiltroFechaInicio: filtros.fechaInicio,
                FiltroFechaFin: filtros.fechaFin,
                FiltroLinea: filtros.linea,
                FiltroPlanta: filtros.planta,
                FiltroProceso: filtros.proceso,
                FiltroClasificacion: filtros.clasificacion
            },
            dataType: 'json',

            success: (response) => {

                if (response.Status !== 'OK') {
                    AlertManager.mostrar(response.Message, 'warning');
                    UIManager.mostrarSinDatos();
                    return;
                }

                let data = response.Data;

                try {
                    if (typeof data === 'string') data = JSON.parse(data);
                } catch (e) {
                    console.error('Error parseando métricas:', e);
                    AlertManager.mostrar('Error al procesar datos', 'warning');
                    return;
                }

                if (!data || data.length === 0) {
                    UIManager.mostrarSinDatos();
                    return;
                }

                const m = data[0];

                // Valores OEE
                const dispVal = parseFloat(m.DISPONIBILIDAD) || 0;
                const rendVal = parseFloat(m.RENDIMIENTO) || 0;
                const calVal = parseFloat(m.CALIDAD) || 0;
                const oeeVal = parseFloat(m.OEE) || 0;

                // 🔥 Valores de Tiempo Muerto (vienen en horas desde el SP)
                const tiempoNoDisponibleVal = parseFloat(m.TOTAL_DISPONIBLE) || 0;
                const tiempoNoProductivoVal = parseFloat(m.TOTAL_PRODUCTIVO) || 0;
                const tiempoMuertoVal = parseFloat(m.TIEMPO_MUERTO) || 0;
                const horasProgramadas = parseFloat(m.TOTAL_HORAS) || 0;

                // 🔥 Valores de Cumplimiento PM
                const pmProgramadosVal = parseInt(m.TOTAL_PM_PROGRAMADOS) || 0;
                const pmCerradosVal = parseInt(m.TOTAL_PM_CERRADOS) || 0;
                const pmPorcentajeVal = parseFloat(m.PORCENTAJE_CUMPLIMIENTO_PM) || 0;

                // 🔥 Valores de MTTR
                const tiempoReparacionTotalVal = parseFloat(m.TIEMPO_REPARACION_TOTAL_HRS) || 0;
                const mttrVal = parseFloat(m.MTTR_HRS) || 0;          // ← FALTA ESTA LÍNEA
                const totalParadasVal = parseInt(m.TOTAL_PARADAS) || 0;
                const totalOTMCVal = parseInt(m.TOTAL_OTMC) || 0;
                const totalManualesVal = parseInt(m.TOTAL_PAROS_MANUALES) || 0;

                // 🔥 MTBF (null = sin paradas)
                const mtbfNulo = m.MTBF_HRS === null || m.MTBF_HRS === undefined;
                const mtbfVal = mtbfNulo ? 0 : parseFloat(m.MTBF_HRS);
                const tiempoOperativoVal = tiempoNoDisponibleVal - tiempoReparacionTotalVal; // Disponible - Paro

                $('#lbl-mtbf-paradas').text(totalParadasVal);
                $('#lbl-mttr-horas').text(UIManager.fmt(tiempoReparacionTotalVal) + ' hr');
                $('#lbl-mttr-paradas').text(totalParadasVal);
                $('#lbl-mtbf-total-disponible').text(UIManager.fmt(tiempoNoDisponibleVal) + ' hr');

                // 🔥 Valores de DT (Disponibilidad Técnica)
                const dtVal = parseFloat(m.DT_PORCENTAJE) || 0;

                // 🔥 KPI central de OEE
                UIManager.actualizarMetrica('rendimiento', UIManager.fmt(rendVal), '%');
                UIManager.actualizarMetrica('calidad', UIManager.fmt(calVal), '%');
                UIManager.actualizarMetrica('oee', UIManager.fmt(oeeVal), '%');
                // 🔥 KPI central de MTBF
                UIManager.actualizarMetrica('mtbf', mtbfNulo ? 'N/A' : UIManager.fmt(mtbfVal), 'hrs');

                // 🔥 KPI central de cumplimiento PM
                UIManager.actualizarMetrica('cumplimientopm', UIManager.fmt(pmPorcentajeVal), '%');

                // 🔥 KPI central de DT
                UIManager.actualizarMetrica('dt', UIManager.fmt(dtVal), '%');
                $('#lbl-pm-cerrados').text(pmCerradosVal);
                $('#lbl-pm-programados').text(pmProgramadosVal);

                // 🔥 KPI central de MTTR
                UIManager.actualizarMetrica('mttr', UIManager.fmt(mttrVal), 'hrs');

                // 🔥 Tiempo Muerto: valor central como % sobre horas programadas
                const tiempoMuertoPct = horasProgramadas > 0
                    ? (tiempoMuertoVal / horasProgramadas) * 100
                    : 0;
                UIManager.actualizarMetrica('tiempomuerto', UIManager.fmt(tiempoMuertoPct), '%');


                // 🔥 Valores de Tiempo de Espera / MTTA
                const tiempoEsperaTotalVal = parseFloat(m.TIEMPO_ESPERA_TOTAL_HRS) || 0;
                const tiempoEsperaOtsVal = parseInt(m.TOTAL_OTS_CON_ESPERA) || 0;
                const mttaVal = parseFloat(m.PROMEDIO_TIEMPO_ESPERA_HRS) || 0;

                // 🔥 KPI central ahora es el MTTA
                UIManager.actualizarMetrica('mtta', UIManager.fmt(mttaVal), 'hrs');
                $('#lbl-tiempo-espera-total').text(UIManager.fmt(tiempoEsperaTotalVal) + ' hr');
                $('#lbl-tiempo-espera-total-ots').text(tiempoEsperaOtsVal);


                // Actualizar gráficas
                this.actualizarGraficaOEE(dispVal, rendVal, calVal);
                this.actualizarGraficaTiempoMuerto(tiempoNoDisponibleVal, tiempoNoProductivoVal);
                this.actualizarGraficaTiempoEspera(tiempoEsperaTotalVal, mttaVal);
                this.actualizarGraficaCumplimientoPM(pmProgramadosVal, pmCerradosVal);
                this.actualizarGraficaMTTR(totalOTMCVal, totalManualesVal, tiempoReparacionTotalVal);
                this.actualizarGraficaMTBF(tiempoOperativoVal, tiempoReparacionTotalVal);
                this.actualizarGraficaDT(mtbfVal, mttrVal, mtbfNulo);
                this.ajustarTextosCentrales();   // 👈 aquí

                $('#labelProcesoActivo').text(filtros.proceso);

            },

            error: (err) => {
                console.error(err);
                AlertManager.mostrar('Error al obtener métricas', 'warning');
                UIManager.mostrarSinDatos();
            }
        });
    }

    // Ajusta el font-size del texto central para que quepa dentro del hueco del donut
    ajustarTextoDonut(chart, el, maxPx = 30, minPx = 12) {
        if (!chart || !el) return;
        const canvas = chart.canvas;
        const diametro = Math.min(canvas.clientWidth, canvas.clientHeight);
        if (!diametro) return;                      // canvas oculto o sin tamaño aún

        const hueco = diametro * 0.68 * 0.85;       // 0.68 = cutout, 0.85 = margen

        el.style.display = 'inline-block';
        el.style.whiteSpace = 'nowrap';

        let size = maxPx;
        el.style.fontSize = size + 'px';
        while (el.scrollWidth > hueco && size > minPx) {
            size--;
            el.style.fontSize = size + 'px';
        }
    }

    ajustarTextosCentrales() {
        const mapa = [
            ['metric-oee', this.oeeDonutChart],
            ['metric-mtbf', this.mtbfDonutChart],
            ['metric-mttr', this.mttrDonutChart],
            ['metric-dt', this.dtDonutChart],
            ['metric-cumplimientopm', this.cumplimientoPMDonutChart],
            ['metric-tiempomuerto', this.tiempoMuertoDonutChart],
            ['metric-mtta', this.tiempoEsperaDonutChart]
        ];
        mapa.forEach(([id, chart]) => {
            this.ajustarTextoDonut(chart, document.getElementById(id));
        });
    }
}

// ========================================
// EXPORTACIÓN EXCEL
// MTTR / MTBF / DISPONIBILIDAD TÉCNICA POR LÍNEA Y MES
// ========================================
/**
 * Genera el reporte ejecutivo en Excel:
 *   - Una hoja por proceso (Planta 1: PVC, PEAD Liso, Corrugado.
 *                          Planta 2: PVC, Inyección).
 *   - Una hoja "Detalle" con una fila por (proceso, mes, línea).
 *
 * Reglas de negocio (acordadas):
 *   - La columna "Disponibilidad" es la DISPONIBILIDAD TÉCNICA:
 *     DT = MTBF / (MTBF + MTTR) * 100.  La Disponibilidad del OEE solo va en Detalle.
 *   - Mes sin fallas (hay bitácora, 0 OT correctivas): MTTR = 0,
 *     MTBF = Tiempo disponible, DT = 100.
 *   - Celda VACÍA = no hay bitácora de esa línea en ese mes (sin datos != sin fallas).
 *   - Fila PROMEDIOS = promedio simple de las líneas CON información del mes
 *     (excluye celdas vacías).
 *   - El filtro de LÍNEA de la pantalla se IGNORA: siempre se desglosan todas
 *     las líneas del proceso (se anota en la leyenda del archivo).
 *   - Todo se calcula en el servidor (LogicaMetricas); aquí solo se pinta.
 */
class ExcelMetricasPorLinea {

    constructor(URLBase, datos_usuario) {
        this.URLBase = URLBase;
        this.datos_usuario = datos_usuario;

        this.COLOR = {
            azul: '0066B3',
            azulOscuro: '004A8F',
            azulSuave: 'EAF3FB',
            borde: 'BFBFBF',
            bandaSuave: 'F5F9FD',
            promedios: 'D9E7F4',
            grisTexto: '44546A',
            grisNota: '7F7F7F'
        };

        this.MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
            'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

        // Nombre de hoja por proceso (máx. 31 caracteres)
        this.NOMBRE_PROCESO = {
            PVC: 'PVC',
            PEAD_LISO: 'PEAD Liso',
            PEAD_CORR: 'Corrugado',
            INY: 'Inyección'
        };
    }

    // ---------------------------------------------------------------
    // Entrada
    // ---------------------------------------------------------------
    async exportar() {
        if (typeof ExcelJS === 'undefined') {
            console.error('ExcelJS no cargado');
            alert('Error: la librería de Excel no está disponible.');
            return;
        }

        const $btn = $('#btnExportarExcelMetricas');
        const htmlOriginal = $btn.html();
        $btn.prop('disabled', true).html('<span class="spinner-border spinner-border-sm me-1"></span>Generando...');

        try {
            const filtros = window.AppMetricas.filtrosManager.obtenerFiltros();
            const planta = Number(this.datos_usuario[0].PLANTA) || 1;

            const response = await $.ajax({
                url: `/${this.URLBase}/GetMetricasOEE_PorLinea`,
                type: 'GET',
                data: {
                    FiltroFechaInicio: filtros.fechaInicio,
                    FiltroFechaFin: filtros.fechaFin,
                    FiltroPlanta: planta,
                    FiltroProceso: this._claveProceso(filtros.proceso, planta),
                    FiltroClasificacion: filtros.clasificacion
                }
            });

            if (!response || response.Status !== 'OK') {
                throw new Error((response && response.Message) || 'No fue posible obtener las métricas.');
            }

            let data = response.Data;
            if (typeof data === 'string') data = JSON.parse(data);

            const filas = (data && data.Filas) || [];
            if (filas.length === 0) {
                AlertManager.mostrar('No hay bitácoras de producción en el periodo seleccionado.', 'warning');
                return;
            }

            const periodos = this._mesesDelPeriodo(data.FechaInicio, data.FechaFin);
            const procesos = (data.Procesos || []).slice().sort((a, b) => (a.Orden || 0) - (b.Orden || 0));

            const workbook = new ExcelJS.Workbook();
            workbook.creator = 'PTM - Mantenimientos';
            workbook.created = new Date();

            procesos.forEach(p => {
                const filasProceso = filas.filter(f => String(f.PROCESO).toUpperCase() === String(p.Clave).toUpperCase());
                // Se genera la hoja aunque el proceso no tenga bitácora en el periodo:
                // la decisión es "una hoja por proceso" y la leyenda explica que la
                // celda vacía significa "sin bitácora".
                this._hojaProceso(workbook, p, filasProceso, periodos, data, planta);
            });

            this._hojaDetalle(workbook, filas, periodos, data, planta, procesos);

            const buffer = await workbook.xlsx.writeBuffer();
            const blob = new Blob([buffer], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            });

            const nombreArchivo = `Metricas_MTTR_MTBF_P${planta}_${this._stamp(data.FechaInicio)}_${this._stamp(data.FechaFin)}.xlsx`;
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = nombreArchivo;
            document.body.appendChild(link);
            link.click();
            link.remove();

            setTimeout(() => URL.revokeObjectURL(link.href), 1500);

            AlertManager.mostrar('Reporte de MTTR / MTBF / Disponibilidad técnica generado.', 'success');
        } catch (e) {
            console.error('Error generando el Excel de métricas:', e);
            AlertManager.mostrar(e.message || 'Error al generar el reporte de métricas.', 'danger');
        } finally {
            $btn.prop('disabled', false).html(htmlOriginal);
        }
    }

    // ---------------------------------------------------------------
    // Normalización / utilidades
    // ---------------------------------------------------------------
    _claveProceso(valor, planta) {
        const v = String(valor || '').trim().toUpperCase();
        if (!v || v === 'TODOS' || v === 'NONE') return 'TODOS';

        const mapa = planta === 2
            ? { '14': 'PVC', '15': 'INY' }
            : { '1': 'PVC', '7': 'PEAD_CORR', '9': 'PEAD_LISO' };

        if (mapa[v]) return mapa[v];
        return v;
    }

    _num(v) {
        const n = Number(v);
        return isNaN(n) ? 0 : n;
    }

    _mesesDelPeriodo(inicio, fin) {
        const a = this._partesFecha(inicio);
        const b = this._partesFecha(fin);
        if (!a || !b) return [];

        const meses = [];
        let y = a.y, m = a.m;
        // Tope de seguridad: 60 meses
        for (let i = 0; i < 60; i++) {
            meses.push({ anio: y, mes: m, clave: `${y}-${m}` });
            if (y === b.y && m === b.m) break;
            m++;
            if (m > 12) { m = 1; y++; }
            if (y > b.y || (y === b.y && m > b.m)) break;
        }
        return meses;
    }

    _partesFecha(ymd) {
        if (!ymd) return null;
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd));
        if (!m) return null;
        return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
    }

    _stamp(ymd) {
        const p = this._partesFecha(ymd);
        if (!p) return '00000000';
        return `${p.y}${String(p.m).padStart(2, '0')}${String(p.d).padStart(2, '0')}`;
    }

    _fechaCorta(ymd) {
        const p = this._partesFecha(ymd);
        if (!p) return '—';
        return `${String(p.d).padStart(2, '0')}/${String(p.m).padStart(2, '0')}/${p.y}`;
    }

    _mesLargo(anio, mes) {
        return `${this.MESES[mes - 1] || mes} ${anio}`;
    }

    _nombreProceso(clave, nombre) {
        return this.NOMBRE_PROCESO[String(clave || '').toUpperCase()] || nombre || clave || 'Proceso';
    }

    /** Orden natural de líneas: LÍNEA 2 antes de LÍNEA 10. */
    _ordenLinea(a, b) {
        const na = String(a).match(/\d+/g);
        const nb = String(b).match(/\d+/g);
        if (na && nb) {
            const len = Math.max(na.length, nb.length);
            for (let i = 0; i < len; i++) {
                const va = na[i] ? Number(na[i]) : -1;
                const vb = nb[i] ? Number(nb[i]) : -1;
                if (va !== vb) return va - vb;
            }
        }
        return String(a).localeCompare(String(b), 'es', { numeric: true, sensitivity: 'base' });
    }

    /** MTBF del reporte: si el mes no tuvo fallas, es el tiempo disponible. */
    _mtbf(r) {
        if (!r) return null;
        if (r.MTBF_HRS === null || r.MTBF_HRS === undefined) return this._num(r.TIEMPO_DISPONIBLE);
        return this._num(r.MTBF_HRS);
    }

    _mttr(r) {
        if (!r) return null;
        return r.MTTR_HRS === null || r.MTTR_HRS === undefined ? 0 : this._num(r.MTTR_HRS);
    }

    _dt(r) {
        if (!r) return null;
        if (r.DT_PORCENTAJE === null || r.DT_PORCENTAJE === undefined) return null;
        return this._num(r.DT_PORCENTAJE);
    }

    _borde() {
        const c = { style: 'thin', color: { argb: 'FF' + this.COLOR.borde } };
        return { top: c, left: c, bottom: c, right: c };
    }

    _subtitulo(data, planta) {
        const clasif = data.Clasificacion || 'Todas las clasificaciones';
        return `Planta ${planta}   ·   Periodo: ${this._fechaCorta(data.FechaInicio)} al ${this._fechaCorta(data.FechaFin)}   ·   Clasificación: ${clasif}`;
    }

    _leyenda() {
        return 'El filtro de Línea de la pantalla no aplica a este reporte: siempre se desglosan todas las líneas del proceso. '
            + 'Celda vacía = la línea no tiene bitácora capturada en ese mes.';
    }

    _configImpresion(ws, filaTitulos) {
        ws.pageSetup = {
            orientation: 'landscape',
            fitToPage: true,
            fitToWidth: 1,
            fitToHeight: 0,
            paperSize: 9,
            margins: { left: 0.3, right: 0.3, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
            printTitlesRow: filaTitulos
        };
        ws.headerFooter = {
            oddFooter: '&LPTM - Mantenimientos&CMétricas por línea y mes&R&P de &N'
        };
    }

    // ---------------------------------------------------------------
    // Hoja por proceso (líneas x meses, bloques de 3 columnas)
    // ---------------------------------------------------------------
    _hojaProceso(workbook, proceso, filas, periodos, data, planta) {
        const titulo = this._nombreProceso(proceso.Clave, proceso.Nombre);
        const ws = workbook.addWorksheet(titulo, {
            views: [{ state: 'frozen', xSplit: 1, ySplit: 5, showGridLines: false }]
        });

        const numCols = 1 + periodos.length * 3;

        // --- Título / subtítulo / leyenda ---
        ws.mergeCells(1, 1, 1, numCols);
        const t = ws.getCell(1, 1);
        t.value = `MTTR · MTBF · DISPONIBILIDAD TÉCNICA — ${titulo}`;
        t.font = { bold: true, size: 13, color: { argb: 'FFFFFFFF' } };
        t.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + this.COLOR.azulOscuro } };
        t.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
        ws.getRow(1).height = 26;

        ws.mergeCells(2, 1, 2, numCols);
        const s = ws.getCell(2, 1);
        s.value = this._subtitulo(data, planta);
        s.font = { size: 9, italic: true, color: { argb: 'FF' + this.COLOR.grisTexto } };
        s.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
        ws.getRow(2).height = 18;

        ws.mergeCells(3, 1, 3, numCols);
        const l = ws.getCell(3, 1);
        l.value = this._leyenda();
        l.font = { size: 8, color: { argb: 'FF' + this.COLOR.grisNota } };
        l.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };
        ws.getRow(3).height = 26;

        // --- Encabezados: línea (2 filas) + mes fusionado sobre 3 columnas ---
        ws.mergeCells(4, 1, 5, 1);
        const hLinea = ws.getCell(4, 1);
        hLinea.value = 'Línea';
        hLinea.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
        hLinea.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + this.COLOR.azul } };
        hLinea.alignment = { vertical: 'middle', horizontal: 'center' };
        hLinea.border = this._borde();
        ws.getCell(5, 1).border = this._borde();
        ws.getCell(5, 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + this.COLOR.azul } };

        periodos.forEach((p, i) => {
            const c1 = 2 + i * 3;

            ws.mergeCells(4, c1, 4, c1 + 2);
            const mes = ws.getCell(4, c1);
            mes.value = this._mesLargo(p.anio, p.mes).toUpperCase();
            mes.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
            mes.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + this.COLOR.azul } };
            mes.alignment = { vertical: 'middle', horizontal: 'center' };
            mes.border = this._borde();

            ['MTTR (h)', 'MTBF (h)', 'Disp. técnica (%)'].forEach((txt, k) => {
                const sub = ws.getCell(5, c1 + k);
                sub.value = txt;
                sub.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + this.COLOR.azulSuave } };
                sub.font = { bold: true, size: 9, color: { argb: 'FF' + this.COLOR.azulOscuro } };
                sub.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
                sub.border = this._borde();
            });
        });
        ws.getRow(4).height = 22;
        ws.getRow(5).height = 26;

        // --- Datos: unión de líneas de TODOS los meses del rango ---
        const lineas = [];
        filas.forEach(f => {
            const nombre = String(f.LINEA || '').trim();
            if (nombre && lineas.indexOf(nombre) < 0) lineas.push(nombre);
        });
        lineas.sort((a, b) => this._ordenLinea(a, b));

        // índice: proceso|línea|anio|mes -> fila
        const indice = {};
        filas.forEach(f => {
            indice[`${String(f.LINEA || '').trim()}|${f.ANIO}|${f.MES}`] = f;
        });

        const filaInicio = 6;
        let fila = filaInicio;

        lineas.forEach((linea, idx) => {
            const row = ws.getRow(fila);
            const banda = idx % 2 === 1;

            const celdaLinea = row.getCell(1);
            celdaLinea.value = linea;
            celdaLinea.font = { bold: true, size: 9 };
            celdaLinea.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

            periodos.forEach((p, i) => {
                const r = indice[`${linea}|${p.anio}|${p.mes}`];
                const c1 = 2 + i * 3;

                const mttr = this._mttr(r);
                const mtbf = this._mtbf(r);
                const dt = this._dt(r);

                const cMttr = row.getCell(c1);
                const cMtbf = row.getCell(c1 + 1);
                const cDt = row.getCell(c1 + 2);

                // Sin fila = sin bitácora -> celda vacía (no se escribe 0)
                if (r) {
                    cMttr.value = mttr;
                    cMtbf.value = mtbf;
                    if (dt !== null) cDt.value = dt;
                }

                cMttr.numFmt = '0.00';
                cMtbf.numFmt = '0.00';
                cDt.numFmt = '0.00';
                [cMttr, cMtbf, cDt].forEach(c => {
                    c.alignment = { vertical: 'middle', horizontal: 'right' };
                    c.font = { size: 9 };
                });
            });

            for (let c = 1; c <= numCols; c++) {
                const cell = row.getCell(c);
                cell.border = this._borde();
                if (banda) {
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + this.COLOR.bandaSuave } };
                }
            }

            fila++;
        });

        // --- Fila PROMEDIOS (promedio simple de líneas con información) ---
        const prom = ws.getRow(fila);
        const celdaProm = prom.getCell(1);
        celdaProm.value = 'PROMEDIOS';
        celdaProm.font = { bold: true, size: 9 };
        celdaProm.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

        periodos.forEach((p, i) => {
            const valores = lineas
                .map(l => indice[`${l}|${p.anio}|${p.mes}`])
                .filter(r => !!r);

            const base = i * 3 + 2;
            const mttr = this._promedio(valores.map(r => this._mttr(r)));
            const mtbf = this._promedio(valores.map(r => this._mtbf(r)));
            const dt = this._promedio(valores.map(r => this._dt(r)));

            const cMttr = prom.getCell(base);
            const cMtbf = prom.getCell(base + 1);
            const cDt = prom.getCell(base + 2);

            if (mttr !== null) cMttr.value = mttr;
            if (mtbf !== null) cMtbf.value = mtbf;
            if (dt !== null) cDt.value = dt;

            cMttr.numFmt = '0.00';
            cMtbf.numFmt = '0.00';
            cDt.numFmt = '0.00';
        });

        for (let c = 1; c <= numCols; c++) {
            const cell = prom.getCell(c);
            cell.border = this._borde();
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + this.COLOR.promedios } };
            cell.font = c === 1
                ? { bold: true, size: 10, color: { argb: 'FF' + this.COLOR.azulOscuro } }
                : { bold: true, size: 9 };
        }
        fila++;

        // --- Notas ---
        const notas = [
            'PROMEDIOS = promedio simple de las líneas CON información de cada mes; excluye las celdas vacías (no divide entre líneas sin bitácora).',
            'Mes sin fallas (bitácora capturada sin OT correctivas): MTTR = 0, MTBF = Tiempo disponible del mes y Disponibilidad técnica = 100 %.',
            'Disponibilidad técnica (DT) = MTBF / (MTBF + MTTR) × 100. No es la Disponibilidad del OEE (esa se incluye en la hoja Detalle).',
            'MTTR = horas de paro por correctivo / OT correctivas. MTBF = (Tiempo disponible − horas de paro) / OT correctivas.'
        ];
        notas.forEach(n => {
            ws.mergeCells(fila, 1, fila, numCols);
            const c = ws.getCell(fila, 1);
            c.value = n;
            c.font = { size: 8, italic: true, color: { argb: 'FF' + this.COLOR.grisNota } };
            c.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };
            ws.getRow(fila).height = 14;
            fila++;
        });

        // --- Anchos ---
        ws.getColumn(1).width = 24;
        for (let i = 0; i < periodos.length * 3; i++) {
            ws.getColumn(2 + i).width = 12;
        }

        this._configImpresion(ws, '4:5');
    }

    _promedio(valores) {
        const v = (valores || []).filter(x => x !== null && x !== undefined && !isNaN(x));
        if (v.length === 0) return null;
        return v.reduce((a, b) => a + b, 0) / v.length;
    }

    // ---------------------------------------------------------------
    // Hoja Detalle (una fila por proceso / mes / línea)
    // ---------------------------------------------------------------
    _hojaDetalle(workbook, filas, periodos, data, planta, procesos) {
        const ws = workbook.addWorksheet('Detalle', {
            views: [{ state: 'frozen', xSplit: 3, ySplit: 4, showGridLines: false }]
        });

        const cols = [
            { titulo: 'Proceso', ancho: 14 },
            { titulo: 'Mes (MM/AAAA)', ancho: 13 },
            { titulo: 'Línea', ancho: 22 },
            { titulo: 'T. programado (h)', ancho: 13 },
            { titulo: 'T. disponible (h)', ancho: 13 },
            { titulo: 'T. productivo (h)', ancho: 13 },
            { titulo: 'Horas de paro (h)', ancho: 13 },
            { titulo: '# OT correctivas', ancho: 11 },
            { titulo: 'MTTR (h)', ancho: 10 },
            { titulo: 'MTBF (h)', ancho: 10 },
            { titulo: 'Disponibilidad técnica (%)', ancho: 14 },
            { titulo: 'Disp. OEE (%)', ancho: 11 },
            { titulo: 'Rendimiento (%)', ancho: 12 },
            { titulo: 'Calidad (%)', ancho: 11 },
            { titulo: 'OEE (%)', ancho: 10 }
        ];
        const numCols = cols.length;

        ws.mergeCells(1, 1, 1, numCols);
        const t = ws.getCell(1, 1);
        t.value = 'DETALLE POR PROCESO, MES Y LÍNEA';
        t.font = { bold: true, size: 13, color: { argb: 'FFFFFFFF' } };
        t.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + this.COLOR.azulOscuro } };
        t.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
        ws.getRow(1).height = 26;

        ws.mergeCells(2, 1, 2, numCols);
        const s = ws.getCell(2, 1);
        s.value = this._subtitulo(data, planta);
        s.font = { size: 9, italic: true, color: { argb: 'FF' + this.COLOR.grisTexto } };
        s.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
        ws.getRow(2).height = 18;

        ws.mergeCells(3, 1, 3, numCols);
        const l = ws.getCell(3, 1);
        l.value = 'Solo aparecen las combinaciones con bitácora capturada. La Disponibilidad del OEE (tiempo productivo / tiempo disponible ponderado por capacidad) se incluye aquí únicamente como referencia.';
        l.font = { size: 8, color: { argb: 'FF' + this.COLOR.grisNota } };
        l.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };
        ws.getRow(3).height = 22;

        const filaHeader = 4;
        const rowHeader = ws.getRow(filaHeader);
        rowHeader.height = 30;
        cols.forEach((c, i) => {
            const cell = rowHeader.getCell(i + 1);
            cell.value = c.titulo;
            cell.font = { bold: true, size: 9, color: { argb: 'FFFFFFFF' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + this.COLOR.azul } };
            cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
            cell.border = this._borde();
            ws.getColumn(i + 1).width = c.ancho;
        });

        const ordenProceso = {};
        (procesos || []).forEach((p, i) => { ordenProceso[String(p.Clave).toUpperCase()] = p.Orden || (i + 1); });

        const ordenadas = filas.slice().sort((a, b) => {
            const oa = ordenProceso[String(a.PROCESO).toUpperCase()] || 99;
            const ob = ordenProceso[String(b.PROCESO).toUpperCase()] || 99;
            if (oa !== ob) return oa - ob;
            if (a.ANIO !== b.ANIO) return a.ANIO - b.ANIO;
            if (a.MES !== b.MES) return a.MES - b.MES;
            return this._ordenLinea(a.LINEA || '', b.LINEA || '');
        });

        let fila = filaHeader + 1;
        ordenadas.forEach((f, idx) => {
            const row = ws.getRow(fila);
            const nombreProceso = this._nombreProceso(f.PROCESO, f.PROCESO);

            const valores = [
                nombreProceso,
                `${String(f.MES).padStart(2, '0')}/${f.ANIO}`,
                String(f.LINEA || '').trim(),
                this._num(f.HORAS_PROGRAMADAS),
                this._num(f.TIEMPO_DISPONIBLE),
                this._num(f.TIEMPO_PRODUCTIVO),
                this._num(f.HORAS_PARO),
                this._num(f.N_OTMC),
                this._mttr(f),
                this._mtbf(f),
                this._dt(f),
                f.DISPONIBILIDAD === null || f.DISPONIBILIDAD === undefined ? null : this._num(f.DISPONIBILIDAD),
                f.RENDIMIENTO === null || f.RENDIMIENTO === undefined ? null : this._num(f.RENDIMIENTO),
                f.CALIDAD === null || f.CALIDAD === undefined ? null : this._num(f.CALIDAD),
                f.OEE === null || f.OEE === undefined ? null : this._num(f.OEE)
            ];

            valores.forEach((v, i) => {
                const cell = row.getCell(i + 1);
                if (v !== null && v !== undefined) cell.value = v;
                const esTexto = i < 3;
                cell.font = { size: 9, bold: esTexto };
                cell.alignment = {
                    vertical: 'middle',
                    horizontal: esTexto ? 'left' : 'right',
                    indent: esTexto ? 1 : 0
                };
                cell.border = this._borde();
                if (idx % 2 === 1) {
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + this.COLOR.bandaSuave } };
                }
                // horas y porcentajes
                if (i >= 3 && i <= 6) cell.numFmt = '0.00';
                if (i === 7) cell.numFmt = '0';
                if (i === 8 || i === 9) cell.numFmt = '0.00';
                if (i >= 10 && i <= 14) cell.numFmt = '0.00';
            });

            fila++;
        });

        const ultimaFila = fila - 1;
        if (ultimaFila > filaHeader) {
            // El rango del autofiltro debe incluir las filas de datos; si solo
            // abarca el encabezado, Excel no filtra nada.
            ws.autoFilter = {
                from: { row: filaHeader, column: 1 },
                to: { row: ultimaFila, column: numCols }
            };
        }

        this._configImpresion(ws, `${filaHeader}:${filaHeader}`);
    }
}

// ========================================
// INICIALIZACIÓN
// ========================================
$(document).ready(function () {
    const app = new MetricasApp();
    app.inicializar();
});