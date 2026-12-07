// ========================================
// GESTOR DE UI
// ========================================
class UIManager {
    static inicializarUI() {
        $("#ProduccionContainer").addClass("selected");
        $("#ProduccionContainer a").addClass("whiteText");
        $("#produccion-collapse").addClass("show");
        $("#RegistroProduccionCorrugadoURL").addClass("selected-item");
        $('body').css('overflow', 'hidden');
        $(".main-container").css('padding-top', '10px');
        $(".filtros-panel").css('padding-top', '0px');
        $(".filtros-panel").css('padding-bottom', '0px');
        // ========================================
        // COLAPSO PANEL FILTROS
        // ========================================
        const elColapso = document.getElementById('colapseFiltros');
        const btnColapso = document.getElementById('btnColapsoFiltros');

        elColapso.addEventListener('hide.bs.collapse', () => {
            btnColapso.classList.add('colapsado');
            document.getElementById('iconoColapsoFiltros')
                .classList.replace('bi-dash-square-fill', 'bi-plus-square-fill');
            $(".filtros-panel").css('padding-top', '0px');
            $(".filtros-panel").css('padding-bottom', '0px');
            $("#colapse-title").css("visibility", "visible");
        });

        elColapso.addEventListener('show.bs.collapse', () => {
            btnColapso.classList.remove('colapsado');
            document.getElementById('iconoColapsoFiltros')
                .classList.replace('bi-plus-square-fill', 'bi-dash-square-fill');
            $(".filtros-panel").css('padding', '0.1rem 1.4rem');
            $(".filtros-panel").css('padding-bottom', '8px');
            $("#colapse-title").css("visibility", "hidden");
        });

        UIManager.ajustarAlturaCard();
        $('#FiltroFechaInicio').val(DateUtils.obtenerFechaActual());
        $('#FiltroFechaFin').val(DateUtils.obtenerFechaActual());

        console.log('✅ UI PVC inicializada');
    }

    static ajustarAlturaCard() {
        const $card = $(".card").first();
        const $footer = $("footer");

        if ($card.length === 0) return;

        const calcularAltura = () => {
            const offsetCard = $card.offset().top;
            const alturaVentana = $(window).height();

            // Si hay footer visible, restamos su altura + margen
            const alturaFooter = $footer.length > 0 ? $footer.outerHeight(true) : 0;

            const nuevaAltura = alturaVentana - offsetCard - alturaFooter - 8; // 12px de margen
            $card.css("height", nuevaAltura + "px");
        };

        // Calcular al cargar
        calcularAltura();

        // Recalcular al cambiar tamaño de ventana
        $(window).off("resize.card").on("resize.card", calcularAltura);
    }
}

// ========================================
// GESTOR DE EVENTOS
// ========================================
class GestionEventosCorrugado {
    constructor() {
        this.URLBase = "Produccion";
        this.datos_usuario = GlobalUtil.getDatosUsuario();
        this.appProduccion =
            new GestionProduccionCorrugado(
                this.datos_usuario,
                this.URLBase
            );
    }

    inicializar() {
        UIManager.inicializarUI();
        this.appProduccion.inicializar();
        console.log('✅ Sistema Completo Corrugado inicializado');
    }
}

// ========================================
// INICIALIZACIÓN
// ========================================
$(document).ready(function () {
    const app = new GestionEventosCorrugado();
    app.inicializar();
});

// ========================================
// APLICACIÓN PRINCIPAL - GESTIÓN PRODUCCIÓN CORRUGADO
// ========================================
class GestionProduccionCorrugado extends GestionProduccionBase {

    constructor(datos_usuario, URLBase) {
        super(datos_usuario, URLBase, 110);
        this.URLBaseMantenimientosCorrectivos = "MantenimientosCorrectivos";
        this.URLBaseMantenimientosPreventivos = "MantenimientosPreventivos";
        this.ID_AREA_CORRECTIVOS = (datos_usuario[0].PLANTA == "1" ? 7 : 7); // 🔥 REVISAR PARA PLANTA 2
        this.ID_AREA_PREVENTIVOS = (datos_usuario[0].PLANTA == "1" ? 7 : 7); // 🔥 REVISAR PARA PLANTA 2
        this.tipoProcesoActual = 'CORRUGADO';

        // 🔥 NUEVO: Mapa de líneas PEAD LISO P2 (igual patrón que PVC)
        // ⚠️ OJO: confirma con el equipo cuáles IDs/nombres de línea corresponden
        // a PEAD Liso en Planta 2 — los de abajo son placeholder, cópialos de
        // como los tengan mapeados en NW para este proceso.
        this.MAPA_LINEAS_INY = {
            1: 'LÍNEA 1 PEAD CORR',
            2: 'LÍNEA 2 PEAD CORR',
            3: 'LÍNEA 3 PEAD CORR',
            4: 'LÍNEA 4 PEAD CORR',
            5: 'LÍNEA 5 PEAD CORR',
            6: 'LÍNEA 6 PEAD CORR',
            7: 'LÍNEA 7 PEAD CORR',
            8: 'LÍNEA 8 PEAD CORR',
        };
    }

    async inicializar() {
        await this.inicializarCommon();

        // 📧 Inicializar gestor de correos
        this.correosManager = new CorreosManagerCorrugado();
        this.correosManager.setAppProduccion(this);
        this.correosManager.inicializar();

        EquiposUtil.llenarLineas(
            this.datos_usuario[0].PLANTA,
            (this.datos_usuario[0].PLANTA == "1" ? 7 : 7), // 🔥 PEAD CORR REVISAR PARA PLANTA 2
            1, //produccion
            "FiltroLinea",
            null,
            null,
            false
        );

        // 🔥 CONSULTAR DATOS
        this.consultarDatos();

        // 🔥 NUEVO: Inicializar HUB para bitácoras
        this.initHubBitacoras();

        console.log('✅ Sistema Corrugado inicializado');
    }

    crearTotalesTemplate() {
        return {
            Mes: null,
            Fecha: null,
            Linea: null,
            Corrugador: null,
            Producto: null,
            Turno: null,
            Grupo: null,
            PesoMinimo: 0,
            TRLiberados: 0,
            ProduccionNeta: 0,
            PesoEstandar: 0,
            PorcentajeSobrepeso: 0,
            ScrapSinCorteSierra: 0,
            ScrapCorteSierra: 0,
            ScrapTotal: 0,
            PorcentajeScrapSinCorte: 0,
            PorcentajeScrapCorte: 0,
            KgReproceso: 0,
            Carbonato: 0,
            HorasProgramadas: 0,
            MantenimientoPreventivo: 0,
            ControlInventarios: 0,
            FaltaEnergia: 0,
            FaltaMateriaPrima: 0,
            PreparacionCambio: 0,
            ArranqueEstabilizacion: 0,
            TiempoMttoCorrectivosArranque: 0,
            TiempoMuertoCorrectivos: 0,
            TiempoMuertoHerramentales: 0,
            CambioMoldeSetupExcesos: 0,
            TiempoMuertoArrancar: 0,
            TiempoMuertoProceso: 0,
            TiempoDisponible: 0,
            TiempoProductivo: 0,
            DisponibilidadPorcentaje: 0,
            KgPorTiempoDisponible: 0,
            KgHrLinea: null,
            KgHrProducto: null,
            KgNetosHrReales: 0,
            PorcentajeRendimiento: 0,
            PorcentajeCalidad: 0,
            PorcentajeOEE: 0,
            PorcentajeEficienciaProducto: 0,
            ObjetivoEficiencia: 91,
            EficienciaOperativa: 0
        };
    }

    cargarDatosIniciales() {
        this.datosOriginales = [
            {
                id: 1,
                OTMP: null,
                OTMC: null,
                ID_PRODUCTO_TERMINADO: null,
                Mes: null,
                Fecha: null,
                Linea: null,
                Corrugador: null,
                Producto: null,
                Turno: null,
                Grupo: null,
                PesoMinimo: 0,
                TRLiberados: null,
                ProduccionNeta: null,
                PesoEstandar: 0,
                PorcentajeSobrepeso: 0,
                ScrapSinCorteSierra: null,
                ScrapCorteSierra: null,
                ScrapTotal: 0,
                PorcentajeScrapSinCorte: 0,
                PorcentajeScrapCorte: 0,
                KgReproceso: null,
                Carbonato: null,
                HorasProgramadas: null,
                MantenimientoPreventivo: null,
                ControlInventarios: null,
                FaltaEnergia: null,
                FaltaMateriaPrima: null,
                PreparacionCambio: null,
                ArranqueEstabilizacion: null,
                TiempoMttoCorrectivosArranque: null,
                TiempoMuertoCorrectivos: null,
                TiempoMuertoHerramentales: null,
                CambioMoldeSetupExcesos: null,
                TiempoMuertoArrancar: null,
                TiempoMuertoProceso: null,
                TiempoDisponible: 0,
                TiempoProductivo: 0,
                DisponibilidadPorcentaje: 0,
                KgPorTiempoDisponible: 0,
                KgHrLinea: null,
                KgHrProducto: null,
                KgNetosHrReales: 0,
                PorcentajeRendimiento: 0,
                PorcentajeCalidad: 0,
                PorcentajeOEE: 0,
                PorcentajeEficienciaProducto: 0,
                ObjetivoEficiencia: 91,
                EficienciaOperativa: 0
            }
        ];

        this.inicializarGrid();

        setTimeout(() => {
            $("#tablaProduccion").removeClass("d-none");
        }, 1000);
    }

    formatearDatos(datos) {
        if (!datos || datos.length === 0) return [];

        return datos.map(item => {
            const fila = {
                id: item.ID_REGISTRO || Date.now(),
                ID_REGISTRO: item.ID_REGISTRO,
                MODO: item.MODO || null,
                FECHA_INICIO_RANGO: item.FECHA_INICIO_RANGO ? String(item.FECHA_INICIO_RANGO).split('T')[0] : null,
                FECHA_FIN_RANGO: item.FECHA_FIN_RANGO ? String(item.FECHA_FIN_RANGO).split('T')[0] : null,
                TOKEN: item.TOKEN || null,
                CLAVE_SYNC: item.CLAVE_SYNC || null,
                ORIGEN: item.ORIGEN || null,
                OTMC: this.normalizarListaOTTexto(item.OTMC),
                OTMP: this.normalizarListaOTTexto(item.OTMP),
                ID_PRODUCTO_TERMINADO: item.ID_PRODUCTO_TERMINADO,
                ID_PARO: this.normalizarListaOTTexto(item.ID_PARO),
                Fecha: item.FECHA ? String(item.FECHA).split('T')[0] : null,
                Linea: item.LINEA,
                Corrugador: item.CORRUGADOR,
                Producto: item.PRODUCTO,
                Turno: item.TURNO,
                Grupo: item.GRUPO,
                Comentarios: item.COMENTARIOS,
                HorasProgramadas: item.HORAS_PROGRAMADAS,
                MantenimientoPreventivo: item.MANTENIMIENTO_PREVENTIVO,
                ControlInventarios: item.CONTROL_INVENTARIOS,
                FaltaEnergia: item.FALTA_ENERGIA,
                FaltaMateriaPrima: item.FALTA_MATERIA_PRIMA,
                PreparacionCambio: item.PREPARACION_CAMBIO,
                ArranqueEstabilizacion: item.ARRANQUE_ESTABILIZACION,
                Mes: item.MES || this.obtenerNombreMes(item.FECHA),
                PesoMinimo: item.PESO_MINIMO || 0,
                TRLiberados: item.TRLIBERADOS,
                ProduccionNeta: item.PRODUCCION_NETA,
                PesoEstandar: item.PESO_ESTANDAR,
                PorcentajeSobrepeso: item.PORCENTAJE_SOBREPESO,
                ScrapSinCorteSierra: item.SCRAP_SIN_CORTE_SIERRA,
                ScrapCorteSierra: item.SCRAP_CORTE_SIERRA,
                ScrapTotal: item.SCRAP_TOTAL,
                PorcentajeScrapSinCorte: item.PORCENTAJE_SCRAP_SIN_CORTE,
                PorcentajeScrapCorte: item.PORCENTAJE_SCRAP_CORTE,
                KgReproceso: item.KG_REPROCESO,
                Carbonato: item.CARBONATO,
                TiempoMttoCorrectivosArranque: item.TIEMPO_MTTO_CORRECTIVOS_ARRANQUE,
                TiempoMuertoCorrectivos: item.TIEMPO_MUERTO_CORRECTIVOS,
                TiempoMuertoHerramentales: item.TIEMPO_MUERTO_HERRAMENTALES,
                CambioMoldeSetupExcesos: item.CAMBIO_MOLDE_SETUP_EXCESOS,
                TiempoMuertoArrancar: item.TIEMPO_MUERTO_ARRANCAR,
                TiempoMuertoProceso: item.TIEMPO_MUERTO_PROCESO,
                TiempoDisponible: item.TIEMPO_DISPONIBLE,
                TiempoProductivo: item.TIEMPO_PRODUCTIVO,
                KgHrLinea: item.KG_HR_LINEA,
                KgHrProducto: item.KG_HR_PRODUCTO,
                ObjetivoEficiencia: item.OBJETIVO_EFICIENCIA ?? 91,
                DisponibilidadPorcentaje: item.DISPONIBILIDAD_PORCENTAJE,
                KgPorTiempoDisponible: item.KG_POR_TIEMPO_DISPONIBLE,
                KgNetosHrReales: item.KG_NETOS_HR_REALES,
                PorcentajeRendimiento: item.PORCENTAJE_RENDIMIENTO,
                PorcentajeCalidad: item.PORCENTAJE_CALIDAD,
                PorcentajeOEE: item.PORCENTAJE_OEE,
                PorcentajeEficienciaProducto: item.PORCENTAJE_EFICIENCIA_PRODUCTO,
                EficienciaOperativa: item.EFICIENCIA_OPERATIVA,
            };

            // 🔥 NUEVO: Identificar origen y asignar emoji
            if (item.OTMC && item.OTMC.toString().trim() !== '') {
                fila._origen = 'CORRECTIVO';
                fila._marcador = '🔧';
                fila._rowClass = 'row-correctivo';
            } else if (item.OTMP && item.OTMP.toString().trim() !== '') {
                fila._origen = 'PREVENTIVO';
                fila._marcador = '🛠️';
                fila._rowClass = 'row-preventivo';
            } else if (item.ID_PRODUCTO_TERMINADO && item.ID_PRODUCTO_TERMINADO.toString().trim() !== '') {
                fila._origen = 'PRODUCTO_TERMINADO';
                fila._marcador = '📦';
                fila._rowClass = 'row-producto-terminado';
            } else if (item.ID_PARO && item.ID_PARO.toString().trim() !== '') {
                fila._origen = 'PARO_MANUAL';
                fila._marcador = '🚫';
                fila._rowClass = 'row-paro';
            }

            return fila;
        });
    }

    async consultarDatos() {

        try {

            GlobalUtil.mostrarLoader(true);
            $("#tablaProduccion").addClass("d-none");
            let Planta = this.datos_usuario[0].PLANTA;
            let FiltroFechaInicio = $("#FiltroFechaInicio").val() || null;
            let FiltroFechaFin = $("#FiltroFechaFin").val() || null;
            let FiltroPlanta = Planta;
            let FiltroLinea = $("#FiltroLinea").val() || null;
            let FiltroTurno = $("#FiltroTurno").val() || null;
            let FiltroProducto = $("#FiltroProducto").val() || '';
            this.guardarFiltrosAplicados();
            $("#mesActual").text(this.formatearRangoFechas(FiltroFechaInicio, FiltroFechaFin));

            const response = await $.ajax({
                url: `/${this.URLBase}/GetTiemposMuertosCorrugado`,
                type: "GET",
                data: {
                    FiltroFechaInicio: FiltroFechaInicio,
                    FiltroFechaFin: FiltroFechaFin,
                    FiltroPlanta: Planta,
                    FiltroLinea: FiltroLinea,
                    FiltroTurno: FiltroTurno,
                    FiltroProducto: FiltroProducto
                }
            });

            let datosFormateados = [];
            let hayDatosOriginales = false;

            if (response.Status === "OK") {
                const datos = JSON.parse(response.Data);
                // ✅ NUEVO: Guardar datos formateados ANTES de cargar en grid
                datosFormateados = this.formatearDatos(datos);
                hayDatosOriginales = datosFormateados.length > 0;
                if (hayDatosOriginales) {
                    this.gridApi.setRowData(datosFormateados);
                    this.inicializarTooltipsGrid();
                }
            } else {
                //AlertManager.mostrar(response.Message, "info");
                this.gridApi.setRowData([]);
            }

            // 🔥 NUEVO: Si se encontraron datos, colapsar automáticamente el panel de filtros
            if (hayDatosOriginales) {
                const elColapso = document.getElementById('colapseFiltros');
                if (elColapso && elColapso.classList.contains('show')) {
                    new bootstrap.Collapse(elColapso, { toggle: false }).hide();
                }
            }

            // 🔥 Correctivos se agregan ANTES de pintar totales
            // ✅ NUEVO: Pasar datosFormateados para acumular ANTES de agregar al grid
            const seAgregaronCorrectivos = await this.traerCorrectivosCerrados(FiltroFechaInicio, FiltroFechaFin, FiltroLinea, datosFormateados);

            // 🔥 NUEVO: Preventivos se agregan también
            // ✅ IMPORTANTE: También pasar datosFormateados para acumular preventivos
            const seAgregaronPreventivos = await this.traerPreventivosCerrados(FiltroFechaInicio, FiltroFechaFin, FiltroLinea, datosFormateados);

            // 🟦 NUEVO: Paros de producción se agregan también
            // ✅ IMPORTANTE: También pasar datosFormateados para acumular paros
            const seAgregaronParos = await this.traerParosProduccionCerrados(FiltroFechaInicio, FiltroFechaFin, FiltroLinea, datosFormateados);

            // Productos terminados NWSCALE: solo si el usuario lo solicita
            let seAgregaronProductosTerminados = false;
            if ($('#chkIncluirNWSCALE').is(':checked')) {
                const turnoNWSCALE = FiltroTurno || '0'; // "Todos" = 0 (día completo)
                const hoy = new Date(); hoy.setHours(0, 0, 0, 0);

                const fIni = FiltroFechaInicio ? new Date(FiltroFechaInicio + 'T00:00:00') : null;

                const fFin = FiltroFechaFin ? new Date(FiltroFechaFin + 'T00:00:00') : null;

                const esRangoNWSCALE = !!(fIni && fFin && fFin > fIni && fIni < hoy);

                const modoNWSCALE = esRangoNWSCALE ? 'RANGO' : 'DIA';

                const rangoIni = esRangoNWSCALE ? FiltroFechaInicio : null;

                const rangoFin = esRangoNWSCALE ? FiltroFechaFin : null;


                const productosTerminados = await this.ObtenerProductoTerminado(FiltroFechaInicio, FiltroFechaFin, turnoNWSCALE, 'PCORR');

                seAgregaronProductosTerminados = await this.agregarProductosTerminadosAlGrid(productosTerminados, turnoNWSCALE, false, modoNWSCALE, rangoIni, rangoFin);
            }


            // If no hay datos originales, correctivos, preventivos, paros NI productos terminados, mostramos placeholder
            if (!hayDatosOriginales && !seAgregaronCorrectivos && !seAgregaronPreventivos && !seAgregaronProductosTerminados && !seAgregaronParos) {
                this.gridApi.setRowData([]);
            }

            // ✅ NUEVO: Reordenar todo el grid por línea antes de pintar totales
            this.reordenarGridPorLinea();

            // 🔥 AHORA sí, una sola vez, al final de todo
            this.agregarFilaTotales();

        } catch (error) {

            console.error(error);
            AlertManager.mostrar("Error al consultar datos", "danger");

        } finally {
            setTimeout(() => {
                $("#tablaProduccion").removeClass("d-none");
            }, 1000);
            setTimeout(() => {
                GlobalUtil.mostrarLoader(false);
            }, 1000);
        }

    }

    reordenarGridPorLinea() {
        const todasLasFilas = [];
        this.gridApi.forEachNode(node => {
            if (node.data?.id !== 'TOTALES') {
                todasLasFilas.push(node.data);
            }
        });

        todasLasFilas.sort((a, b) => {
            const extraerNumero = (linea) => {
                if (!linea) return 9999;
                const match = linea.match(/\d+/);
                return match ? parseInt(match[0]) : 9999;
            };
            return extraerNumero(a.Linea) - extraerNumero(b.Linea);
        });

        this.gridApi.setRowData(todasLasFilas);
    }

    // ========================================
    // ✅ FIX: agregarFilaTotales idempotente — siempre quita la vieja y agrega al final
    // ========================================
    agregarFilaTotales() {
        if (!this.gridApi) return;
        const totales = this.obtenerTotalesGrid();
        this.gridApi.setPinnedBottomRowData([totales]);
    }

    // ========================================
    // SIGNALR HUB - BITÁCORAS (TABLA PRODUCCIÓN)
    // ========================================
    initHubBitacoras() {
        const self = this;
        const hub = $.connection.mantenimientoHub;
        let reconnectDelay = 5000;
        let modalActualizacion = null;

        const miRol = self.datos_usuario[0].TIPOUSUARIO;

        // ── Mapeo de mensajes dinámicos por tipo de actualización ──
        const mensajesPorTipo = {
            'CORRECTIVOS': {
                titulo: 'Se completaron nuevas órdenes de mantenimientos correctivos',
                descripcion: 'Se han completado nuevas órdenes de mantenimientos correctivos que generaron tiempo muerto desde tu última carga.'
            },
            'PREVENTIVOS': {
                titulo: 'Se completaron nuevas órdenes de mantenimientos preventivos',
                descripcion: 'Se han completado nuevas órdenes de mantenimientos preventivos desde tu última carga.'
            },
            'PAROS_MANUALES': {
                titulo: 'Se han registrado nuevos paros manuales de producción',
                descripcion: 'Se han registrado nuevos paros manuales de producción desde tu última carga.'
            }
        };

        // ── Inicializar modal una sola vez ──
        const $modalEl = document.getElementById('actualizacionDatosModalBitacoras');
        if ($modalEl) {
            modalActualizacion = new bootstrap.Modal($modalEl, { backdrop: 'static', keyboard: false });

            document.getElementById('btnConfirmarActualizacionBitacoras')
                .addEventListener('click', function () {
                    modalActualizacion.hide();

                    // 🔥 NUNCA cerrar modales de captura ajenos al aviso
                    // (antes se cerraban TODOS los `.modal.show`, lo que
                    // destruía una firma o una captura en curso).
                    if (hayCapturaEnCurso() || hayCambiosSinGuardar()) {
                        avisoPendiente = { tipo: ultimoTipoAviso };
                        console.info('🔔 Recarga de bitácoras diferida: hay captura o cambios sin guardar.');
                        return;
                    }

                    self.consultarDatos();
                });
        }

        // ========================================
        // 📡 EVENTO PARA BITÁCORAS
        // ========================================
        // ========================================
        // 🧠 REGLAS DEL AVISO DE BITÁCORAS
        // - Sólo se avisa a los roles que consumen la bitácora y que no
        //   hicieron el cambio (mismo criterio que Correctivos).
        // - El aviso NUNCA cierra ni interrumpe un modal de captura.
        // - Si hay captura en curso o cambios sin guardar, el aviso se
        //   ENCOLA y se muestra cuando el usuario termine.
        // ========================================
        const ROLES_BITACORAS = ['Produccion', 'SupervisorProduccion', 'AdminMtto', 'Administrador', 'SupervisorMantenimiento'];

        // Modales que son sólo avisos (no cuentan como captura)
        const MODALES_AVISO = ['actualizacionDatosModalBitacoras'];

        const debeRecibirAviso = (rolQueCambio) =>
            ROLES_BITACORAS.indexOf(miRol) !== -1 && miRol !== rolQueCambio;

        // ¿Hay un modal de captura abierto? (firmas, correo, edición...)
        const hayCapturaEnCurso = () => Array.from(document.querySelectorAll('.modal.show'))
            .some(function (m) { return MODALES_AVISO.indexOf(m.id) === -1; });

        // ¿Hay cambios del grid sin guardar?
        const hayCambiosSinGuardar = () => Array.isArray(self.cambiosPendientes) && self.cambiosPendientes.length > 0;

        let avisoPendiente = null;
        let ultimoTipoAviso = 'CORRECTIVOS';

        // Muestra el aviso (o recarga directo si la vista no tiene el modal)
        const mostrarAviso = (tipo) => {
            if ($modalEl && mensajesPorTipo[tipo]) {
                const mensaje = mensajesPorTipo[tipo];

                const $subtituloEl = $modalEl.querySelector('.modal-subtitle-custom');
                if ($subtituloEl) $subtituloEl.textContent = mensaje.titulo;

                const $alertEl = $modalEl.querySelector('.alert');
                if ($alertEl) {
                    $alertEl.innerHTML = `
                        <i class="bi bi-info-circle-fill mt-1 flex-shrink-0"></i>
                        <div>
                            <strong>Se detectaron cambios</strong> en la bitácora de producción.<br>
                            ${mensaje.descripcion}<br>
                            ¿Deseas recargar la tabla ahora para ver la información actualizada?
                        </div>
                    `;
                }
            }

            if (modalActualizacion) {
                modalActualizacion.show();
            } else {
                self.consultarDatos();
            }
        };

        // Al cerrar cualquier modal, si ya no hay captura en curso se muestra el aviso pendiente
        const flushAvisoPendiente = () => {
            if (!avisoPendiente) return;
            if (hayCapturaEnCurso() || hayCambiosSinGuardar()) return;

            const tipo = avisoPendiente.tipo;
            avisoPendiente = null;

            // Se espera a que termine la transición del modal que se está cerrando
            setTimeout(function () {
                if ($modalEl && $modalEl.classList.contains('show')) return;
                if (hayCapturaEnCurso() || hayCambiosSinGuardar()) {
                    avisoPendiente = { tipo: tipo };
                    return;
                }
                mostrarAviso(tipo);
            }, 350);
        };

        if (!self._bitacorasFlushBound) {
            self._bitacorasFlushBound = true;
            $(document).on('hidden.bs.modal', flushAvisoPendiente);
        }

        hub.client.actualizarTablaBitacoras = function (rolQueCambio, tipoActualizacion = 'CORRECTIVOS') {
            console.warn("📡 Actualización de Bitácoras desde SignalR | Origen:", rolQueCambio || "desconocido", "| Tipo:", tipoActualizacion);

            if ($modalEl && $modalEl.classList.contains('show')) return;

            // 🔕 Filtro por rol: sólo los consumidores de la bitácora
            if (!debeRecibirAviso(rolQueCambio)) {
                console.info("🔕 Aviso de bitácoras ignorado — no corresponde al rol:", miRol);
                return;
            }

            ultimoTipoAviso = tipoActualizacion;

            // 🔔 No interrumpir: se encola y se muestra al terminar
            if (hayCapturaEnCurso() || hayCambiosSinGuardar()) {
                avisoPendiente = { tipo: tipoActualizacion };
                console.info("🔔 Aviso de bitácoras encolado: hay captura o cambios sin guardar.");
                return;
            }

            // Actualizar mensaje dinámico en el modal
            if ($modalEl && mensajesPorTipo[tipoActualizacion]) {
                const mensaje = mensajesPorTipo[tipoActualizacion];

                // Actualizar título del modal
                const $subtituloEl = $modalEl.querySelector('.modal-subtitle-custom');
                if ($subtituloEl) {
                    $subtituloEl.textContent = mensaje.titulo;
                }

                // Actualizar descripción
                const $alertEl = $modalEl.querySelector('.alert');
                if ($alertEl) {
                    $alertEl.innerHTML = `
                        <i class="bi bi-info-circle-fill mt-1 flex-shrink-0"></i>
                        <div>
                            <strong>Se detectaron cambios</strong> en la bitácora de producción.<br>
                            ${mensaje.descripcion}<br>
                            ¿Deseas recargar la tabla ahora para ver la información actualizada?
                        </div>
                    `;
                }
            }

            // Mostrar modal si existe, sino recargar directo
            mostrarAviso(tipoActualizacion);
        };

        // ========================================
        // 🚀 START HUB (con fallback controlado)
        // ========================================
        $.connection.hub.start({
            transport: ['webSockets', 'longPolling']
        }).done(function () {
            console.log("✅ SignalR conectado para Bitácoras | Rol:", miRol);
            console.log("🚗 Transporte:", $.connection.hub.transport.name);
        }).fail(function (error) {
            console.error("❌ Error al conectar SignalR:", error);
        });

        // ========================================
        // 🔄 RECONNECTING
        // ========================================
        $.connection.hub.reconnecting(function () {
            console.warn("🔄 SignalR reconectando...");
        });

        // ========================================
        // 🔁 RECONNECTED — recarga silenciosa
        // ========================================
        $.connection.hub.reconnected(function () {
            console.info("✅ SignalR reconectado | Rol:", miRol);
            self.consultarDatos();
            reconnectDelay = 5000;
        });
    }

    // ========================================
    // Traer correctivos cerrados
    // ========================================
    async traerCorrectivosCerrados(fechaInicio, fechaFin, linea, datosFormateados = []) {

        try {

            GlobalUtil.mostrarLoader(true);

            const response = await $.ajax({
                url: `/${this.URLBaseMantenimientosCorrectivos}/GetMantenimientosCorrectivosPendientes`,
                type: "POST",
                data: {
                    draw: 1,
                    length: 999999,
                    start: 0,
                    "search[value]": "",
                    FiltroSolicitud: "",
                    FiltroFechaInicio: fechaInicio,
                    FiltroFechaFin: fechaFin,
                    FiltroArea: this.ID_AREA_CORRECTIVOS,
                    FiltroLinea: linea || "",
                    FiltroOrdenTrabajo: "",
                    FiltroPlanta: this.datos_usuario[0].PLANTA,
                    FiltroEstatusOT: "4",
                    FiltroExcluirSincronizadosPEADCORR: "S"
                }
            });

            const correctivos = response.data || [];

            if (correctivos.length === 0) {
                return false;
            }

            // ✅ NUEVO: Acumular correctivos en los datos formateados IN-MEMORY
            // Solo se sincronizan los correctivos con las 2 firmas (tecnico + supervisor).
            // Estatus 4 se alcanza con la firma del tecnico; el SP ya calcula
            // OrdenTrabajoFinalizada='SI' unicamente con ambas firmas capturadas.
            const correctivosConFirmas = correctivos.filter(
                c => String(c.OrdenTrabajoFinalizada || '').trim().toUpperCase() === 'SI'
            );

            // Solo los que caen dentro del rango consultado: el SP puede devolver OTs
            // creadas fuera del rango pero cerradas por el tecnico dentro de el (la
            // fila se pinta con la hora fin del tecnico).
            const correctivosEnRango = correctivosConFirmas.filter(c => {
                const fechaFila = this.parsearFechaCorrectivo(c.HoraFin || c.FechaCreacion);
                if (!fechaFila) return false;
                const okInicio = !fechaInicio || fechaFila >= fechaInicio;
                const okFin = !fechaFin || fechaFila <= fechaFin;
                return okInicio && okFin;
            });

            if (correctivosEnRango.length === 0) {
                return false;
            }

            return this.agregarCorrectivosAlGridEnMemoria(correctivosEnRango, datosFormateados);

        } catch (error) {

            console.error(error);
            AlertManager.mostrar("Error al consultar mantenimientos correctivos", "danger");
            return false;

        } finally {
            GlobalUtil.mostrarLoader(false);
        }
    }

    parsearFechaCorrectivo(fechaTexto) {
        if (!fechaTexto) return null;
        // ISO (HORA_INICIO / HORA_FIN del tecnico)
        if (String(fechaTexto).includes('-')) {
            return String(fechaTexto).split('T')[0];
        }
        const [fechaParte] = fechaTexto.split(' ');
        const [dia, mes, anio] = fechaParte.split('/');
        if (!dia || !mes || !anio) return null;
        return `${anio}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
    }

    // 🆕 REEMPLAZAR agruparCorrectivos en GestionProduccionCorrugado
    agruparCorrectivos(correctivos) {
        const grupos = {};

        correctivos.forEach(item => {
            // Fecha de la fila: dia en que el tecnico cerro la OT (HORA_FIN), igual que
            // en preventivos. Si la OT no trae hora fin (historico sin captura), se
            // conserva la fecha de creacion de la solicitud.
            const fecha = this.parsearFechaCorrectivo(item.HoraFin || item.FechaCreacion);

            // 🆕 Corrugado no tiene Herramental separado — todo va a TiempoMuertoCorrectivos
            // Si el equipo de la OT es HERRAMENTALES va a la columna Herramental
            const tipoTiempo = (item.Clasificacion === 'HERRAMENTALES')
                ? 'TiempoMuertoHerramentales'
                : 'TiempoMuertoCorrectivos';

            const lineaEncontrada = this.listaLineas.find(
                l => String(l.value) === String(item.IdLineaProduccion)
            );
            const nombreLinea = lineaEncontrada ? lineaEncontrada.label : null;

            const clave = `${fecha}|${nombreLinea}|${tipoTiempo}`;

            if (!grupos[clave]) {
                grupos[clave] = {
                    fecha,
                    nombreLinea,
                    tipoTiempo,
                    tiempoTotal: 0,
                    otmcList: [],
                    items: [],
                    sinLinea: false
                };
            }

            // ✅ Tiempo muerto = Hora Inicio Técnico → Hora Fin Técnico.
            //    No usar HORA_APERTURA (momento en que se registró la OT) ni
            //    HORA_CIERRE_MAN: el técnico puede capturar la orden después de
            //    terminar y el helper la recorta a 0. Si la OT no trae hora inicio
            //    del técnico se usa la apertura como respaldo.
            const duracionHrs = Number(GlobalUtil.calcularDiferenciaHoras(item.HoraInicio || item.HoraApertura, item.HoraFin)) || 0;
            grupos[clave].tiempoTotal += duracionHrs;
            grupos[clave].otmcList.push(item.NumeroOrden);
            grupos[clave].items.push(item);

            if (!nombreLinea) grupos[clave].sinLinea = true;
        });

        return Object.values(grupos);
    }

    // ✅ NUEVO: Agregar correctivos a los datos EN MEMORIA (antes de setRowData)
    agregarCorrectivosAlGridEnMemoria(correctivos, datosFormateados) {
        // ✅ SI datosFormateados está vacío, lo inicializamos como array vacío
        if (!datosFormateados) {
            datosFormateados = [];
        }

        const otmcYaEnDatos = new Set();

        // 🔍 Recopilar OTMCs ya presentes en datosFormateados
        datosFormateados.forEach(fila => {
            this.normalizarListaOT(fila.OTMC).forEach(o => otmcYaEnDatos.add(o));
        });

        console.log('💾 OTMCs ya en datos:', [...otmcYaEnDatos]);

        // 🔍 Filtrar correctivos que NO estén ya en datos
        const correctivosNuevos = correctivos.filter(
            item => !otmcYaEnDatos.has(String(item.NumeroOrden).trim())
        );

        if (correctivosNuevos.length === 0) {
            console.log('ℹ️ Todos los correctivos ya estaban en datos, nada que agregar');
            return false;
        }

        console.log(`📥 Agregando ${correctivosNuevos.length} correctivos a datos en memoria`);

        // ✅ NUEVO: Agrupar los correctivos nuevos ANTES de procesarlos
        const gruposCorrectivos = this.agruparCorrectivos(correctivosNuevos);
        console.log(`📋 Agrupados en ${gruposCorrectivos.length} grupos únicos (Fecha + Línea + AreaTécnica)`);

        const filasNuevas = [];
        const lineasNoEncontradas = [];

        // ✅ Procesar GRUPOS en lugar de items individuales
        gruposCorrectivos.forEach(grupo => {
            const { fecha, nombreLinea, tipoTiempo, tiempoTotal, otmcList, sinLinea } = grupo;

            if (sinLinea) {
                lineasNoEncontradas.push(...otmcList);
            }

            // 🔍 Buscar fila existente en datosFormateados
            // ✅ IMPORTANTE: Normalizar fecha de fila a formato YYYY-MM-DD (puede venir como ISO: 2026-09-18T00:00:00.000)
            const normalizarFecha = (fechaStr) => {
                if (!fechaStr) return null;
                return typeof fechaStr === 'string' ? fechaStr.split('T')[0] : fechaStr;
            };

            let filaExistente = datosFormateados.find(fila =>
                normalizarFecha(fila.Fecha) === fecha &&
                fila.Linea === nombreLinea &&
                GlobalUtil.esFilaManual(fila)
            );

            console.log(`🔍 Buscando (EN MEMORIA): Fecha="${fecha}" | Línea="${nombreLinea}" | Origen="CORRECTIVO" | Órdenes a agregar: ${otmcList.join(', ')}`);

            if (filaExistente) {
                // ✅ Acumular tiempo en fila existente
                filaExistente[tipoTiempo] = (filaExistente[tipoTiempo] || 0) + tiempoTotal;

                // ✅ Unir OTMCs existentes con las del grupo, sin duplicados
                const otmcActual = this.normalizarListaOT(filaExistente.OTMC);
                const ordenesGrupo = this.normalizarListaOT(otmcList);
                filaExistente.OTMC = [...new Set([...otmcActual, ...ordenesGrupo])].join('|');

                // Recalcular totales de la fila
                this.recalcularFila(filaExistente);

                console.log(`✅ Acumulado a fila existente (${fecha} - ${nombreLinea}): +${tiempoTotal}h en ${tipoTiempo} | Órdenes: ${ordenesGrupo}`);
            } else {
                // ✅ Crear nueva fila
                const nuevaFila = this.crearFilaVacia();

                nuevaFila.id = this.generarIdTemporal();
                // ✅ IMPORTANTE: Guardar todas las órdenes del grupo separadas por |
                nuevaFila.OTMC = this.normalizarListaOTTexto(otmcList);
                nuevaFila.Fecha = fecha;
                nuevaFila[tipoTiempo] = tiempoTotal;

                // ✅ Marcar como correctivo
                nuevaFila._origen = 'CORRECTIVO';
                nuevaFila._marcador = '🔧';
                nuevaFila._rowClass = 'row-correctivo';
                nuevaFila._esNuevo = true;
                nuevaFila.Linea = nombreLinea;

                nuevaFila.Mes = this.obtenerNombreMes(nuevaFila.Fecha);

                // ✅ Recalcular antes de agregar
                this.recalcularFila(nuevaFila);

                filasNuevas.push(nuevaFila);
                console.log(`✅ Nueva fila creada (${fecha} - ${nombreLinea}): ${tiempoTotal}h en ${tipoTiempo} | Órdenes: ${otmcList.join(', ')}`);
            }
        });

        // ✅ Agregar nuevas filas a datosFormateados
        if (filasNuevas.length > 0) {
            datosFormateados.push(...filasNuevas);
            console.log(`📌 Agregadas ${filasNuevas.length} nuevas filas a datosFormateados`);
        }

        if (lineasNoEncontradas.length > 0) {
            AlertManager.mostrar(
                `Las siguientes órdenes no tienen línea reconocida y quedaron sin línea asignada: ${lineasNoEncontradas.join(', ')}`,
                "warning"
            );
        }

        // ✅ IMPORTANTE: Actualizar gridApi con los datos modificados
        this.gridApi.setRowData(datosFormateados);
        this.inicializarTooltipsGrid();

        return filasNuevas.length > 0;
    }

    // ========================================
    // Traer preventivos cerrados
    // ========================================
    async traerPreventivosCerrados(fechaInicio, fechaFin, linea, datosFormateados = []) {

        try {

            GlobalUtil.mostrarLoader(true);

            const response = await $.ajax({
                url: `/${this.URLBaseMantenimientosPreventivos}/GetMantenimientosPorRango`,
                type: "POST",
                data: {
                    draw: 1,
                    length: 999999,
                    start: 0,
                    "search[value]": "",
                    FiltroFechaInicio: fechaInicio,
                    FiltroFechaFin: fechaFin,
                    FiltroArea: this.ID_AREA_PREVENTIVOS,
                    FiltroLinea: linea || "",
                    FiltroOrdenTrabajo: "",
                    FiltroPeriodicidad: "",
                    FiltroPlanta: this.datos_usuario[0].PLANTA,
                    FiltroEstatusOT: "4",
                    FiltroUsuario: "",
                    FiltroTipoUsuario: this.datos_usuario[0].TIPO_USUARIO,
                    FiltroExcluirSincronizadosPEADCORR: "S"
                }
            });

            const preventivos = response.data || [];

            if (preventivos.length === 0) {
                return false;
            }

            // ✅ NUEVO: Acumular preventivos en los datos formateados IN-MEMORY
            // Solo se sincronizan los preventivos con las 3 firmas (tecnico, supervisor
            // y mantenimiento). Estatus 4 se alcanza con la firma del tecnico; el SP ya
            // calcula OrdenTrabajoFinalizada='SI' unicamente con las 3 firmas capturadas.
            const preventivosConFirmas = preventivos.filter(
                p => String(p.OrdenTrabajoFinalizada || '').trim().toUpperCase() === 'SI'
            );

            // Solo los que caen dentro del rango consultado: el SP devuelve las
            // ocurrencias de todo el periodo programado (p. ej. el mes completo)
            // cuando el rango cae dentro; sin este filtro se agregaban dias fuera.
            const preventivosEnRango = preventivosConFirmas.filter(p => {
                const fechaFila = this.parsearFechaPreventivo(p.HoraFin || p.FechaRealInicio || p.HoraApertura);
                if (!fechaFila) return false;
                const okInicio = !fechaInicio || fechaFila >= fechaInicio;
                const okFin = !fechaFin || fechaFila <= fechaFin;
                return okInicio && okFin;
            });

            if (preventivosEnRango.length === 0) {
                return false;
            }

            return this.agregarPreventivosAlGridEnMemoria(preventivosEnRango, datosFormateados);

        } catch (error) {

            console.error(error);
            AlertManager.mostrar("Error al consultar mantenimientos preventivos", "danger");
            return false;

        } finally {
            GlobalUtil.mostrarLoader(false);
        }
    }

    parsearFechaPreventivo(fechaTexto) {
        if (!fechaTexto) return null;
        try {
            if (fechaTexto.includes('-')) {
                const fecha = new Date(fechaTexto);
                if (isNaN(fecha.getTime())) return null;
                const ano = fecha.getFullYear();
                const mes = String(fecha.getMonth() + 1).padStart(2, '0');
                const dia = String(fecha.getDate()).padStart(2, '0');
                return `${ano}-${mes}-${dia}`;
            }
            // ✅ NUEVO: Separar fecha de hora si viene en formato "DD/MM/YYYY HH:MM:SS"
            const fechaParte = fechaTexto.split(' ')[0]; // Obtener solo "DD/MM/YYYY"

            // Si es formato DD/MM/YYYY
            const [dia, mes, anio] = fechaParte.split('/');
            if (!dia || !mes || !anio) return null;

            return `${anio}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`; // YYYY-MM-DD
        } catch (error) {
            console.error("Error al parsear fecha preventivo:", error);
            return null;
        }
    }

    // ✅ NUEVO: Agrupar preventivos ANTES de procesarlos (por Fecha + Línea)
    agruparPreventivos(preventivos) {
        const grupos = {};

        preventivos.forEach(item => {
            // Fecha de la fila: fecha real de reprogramacion; si no hay, la hora fin del
            // tecnico (cuando realmente se cerro, aunque el sistema registre otro dia);
            // la apertura queda solo como respaldo.
            // Fecha de la fila: manda la hora fin del tecnico (dia en que se finalizo el
            // trabajo, ya con las firmas); despues la fecha real de reprogramacion y,
            // como respaldo, la apertura.
            const fecha = this.parsearFechaPreventivo(item.HoraFin || item.FechaRealInicio || item.HoraApertura);

            // 🔍 Buscar línea
            const lineaEncontrada = this.listaLineas.find(
                l => String(l.value) === String(item.IdLineaProduccion)
            );
            const nombreLinea = lineaEncontrada ? lineaEncontrada.label : null;

            // ✅ Crear clave única para el grupo: Fecha|Línea
            const clave = `${fecha}|${nombreLinea}`;

            if (!grupos[clave]) {
                grupos[clave] = {
                    fecha,
                    nombreLinea,
                    tiempoTotal: 0,
                    otmpList: [],
                    items: [],
                    sinLinea: false
                };
            }

            // ✅ IMPORTANTE: Convertir a número para evitar concatenación de strings
            const duracionHrs = Number(item.DuracionHrs) || 0;
            grupos[clave].tiempoTotal += duracionHrs;
            grupos[clave].otmpList.push(item.NumeroOrden);
            grupos[clave].items.push(item);

            if (!nombreLinea) {
                grupos[clave].sinLinea = true;
            }
        });

        return Object.values(grupos);
    }

    // ✅ NUEVO: Agregar preventivos a los datos EN MEMORIA (antes de setRowData)
    agregarPreventivosAlGridEnMemoria(preventivos, datosFormateados) {
        // ✅ SI datosFormateados está vacío, lo inicializamos como array vacío
        if (!datosFormateados) {
            datosFormateados = [];
        }

        const otmpYaEnDatos = new Set();

        // 🔍 Recopilar OTMPs ya presentes en datosFormateados
        datosFormateados.forEach(fila => {
            this.normalizarListaOT(fila.OTMP).forEach(o => otmpYaEnDatos.add(o));
        });

        console.log('💾 OTMPs ya en datos:', [...otmpYaEnDatos]);

        // 🔍 Filtrar preventivos que NO estén ya en datos
        const preventivosNuevos = preventivos.filter(
            item => !otmpYaEnDatos.has(String(item.NumeroOrden).trim())
        );

        if (preventivosNuevos.length === 0) {
            console.log('ℹ️ Todos los preventivos ya estaban en datos, nada que agregar');
            return false;
        }

        console.log(`📥 Agregando ${preventivosNuevos.length} preventivos a datos en memoria`);

        // ✅ NUEVO: Agrupar los preventivos nuevos ANTES de procesarlos
        const gruposPreventivos = this.agruparPreventivos(preventivosNuevos);
        console.log(`📋 Agrupados en ${gruposPreventivos.length} grupos únicos (Fecha + Línea)`);

        const filasNuevas = [];
        const lineasNoEncontradas = [];

        // ✅ Procesar GRUPOS en lugar de items individuales
        gruposPreventivos.forEach(grupo => {
            const { fecha, nombreLinea, tiempoTotal, otmpList, sinLinea } = grupo;

            if (sinLinea) {
                lineasNoEncontradas.push(...otmpList);
            }

            // 🔍 Buscar fila existente en datosFormateados
            // ✅ IMPORTANTE: Normalizar fecha de fila a formato YYYY-MM-DD (puede venir como ISO: 2026-09-18T00:00:00.000)
            const normalizarFecha = (fechaStr) => {
                if (!fechaStr) return null;
                return typeof fechaStr === 'string' ? fechaStr.split('T')[0] : fechaStr;
            };

            let filaExistente = datosFormateados.find(fila =>
                normalizarFecha(fila.Fecha) === fecha &&
                fila.Linea === nombreLinea &&
                GlobalUtil.esFilaManual(fila)
            );

            console.log(`🔍 Buscando (EN MEMORIA): Fecha="${fecha}" | Línea="${nombreLinea}" | Origen="PREVENTIVO" | Órdenes a agregar: ${otmpList.join(', ')}`);

            if (filaExistente) {
                // ✅ Acumular tiempo en fila existente
                filaExistente.MantenimientoPreventivo = (filaExistente.MantenimientoPreventivo || 0) + tiempoTotal;

                // ✅ Unir OTMPs existentes con las del grupo, sin duplicados
                const otmpActual = this.normalizarListaOT(filaExistente.OTMP);
                const ordenesGrupo = this.normalizarListaOT(otmpList);
                filaExistente.OTMP = [...new Set([...otmpActual, ...ordenesGrupo])].join('|');

                // Recalcular totales de la fila
                this.recalcularFila(filaExistente);

                console.log(`✅ Acumulado a fila existente (${fecha} - ${nombreLinea}): +${tiempoTotal}h en MantenimientoPreventivo | Órdenes: ${ordenesGrupo}`);
            } else {
                // ✅ Crear nueva fila
                const nuevaFila = this.crearFilaVacia();

                nuevaFila.id = this.generarIdTemporal();
                // ✅ IMPORTANTE: Guardar todas las órdenes del grupo separadas por |
                nuevaFila.OTMP = this.normalizarListaOTTexto(otmpList);
                nuevaFila.Fecha = fecha;
                nuevaFila.MantenimientoPreventivo = tiempoTotal;

                // ✅ Marcar como preventivo
                nuevaFila._origen = 'PREVENTIVO';
                nuevaFila._marcador = '🛠️';
                nuevaFila._rowClass = 'row-preventivo';
                nuevaFila._esNuevo = true;
                nuevaFila.Linea = nombreLinea;

                nuevaFila.Mes = this.obtenerNombreMes(nuevaFila.Fecha);

                // ✅ Recalcular antes de agregar
                this.recalcularFila(nuevaFila);

                filasNuevas.push(nuevaFila);
                console.log(`✅ Nueva fila creada (${fecha} - ${nombreLinea}): ${tiempoTotal}h en MantenimientoPreventivo | Órdenes: ${otmpList.join(', ')}`);
            }
        });

        // ✅ Agregar nuevas filas a datosFormateados
        if (filasNuevas.length > 0) {
            datosFormateados.push(...filasNuevas);
            console.log(`📌 Agregadas ${filasNuevas.length} nuevas filas a datosFormateados`);
        }

        if (lineasNoEncontradas.length > 0) {
            AlertManager.mostrar(
                `Las siguientes órdenes no tienen línea reconocida y quedaron sin línea asignada: ${lineasNoEncontradas.join(', ')}`,
                "warning"
            );
        }

        // ✅ IMPORTANTE: Actualizar gridApi con los datos modificados
        this.gridApi.setRowData(datosFormateados);
        this.inicializarTooltipsGrid();

        return filasNuevas.length > 0;
    }

    // ========================================
    // 🟦 NUEVO: Traer Paros de Producción y agregarlos al Grid
    // ========================================
    async traerParosProduccionCerrados(fechaInicio, fechaFin, linea, datosFormateados = []) {

        try {

            GlobalUtil.mostrarLoader(true);

            // 🎯 Params para obtener paros del rango de fechas
            const response = await $.ajax({
                url: `/${this.URLBase}/obtenerParosProduccionSS`,
                type: "POST",
                data: {
                    draw: 1,
                    length: 999999,
                    start: 0,
                    FiltroFechaInicio: fechaInicio,
                    FiltroFechaFin: fechaFin,
                    FiltroLinea: linea || "",
                    FiltroEstatus: "", // 🟦 Sin filtro de estatus, traer todos
                    FiltroPlanta: this.datos_usuario[0].PLANTA,
                    "FiltroArea": (this.datos_usuario[0].PLANTA == 1 ? 7 : 7) || null, // 🟦 Area 2=Corrugado en planta 1, 15 en planta 2
                    "FiltroIncluirCorrectivo": null,
                    "FiltroTipoLinea": 'CORR'
                }
            });

            const paros = response.data || [];

            if (paros.length === 0) {
                return false;
            }

            // ✅ NUEVO: Acumular paros en los datos formateados IN-MEMORY
            return this.agregarParosAlGridEnMemoria(paros, datosFormateados);

        } catch (error) {

            console.error(error);
            AlertManager.mostrar("Error al consultar paros de producción", "danger");
            return false;

        } finally {
            GlobalUtil.mostrarLoader(false);
        }
    }

    // ========================================
    // 🟦 NUEVO: Mapear Categoría del Paro a Columna del Grid (Corrugado)
    // ========================================
    mapearCategoriaParoAColumna(categoria) {

        if (!categoria) return null;

        const categoriaNormalizada = categoria
            .toUpperCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim();

        // Mapeo 1:1 con las 4 columnas de TIEMPO NO PRODUCTIVO en Corrugado:
        // TiempoMuertoCorrectivos, CambioMoldeSetupExcesos, TiempoMuertoArrancar, TiempoMuertoProceso
        // NOTA (2026-11-25): los paros manuales de mantenimiento (MTTO CORRECTIVOS,
        // HERRAMENTAL) NO suman horas a la bitacora. Esas horas solo pueden venir de una
        // OT; si se sumaran aqui, MTTR/MTBF tomarian horas sin orden. El paro sigue
        // visible en el reporte de Paros, pero sin horas en la fila.
        const mapeo = {
            // CAMBIO DE MOLDE (SETUP) EXCESOS
            'CAMBIO DE MOLDE (SETUP) EXCESOS': 'CambioMoldeSetupExcesos',
            'CAMBIO MOLDE SETUP EXCESOS': 'CambioMoldeSetupExcesos',

            // TIEMPO MUERTO POR ARRANQUES  🔥 AGREGADO — el hueco confirmado (id 23)
            'TIEMPO MUERTO POR ARRANQUES': 'TiempoMuertoArrancar',

            // FALLA DE OPERACIÓN / TIEMPO MUERTO PROCESO
            'FALLA DE OPERACION': 'TiempoMuertoProceso',
            'FALLA DE OPERACIÓN': 'TiempoMuertoProceso',
            'FALLA OPERACION': 'TiempoMuertoProceso',
            'TIEMPO MUERTO PROCESO': 'TiempoMuertoProceso', // 🔥 AGREGADO (id 24)
        };

        return mapeo[categoriaNormalizada] || null;
    }

    // ✅ Agrupar paros por Fecha + Línea — 100% dinámico, acumula en CUALQUIER
    // columna que mapearCategoriaParoAColumna devuelva, sin lista fija
    agruparParos(paros) {
        const grupos = {};

        paros.forEach(item => {
            const fecha = this.parsearFechaParo(item.FECHA_PARO_STRING);
            const columnaCategoria = this.mapearCategoriaParoAColumna(item.CATEGORIA);

            const lineaEncontrada = this.listaLineas.find(
                l => String(l.value) === String(item.LINEA_PRODUCCION)
            );
            const nombreLinea = lineaEncontrada ? lineaEncontrada.label : null;

            const clave = `${fecha}|${nombreLinea}`;

            if (!grupos[clave]) {
                grupos[clave] = {
                    fecha,
                    nombreLinea,
                    categorias: {}, // 🔥 acumulador dinámico: { NombreColumna: horasAcumuladas }
                    idParoList: [],
                    items: [],
                    sinLinea: false
                };
            }

            const duracionHrs = Number(item.DURACION_HRS) || 0;

            if (columnaCategoria) {
                grupos[clave].categorias[columnaCategoria] =
                    (grupos[clave].categorias[columnaCategoria] || 0) + duracionHrs;
            } else {
                console.warn(`⚠️ Paro ID ${item.ID_PARO} con categoría "${item.CATEGORIA}" no mapeada a ninguna columna — se registra el ID pero sin sumar horas`);
            }

            grupos[clave].idParoList.push(String(item.ID_PARO));
            grupos[clave].items.push(item);

            if (!nombreLinea) {
                grupos[clave].sinLinea = true;
            }
        });

        return Object.values(grupos);
    }

    // ✅ Agregar paros a los datos EN MEMORIA — itera dinámicamente todas las
    // categorías acumuladas del grupo, sin depender de una lista fija de campos
    agregarParosAlGridEnMemoria(paros, datosFormateados) {
        if (!datosFormateados) {
            datosFormateados = [];
        }

        const idParoYaEnDatos = new Set();

        datosFormateados.forEach(fila => {
            this.normalizarListaOT(fila.ID_PARO).forEach(o => idParoYaEnDatos.add(o));
        });

        const parosNuevos = paros.filter(
            item => !idParoYaEnDatos.has(String(item.ID_PARO).trim())
        );

        if (parosNuevos.length === 0) {
            console.log('ℹ️ Todos los paros ya estaban en datos, nada que agregar');
            return false;
        }

        console.log(`📥 Agregando ${parosNuevos.length} paros a datos en memoria`);

        const gruposParos = this.agruparParos(parosNuevos);
        console.log(`📊 Agrupados en ${gruposParos.length} grupos únicos (Fecha + Línea)`);

        const filasNuevas = [];
        const lineasNoEncontradas = [];

        const normalizarFecha = (fechaStr) => {
            if (!fechaStr) return null;
            return typeof fechaStr === 'string' ? fechaStr.split('T')[0] : fechaStr;
        };

        gruposParos.forEach(grupo => {
            const { fecha, nombreLinea, categorias, idParoList, sinLinea } = grupo;

            if (sinLinea) {
                lineasNoEncontradas.push(...idParoList);
            }

            let filaExistente = datosFormateados.find(fila =>
                normalizarFecha(fila.Fecha) === fecha &&
                fila.Linea === nombreLinea &&
                GlobalUtil.esFilaManual(fila)
            );

            const categoriasKeys = Object.keys(categorias);

            console.log(`🔍 Buscando (EN MEMORIA): Fecha="${fecha}" | Línea="${nombreLinea}" | Categorías: ${categoriasKeys.join(', ')} | IDs: ${idParoList.join(', ')}`);

            if (filaExistente) {
                categoriasKeys.forEach(col => {
                    filaExistente[col] = (filaExistente[col] || 0) + categorias[col];
                });

                const idParoActual = this.normalizarListaOT(filaExistente.ID_PARO);
                const idsGrupo = this.normalizarListaOT(idParoList);
                filaExistente.ID_PARO = [...new Set([...idParoActual, ...idsGrupo])].join('|');

                this.recalcularFila(filaExistente);

                console.log(`✅ Acumulado a fila existente (${fecha} - ${nombreLinea}): ${categoriasKeys.map(c => `${c} +${categorias[c]}h`).join(', ')} | IDs: ${idParoList.join(', ')}`);
            } else if (categoriasKeys.length > 0) {
                // ✅ Solo crear fila si hubo AL MENOS una categoría mapeada con horas
                const nuevaFila = this.crearFilaVacia();

                nuevaFila.id = this.generarIdTemporal();
                nuevaFila.ID_PARO = this.normalizarListaOTTexto(idParoList);
                nuevaFila.Fecha = fecha;
                nuevaFila._origen = 'PARO_MANUAL';
                nuevaFila._marcador = '🚫';
                nuevaFila._rowClass = 'row-paro';
                nuevaFila._esNuevo = true;
                nuevaFila.Linea = nombreLinea;

                categoriasKeys.forEach(col => {
                    nuevaFila[col] = categorias[col];
                });

                const primerItem = grupo.items[0];
                if (primerItem.ARTICULO) {
                    nuevaFila.Producto = primerItem.ARTICULO;
                }
                if (primerItem.PESO_MINIMO) {
                    nuevaFila.PesoMinimo = primerItem.PESO_MINIMO;
                }
                if (primerItem.KGS_DIA) {
                    nuevaFila.KgHrProducto = parseFloat(primerItem.KGS_DIA) / 24 || 0;
                    nuevaFila.KgHrLinea = parseFloat(primerItem.KGS_DIA) / 24 || 0;
                }

                nuevaFila.Mes = this.obtenerNombreMes(nuevaFila.Fecha);

                this.recalcularFila(nuevaFila);
                filasNuevas.push(nuevaFila);

                console.log(`✅ Nueva fila creada (${fecha} - ${nombreLinea}): ${categoriasKeys.map(c => `${c} ${categorias[c]}h`).join(', ')} | IDs: ${idParoList.join(', ')}`);
            } else {
                // 🔥 Ningún paro del grupo mapeó a columna válida — se pierde el registro
                // de horas, pero avisamos con detalle en vez de silencio total
                console.warn(`⚠️ Grupo (${fecha} - ${nombreLinea}) sin categorías mapeadas — IDs afectados: ${idParoList.join(', ')}. No se creó fila.`);
            }
        });

        if (filasNuevas.length > 0) {
            datosFormateados.push(...filasNuevas);
            console.log(`📌 Agregadas ${filasNuevas.length} nuevas filas a datosFormateados`);
        }

        if (lineasNoEncontradas.length > 0) {
            AlertManager.mostrar(
                `Los siguientes paros no tienen línea reconocida y quedaron sin línea asignada: ${lineasNoEncontradas.join(', ')}`,
                "warning"
            );
        }

        this.gridApi.setRowData(datosFormateados);
        this.inicializarTooltipsGrid();

        return filasNuevas.length > 0;
    }

    // ========================================
    // 🟦 NUEVO: Parsear fecha del paro
    // ========================================
    parsearFechaParo(fechaTexto) {

        if (!fechaTexto) return null;

        try {
            // 🟦 Si es ISO date (YYYY-MM-DD o con T)
            if (fechaTexto.includes('-') && !fechaTexto.includes('/')) {
                const fecha = new Date(fechaTexto);
                if (isNaN(fecha.getTime())) return null;

                const ano = fecha.getFullYear();
                const mes = String(fecha.getMonth() + 1).padStart(2, '0');
                const dia = String(fecha.getDate()).padStart(2, '0');
                return `${ano}-${mes}-${dia}`;
            }

            // 🟦 Si es formato DD/MM/YYYY o DD/MM/YYYY HH:MM:SS
            if (fechaTexto.includes('/')) {
                // 🟦 Extraer solo la parte de la fecha (antes del espacio si hay hora)
                const partesFecha = fechaTexto.split(' ')[0]; // "09/09/2026" o "09/09/2026"
                const [dia, mes, anio] = partesFecha.split('/');

                if (!dia || !mes || !anio) return null;

                return `${anio}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`; // YYYY-MM-DD
            }

            return null;
        } catch (error) {
            console.error("Error al parsear fecha paro:", error);
            return null;
        }
    }

    // ========================================
    // ✅ NUEVO: Fecha operativa según turno (idéntico a PVC)
    // Turno 2 corre 4:30pm → 4:30am del día siguiente.
    // Si cae en madrugada (00:00-4:30am) y es turno 2, retrocede un día.
    // ========================================
    calcularFechaOperativaTurno(fechaISOConHora, turno) {
        if (!fechaISOConHora) return null;
        try {
            const fecha = new Date(fechaISOConHora);
            if (isNaN(fecha.getTime())) return null;

            const hora = fecha.getHours();
            const minutos = fecha.getMinutes();
            const esMadrugada = hora < 4 || (hora === 4 && minutos <= 30);

            if (String(turno) === '2' && esMadrugada) {
                fecha.setDate(fecha.getDate() - 1);
            }

            const ano = fecha.getFullYear();
            const mes = String(fecha.getMonth() + 1).padStart(2, '0');
            const dia = String(fecha.getDate()).padStart(2, '0');
            return `${ano}-${mes}-${dia}`;

        } catch (error) {
            console.error("Error al calcular fecha operativa del turno:", error);
            return null;
        }
    }

    // ========================================
    // ✅ FIX: FechaInicio y FechaFin en firma y headers
    // ========================================
    async ObtenerProductoTerminado(FechaInicio, FechaFin, FiltroTurno, proceso) {

        try {

            GlobalUtil.mostrarLoader(true);

            const response = await $.ajax({
                url: `/${this.URLBase}/GetProductoTerminadoNewScale`,
                type: "GET",
                headers: {
                    "FechaInicio": FechaInicio,
                    "FechaFin": FechaFin,
                    "Planta": this.datos_usuario[0].PLANTA,
                    "Turno": FiltroTurno || null,
                    "Proceso": proceso || ""
                },
                dataType: 'json'
            });

            let productosTerminados = [];

            if (response && response.reportesProdTerm && Array.isArray(response.reportesProdTerm)) {
                productosTerminados = response.reportesProdTerm;
            } else if (response && response.Data) {
                if (typeof response.Data === 'string') {
                    productosTerminados = JSON.parse(response.Data);
                } else {
                    productosTerminados = response.Data;
                }
            } else if (Array.isArray(response)) {
                productosTerminados = response;
            }

            if (productosTerminados && productosTerminados.length > 0) {
                console.log("✅ Productos Terminados obtenidos:", productosTerminados.length);
                return productosTerminados;
            } else {
                console.warn("⚠️ No se obtuvieron productos terminados");
                return [];
            }

        } catch (error) {

            console.error("❌ Error al consultar productos terminados:", error);
            AlertManager.mostrar("Error al consultar productos terminados", "danger");
            return [];

        } finally {
            GlobalUtil.mostrarLoader(false);
        }
    }

    // ========================================
    // 🔥 NUEVO: Agregar Productos Terminados al Grid
    // ========================================
    async agregarProductosTerminadosAlGrid(productosTerminados, filtroTurno, showwarning = false, modoNWSCALE = 'DIA', rangoInicio = null, rangoFin = null) {
        try {
            if (!productosTerminados || productosTerminados.length === 0) {
                if (showwarning)
                    AlertManager.mostrar(
                        `No se encontraron productos terminados para los filtros seleccionados del turno: ${(!filtroTurno || filtroTurno == "0") ? "Todos los turnos" : filtroTurno}`,
                        "warning"
                    );
                return false;
            }
            // La validacion fuerte es el upsert por CLAVE_SYNC en el SP de guardado.


            const nodosExistentes = new Map();
            const nodosPorClave = new Map();
            const nodosPorNegocio = new Map();

            this.gridApi.forEachNode(node => {
                const data = node.data || {};

                if (data.ID_PRODUCTO_TERMINADO) {
                    nodosExistentes.set(String(data.ID_PRODUCTO_TERMINADO), node);
                }

                if (data.CLAVE_SYNC) {
                    nodosPorClave.set(String(data.CLAVE_SYNC), node);
                }

                if (data._origen === 'PRODUCTO_TERMINADO') {
                    const keyNegocio = (modoNWSCALE === 'RANGO')
                        ? `${data.Linea}|${data.Producto}`
                        : `${data.Fecha}|${data.Linea}|${data.Producto}|${data.Turno}`;
                    nodosPorNegocio.set(keyNegocio, node);
                }
            });

            const filasNuevas = [];
            const filasActualizadas = [];
            const lineasNoEncontradas = [];
            let filasAgregadas = 0;

            productosTerminados.forEach(item => {

                // FIX: si hay filtro de turno, no mezclar productos de otro turno
                if (filtroTurno && filtroTurno !== '0' && String(item.Turno) !== String(filtroTurno)) {
                    return;
                }

                //if (idsYaExistentesEnBD.has(String(item.Id))) {
                //    return; // ✅ ya viene con detalle completo desde validarProductosTerminadosExistentes
                //}

                const idStr = String(item.Id);
                let nodoExistente = nodosExistentes.get(idStr);

                const fecha = this.calcularFechaOperativaTurno(item.FechaPesaje, item.Turno);

                if (!fecha) {
                    console.warn(`⚠️ Producto ${item.Codigo} tiene fecha inválida, será omitido`);
                    return;
                }

                if (parseFloat(item.NumTubos || 0) === 0 || parseFloat(item.PesoTotal || 0) === 0) {
                    console.warn(`⚠️ Producto ${item.Codigo} sin datos de producción, será omitido`);
                    return;
                }


                let lineaLabel = null;

                if (this.datos_usuario[0].PLANTA == 1) {
                    const lineaEncontrada = this.listaLineas.find(
                        l => String(l.value) === String(item.Id_Linea)
                    );
                    lineaLabel = lineaEncontrada ? lineaEncontrada.label : null;
                } else {
                    lineaLabel = this.MAPA_LINEAS_INY ? this.MAPA_LINEAS_INY[item.Id_Linea] : null || null;
                }

                if (!lineaLabel) {
                    lineasNoEncontradas.push(`${item.Codigo} (Línea ${item.Id_Linea})`);
                    return;
                }

                /*const nodoExistente = nodosExistentes.get(String(item.Id));*/

                // Clave de negocio estable (rango o dia/turno)

                const claveNueva = GlobalUtil.construirClaveNWSCALE({

                    planta: this.datos_usuario[0].PLANTA,

                    modo: modoNWSCALE,

                    fechaInicio: rangoInicio,

                    fechaFin: rangoFin,

                    fecha: fecha,

                    linea: lineaLabel,

                    producto: item.Codigo,

                    turno: item.Turno

                });


                if (!nodoExistente) {

                    nodoExistente = nodosPorClave.get(claveNueva);

                }


                if (!nodoExistente) {

                    const keyNegocio = (modoNWSCALE === 'RANGO')

                        ? `${lineaLabel}|${item.Codigo}`

                        : `${fecha}|${lineaLabel}|${item.Codigo}|${String(item.Turno || '')}`;

                    nodoExistente = nodosPorNegocio.get(keyNegocio);

                }


                if (nodoExistente) {
                    const dataActualizada = { ...nodoExistente.data };

                    dataActualizada.Fecha = fecha;
                    dataActualizada.Producto = item.Codigo || '';
                    dataActualizada.Turno = String(item.Turno || '');
                    dataActualizada.TRLiberados = parseFloat(item.NumTubos) || 0;
                    dataActualizada.ProduccionNeta = parseFloat(item.PesoTotal) || 0;
                    dataActualizada.ScrapSinCorteSierra = parseFloat(item.ScrapTotal) || 0;
                    dataActualizada.ScrapCorteSierra = 0;
                    dataActualizada.Linea = lineaLabel;
                    dataActualizada.Mes = this.obtenerNombreMes(fecha);
                    dataActualizada.PesoMinimo = parseFloat(item.PesoMinimo) || 0;
                    dataActualizada.KgHrLinea = parseFloat(item.KgsDia) || 0;
                    dataActualizada.KgHrProducto = parseFloat(item.KgsDia) || 0;
                    dataActualizada._origen = 'PRODUCTO_TERMINADO';
                    dataActualizada._marcador = '📦';
                    dataActualizada._rowClass = 'row-producto-terminado';

                    dataActualizada.ID_PRODUCTO_TERMINADO = item.Id;

                    dataActualizada.CLAVE_SYNC = claveNueva;

                    dataActualizada.MODO = modoNWSCALE;

                    dataActualizada.FECHA_INICIO_RANGO = rangoInicio;

                    dataActualizada.FECHA_FIN_RANGO = rangoFin;

                    this.recalcularFila(dataActualizada);
                    nodoExistente.setData(dataActualizada);
                    filasActualizadas.push({ rowNode: nodoExistente, data: dataActualizada });

                } else {

                    const nuevaFila = this.crearFilaVacia();

                    nuevaFila.ID_PRODUCTO_TERMINADO = item.Id;
                    nuevaFila.id = this.generarIdTemporal();
                    nuevaFila.Fecha = fecha;
                    nuevaFila.Producto = item.Codigo || '';
                    nuevaFila.Turno = String(item.Turno || '');
                    nuevaFila.TRLiberados = parseFloat(item.NumTubos) || 0;
                    nuevaFila.ProduccionNeta = parseFloat(item.PesoTotal) || 0;
                    nuevaFila.ScrapSinCorteSierra = parseFloat(item.ScrapTotal) || 0;
                    nuevaFila.ScrapCorteSierra = 0;
                    nuevaFila.Linea = lineaLabel;
                    nuevaFila.Mes = this.obtenerNombreMes(fecha);
                    nuevaFila.PesoMinimo = parseFloat(item.PesoMinimo) || 0;
                    nuevaFila.KgHrLinea = parseFloat(item.KgsDia) || 0;
                    nuevaFila.KgHrProducto = parseFloat(item.KgsDia) || 0;
                    nuevaFila._origen = 'PRODUCTO_TERMINADO';
                    nuevaFila._marcador = '📦';
                    nuevaFila._rowClass = 'row-producto-terminado';

                    nuevaFila.CLAVE_SYNC = claveNueva;

                    nuevaFila.MODO = modoNWSCALE;

                    nuevaFila.FECHA_INICIO_RANGO = rangoInicio;

                    nuevaFila.FECHA_FIN_RANGO = rangoFin;

                    nuevaFila.TOKEN = null;
                    nuevaFila._esNuevo = true;

                    this.recalcularFila(nuevaFila);

                    filasNuevas.push(nuevaFila);
                    filasAgregadas++;
                }
            });

            if (filasActualizadas.length > 0) {
                AlertManager.mostrar(
                    `🔄 Se actualizaron ${filasActualizadas.length} registro(s) existente(s) del turno: ${(!filtroTurno || filtroTurno == "0") ? "Todos los turnos" : filtroTurno} con información reciente en el grid`,
                    "info"
                );
            }

            if (filasNuevas.length > 0) {
                this.gridApi.applyTransaction({ add: filasNuevas });

                AlertManager.mostrar(
                    `✅ Se agregaron ${filasNuevas.length} productos terminados al grid del turno: ${(!filtroTurno || filtroTurno == "0") ? "Todos los turnos" : filtroTurno}`,
                    "info"
                );

                this.inicializarTooltipsGrid();
            }

            // 🔥 NUEVO: avisar cuáles se omitieron por ya existir en BD
            //if (productosYaRegistrados.length > 0) {
            //    this.mostrarModalProductosOmitidos(productosYaRegistrados);
            //}

            if (lineasNoEncontradas.length > 0) {
                AlertManager.mostrar(
                    `⚠️ Estos productos no tienen línea reconocida: ${lineasNoEncontradas.join(', ')}`,
                    "warning"
                );
            }

            this.reordenarGridPorLinea();
            this.agregarFilaTotales();

            return filasAgregadas > 0 || filasActualizadas.length > 0;

        } catch (error) {
            console.error("Error al agregar productos terminados:", error);
            return false;
        }
    }

    obtenerNombreMes(fechaStr) {
        if (!fechaStr) return null;
        const meses = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO',
            'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];

        let soloFecha;
        if (fechaStr instanceof Date) {
            const y = fechaStr.getFullYear();
            const m = String(fechaStr.getMonth() + 1).padStart(2, '0');
            const d = String(fechaStr.getDate()).padStart(2, '0');
            soloFecha = `${y}-${m}-${d}`;
        } else {
            soloFecha = String(fechaStr).split('T')[0];
        }

        const mes = parseInt(soloFecha.split('-')[1], 10);
        return meses[mes - 1] || null;
    }

    // ========================================
    // Helper fila vacía
    // ========================================
    crearFilaVacia() {
        return {
            id: null,
            ID_REGISTRO: null,
            OTMC: null,
            OTMP: null,
            ID_PRODUCTO_TERMINADO: null,
            Mes: null, Fecha: null, Linea: null, Corrugador: null,
            Producto: null, Turno: null, Grupo: null,
            PesoMinimo: 0,
            TRLiberados: null, ProduccionNeta: null,
            PesoEstandar: 0, PorcentajeSobrepeso: 0,
            ScrapSinCorteSierra: null, ScrapCorteSierra: null,
            ScrapTotal: 0, PorcentajeScrapSinCorte: 0, PorcentajeScrapCorte: 0,
            KgReproceso: null, Carbonato: null,
            HorasProgramadas: null,
            MantenimientoPreventivo: null, ControlInventarios: null,
            FaltaEnergia: null, FaltaMateriaPrima: null,
            PreparacionCambio: null, ArranqueEstabilizacion: null,
            TiempoMttoCorrectivosArranque: null,
            TiempoMuertoCorrectivos: null,
            TiempoMuertoHerramentales: null,
            CambioMoldeSetupExcesos: null,
            TiempoMuertoArrancar: null,
            TiempoMuertoProceso: null,
            TiempoDisponible: 0,
            TiempoProductivo: 0,
            DisponibilidadPorcentaje: 0,
            KgPorTiempoDisponible: 0,
            KgHrLinea: null,
            KgHrProducto: null,
            KgNetosHrReales: 0,
            PorcentajeRendimiento: 0,
            PorcentajeCalidad: 0,
            PorcentajeOEE: 0,
            PorcentajeEficienciaProducto: 0,
            ObjetivoEficiencia: 91,
            EficienciaOperativa: 0
        };
    }

    // ========================================
    // Grid
    // ========================================
    inicializarGrid() {
        const gridDiv = document.querySelector('#tablaProduccion');

        // Anchura del grupo fijo DATOS GENERALES (responsivo)
        const anchoDG = this.anchosDatosGenerales();

        const columnDefs = [
            {
                headerName: 'DATOS GENERALES',
                headerClass: 'header-grupo-morado',
                children: [
                    {
                        field: 'Mes',
                        headerName: 'Mes',
                        editable: false,
                        width: anchoDG.Mes,
                        pinned: 'left',
                        cellClass: 'celda-gris',
                        cellRenderer: params => {
                            if (!params.value || params.data?.id === 'TOTALES') {
                                return params.value || '';
                            }
                            const emoji = params.data?._marcador || '';
                            const origen = params.data?._origen;
                            const idRegistro = params.data?.ID_REGISTRO;

                            // ✅ Normalizar OTMC/OTMP e ID_PARO para tooltip
                            const normalizarOrdenes = (ordenesStr) =>
                                this.normalizarListaOT(ordenesStr).join(', ');

                            const normalizarParos = (parosStr, esPARO_CORRECTIVO = false) => {
                                const prefijo = esPARO_CORRECTIVO ? 'COR' : 'PAR';
                                return this.normalizarListaOT(parosStr)
                                    .map(p => `${prefijo}-${p}`)
                                    .join(', ');
                            };

                            // 🔥 Mapa de tooltips según origen
                            const tooltipTexts = {
                                'CORRECTIVO': 'Mantenimiento Correctivo: ' + normalizarOrdenes(params.data?.OTMC),
                                'PREVENTIVO': 'Mantenimiento Preventivo: ' + normalizarOrdenes(params.data?.OTMP),
                                'PRODUCTO_TERMINADO': 'Producto Terminado',
                                'PARO_MANUAL': 'Paros Manuales: ' + normalizarParos(params.data?.ID_PARO, false)
                            };

                            // 🔥 NUEVO: una marca por tipo de contenido. Una fila puede traer
                            // preventivos y correctivos a la vez; antes solo se veia el de mayor
                            // prioridad y se perdia el tooltip del otro.
                            // Se pintan como chip con icono (Bootstrap Icons) porque el emoji
                            // de la llave salia gris y no se distinguia en la celda.
                            const MARCAS = {
                                'PREVENTIVO': { icono: 'bi-hammer', clase: 'marca-preventivo' },
                                'CORRECTIVO': { icono: 'bi-wrench-adjustable', clase: 'marca-correctivo' },
                                'PRODUCTO_TERMINADO': { icono: 'bi-box-seam-fill', clase: 'marca-producto' },
                                'PARO_MANUAL': { icono: 'bi-cone-striped', clase: 'marca-paro' }
                            };

                            const txtOTMC = normalizarOrdenes(params.data?.OTMC);
                            const txtOTMP = normalizarOrdenes(params.data?.OTMP);
                            const txtParos = normalizarParos(params.data?.ID_PARO, false);

                            const marcas = [];
                            if (txtOTMC) marcas.push('CORRECTIVO');
                            if (txtOTMP) marcas.push('PREVENTIVO');

                            if (marcas.length === 0) {
                                // Sin OT: se conserva el comportamiento anterior (producto o paro)
                                if (origen) marcas.push(origen);
                            } else if (txtParos) {
                                marcas.push('PARO_MANUAL');
                            }

                            const marcasHtml = marcas.map(m => {
                                const cfg = MARCAS[m] || {};
                                const texto = (tooltipTexts[m] || '').replace(/"/g, '&quot;');
                                const attr = texto
                                    ? `data-bs-toggle="tooltip" data-bs-title="${texto}" title="${texto}"`
                                    : '';
                                return `<span class="marca-ot ${cfg.clase || ''}" ${attr}><i class="bi ${cfg.icono || ''}"></i></span>`;
                            }).join('');

                            // 🔥 NUEVO: Mostrar punto pulsante si es un registro nuevo (sin ID_REGISTRO)
                            const puntoPulsante = !idRegistro && (origen === 'CORRECTIVO' || origen === 'PREVENTIVO' || origen === 'PRODUCTO_TERMINADO' || origen === 'PARO_MANUAL')
                                ? `<span class="punto-pulso punto-pulso-margin-left"></span>`
                                : '';

                            return marcasHtml
                                ? `<div style="display: flex; align-items: center; gap: 4px;">${marcasHtml}<span>${params.value}</span>${puntoPulsante}</div>`
                                : params.value;
                        }
                    },
                    {
                        field: 'Fecha',
                        headerName: 'Fecha',
                        editable: true,
                        width: anchoDG.Fecha,
                        cellClass: 'celda-azul',
                        pinned: 'left',
                        cellEditor: 'agDateStringCellEditor',
                        cellEditorParams: { browserDatePicker: true, min: '2020-01-01', max: '2035-12-31' },
                        valueFormatter: params => {
                            if (!params.value) return '';

                            // Manejar tanto Date como strings
                            let dateString = params.value;

                            // Si es un objeto Date, convertir a ISO string
                            if (params.value instanceof Date) {
                                dateString = params.value.toISOString();
                            }

                            // Extraer solo la parte de fecha (YYYY-MM-DD)
                            const soloFecha = dateString.split('T')[0];
                            return soloFecha;
                        }
                    },
                    {
                        field: 'Linea',
                        headerName: 'Línea',
                        editable: (params) => {
                            // Habilitar edición solo si la fila NO tiene ID_REGISTRO (es una fila nueva)
                            return !params.data?.ID_REGISTRO;
                        },
                        width: anchoDG.Linea,
                        cellClass: 'celda-azul',
                        pinned: 'left',
                        cellEditor: 'agSelectCellEditor',
                        cellEditorParams: () => ({ values: this.listaLineas.map(x => x.label) }),
                        valueFormatter: params => params.data?.id === 'TOTALES' ? '' : params.value || ''
                    },
                    {
                        field: 'Corrugador',
                        headerName: 'Corrugador',
                        editable: true,
                        width: 120,
                        cellClass: 'celda-azul',
                        pinned: 'left',
                        cellEditor: 'agSelectCellEditor',
                        cellEditorParams: { values: ['15-30', '30-30', '08-30', '04-30', '60-30'] },
                        valueFormatter: params => params.data?.id === 'TOTALES' ? '' : params.value || ''
                    },
                    {
                        field: 'Producto',
                        headerName: 'Producto',
                        editable: true,
                        width: anchoDG.Producto,
                        cellClass: 'celda-azul',
                        pinned: 'left',
                        cellEditor: 'articuloAutocompleteEditor',
                        valueFormatter: params => params.data?.id === 'TOTALES' ? '' : params.value || ''
                    },
                    {
                        field: 'Turno',
                        headerName: 'Turno',
                        editable: true,
                        width: anchoDG.Turno,
                        cellClass: 'celda-azul',
                        pinned: 'left',
                        valueFormatter: params => params.data?.id === 'TOTALES' ? '' : params.value || ''
                    },
                    {
                        field: 'Grupo',
                        headerName: 'Grupo',
                        editable: true,
                        width: anchoDG.Grupo,
                        cellClass: 'celda-azul',
                        pinned: 'left',
                        cellEditor: 'agSelectCellEditor',
                        cellEditorParams: { values: ['A', 'B', 'C', 'D'] },
                        valueFormatter: params => params.data?.id === 'TOTALES' ? '' : params.value || ''
                    },

                    // ✅ COMENTARIOS
                    {
                        field: 'Comentarios',
                        headerName: 'Comentarios',
                        editable: true,
                        width: anchoDG.Comentarios,
                        cellClass: 'celda-azul',
                        pinned: 'left',
                        cellEditor: 'agLargeTextCellEditor',
                        cellEditorParams: {
                            maxLength: 500
                        }
                    }
                ]
            },
            {
                headerName: 'PRODUCCIÓN',
                headerClass: 'header-grupo-amarillo',
                children: [
                    { field: 'PesoMinimo', headerName: 'PESO MÍNIMO', editable: false, width: 120, cellClass: 'celda-gris', valueFormatter: params => this.formatearNumero(params.value) },
                    { field: 'TRLiberados', headerName: 'TR LIBERADOS', width: 120, ...this.getColumnaNumerica('celda-blanca'),
                        // 🔒 En filas de producto terminado el dato viene de NWSCALE
                        editable: params => !this.esFilaProductoTerminado(params.data),
                        cellClass: params => this.esFilaProductoTerminado(params.data) ? 'celda-gris' : 'celda-blanca' },
                    { field: 'ProduccionNeta', headerName: 'PRODUCCIÓN NETA', width: 140, ...this.getColumnaNumerica('celda-blanca'),
                        // 🔒 En filas de producto terminado el dato viene de NWSCALE
                        editable: params => !this.esFilaProductoTerminado(params.data),
                        cellClass: params => this.esFilaProductoTerminado(params.data) ? 'celda-gris' : 'celda-blanca' },
                    { field: 'PesoEstandar', headerName: 'PESO ESTÁNDAR', editable: false, width: 140, cellClass: 'celda-verde-formula', valueFormatter: params => this.formatearNumero(params.value) },
                    { field: 'PorcentajeSobrepeso', headerName: '% SOBREPESO', editable: false, width: 120, cellClass: 'celda-verde-formula', valueFormatter: params => this.formatearPorcentaje(params.value) },
                    { field: 'ScrapSinCorteSierra', headerName: 'SCRAP S/CORTES SIERRA', width: 150, ...this.getColumnaNumerica('celda-blanca'),
                        // 🔒 En filas de producto terminado el dato viene de NWSCALE
                        editable: params => !this.esFilaProductoTerminado(params.data),
                        cellClass: params => this.esFilaProductoTerminado(params.data) ? 'celda-gris' : 'celda-blanca' },
                    { field: 'ScrapCorteSierra', headerName: 'SCRAP CORTES SIERRA', width: 150, ...this.getColumnaNumerica('celda-blanca'), editable: true },
                    { field: 'ScrapTotal', headerName: 'SCRAP TOTAL', editable: false, width: 130, cellClass: 'celda-verde-formula', valueFormatter: params => this.formatearNumero(params.value) },
                    { field: 'PorcentajeScrapSinCorte', headerName: '% SCRAP S/CORTE', editable: false, width: 130, cellClass: 'celda-verde-formula', valueFormatter: params => this.formatearPorcentaje(params.value) },
                    { field: 'PorcentajeScrapCorte', headerName: '% SCRAP CORTE', editable: false, width: 130, cellClass: 'celda-verde-formula', valueFormatter: params => this.formatearPorcentaje(params.value) },
                    { field: 'KgReproceso', headerName: 'KG REPROCESO', width: 130, ...this.getColumnaNumerica('celda-blanca') },
                    { field: 'Carbonato', headerName: 'CARBONATO', width: 120, ...this.getColumnaNumerica('celda-blanca') }
                ]
            },
            {
                headerName: 'DISPONIBILIDAD',
                headerClass: 'header-grupo-azul',
                children: [
                    { field: 'HorasProgramadas', headerName: 'HORAS PROGRAMADAS', width: 140, ...this.getColumnaNumerica('celda-gris') }
                ]
            },
            {
                headerName: 'TIEMPO NO DISPONIBLE',
                headerClass: 'header-grupo-rosa',
                children: [
                    { field: 'MantenimientoPreventivo', headerName: 'MANTENIMIENTO PREVENTIVO', width: 140, ...this.getColumnaNumerica('celda-rosa'), editable: false },
                    { field: 'ControlInventarios', headerName: 'CONTROL INVENTARIOS', width: 140, ...this.getColumnaNumerica('celda-rosa') },
                    { field: 'FaltaEnergia', headerName: 'FALTA ENERGÍA ELÉCTRICA', width: 140, ...this.getColumnaNumerica('celda-rosa') },
                    { field: 'FaltaMateriaPrima', headerName: 'FALTA MATERIA PRIMA E INSUMOS', width: 170, ...this.getColumnaNumerica('celda-rosa') },
                    { field: 'PreparacionCambio', headerName: 'PREPARACIÓN DE LÍNEA', width: 150, ...this.getColumnaNumerica('celda-rosa') },
                    { field: 'ArranqueEstabilizacion', headerName: 'ARRANQUE Y ESTABILIZACIÓN', width: 150, ...this.getColumnaNumerica('celda-rosa') },
                    { field: 'TiempoMttoCorrectivosArranque', headerName: 'MTTO CORRECTIVOS ARRANQUE', width: 170, ...this.getColumnaNumerica('celda-rosa') }
                ]
            },
            {
                headerName: 'TIEMPO NO PRODUCTIVO',
                headerClass: 'header-grupo-verde-claro',
                children: [
                    { field: 'TiempoMuertoCorrectivos', headerName: 'TIEMPO MUERTO POR CORRECTIVOS', width: 110, ...this.getColumnaNumerica('celda-verde-claro'), editable: false },
                    { field: 'TiempoMuertoHerramentales', headerName: 'TIEMPO MUERTO HERRAMENTAL', width: 140, ...this.getColumnaNumerica('celda-verde-claro'), editable: false },
                    { field: 'CambioMoldeSetupExcesos', headerName: 'CAMBIO DE MOLDE (SETUP) EXCESOS', width: 170, ...this.getColumnaNumerica('celda-verde-claro') },
                    { field: 'TiempoMuertoArrancar', headerName: 'TIEMPO MUERTO POR ARRANCAR', width: 110, ...this.getColumnaNumerica('celda-verde-claro') },
                    { field: 'TiempoMuertoProceso', headerName: 'TIEMPO MUERTO PROCESO', width: 110, ...this.getColumnaNumerica('celda-verde-claro') }
                ]
            },
            {
                headerName: 'KPIs',
                headerClass: 'header-grupo-verde',
                children: [
                    { field: 'TiempoDisponible', headerName: 'TIEMPO DISPONIBLE', editable: false, width: 110, cellClass: 'celda-verde-fuerte', valueFormatter: params => this.formatearNumero(params.value) },
                    { field: 'TiempoProductivo', headerName: 'TIEMPO PRODUCTIVO', editable: false, width: 110, cellClass: 'celda-verde-fuerte', valueFormatter: params => this.formatearNumero(params.value) }
                ]
            },
            {
                headerName: 'RENDIMIENTO Y OEE',
                headerClass: 'header-grupo-verde-fuerte',
                children: [
                    { field: 'DisponibilidadPorcentaje', headerName: 'DISPONIBILIDAD %', editable: false, width: 130, cellClass: 'celda-verde-fuerte', valueFormatter: params => this.formatearPorcentaje(params.value) },
                    { field: 'KgPorTiempoDisponible', headerName: 'KG POR TIEMPO DISPONIBLE', editable: false, width: 150, cellClass: 'celda-verde-fuerte', valueFormatter: params => this.formatearNumero(params.value) },
                    { field: 'KgHrLinea', headerName: 'KG/HR X LINEA (capacidad instalada)', editable: false, width: 150, cellClass: 'celda-rosa', valueFormatter: params => this.formatearNumero(params.value) },
                    { field: 'KgHrProducto', headerName: 'KG/HR X PRODUCTO (historial)', editable: false, width: 150, cellClass: 'celda-rosa', valueFormatter: params => this.formatearNumero(params.value) },
                    { field: 'KgNetosHrReales', headerName: 'KG NETOS/HR REALES (tiempo productivo)', editable: false, width: 150, cellClass: 'celda-verde-fuerte', valueFormatter: params => this.formatearNumero(params.value) },
                    { field: 'PorcentajeRendimiento', headerName: '% RENDIMIENTO', editable: false, width: 120, cellClass: 'celda-verde-fuerte', valueFormatter: params => this.formatearPorcentaje(params.value) },
                    { field: 'PorcentajeCalidad', headerName: '% CALIDAD', editable: false, width: 110, cellClass: 'celda-verde-fuerte', valueFormatter: params => this.formatearPorcentaje(params.value) },
                    { field: 'PorcentajeOEE', headerName: '% OEE', editable: false, width: 110, cellClass: 'celda-verde-fuerte', valueFormatter: params => this.formatearPorcentaje(params.value) },
                    { field: 'ObjetivoEficiencia', headerName: 'OBJETIVO DE EFICIENCIA %', width: 140, ...this.getColumnaPorcentaje('celda-amarilla') },
                    { field: 'EficienciaOperativa', headerName: 'EFICIENCIA OPERATIVA', editable: false, width: 130, cellClass: 'celda-verde-fuerte', valueFormatter: params => this.formatearPorcentaje(params.value) }
                ]
            }
        ];

        this.columnDefs = columnDefs;

        const gridOptions = {
            domLayout: 'normal',
            columnDefs: columnDefs,
            context: {
                datos_usuario: this.datos_usuario,
                gestionArticulos: this.gestionArticulos,
                URLBase: this.URLBase,
                appProduccion: this
            },
            rowData: this.datosOriginales,
            components: {
                articuloAutocompleteEditor: ArticuloAutocompleteEditor
            },
            defaultColDef: {
                sortable: true,
                filter: true,
                resizable: true,
                editable: (params) => {
                    if (params.data?.id === 'TOTALES') return false;
                    const readonlyFields = [
                        'PesoMinimo', 'PesoEstandar', 'PorcentajeSobrepeso',
                        'ScrapTotal', 'PorcentajeScrapSinCorte', 'PorcentajeScrapCorte',
                        'TiempoDisponible', 'TiempoProductivo', 'Mes'
                    ];
                    return !readonlyFields.includes(params.colDef.field);
                },
                wrapHeaderText: true,
                autoHeaderHeight: true
            },
            undoRedoCellEditing: true,
            undoRedoCellEditingLimit: 20,
            rowSelection: 'multiple',
            animateRows: true,
            suppressHorizontalScroll: false,
            groupHeaderHeight: 40,
            headerHeight: 80,

            onCellEditingStarted: (event) => this.onCellEditingStarted(event),

            onCellEditingStopped: (event) => this.onCellEditingStopped(event),

            onCellValueChanged: (event) => this.onCellChanged(event),

            onFilterChanged: () => this.recalcularTotales(),

            onModelUpdated: (params) => {
                let count = 0;
                params.api.forEachNodeAfterFilterAndSort(node => {
                    if (node.data && node.data.id !== 'TOTALES') count++;
                });
                const el = document.getElementById('contadorRegistros');
                if (el) el.textContent = `${count} registro${count === 1 ? '' : 's'}`;
            },

            onGridReady: (params) => {
                this.gridApi = params.api;
                this.gridColumnApi = params.columnApi;
                // Anchos responsivos del grupo fijo DATOS GENERALES
                this.configurarAnchosResponsivosDatosGenerales();
                this.inicializarTooltipsGrid();
            },
            getRowStyle: params => {
                if (params.data && params.data.id === 'TOTALES') {
                    return {
                        fontWeight: 'bold',
                        backgroundColor: '#e9ecef',
                        borderTop: '2px solid #0058a1'
                    };
                }
                return null;
            },
            rowClassRules: {
                'fila-totales': params => params.data?.id === 'TOTALES',
                'row-correctivo': params => params.data?._rowClass === 'row-correctivo',
                'row-preventivo': params => params.data?._rowClass === 'row-preventivo',
                'row-producto-terminado': params => params.data?._rowClass === 'row-producto-terminado',
                'row-paro': params => params.data?._rowClass === 'row-paro',
                'fila-nueva': params => params.data?._esNuevo === true
            },

            // ✅ NUEVO: Cell processor para mostrar emojis
            processCellForClipboard: params => {
                // Para que el emoji no se copie en el portapapeles
                if (params.column.field === 'Mes') {
                    return params.value;
                }
                return params.value;
            },

        };

        new agGrid.Grid(gridDiv, gridOptions);
    }

    inicializarTooltipsGrid() {
        setTimeout(() => {
            const tooltipElements = document.querySelectorAll('[data-bs-toggle="tooltip"]');
            tooltipElements.forEach(el => {
                const existingTooltip = bootstrap.Tooltip.getInstance(el);
                if (existingTooltip) existingTooltip.dispose();
                // Después
                new bootstrap.Tooltip(el, {
                    container: 'body'   // 🔥 Sale del scope del AG-Grid
                });
            });
        }, 100);
    }

    onCellChanged(event) {

        if (event.data.id === 'TOTALES') {
            event.api.undoCellEditing();
            return;
        }

        const row = event.data;

        if (row.Fecha) {
            row.Mes = this.obtenerNombreMes(row.Fecha);
        }

        this.recalcularFila(row);
        event.node.setData(row);

        this.cambiosPendientes.push({
            id: row.id,
            campo: event.colDef.field,
            valorAnterior: event.oldValue,
            valorNuevo: event.newValue
        });

        this.gridApi.refreshCells({ rowNodes: [event.node], force: true });
        this.recalcularTotales();
    }

    // 🔥 NUEVO: Guardar valor anterior cuando se inicia la edición
    onCellEditingStarted(event) {
        // Guardar valor anterior en un objeto temporal
        if (!this._valorAnterior) {
            this._valorAnterior = {};
        }

        const key = `${event.rowIndex}_${event.column.field}`;
        this._valorAnterior[key] = event.value;

        // Seleccionar el texto si es campo numérico o texto
        if (event.node.data?.id !== 'TOTALES') {
            setTimeout(() => {
                // Dar foco al editor y seleccionar texto
                const editor = event.editor;
                if (editor && editor.gui && editor.gui.input) {
                    editor.gui.input.select?.();
                }
            }, 0);
        }
    }

    // 🔥 NUEVO: Restaurar valor anterior si la celda queda vacía
    onCellEditingStopped(event) {
        if (!event || !event.column || event.node.data?.id === 'TOTALES') {
            return;
        }

        // Si no cambió nada, no hacer nada
        if (event.newValue === event.oldValue) {
            return;
        }

        const key = `${event.rowIndex}_${event.column.field}`;
        const valorAnterior = this._valorAnterior?.[key];

        // Si el nuevo valor está vacío o es null, restaurar el anterior
        if ((event.newValue === null || event.newValue === '' || event.newValue === undefined) && valorAnterior !== null && valorAnterior !== undefined) {
            // Restablecer el valor anterior
            event.node.setDataValue(event.column.field, valorAnterior);
        }

        // Limpiar el registro temporal
        delete this._valorAnterior[key];
    }

    recalcularFila(row) {
        row.PesoEstandar = this.calcularPesoEstandar(row);
        row.PorcentajeSobrepeso = this.calcularSobrepeso(row);
        row.ScrapTotal = this.calcularScrapTotal(row);
        row.PorcentajeScrapSinCorte = this.calcularScrapSinCorte(row);
        row.PorcentajeScrapCorte = this.calcularScrapCorte(row);
        row.TiempoDisponible = this.calcularTiempoDisponible(row);
        row.TiempoProductivo = this.calcularTiempoProductivo(row);
        row.KgPorTiempoDisponible = this.calcularKgPorTiempoDisponible(row);
        row.KgNetosHrReales = this.calcularKgNetosHrReales(row);
        row.PorcentajeRendimiento = this.calcularPorcentajeRendimiento(row);
        row.PorcentajeEficienciaProducto = row.PorcentajeRendimiento;
        row.PorcentajeCalidad = this.calcularPorcentajeCalidad(row);
        row.DisponibilidadPorcentaje = this.calcularDisponibilidadPorcentaje(row);
        row.PorcentajeOEE = this.calcularPorcentajeOEE(row);
        row.EficienciaOperativa = this.calcularEficienciaOperativa(row);
    }

    recalcularTotales() {
        if (!this.gridApi) return;
        const filaTotales = this.obtenerTotalesGrid();
        this.gridApi.setPinnedBottomRowData([filaTotales]);
    }
    // ========================================
    // 🔥 Métodos wrapper para validación de Productos Terminados
    // ========================================
    async validarProductosTerminadosExistentes(ids, tipoProceso) {
        // 🔥 Delegado al helper compartido
        return await ProductosTerminadosHelper.validarProductosTerminadosExistentes(ids, tipoProceso, this.URLBase);
    }

    mostrarModalProductosOmitidos(productosOmitidos) {
        // 🔥 Delegado al helper compartido
        ProductosTerminadosHelper.mostrarModalProductosOmitidos(productosOmitidos);
    }

    formatearFechaCreacion(fechaCreacion) {
    // 🔥 Delegado al helper compartido
        return ProductosTerminadosHelper.formatearFechaCreacion(fechaCreacion);
    }

    // ========================================
    // Cálculos
    // ========================================
    calcularPesoEstandar(row) {
        return (parseFloat(row.PesoMinimo) || 0) * (parseFloat(row.TRLiberados) || 0);
    }

    calcularSobrepeso(row) {
        const produccion = parseFloat(row.ProduccionNeta) || 0;
        const pesoEstandar = parseFloat(row.PesoEstandar) || 0;
        if (pesoEstandar <= 0) return 0;
        return ((produccion / pesoEstandar) - 1) * 100;
    }

    calcularScrapTotal(row) {
        return (parseFloat(row.ScrapSinCorteSierra) || 0) + (parseFloat(row.ScrapCorteSierra) || 0);
    }

    calcularScrapSinCorte(row) {
        const scrap = parseFloat(row.ScrapSinCorteSierra) || 0;
        const produccion = parseFloat(row.ProduccionNeta) || 0;
        if (produccion <= 0) return 0;
        return (scrap / produccion) * 100;
    }

    calcularScrapCorte(row) {
        const scrap = parseFloat(row.ScrapCorteSierra) || 0;
        const produccion = parseFloat(row.ProduccionNeta) || 0;
        if (produccion <= 0) return 0;
        return (scrap / produccion) * 100;
    }

    calcularTiempoDisponible(row) {
        const horas = parseFloat(row.HorasProgramadas) || 0;
        const tiempoNoDisponible =
            (parseFloat(row.MantenimientoPreventivo) || 0) +
            (parseFloat(row.ControlInventarios) || 0) +
            (parseFloat(row.FaltaEnergia) || 0) +
            (parseFloat(row.FaltaMateriaPrima) || 0) +
            (parseFloat(row.PreparacionCambio) || 0) +
            (parseFloat(row.ArranqueEstabilizacion) || 0) +
            (parseFloat(row.TiempoMttoCorrectivosArranque) || 0);
        return Math.max(horas - tiempoNoDisponible, 0);
    }

    calcularTiempoProductivo(row) {
        const disponible = parseFloat(row.TiempoDisponible) || 0;
        const tiempoNoProductivo =
            (parseFloat(row.TiempoMuertoCorrectivos) || 0) +
            (parseFloat(row.TiempoMuertoHerramentales) || 0) +
            (parseFloat(row.CambioMoldeSetupExcesos) || 0) +
            (parseFloat(row.TiempoMuertoArrancar) || 0) +
            (parseFloat(row.TiempoMuertoProceso) || 0);
        return Math.max(disponible - tiempoNoProductivo, 0);
    }

    calcularKgPorTiempoDisponible(row) {
        const tiempoDisponible = parseFloat(row.TiempoDisponible) || 0;
        const kgHrProducto = parseFloat(row.KgHrProducto) || 0;
        return tiempoDisponible * kgHrProducto;
    }

    calcularKgNetosHrReales(row) {
        const tiempoProductivo = parseFloat(row.TiempoProductivo) || 0;
        if (tiempoProductivo <= 0) return 0;
        const produccion = parseFloat(row.ProduccionNeta) || 0;
        const scrap = parseFloat(row.ScrapTotal) || 0;
        return (produccion + scrap) / tiempoProductivo;
    }

    calcularPorcentajeRendimiento(row) {
        const kgHrProducto = parseFloat(row.KgHrProducto) || 0;
        if (kgHrProducto <= 0) return 0;
        return (parseFloat(row.KgNetosHrReales) || 0) / kgHrProducto * 100;
    }

    calcularPorcentajeCalidad(row) {
        const produccion = parseFloat(row.ProduccionNeta) || 0;
        const scrap = parseFloat(row.ScrapTotal) || 0;
        const total = produccion + scrap;
        if (total <= 0) return 0;
        return (produccion / total) * 100;
    }

    calcularDisponibilidadPorcentaje(row) {
        const tiempoDisponible = parseFloat(row.TiempoDisponible) || 0;
        if (tiempoDisponible <= 0) return 0;
        return (parseFloat(row.TiempoProductivo) || 0) / tiempoDisponible * 100;
    }

    calcularPorcentajeOEE(row) {
        const disponibilidad = (parseFloat(row.DisponibilidadPorcentaje) || 0) / 100;
        const rendimiento = (parseFloat(row.PorcentajeRendimiento) || 0) / 100;
        const calidad = (parseFloat(row.PorcentajeCalidad) || 0) / 100;
        return disponibilidad * rendimiento * calidad * 100;
    }

    calcularEficienciaOperativa(row) {
        const kgPorTiempoDisponible = parseFloat(row.KgPorTiempoDisponible) || 0;
        if (kgPorTiempoDisponible <= 0) return 0;
        return (parseFloat(row.ProduccionNeta) || 0) / kgPorTiempoDisponible * 100;
    }

    // ========================================
    // Totales
    // ========================================
    obtenerTotalesGrid() {

        const totales = {
            id: 'TOTALES',
            Mes: null, Fecha: null, Linea: null, Corrugador: null,
            Producto: null, Turno: null, Grupo: null,
            PesoMinimo: 0, TRLiberados: 0, ProduccionNeta: 0,
            PesoEstandar: 0, PorcentajeSobrepeso: null,
            ScrapSinCorteSierra: 0, ScrapCorteSierra: 0, ScrapTotal: 0,
            PorcentajeScrapSinCorte: null, PorcentajeScrapCorte: null,
            KgReproceso: 0, Carbonato: 0,
            HorasProgramadas: 0,
            MantenimientoPreventivo: 0, ControlInventarios: 0,
            FaltaEnergia: 0, FaltaMateriaPrima: 0,
            PreparacionCambio: 0, ArranqueEstabilizacion: 0,
            TiempoMttoCorrectivosArranque: 0,
            TiempoMuertoCorrectivos: 0, TiempoMuertoHerramentales: 0, CambioMoldeSetupExcesos: 0,
            TiempoMuertoArrancar: 0, TiempoMuertoProceso: 0,
            TiempoDisponible: 0, TiempoProductivo: 0,
            DisponibilidadPorcentaje: null,
            KgPorTiempoDisponible: 0,
            KgHrLinea: null, KgHrProducto: null,
            KgNetosHrReales: 0,
            PorcentajeRendimiento: null, PorcentajeCalidad: null,
            PorcentajeOEE: null, PorcentajeEficienciaProducto: null,
            ObjetivoEficiencia: null,   // se calcula como promedio al final
            EficienciaOperativa: null
        };

        // Acumuladores para el promedio de ObjetivoEficiencia
        let sumaObjetivoEficiencia = 0;
        let conteoObjetivoEficiencia = 0;

        // 🔥 CAMBIO: solo suma las filas que pasan el filtro
        this.gridApi.forEachNodeAfterFilter(node => {
            if (!node.data || node.data.id === 'TOTALES') return;

            totales.PesoMinimo += Number(node.data.PesoMinimo || 0);
            totales.TRLiberados += Number(node.data.TRLiberados || 0);
            totales.ProduccionNeta += Number(node.data.ProduccionNeta || 0);
            totales.PesoEstandar += Number(node.data.PesoEstandar || 0);
            totales.ScrapSinCorteSierra += Number(node.data.ScrapSinCorteSierra || 0);
            totales.ScrapCorteSierra += Number(node.data.ScrapCorteSierra || 0);
            totales.ScrapTotal += Number(node.data.ScrapTotal || 0);
            totales.KgReproceso += Number(node.data.KgReproceso || 0);
            totales.Carbonato += Number(node.data.Carbonato || 0);
            totales.HorasProgramadas += Number(node.data.HorasProgramadas || 0);
            totales.MantenimientoPreventivo += Number(node.data.MantenimientoPreventivo || 0);
            totales.ControlInventarios += Number(node.data.ControlInventarios || 0);
            totales.FaltaEnergia += Number(node.data.FaltaEnergia || 0);
            totales.FaltaMateriaPrima += Number(node.data.FaltaMateriaPrima || 0);
            totales.PreparacionCambio += Number(node.data.PreparacionCambio || 0);
            totales.ArranqueEstabilizacion += Number(node.data.ArranqueEstabilizacion || 0);
            totales.TiempoMttoCorrectivosArranque += Number(node.data.TiempoMttoCorrectivosArranque || 0);
            totales.TiempoMuertoCorrectivos += Number(node.data.TiempoMuertoCorrectivos || 0);
            totales.TiempoMuertoHerramentales += Number(node.data.TiempoMuertoHerramentales || 0);
            totales.CambioMoldeSetupExcesos += Number(node.data.CambioMoldeSetupExcesos || 0);
            totales.TiempoMuertoArrancar += Number(node.data.TiempoMuertoArrancar || 0);
            totales.TiempoMuertoProceso += Number(node.data.TiempoMuertoProceso || 0);
            totales.TiempoDisponible += Number(node.data.TiempoDisponible || 0);
            totales.TiempoProductivo += Number(node.data.TiempoProductivo || 0);
            totales.KgPorTiempoDisponible += Number(node.data.KgPorTiempoDisponible || 0);
            totales.KgNetosHrReales += Number(node.data.KgNetosHrReales || 0);

            // ObjetivoEficiencia: se promedia, no se suma
            const objetivo = node.data.ObjetivoEficiencia;
            if (objetivo !== null && objetivo !== undefined && objetivo !== '' && !isNaN(Number(objetivo))) {
                sumaObjetivoEficiencia += Number(objetivo);
                conteoObjetivoEficiencia++;
            }
        });

        totales.ObjetivoEficiencia = conteoObjetivoEficiencia > 0
            ? sumaObjetivoEficiencia / conteoObjetivoEficiencia
            : null;

        if (totales.PesoEstandar > 0) {
            totales.PorcentajeSobrepeso = ((totales.ProduccionNeta / totales.PesoEstandar) - 1) * 100;
        }

        if (totales.ProduccionNeta > 0) {
            totales.PorcentajeScrapSinCorte = (totales.ScrapSinCorteSierra / totales.ProduccionNeta) * 100;
            totales.PorcentajeScrapCorte = (totales.ScrapCorteSierra / totales.ProduccionNeta) * 100;
        }

        if (totales.TiempoDisponible > 0) {
            totales.DisponibilidadPorcentaje = (totales.TiempoProductivo / totales.TiempoDisponible) * 100;
        }

        const totalProdCalidad = totales.ProduccionNeta + totales.ScrapTotal;
        if (totalProdCalidad > 0) {
            totales.PorcentajeCalidad = (totales.ProduccionNeta / totalProdCalidad) * 100;
        }

        return totales;
    }

    // ========================================
    // Guardar
    // ========================================
    async guardarCambios() {

        const datos = this.obtenerDatosGrid();

        if (datos.length === 0) {
            AlertManager.mostrar("No hay datos para guardar", "warning");
            return;
        }

        //const camposObligatorios = [
        //    { campo: "FECHA", nombre: "Fecha" },
        //    { campo: "LINEA", nombre: "Línea" },
        //    { campo: "CORRUGADOR", nombre: "Corrugador" },
        //    { campo: "PRODUCTO", nombre: "Producto" },
        //    { campo: "TURNO", nombre: "Turno" },
        //    { campo: "GRUPO", nombre: "Grupo" },
        //    { campo: "HORAS_PROGRAMADAS", nombre: "Horas Programadas" }
        //];

        //for (let i = 0; i < datos.length; i++) {
        //    const fila = datos[i];
        //    for (const campo of camposObligatorios) {
        //        if (!fila[campo.campo] && fila[campo.campo] !== 0) {
        //            AlertManager.mostrar(`Falta el campo "${campo.nombre}" en la fila ${i + 1}`, "warning");
        //            return;
        //        }
        //    }
        //}

        $("#btnGuardarCambios")
            .prop("disabled", true)
            .html('<span class="spinner-border spinner-border-sm me-2"></span>Guardando...');

        try {

            const response = await $.ajax({
                url: `/${this.URLBase}/GuardarTiemposMuertosCorrugado`,
                type: "POST",
                data: JSON.stringify(datos),
                contentType: "application/json",
                beforeSend: () => { GlobalUtil.mostrarLoader(true); }
            });

            if (response && response.Status === "CONFLICTO") {
                AlertManager.mostrar(
                    response.Message || "La fila fue modificada por otro usuario. Recarga los datos e intenta de nuevo.",
                    "warning"
                );
                await this.consultarDatos();
                $("#btnGuardarCambios").html('<i class="bi bi-save me-1"></i>Guardar').prop("disabled", false);
                return;
            }

            if (response.Status === "SI") {
                AlertManager.mostrar("Datos guardados correctamente", "success");
                this.cambiosPendientes = [];
                await this.consultarDatos();
            } else {
                AlertManager.mostrar(response.Message, "warning");
            }

        } catch (error) {
            console.error(error);
            AlertManager.mostrar(error?.responseJSON?.Message || error?.responseText || 'Error al guardar', "danger");
        } finally {
            $("#btnGuardarCambios")
                .prop("disabled", false)
                .html('<i class="bi bi-save-fill me-1"></i>Guardar');
            GlobalUtil.mostrarLoader(false);
        }
    }

    obtenerDatosGrid() {

        const datos = [];

        const redondear = (valor, decimales = 2) => {
            if (valor === null || valor === undefined || isNaN(valor)) return 0;
            return Math.round(valor * Math.pow(10, decimales)) / Math.pow(10, decimales);
        };

        this.gridApi.forEachNode(node => {
            if (node.data.id !== 'TOTALES') {

                // ✅ Normalizar OTMC/OTMP a JSON array y ID_PARO a pipe string
                const otmcFinal = this.serializarListaOT(node.data.OTMC);
                const otmpFinal = this.serializarListaOT(node.data.OTMP);
                const idParoFinal = this.normalizarListaOTTexto(node.data.ID_PARO);

                datos.push({
                    ID_REGISTRO: node.data.ID_REGISTRO || null,
                    MODO: node.data.MODO || null,
                    FECHA_INICIO_RANGO: node.data.FECHA_INICIO_RANGO || null,
                    FECHA_FIN_RANGO: node.data.FECHA_FIN_RANGO || null,
                    TOKEN: node.data.TOKEN || null,
                    CLAVE_SYNC: node.data.CLAVE_SYNC || null,
                    OTMC: otmcFinal,
                    OTMP: otmpFinal,
                    ID_PRODUCTO_TERMINADO: node.data.ID_PRODUCTO_TERMINADO || null,
                    ID_PARO: idParoFinal || null,
                    MES: node.data.Mes,
                    FECHA: node.data.Fecha,
                    LINEA: node.data.Linea,
                    CORRUGADOR: node.data.Corrugador,
                    PRODUCTO: node.data.Producto,
                    TURNO: node.data.Turno,
                    GRUPO: node.data.Grupo,
                    COMENTARIOS: node.data.Comentarios || '',
                    PESO_MINIMO: redondear(node.data.PesoMinimo, 2),
                    TRLIBERADOS: redondear(node.data.TRLiberados, 2),
                    PRODUCCION_NETA: redondear(node.data.ProduccionNeta, 2),
                    PESO_ESTANDAR: redondear(node.data.PesoEstandar, 2),
                    PORCENTAJE_SOBREPESO: redondear(node.data.PorcentajeSobrepeso, 2),
                    SCRAP_SIN_CORTE_SIERRA: redondear(node.data.ScrapSinCorteSierra, 2),
                    SCRAP_CORTE_SIERRA: redondear(node.data.ScrapCorteSierra, 2),
                    SCRAP_TOTAL: redondear(node.data.ScrapTotal, 2),
                    PORCENTAJE_SCRAP_SIN_CORTE: redondear(node.data.PorcentajeScrapSinCorte, 2),
                    PORCENTAJE_SCRAP_CORTE: redondear(node.data.PorcentajeScrapCorte, 2),
                    KG_REPROCESO: redondear(node.data.KgReproceso, 2),
                    CARBONATO: redondear(node.data.Carbonato, 2),
                    HORAS_PROGRAMADAS: redondear(node.data.HorasProgramadas, 2),
                    MANTENIMIENTO_PREVENTIVO: redondear(node.data.MantenimientoPreventivo, 2),
                    CONTROL_INVENTARIOS: redondear(node.data.ControlInventarios, 2),
                    FALTA_ENERGIA: redondear(node.data.FaltaEnergia, 2),
                    FALTA_MATERIA_PRIMA: redondear(node.data.FaltaMateriaPrima, 2),
                    PREPARACION_CAMBIO: redondear(node.data.PreparacionCambio, 2),
                    ARRANQUE_ESTABILIZACION: redondear(node.data.ArranqueEstabilizacion, 2),
                    TIEMPO_MTTO_CORRECTIVOS_ARRANQUE: redondear(node.data.TiempoMttoCorrectivosArranque, 2),
                    TIEMPO_MUERTO_CORRECTIVOS: redondear(node.data.TiempoMuertoCorrectivos, 2),
                    TIEMPO_MUERTO_HERRAMENTALES: redondear(node.data.TiempoMuertoHerramentales, 2),
                    CAMBIO_MOLDE_SETUP_EXCESOS: redondear(node.data.CambioMoldeSetupExcesos, 2),
                    TIEMPO_MUERTO_ARRANCAR: redondear(node.data.TiempoMuertoArrancar, 2),
                    TIEMPO_MUERTO_PROCESO: redondear(node.data.TiempoMuertoProceso, 2),
                    TIEMPO_DISPONIBLE: redondear(node.data.TiempoDisponible, 2),
                    TIEMPO_PRODUCTIVO: redondear(node.data.TiempoProductivo, 2),
                    KG_HR_LINEA: redondear(node.data.KgHrLinea || 0, 2),
                    KG_HR_PRODUCTO: redondear(node.data.KgHrProducto || 0, 2),
                    OBJETIVO_EFICIENCIA: redondear(node.data.ObjetivoEficiencia || 0, 2),
                    DISPONIBILIDAD_PORCENTAJE: redondear(node.data.DisponibilidadPorcentaje || 0, 2),
                    KG_POR_TIEMPO_DISPONIBLE: redondear(node.data.KgPorTiempoDisponible || 0, 2),
                    KG_NETOS_HR_REALES: redondear(node.data.KgNetosHrReales || 0, 2),
                    PORCENTAJE_RENDIMIENTO: redondear(node.data.PorcentajeRendimiento || 0, 2),
                    PORCENTAJE_CALIDAD: redondear(node.data.PorcentajeCalidad || 0, 2),
                    PORCENTAJE_OEE: redondear(node.data.PorcentajeOEE || 0, 2),
                    PORCENTAJE_EFICIENCIA_PRODUCTO: redondear(node.data.PorcentajeEficienciaProducto || 0, 2),
                    EFICIENCIA_OPERATIVA: redondear(node.data.EficienciaOperativa || 0, 2),
                    USUARIO: this.datos_usuario[0].EMAIL,
                    PLANTA: this.datos_usuario[0].PLANTA
                });
            }
        });

        return datos;
    }

    async exportarExcel() {
        await this.asegurarFiltrosAplicados();
        const exporter = new ExcelExporterCorrugado(this.gridApi, this.columnDefs,
            (filas) => this.calcularTotalesParaFilas(filas));
        exporter.exportarConFormato();
    }

    // Totales para un subconjunto de filas (solo registros ya guardados).
    calcularTotalesParaFilas(filas) {
        const gridOriginal = this.gridApi;
        this.gridApi = {
            forEachNodeAfterFilter: (cb) => filas.forEach(data => cb({ data }))
        };
        try {
            return this.obtenerTotalesGrid();
        } finally {
            this.gridApi = gridOriginal;
        }
    }

    // ========================================
    // ✅ FIX: configurarEventos con async + disabled en botones
    // ========================================
    configurarEventos() {
        $('#btnExportarExcel').on('click', () => this.exportarExcel());
        $('#btnGuardarCambios').on('click', () => this.guardarCambios());

        $('#btnEnviarCorreo').on('click', () => {
            const modal = new bootstrap.Modal(document.getElementById('modalEnviarExcelCorreo'));
            modal.show();
        });

        // Botón principal de filtros — async + protección doble click
        $('#btnAplicarFiltros').on('click', async () => {
            const $btn = $('#btnAplicarFiltros');
            $btn.prop('disabled', true);
            try {
                await this.consultarDatos();
            } finally {
                $btn.prop('disabled', false);
            }
        });

        // Botón filtros Producto Terminado — async + protección doble click
        // NWSCALE se unificó en el checkbox #chkIncluirNWSCALE del panel de datos salvados.

        $('#btnLimpiarFiltros').on('click', () => {
            $('#FiltroFechaInicio').val(DateUtils.obtenerFechaActual());
            $('#FiltroFechaFin').val(DateUtils.obtenerFechaActual());
            $('#FiltroTurno').val('');
            $('#FiltroProducto').val('');
            $('#FiltroLinea').val('');
            $('#chkIncluirNWSCALE').prop('checked', false);
            this.consultarDatos();
        });

        $('#FiltroFechaInicio, #FiltroFechaFin')
            .off('change')
            .on('change', () => {
                const fechaInicio = $('#FiltroFechaInicio').val();
                const fechaFin = $('#FiltroFechaFin').val();

                // Validar que la fecha inicio no sea mayor a la fecha fin
                if (fechaInicio && fechaFin && new Date(fechaInicio) > new Date(fechaFin)) {
                    AlertManager.mostrar(
                        "La fecha inicio no puede ser mayor a fecha fin",
                        "warning"
                    );
                    return;
                }

                $("#mesActual").text(this.formatearRangoFechas(fechaInicio, fechaFin));
                // No se consulta automaticamente: el usuario elige el rango y pulsa Buscar.
            });
    }

    formatearNumero(valor) {
        if (valor === null || valor === undefined || valor === '') return '';
        const numValue = typeof valor === 'number' ? valor : parseFloat(valor);
        if (isNaN(numValue)) return '';
        return numValue.toFixed(2);
    }

    formatearPorcentaje(valor) {
        if (valor === null || valor === undefined || valor === '') return '';
        return `${parseFloat(valor).toFixed(2)}%`;
    }

    formatearRangoFechas(fechaInicio, fechaFin) {
        const inicio = DateUtils.formatearFechaTexto(fechaInicio, false);
        const fin = DateUtils.formatearFechaTexto(fechaFin, true);
        return `Del ${inicio} al ${fin}`;
    }

    generarIdTemporal() {
        return `TMP_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    }

    async cargarLineas() {
        try {
            const lineas = await EquiposUtil.obtenerLineas(
                this.datos_usuario[0].PLANTA,
                (this.datos_usuario[0].PLANTA == "1" ? 7 : 7),
                null
            );
            this.listaLineas = lineas;
        } catch (error) {
            console.error(error);
        }
    }

    // ========================================
    // CRUD filas
    // ========================================
    agregarFila(params) {
        const nuevaFila = this.crearFilaVacia();
        nuevaFila.id = this.generarIdTemporal();

        // 🔥 Si es la fila de TOTALES, insertar ANTES de ella (en su índice)
        // Si no, insertar DESPUÉS de la fila seleccionada
        const addIndex = params.node.data?.id === 'TOTALES'
            ? undefined
            : params.node.rowIndex + 1;

        this.gridApi.applyTransaction({
            add: [nuevaFila],
            addIndex: addIndex
        });

        this.recalcularTotales();
        this.gridApi.refreshCells({ force: true });
        this.gridApi.redrawRows();
    }

    copiarFilaAnterior(params) {
        const filaActual = params.node.data;
        if (!filaActual || filaActual.id === 'TOTALES') return;

        const nuevaFila = JSON.parse(JSON.stringify(filaActual));
        nuevaFila.id = this.generarIdTemporal();
        nuevaFila.ID_REGISTRO = null;

        nuevaFila.OTMC = null;
        nuevaFila.OTMP = null;
        nuevaFila.ID_PRODUCTO_TERMINADO = null;
        nuevaFila.ID_PARO = null;
        nuevaFila._origen = null;
        nuevaFila._marcador = null;
        nuevaFila._rowClass = null;
        nuevaFila._esNuevo = null;

        if (nuevaFila.Fecha) {
            nuevaFila.Mes = this.obtenerNombreMes(nuevaFila.Fecha);
        }

        this.recalcularFila(nuevaFila);

        const addIndex = params.node.data?.id === 'TOTALES'
            ? undefined
            : params.node.rowIndex + 1;

        this.gridApi.applyTransaction({ add: [nuevaFila], addIndex });
        this.recalcularTotales();
    }

    async eliminarFila(params) {

        const fila = params?.node?.data || params?.data;

        if (!fila || fila.id === 'TOTALES') return;

        // Fila manual aún no guardada: se elimina al instante
        if (!fila.ID_REGISTRO) {
            this._quitarFilaDelGrid(fila);
            return;
        }

        // Registro ya guardado en BD: pedir confirmación
        ConfirmManager.mostrar({
            titulo: 'Eliminar registro guardado',
            mensaje: `
                <div style="text-align:left;color:#e6f0ff;line-height:1.6;">
                    ¿Está seguro de eliminar este registro?
                    <div style="margin-top:8px;">
                        <strong>Fecha:</strong> ${fila.Fecha || ''}<br>
                        <strong>Línea:</strong> ${fila.Linea || ''}<br>
                        <strong>Turno:</strong> ${fila.Turno || ''}
                    </div>
                    <div style="margin-top:10px;color:#fff7d6;">
                        Esta acción eliminará el registro de la base de datos y no se puede deshacer.
                    </div>
                </div>`,
            onConfirm: () => {
                GlobalUtil.mostrarLoader(true, 'Eliminando registro...');
                $.ajax({
                    url: `/${this.URLBase}/EliminarTiempoMuertoCorrugado`,
                    type: 'POST',
                    data: { idRegistro: fila.ID_REGISTRO },
                    success: (response) => {
                        GlobalUtil.mostrarLoader(false);
                        if (response.Status === 'SI') {
                            this._quitarFilaDelGrid(fila);
                            AlertManager.mostrar('Registro eliminado correctamente.', 'success');
                        } else {
                            AlertManager.mostrar(response.Message || 'No fue posible eliminar el registro.', 'warning');
                        }
                    },
                    error: () => {
                        GlobalUtil.mostrarLoader(false);
                        AlertManager.mostrar('Error al conectar con el servidor.', 'warning');
                    }
                });
            }
        });
    }

    _quitarFilaDelGrid(fila) {
        this.gridApi.applyTransaction({ remove: [fila] });
        this.recalcularTotales();
        this.gridApi.refreshCells({ force: true });
        this.gridApi.redrawRows();
    }

    configurarMenuContextual() {
        const menu = document.getElementById("menuContextual");

        document.querySelector('#tablaProduccion').addEventListener("contextmenu", (e) => {
            e.preventDefault();

            // 🔥 CAMBIO: detectar si la celda enfocada es de la fila anclada (totales)
            const focused = this.gridApi.getFocusedCell();

            if (focused && focused.rowPinned === 'bottom') {
                this.filaSeleccionada = this.gridApi.getPinnedBottomRow(focused.rowIndex);
            } else {
                const rowIndex = focused?.rowIndex;
                this.filaSeleccionada = this.gridApi.getDisplayedRowAtIndex(rowIndex);
            }

            const eliminar = menu.querySelector('[data-action="eliminar"]');
            const copiar = menu.querySelector('[data-action="copiar"]');

            // 🔥 En la fila de TOTALES solo permitir "Agregar", desactivar "Copiar" y "Eliminar"
            if (!this.filaSeleccionada || this.filaSeleccionada?.data?.id === 'TOTALES') {
                eliminar.style.display = "none";
                copiar.style.display = "none";
                menu.style.display = "block";
            } else {
                // Para filas normales (los registros guardados piden confirmación)
                eliminar.style.display = "block";
                copiar.style.display = "block";
            }

            menu.style.display = "block";

            const menuWidth = 180;
            const menuHeight = 150;
            let posX = Math.min(e.pageX, window.innerWidth - menuWidth - 10);
            let posY = Math.min(e.pageY, window.innerHeight - menuHeight - 10);
            posX = Math.max(10, posX);
            posY = Math.max(10, posY);

            menu.style.left = posX + "px";
            menu.style.top = posY + "px";
        });

        document.addEventListener("click", () => { menu.style.display = "none"; });

        menu.addEventListener("click", (e) => {
            const accion = e.target.dataset.action;

            // 🔥 Grid vacío: solo permitir agregar, tratándolo como click en TOTALES (agrega al final)
            if (!this.filaSeleccionada) {
                if (accion === "agregar") {
                    this.agregarFila({ node: { data: { id: 'TOTALES' } } });
                }
                menu.style.display = "none";
                return;
            }
            const params = { node: this.filaSeleccionada };
            if (accion === "agregar") this.agregarFila(params);
            if (accion === "copiar") this.copiarFilaAnterior(params);
            if (accion === "eliminar") this.eliminarFila(params);
            menu.style.display = "none";
        });
    }

    getColumnaNumerica(cellClass = '') {
        return {
            editable: true,
            cellEditor: 'agNumberCellEditor',
            cellClass: cellClass,
            valueParser: params => {
                if (params.newValue === null || params.newValue === undefined || params.newValue === '')
                    return null;
                const valor = GlobalUtil.darFormatoNum(params.newValue);
                return valor === '' ? null : Number(valor);
            },
            valueFormatter: params => this.formatearNumero(params.value)
        };
    }

    // 🔒 ¿La fila es de producto terminado (NWSCALE)?
    // Para producto terminado NWSCALE es la fuente oficial: TR Liberados,
    // Producción Neta y Scrap Sin Cortes NO se capturan a mano (se pisarían
    // en cada recarga). Scrap Cortes Sierra SÍ queda editable: NWSCALE lo deja en 0.
    esFilaProductoTerminado(data) {
        if (!data) return false;
        return data._origen === 'PRODUCTO_TERMINADO'
            || String(data.ORIGEN || '').toUpperCase() === 'NWSCALE';
    }

    getColumnaPorcentaje(cellClass = '') {
        return {
            editable: true,
            cellEditor: 'agNumberCellEditor',
            cellClass: cellClass,
            valueParser: params => {
                if (params.newValue === null || params.newValue === undefined || params.newValue === '')
                    return null;
                const valor = GlobalUtil.darFormatoNum(params.newValue);
                return valor === '' ? null : Number(valor);
            },
            valueFormatter: params => this.formatearPorcentaje(params.value)
        };
    }
}

// ========================================
// AUTOCOMPLETE EDITOR — igual que PVC (con fix de posicionamiento dinámico)
// ========================================
class ArticuloAutocompleteEditor {

    constructor() {
        this.articuloSeleccionado = null;
    }

    init(params) {
        this.params = params;
        this.valorInicial = params.value || '';   // 🔥 NUEVO
        this.articuloSeleccionado = null;         // 🔥 NUEVO
        this._avisado = false;                    // 🔥 NUEVO

        this.eContainer = document.createElement('div');
        this.eContainer.style.position = 'relative';

        this.eInput = document.createElement('input');
        this.eInput.className = 'form-control';
        this.eInput.value = this.valorInicial;    // 🔥 CAMBIO

        this.eDropdown = document.createElement('div');
        this.eDropdown.className = 'autocomplete-dropdown';

        this.eContainer.appendChild(this.eInput);
        this.eContainer.appendChild(this.eDropdown);

        this.gestionArticulos = params.context.gestionArticulos;
        this.datos_usuario = params.context.datos_usuario;
        this.URLBase = params.context.URLBase;
        this.appProduccion = params.context.appProduccion;

        $(this.eInput).on('input', async (e) => {
            const query = e.target.value;
            if (query.length >= 2) {
                const articulos = await this.gestionArticulos.obtenerArticulos(
                    query,
                    this.datos_usuario[0].EMAIL,
                    0
                );
                this.mostrarSugerencias(articulos);
            } else {
                this.eDropdown.innerHTML = '';
            }
        });
    }

    mostrarSugerencias(articulos) {
        this.eDropdown.innerHTML = '';

        const rect = this.eInput.getBoundingClientRect();
        const anchoDropdown = Math.max(rect.width, 450);
        const altoDropdown = 280;

        // Evitar que se salga por la derecha
        let left = rect.left;
        if (left + anchoDropdown > window.innerWidth) {
            left = window.innerWidth - anchoDropdown - 10;
        }

        // Voltear hacia arriba si no cabe abajo
        const espacioAbajo = window.innerHeight - rect.bottom;
        const cabeAbajo = espacioAbajo >= altoDropdown;

        if (cabeAbajo) {
            this.eDropdown.style.top = rect.bottom + 'px';
        } else {
            const topArriba = rect.top - altoDropdown;
            this.eDropdown.style.top = Math.max(topArriba, 10) + 'px';
        }

        this.eDropdown.style.left = left + 'px';
        this.eDropdown.style.width = anchoDropdown + 'px';

        articulos.forEach(articulo => {
            const item = document.createElement('div');
            item.className = 'autocomplete-item';
            item.innerHTML = `<strong>${articulo.CodigoArticulo}</strong><br><small>${articulo.DescripcionArticulo}</small>`;

            item.addEventListener('click', () => {
                this.eInput.value = articulo.CodigoArticulo;
                this.articuloSeleccionado = articulo;

                const row = this.params.node.data;
                row.Producto = articulo.CodigoArticulo;
                row.PesoMinimo = articulo.PesoMinimo || 0;
                row.DescripcionArticulo = articulo.DescripcionArticulo;
                row.KgHrProducto = parseFloat(articulo.KgsDia) / 24 || 0;
                row.KgHrLinea = parseFloat(articulo.KgsDia) / 24 || 0;

                const app = this.params.context.appProduccion;
                app.recalcularFila(row);
                app.recalcularTotales();

                this.eDropdown.innerHTML = '';

                this.params.api.refreshCells({
                    rowNodes: [this.params.node],
                    force: true
                });

                this.params.stopEditing();
            });

            this.eDropdown.appendChild(item);
        });
    }

    getGui() { return this.eContainer; }

    afterGuiAttached() {
        this.eInput.focus();
        this.eInput.select();
    }

    getValue() {
        // ✅ Eligió un artículo de la lista
        if (this.articuloSeleccionado) {
            return this.articuloSeleccionado.CodigoArticulo;
        }

        // ⚠️ Cambió el texto pero no seleccionó nada de la lista
        const textoActual = (this.eInput.value || '').trim();
        if (textoActual !== this.valorInicial && !this._avisado) {
            this._avisado = true;
            AlertManager.mostrar("Selecciona un artículo válido de la lista", "warning");
        }

        // En ambos casos se conserva el valor original
        return this.valorInicial;
    }

    destroy() { }

    isPopup() { return true; }
}


// ========================================
// EXPORTADOR EXCEL PARA CORRUGADO
// ========================================
class ExcelExporterCorrugado extends ExcelExporterBase {
    constructor(gridApi, columnDefs, calcularTotales) {
        super(gridApi, columnDefs, calcularTotales);
    }

    getSheetName() { return 'Causas Tiempos Muertos Corrugado'; }

    getFileNamePrefix() { return 'Produccion_Corrugado'; }

    getTextFields() { return ['Mes', 'Fecha', 'Linea', 'Corrugador', 'Producto', 'Turno', 'Grupo', 'Comentarios']; }

    getTotalsFontColor() { return 'FF0058A1'; }

    getTotalsBorderColor() { return 'FF0058A1'; }

    async exportarConFormato() {
        return super.exportarConFormato();
    }

    analizarEstructuraColumnas() {
        const grupos = [];
        let totalColumnas = 0;

        this.columnDefs.forEach(grupo => {
            if (grupo.children) {
                const numColumnas = grupo.children.length;
                grupos.push({
                    nombre: grupo.headerName || '',
                    columnas: numColumnas,
                    inicio: totalColumnas + 1,
                    fin: totalColumnas + numColumnas,
                    children: grupo.children
                });
                totalColumnas += numColumnas;
            }
        });

        return { grupos, totalColumnas };
    }

    agregarFilaGrupos(worksheet, estructura) {
        const fila = worksheet.addRow([]);

        estructura.grupos.forEach(grupo => {
            if (grupo.nombre) {
                fila.getCell(grupo.inicio).value = grupo.nombre;
                if (grupo.columnas > 1) {
                    worksheet.mergeCells(1, grupo.inicio, 1, grupo.fin);
                }
            }
        });
    }

    agregarFilaHeaders(worksheet, estructura) {
        const headers = [];
        estructura.grupos.forEach(grupo => {
            grupo.children.forEach(col => {
                headers.push(col.headerName);
            });
        });
        worksheet.addRow(headers);
    }

    agregarFilasDatos(worksheet, estructura) {
        const textFields = this.getTextFields();
        const filasExportadas = [];

        // ========================================
        // FILAS DE DATOS (solo las filtradas/ordenadas y ya guardadas)
        // ========================================
        this.gridApi.forEachNodeAfterFilterAndSort((node) => {
            if (!node.data || node.data.id === 'TOTALES') return;
            if (!this.esFilaPersistida(node.data)) return;

            filasExportadas.push(node.data);

            const fila = [];

            estructura.grupos.forEach(grupo => {
                grupo.children.forEach(col => {
                    let valor = node.data[col.field];

                    if (valor !== null && valor !== undefined && valor !== '' &&
                        !textFields.includes(col.field)) {
                        valor = parseFloat(valor);
                    }

                    if (valor === 0 || valor === '0') {
                        fila.push(0);
                    } else {
                        fila.push(valor || '');
                    }
                });
            });

            worksheet.addRow(fila);
        });

        // ========================================
        // FILA DE TOTALES (calculada sobre las filas exportadas)
        // ========================================
        const datosTotales = this.calcularTotales
            ? this.calcularTotales(filasExportadas)
            : ((this.gridApi.getPinnedBottomRow(0) || {}).data);

        if (datosTotales) {
            const fila = [];

            estructura.grupos.forEach(grupo => {
                grupo.children.forEach(col => {
                    let valor = datosTotales[col.field];

                    if (valor !== null && valor !== undefined && valor !== '' &&
                        !textFields.includes(col.field)) {
                        valor = parseFloat(valor);
                    } else if (textFields.includes(col.field)) {
                        valor = '';
                    }

                    if (valor === 0 || valor === '0') {
                        fila.push(0);
                    } else {
                        fila.push(valor || '');
                    }
                });
            });

            worksheet.addRow(fila);
        }
    }

    aplicarEstilos(worksheet, estructura) {
        // FILA 1: GRUPOS
        const filaGrupos = worksheet.getRow(1);
        filaGrupos.height = 30;

        estructura.grupos.forEach(grupo => {
            if (grupo.nombre) {
                const celda = filaGrupos.getCell(grupo.inicio);

                let colorFondo = '0058A1';
                let colorTexto = 'FFFFFF';

                // DATOS GENERALES
                if (grupo.nombre === 'DATOS GENERALES') {

                    colorFondo = 'B4A7D6';
                    colorTexto = '000000';

                }

                // PRODUCCIÓN
                else if (grupo.nombre === 'PRODUCCIÓN') {

                    colorFondo = 'F1C232';
                    colorTexto = '000000';

                }

                // DISPONIBILIDAD
                else if (grupo.nombre === 'DISPONIBILIDAD') {

                    colorFondo = '9FC5E8';
                    colorTexto = '000000';

                }

                // TIEMPO NO DISPONIBLE
                else if (grupo.nombre === 'TIEMPO NO DISPONIBLE') {

                    colorFondo = 'FF69B4';
                    colorTexto = 'FFFFFF';

                }

                // TIEMPO NO PRODUCTIVO
                else if (grupo.nombre === 'TIEMPO NO PRODUCTIVO') {

                    colorFondo = '90EE90';
                    colorTexto = '333333';

                }

                // KPIs
                else if (grupo.nombre === 'KPIs') {

                    colorFondo = '6AA84F';
                    colorTexto = 'FFFFFF';

                }

                celda.fill = {
                    type: 'pattern',
                    pattern: 'solid',
                    fgColor: { argb: 'FF' + colorFondo }
                };
                celda.font = {
                    bold: true,
                    color: { argb: 'FF' + colorTexto },
                    size: 12
                };
                celda.alignment = {
                    vertical: 'middle',
                    horizontal: 'center'
                };
                celda.border = {
                    top: { style: 'thin' },
                    bottom: { style: 'thin' },
                    left: { style: 'thin' },
                    right: { style: 'thin' }
                };
            }
        });

        // FILA 2: HEADERS
        const filaHeaders = worksheet.getRow(2);
        filaHeaders.height = 60;

        for (let col = 1; col <= estructura.totalColumnas; col++) {
            const celda = filaHeaders.getCell(col);
            celda.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FF0058A1' }
            };
            celda.font = {
                bold: true,
                color: { argb: 'FFFFFFFF' },
                size: 11
            };
            celda.alignment = {
                vertical: 'middle',
                horizontal: 'center',
                wrapText: true
            };
            celda.border = {
                top: { style: 'thin' },
                bottom: { style: 'thin' },
                left: { style: 'thin' },
                right: { style: 'thin' }
            };
        }

        // FILAS DE DATOS
        const totalFilas = worksheet.rowCount;

        for (let rowNum = 3; rowNum <= totalFilas; rowNum++) {
            const fila = worksheet.getRow(rowNum);
            const esFilaTotales = rowNum === totalFilas;

            let colIdx = 0;
            estructura.grupos.forEach(grupo => {
                grupo.children.forEach(col => {
                    colIdx++;
                    const celda = fila.getCell(colIdx);

                    if (esFilaTotales) {
                        celda.fill = {
                            type: 'pattern',
                            pattern: 'solid',
                            fgColor: { argb: 'FFE9ECEF' }
                        };
                        celda.font = {
                            bold: true,
                            color: { argb: 'FF0058A1' },
                            size: 11
                        };
                        celda.border = {
                            top: { style: 'medium', color: { argb: 'FF0058A1' } },
                            bottom: { style: 'thin' },
                            left: { style: 'thin' },
                            right: { style: 'thin' }
                        };
                    } else {
                        const colorFondo = this.obtenerColorCelda(col.cellClass);

                        celda.fill = {
                            type: 'pattern',
                            pattern: 'solid',
                            fgColor: { argb: colorFondo }
                        };
                        celda.font = { size: 10 };
                        celda.border = {
                            top: { style: 'thin', color: { argb: 'FFE0E0E0' } },
                            bottom: { style: 'thin', color: { argb: 'FFE0E0E0' } },
                            left: { style: 'thin', color: { argb: 'FFE0E0E0' } },
                            right: { style: 'thin', color: { argb: 'FFE0E0E0' } }
                        };

                        if (![
                            'Mes',
                            'Fecha',
                            'Linea',
                            'Corrugador',
                            'Producto',
                            'Turno',
                            'Grupo'
                        ].includes(col.field)) {
                            celda.numFmt = '0.00';
                        }
                    }

                    celda.alignment = {
                        vertical: 'middle',
                        horizontal: 'center'
                    };
                });
            });
        }

        worksheet.getRow(1).height = 30;
        worksheet.getRow(2).height = 60;
    }

    obtenerColorCelda(cellClass) {
        const colores = {
            'celda-azul': 'FFCFE2FF',
            'celda-verde': 'FFD1E7DD',
            'celda-rosa': 'FFF8D7DA',
            'celda-verde-claro': 'FFD4EDDA',
            'celda-azul-claro': 'FFE7F3FF',
            'celda-verde-fuerte': 'FFA8D5BA',
            'celda-gris': 'FFD3D3D3'
        };
        return colores[cellClass] || 'FFFFFFFF';
    }

    ajustarAnchos(worksheet) {
        let colIdx = 0;

        this.columnDefs.forEach(grupo => {
            if (grupo.children) {
                grupo.children.forEach(col => {
                    colIdx++;

                    let ancho = 15;
                    if (col.field === 'Fecha') ancho = 12;
                    else if (col.field === 'Mes') ancho = 12;
                    else if (col.field === 'HorasProgramadas') ancho = 22;
                    else if (col.field === 'Planta') ancho = 10;
                    else if (col.field === 'Linea' || col.field === 'Turno' || col.field === 'Grupo') ancho = 8;
                    else if (col.field === 'Corrugador') ancho = 14;
                    else if (col.field === 'Producto') ancho = 18;
                    else if (col.headerName && col.headerName.length > 20) ancho = 20;

                    worksheet.getColumn(colIdx).width = ancho;
                });
            }
        });
    }
}

// ========================================
// 📧 GESTOR DE CORREOS PARA ENVÍO DE EXCEL
// ========================================
class CorreosManagerCorrugado {
    constructor() {
        this.correosNotificacion = [];
        this.appProduccion = null;
    }

    setAppProduccion(app) {
        this.appProduccion = app;
    }

    inicializar() {
        $("#btnAgregarCorreoCorrugado").off("click").on("click", () => this.agregarCorreo());
        $("#inputCorreoCorrugado").off("keydown").on("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                this.agregarCorreo();
            }
        });
        $("#btnEnviarExcelCorreo").off("click").on("click", () => this.enviarExcelPorCorreo());
    }

    agregarCorreo() {
        const input = $("#inputCorreoCorrugado");
        const correo = input.val().trim().toLowerCase();
        const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        // Validar formato
        if (!regexEmail.test(correo)) {
            $("#errorCorreoCorrugado").text("Ingrese un correo válido.").show();
            input.addClass("is-invalid");
            return;
        }

        // Validar duplicado
        if (this.correosNotificacion.includes(correo)) {
            $("#errorCorreoCorrugado").text("Este correo ya fue agregado.").show();
            input.addClass("is-invalid");
            return;
        }

        // Agregar a la lista
        this.correosNotificacion.push(correo);
        this.renderCorreos();

        // Limpiar input
        input.val('').removeClass("is-invalid");
        $("#errorCorreoCorrugado").hide();
    }

    renderCorreos() {
        const lista = $("#listaCorreosCorrugado");
        lista.empty();

        if (this.correosNotificacion.length === 0) {
            lista.html(`
                <span class="text-muted" style="font-size:0.82rem;">
                    <i class="bi bi-info-circle me-1"></i> No hay correos agregados aún.
                </span>
            `);
            return;
        }

        this.correosNotificacion.forEach((correo, index) => {
            lista.append(`
                <span class="badge d-flex align-items-center gap-2 px-3 py-2"
                      style="background: var(--modal-primary-soft); color: var(--modal-primary); 
                             border: 1px solid var(--modal-primary-mid); border-radius: 20px; font-size:0.82rem;">
                    <i class="bi bi-envelope"></i>
                    ${correo}
                    <button type="button" class="btn-remove-correo" data-index="${index}"
                            style="background:none; border:none; padding:0; cursor:pointer; 
                                   color: var(--modal-primary); line-height:1;">
                        <i class="bi bi-x-lg" style="font-size:0.7rem;"></i>
                    </button>
                </span>
            `);
        });

        // Evento eliminar badge
        $(".btn-remove-correo").off("click").on("click", (e) => {
            const index = $(e.currentTarget).data("index");
            this.correosNotificacion.splice(index, 1);
            this.renderCorreos();
        });
    }

    async enviarExcelPorCorreo() {
        if (this.correosNotificacion.length === 0) {
            AlertManager.mostrar("Debe agregar al menos un correo", "warning");
            return;
        }

        // Si cambiaron los filtros y no se pulso Buscar, se refresca antes de
        // generar el Excel para que el correo lleve el mismo rango de la pantalla.
        await this.appProduccion.asegurarFiltrosAplicados();

        const btn = $("#btnEnviarExcelCorreo");
        btn.html('<span class="spinner-border spinner-border-sm me-2"></span>Generando Excel...');
        btn.prop("disabled", true);

        try {
            // 🔥 Generar Excel en el cliente con estilos
            const exporter = new ExcelExporterCorrugado(this.appProduccion.gridApi, this.appProduccion.columnDefs,
                (filas) => this.appProduccion.calcularTotalesParaFilas(filas));
            const archivoExcel = await exporter.generarExcelParaEnvio();

            if (!archivoExcel) {
                AlertManager.mostrar("No se pudo generar el Excel", "warning");
                this.resetearBoton(btn);
                return;
            }

            btn.html('<span class="spinner-border spinner-border-sm me-2"></span>Enviando...');

            // 🔥 Convertir Blob a Base64
            const reader = new FileReader();
            reader.onload = async () => {
                const base64Excel = reader.result.split(',')[1]; // Obtener solo la parte Base64

                try {
                    // 🔥 Obtener metadatos del grid
                    const payload = {
                        correos: this.correosNotificacion,
                        archivoExcelBase64: base64Excel,
                        usuario: this.appProduccion.datos_usuario[0].NOMBRECOMPLETO,
                        planta: this.appProduccion.datos_usuario[0].PLANTA,
                        tipoReporte: 'PEAD CORRUGADO'
                    };

                    // 🔥 Enviar al servidor
                    const response = await $.ajax({
                        url: `/${this.appProduccion.URLBase}/EnviarExcelProduccionPorCorreo`,
                        type: 'POST',
                        contentType: 'application/json',
                        data: JSON.stringify(payload),
                        beforeSend: () => {
                            GlobalUtil.mostrarLoader(true);
                        }
                    });

                    if (response.Status === "OK") {
                        AlertManager.mostrar("Excel enviado correctamente", "success");
                        // Limpiar correos
                        this.correosNotificacion = [];
                        this.renderCorreos();
                        // Cerrar modal
                        bootstrap.Modal.getInstance(document.getElementById('modalEnviarExcelCorreo')).hide();
                    } else {
                        AlertManager.mostrar(response.Message || "Error al enviar el email", "danger");
                    }
                } catch (error) {
                    console.error(error);
                    AlertManager.mostrar("Error al procesar la solicitud: " + (error.statusText || error.message), "danger");
                } finally {
                    this.resetearBoton(btn);
                    GlobalUtil.mostrarLoader(false);
                }
            };

            reader.readAsDataURL(archivoExcel);

        } catch (error) {
            console.error(error);
            AlertManager.mostrar("Error al generar el Excel: " + error.message, "danger");
            this.resetearBoton(btn);
        }
    }

    resetearBoton(btn) {
        btn.html('<i class="bi bi-send-fill me-1"></i> Enviar');
        btn.prop("disabled", false);
    }

    limpiarFormulario() {
        this.correosNotificacion = [];
        this.renderCorreos();
        $("#inputCorreoCorrugado").val('').removeClass("is-invalid");
        $("#errorCorreoCorrugado").hide();
    }
}

