// ========================================
// GESTOR DE EVENTOS
// ========================================
class GestionEventosPVC {
    constructor() {
        this.URLBase = "Produccion";
        this.datos_usuario = GlobalUtil.getDatosUsuario();
        this.appProduccion = new GestionProduccionPVC(this.datos_usuario, this.URLBase);
    }

    inicializar() {
        // Inicializar UI
        UIManager.inicializarUI();

        // Inicializar la aplicación principal
        this.appProduccion.inicializar();

        console.log('✅ Sistema Completo PVC inicializado');
    }
}

// ========================================
// INICIALIZACIÓN
// ========================================
$(document).ready(function () {
    const app = new GestionEventosPVC();
    app.inicializar();
});

// ========================================
// GESTOR DE UI
// ========================================
class UIManager {
    static inicializarUI() {
        $("#ProduccionContainer").addClass("selected");
        $("#ProduccionContainer a").addClass("whiteText");
        $("#produccion-collapse").addClass("show");
        $("#RegistroProduccionPVCURL").addClass("selected-item");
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
// APLICACIÓN PRINCIPAL - GESTIÓN PVC
// ========================================
class GestionProduccionPVC extends GestionProduccionBase {

    constructor(datos_usuario, URLBase) {
        super(datos_usuario, URLBase, 110);
        this.URLBaseMantenimientosCorrectivos = "MantenimientosCorrectivos";
        this.URLBaseMantenimientosPreventivos = "MantenimientosPreventivos";
        this.URLBase = URLBase;
        this.tipoProcesoActual = 'PVC';
        this.ID_AREA_CORRECTIVOS = (datos_usuario[0].PLANTA == "1" ? 1 : 14); // 🔥 PVC
        this.ID_AREA_PREVENTIVOS = (datos_usuario[0].PLANTA == "1" ? 1 : 14); // 🔥 PVC

        // ✅ Mapa de líneas PVC P2: Match ya que en NW vienen diferentes
        this.MAPA_LINEAS_INY = {
            1: 'Linea 1 PVC',
            2: 'Linea 2 PVC',
            3: 'Linea 3 PVC',
            4: 'Linea 4 PVC',
            5: 'Linea 5 PVC',
            6: 'Linea 6 PVC',
            7: 'Linea 7 PVC',
            8: 'Linea 8 PVC',
            9: 'Linea 9 PVC',
            10: 'Linea 10 PVC',
            11: 'Linea 11 PVC',
            12: 'Linea 12 PVC',
            13: 'Linea 13 PVC',
            14: 'Linea 14 PVC',
            15: 'Linea 15 PVC',

        };
    }

    async inicializar() {
        await this.inicializarCommon();

        // 🔥 NUEVO: Inicializar gestor de correos
        this.correctosManager = new CorreosManagerPVC();
        this.correctosManager.setAppProduccion(this);
        this.correctosManager.inicializar();
        EquiposUtil.llenarLineas(
            this.datos_usuario[0].PLANTA,
            (this.datos_usuario[0].PLANTA == "1" ? 1 : 14),
            1, //produccion
            "FiltroLinea",
            null,
            null,
            false
        );
        // 📧 CONSULTAR DATOS
        this.consultarDatos();

        // 🔥 NUEVO: Inicializar HUB para bitácoras
        this.initHubBitacoras();

        console.log('✅ Sistema PVC inicializado');
    }

    crearTotalesTemplate() {
        return {
            // GENERALES
            Mes: null,
            Fecha: null,
            Linea: null,
            Producto: null,
            Turno: null,
            TRIP: null,
            // PRODUCCIÓN
            PesoMinimo: 0,
            TRFabricados: 0,
            ProduccionNetaReal: 0,
            PesoEstandar: 0,
            PorcentajeSobrepeso: 0,
            TotalScrapKg: 0,
            PorcentajeScrap: 0,
            // DISPONIBILIDAD
            HorasProgramadas: 0,
            // TIEMPO NO DISPONIBLE (ejemplos)
            MantenimientoPreventivo: 0,
            ControlInventarios: 0,
            FaltaMateriaInsumos: 0,
            CambioMolde: 0,
            Calentamiento: 0,
            ParoArranqueNoProgramado: 0,
            ArranqueEstabilizacion: 0,
            // TIEMPO NO PRODUCTIVO
            MttoCorrectivos: 0,
            FallaElectrica: 0,
            Servicios: 0,
            CambioMoldeSetupExcesos: 0,
            Herramental: 0,
            FallaOperacion: 0,
            LimpiezaTanque: 0,
            FaltaMaterial: 0,
            FaltaPersonal: 0,
            FaltaRefacciones: 0,
            // KPIS
            TiempoDisponible: 0,
            TiempoProductivo: 0,
            // PRODUCCIÓN (agregar junto a los demás, después de TiempoProductivo)
            DisponibilidadPorcentaje: 0,
            KgPorTiempoDisponible: 0,
            KgHrLinea: null,          // manual, sin fórmula (la que marcaste NO)
            KgHrProducto: null,       // viene del catálogo al buscar el artículo, como PesoMinimo
            KgNetosHrReales: 0,
            PorcentajeRendimiento: 0,
            PorcentajeCalidad: 0,
            PorcentajeOEE: 0,
            PorcentajeEficienciaProducto: 0,
            ObjetivoEficiencia: 91,   // constante, no fórmula
            EficienciaOperativa: 0
        };
    }

    cargarDatosIniciales() {
        this.datosOriginales = [
            {
                id: 1,

                // GENERALES
                Mes: null,
                Fecha: null,
                Linea: null,
                Producto: null,
                Turno: null,
                TRIP: null,

                // PRODUCCIÓN
                PesoMinimo: 0,
                TRFabricados: null,
                ProduccionNetaReal: null,
                PesoEstandar: null,
                PorcentajeSobrepeso: null,
                TotalScrapKg: null,
                PorcentajeScrap: null,

                // DISPONIBILIDAD
                HorasProgramadas: null,

                // TIEMPO NO DISPONIBLE
                MantenimientoPreventivo: null,
                ControlInventarios: null,
                FaltaMateriaInsumos: null,
                CambioMolde: null,
                Calentamiento: null,
                ParoArranqueNoProgramado: null,
                ArranqueEstabilizacion: null,

                // TIEMPO NO PRODUCTIVO
                MttoCorrectivos: null,
                FallaElectrica: null,
                Servicios: null,
                CambioMoldeSetupExcesos: null,
                Herramental: null,
                FallaOperacion: null,
                LimpiezaTanque: null,
                FaltaMaterial: null,
                FaltaPersonal: null,
                FaltaRefacciones: null,

                // KPIS
                TiempoDisponible: null,
                TiempoProductivo: null,
                // PRODUCCIÓN (agregar junto a los demás, después de TiempoProductivo)
                DisponibilidadPorcentaje: 0,
                KgPorTiempoDisponible: 0,
                KgHrLinea: null,          // manual, sin fórmula (la que marcaste NO)
                KgHrProducto: null,       // viene del catálogo al buscar el artículo, como PesoMinimo
                KgNetosHrReales: 0,
                PorcentajeRendimiento: 0,
                PorcentajeCalidad: 0,
                PorcentajeOEE: 0,
                PorcentajeEficienciaProducto: 0,
                ObjetivoEficiencia: 91,   // constante, no fórmula
                EficienciaOperativa: 0
            }
        ];

        this.inicializarGrid();

        setTimeout(() => {
            $("#tablaProduccion").removeClass("d-none");
        }, 1000);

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
                url: `/${this.URLBase}/GetTiemposMuertosPVC`,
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

                const productosTerminados = await this.ObtenerProductoTerminado(FiltroFechaInicio, FiltroFechaFin, turnoNWSCALE, (this.datos_usuario[0].PLANTA == "1" ? "PPVC" : "PPVC"));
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

    // ✅ NUEVO: Método auxiliar para formatear datos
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
                Producto: item.PRODUCTO,
                Turno: item.TURNO,
                TRIP: item.TRIP,
                Comentarios: item.COMENTARIOS,
                HorasProgramadas: item.HORAS_PROGRAMADAS,
                MantenimientoPreventivo: item.MANTENIMIENTO_PREVENTIVO,
                ControlInventarios: item.CONTROL_INVENTARIOS,
                FaltaMateriaInsumos: item.FALTA_MATERIA_INSUMOS,
                CambioMolde: item.CAMBIO_MOLDE_HR,
                Calentamiento: item.CALENTAMIENTO_HR,
                ParoArranqueNoProgramado: item.PARO_ARRANQUE_NO_PROGRAMADO,
                ArranqueEstabilizacion: item.ARRANQUE_ESTABILIZACION_HR,
                Mes: item.MES || this.obtenerNombreMes(item.FECHA),
                PesoMinimo: item.PESO_MINIMO || 0,
                TRFabricados: item.TR_FABRICADOS,
                ProduccionNetaReal: item.PRODUCCION_NETA_REAL,
                PesoEstandar: item.PESO_ESTANDAR,
                PorcentajeSobrepeso: item.PORCENTAJE_SOBREPESO,
                TotalScrapKg: item.TOTAL_SCRAP_KG,
                PorcentajeScrap: item.PORCENTAJE_SCRAP,
                MttoCorrectivos: item.MTTO_CORRECTIVOS,
                FallaElectrica: item.FALLA_ELECTRICA,
                Servicios: item.SERVICIOS,
                CambioMoldeSetupExcesos: item.CAMBIO_MOLDE_SETUP_EXCESOS,
                Herramental: item.HERRAMENTAL,
                FallaOperacion: item.FALLA_OPERACION,
                LimpiezaTanque: item.LIMPIEZA_TANQUE,
                FaltaMaterial: item.FALTA_MATERIAL,
                FaltaPersonal: item.FALTA_PERSONAL,
                FaltaRefacciones: item.FALTA_REFACCIONES,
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
                if (tipo) modalActualizacion.show();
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

        // ========================================
        // 📡 EVENTO PARA BITÁCORAS
        // ========================================
        hub.client.actualizarTablaBitacoras = function (rolQueCambio, tipoActualizacion = 'CORRECTIVOS') {
            console.warn("📡 Actualización de Bitácoras desde SignalR | Origen:", rolQueCambio || "desconocido", "| Tipo:", tipoActualizacion);

            // 🔕 Filtro por rol: sólo los consumidores de la bitácora
            if (!debeRecibirAviso(rolQueCambio)) {
                console.info("🔕 Aviso de bitácoras ignorado — no corresponde al rol:", miRol);
                return;
            }

            ultimoTipoAviso = tipoActualizacion;

            if ($modalEl && $modalEl.classList.contains('show')) return;

            // 🔔 No interrumpir: se encola y se muestra al terminar
            if (hayCapturaEnCurso() || hayCambiosSinGuardar()) {
                avisoPendiente = { tipo: tipoActualizacion };
                console.info("🔔 Aviso de bitácoras encolado: hay captura o cambios sin guardar.");
                return;
            }

            mostrarAviso(tipoActualizacion);
        };

        // ========================================
        // 🚀 START HUB (con fallback controlado)
        // ========================================
        $.connection.hub.start({
            transport: ['webSockets', 'longPolling']
        }).done(function () {
            console.log("✅ SignalR conectado para Bitácoras | Rol:", miRol);
            console.log("🚚 Transporte:", $.connection.hub.transport.name);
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

    reordenarGridPorLinea() {
        // 1. Sacar todos los datos del grid (menos TOTALES)
        const todasLasFilas = [];
        this.gridApi.forEachNode(node => {
            if (node.data?.id !== 'TOTALES') {
                todasLasFilas.push(node.data);
            }
        });

        // 2. Ordenar por línea (extrae el número de "Linea 1 PVC" → 1)
        todasLasFilas.sort((a, b) => {
            const extraerNumero = (linea) => {
                if (!linea) return 9999;
                const match = linea.match(/\d+/);
                return match ? parseInt(match[0]) : 9999;
            };
            return extraerNumero(a.Linea) - extraerNumero(b.Linea);
        });

        // 3. Repintar el grid con el orden nuevo
        this.gridApi.setRowData(todasLasFilas);
    }

    // ========================================
    // 🔥 NUEVO: Traer CORRECTIVOS CERRADOS y agregarlos al grid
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
                    FiltroExcluirSincronizadosPVC: "S" // 🔥 nombre correcto, el que usa el SP
                }
            });

            const correctivos = response.data || [];

            if (correctivos.length === 0) {
                return false; // 🔥 nada que agregar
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

    // ✅ NUEVO: Agrupar correctivos ANTES de procesarlos (por Fecha + Línea + AreaTécnica)
    agruparCorrectivos(correctivos) {
        const grupos = {};

        correctivos.forEach(item => {
            // Fecha de la fila: dia en que el tecnico cerro la OT (HORA_FIN), igual que
            // en preventivos. Si la OT no trae hora fin (historico sin captura), se
            // conserva la fecha de creacion de la solicitud.
            const fecha = this.parsearFechaCorrectivo(item.HoraFin || item.FechaCreacion);
            const tipoTiempo = item.AreaTecnica === 'MANTENIMIENTO HERRAMENTALES' ? 'Herramental' : 'MttoCorrectivos';

            // 🔍 Buscar línea
            const lineaEncontrada = this.listaLineas.find(
                l => String(l.value) === String(item.IdLineaProduccion)
            );
            const nombreLinea = lineaEncontrada ? lineaEncontrada.label : null;

            // ✅ Crear clave única para el grupo: Fecha|Línea|TipoTiempo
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
            //    No usar HORA_APERTURA (momento en que se registró la OT): el técnico
            //    puede capturar la orden después de terminar y el helper la recorta a 0.
            //    Si la OT no trae hora inicio del técnico se usa la apertura como respaldo.
            const tiempoCalculado = Number(GlobalUtil.calcularDiferenciaHoras(item.HoraInicio || item.HoraApertura, item.HoraFin)) || 0;
            grupos[clave].tiempoTotal += tiempoCalculado;
            grupos[clave].otmcList.push(item.NumeroOrden);
            grupos[clave].items.push(item);

            if (!nombreLinea) {
                grupos[clave].sinLinea = true;
            }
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
        console.log(`📊 Agrupados en ${gruposCorrectivos.length} grupos únicos (Fecha + Línea + AreaTécnica)`);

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

                if (nuevaFila.Fecha) {
                    nuevaFila.Mes = this.obtenerNombreMes(nuevaFila.Fecha);
                }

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

    // 🔥 Convierte "DD/MM/YYYY HH24:MI:SS" (FECHA_CREACION) o el ISO que manda el
    // SP en HORA_INICIO / HORA_FIN ("YYYY-MM-DDTHH24:MI:SS") al formato del grid
    parsearFechaCorrectivo(fechaTexto) {

        if (!fechaTexto) return null;

        // ISO (HORA_INICIO / HORA_FIN del tecnico)
        if (String(fechaTexto).includes('-')) {
            return String(fechaTexto).split('T')[0];
        }

        const [fechaParte] = fechaTexto.split(' '); // nos quedamos con DD/MM/YYYY
        const [dia, mes, anio] = fechaParte.split('/');

        if (!dia || !mes || !anio) return null;

        return `${anio}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`; // YYYY-MM-DD
    }

    // ========================================
    // 🔥 NUEVO: Traer PREVENTIVOS CERRADOS y agregarlos al grid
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
                    FiltroExcluirSincronizadosPVC: "S"  // 🔥 Excluir PVC
                }
            });

            const preventivos = response.data || [];

            if (preventivos.length === 0) {
                return false; // 🔥 nada que agregar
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
        console.log(`📊 Agrupados en ${gruposPreventivos.length} grupos únicos (Fecha + Línea)`);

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

                if (nuevaFila.Fecha) {
                    nuevaFila.Mes = this.obtenerNombreMes(nuevaFila.Fecha);
                }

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

    // 🔥 Convierte fecha del preventivo
    // FechaInicioMantenimiento viene en formato "DD/MM/YYYY" o "DD/MM/YYYY HH:MM:SS" desde el SP
    parsearFechaPreventivo(fechaTexto) {

        if (!fechaTexto) return null;

        try {
            // Si es un ISO date (YYYY-MM-DD o con T)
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

    // ========================================
    // 🔥 NUEVO: Obtener PRODUCTO TERMINADO
    // ========================================
    async ObtenerProductoTerminado(FechaInicio, FechaFin, FiltroTurno, proceso) {

        try {

            GlobalUtil.mostrarLoader(true);

            // ✅ CORRECIÓN: Usar los parámetros correctos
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

            // ✅ AJUSTE: Validar estructura correcta
            let productosTerminados = [];

            if (response && response.reportesProdTerm && Array.isArray(response.reportesProdTerm)) {
                productosTerminados = response.reportesProdTerm;
            } else if (response && response.Data) {
                // Si viene en response.Data, intentar parsear si es string
                if (typeof response.Data === 'string') {
                    productosTerminados = JSON.parse(response.Data);
                } else {
                    productosTerminados = response.Data;
                }
            } else if (Array.isArray(response)) {
                // Si la respuesta es directamente un array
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
                    lineaLabel = this.MAPA_LINEAS_INY[item.Id_Linea] || null;
                }

                if (!lineaLabel) {
                    lineasNoEncontradas.push(`${item.Codigo} (Línea ${item.Id_Linea})`);
                    return;
                }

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
                    dataActualizada.TRFabricados = parseFloat(item.NumTubos) || 0;
                    dataActualizada.ProduccionNetaReal = parseFloat(item.PesoTotal) || 0;
                    dataActualizada.PorcentajeScrap = 0;
                    dataActualizada.TotalScrapKg = parseFloat(item.ScrapTotal) || 0;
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
                    nuevaFila.TRFabricados = parseFloat(item.NumTubos) || 0;
                    nuevaFila.ProduccionNetaReal = parseFloat(item.PesoTotal) || 0;
                    nuevaFila.PorcentajeScrap = 0;
                    nuevaFila.TotalScrapKg = parseFloat(item.ScrapTotal) || 0;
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
                    `🔄 Se actualizaron ${filasActualizadas.length} registro(s) existente(s) del turno: ${(!filtroTurno || filtroTurno == "0") ? "Todos los turnos" : filtroTurno} con información reciente en el grid, recuerda guardar los datos dando clic en Guardar.`,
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

    // ========================================
    // 🔥 NUEVO: Validar Productos Terminados Existentes (batch)
    // ========================================
    async validarProductosTerminadosExistentes(ids, tipoProceso) {
        // 🔥 Delegado al helper compartido
        return await ProductosTerminadosHelper.validarProductosTerminadosExistentes(ids, tipoProceso, this.URLBase);
    }

    // ========================================
    // 🔥 Mostrar resultados de validación (datos reales de BD)
    // ========================================
    mostrarModalProductosOmitidos(productosOmitidos) {
        // 🔥 Delegado al helper compartido
        ProductosTerminadosHelper.mostrarModalProductosOmitidos(productosOmitidos);
    }

    // ========================================
    // 🟦 NUEVO: Traer PAROS DE PRODUCCION y agregarlos al Grid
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
                    "FiltroArea": (this.datos_usuario[0].PLANTA == 1 ? 1 : 14) || null,
                    "FiltroIncluirCorrectivo": null,
                    "FiltroTipoLinea": 'PVC'
                }
            });

            const paros = response.data || [];

            if (paros.length === 0) {
                return false; // 🟦 nada que agregar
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

    // ✅ Agrupar paros ANTES de procesarlos (por Fecha + Línea) — 100% dinámico,
    // acumula en CUALQUIER columna que mapearCategoriaParoAColumna devuelva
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
                // ✅ Acumula dinámicamente CADA categoría presente en el grupo
                categoriasKeys.forEach(col => {
                    filaExistente[col] = (filaExistente[col] || 0) + categorias[col];
                });

                const idParoActual = this.normalizarListaOT(filaExistente.ID_PARO);
                const idsGrupo = this.normalizarListaOT(idParoList);
                filaExistente.ID_PARO = [...new Set([...idParoActual, ...idsGrupo])].join('|');

                this.recalcularFila(filaExistente);

                console.log(`✅ Acumulado a fila existente (${fecha} - ${nombreLinea}): ${categoriasKeys.map(c => `${c} +${categorias[c]}h`).join(', ')} | IDs: ${idParoList.join(', ')}`);
            } else {
                const nuevaFila = this.crearFilaVacia();

                nuevaFila.id = this.generarIdTemporal();
                nuevaFila.ID_PARO = this.normalizarListaOTTexto(idParoList);
                nuevaFila.Fecha = fecha;
                nuevaFila._origen = 'PARO_MANUAL';
                nuevaFila._marcador = '🚫';
                nuevaFila._rowClass = 'row-paro';
                nuevaFila._esNuevo = true;
                nuevaFila.Linea = nombreLinea;

                // 🔥 Asigna dinámicamente CADA categoría presente
                categoriasKeys.forEach(col => {
                    nuevaFila[col] = categorias[col];
                });

                // Datos adicionales del primer item del grupo (igual que antes)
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

                if (nuevaFila.Fecha) {
                    nuevaFila.Mes = this.obtenerNombreMes(nuevaFila.Fecha);
                }

                this.recalcularFila(nuevaFila);

                filasNuevas.push(nuevaFila);

                console.log(`✅ Nueva fila creada (${fecha} - ${nombreLinea}): ${categoriasKeys.map(c => `${c} ${categorias[c]}h`).join(', ')} | IDs: ${idParoList.join(', ')}`);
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
    // 🟦 NUEVO: Mapear Categoría del Paro a Columna del Grid
    // ========================================
    mapearCategoriaParoAColumna(categoria) {

        if (!categoria) return null;

        // 🟦 Normalizar: convertir a mayúsculas y remover acentos
        const categoriaNormalizada = categoria
            .toUpperCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim();

        const mapeo = {
            // NOTA (2026-11-25): los paros manuales de mantenimiento (MTTO CORRECTIVOS,
            // HERRAMENTAL) NO suman horas a la bitacora. Esas horas solo pueden venir de
            // una OT (correctivo de mantenimiento o de herramental); si se sumaran aqui,
            // MTTR/MTBF tomarian horas sin orden. El paro sigue visible en el reporte de
            // Paros y su ID queda registrado en la fila, pero sin horas.

            // FALLA ELÉCTRICA
            'FALLA ELECTRICA': 'FallaElectrica',
            'FALLA ELÉCTRICA': 'FallaElectrica',

            // SERVICIOS
            'SERVICIOS': 'Servicios',

            // CAMBIO MOLDE SETUP EXCESOS
            'CAMBIO DE MOLDE (SETUP) EXCESOS': 'CambioMoldeSetupExcesos',
            'CAMBIO MOLDE SETUP EXCESOS': 'CambioMoldeSetupExcesos',

            // FALLA OPERACIÓN
            'FALLA DE OPERACION': 'FallaOperacion',
            'FALLA DE OPERACIÓN': 'FallaOperacion',
            'FALLA OPERACION': 'FallaOperacion',

            // LIMPIEZA TANQUE
            'LIMPIEZA DE TANQUE': 'LimpiezaTanque',
            'LIMPIEZA TANQUE': 'LimpiezaTanque',

            // FALTA MATERIAL (BD dice FALLA, grid dice FALTA)
            'FALLA DE MATERIAL': 'FaltaMaterial',
            'FALLA MATERIAL': 'FaltaMaterial',
            'FALTA DE MATERIAL': 'FaltaMaterial',
            'FALTA MATERIAL': 'FaltaMaterial',

            // FALTA PERSONAL
            'FALTA DE PERSONAL': 'FaltaPersonal',
            'FALTA PERSONAL': 'FaltaPersonal',

            // FALTA REFACCIONES
            'FALTA DE REFACCIONES': 'FaltaRefacciones',
            'FALTA REFACCIONES': 'FaltaRefacciones',
        };

        return mapeo[categoriaNormalizada] || null;
    }


    // ========================================
    // 🔥 Formatear fecha estilo dd/mm/yyyy hh:mm am/pm
    // ========================================
    formatearFechaCreacion(fechaCreacion) {
        // 🔥 Delegado al helper compartido
        return ProductosTerminadosHelper.formatearFechaCreacion(fechaCreacion);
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
    // 🔥 Helper para no repetir el template de fila vacía
    // (extraje el objeto de agregarFila() para reutilizarlo aquí también)
    crearFilaVacia() {
        return {
            id: null,
            Mes: null, Fecha: null, Linea: null, Producto: null, Turno: null, TRIP: null,
            PesoMinimo: 0, TRFabricados: null, ProduccionNetaReal: null,
            PesoEstandar: 0, PorcentajeSobrepeso: 0, TotalScrapKg: null, PorcentajeScrap: 0,
            HorasProgramadas: null,
            MantenimientoPreventivo: null, ControlInventarios: null, FaltaMateriaInsumos: null,
            CambioMolde: null, Calentamiento: null, ParoArranqueNoProgramado: null,
            ArranqueEstabilizacion: null,
            MttoCorrectivos: null, FallaElectrica: null, Servicios: null,
            CambioMoldeSetupExcesos: null, Herramental: null, FallaOperacion: null,
            LimpiezaTanque: null, FaltaMaterial: null, FaltaPersonal: null, FaltaRefacciones: null,
            TiempoDisponible: 0, TiempoProductivo: 0,
            // 🔥 AGREGAR:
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


    calcularFechaOperativaTurno(fechaISOConHora, turno) {

        if (!fechaISOConHora) return null;

        try {
            const fecha = new Date(fechaISOConHora);
            if (isNaN(fecha.getTime())) return null;

            const hora = fecha.getHours();
            const minutos = fecha.getMinutes();

            const esMadrugada =
                hora < 4 || (hora === 4 && minutos <= 30);

            // Si es turno 2 y cae en la madrugada, retrocedemos un día
            if (String(turno) === '2' && esMadrugada) {
                fecha.setDate(fecha.getDate() - 1);
            }

            const ano = fecha.getFullYear();
            const mes = String(fecha.getMonth() + 1).padStart(2, '0');
            const dia = String(fecha.getDate()).padStart(2, '0');

            return `${ano}-${mes}-${dia}`; // YYYY-MM-DD

        } catch (error) {
            console.error("Error al calcular fecha operativa del turno:", error);
            return null;
        }
    }

    inicializarGrid() {

        const gridDiv = document.querySelector('#tablaProduccion');

        // 📐 Anchura del grupo fijo "DATOS GENERALES" (responsivo)
        const anchoDG = this.anchosDatosGenerales();

        const columnDefs = [

            // =====================================================
            // DATOS GENERALES
            // =====================================================
            {
                headerName: 'DATOS GENERALES',
                headerClass: 'header-grupo-morado',
                children: [

                    {
                        field: 'Mes',
                        headerName: 'Mes',
                        editable: false,
                        width: anchoDG.Mes,
                        cellClass: 'celda-gris',
                        pinned: 'left',
                        // ✅ NUEVO: Renderer para mostrar emoji + mes + tooltip + punto pulsante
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
                        cellEditorParams: {
                            browserDatePicker: true,
                            min: '2020-01-01',
                            max: '2035-12-31'
                        },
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
                        cellEditorParams: () => {
                            return {
                                values: this.listaLineas.map(x => x.label)
                            };
                        }
                    },

                    {
                        field: 'Producto',
                        headerName: 'Producto',
                        editable: true,
                        width: anchoDG.Producto,
                        cellClass: 'celda-azul',
                        pinned: 'left',
                        cellEditor: 'articuloAutocompleteEditor',

                        tooltipField: 'DescripcionArticulo'
                    },

                    {
                        field: 'Turno',
                        headerName: 'Turno',
                        editable: true,
                        width: anchoDG.Turno,
                        cellClass: 'celda-azul',
                        pinned: 'left'
                    },

                    {
                        field: 'TRIP',
                        headerName: 'TRIP',
                        editable: true,
                        width: anchoDG.TRIP,
                        cellClass: 'celda-azul',
                        pinned: 'left',
                        cellEditor: 'agSelectCellEditor',
                        cellEditorParams: {
                            values: ['A', 'B', 'C', 'D']
                        }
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

            // =====================================================
            // PRODUCCIÓN
            // =====================================================
            {
                headerName: 'PRODUCCIÓN',
                headerClass: 'header-grupo-amarillo',
                children: [

                    {
                        field: 'PesoMinimo',
                        headerName: 'Peso Mínimo',
                        editable: false,
                        width: 120,
                        cellClass: 'celda-amarilla',
                        valueFormatter: params => this.formatearNumero(params.value)
                    },

                    {
                        field: 'TRFabricados',
                        headerName: 'TR FABRICADOS',
                        width: 120,
                        ...this.getColumnaNumerica('celda-blanca'),
                        // 🔒 En filas de producto terminado el dato viene de NWSCALE
                        editable: params => !this.esFilaProductoTerminado(params.data),
                        cellClass: params => this.esFilaProductoTerminado(params.data)
                            ? 'celda-gris'
                            : 'celda-blanca'
                    },

                    {
                        field: 'ProduccionNetaReal',
                        headerName: 'PRODUCCIÓN NETA REAL',
                        width: 150,
                        ...this.getColumnaNumerica('celda-blanca'),
                        // 🔒 En filas de producto terminado el dato viene de NWSCALE
                        editable: params => !this.esFilaProductoTerminado(params.data),
                        cellClass: params => this.esFilaProductoTerminado(params.data)
                            ? 'celda-gris'
                            : 'celda-blanca'
                    },

                    {
                        field: 'PesoEstandar',
                        headerName: 'Peso Estándar',
                        editable: false,
                        width: 140,
                        cellClass: 'celda-verde-formula',
                        valueFormatter: params => this.formatearNumero(params.value)
                    },

                    {
                        field: 'PorcentajeSobrepeso',
                        headerName: '% SOBREPESO',
                        editable: false,
                        width: 120,
                        cellClass: 'celda-verde-formula',
                        valueFormatter: params => this.formatearPorcentaje(params.value)
                    },

                    {
                        field: 'TotalScrapKg',
                        headerName: 'Total Scrap (Kg)',
                        width: 130,
                        ...this.getColumnaNumerica('celda-blanca'),
                        // 🔒 En filas de producto terminado el dato viene de NWSCALE
                        editable: params => !this.esFilaProductoTerminado(params.data),
                        cellClass: params => this.esFilaProductoTerminado(params.data)
                            ? 'celda-gris'
                            : 'celda-blanca'
                    },

                    {
                        field: 'PorcentajeScrap',
                        headerName: '% Scrap',
                        editable: false,
                        width: 110,
                        cellClass: 'celda-verde-formula',
                        valueFormatter: params => this.formatearPorcentaje(params.value)
                    }
                ]
            },

            // =====================================================
            // DISPONIBILIDAD
            // =====================================================
            {
                headerName: 'DISPONIBILIDAD',
                headerClass: 'header-grupo-azul',
                children: [
                    {
                        field: 'HorasProgramadas',
                        headerName: 'HORAS PROGRAMADAS',
                        width: 120,
                        ...this.getColumnaNumerica('celda-blanca'),
                        editable: true
                    }
                ]
            },

            // =====================================================
            // TIEMPO NO DISPONIBLE
            // =====================================================
            {
                headerName: 'TIEMPO NO DISPONIBLE',
                headerClass: 'header-grupo-rosa',
                children: [

                    {
                        field: 'MantenimientoPreventivo',
                        headerName: 'MTTO. PREVENTIVO',
                        width: 100,
                        ...this.getColumnaNumerica('celda-rosa'),
                        editable: false
                    },

                    {
                        field: 'ControlInventarios',
                        headerName: 'CONTROL INVENTARIOS',
                        width: 100,
                        ...this.getColumnaNumerica('celda-rosa'),
                        editable: true
                    },

                    {
                        field: 'FaltaMateriaInsumos',
                        headerName: 'FALTA MATERIA PRIMA E INSUMOS',
                        width: 120,
                        ...this.getColumnaNumerica('celda-rosa'),
                        editable: true
                    },

                    {
                        field: 'CambioMolde',
                        headerName: 'CAMBIO MOLDE (HR)',
                        width: 110,
                        ...this.getColumnaNumerica('celda-rosa'),
                        editable: true
                    },

                    {
                        field: 'Calentamiento',
                        headerName: 'CALENTAMIENTO (HR)',
                        width: 110,
                        ...this.getColumnaNumerica('celda-rosa'),
                        editable: true
                    },

                    {
                        field: 'ParoArranqueNoProgramado',
                        headerName: 'PARO Y ARRANQUE NO PROG.',
                        width: 130,
                        ...this.getColumnaNumerica('celda-rosa'),
                        editable: true
                    },

                    {
                        field: 'ArranqueEstabilizacion',
                        headerName: 'ARRANQUE Y ESTABILIZACIÓN',
                        width: 130,
                        ...this.getColumnaNumerica('celda-rosa'),
                        editable: true
                    }
                ]
            },

            // =====================================================
            // TIEMPO NO PRODUCTIVO
            // =====================================================
            {
                headerName: 'TIEMPO NO PRODUCTIVO',
                headerClass: 'header-grupo-verde-claro',
                children: [

                    {
                        field: 'MttoCorrectivos',
                        headerName: 'MTTO. CORRECTIVOS',
                        width: 110,
                        ...this.getColumnaNumerica('celda-verde-claro'),
                        editable: false
                    },

                    {
                        field: 'FallaElectrica',
                        headerName: 'FALLA ELÉCTRICA',
                        width: 110,
                        ...this.getColumnaNumerica('celda-verde-claro'),
                        editable: true
                    },

                    {
                        field: 'Servicios',
                        headerName: 'SERVICIOS',
                        width: 100,
                        ...this.getColumnaNumerica('celda-verde-claro'),
                        editable: true
                    },

                    {
                        field: 'CambioMoldeSetupExcesos',
                        headerName: 'CAMBIO MOLDE SETUP EXCESOS',
                        width: 150,
                        ...this.getColumnaNumerica('celda-verde-claro'),
                        editable: true
                    },

                    {
                        field: 'Herramental',
                        headerName: 'HERRAMENTAL',
                        width: 100,
                        ...this.getColumnaNumerica('celda-verde-claro'),
                        editable: false
                    },

                    {
                        field: 'FallaOperacion',
                        headerName: 'FALLA OPERACIÓN',
                        width: 120,
                        ...this.getColumnaNumerica('celda-verde-claro'),
                        editable: true
                    },

                    {
                        field: 'LimpiezaTanque',
                        headerName: 'LIMPIEZA TANQUE',
                        width: 120,
                        ...this.getColumnaNumerica('celda-verde-claro'),
                        editable: true
                    },

                    {
                        field: 'FaltaMaterial',
                        headerName: 'FALTA MATERIAL',
                        width: 120,
                        ...this.getColumnaNumerica('celda-verde-claro'),
                        editable: true
                    },

                    {
                        field: 'FaltaPersonal',
                        headerName: 'FALTA PERSONAL',
                        width: 120,
                        ...this.getColumnaNumerica('celda-verde-claro'),
                        editable: true
                    },

                    {
                        field: 'FaltaRefacciones',
                        headerName: 'FALTA REFACCIONES',
                        width: 120,
                        ...this.getColumnaNumerica('celda-verde-claro'),
                        editable: true
                    }
                ]
            },

            // =====================================================
            // KPIS
            // =====================================================
            {
                headerName: 'KPIS',
                headerClass: 'header-grupo-verde',
                children: [

                    {
                        field: 'TiempoDisponible',
                        headerName: 'TIEMPO DISPONIBLE',
                        editable: false,
                        width: 130,
                        cellClass: 'celda-verde-fuerte',
                        valueFormatter: params => this.formatearNumero(params.value)
                    },

                    {
                        field: 'TiempoProductivo',
                        headerName: 'TIEMPO PRODUCTIVO',
                        editable: false,
                        width: 130,
                        cellClass: 'celda-verde-fuerte',
                        valueFormatter: params => this.formatearNumero(params.value)
                    }
                ]
            },
            {
                headerName: 'RENDIMIENTO Y OEE',
                headerClass: 'header-grupo-verde-fuerte',
                children: [
                    {
                        field: 'DisponibilidadPorcentaje',
                        headerName: 'DISPONIBILIDAD %',
                        editable: false,
                        width: 130,
                        cellClass: 'celda-verde-fuerte',
                        valueFormatter: params => this.formatearPorcentaje(params.value)
                    },
                    {
                        field: 'KgPorTiempoDisponible',
                        headerName: 'KG POR TIEMPO DISPONIBLE',
                        editable: false,
                        width: 150,
                        cellClass: 'celda-verde-fuerte',
                        valueFormatter: params => this.formatearNumero(params.value)
                    },
                    {
                        field: 'KgHrLinea',
                        headerName: 'KG/HR X LINEA (capacidad Instalada)',
                        editable: false, // 🔥 se llena al buscar el artículo, igual que PesoMinimo
                        width: 150,
                        cellClass: 'celda-rosa',
                        valueFormatter: params => this.formatearNumero(params.value)
                    },
                    {
                        field: 'KgHrProducto',
                        headerName: 'KG/HR X PRODUCTO (historial)',
                        editable: false, // 🔥 se llena al buscar el artículo, igual que PesoMinimo
                        width: 150,
                        cellClass: 'celda-rosa',
                        valueFormatter: params => this.formatearNumero(params.value)
                    },
                    {
                        field: 'KgNetosHrReales',
                        headerName: 'KG NETOS/HR REALES (tiempo productivo)',
                        editable: false,
                        width: 150,
                        cellClass: 'celda-verde-fuerte',
                        valueFormatter: params => this.formatearNumero(params.value)
                    },
                    {
                        field: 'PorcentajeRendimiento',
                        headerName: '% RENDIMIENTO',
                        editable: false,
                        width: 120,
                        cellClass: 'celda-verde-fuerte',
                        valueFormatter: params => this.formatearPorcentaje(params.value)
                    },
                    {
                        field: 'PorcentajeCalidad',
                        headerName: '% CALIDAD',
                        editable: false,
                        width: 110,
                        cellClass: 'celda-verde-fuerte',
                        valueFormatter: params => this.formatearPorcentaje(params.value)
                    },
                    {
                        field: 'PorcentajeOEE',
                        headerName: '% OEE',
                        editable: false,
                        width: 110,
                        cellClass: 'celda-verde-fuerte',
                        valueFormatter: params => this.formatearPorcentaje(params.value)
                    },
                    {
                        field: 'ObjetivoEficiencia',
                        headerName: 'OBJETIVO DE EFICIENCIA %',
                        width: 140,
                        ...this.getColumnaPorcentaje('celda-amarilla'),
                        editable: false// editable por si cambia la meta
                    },
                    {
                        field: 'EficienciaOperativa',
                        headerName: 'EFICIENCIA OPERATIVA',
                        width: 130,
                        cellClass: 'celda-verde-fuerte',
                        valueFormatter: params => this.formatearPorcentaje(params.value),
                        editable: false
                    }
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

                    if (params.data && params.data.id === 'TOTALES') {
                        return false;
                    }

                    const readonlyFields = [
                        'PesoMinimo',
                        'PesoEstandar',
                        'PorcentajeSobrepeso',
                        'PorcentajeScrap',
                        'TiempoDisponible',
                        'TiempoProductivo',
                        'Mes'  // ✅ NUEVO: No editable si queremos que muestre emoji
                    ];

                    if (readonlyFields.includes(params.colDef.field)) {
                        return false;
                    }

                    return true;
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
                this.inicializarTooltipsGrid(); // 🔥 NUEVO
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

            // ✅ NUEVO: Cell renderer global para mostrar emojis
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
        // 🔥 Esperar a que el DOM se renderice antes de inicializar tooltips
        setTimeout(() => {
            const tooltipElements = document.querySelectorAll('[data-bs-toggle="tooltip"]');
            tooltipElements.forEach(el => {
                // Destruir tooltip anterior si existe
                const existingTooltip = bootstrap.Tooltip.getInstance(el);
                if (existingTooltip) existingTooltip.dispose();

                // Después
                new bootstrap.Tooltip(el, {
                    container: 'body'   // 🔥 Sale del scope del AG-Grid
                });
            });
        }, 100);
    }

    agregarFilaTotales() {
        if (!this.gridApi) return;

        const totales = this.obtenerTotalesGrid();
        this.gridApi.setPinnedBottomRowData([totales]);
    }

    //agregarFilaTotales() {

    //    if (!this.gridApi) return;

    //    // 🔥 Si ya existe una fila de TOTALES, la quitamos primero
    //    // para que siempre quede una sola, y al final de todo
    //    let filaTotalesVieja = null;

    //    this.gridApi.forEachNode(node => {
    //        if (node.data?.id === 'TOTALES') {
    //            filaTotalesVieja = node.data;
    //        }
    //    });

    //    if (filaTotalesVieja) {
    //        this.gridApi.applyTransaction({ remove: [filaTotalesVieja] });
    //    }

    //    const totales = this.obtenerTotalesGrid();

    //    this.gridApi.applyTransaction({
    //        add: [totales]
    //    });
    //}

    formatearNumero(valor) {
        if (valor === null || valor === undefined || valor === '') return '';
        return parseFloat(valor).toFixed(2);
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

        // 🔥 UNA SOLA LLAMADA
        this.recalcularFila(row);

        event.node.setData(row);

        this.cambiosPendientes.push({
            id: row.id,
            campo: event.colDef.field,
            valorAnterior: event.oldValue,
            valorNuevo: event.newValue
        });

        this.gridApi.refreshCells({
            rowNodes: [event.node],
            force: true
        });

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

        row.PesoEstandar =
            this.calcularPesoEstandar(row);

        row.PorcentajeSobrepeso =
            this.calcularSobrepeso(row);

        row.PorcentajeScrap =
            this.calcularScrap(row);

        row.TiempoDisponible =
            this.calcularTiempoDisponible(row);

        row.TiempoProductivo =
            this.calcularTiempoProductivo(row);

        // 🔥 NUEVO: Rendimiento / OEE
        row.KgPorTiempoDisponible = this.calcularKgPorTiempoDisponible(row);
        row.KgNetosHrReales = this.calcularKgNetosHrReales(row);
        row.PorcentajeRendimiento = this.calcularPorcentajeRendimiento(row);
        row.PorcentajeEficienciaProducto = row.PorcentajeRendimiento; // duplicado igual que en el Excel (DJ = DG)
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

    //recalcularTotales() {

    //    const filaTotales = this.obtenerTotalesGrid();

    //    this.gridApi.forEachNode((node) => {

    //        if (node.data?.id === 'TOTALES') {

    //            node.setData(filaTotales);
    //        }

    //    });
    //}

    configurarEventos() {
        $('#btnExportarExcel').on('click', () => this.exportarExcel());
        $('#btnGuardarCambios').on('click', () => this.guardarCambios());

        // 🔥 NUEVO: Abrir modal para enviar por correo
        $('#btnEnviarCorreo').on('click', () => {
            const modal = new bootstrap.Modal(document.getElementById('modalEnviarExcelCorreo'));
            modal.show();
        });

        // Delegación de eventos para botones de la tabla (si los hay)
        $(document).on('click', '.btn-editar-fila', (e) => {
            const fila = $(e.currentTarget).closest('tr');
            console.log('Editar fila:', fila.data());
        });

        $(document).on('click', '.btn-eliminar-fila', (e) => {
            const fila = $(e.currentTarget).closest('tr');
            console.log('Eliminar fila:', fila.data());
        });

        $('#btnAplicarFiltros').on('click', async () => {
            const $btn = $('#btnAplicarFiltros');
            $btn.prop('disabled', true);

            try {
                const fechaInicio = $('#FiltroFechaInicio').val();
                const fechaFin = $('#FiltroFechaFin').val();
                const filtroTurno = $('#FiltroTurno').val();
                const filtroProducto = $('#FiltroProducto').val(); // 🔥 NUEVO
                const FiltroLinea = $('#FiltroLinea').val(); // 🔥 NUEVO

                await this.consultarDatos();
            } finally {
                $btn.prop('disabled', false);
            }
        });

        // NWSCALE se unificó en el checkbox #chkIncluirNWSCALE del panel de datos salvados.

        $('#btnLimpiarFiltros').on('click', () => {
            $('#FiltroFechaInicio').val(DateUtils.obtenerFechaActual());
            $('#FiltroFechaFin').val(DateUtils.obtenerFechaActual());
            $('#FiltroProducto').val('');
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

                const FechaTexto = this.formatearRangoFechas(fechaInicio, fechaFin);
                $("#mesActual").text(
                    FechaTexto
                );

                // No se consulta automaticamente: el usuario elige el rango y pulsa Buscar.

            });
    }

    guardarCambios() {
        $("#btnGuardarCambios").html('<span class="spinner-border spinner-border-sm me-2"></span>Guardando...');
        $("#btnGuardarCambios").prop("disabled", true);

        const datos = this.obtenerDatosGrid();

        console.log(datos);

        if (datos.length === 0) {

            AlertManager.mostrar(
                'No hay datos para guardar',
                'warning'
            );

            $("#btnGuardarCambios").prop("disabled", false);

            $("#btnGuardarCambios")
                .html('<i class="bi bi-save me-1"></i>Guardar');

            return;
        }

        //const camposObligatorios = [
        //    { campo: "FECHA", nombre: "Fecha" },
        //    { campo: "LINEA", nombre: "Línea" },
        //    { campo: "PRODUCTO", nombre: "Producto" },
        //    { campo: "TURNO", nombre: "Turno" },
        //    { campo: "TRIP", nombre: "TRIP" },
        //    { campo: "HORAS_PROGRAMADAS", nombre: "Horas Programadas" }
        //];

        //for (let i = 0; i < datos.length; i++) {

        //    const fila = datos[i];

        //    for (const campo of camposObligatorios) {

        //        if (!fila[campo.campo] && fila[campo.campo] !== 0) {

        //            AlertManager.mostrar(
        //                `Falta el campo "${campo.nombre}" en la fila ${i + 1}`,
        //                'warning'
        //            );
        //            $("#btnGuardarCambios").prop("disabled", false);
        //            $("#btnGuardarCambios").html('<i class="bi bi-save me-1"></i>Guardar');
        //            return;
        //        }

        //    }

        //}

        $.ajax({

            url: `/${this.URLBase}/GuardarTiemposMuertosPVC`,
            type: 'POST',
            contentType: 'application/json',
            data: JSON.stringify(datos),

            beforeSend: () => {
                GlobalUtil.mostrarLoader(true);
            },

            success: async (response) => {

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


                    AlertManager.mostrar(
                        "Datos guardados correctamente",
                        "success"
                    );

                    setTimeout(function () {
                        $("#btnGuardarCambios").html('<i class="bi bi-save me-1"></i>Guardar');
                        $("#btnGuardarCambios").prop("disabled", false);
                    }, 3000);

                    this.cambiosPendientes = [];

                    // 🔥 REFRESCAR GRID
                    await this.consultarDatos();

                } else {

                    AlertManager.mostrar(
                        response.Message,
                        "warning"
                    );
                    $("#btnGuardarCambios").html('<i class="bi bi-save me-1"></i>Guardar');
                    $("#btnGuardarCambios").prop("disabled", false);

                }
            },

            error: (error) => {

                console.error(error);

                AlertManager.mostrar(
                    "No fue posible guardar los tiempos muertos: " + error,
                    "danger"
                );

                $("#btnGuardarCambios").html('<i class="bi bi-save me-1"></i>Guardar');
                $("#btnGuardarCambios").prop("disabled", false);

            }

        });

    }

    obtenerDatosGrid() {

        const datos = [];

        const redondear = (valor, decimales = 2) => {
            if (valor === null || valor === undefined || isNaN(valor)) return 0;
            return Math.round(valor * Math.pow(10, decimales)) / Math.pow(10, decimales);
        };

        this.gridApi.forEachNode((node) => {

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
                    FECHA: node.data.Fecha,
                    LINEA: node.data.Linea,
                    PRODUCTO: node.data.Producto,
                    TURNO: node.data.Turno,
                    TRIP: node.data.TRIP,
                    COMENTARIOS: node.data.Comentarios || '',  // ✅ COMENTARIOS
                    HORAS_PROGRAMADAS: redondear(node.data.HorasProgramadas || 0, 2),
                    MANTENIMIENTO_PREVENTIVO: redondear(node.data.MantenimientoPreventivo || 0, 2),
                    CONTROL_INVENTARIOS: redondear(node.data.ControlInventarios || 0, 2),
                    FALTA_MATERIA_INSUMOS: redondear(node.data.FaltaMateriaInsumos || 0, 2),
                    CAMBIO_MOLDE_HR: redondear(node.data.CambioMolde || 0, 2),
                    CALENTAMIENTO_HR: redondear(node.data.Calentamiento || 0, 2),
                    PARO_ARRANQUE_NO_PROGRAMADO: redondear(node.data.ParoArranqueNoProgramado || 0, 2),
                    ARRANQUE_ESTABILIZACION_HR: redondear(node.data.ArranqueEstabilizacion || 0, 2),
                    MES: node.data.Mes,
                    PESO_MINIMO: redondear(node.data.PesoMinimo || 0, 2),
                    TR_FABRICADOS: redondear(node.data.TRFabricados || 0, 2),
                    PRODUCCION_NETA_REAL: redondear(node.data.ProduccionNetaReal || 0, 2),
                    PESO_ESTANDAR: redondear(node.data.PesoEstandar || 0, 2),
                    PORCENTAJE_SOBREPESO: redondear(node.data.PorcentajeSobrepeso || 0, 2),
                    TOTAL_SCRAP_KG: redondear(node.data.TotalScrapKg || 0, 2),
                    PORCENTAJE_SCRAP: redondear(node.data.PorcentajeScrap || 0, 2),

                    MTTO_CORRECTIVOS: redondear(node.data.MttoCorrectivos || 0, 2),
                    FALLA_ELECTRICA: redondear(node.data.FallaElectrica || 0, 2),
                    SERVICIOS: redondear(node.data.Servicios || 0, 2),
                    CAMBIO_MOLDE_SETUP_EXCESOS: redondear(node.data.CambioMoldeSetupExcesos || 0, 2),
                    HERRAMENTAL: redondear(node.data.Herramental || 0, 2),
                    FALLA_OPERACION: redondear(node.data.FallaOperacion || 0, 2),
                    LIMPIEZA_TANQUE: redondear(node.data.LimpiezaTanque || 0, 2),
                    FALTA_MATERIAL: redondear(node.data.FaltaMaterial || 0, 2),
                    FALTA_PERSONAL: redondear(node.data.FaltaPersonal || 0, 2),
                    FALTA_REFACCIONES: redondear(node.data.FaltaRefacciones || 0, 2),

                    TIEMPO_DISPONIBLE: redondear(node.data.TiempoDisponible || 0, 2),
                    TIEMPO_PRODUCTIVO: redondear(node.data.TiempoProductivo || 0, 2),
                    // 🔥 FALTABAN:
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
        const exporter = new ExcelExporterPVC(this.gridApi, this.columnDefs,
            (filas) => this.calcularTotalesParaFilas(filas));
        exporter.exportarConFormato();
    }

    // Totales para un subconjunto de filas. Se usa al exportar/enviar solo los
    // registros que ya estan en la base (sin las filas nuevas en memoria).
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

    calcularTiempoDisponible(row) {

        const horas = parseFloat(row.HorasProgramadas) || 0;

        const tiempoNoDisponible =
            (parseFloat(row.MantenimientoPreventivo) || 0) +
            (parseFloat(row.ControlInventarios) || 0) +
            (parseFloat(row.FaltaMateriaInsumos) || 0) +
            (parseFloat(row.CambioMolde) || 0) +
            (parseFloat(row.Calentamiento) || 0) +
            (parseFloat(row.ParoArranqueNoProgramado) || 0) +
            (parseFloat(row.ArranqueEstabilizacion) || 0);

        return Math.max(horas - tiempoNoDisponible, 0);
    }

    calcularTiempoProductivo(row) {

        const disponible = parseFloat(row.TiempoDisponible) || 0;

        const tiempoNoProductivo =
            (parseFloat(row.MttoCorrectivos) || 0) +
            (parseFloat(row.FallaElectrica) || 0) +
            (parseFloat(row.Servicios) || 0) +
            (parseFloat(row.CambioMoldeSetupExcesos) || 0) +
            (parseFloat(row.Herramental) || 0) +
            (parseFloat(row.FallaOperacion) || 0) +
            (parseFloat(row.LimpiezaTanque) || 0) +
            (parseFloat(row.FaltaMaterial) || 0) +
            (parseFloat(row.FaltaPersonal) || 0) +
            (parseFloat(row.FaltaRefacciones) || 0);

        return Math.max(disponible - tiempoNoProductivo, 0);
    }

    generarIdTemporal() {
        return `TMP_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    }

    agregarFila(params) {

        const nuevaFila = this.crearFilaVacia();
        nuevaFila.id = this.generarIdTemporal();

        const esTotales = params.node.data?.id === 'TOTALES';
        const addIndex = esTotales ? undefined : params.node.rowIndex + 1;

        this.gridApi.applyTransaction({
            add: [nuevaFila],
            addIndex: addIndex
        });

        this.recalcularTotales();
    }

    copiarFilaAnterior(params) {

        const filaActual = params.node.data;

        if (!filaActual || filaActual.id === 'TOTALES') {
            return;
        }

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

        if (!fila || fila.id === 'TOTALES')
            return;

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
                    url: `/${this.URLBase}/EliminarTiempoMuertoPVC`,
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
        const tabla = document.querySelector('#tablaProduccion');

        if (!tabla) return;

        tabla.addEventListener("contextmenu", (e) => {

            e.preventDefault();

            menu.style.display = "block";
            menu.style.left = e.pageX + "px";
            menu.style.top = e.pageY + "px";

            // 🔥 CAMBIO: detectar si la celda enfocada es de la fila anclada (totales)
            const focused = this.gridApi.getFocusedCell();

            if (focused && focused.rowPinned === 'bottom') {
                this.filaSeleccionada = this.gridApi.getPinnedBottomRow(focused.rowIndex);
            } else {
                const rowIndex = focused?.rowIndex
                    ?? this.gridApi.getDisplayedRowCount() - 1;
                this.filaSeleccionada = this.gridApi.getDisplayedRowAtIndex(rowIndex);
            }

            const eliminar = menu.querySelector('[data-action="eliminar"]');
            const copiar = menu.querySelector('[data-action="copiar"]');

            // En la fila de TOTALES solo permitir "Agregar"
            if (!this.filaSeleccionada || this.filaSeleccionada?.data?.id === 'TOTALES') {
                eliminar.style.display = "none";
                copiar.style.display = "none";
                return;
            }

            // Permitir eliminar filas nuevas y registros guardados
            // (los registros guardados piden confirmación antes de borrar en BD).
            eliminar.style.display = "block";

            copiar.style.display = "block";
        });

        document.addEventListener("click", () => {
            menu.style.display = "none";
        });

        menu.addEventListener("click", (e) => {

            const accion = e.target.dataset.action;

            // 🔥 Grid vacío: solo permitir agregar, tratándolo como click en TOTALES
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
            this.recalcularTotales();
        });
    }

    async cargarLineas() {

        try {

            const lineas = await EquiposUtil.obtenerLineas(this.datos_usuario[0].PLANTA, (this.datos_usuario[0].PLANTA == "1" ? 1 : 14), 1);

            this.listaLineas = lineas;

        } catch (error) {

            console.error(error);

        }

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
    // Para producto terminado NWSCALE es la fuente oficial: TR Fabricados,
    // Producción Neta y Scrap NO se capturan a mano (se pisarían en cada
    // recarga). Se detecta por ORIGEN (filas que vienen de BD) o por
    // _origen (filas que acaba de insertar la fusión de NWSCALE).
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

    formatearRangoFechas(fechaInicio, fechaFin) {

        const inicio = DateUtils.formatearFechaTexto(fechaInicio, false);
        const fin = DateUtils.formatearFechaTexto(fechaFin, true);

        return `Del ${inicio} al ${fin}`;
    }

    formatearPorcentaje(valor) {

        if (valor === null || valor === undefined || valor === '') {
            return '';
        }

        return `${parseFloat(valor).toFixed(2)}%`;
    }

    calcularPesoEstandar(row) {

        const pesoMinimo = parseFloat(row.PesoMinimo) || 0;
        const trFabricados = parseFloat(row.TRFabricados) || 0;

        return pesoMinimo * trFabricados;
    }

    calcularSobrepeso(row) {

        const produccionReal = parseFloat(row.ProduccionNetaReal) || 0;
        const pesoEstandar = parseFloat(row.PesoEstandar) || 0;

        if (pesoEstandar <= 0) {
            return 0;
        }

        return ((produccionReal / pesoEstandar) - 1) * 100;
    }

    calcularScrap(row) {

        const scrap = parseFloat(row.TotalScrapKg) || 0;
        const produccion = parseFloat(row.ProduccionNetaReal) || 0;

        const total = produccion + scrap;

        if (total <= 0) {
            return 0;
        }

        return (scrap / total) * 100;
    }

    calcularKgPorTiempoDisponible(row) {
        const tiempoDisponible = parseFloat(row.TiempoDisponible) || 0;
        const kgHrProducto = parseFloat(row.KgHrProducto) || 0;
        return tiempoDisponible * kgHrProducto;
    }

    calcularKgNetosHrReales(row) {
        const tiempoProductivo = parseFloat(row.TiempoProductivo) || 0;
        if (tiempoProductivo <= 0) return 0;

        const produccion = parseFloat(row.ProduccionNetaReal) || 0;
        const scrap = parseFloat(row.TotalScrapKg) || 0;

        return (produccion + scrap) / tiempoProductivo;
    }

    calcularPorcentajeRendimiento(row) {
        const kgHrProducto = parseFloat(row.KgHrProducto) || 0;
        if (kgHrProducto <= 0) return 0;

        const kgNetosHrReales = parseFloat(row.KgNetosHrReales) || 0;
        return (kgNetosHrReales / kgHrProducto) * 100;
    }

    calcularPorcentajeCalidad(row) {
        const produccion = parseFloat(row.ProduccionNetaReal) || 0;
        const scrap = parseFloat(row.TotalScrapKg) || 0;
        const total = produccion + scrap;

        if (total <= 0) return 0;

        return (produccion / total) * 100;
    }

    calcularDisponibilidadPorcentaje(row) {
        const tiempoDisponible = parseFloat(row.TiempoDisponible) || 0;
        if (tiempoDisponible <= 0) return 0;

        const tiempoProductivo = parseFloat(row.TiempoProductivo) || 0;
        return (tiempoProductivo / tiempoDisponible) * 100;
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

        const produccion = parseFloat(row.ProduccionNetaReal) || 0;
        return (produccion / kgPorTiempoDisponible) * 100;
    }

    obtenerTotalesGrid() {

        const totales = {

            id: 'TOTALES',

            // GENERALES
            Mes: null,
            Fecha: null,
            Linea: null,
            Producto: null,
            Turno: null,
            TRIP: null,

            // PRODUCCIÓN
            PesoMinimo: 0,
            TRFabricados: 0,
            ProduccionNetaReal: 0,
            PesoEstandar: 0,
            PorcentajeSobrepeso: null,
            TotalScrapKg: 0,
            PorcentajeScrap: null,

            // DISPONIBILIDAD
            HorasProgramadas: 0,

            // TIEMPO NO DISPONIBLE
            MantenimientoPreventivo: 0,
            ControlInventarios: 0,
            FaltaMateriaInsumos: 0,
            CambioMolde: 0,
            Calentamiento: 0,
            ParoArranqueNoProgramado: 0,
            ArranqueEstabilizacion: 0,

            // TIEMPO NO PRODUCTIVO
            MttoCorrectivos: 0,
            FallaElectrica: 0,
            Servicios: 0,
            CambioMoldeSetupExcesos: 0,
            Herramental: 0,
            FallaOperacion: 0,
            LimpiezaTanque: 0,
            FaltaMaterial: 0,
            FaltaPersonal: 0,
            FaltaRefacciones: 0,

            // KPIS
            TiempoDisponible: 0,
            TiempoProductivo: 0,

            // RENDIMIENTO Y OEE
            DisponibilidadPorcentaje: null,
            KgPorTiempoDisponible: 0,
            KgHrLinea: null,
            KgHrProducto: null,
            KgNetosHrReales: 0,
            PorcentajeRendimiento: null,
            PorcentajeCalidad: null,
            PorcentajeOEE: null,
            PorcentajeEficienciaProducto: null,
            ObjetivoEficiencia: null,
            EficienciaOperativa: null
        };

        let sumaObjetivoEficiencia = 0;
        let conteoObjetivoEficiencia = 0;

        // 🔥 CAMBIO: solo suma las filas que pasan el filtro
        this.gridApi.forEachNodeAfterFilter((node) => {

            if (!node.data || node.data.id === 'TOTALES') {
                return;
            }

            totales.PesoMinimo += Number(node.data.PesoMinimo || 0);
            totales.TRFabricados += Number(node.data.TRFabricados || 0);
            totales.ProduccionNetaReal += Number(node.data.ProduccionNetaReal || 0);
            totales.PesoEstandar += Number(node.data.PesoEstandar || 0);
            totales.TotalScrapKg += Number(node.data.TotalScrapKg || 0);

            totales.HorasProgramadas += Number(node.data.HorasProgramadas || 0);

            totales.MantenimientoPreventivo += Number(node.data.MantenimientoPreventivo || 0);
            totales.ControlInventarios += Number(node.data.ControlInventarios || 0);
            totales.FaltaMateriaInsumos += Number(node.data.FaltaMateriaInsumos || 0);
            totales.CambioMolde += Number(node.data.CambioMolde || 0);
            totales.Calentamiento += Number(node.data.Calentamiento || 0);
            totales.ParoArranqueNoProgramado += Number(node.data.ParoArranqueNoProgramado || 0);
            totales.ArranqueEstabilizacion += Number(node.data.ArranqueEstabilizacion || 0);

            totales.MttoCorrectivos += Number(node.data.MttoCorrectivos || 0);
            totales.FallaElectrica += Number(node.data.FallaElectrica || 0);
            totales.Servicios += Number(node.data.Servicios || 0);
            totales.CambioMoldeSetupExcesos += Number(node.data.CambioMoldeSetupExcesos || 0);
            totales.Herramental += Number(node.data.Herramental || 0);
            totales.FallaOperacion += Number(node.data.FallaOperacion || 0);
            totales.LimpiezaTanque += Number(node.data.LimpiezaTanque || 0);
            totales.FaltaMaterial += Number(node.data.FaltaMaterial || 0);
            totales.FaltaPersonal += Number(node.data.FaltaPersonal || 0);
            totales.FaltaRefacciones += Number(node.data.FaltaRefacciones || 0);

            totales.TiempoDisponible += Number(node.data.TiempoDisponible || 0);
            totales.TiempoProductivo += Number(node.data.TiempoProductivo || 0);

            totales.KgPorTiempoDisponible += Number(node.data.KgPorTiempoDisponible || 0);
            totales.KgNetosHrReales += Number(node.data.KgNetosHrReales || 0);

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
            totales.PorcentajeSobrepeso =
                ((totales.ProduccionNetaReal / totales.PesoEstandar) - 1) * 100;
        }

        const totalProduccion = totales.ProduccionNetaReal + totales.TotalScrapKg;

        if (totalProduccion > 0) {
            totales.PorcentajeScrap = (totales.TotalScrapKg / totalProduccion) * 100;
            totales.PorcentajeCalidad = (totales.ProduccionNetaReal / totalProduccion) * 100;
        }

        if (totales.TiempoDisponible > 0) {
            totales.DisponibilidadPorcentaje =
                (totales.TiempoProductivo / totales.TiempoDisponible) * 100;
        }

        return totales;
    }
}

class ArticuloAutocompleteEditor {

    constructor() {
        this.articuloSeleccionado = null;
    }

    init(params) {

        this.params = params;
        this.valorInicial = params.value || '';
        this.articuloSeleccionado = null;
        this._avisado = false;

        this.eContainer = document.createElement('div');
        this.eContainer.style.position = 'relative';

        this.eInput = document.createElement('input');
        this.eInput.className = 'form-control';
        this.eInput.value = this.valorInicial;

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
                    1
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
        const altoDropdown = 280; // el mismo max-height que tienes en el CSS

        // 🔥 Evitar que se salga por la derecha
        let left = rect.left;
        if (left + anchoDropdown > window.innerWidth) {
            left = window.innerWidth - anchoDropdown - 10;
        }

        // 🔥 Evitar que se salga por abajo: si no cabe, lo mostramos ARRIBA del input
        const espacioAbajo = window.innerHeight - rect.bottom;
        const cabeAbajo = espacioAbajo >= altoDropdown;

        if (cabeAbajo) {
            this.eDropdown.style.top = rect.bottom + 'px';
        } else {
            // lo pegamos arriba del input, pegado a su borde superior
            const topArriba = rect.top - altoDropdown;
            this.eDropdown.style.top = Math.max(topArriba, 10) + 'px';
        }

        this.eDropdown.style.left = left + 'px';
        this.eDropdown.style.width = anchoDropdown + 'px';

        articulos.forEach(articulo => {

            const item = document.createElement('div');
            item.className = 'autocomplete-item';

            item.innerHTML = `
        <strong>${articulo.CodigoArticulo}</strong><br>
        <small>${articulo.DescripcionArticulo}</small>
    `;

            item.addEventListener('click', () => {

                this.eInput.value = articulo.CodigoArticulo;

                this.articuloSeleccionado = articulo;

                const row = this.params.node.data;

                row.Producto = articulo.CodigoArticulo;

                row.PesoMinimo = articulo.PesoMinimo || 0;

                row.DescripcionArticulo = articulo.DescripcionArticulo;

                row.KgHrProducto = parseFloat(articulo.KgsDia) / 24 || 0;

                row.KgHrLinea = parseFloat(articulo.KgsDia) / 24 || 0;


                // 🔥 Recalcular KPIs de la fila
                const app = this.params.context.appProduccion;

                app.recalcularFila(row);

                // 🔥 Actualizar totales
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

    getGui() {
        return this.eContainer;
    }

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
            this._avisado = true; // evita que el aviso salga dos veces
            AlertManager.mostrar("Selecciona un artículo válido de la lista", "warning");
        }

        // En ambos casos se conserva el valor original
        return this.valorInicial;
    }

    destroy() { }

    isPopup() {
        return true;
    }
}



// ========================================
// EXPORTADOR EXCEL PARA PVC
// ========================================
class ExcelExporterPVC extends ExcelExporterBase {
    constructor(gridApi, columnDefs, calcularTotales) {
        super(gridApi, columnDefs, calcularTotales);
    }

    getSheetName() { return 'Causas Tiempos Muertos PVC'; }

    getFileNamePrefix() { return 'Produccion_PVC'; }

    getTextFields() { return ['Mes', 'Fecha', 'Producto', 'TRIP', 'Linea', 'Turno', 'Comentarios']; }

    getTotalsFontColor() { return 'FF0058A1'; }

    getTotalsBorderColor() { return 'FF0058A1'; }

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

    obtenerNombreMes(fechaStr) {
        if (!fechaStr) return null;
        const meses = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO',
            'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
        const soloFecha = fechaStr instanceof Date
            ? `${fechaStr.getFullYear()}-${String(fechaStr.getMonth() + 1).padStart(2, '0')}-${String(fechaStr.getDate()).padStart(2, '0')}`
            : String(fechaStr).split('T')[0];
        const mes = parseInt(soloFecha.split('-')[1], 10);
        return meses[mes - 1] || null;
    }

    agregarFilasDatos(worksheet, estructura) {

        const camposTexto = ['Mes', 'Fecha', 'Producto', 'TRIP', 'Linea', 'Turno', 'Comentarios'];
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

                    // Calcular Mes si viene vacío
                    if (col.field === 'Mes' && (!valor || valor === '') && node.data.Fecha) {
                        valor = this.obtenerNombreMes(node.data.Fecha);
                    }

                    if (valor !== null && valor !== undefined && valor !== '' &&
                        !camposTexto.includes(col.field)) {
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

                    if (valor !== null && valor !== undefined && valor !== '') {
                        if (!camposTexto.includes(col.field)) {
                            valor = parseFloat(valor);
                        }
                    } else {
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

                // ========================================
                // DATOS GENERALES
                // ========================================

                if (grupo.nombre === 'DATOS GENERALES') {

                    colorFondo = 'B4A7D6';
                    colorTexto = '000000';

                }

                // ========================================
                // PRODUCCIÓN
                // ========================================

                else if (grupo.nombre === 'PRODUCCIÓN') {

                    colorFondo = 'F1C232';
                    colorTexto = '000000';

                }

                // ========================================
                // DISPONIBILIDAD
                // ========================================

                else if (grupo.nombre === 'DISPONIBILIDAD') {

                    colorFondo = '0058A1';
                    colorTexto = 'FFFFFF';

                }

                // ========================================
                // TIEMPO NO DISPONIBLE
                // ========================================

                else if (grupo.nombre === 'TIEMPO NO DISPONIBLE') {

                    colorFondo = 'FF69B4';
                    colorTexto = 'FFFFFF';

                }

                // ========================================
                // TIEMPO NO PRODUCTIVO
                // ========================================

                else if (grupo.nombre === 'TIEMPO NO PRODUCTIVO') {

                    colorFondo = '90EE90';
                    colorTexto = '333333';

                }

                // ========================================
                // KPIS
                // ========================================

                else if (grupo.nombre === 'KPIS') {

                    colorFondo = '6AA84F';
                    colorTexto = 'FFFFFF';

                }

                else if (grupo.nombre === 'RENDIMIENTO Y OEE') {
                    colorFondo = '38761D'; // verde más oscuro, distinto de KPIS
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

                        // Aplicar formato numérico a la fila de totales también
                        if (!['Fecha', 'Linea', 'Producto', 'Turno', 'TRIP', 'Mes'].includes(col.field)) {
                            celda.numFmt = '0.00';
                        }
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

                        if (!['Fecha', 'Linea', 'Producto', 'Turno', 'TRIP'].includes(col.field)) {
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

            // ========================================
            // GENERALES
            // ========================================

            'celda-azul': 'FFCFE2FF',

            // ========================================
            // PRODUCCIÓN
            // ========================================

            'celda-amarilla': 'FFFFF000',

            'celda-blanca': 'FFFFFFFF',

            'celda-verde-formula': 'FFD9EAD3',

            // ========================================
            // DISPONIBILIDAD
            // ========================================

            'celda-gris': 'FFD9D9D9',

            // ========================================
            // TIEMPO NO DISPONIBLE
            // ========================================

            'celda-rosa': 'FFF8D7DA',

            // ========================================
            // TIEMPO NO PRODUCTIVO
            // ========================================

            'celda-verde-claro': 'FFD4EDDA',

            // ========================================
            // KPIS
            // ========================================

            'celda-azul-claro': 'FFE7F3FF',

            'celda-verde-fuerte': 'FFA8D5BA'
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

                    // ========================================
                    // GENERALES
                    // ========================================

                    if (col.field === 'Mes') {
                        ancho = 12;
                    }

                    else if (col.field === 'Fecha') {
                        ancho = 14;
                    }

                    else if (
                        col.field === 'Linea' ||
                        col.field === 'Turno' ||
                        col.field === 'TRIP'
                    ) {
                        ancho = 10;
                    }

                    else if (col.field === 'Producto') {
                        ancho = 18;
                    }

                    // ========================================
                    // PRODUCCIÓN
                    // ========================================

                    else if (
                        col.field === 'PesoMinimo' ||
                        col.field === 'TRFabricados' ||
                        col.field === 'PesoEstandar' ||
                        col.field === 'PorcentajeSobrepeso' ||
                        col.field === 'TotalScrapKg' ||
                        col.field === 'PorcentajeScrap'
                    ) {
                        ancho = 16;
                    }

                    else if (col.field === 'ProduccionNetaReal') {
                        ancho = 20;
                    }

                    // ========================================
                    // DISPONIBILIDAD
                    // ========================================

                    else if (col.field === 'HorasProgramadas') {
                        ancho = 18;
                    }

                    // ========================================
                    // TIEMPOS
                    // ========================================

                    else if (
                        col.field === 'FaltaMateriaInsumos' ||
                        col.field === 'ParoArranqueNoProgramado' ||
                        col.field === 'CambioMoldeSetupExcesos' ||
                        col.field === 'ArranqueEstabilizacion'
                    ) {
                        ancho = 24;
                    }

                    else if (col.headerName && col.headerName.length > 20) {
                        ancho = 20;
                    }

                    worksheet.getColumn(colIdx).width = ancho;
                });
            }
        });

    }
}

// ========================================
// 📧 GESTOR DE CORREOS PARA ENVÍO DE EXCEL
// ========================================
class CorreosManagerPVC {
    constructor() {
        this.correosNotificacion = [];
        this.appProduccion = null;
    }

    setAppProduccion(app) {
        this.appProduccion = app;
    }

    inicializar() {
        $("#btnAgregarCorreoPVC").off("click").on("click", () => this.agregarCorreo());
        $("#inputCorreoPVC").off("keydown").on("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                this.agregarCorreo();
            }
        });
        $("#btnEnviarExcelCorreo").off("click").on("click", () => this.enviarExcelPorCorreo());
    }

    agregarCorreo() {
        const input = $("#inputCorreoPVC");
        const correo = input.val().trim().toLowerCase();
        const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        // Validar formato
        if (!regexEmail.test(correo)) {
            $("#errorCorreoPVC").text("Ingrese un correo válido.").show();
            input.addClass("is-invalid");
            return;
        }

        // Validar duplicado
        if (this.correosNotificacion.includes(correo)) {
            $("#errorCorreoPVC").text("Este correo ya fue agregado.").show();
            input.addClass("is-invalid");
            return;
        }

        // Agregar a la lista
        this.correosNotificacion.push(correo);
        this.renderCorreos();

        // Limpiar input
        input.val('').removeClass("is-invalid");
        $("#errorCorreoPVC").hide();
    }

    renderCorreos() {
        const lista = $("#listaCorreosPVC");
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
            const exporter = new ExcelExporterPVC(this.appProduccion.gridApi, this.appProduccion.columnDefs,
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
                        tipoReporte: 'PVC'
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
        $("#inputCorreoPVC").val('').removeClass("is-invalid");
        $("#errorCorreoPVC").hide();
    }
}

