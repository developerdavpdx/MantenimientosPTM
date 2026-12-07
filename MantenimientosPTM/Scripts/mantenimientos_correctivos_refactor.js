// ========================================
// UTILIDADES
// ========================================
function escapeHtml(value) {
    return (value ?? '').toString()
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// ========================================
// INICIALIZACIÓN
// ========================================
$(document).ready(function () {
    const app = new MantenimientosCorrectivosApp();
    app.inicializar();

    // 🔥 INICIALIZAR HEADER FIJO CON EL GESTOR GLOBAL
    window.HeaderFijoGlobalManager.crear(
        '.card-header.header-fijo-custom',      // ✅ Header
        '.position-relative.header-custom',     // ✅ Contenedor
        'headerMantenimientos',                 // ID único
        {
            topOffset: 45,
            backgroundColor: 'white',
            boxShadow: '0 4px 12px rgba(0, 88, 161, 0.3)',
            animacion: true
        }
    );

    console.log('✅ Header fijo inicializado correctamente');
});

// ========================================
// GESTOR DE UI
// ========================================
class UIManager {
    static inicializarUI(datos_usuario) {
        // Seleccionar el padre "MantenimientosContainer" y expandir
        $("#MantenimientosContainer").addClass("selected");
        $("#MantenimientosContainer a").addClass("whiteText");
        $("#mantenimientos-collapse").addClass("show");

        // Configuración de navegación
        $("#MantenimientosCorrectivosContainer").addClass("selected");
        $("#MantenimientosCorrectivosContainer a").addClass("whiteText");
        $("#manntocorrectivo-collapse").addClass("show");
        $("#MCProgramadoOTURL").addClass("selected-item");

        if (datos_usuario[0].TIPOUSUARIO == "TecnicoMtto") {
            $("#btnGenerarOrdenes").addClass("d-none");
        }

        $('#FiltroFechaInicio').val(DateUtils.obtenerPrimerDiaMesActual());
        $('#FiltroFechaFin').val(DateUtils.obtenerUltimoDiaMesActual());
        //const TopScrool = new TopScrollTable("tablaMantenimientosRango", "tablaMantenimientosRangoContainer", "TblMCScrool");
        //TopScrool.createScroll();
        //TopScrool.initScroll();
    }
}

// ========================================
// APLICACIÓN PRINCIPAL CORRECTIVOS
// ========================================
class MantenimientosCorrectivosApp {
    constructor() {
        this.URLBase = "MantenimientosCorrectivos";
        this.URLBaseRutinas = "Rutinas";
        this.datos_usuario = GlobalUtil.getDatosUsuario();
        this.gestionFirmas = new GestionFirmas(); // 🔥 NUEVO
        this.gestionTecnicos = new GestionTecnicos(this.URLBase);
        this.autocompleteTecnicos = new AutocompleteTecnicos(
            this.gestionTecnicos,
            this.datos_usuario[0],
            (areaTecnica) => areaTecnica === "MANTENIMIENTO HERRAMENTALES" ? "95,101" : "3,100,82"
        );

        // ✅ Inicializar gestión de artículos custom para MC
        this.gestionArticulosMC = new GestionArticulosCustom(
            '#BuscarArticuloMC',
            '#sugerenciasArticulosMC',
            '#CodigoArticuloMC',
            '#DescripcionArticuloMC',
            '#bodyArticulosRefaccionMC',
            'Planeacion',
            'alertRefaccionContainer',
            '102,104', // 102 = INSUMOS, 104 = REFACCIONES
            true,
            this.datos_usuario// Grupos de articulos excluidos 110 -> Producto Terminado
        );

        // 🔥 Pasar gestionTecnicos al manager + referencia a la app
        this.mantenimientoManager = new MantenimientoManager(
            this.URLBase,
            this.URLBaseRutinas,
            this.gestionTecnicos,
            this.gestionFirmas, // 🔥 NUEVO
            this.datos_usuario,
            this
        );

        // 🆕 Inicializar gestor de PDFs
        this.pdfManager = new PDFManagerMantenimiento();

        // 🔥 PASAR LA REFERENCIA DEL MANAGER
        this.printManager = new PrintManagerMantenimiento(this.pdfManager, this.mantenimientoManager);

        window.AppMantenimientos = this;
    }
    // Ocultar contenedor de firma de Mantenimiento y deshabilitar botón guardar OT
    static ocultarFirmaMantenimiento() {
        try {
            $('#firmaMantenimientoContainer').addClass('d-none');
            $('#btnGuardarOT').addClass('d-none').prop('disabled', true).addClass('btn_disabled');
            if (window.AppMantenimientos && window.AppMantenimientos.gestionFirmas && window.AppMantenimientos.gestionFirmas.deshabilitarFirma) {
                window.AppMantenimientos.gestionFirmas.deshabilitarFirma('Mantenimiento', true);
            }
        } catch (e) {
            console.warn('Error en ocultarFirmaMantenimiento:', e);
        }
    }

    inicializar() {
        //Inicializar variables globales
        let areaTecnica = "";

        //Inicializar UI
        UIManager.inicializarUI(this.datos_usuario);
        this.mantenimientoManager.inicializar();
        this.pdfManager.inicializar();
        this.gestionTecnicos.inicializar();
        this.autocompleteTecnicos.configurarEventos(() => this.areaTecnica);
        this.gestionFirmas.inicializar(); // 🔥 NUEVO

        this.configurarEventosMantenimientos(); //MANTENIMIENTOS
        this.configurarEventosPDF(); //PDF
        this.configurarEventosImpresion();
        this.configurarEventosTecnicos(); //GESTION TECNICOS
        this.configurarEventosFirmas(); //FIRMAS
        this.initHubMantenimientosCorrectivos(); //Inicializar HUB mantenimientos correctivos

        console.log('✅ Sistema Completo de Mantenimientos Preventivos inicializado correctamente');
    }

    configurarEventosMantenimientos() {
        // Agregar mantenimiento
        $('#btnAgregarMantenimiento').on('click', (e) => this.mantenimientoManager.abrirModalAgregar(e));

        // Filtros
        $('#btnFiltrar').on('click', () => this.mantenimientoManager.aplicarFiltros());

        // Exportar a Excel
        $('#btnExportarExcel').on('click', () => this.mantenimientoManager.exportarExcel());

        // Checkboxes
        $('#selectAll').on('change', (e) => this.mantenimientoManager.seleccionarTodos(e));

        // Generar órdenes
        $('#btnGenerarOrdenes').on('click', () => this.mantenimientoManager.generarOrdenes());

        // Solicitar refacción
        $(document).on('click', '.btn-solicitar-refaccion', (e) => {
            this.mantenimientoManager.abrirModalRefaccion($(e.currentTarget));
        });

        // Carátula online
        $(document).on('click', '.btn-caratula-online', (e) => {
            this.areaTecnica = $(e.currentTarget).data('areatecnica');

            // Limpia y escribe el texto dinámico del tipo de solicitud
            $('#tipoSOM').text(this.areaTecnica);

            //Se dispara el evento de abrir modal
            this.mantenimientoManager.abrirModalCaratulaOnline($(e.currentTarget));
        });

        // Guardar refacción
        $('#formSolicitarRefaccion').on('submit', (e) => this.mantenimientoManager.enviarSolicitudRefaccion(e));

        // ✅ Eventos de autocomplete para MC
        $('#BuscarArticuloMC').on('input', (e) => {
            const query = $(e.target).val().trim();
            if (query.length >= 2) {
                this.gestionArticulosMC.buscarArticulos(query, this.datos_usuario[0].EMAIL, 0);
            } else {
                this.gestionArticulosMC.ocultarSugerencias();
            }
        });

        // Click fuera para cerrar sugerencias
        $(document).on('click', (e) => {
            if (!$(e.target).closest('#BuscarArticuloMC, #sugerenciasArticulosMC').length) {
                this.gestionArticulosMC.ocultarSugerencias();
            }
        });

        // ✅ CORRECTO - Debes pasar "e" como parámetro
        $('#formOrdenMantenimiento').on('submit', (e) => this.mantenimientoManager.guardarOT(e));

        // 🔥 GUARDAR BORRADOR
        $('#btnGuardarBorrador').on('click', (e) => this.mantenimientoManager.guardarOTBorrador(e));

        // ❌ Ya no necesitas esto con arrow functions
        // const self = this;
        // ✅ Arrow function - mantiene el contexto de this automáticamente
        $('#FiltroFechaInicio, #FiltroFechaFin, #FiltroArea, #FiltroLinea, #FiltroPeriodicidad, #FiltroClasificacion').on('change', () => {
            const fechaInicio = $('#FiltroFechaInicio').val();
            const fechaFin = $('#FiltroFechaFin').val();

            // Validar solo si ambas fechas tienen valor
            if (fechaInicio && fechaFin) {
                const inicio = new Date(fechaInicio);
                const fin = new Date(fechaFin);

                if (inicio > fin) {
                    AlertManager.mostrar('La fecha de inicio no puede ser mayor a la fecha de fin.', 'warning');
                    return;
                }
            }

            // Si pasa la validación, recargar la tabla
            if ($.fn.DataTable.isDataTable('#tablaMantenimientosRango')) {
                $('#tablaMantenimientosRango').DataTable().ajax.reload();
            } else {
                this.mantenimientoManager.llenarMantenimientosCorrectivosPorRango();
            }
        });

        // ✅ Arrow function con validación de fechas
        $('#btnAplicarFiltros').on('click', () => {
            const fechaInicio = $('#FiltroFechaInicio').val();
            const fechaFin = $('#FiltroFechaFin').val();

            // Validar solo si ambas fechas tienen valor
            if (fechaInicio && fechaFin) {
                const inicio = new Date(fechaInicio);
                const fin = new Date(fechaFin);

                if (inicio > fin) {
                    AlertManager.mostrar('La fecha de inicio no puede ser mayor a la fecha de fin.', 'warning');
                    return;
                }
            }

            // Si pasa la validación, recargar la tabla
            if ($.fn.DataTable.isDataTable('#tablaMantenimientosRango')) {
                $('#tablaMantenimientosRango').DataTable().ajax.reload();
            } else {
                this.mantenimientoManager.llenarMantenimientosCorrectivosPorRango();
            }
        });

        // ✅ Arrow function
        // Buscar equipo al presionar Enter en el filtro de nombre
        $('#FiltroNombreEquipo').on('keypress', (e) => {
            if (e.which === 13) {
                e.preventDefault();
                $('#btnAplicarFiltros').click();
            }
        });

        $('#btnLimpiarFiltros').on('click', () => {
            $('#FiltroOrdenTrabajo').val('');
            $('#FiltroFechaInicio').val('');
            $('#FiltroFechaFin').val('');
            $('#FiltroClasificacion').val('');
            $('#FiltroNombreEquipo').val('');

            // Si pasa la validación, recargar la tabla
            if ($.fn.DataTable.isDataTable('#tablaMantenimientosRango')) {
                $('#tablaMantenimientosRango').DataTable().ajax.reload();
            } else {
                this.mantenimientoManager.llenarMantenimientosCorrectivosPorRango();
            }
        });

        // Actualiza min solo si cambió (evita reiniciar la edición del segmento)
        const setMin = (sel, valor) => {
            const el = $(sel)[0];
            if (!el) return;
            if ((el.getAttribute('min') || '') !== (valor || '')) {
                if (valor) el.setAttribute('min', valor);
                else el.removeAttribute('min');
            }
        };

        // Devuelve true si el rango es válido. Si no, marca el campo y (opcional) alerta.
        const validarRangoHoras = (mostrarAlerta = true) => {
            // Con el modal abierto el aviso debe verse dentro de la orden:
            // #alertContainer vive en la página y queda tapado por el modal.
            const contenedorAlerta = $('#modalOrdenMantenimiento').is(':visible')
                ? 'alertOrdenContainer'
                : 'alertContainer';

            const fallar = (sel, msg) => {
                $(sel).addClass('is-invalid');
                if (mostrarAlerta) AlertManager.mostrar(msg, 'warning', contenedorAlerta);
                return false;
            };

            $('#HoraInicioTrabajo, #HoraFin, #HoraCierreMan').removeClass('is-invalid');

            // Inputs incompletos (falta hora, minutos o a. m./p. m.)
            if ($('#HoraInicioTrabajo')[0]?.validity?.badInput)
                return fallar('#HoraInicioTrabajo', 'La hora de inicio está incompleta.');
            if ($('#HoraFin')[0]?.validity?.badInput)
                return fallar('#HoraFin', 'La hora de fin está incompleta.');
            if ($('#HoraCierreMan')[0]?.validity?.badInput)
                return fallar('#HoraCierreMan', 'La hora de cierre de la OT está incompleta.');

            const inicio = $('#HoraInicioTrabajo').val();
            const fin = $('#HoraFin').val();
            const cierre = $('#HoraCierreMan').val();
            const aperturaDia = $('#HoraInicioTrabajo').data('aperturaDia') || '';

            // La FECHA no puede ser anterior al día de apertura (la hora sí puede)
            if (aperturaDia && inicio && inicio.substring(0, 10) < aperturaDia)
                return fallar('#HoraInicioTrabajo', 'La fecha de inicio no puede ser anterior al día de apertura de la orden.');

            if (aperturaDia && fin && fin.substring(0, 10) < aperturaDia)
                return fallar('#HoraFin', 'La fecha de fin no puede ser anterior al día de apertura de la orden.');

            if (inicio && fin && new Date(fin) < new Date(inicio))
                return fallar('#HoraFin', 'La fecha y hora fin no puede ser menor a la de inicio.');

            // ✅ Cierre de la OT no puede ser menor a la hora fin del técnico
            if (fin && cierre && new Date(cierre) < new Date(fin))
                return fallar('#HoraCierreMan', 'La hora de cierre de la OT no puede ser menor a la hora fin.');

            return true;
        };

        // MIENTRAS ESCRIBE: cálculo silencioso, sin alertas ni limpiezas
        $('#HoraInicioTrabajo, #HoraFin').on('input', function () {
            $(this).removeClass('is-invalid');

            const inicio = $('#HoraInicioTrabajo').val();
            const fin = $('#HoraFin').val();
            const dInicio = new Date(inicio);
            const dFin = new Date(fin);

            const valido = inicio && fin &&
                !isNaN(dInicio.getTime()) && !isNaN(dFin.getTime()) &&
                dFin >= dInicio;

            $("#DuracionHrs").val(valido ? ((dFin - dInicio) / 3600000).toFixed(2) : '');
        });

        // AL SALIR DEL CAMPO: validaciones estrictas (sin limpiar el valor)
        $('#HoraInicioTrabajo, #HoraFin').on('blur', function () {
            if (!validarRangoHoras(true)) {
                $("#DuracionHrs").val('');
                return;
            }

            const inicio = $('#HoraInicioTrabajo').val();
            const fin = $('#HoraFin').val();

            // Ya salió del campo, es seguro actualizar el min del fin
            setMin('#HoraFin', inicio || `${$('#HoraInicioTrabajo').data('aperturaDia')}T00:00`);
            setMin('#HoraCierreMan', fin || inicio);

            $("#DuracionHrs").val(inicio && fin
                ? ((new Date(fin) - new Date(inicio)) / 3600000).toFixed(2)
                : '');
        });

        // HORA CIERRE OT: quita el rojo al escribir y valida al salir del campo
        $('#HoraCierreMan').on('input', function () {
            $(this).removeClass('is-invalid');
        });

        $('#HoraCierreMan').on('blur', function () {
            validarRangoHoras(true);
        });

        $("#FiltroArea")
            .off('change')
            .on('change', (e) => {

                let Area = $(e.currentTarget).val();

                EquiposUtil.llenarLineas(
                    this.datos_usuario[0].PLANTA,
                    Area,
                    1,
                    "FiltroLinea",
                    null
                );
            });


        // Lista de refacciones
        $(document).on('click', '.btn-list-refacciones', function () {
            const $btn = $(this);
            const ordenTrabajo = $btn.data('numeroorden');

            if (!ordenTrabajo) {
                alert('No se encontró el número de orden de trabajo.');
                return;
            }

            // Actualizar subtítulo del modal con el número de OT
            $('#refaccionesOTNumero').text(ordenTrabajo);

            // Mostrar estado de carga
            $('#bodyRefaccionesOT').html(`
            <tr>
                <td colspan="7" class="text-center text-muted py-4">
                    <i class="bi bi-hourglass-split me-1"></i>Cargando refacciones...
                </td>
            </tr>
        `);

            // Mostrar modal
            const modalElement = document.getElementById('modalRefaccionesOT');
            const modalRefacciones = new bootstrap.Modal(modalElement);
            modalRefacciones.show();

            // Obtener datos del método obtenerArticulosPorOT
            $.ajax({
                url: `/Almacen/GetArticulosPorOrdenTrabajo`,
                type: 'GET',
                data: { ordenTrabajo: ordenTrabajo },
                dataType: 'json',
                success: function (response) {
                    // 🔥 VERIFICAR TIPO DE USUARIO
                    const tipoUsuario = AppMantenimientos.datos_usuario[0].TIPOUSUARIO;
                    const esAdmin = tipoUsuario === "Administrador" || tipoUsuario === "AdminMtto" || tipoUsuario === "SupervisorMantenimiento";
                    const esTecnico = tipoUsuario === "TecnicoMtto";

                    if (response.Status === 'OK') {
                        let refacciones = JSON.parse(response.Data);

                        // 🔥 VERIFICAR SI HAY ALGÚN ELEMENTO CON ACEPTADA_MANTENIMIENTO ESTABLECIDO
                        const hayAceptacionMantenimiento = refacciones.some(item =>
                            item.ACEPTADA_MANTENIMIENTO !== "" && item.ACEPTADA_MANTENIMIENTO !== null
                        );

                        // ✅ NUEVO: Verificar si hay alguna solicitud que se pueda cerrar (Pendiente + ESTATUSOT == 3)
                        const hayCierrePendiente = refacciones.some(item =>
                            item.ESTATUS === 'Pendiente'
                        );

                        // 🔥 MOSTRAR/OCULTAR COLUMNA BASADO EN LOS DATOS
                        if (esAdmin || hayAceptacionMantenimiento || (esTecnico && hayCierrePendiente)) {
                            $('#tablaRefaccionesOT thead th:last-child').show();
                        } else {
                            $('#tablaRefaccionesOT thead th:last-child').hide();
                        }

                        let html = '';
                        refacciones.forEach(item => {

                            const surtida = parseFloat(item.CANTIDAD_SURTIDA) || 0;
                            const devuelta = parseFloat(item.CANTIDAD_DEVUELTA) || 0;
                            const consumida = parseFloat(item.CANTIDAD_CONSUMIDA) || 0;

                            const cantidadSolicitada = parseFloat(item.CANTIDAD) || 0;
                            const esParcialModal = item.ESTATUS === 'Atendida' && consumida > 0 && consumida < cantidadSolicitada;

                            let classBadge = 'bg-warning text-dark'; // Pendiente
                            let textoEstatus = item.ESTATUS || '';

                            if (item.ESTATUS === 'Atendida') {
                                if (esParcialModal) {
                                    classBadge = 'bg-orange text-dark';
                                    textoEstatus = 'Atendida Parcialmente';
                                } else {
                                    classBadge = 'bg-success text-white';
                                }
                            } else if (item.ESTATUS === 'Cerrada') {
                                classBadge = 'bg-danger text-white';
                                textoEstatus = 'Cerrada por el técnico';
                            } else if (item.ESTATUS === 'ELIMINADA') {
                                classBadge = 'bg-danger text-white';
                                textoEstatus = 'Eliminada por almacén';
                            } else if (item.ESTATUS === 'NO SURTIDO') {
                                classBadge = 'bg-danger text-white';
                                textoEstatus = 'No surtido por almacén';
                            }

                            // 🔥 Celda de cantidades surtidas/devueltas/consumidas
                            let cantidadHTML = '';

                            if (surtida === 0) {
                                cantidadHTML = `
                            <td class="text-center text-muted">
                                <small>—</small>
                            </td>`;
                            } else if (devuelta > 0) {
                                cantidadHTML = `
                            <td class="text-center">
                                <span class="d-block" title="Cantidad surtida por almacén">
                                    📦 ${surtida}+
                                </span>
                                <span class="d-block text-danger" title="Cantidad devuelta">
                                    ↩️ ${devuelta}-
                                </span>
                                <hr class="my-1"/>
                                <span class="d-block fw-bold" title="Consumo neto">
                                   ✅ ${consumida}
                                </span>
                            </td>`;
                            } else {
                                cantidadHTML = `
                            <td class="text-center">
                                <span title="Cantidad surtida / consumida">
                                    ✅ ${surtida}
                                </span>
                            </td>`;
                            }

                            // 🔥 Generar botón de acción
                            let accionesHTML = '';

                            // ✅ NUEVO: Botón para CERRAR solicitud - aplica tanto para ADMIN como para TÉCNICO
                            const puedeCerrarSolicitud = (esAdmin || esTecnico) && item.ESTATUS === 'Pendiente';

                            if (puedeCerrarSolicitud) {
                                accionesHTML = `
                                        <td class="text-center">
                                            <button class="btn btn-sm btn-danger btn-cerrar-solicitud" 
                                                    data-refaccion-id="${escapeHtml(item.ID_SOLICITUD || '')}"
                                                    data-orden-trabajo="${escapeHtml(item.ORDEN_TRABAJO)}"
                                                    data-id-orden-trabajo="${escapeHtml(item.ID_ORDENTRABAJOMC)}"
                                                    title="Cerrar esta solicitud">
                                                <i class="bi bi-x-circle me-1"></i>Cerrar Solicitud
                                            </button>
                                        </td>
                                    `;
                            }
                            else if (esAdmin) {
                                if (item.ESTATUS === 'Atendida' && (item.ACEPTADA_MANTENIMIENTO == "" || item.ACEPTADA_MANTENIMIENTO == null)) {
                                    accionesHTML = `
                                        <td class="text-center">
                                            <button class="btn btn-sm btn-ptm-primary btn-autorizar-refaccion" 
                                                    data-refaccion-id="${escapeHtml(item.ID_SOLICITUD || '')}"
                                                    data-orden-trabajo="${escapeHtml(ordenTrabajo)}"
                                                    title="Autorizar esta refacción">
                                                <i class="bi bi-check-circle me-1"></i>Autorizar
                                            </button>
                                        </td>
                                    `;
                                } else if (item.ACEPTADA_MANTENIMIENTO == "true") {
                                    accionesHTML = `
                                        <td class="text-center">
                                            <span class="badge btn-ptm-primary badge-custom">Aceptada por mantenimiento</span>
                                        </td>
                                    `;
                                } else if (item.ESTATUS === 'Atendida' && item.ACEPTADA_MANTENIMIENTO == "false") {
                                    accionesHTML = `
                                        <td class="text-center">
                                            <span class="badge bg-danger badge-custom">Rechazada por mantenimiento</span>
                                        </td>
                                    `;
                                } else {
                                    accionesHTML = `
                                        <td class="text-center">
                                            <button class="btn btn-sm btn-secondary" disabled title="Solo se pueden autorizar refacciones completadas">
                                                <i class="bi bi-lock me-1"></i>No disponible
                                            </button>
                                        </td>
                                    `;
                                }
                            }

                            // 🔥 PARA EL TÉCNICO - mostrar estado si existe ACEPTADA_MANTENIMIENTO (solo si NO se mostró el botón de cerrar)
                            if (!esAdmin && !puedeCerrarSolicitud && item.ACEPTADA_MANTENIMIENTO != "" && item.ACEPTADA_MANTENIMIENTO != null) {
                                let badgeClass = (item.ACEPTADA_MANTENIMIENTO == "true") ? "btn-ptm-primary badge-custom" : "bg-danger badge-custom";
                                let badgeText = (item.ACEPTADA_MANTENIMIENTO == "true") ? "Aceptada por mantenimiento" : "Rechazada por mantenimiento";
                                accionesHTML = `
                                <td class="text-center">
                                    <span class="badge ${badgeClass}">${badgeText}</span>
                                </td>`;
                            }

                            const tipoRef = (item.TIPO_REFACCION || 'IDONEO').toUpperCase();
                            const tipoBadge = tipoRef === 'ALTERNATIVO'
                                ? '<span class="badge bg-warning text-dark">Alternativo</span>'
                                : '<span class="badge bg-success">Idóneo</span>';

                            html += `
                            <tr>
                                <td>${escapeHtml(item.REFACCION_SOLICITADA || '')}</td>
                                <td>${escapeHtml(item.NOMBRE_ARTICULO || '')}</td>
                                <td class="text-center">${escapeHtml(item.CANTIDAD || 0)}</td>
                                <td class="text-center">${escapeHtml(item.NIVEL_URGENCIA || '')}</td>
                                <td class="text-center tipo-refaccion-col">${tipoBadge}</td>
                                <td class="text-center">
                                    <span class="badge ${classBadge}">${escapeHtml(textoEstatus)}</span>
                                </td>
                                ${cantidadHTML}
                                ${accionesHTML}
                            </tr>
                        `;
                        });

                        $('#bodyRefaccionesOT').html(html);

                    } else {
                        $('#bodyRefaccionesOT').html(`
                        <tr>
                            <td colspan="7" class="text-center text-muted py-4">
                                <i class="bi bi-info-circle me-1"></i>No hay refacciones registradas para esta orden.
                            </td>
                        </tr>
                    `);
                    }
                },
                error: function (xhr, status, error) {
                    console.error('Error al cargar refacciones:', error);
                    $('#bodyRefaccionesOT').html(`
                <tr>
                    <td colspan="7" class="text-center text-muted py-4">
                        <i class="bi bi-exclamation-triangle me-1"></i>Error al cargar las refacciones.
                    </td>
                </tr>
            `);
                }
            });
        });

        // 🔥 NUEVO: Evento para autorizar refacción (solo para admins)
        $(document).on('click', '.btn-autorizar-refaccion', function () {
            const $btn = $(this);
            const refaccionId = $btn.data('refaccion-id');
            const ordenTrabajo = $btn.data('orden-trabajo');

            // 🔥 VERIFICAR PERMISOS NUEVAMENTE
            const tipoUsuario = AppMantenimientos.datos_usuario[0].TIPOUSUARIO;
            const esAdmin = tipoUsuario === "Administrador" || tipoUsuario === "AdminMtto" || tipoUsuario === "SupervisorMantenimiento";

            if (!esAdmin) {
                AlertManager.mostrar('No tienes permisos para autorizar refacciones', 'warning');
                return;
            }

            if (!refaccionId || !ordenTrabajo) {
                AlertManager.mostrar('No se pudo obtener los datos de la refacción', 'warning');
                return;
            }

            let TipoUsuario = AppMantenimientos.datos_usuario[0].TIPOUSUARIO;
            // Mostrar confirmación con ReprogramacionConfirmManager (3 botones)
            ReprogramacionConfirmManager.mostrar({
                titulo: `¿Autorizar refacción?`,
                mensaje: `
                <div style="text-align:left; font-size:0.95rem; line-height:1.6;">
                    <div style="display:flex;gap:12px;flex-wrap:wrap;">
                        <div style="min-width:180px;"><i class="bi bi-clipboard-data me-2" style="color:#1195d0;"></i><strong>Orden de Trabajo:</strong> ${ordenTrabajo}</div>
                        <div style="min-width:180px;"><i class="bi bi-tools me-2" style="color:#1195d0;"></i><strong>ID Refacción:</strong> ${refaccionId}</div>
                    </div>
                    <hr style="margin:10px 0;">
                    <div style="font-size:0.85rem;color:#fff7d6;">
                        <strong>Importante:</strong> Al aceptar, se autorizará esta refacción para mantenimiento. Al rechazar, se marcará como no válida.
                    </div>
                </div>
                `,
                onSi: () => {
                    $btn.html('<span class="spinner-border spinner-border-sm me-2"></span>Autorizando...').prop('disabled', true);

                    $.ajax({
                        url: `/Almacen/AutorizarRefaccion`,
                        type: 'POST',
                        headers: {
                            contentType: 'application/x-www-form-urlencoded',
                            'X-Rol-Usuario': TipoUsuario
                        },
                        data: {
                            idSolicitud: refaccionId,
                            aceptadaMantenimiento: true
                        },
                        dataType: 'json',
                        success: function (response) {
                            if (response.Status === 'OK') {
                                AlertManager.mostrar(response.Message || 'Refacción autorizada correctamente', 'success');

                                // ✅ Cambiar texto del botón a estado de éxito
                                $btn.html('<i class="bi bi-check-circle-fill me-1"></i>Autorizada').addClass('btn-success').removeClass('btn-ptm-primary');

                                // ✅ El modal se queda abierto para poder autorizar las demás
                                // refacciones de la OT sin tener que volver a abrirlo.
                            } else {
                                AlertManager.mostrar(response.Message || 'Error al autorizar la refacción', 'warning');
                                $btn.html('<i class="bi bi-check-circle me-1"></i>Autorizar').prop('disabled', false);
                            }
                        },
                        error: function (xhr, status, error) {
                            AlertManager.mostrar('Error al conectar con el servidor', 'warning');
                            $btn.html('<i class="bi bi-check-circle me-1"></i>Autorizar').prop('disabled', false);
                        }
                    });
                },
                onNo: () => {
                    $btn.html('<span class="spinner-border spinner-border-sm me-2"></span>Rechazando...').prop('disabled', true);

                    $.ajax({
                        url: `/Almacen/AutorizarRefaccion`,
                        type: 'POST',
                        contentType: 'application/x-www-form-urlencoded',
                        data: {
                            idSolicitud: refaccionId,
                            aceptadaMantenimiento: false
                        },
                        dataType: 'json',
                        success: function (response) {
                            if (response.Status === 'OK') {
                                AlertManager.mostrar(response.Message || 'Refacción rechazada correctamente', 'success');

                                // ✅ Cambiar texto del botón a estado de rechazo
                                $btn.html('<i class="bi bi-x-circle-fill me-1"></i>Rechazada').addClass('btn-danger').removeClass('btn-ptm-primary');

                                // ✅ El modal se queda abierto para seguir con las demás refacciones
                            } else {
                                AlertManager.mostrar(response.Message || 'Error al rechazar la refacción', 'warning');
                                $btn.html('<i class="bi bi-check-circle me-1"></i>Autorizar').prop('disabled', false);
                            }
                        },
                        error: function (xhr, status, error) {
                            AlertManager.mostrar('Error al conectar con el servidor', 'warning');
                            $btn.html('<i class="bi bi-check-circle me-1"></i>Autorizar').prop('disabled', false);
                        }
                    });
                }
            });
        });

        // 🔥 NUEVO: Evento para CERRAR solicitud de refacción (solo admins, estatus 3)
        $(document).on('click', '.btn-cerrar-solicitud', function () {
            const $btn = $(this);
            const refaccionId = $btn.data('refaccion-id');
            const ordenTrabajo = $btn.data('orden-trabajo');
            const IdordenTrabajo = $btn.data('id-orden-trabajo');

            // Verificar permisos: admin O técnico
            const tipoUsuario = AppMantenimientos.datos_usuario[0].TIPOUSUARIO;
            const esAdmin = tipoUsuario === "Administrador" || tipoUsuario === "AdminMtto" || tipoUsuario === "SupervisorMantenimiento";
            const esTecnico = tipoUsuario === "TecnicoMtto";

            if (!esAdmin && !esTecnico) {
                AlertManager.mostrar('No tienes permisos para cerrar esta solicitud', 'warning');
                return;
            }

            if (!refaccionId) {
                AlertManager.mostrar('No se pudo obtener el ID de la solicitud', 'warning');
                return;
            }

            let TipoUsuario = AppMantenimientos.datos_usuario[0].TIPOUSUARIO;
            let Usuario = AppMantenimientos.datos_usuario[0].EMAIL;

            ReprogramacionConfirmManager.mostrar({
                titulo: `¿Cerrar solicitud de refacción?`,
                mensaje: `
            <div style="text-align:left; font-size:0.95rem; line-height:1.6;">
                <div style="display:flex;gap:12px;flex-wrap:wrap;">
                    <div style="min-width:180px;"><i class="bi bi-clipboard-data me-2" style="color:#1195d0;"></i><strong>Orden de Trabajo:</strong> ${ordenTrabajo}</div>
                    <div style="min-width:180px;"><i class="bi bi-tools me-2" style="color:#1195d0;"></i><strong>ID Solicitud:</strong> ${refaccionId}</div>
                </div>
                <hr style="margin:10px 0;">
                <div style="font-size:0.85rem;color:#fff7d6;">
                    <strong>Importante:</strong> Esta acción cerrará (cancelará) la solicitud de refacción de forma permanente.
                </div>
            </div>
        `,
                onSi: () => {
                    $btn.html('<span class="spinner-border spinner-border-sm me-2"></span>Cerrando...').prop('disabled', true);

                    $.ajax({
                        url: `/Almacen/ActualizarSolicitudRefaccion`,
                        type: 'POST',
                        headers: {
                            'X-Rol-Usuario': TipoUsuario
                        },
                        data: {
                            idSolicitud: refaccionId,
                            Usuario: Usuario,
                            IdOrdenTrabajo: IdordenTrabajo,
                            TipoMantenimiento: "Correctivo"
                        },
                        dataType: 'json',
                        success: function (response) {
                            if (response.Status === 'OK') {
                                AlertManager.mostrar(response.Message || 'Solicitud cerrada correctamente', 'success');

                                $btn.html('<i class="bi bi-check-circle-fill me-1"></i>Cerrada').addClass('btn-secondary').removeClass('btn-danger');

                                // ✅ El modal se queda abierto; solo se refresca el listado de fondo
                                setTimeout(() => {
                                    if ($.fn.DataTable.isDataTable('#tablaMantenimientosRango')) {
                                        $('#tablaMantenimientosRango').DataTable().ajax.reload(null, false);
                                    }
                                }, 2000);
                            } else {
                                AlertManager.mostrar(response.Message || 'Error al cerrar la solicitud', 'warning');
                                $btn.html('<i class="bi bi-x-circle me-1"></i>Cerrar Solicitud').prop('disabled', false);
                            }
                        },
                        error: function (xhr, status, error) {
                            AlertManager.mostrar('Error al conectar con el servidor', 'warning');
                            $btn.html('<i class="bi bi-x-circle me-1"></i>Cerrar Solicitud').prop('disabled', false);
                        }
                    });
                },
                onNo: () => {
                    // No hace nada
                }
            });
        });

        // EXPONER LA FUNCIÓN EN LA INSTANCIA
        this.validarRangoHoras = validarRangoHoras;
    }

    configurarEventosPDF() {
        $('#btnExportMantenimientoPDF').on('click', () => this.pdfManager.exportarOrdenMantenimiento());
    }

    configurarEventosTecnicos() {
        // ✅ Versión con suffix visual
        $('#Duracion').on('input', function (e) {
            let valor = $(this).val().replace(' Hrs', '').trim();

            // Remover todo excepto números y punto
            valor = valor.replace(/[^0-9.]/g, '');

            // Permitir solo un punto decimal
            const partes = valor.split('.');
            if (partes.length > 2) {
                valor = partes[0] + '.' + partes.slice(1).join('');
            }

            // Limitar a 2 decimales
            if (partes.length === 2 && partes[1].length > 2) {
                valor = partes[0] + '.' + partes[1].substring(0, 2);
            }

            $(this).val(valor);
        });
    }

    parametersBuscarTecnico(query, planta, posicionId, usuarioWeb, tipoUsuario) {

        if (query.length >= 2 && tipoUsuario === "TecnicoMtto") {
            this.gestionTecnicos.buscarTecnicos(query, planta, posicionId, usuarioWeb, tipoUsuario);
        } else {
            this.gestionTecnicos.ocultarSugerencias();
        }
    }

    configurarEventosImpresion() {
        $(document).on('click', '.btn-impresion-online', (e) => {
            const btn = $(e.currentTarget);
            this.printManager.prepararImpresionDirecta(btn);
        });
    }

    configurarEventosFirmas() {
        window.limpiarFirma = (tipo) => this.gestionFirmas.limpiarFirma(tipo);
        window.deshacerFirma = (tipo) => this.gestionFirmas.deshacerFirma(tipo);
    }

    // ========================================
    // SIGNALR MANAGER - MANTENIMIENTOS CORRECTIVOS
    // ========================================
    initHubMantenimientosCorrectivos() {
        const self = this;
        const hub = $.connection.mantenimientoHub;
        let reconnectDelay = 5000;
        let modalActualizacion = null;

        const miRol = self.datos_usuario[0].TIPOUSUARIO;

        // ── Todos reciben el aviso excepto quien hizo el cambio ──
        const debeRecibirAviso = (rolQueCambio) => miRol !== rolQueCambio;

        // ── Inicializar modal una sola vez ──
        const $modalEl = document.getElementById('actualizacionDatosModal');
        if ($modalEl) {
            modalActualizacion = new bootstrap.Modal($modalEl, { backdrop: 'static', keyboard: false });

            document.getElementById('btnConfirmarActualizacion')
                .addEventListener('click', function () {
                    modalActualizacion.hide();
                    // Cerrar todos los modales abiertos antes de mostrar el de actualización
                    document.querySelectorAll('.modal.show').forEach(function (modalAbierto) {
                        var instancia = bootstrap.Modal.getInstance(modalAbierto);
                        if (instancia) instancia.hide();
                    });
                    self._recargarTablaCorrectivos();
                });
        }

        // ========================================
        // 📡 EVENTO PRINCIPAL
        // ========================================
        hub.client.actualizarTablaMantenimientosCorrectivos = function (rolQueCambio) {
            console.warn("📡 Actualización recibida desde SignalR | Origen:", rolQueCambio || "desconocido");
            if (!debeRecibirAviso(rolQueCambio)) {
                console.info("🔕 Aviso ignorado — no corresponde a este rol:", miRol);
                return;
            }
            if ($modalEl && $modalEl.classList.contains('show')) return;
            if (self._isReloadingCorrectivos) return;

            modalActualizacion
                ? modalActualizacion.show()
                : self._recargarTablaCorrectivos();
        };

        // ========================================
        // 🚀 START HUB (con fallback controlado)
        // ========================================
        $.connection.hub.start({
            transport: ['webSockets', 'longPolling']
        }).done(function () {
            console.log("✅ SignalR conectado | Rol:", miRol);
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
            self._recargarTablaCorrectivos();
            reconnectDelay = 5000;
        });

        // ========================================
        // ❌ DISCONNECTED (retry exponencial)
        // ========================================
        $.connection.hub.disconnected(function () {
            console.error("❌ SignalR desconectado");
            setTimeout(function () {
                console.warn(`🔁 Reintentando conexión en ${reconnectDelay / 1000}s...`);
                $.connection.hub.start();
                reconnectDelay = Math.min(reconnectDelay * 2, 30000);
            }, reconnectDelay);
        });
    }

    // ========================================
    // 🔁 RECARGA CENTRALIZADA CORRECTIVOS
    // ========================================
    _recargarTablaCorrectivos() {
        $('.modal.show').modal('hide');

        if (this._isReloadingCorrectivos) return;

        this._isReloadingCorrectivos = true;

        if ($.fn.DataTable.isDataTable('#tablaMantenimientosRango')) {
            $('#tablaMantenimientosRango').DataTable().ajax.reload(() => {
                this._isReloadingCorrectivos = false;
            }, false);
        } else {
            this.mantenimientoManager.llenarMantenimientosCorrectivosPorRango(); // 🔥 ajusta al método real
            this._isReloadingCorrectivos = false;
        }
    }
}

// ========================================
// GESTOR DE MANTENIMIENTOS CORRECTIVOS
// ========================================
class MantenimientoManager {
    constructor(URLBase, URLBaseRutinas, gestionTecnicos, gestionFirmas, datos_usuario, appReferencia = null) {
        this.URLBase = URLBase;
        this.URLBaseRutinas = URLBaseRutinas;
        this.gestionTecnicos = gestionTecnicos;
        this.datos_usuario = datos_usuario;
        this.gestionFirmas = gestionFirmas;
        this.appReferencia = appReferencia;
        this.ID_EQUIPO = "";
        this.ID_SOLICITUD = "";
        this.TIPO_OPERACION = "";
        this.EstatusOrden = null;

        // 🔓 Corrección de datos por el administrador: solo aplica mientras
        // falte al menos una firma (ver configurarVistaAdministrador).
        this.correccionAdministrador = false;
    }

    inicializar() {
        this.inicializarTooltips();
        //Solo si es admin
        if (this.datos_usuario[0].TIPOUSUARIO == "AdminMtto" || this.datos_usuario[0].TIPOUSUARIO == "Administrador") {
            this.llenarMantenimientosCorrectivosPorRango();
        }

        EquiposUtil.llenarLineas(this.datos_usuario[0].PLANTA, "none", "FiltroLinea");
        EquiposUtil.llenarProcesos(this.datos_usuario[0].PLANTA,1, "none", "FiltroArea");

        console.log('✅ MantenimientoManager inicializado correctamente');
    }

    // Hora del tecnico: los SP la mandan en ISO (2026-11-12T06:40:00).
    // Si el tecnico aun no cierra, se muestra N/A.
    formatearHoraTecnico(valor) {
        if (!valor) return 'N/A';
        const texto = String(valor).trim();
        const m = texto.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
        if (m) return `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}`;
        return texto;
    }

    // Duracion del tecnico: usa DURACION_HRS; si viene vacia pero hay inicio y fin,
    // se calcula con esa ventana (casos donde la OT se corrigio y no se recalculó).
    calcularDuracionTecnico(row) {
        if (row && row.DuracionHrs) return row.DuracionHrs;
        if (!row || !row.HoraInicio || !row.HoraFin) return null;
        const inicio = new Date(row.HoraInicio);
        const fin = new Date(row.HoraFin);
        if (isNaN(inicio.getTime()) || isNaN(fin.getTime()) || fin < inicio) return null;
        return ((fin - inicio) / 3600000).toFixed(2);
    }

    // Tiempo muerto que aporta la OT a la bitacora: solo cuando hubo paro de linea
    // (maquina detenida = 1) y con la ventana del tecnico, igual que el COR-xx.
    // Devuelve numero (horas) o texto para que el Excel lo muestre tal cual.
    calcularTiempoMuerto(row) {
        if (!row || parseInt(row.MaquinaDetenida, 10) !== 1) return '—';
        const duracion = this.calcularDuracionTecnico(row);
        return duracion ? Number(duracion) : 'N/A';
    }

    // Scrap real capturado por el tecnico (SP lo manda como texto en SCRAP).
    // Se exporta como numero cuando es valido; vacio si la OT aun no lo captura.
    normalizarScrapParaExcel(valor) {
        if (valor === null || valor === undefined) return '';
        const texto = String(valor).trim();
        if (texto === '') return '';
        const numero = Number(texto.replace(/,/g, ''));
        return Number.isFinite(numero) ? numero : texto;
    }

    // ============================
    // EXPORTAR A EXCEL
    // ============================
    async exportarExcel() {
        const table = $('#tablaMantenimientosRango').DataTable();

        if (!table || table.rows({ search: 'applied' }).count() === 0) {
            AlertManager.mostrar('No hay datos para exportar', 'warning');
            return;
        }

        const $btn = $('#btnExportarExcel');
        const htmlOriginal = $btn.html();
        $btn.html('<span class="spinner-border spinner-border-sm me-2"></span>Exportando...').prop('disabled', true);

        try {
            const data = table.rows({ search: 'applied' }).data().toArray();
            const workbook = new ExcelJS.Workbook();
            const worksheet = workbook.addWorksheet('Correctivos', {
                pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
            });

            const columnas = [
                { header: '📋 Orden', width: 16 },
                { header: '⚙️ Equipo', width: 38 },
                { header: '🏭 Proceso', width: 16 },
                { header: '🔀 Línea', width: 18 },
                { header: '🏷️ Clasificación', width: 16 },
                { header: '📌 Estatus', width: 22 },
                { header: '📅 Fecha solicitud', width: 18 },
                { header: '⏱️ Hora inicio (técnico)', width: 20 },
                { header: '⏱️ Hora fin (técnico)', width: 20 },
                { header: '⏳ Duración técnico (h)', width: 14 },
                { header: '🚫 Paro de línea', width: 14 },
                { header: '🛑 Tiempo muerto (h)', width: 14 },
                { header: '♻️ Scrap real', width: 14 },
                { header: '✍️ Firma realizó', width: 13 },
                { header: '✍️ Firma supervisó', width: 14 },
                { header: '👤 Solicitante', width: 26 },
                { header: '📝 Actividad realizada', width: 50 },
                { header: '💬 Texto breve', width: 30 }
            ];

            // Indices calculados para no romper los badges si se agrega una columna.
            const colParo = columnas.findIndex(c => c.header.indexOf('Paro de línea') >= 0);
            const colTiempoMuerto = columnas.findIndex(c => c.header.indexOf('Tiempo muerto') >= 0);
            const colScrap = columnas.findIndex(c => c.header.indexOf('Scrap') >= 0);
            const colActividad = columnas.findIndex(c => c.header.indexOf('Actividad realizada') >= 0);
            const ultimaColumna = columnas.length;
            const letraUltimaColumna = String.fromCharCode(64 + ultimaColumna); // Q=17, R=18...

            worksheet.mergeCells(`A1:${letraUltimaColumna}1`);
            const title = worksheet.getCell('A1');
            title.value = '📊 REPORTE DE MANTENIMIENTOS CORRECTIVOS';
            title.font = { name: 'Segoe UI', size: 18, bold: true, color: { argb: 'FFFFFFFF' } };
            title.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0058A1' } };
            title.alignment = { vertical: 'middle', horizontal: 'center' };
            worksheet.getRow(1).height = 40;

            worksheet.mergeCells('A2:D2');
            const info1 = worksheet.getCell('A2');
            info1.value = `📅 Fecha de generación: ${new Date().toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' })}`;
            info1.font = { name: 'Segoe UI', size: 11, bold: true };
            info1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE3F2FD' } };
            info1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

            worksheet.mergeCells(`E2:${letraUltimaColumna}2`);
            const info2 = worksheet.getCell('E2');
            info2.value = `📈 Total de registros: ${data.length}`;
            info2.font = { name: 'Segoe UI', size: 11, bold: true };
            info2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8F5E9' } };
            info2.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };

            const headerRow = worksheet.getRow(4);
            columnas.forEach((col, i) => {
                const cell = headerRow.getCell(i + 1);
                cell.value = col.header;
                cell.font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
                cell.fill = {
                    type: 'gradient',
                    gradient: 'angle',
                    degree: 90,
                    stops: [
                        { position: 0, color: { argb: 'FF1976D2' } },
                        { position: 1, color: { argb: 'FF0058A1' } }
                    ]
                };
                cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
                if (i === colTiempoMuerto) {
                    cell.note = 'Tiempo muerto que la OT aporta a la bitácora: ventana del técnico (hora inicio → hora fin) y solo cuando la OT tiene paro de línea. Para contar en la bitácora y en las métricas necesita además las 2 firmas.';
                }
                cell.border = {
                    top: { style: 'medium', color: { argb: 'FF0058A1' } },
                    left: { style: 'thin', color: { argb: 'FFCCCCCC' } },
                    bottom: { style: 'medium', color: { argb: 'FF0058A1' } },
                    right: { style: 'thin', color: { argb: 'FFCCCCCC' } }
                };
                worksheet.getColumn(i + 1).width = col.width;
            });
            headerRow.height = 35;

            const textoEstatus = (row) => {
                if (!row.DescEstatusOrden) return 'Nueva';
                if (String(row.OrdenTrabajoFinalizada).toUpperCase() === 'NO' && String(row.EstatusOrden) === '4') {
                    return 'En proceso de firmas';
                }
                return row.DescEstatusOrden;
            };

            data.forEach((row, index) => {
                const excelRow = worksheet.getRow(5 + index);
                const bgColor = (index % 2 === 0) ? 'FFFFFFFF' : 'FFF5F5F5';
                const valores = [
                    row.NumeroOrden || '',
                    `${row.NombreEquipo || ''} ${row.NumeroDocPmCalidad || ''}`.trim(),
                    row.Area || '',
                    row.LineaProduccion || '',
                    row.Clasificacion || row.AreaTecnica || '',
                    textoEstatus(row),
                    row.FechaCreacion || '',
                    this.formatearHoraTecnico(row.HoraInicio),
                    this.formatearHoraTecnico(row.HoraFin),
                    this.calcularDuracionTecnico(row) || 'N/A',
                    parseInt(row.MaquinaDetenida, 10) === 1 ? 'Sí' : 'No',
                    this.calcularTiempoMuerto(row),
                    this.normalizarScrapParaExcel(row.Scrap),
                    row.FirmaRealizo ? 'Sí' : 'No',
                    row.FirmaSuperviso ? 'Sí' : 'No',
                    row.Solicitante || '',
                    row.TextoSecuencia || '',
                    row.TextoCorto || ''
                ];

                valores.forEach((value, colIndex) => {
                    const cell = excelRow.getCell(colIndex + 1);
                    cell.value = value;
                    cell.font = { name: 'Segoe UI', size: 9 };
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgColor } };
                    cell.alignment = {
                        vertical: 'middle',
                        horizontal: (colIndex === 1 || colIndex >= colActividad) ? 'left' : 'center',
                        wrapText: colIndex >= colActividad
                    };
                    cell.border = {
                        top: { style: 'thin', color: { argb: 'FFE0E0E0' } },
                        left: { style: 'thin', color: { argb: 'FFE0E0E0' } },
                        bottom: { style: 'thin', color: { argb: 'FFE0E0E0' } },
                        right: { style: 'thin', color: { argb: 'FFE0E0E0' } }
                    };

                    // Badge de "Paro de línea": rojo si detuvo la máquina, gris si no.
                    if (colIndex === colParo) {
                        const esParo = String(value).trim() === 'Sí';
                        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: esParo ? 'FFDC3545' : 'FF6C757D' } };
                        cell.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FFFFFFFF' } };
                        cell.alignment = { vertical: 'middle', horizontal: 'center' };
                    }

                    // Tiempo muerto: numero con 2 decimales cuando aplica el paro.
                    if (colIndex === colTiempoMuerto && typeof value === 'number' && isFinite(value)) {
                        cell.numFmt = '0.00';
                        cell.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FFAD4A00' } };
                    }

                    // Scrap real: numero con 2 decimales cuando viene capturado.
                    if (colIndex === colScrap) {
                        if (typeof value === 'number' && isFinite(value)) {
                            cell.numFmt = '0.00';
                        }
                        cell.alignment = { vertical: 'middle', horizontal: 'center' };
                    }
                });

                excelRow.height = 22;
            });

            // Fila de totales: solo suma lo que ya cuenta en la bitacora (paro + 2 firmas).
            const filaTotales = worksheet.getRow(5 + data.length);
            const cuentaEnBitacora = row => parseInt(row.MaquinaDetenida, 10) === 1
                && String(row.OrdenTrabajoFinalizada || '').trim().toUpperCase() === 'SI';
            const totalTiempoMuerto = data.reduce((acumulado, row) => {
                if (!cuentaEnBitacora(row)) return acumulado;
                const valor = this.calcularTiempoMuerto(row);
                return acumulado + (typeof valor === 'number' ? valor : 0);
            }, 0);
            const parosContados = data.filter(row => parseInt(row.MaquinaDetenida, 10) === 1).length;
            const parosConFirmas = data.filter(cuentaEnBitacora).length;

            filaTotales.getCell(1).value = `TOTAL: ${data.length} OT`;
            const celdaTotalTM = filaTotales.getCell(colTiempoMuerto + 1);
            celdaTotalTM.value = Number(totalTiempoMuerto.toFixed(2));
            celdaTotalTM.numFmt = '0.00';
            celdaTotalTM.note = `Suma solo las OT con paro de línea y las 2 firmas (${parosConFirmas} de ${parosContados} paros): es lo que cuenta en la bitácora y en las métricas.`;
            filaTotales.getCell(colParo + 1).value = `${parosContados} con paro`;

            for (let c = 1; c <= ultimaColumna; c++) {
                const cell = filaTotales.getCell(c);
                cell.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FF333333' } };
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF3E0' } };
                cell.alignment = { vertical: 'middle', horizontal: 'center' };
                cell.border = {
                    top: { style: 'medium', color: { argb: 'FFE8590C' } },
                    left: { style: 'thin', color: { argb: 'FFE0E0E0' } },
                    bottom: { style: 'medium', color: { argb: 'FFE8590C' } },
                    right: { style: 'thin', color: { argb: 'FFE0E0E0' } }
                };
            }
            filaTotales.getCell(1).alignment = { vertical: 'middle', horizontal: 'left' };
            filaTotales.height = 22;

            const lastRow = worksheet.getRow(6 + data.length);
            worksheet.mergeCells(`A${lastRow.number}:${letraUltimaColumna}${lastRow.number}`);
            const summary = worksheet.getCell(`A${lastRow.number}`);
            summary.value = `✅ Fin del reporte - ${data.length} registros exportados`;
            summary.font = { name: 'Segoe UI', size: 10, bold: true, italic: true, color: { argb: 'FF666666' } };
            summary.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0F0F0' } };
            summary.alignment = { horizontal: 'center' };

            const buffer = await workbook.xlsx.writeBuffer();
            const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Correctivos_${new Date().toISOString().slice(0, 10)}.xlsx`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error('Error al exportar correctivos:', error);
            AlertManager.mostrar('No fue posible generar el Excel. Intenta de nuevo.', 'danger');
        } finally {
            $btn.html(htmlOriginal).prop('disabled', false);
        }
    }

    llenarMantenimientosCorrectivosPorRango() {
        try {
            // ✅ Remover fila vacía si existe
            $('#filaVacia').remove();

            // Destruir DataTable si ya existe
            if ($.fn.DataTable.isDataTable('#tablaMantenimientosRango')) {
                $('#tablaMantenimientosRango').DataTable().destroy();
            }

            let FiltroEstatusOT = (this.datos_usuario[0].TIPOUSUARIO == "TecnicoMtto" ? "2,3,4" : null);
            //Obtencion de la posicion del empleado
            let posicionId = this.datos_usuario[0].POSICIONID || null;

            function calcularHeaderOffset() {
                if (window.innerWidth < 625) {
                    return 180;
                }
                if (window.innerWidth < 640) {
                    return 160;
                }
                if (window.innerWidth < 992) {
                    return 155;
                }
                if (window.innerWidth < 1155) {
                    return 125;
                } else if (window.innerWidth < 1400) {
                    return 120;
                } else {
                    return 113;
                }
            }

            const table = $('#tablaMantenimientosRango').DataTable({
                processing: false,
                serverSide: true,
                bDestroy: true,
                searching: false,
                autoWidth: false,
                colReorder: true,
                fixedHeader: {
                    header: true,
                    headerOffset: calcularHeaderOffset()
                },
                responsive: {
                    details: {
                        type: 'column',
                        target: 0,
                        renderer: function (api, rowIdx, columns) {
                            var hiddenColumns = columns.filter(function (col) {
                                return col.hidden;
                            });

                            if (hiddenColumns.length === 0) return false;

                            function normalizar(texto) {
                                return texto.toUpperCase()
                                    .normalize("NFD")
                                    .replace(/[\u0300-\u036f]/g, "")
                                    .trim();
                            }

                            function obtenerIcono(titulo) {
                                var tituloNorm = normalizar(titulo);

                                var iconos = {
                                    'TIPO MANTENIMIENTO': 'bi bi-gear-fill',
                                    'PROCESO': 'bi bi-diagram-2-fill',
                                    'LINEA': 'bi bi-diagram-3-fill',
                                    'EQUIPO': 'bi bi-tools',
                                    'SOLICITANTE': 'bi bi-person-fill',
                                    'NUMERO ORDEN': 'bi bi-file-earmark-text',
                                    'TEXTO BREVE': 'bi bi-card-text',
                                    'FECHA SOLICITUD MANTENIMIENTO': 'bi bi-calendar-plus',
                                    'HORA APERTURA': 'bi bi-clock',
                                    'HORA CIERRE': 'bi bi-clock-fill',
                                    'TIEMPO INVERTIDO (HRS)': 'bi bi-hourglass-split',
                                    'COMENTARIOS': 'bi bi-chat-left-text',
                                    'ESTATUS ORDEN': 'bi bi-flag-fill',
                                    'ACCIONES': 'bi bi-lightning-fill'
                                };

                                return iconos[tituloNorm] || 'bi bi-circle-fill';
                            }

                            var detallesHtml = '';

                            $.each(hiddenColumns, function (i, col) {
                                var title = col.title;
                                var valueContent = col.data || '<em class="text-muted">Sin información</em>';
                                var iconClass = obtenerIcono(title);

                                detallesHtml +=
                                    '<div class="row mb-3 py-2 border-bottom align-items-center">' +
                                    '  <div class="col-5">' +
                                    '    <i class="' + iconClass + ' me-2" style="font-size: 1.3rem; color: #0D6EFD;"></i>' +
                                    '    <strong>' + title + '</strong>' +
                                    '  </div>' +
                                    '  <div class="col-7">' +
                                    '    <span class="badge px-3 py-2" style="background-color: #F2F2F2; color: #333;">' + valueContent + '</span>' +
                                    '  </div>' +
                                    '</div>';
                            });

                            return '<div class="card shadow-sm mt-3">' +
                                '  <div class="card-header bg-light">' +
                                '    <h5 class="mb-0">' +
                                '      <i class="bi bi-clipboard-check me-2" style="color: #0D6EFD;"></i>' +
                                '      Información adicional del mantenimiento' +
                                '    </h5>' +
                                '  </div>' +
                                '  <div class="card-body">' +
                                detallesHtml +
                                '  </div>' +
                                '  <div class="card-footer bg-light text-muted">' +
                                '    <small>Última actualización: ' + new Date().toLocaleDateString() + '</small>' +
                                '  </div>' +
                                '</div>';
                        }
                    }
                },
                ajax: {
                    url: `/${this.URLBase}/GetMantenimientosCorrectivosPendientes`,
                    type: "POST",
                    dataType: "json",
                    beforeSend: function () {
                        GlobalUtil.mostrarLoader(true);
                    },
                    complete: function () {
                        GlobalUtil.mostrarLoader(false);
                    },
                    data: (d) => {
                        return $.extend({}, d, {
                            "FiltroFechaInicio": $("#FiltroFechaInicio").val() || null,
                            "FiltroFechaFin": $("#FiltroFechaFin").val() || null,
                            "FiltroArea": $("#FiltroArea").val() || null,
                            "FiltroLinea": $("#FiltroLinea").val() || null,
                            "FiltroOrdenTrabajo": $("#FiltroOrdenTrabajo").val() || null,
                            "FiltroClasificacion": $("#FiltroClasificacion").val() || null,
                            "FiltroNombreEquipo": $("#FiltroNombreEquipo").val() || null,
                            "FiltroPlanta": this.datos_usuario[0].PLANTA || null,
                            "FiltroEstatusOT": FiltroEstatusOT,
                            "FiltroPosicionId": posicionId
                        });
                    },
                    dataSrc: function (json) {
                        if (json.fechaInicio && json.fechaFin) {
                            if ($('#mesActual').length) {
                                $('#mesActual').text(`${json.fechaInicio} - ${json.fechaFin}`);
                            }
                        }
                        return json.data;
                    }
                },
                columns: [
                    // 🎯 Col 0: Control Responsive (+/-)
                    {
                        className: 'dtr-control',
                        orderable: false,
                        data: null,
                        defaultContent: '',
                        width: '50px'
                    },
                    // ✅ Col 1: Checkbox
                    {
                        data: null,
                        orderable: false,
                        className: "text-center",
                        render: (data, type, row) => {
                            if (!row.EstatusOrden || row.EstatusOrden === '') {
                                if (this.datos_usuario[0].TIPOUSUARIO == "AdminMtto" || this.datos_usuario[0].TIPOUSUARIO == "Administrador") {
                                    return '<input type="checkbox" class="row-checkbox">';
                                }
                            }
                            return '';
                        }
                    },
                    // ✅ Col 2: Acciones
                    {
                        data: null,
                        orderable: false,
                        className: "all text-center",
                        render: (data, type, row) => {

                            const dataAttrs = this.buildDataAttributes(row);

                            let refaccionbutton = "";
                            let caratulabutton = "";
                            let listRefBtn = '';

                            const tipoUsuario = this.datos_usuario[0].TIPOUSUARIO;
                            const esAdmin = tipoUsuario === "AdminMtto" || tipoUsuario === "Administrador";
                            const esTecnico = tipoUsuario === "TecnicoMtto";
                            const esSupProduccion = tipoUsuario === "Produccion" || tipoUsuario === "SupervisorProduccion";
                            const tieneRefacciones = data.TieneRefacciones;

                            const estatusOrden = row.EstatusOrden || '';
                            const ordenFinalizada = row.OrdenTrabajoFinalizada || '';


                            const btn = (color, cssClass, icon, tooltip, attrs = '') =>
                                `<button class="btn btn-sm ${color} ${cssClass}" data-bs-toggle="tooltip" title="${tooltip}" ${attrs}>
                                <i class="bi bi-${icon}"></i>
                            </button>`;

                            const btnDisabled = (color, icon, tooltip) =>
                                btn(color, 'disabled', icon, tooltip).replace('<button', '<button disabled');

                            if (estatusOrden && estatusOrden !== '') {

                                // ================= REFACCION =================
                                if (estatusOrden == 4 || ordenFinalizada === "SI" || esSupProduccion) {
                                    refaccionbutton = `
                            <button class="btn btn-sm btn-ptm-secondary" disabled
                                data-bs-toggle="tooltip" title="Solicitar Refacción">
                                <i class="bi bi-tools"></i>
                            </button>`;
                                } else {
                                    refaccionbutton = `
                            <button class="btn btn-sm btn-ptm-primary btn-solicitar-refaccion"
                                data-bs-toggle="tooltip"
                                title="Solicitar Refacción"
                                ${dataAttrs}>
                                <i class="bi bi-tools"></i>
                            </button>`;
                                }

                                // ================= CARATULA =================
                                caratulabutton = `
                            <button class="btn btn-sm btn-ptm-mid btn-caratula-online"
                                data-bs-toggle="tooltip"
                                title="Carátula(OT)"
                                ${dataAttrs}>
                                <i class="bi bi-eye"></i>
                            </button>`;

                                // ================= IMPRESION =================
                                let impresionbutton = "";

                                if (!esTecnico && !esSupProduccion) {
                                    if (estatusOrden == 4 || ordenFinalizada === "SI") {
                                        impresionbutton = `
                                <button class="btn btn-sm btn-ptm-secondary" disabled
                                    data-bs-toggle="tooltip" title="Impresión(OT)">
                                    <i class="bi bi-printer"></i>
                                </button>`;
                                    } else {
                                        impresionbutton = `
                                <button class="btn btn-sm btn-ptm-light btn-impresion-online"
                                    data-bs-toggle="tooltip"
                                    title="Impresión(OT)"
                                    ${dataAttrs}>
                                    <i class="bi bi-printer"></i>
                                </button>`;
                                    }
                                }

                                // 🔧 LISTADO DE REFACCIÓNES
                                if (tieneRefacciones === "SI") {
                                    listRefBtn = btn('btn-ptm-primary', 'btn-list-refacciones', 'bi bi-box-seam', 'Historial de Refacciones', dataAttrs);
                                } else {
                                    listRefBtn = btnDisabled('secondary', 'bi bi-box-seam', 'Historial de Refacciones');
                                }

                                return `${refaccionbutton}${caratulabutton}${impresionbutton}${listRefBtn}`;

                            } else {

                                // ================= SIN ESTATUS =================
                                caratulabutton = `
                        <button class="btn btn-sm btn-ptm-secondary" disabled
                            data-bs-toggle="tooltip" title="Carátula(OT)">
                            <i class="bi bi-eye"></i>
                        </button>`;

                                if (esAdmin) {
                                    refaccionbutton = '';
                                } else {
                                    refaccionbutton = `
                            <button class="btn btn-sm btn-ptm-secondary" disabled
                                data-bs-toggle="tooltip" title="Solicitar Refacción">
                                <i class="bi bi-tools"></i>
                            </button>`;
                                }

                                return `${refaccionbutton}${caratulabutton}`;
                            }
                        }
                    },
                    // ✅ Col 3: Número Orden
                    {
                        data: "NumeroOrden",
                        className: "text-center",
                        render: (data, type, row) => {
                            const esNueva = row.DescEstatusOrden === 'Liberado';
                            const punto = esNueva ? `<span class="punto-pulso"></span>` : '';
                            return `${punto}<span class="badge bg-primary badge-custom"><i class="bi bi-clipboard-data me-1"></i>${escapeHtml(data)}</span>`;
                        }
                    },
                    // ✅ Col 4: Equipo
                    {
                        data: null,
                        render: (data, type, row) => {
                            return `<i class="bi bi-gear-fill me-1 text-muted"></i>
                        ${escapeHtml(row.NombreEquipo || 'N/A')} ${escapeHtml(row.NumeroDocPmCalidad || '')}`;
                        }
                    },
                    // ✅ Col 5: Proceso (Área)
                    {
                        data: "Area",
                        render: (data) => `<i class="bi bi-diagram-3 me-1 text-muted"></i>${escapeHtml(data || 'N/A')}`
                    },
                    // ✅ Col 6: Línea
                    {
                        data: "LineaProduccion",
                        render: (data) => `<i class="bi bi-arrow-repeat me-1 text-muted"></i>${escapeHtml(data || 'N/A')}`
                    },
                    // ✅ Col 7: Estatus Orden
                    {
                        data: null,
                        className: "text-center",
                        render: (data, type, row) => {
                            if (!row.DescEstatusOrden) {
                                return `<span class="badge bg-info badge-custom">
                                <i class="bi bi-plus-lg me-1"></i>Nueva
                            </span>`;
                            }

                            let status = row.DescEstatusOrden;

                            if (row.OrdenTrabajoFinalizada === "NO" && row.EstatusOrden == 4) {
                                status = "En proceso de firmas";
                            }

                            let badgeClass = 'bg-secondary';
                            let badgeIcon = '';

                            switch (status) {
                                case 'Liberado':
                                    badgeClass = 'btn-ptm-primary';
                                    badgeIcon = '<i class="bi bi-check-circle me-1"></i>';
                                    break;
                                case 'En espera de refacción':
                                    badgeClass = 'bg-warning';
                                    badgeIcon = '<i class="bi bi-tools me-1"></i>';
                                    break;
                                case 'En proceso de firmas':
                                    badgeClass = 'bg-dark';
                                    badgeIcon = '<i class="bi bi-pen me-1"></i>';
                                    break;
                                case 'Cerrado':
                                    badgeClass = 'bg-primary';
                                    badgeIcon = '<i class="bi bi-lock me-1"></i>';
                                    break;
                                case 'Cancelado':
                                    badgeClass = 'bg-danger';
                                    badgeIcon = '<i class="bi bi-x-circle me-1"></i>';
                                    break;
                            }

                            return `<span class="badge ${badgeClass} badge-custom">
                            ${badgeIcon}${escapeHtml(status)}
                        </span>`;
                        }
                    },
                    // ✅ Paro de línea (Máquina detenida)
                    {
                        data: null,
                        className: "text-center",
                        render: (data, type, row) => {
                            const detenida = parseInt(row.MaquinaDetenida, 10) === 1;
                            return detenida
                                ? '<span class="badge badge-custom" style="background-color:#dc3545;color:#fff;"><i class="bi bi-pause-circle me-1"></i>Sí</span>'
                                : '<span class="badge badge-custom" style="background-color:#6c757d;color:#fff;"><i class="bi bi-check-circle me-1"></i>No</span>';
                        }
                    },
                    // ✅ Col 8: Fecha Solicitud Mantenimiento
                    {
                        data: "FechaCreacion",
                        className: "text-center",
                        render: (data) => `<i class="bi bi-calendar-event me-1 text-muted"></i>${escapeHtml(data || 'N/A')}`
                    },
                    // ✅ Col 9: Hora Inicio (tecnico; la del sistema queda en la caratula)
                    {
                        data: "HoraInicio",
                        className: "text-center",
                        render: (data) => `<i class="bi bi-clock me-1 text-muted"></i>${escapeHtml(this.formatearHoraTecnico(data))}`
                    },
                    // ✅ Col 10: Hora Fin (tecnico; la del sistema queda en la caratula)
                    {
                        data: "HoraFin",
                        className: "text-center",
                        render: (data) => `<i class="bi bi-clock-history me-1 text-muted"></i>${escapeHtml(this.formatearHoraTecnico(data))}`
                    },
                    // ✅ Col 11: Duracion del tecnico (Hrs)
                    {
                        data: "DuracionHrs",
                        className: "text-center",
                        render: (data, type, row) => {
                            const dur = this.calcularDuracionTecnico(row);
                            return dur
                                ? `<i class="bi bi-stopwatch me-1 text-muted"></i>${escapeHtml(dur)} HRS`
                                : '<span class="text-muted">N/A</span>';
                        }
                    },
                    // ✅ Col 12: Texto Breve
                    {
                        data: "TextoCorto",
                        className: "text-center",
                        render: (data) => `<i class="bi bi-card-text me-1 text-muted"></i>${escapeHtml(data || '')}`
                    },
                    // ✅ Col 13: Solicitante
                    {
                        data: "Solicitante",
                        className: "text-center",
                        render: (data) => `<i class="bi bi-person-circle me-1 text-muted"></i>${escapeHtml(data || '')}`
                    },
                    // ✅ Col 14: Comentarios / Actividad realizada
                    {
                        data: null,
                        render: (data, type, row) => {
                            const texto = (row.TextoSecuencia || '').toString().trim();
                            if (!texto) {
                                return '<span class="text-muted">—</span>';
                            }
                            const escapado = escapeHtml(texto);
                            const corto = escapado.length > 80 ? escapado.substring(0, 80) + '…' : escapado;
                            return `<span title="${escapado}"><i class="bi bi-chat-left-text me-1 text-muted"></i>${corto}</span>`;
                        }
                    },
                    // ✅ Col 15: Tipo Mantenimiento
                    {
                        data: "TipoMantenimiento",
                        className: "text-center",
                        render: (data, type, row) => {
                            let tipo_mantenimiento = (this.datos_usuario[0].PLANTA == "2") ? "Correctivo" : "Z10";
                            return `<span class="badge bg-danger badge-custom"><i class="bi bi-wrench-adjustable me-1"></i>${tipo_mantenimiento}</span>`;
                        }
                    }
                ],
                columnDefs: [
                    // Columnas no ordenables
                    { orderable: false, targets: [0, 1, 2, 7, 8, 10, 11, 12, 13, 14, 15] },

                    // Centrado de columnas
                    { className: "text-center", targets: [0, 1, 2, 3, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16] },

                    // 🎯 PRIORIDADES RESPONSIVE
                    { responsivePriority: 1, targets: 0 },  // Control +/-
                    { responsivePriority: 2, targets: 1 },  // Checkbox
                    { responsivePriority: 3, targets: 2 },  // Acciones
                    { responsivePriority: 4, targets: 3 },  // Número Orden
                    { responsivePriority: 5, targets: 4 },  // Equipo
                    { responsivePriority: 6, targets: 5 },  // Proceso
                    { responsivePriority: 7, targets: 6 },  // Línea
                    { responsivePriority: 8, targets: 7 },  // Estatus Orden
                    { responsivePriority: 9, targets: 8 },  // Paro de línea
                    { responsivePriority: 10, targets: 9 },  // Fecha Solicitud Mantenimiento
                    { responsivePriority: 11, targets: 10 }, // Hora Apertura
                    { responsivePriority: 12, targets: 11 }, // Hora Cierre
                    { responsivePriority: 13, targets: 12 }, // Tiempo Invertido
                    { responsivePriority: 14, targets: 13 }, // Texto Breve
                    { responsivePriority: 15, targets: 14 }, // Solicitante
                    { responsivePriority: 16, targets: 15 }, // Comentarios
                    { responsivePriority: 17, targets: 16 }, // Tipo Mantenimiento
                ],
                ordering: false,
                info: true,
                bPaginate: true,
                pageLength: 200,
                lengthMenu: [[10, 25, 50, 100, 200, 500, 1000], [10, 25, 50, 100, 200, 500, 1000]],
                language: {
                    lengthMenu: "Mostrar _MENU_ registros",
                    zeroRecords: "No se encontraron resultados",
                    info: "Registros del _START_ al _END_ de un total de _TOTAL_ registros",
                    infoEmpty: "Registros del 0 al 0 de un total de 0 registros",
                    infoFiltered: "(filtrado de un total de _MAX_ registros)",
                    sSearch: "Buscar:",
                    oPaginate: {
                        sFirst: "Primero",
                        sLast: "Último",
                        sNext: "Siguiente",
                        sPrevious: "Anterior"
                    },
                    emptyTable: "No hay datos disponibles en la tabla"
                },
                createdRow: function (row, data, dataIndex) {
                    $(row).attr('data-id-solicitud', data.IdSolicitud);
                    $(row).attr('data-id-equipo', data.IdEquipo);
                    $(row).attr('data-area', data.Area);
                    $(row).attr('data-linea', data.LineaProduccion);
                    $(row).attr('data-solicitante', data.Solicitante);

                    $(row).data('mantenimiento-completo', {
                        idSolicitud: data.IdSolicitud,
                        idEquipo: data.IdEquipo,
                        nombreEquipo: (data.NombreEquipo + ' ' + data.NumeroDocPmCalidad),
                        descripcionEquipo: data.DescripcionEquipo,
                        area: data.Area,
                        lineaProduccion: data.LineaProduccion,
                        tipoMantenimiento: data.TipoMantenimiento,
                        solicitante: data.Solicitante,
                        nominaSolicitante: data.NominaSolicitante,
                        claseMantenimiento: data.ClaseMantenimiento,
                        textoCorto: data.TextoCorto,
                        fechaCreacion: data.FechaCreacion
                    });

                    // ✅ Resaltar filas con estatus Liberado (nuevas)
                    if (data.DescEstatusOrden === 'Liberado') {
                        $(row).addClass('fila-liberado');
                    }
                },
                drawCallback: function () {

                    table.columns.adjust();

                    // 🔥 Corregir ancho del empty table
                    const api = this.api();

                    if (api.data().count() === 0) {

                        const totalColumnas = api.columns().visible().reduce((a, b) => a + (b ? 1 : 0), 0);

                        $('#tablaMantenimientosRango tbody td.dt-empty')
                            .attr('colspan', totalColumnas)
                            .css({
                                'text-align': 'center',
                                'width': '100%'
                            });
                    }
                }
            });

            // ✅ Ajustar cuando cambia el tamaño de ventana
            $(window).on('resize', function () {
                if ($.fn.DataTable.isDataTable('#tablaMantenimientosRango')) {
                    const nuevoOffset = calcularHeaderOffset();
                    $('#tablaMantenimientosRango').DataTable().fixedHeader.headerOffset(nuevoOffset);
                    $('#tablaMantenimientosRango').DataTable().fixedHeader.adjust();
                }
            });

            return table;

        } catch (error) {
            AlertManager.mostrar('No es posible mostrar los mantenimientos: ' + error, 'warning');
            console.error('Error en llenarMantenimientosCorrectivosPorRango:', error);
        }
    }

    buildDataAttributes(row) {

        const map = {
            idsolicitud: row.IdSolicitud,
            idequipo: row.IdEquipo,
            planta: row.Planta,
            numerodocpmcalidad: row.NumeroDocPmCalidad,
            nombreequipo: row.NombreEquipo,
            descripcionequipo: row.DescripcionEquipo,
            idarea: row.Idarea,
            area: row.Area,
            areaTecnica: row.AreaTecnica,
            idlineaproduccion: row.IdLineaProduccion,
            lineaproduccion: row.LineaProduccion,
            centrocostos: row.CentroCostos,
            tipomantenimiento: row.TipoMantenimiento,
            solicitante: row.Solicitante,
            nominasolicitante: row.NominaSolicitante,
            clasemantenimiento: row.ClaseMantenimiento,
            textocorto: row.TextoCorto,
            scrap: row.Scrap,
            horacierreman: row.HoraCierreMan,
            fechacreacion: row.FechaCreacion,
            numeroorden: row.NumeroOrden,
            horaapertura: row.HoraApertura,
            horacierre: row.HoraCierre,

            // 🔥 NUEVOS
            horainicio: row.HoraInicio,
            horafin: row.HoraFin,
            horainiciotime: row.HoraInicioTime,
            horafintime: row.HoraFinTime,
            textosecuencia: row.TextoSecuencia,
            duracionhrs: row.DuracionHrs,

            estatusorden: row.EstatusOrden,
            descestatusorden: row.DescEstatusOrden,
            ordenfinalizada: row.OrdenTrabajoFinalizada,
            idmantenimiento: row.IdMantenimiento,
            token: row.TOKEN,

            firmarealizo: row.FirmaRealizo,
            nombrerealizo: row.NombreRealizo,
            firmasuperviso: row.FirmaSuperviso,
            nombresuperviso: row.NombreSuperviso,
            firmamantenimiento: row.FirmaMantenimiento,
            nombremantenimiento: row.NombreMantenimiento,
            MaquinaDetenida: row.MaquinaDetenida
        };

        return Object.entries(map)
            .map(([key, value]) => `data-${key}="${escapeHtml(value)}"`)
            .join(' ');
    }

    // ============================
    // AGREGAR MANTENIMIENTO
    // ============================
    abrirModalAgregar(e) {
        e.preventDefault();
        $('#agregarMantenimientoModal').modal('show');
    }

    // ============================
    // FILTROSconfigurarEventosFiltrosMantenimientos
    // ============================
    aplicarFiltros() {
        AlertManager.mostrar('Funcionalidad de filtro será implementada próximamente', 'info');
    }

    seleccionarTodos(e) {
        $('.row-checkbox').prop('checked', $(e.target).prop('checked'));
    }

    // ============================
    // REFACCIONES
    // ============================
    abrirModalRefaccion(btn) {

        const data = this.getDataFromButtonMC(btn);

        // Reset del formulario
        $("#formSolicitarRefaccion")[0].reset();
        ValidationManager.limpiarValidacion('#formSolicitarRefaccion');

        // ===== LLENAR EL MODAL =====

        // Número de Orden
        $('#ROT').val(data.numeroOrden || '');

        // Equipo
        $('#REquipo').val((data.nombreEquipo || '') + ' ' + (data.numeroDocPmCalidad || ''));

        // Línea
        $('#RLinea').val(data.lineaProduccion || '');

        // Fecha del Mantenimiento
        if (data.horaApertura) {
            const [fechaParte] = data.horaApertura.split(' ');
            $('#RFechaMantenimiento').val(fechaParte || '');
        } else if (data.fechaCreacion) {
            $('#RFechaMantenimiento').val(data.fechaCreacion);
        }

        // Limpiar artículos
        this.appReferencia.gestionArticulosMC.limpiar();

        // Guardar IDs
        this.ID_MANTENIMIENTO = data.idMantenimiento;
        this.ID_SOLICITUD = data.idSolicitud;
        this.ID_EQUIPO = data.idEquipo;

        // Mostrar modal
        $('#solicitarRefaccionModal').modal('show');
    }

    enviarSolicitudRefaccion(e) {
        e.preventDefault();

        // ✅ Validar que haya artículos en la tabla
        const articulos = this.appReferencia ? this.appReferencia.gestionArticulosMC.obtenerArticulos() : [];
        if (articulos.length === 0) {
            AlertManager.mostrar('Agregue al menos un artículo a la solicitud.', 'warning', 'alertRefaccionContainer');
            return;
        }

        // ✅ NUEVA: Obtener cantidades actuales de la tabla (editadas por el usuario)
        const articulosActualizados = articulos.map((art, index) => {
            const cantidadInput = $(`.cantidad-articulo[data-index="${index}"]`);
            const cantidadActual = cantidadInput.length > 0 ? parseInt(cantidadInput.val()) : art.Cantidad;
            return {
                ...art,
                Cantidad: cantidadActual
            };
        });

        // ✅ NUEVA VALIDACIÓN: Verificar que todas las cantidades sean mayores a 0 y no negativas
        const articulosInvalidos = articulosActualizados.filter(art => {
            const cantidad = parseFloat(art.Cantidad);
            return !art.Cantidad || cantidad <= 0 || cantidad < 0;
        });

        if (articulosInvalidos.length > 0) {
            AlertManager.mostrar('Todos los artículos deben tener una cantidad válida mayor a 0. No se permiten valores negativos o cero.', 'warning', 'alertRefaccionContainer');
            return;
        }

        // Validar formulario
        if (!ValidationManager.validarFormulario('#formSolicitarRefaccion')) {
            AlertManager.mostrar('Por favor, complete correctamente todos los campos', 'warning', 'alertRefaccionContainer');
            return false;
        }

        // ✅ Recopilar los datos con múltiples artículos (USANDO LAS CANTIDADES ACTUALIZADAS)
        const datos = {
            Articulos: articulosActualizados.map(art => ({
                RefaccionSolicitada: art.CodigoArticulo,
                Cantidad: art.Cantidad,
                OrdenTrabajo: $('#ROT').val(),
                IdEquipo: this.ID_EQUIPO,
                IdSolicitud: parseInt(this.ID_SOLICITUD),
                IdMantenimiento: parseInt(this.ID_MANTENIMIENTO),
                Estatus: 3,
                NivelUrgencia: $('#RurgenciaRefaccion').val(),
                DescripcionNecesidad: $('#RdescripcionNecesidad').val(),
                UsuarioSolicita: this.datos_usuario[0].EMAIL,
                Planta: this.datos_usuario[0].PLANTA,
                TipoRefaccion: art.TipoRefaccion || 'IDONEO'
            })),
            OrdenTrabajo: $('#ROT').val(),
            IdEquipo: this.ID_EQUIPO,
            IdSolicitud: parseInt(this.ID_SOLICITUD),
            IdMantenimiento: parseInt(this.ID_MANTENIMIENTO),
            Estatus: 3,
            NivelUrgencia: $('#RurgenciaRefaccion').val(),
            DescripcionNecesidad: $('#RdescripcionNecesidad').val(),
            UsuarioSolicita: this.datos_usuario[0].EMAIL,
            Planta: this.datos_usuario[0].PLANTA
        };

        $("#btnSolicitarRefaccion").html('<span class="spinner-border spinner-border-sm me-2"></span>Guardando...');
        $("#btnSolicitarRefaccion").prop("disabled", true);

        let TipoUsuario = this.datos_usuario[0].TIPOUSUARIO;

        $.ajax({
            url: `/${this.URLBase}/InsertarSolicitudRefaccion`,
            type: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Rol-Usuario': TipoUsuario  // 👈 esto
            },
            contentType: 'application/json; charset=utf-8',
            data: JSON.stringify(datos),
            dataType: 'json',
            success: (response) => {
                if (response.Status === 'SI') {
                    $("#btnSolicitarRefaccion").html('<i class="bi bi-check-circle-fill me-2 text-white"></i>Solicitud generada correctamente');
                    $("#btnSolicitarRefaccion").prop("disabled", false);

                    AlertManager.mostrar('Solicitud generada correctamente', 'info', "alertRefaccionContainer");

                    // Limpiar formulario y tabla
                    $("#formSolicitarRefaccion")[0].reset();
                    $("#formSolicitarRefaccion").removeClass("was-validated");

                    // ✅ Limpiar tabla de artículos
                    if (this.appReferencia) {
                        this.appReferencia.gestionArticulosMC.limpiar();
                    }

                    // 🔥 RECARGAR LA TABLA DATATABLE
                    $('#tablaMantenimientosRango').DataTable().ajax.reload(null, false);

                    setTimeout(function () {
                        $("#btnSolicitarRefaccion").html('<i class="bi bi-save me-1"></i>Guardar');
                        $("#solicitarRefaccionModal").modal('hide');
                    }, 3000);


                } else {
                    $("#btnSolicitarRefaccion").html('<i class="bi bi-save me-1"></i>Guardar');
                    $("#btnSolicitarRefaccion").prop("disabled", false);
                    AlertManager.mostrar(response.Message || 'Error al realizar la solicitud de refacción', 'warning', "alertRefaccionContainer");
                }
            },
            error: (xhr, status, error) => {
                $("#btnSolicitarRefaccion").html('<i class="bi bi-save me-1"></i>Guardar');
                $("#btnSolicitarRefaccion").prop("disabled", false);
                AlertManager.mostrar('Error al conectar con el servidor', 'warning', "alertRefaccionContainer");
            }
        });
    }

    // ============================
    // GENERAR ÓRDENES
    // ============================
    generarOrdenes() {
        try {
            const checkboxes = $('#tablaMantenimientosRango .row-checkbox:checked');
            if (checkboxes.length === 0) {
                AlertManager.mostrar('Debe seleccionar al menos una fila para generar las órdenes de trabajo.', 'warning');
                return;
            }
            let Usuario = this.datos_usuario[0].EMAIL;
            // Obtener array de objetos con ID, Nombre y Fechas del Periodo
            const equiposSeleccionados = checkboxes.map(function () {
                const fila = $(this).closest('tr');
                const datosCompletos = fila.data('mantenimiento-completo');
                return {
                    IdSolicitud: datosCompletos.idSolicitud,
                    NombreEquipo: datosCompletos.nombreEquipo,
                    Usuario: Usuario         // ✅ NUEVO
                };
            }).get();

            $.ajax({
                url: `/${this.URLBase}/InsertarMC`,
                type: 'POST',
                contentType: 'application/json; charset=utf-8',
                data: JSON.stringify(equiposSeleccionados),
                dataType: 'json',
                beforeSend: function () {
                    GlobalUtil.mostrarLoader(true);
                },
                success: (response) => {
                    if (response.Status === 'SI') {
                        $('#tablaMantenimientosRango').DataTable().ajax.reload(null, false);
                        AlertManager.mostrar(response.Message, 'success');
                    } else {
                        AlertManager.mostrar(response.Message || 'Error al generar las ordenes de trabajo', 'warning');
                    }
                    GlobalUtil.mostrarLoader(false);
                },
                error: (xhr, status, error) => {
                    AlertManager.mostrar('Error al conectar con el servidor,intente de nuevo más tarde', 'warning', "alertEquipoContainer");
                    GlobalUtil.mostrarLoader(false);
                }
            });
        }
        catch (error) {
            AlertManager.mostrar('No es posible generar las ordenes de trabajo: ' + error, 'warning');
        }
    }

    // ============================
    // ORDENES TRABAJO
    // ============================
    abrirModalCaratulaOnline(btn) {
        try {
            // ========================================
            // 1️ MODAL
            // ========================================
            $('#modalOrdenMantenimiento').modal('show');

            // ========================================
            // 2️ DATA
            // ========================================
            const data = this.getDataFromButtonMC(btn);

            if (!btn || !btn.data()) {
                console.error("❌ Botón inválido o sin data");
                AlertManager.mostrar("No se pudo obtener información de la orden, intente de nuevo más tarde.", "warning");
                return;
            }

            // 🔥 Tipo operación
            this.TIPO_OPERACION = (data.estatusOrden == "4" ? "U" : "I");
            this.EstatusOrden = data.estatusOrden; //GUARDAR EL ESTATUS ACTUAL DE LA ORDEN
            // 🔥 Estado de "Máquina detenida" leído de la OT (se conserva al guardar
            // cuando la orden ya está en estatus 4, para no pisarlo con NULL).
            this.MaquinaDetenidaActual = (parseInt(data.MaquinaDetenida, 10) === 1) ? 1 : 0;
            // 🔥 Mantener sincronizado el switch con el input oculto / tiempos
            this._bindToggleMaquinaDetenida();
            // Token de version para detectar edicion concurrente
            this.TOKEN_OT = data.TOKEN || null;
            // ========================================
            // 3️ RESET
            // ========================================
            $("#formOrdenMantenimiento")[0].reset();
            ValidationManager.limpiarValidacion('#formOrdenMantenimiento');

            $("#btnGuardarOT").prop("disabled", false);
            $("#btnGuardarOT").removeClass("btn_disabled");

            // 🔓 Se recalcula al configurar la vista según el rol
            this.correccionAdministrador = false;

            this.gestionFirmas.limpiarTodasLasFirmas();
            this.gestionTecnicos.tecnicosAsignados = [];

            $("#listaTecnicosAsignados").empty().append(`<div style="font-size:0.85rem; color:var(--modal-text-muted);">
                                            <i class="bi bi-info-circle me-2"></i>No hay técnicos asignados
                                        </div>`);

            // ========================================
            // 4️ DATOS GENERALES
            // ========================================
            $('#NumeroOrden').val(data.numeroOrden || '');
            $('#Solicitante').val(data.solicitante || '');
            $('#NominaSolicitante').val(data.nominaSolicitante || '');
            $('#ClaseMantenimiento').val(data.claseMantenimiento || 'Z10');
            $('#NombreEquipo').val(data.nombreEquipo || '');
            $('#DescEquipo').val(data.descripcionEquipo || '');
            $('#TextoCorto').val(data.textoCorto || '');
            // ✅ Estado derivado, igual que el listado: una OT en estatus 4 cuyas
            //    firmas no están completas (OrdenTrabajoFinalizada = 'NO') se
            //    muestra como "En proceso de firmas (falta supervisor)" y no como
            //    "Cerrado", que sugería que ya no se podía corregir.
            let estatusOrdenMostrar = data.descEstatusOrden || '';
            if (String(data.estatusOrden) === '4' && String(data.ordenTrabajoFinalizada).toUpperCase() === 'NO') {
                estatusOrdenMostrar = 'En proceso de firmas (falta supervisor)';
            }
            $("#EstatusOrden").val(estatusOrdenMostrar);

            // Convierte "dd/MM/yyyy HH:mm[:ss]" o ISO -> "yyyy-MM-ddTHH:mm"
            const aDateTimeLocal = (texto) => {
                if (!texto) return '';
                texto = String(texto).trim();

                if (/^\d{4}-\d{2}-\d{2}/.test(texto))
                    return texto.replace(' ', 'T').substring(0, 16);

                if (!texto.includes(' ')) return '';
                const [fechaParte, horaParte] = texto.split(' ');
                const [dia, mes, anio] = fechaParte.split('/');
                const [hh, mm] = (horaParte || '').split(':');
                if (!dia || !mes || !anio || !hh || !mm) return '';
                return `${anio}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}T${hh.padStart(2, '0')}:${mm.substring(0, 2)}`;
            };

            // ========================================
            // 5️ FECHA/HORA APERTURA + LÍMITE POR DÍA
            // ========================================
            const aperturaLocal = aDateTimeLocal(data.horaApertura);          // yyyy-MM-ddTHH:mm
            const aperturaDia = aperturaLocal ? aperturaLocal.substring(0, 10) : '';

            $("#FechaInicioExtrema").val(aperturaLocal);

            $('#HoraInicioTrabajo, #HoraFin, #HoraCierreMan').removeAttr('min').removeClass('is-invalid');
            $('#HoraInicioTrabajo').data('aperturaDia', aperturaDia);

            if (aperturaDia) {
                // Mismo día de apertura desde las 00:00: la hora es libre, el día no
                $('#HoraInicioTrabajo').attr('min', `${aperturaDia}T00:00`);
                $('#HoraFin').attr('min', `${aperturaDia}T00:00`);
            }

            // Sugerencia por defecto = apertura (el técnico la puede cambiar)
            $('#HoraInicioTrabajo').val(aperturaLocal).attr('readonly', false);
            $('#HoraFin').val('');

            // ========================================
            // 5️ FECHA/HORA CIERRE
            // ========================================
            if (data.horaCierre) {
                $("#FechaFinExtrema").val(aDateTimeLocal(data.horaCierre)); // 🆕
            }

            $("#Scrap").val(data.scrap);
            $("#HoraCierreMan").val(data.horaCierreMan);

            // ========================================
            // 6️ UBICACIÓN / DATOS TÉCNICOS
            // ========================================
            $("#UbicacionTecnica").val(data.area ? `AREA ${data.area}` : '');
            $("#CentroCostos").val(data.centroCostos || '');
            $("#NumDocPmCalidad").val(data.numeroDocPmCalidad || '');
            $("#Linea").val(data.lineaProduccion || '');
            $("#DescripcionEquipo").val(data.descripcionEquipo || '');
            $("#NumeroEquipo").val(data.numeroDocPmCalidad || '');

            const tipoMtto = (this.datos_usuario[0].PLANTA == "2") ? "CORRECTIVO" : "Z10";
            $("#TipoMantenimiento").val(tipoMtto);

            const codigo_mantenimiento = (this.datos_usuario[0].PLANTA == "1" ? "PL1" : "PL2") + "-CMT" + data.area + "01-L01-F01";
            $("#CodigoMantenimiento").val(codigo_mantenimiento);

            $("#GrupoPlaneacion").val(this.datos_usuario[0].PLANTA + "_" + data.area);
            $("#fechaImpresion").text(DateUtils.obtenerFechaHora());

            // ========================================
            // 7️ REGISTRO DE TRABAJO
            // ========================================
            // Si ya hay datos guardados (borrador), sobrescriben la sugerencia de apertura
            if (data.horaInicio) $("#HoraInicioTrabajo").val(aDateTimeLocal(data.horaInicio));
            if (data.horaFin) $("#HoraFin").val(aDateTimeLocal(data.horaFin));

            $("#HoraInicioTrabajo").attr("readonly", false);
            $("#HoraFin").attr("readonly", false);

            $("#TextoSecuencia").val(data.textoSecuencia || '').attr("readonly", false);
            $("#DuracionHrs").val(data.duracionHrs || '');

            // ========================================
            // 8️ IDS
            // ========================================
            this.ID_SOLICITUD = data.idSolicitud;
            this.ID_EQUIPO = data.idEquipo;
            this.ID_MANTENIMIENTO = data.idMantenimiento;

            // ========================================
            // 10️ CONFIGURACIÓN POR ROL
            // ========================================
            const tipoUsuario = this.datos_usuario[0].TIPOUSUARIO || "";

            switch (tipoUsuario) {

                // ============================
                // 🔧 TÉCNICO
                // ============================
                case "TecnicoMtto":

                    if (typeof this.configurarVistaTecnico === "function") {
                        this.configurarVistaTecnico(data.MaquinaDetenida,
                            data.horaApertura,
                            data.horaCierreMan,
                            data.horaInicio,
                            data.horaFin,
                            data.estatusOrden,
                            data.firmaRealizo);
                    } else {
                        console.error("❌ configurarVistaTecnico no definido");
                    }
                    break;


                // ============================
                // 🏭 PRODUCCIÓN
                // ============================
                case "Produccion":
                case "SupervisorProduccion":

                    if (typeof this.configurarVistaProduccion === "function") {
                        this.configurarVistaProduccion(
                            data.MaquinaDetenida,
                            data.estatusOrden,
                            data.firmaRealizo,
                            data.firmaSuperviso,
                            data.firmaMantenimiento,
                            data.horaApertura,
                            data.horaCierreMan,
                            data.horaInicio,
                            data.horaFin
                        );
                    } else {
                        console.error("❌ configurarVistaProduccion no definido");
                    }
                    break;


                // ============================
                // 👨‍💼 ADMIN / ADMIN MTTO
                // ============================
                case "AdminMtto":
                case "Administrador":

                    if (typeof this.configurarVistaAdministrador === "function") {
                        this.configurarVistaAdministrador(
                            data.MaquinaDetenida,
                            data.estatusOrden,
                            data.firmaRealizo,
                            data.firmaMantenimiento,
                            data.firmaSuperviso,
                            data.horaApertura,
                            data.horaCierreMan,
                            data.horaInicio,
                            data.horaFin
                        );
                    } else {
                        console.error("❌ configurarVistaAdministrador no definido");
                    }

                    break;


                // ============================
                // 🧠 FALLBACK (CRÍTICO)
                // ============================
                default:

                    console.warn("⚠️ Tipo de usuario no reconocido:", tipoUsuario);

                    if (typeof this.configurarVistaAdministrador === "function") {
                        this.configurarVistaAdministrador(
                            data.MaquinaDetenida,
                            data.estatusOrden,
                            data.firmaRealizo,
                            data.firmaMantenimiento,
                            data.firmaSuperviso,
                            data.horaApertura,
                            data.horaCierreMan,
                            data.horaInicio,
                            data.horaFin
                        );
                    }

                    break;
            }

            // ========================================
            // 🔥 1️1 FIRMAS
            // ========================================
            this.gestionFirmas.queueFirma('realizo', data.firmaRealizo, data.nombreRealizo, (data.estatusOrden == 2 ? false : true));
            this.gestionFirmas.queueFirma('superviso', data.firmaSuperviso, data.nombreSuperviso);
            this.gestionFirmas.queueFirma('mantenimiento', data.firmaMantenimiento, data.nombreMantenimiento);

            // ========================================
            // 🔥 1️2 TÉCNICOS
            // ========================================
            this.cargarTecnicos(data.numeroOrden, "MC");

        } catch (error) {
            console.error("❌ Error en abrirModalCaratulaOnline:", error);
            AlertManager.mostrar("Error al abrir la orden, intente de nuevo más tarde.", "danger");
        }
    }

    cargarFirmasExistentes(firmas) {

        this.gestionFirmas._cargarFirmaFromDB('realizo', firmas.firmaRealizo, firmas.nombreRealizo);
        this.gestionFirmas._cargarFirmaFromDB('superviso', firmas.firmaSuperviso, firmas.nombreSuperviso);
        this.gestionFirmas._cargarFirmaFromDB('mantenimiento', firmas.firmaMantenimiento, firmas.nombreMantenimiento);

        // 🔥 GUARDAR LAS FIRMAS EN LOS CAMPOS OCULTOS PARA QUE LA VALIDACIÓN LAS RECONOZCA
        setTimeout(() => {
            this.gestionFirmas.guardarTodasLasFirmas();
        }, 500);

    }

    cargarTecnicos(numeroOrden, tipo) {

        const key = `${numeroOrden}_${tipo}`;

        // if (!this.cacheTecnicos) {
        //     this.cacheTecnicos = {};
        // }

        // // 🔥 CACHE
        // if (this.cacheTecnicos[key]) {
        //     if (this.cacheTecnicos[key].length > 0) {
        //         this.gestionTecnicos.cargarTecnicosDesdeDB(this.cacheTecnicos[key]);
        //         return;
        //     }
        // }

        $.ajax({
            url: `/${this.URLBase}/ObtenerTecnicosOT`,
            type: 'GET',
            data: {
                numeroOrden: numeroOrden,
                tipo: tipo
            },
            dataType: 'json',

            beforeSend: () => {
                $('#listaTecnicosAsignados').html(`
                <div class="text-center py-2">
                    <div class="spinner-border spinner-border-sm text-primary"></div>
                </div>
            `);
            },

            success: (data) => {

                // this.cacheTecnicos[key] = data;

                this.gestionTecnicos.cargarTecnicosDesdeDB(data);
            },

            error: (xhr, status, error) => {

                $('#listaTecnicosAsignados').html(`
                <div style="color:red; font-size:0.9rem;">
                    Error al cargar técnicos
                </div>
            `);

                console.error(error);
            }
        });
    }

    async cargarTecnicosLista(numeroOrden, tipo) {

        const key = `${numeroOrden}_${tipo}`;

        if (!this.cacheTecnicos) {
            this.cacheTecnicos = {};
        }

        // 🔥 CACHE
        if (this.cacheTecnicos[key]) {
            return this.cacheTecnicos[key];
        }

        try {
            const response = await $.ajax({
                url: `/${this.URLBase}/ObtenerTecnicosOT`,
                type: 'GET',
                data: {
                    numeroOrden: numeroOrden,
                    tipo: tipo
                },
                dataType: 'json'
            });

            this.cacheTecnicos[key] = response;

            return response;

        } catch (error) {
            console.error("Error obteniendo técnicos:", error);
            return [];
        }
    }

    async guardarOT(e) {
        e.preventDefault();

        // ✅ Candado de fechas/horas (incompleto, día de apertura, fin >= inicio)
        if (!this.appReferencia.validarRangoHoras(true)) return false;

        // ============================================================
        // ✅ TÉCNICOS OBLIGATORIOS (SOLO EN GUARDADO DEFINITIVO)
        // El borrador (guardarOTBorrador) NO valida técnicos: se puede
        // guardar sin asignarlos. Aquí sí es obligatorio, y se avisa de
        // forma explícita (antes el usuario no veía ningún mensaje).
        // ============================================================
        if (this.gestionTecnicos.tecnicosAsignados.length === 0) {
            this._marcarFaltaTecnicos();
            return false;
        }

        // ✅ Obligatorias solo cuando el campo es editable (required lo define la vista por rol/estatus)
        if (($('#HoraInicioTrabajo').prop('required') && !$('#HoraInicioTrabajo').val()) ||
            ($('#HoraFin').prop('required') && !$('#HoraFin').val())) {
            AlertManager.mostrar('Debe capturar la fecha y hora de inicio y de fin.', 'warning', "alertOrdenContainer");
            return false;
        }

        // Validar formulario
        if (!ValidationManager.validarFormulario('#formOrdenMantenimiento')) {
            AlertManager.mostrar('Por favor, complete correctamente todos los campos', 'warning', "alertOrdenContainer");
            return false;
        }

        let FirmaRequerida = "";
        if (this.datos_usuario[0].TIPOUSUARIO == "TecnicoMtto") {
            FirmaRequerida = "Realizo";
        }
        if (this.datos_usuario[0].TIPOUSUARIO == "SupervisorProduccion") {
            FirmaRequerida = "Superviso";
        }
        if (this.datos_usuario[0].TIPOUSUARIO == "AdminMtto" || this.datos_usuario[0].TIPOUSUARIO == "Administrador") {
            FirmaRequerida = "Mantenimiento";
        }
        // 🔥 VALIDAR FIRMAS (solo si la sección está visible)
        if ($('#SeccionFirmas').is(':visible')) {
            if (!this.gestionFirmas.validarFirmas(FirmaRequerida)) {
                $('#btnGuardarOT').html('<i class="bi bi-save me-1"></i>Guardar').prop('disabled', false);
                return false;
            }

            // 🔥 Guardar las firmas en los campos ocultos ANTES de obtenerlas
            this.gestionFirmas.guardarTodasLasFirmas();
        }

        // ✅ Deshabilitar botón y mostrar loading
        $('#btnGuardarOT').html('<span class="spinner-border spinner-border-sm me-2"></span>Guardando OT...').prop('disabled', true);

        try {
            const datos = GlobalUtil.obtenerDatosAnyFormulario("formOrdenMantenimiento");
            datos.Usuario = this.datos_usuario[0].EMAIL;
            datos.TipoOperacion = this.TIPO_OPERACION;

            // 🔴 FIX: el input se llama "HoraInicioTrabajo" pero el DTO espera
            // "HoraInicio". Sin esta asignación el guardado DEFINITIVO enviaba
            // HORA_INICIO = NULL (el borrador ya lo hacía, por eso solo fallaba
            // al finalizar). Provocaba que el supervisor no pudiera firmar.
            datos.HoraInicio = datos.HoraInicioTrabajo;

            // 🔒 Candado extra: si el técnico puede editar la hora y aun así no
            // llega un valor mapeado, no se permite guardar (así este bug no
            // vuelve a pasar en silencio).
            if (!$('#HoraInicioTrabajo').prop('readonly') && !datos.HoraInicio) {
                $('#HoraInicioTrabajo').addClass('is-invalid').focus();
                // Restaurar el botón: el candado corre después de poner el
                // loading, así que sin esto quedaba girando en "Guardando OT...".
                $('#btnGuardarOT')
                    .html('<i class="bi bi-save me-1"></i>Guardar')
                    .prop('disabled', false);
                AlertManager.mostrar(
                    'Debe capturar la fecha y hora de inicio del trabajo antes de guardar.',
                    'warning',
                    "alertOrdenContainer"
                );
                return false;
            }

            // ✅ Convertir horas de 12h (10:00 AM) a 24h (10:00:00)
            // if (datos.HoraInicioTrabajo) {
            //     datos.HoraInicio = this.convertirA24Horas(datos.HoraInicioTrabajo);
            // }
            // if (datos.HoraFin) {
            //     datos.HoraFin = this.convertirA24Horas(datos.HoraFin);
            // }

            datos.TecnicosAsignados = this.gestionTecnicos.obtenerNominasComoString();
            datos.IdMantenimiento = this.ID_MANTENIMIENTO;
            datos.TOKEN = this.TOKEN_OT;

            // ✅ Incluir el estado real de "Máquina detenida" como entero (1 = detenido, 0 = funcionando)
            // El input checkbox tiene id #MaquinaDetenidaToggle
            datos.MaquinaDetenida = $('#MaquinaDetenidaToggle').is(':checked') ? 1 : 0;

            if (this.EstatusOrden == "4")
                // Ya está en proceso de firmas: se reenvía el estado leído de la OT.
                // Antes se enviaba null esperando que el SP conservara el valor; si el
                // SP no lo conserva, el estado se perdía al firmar supervisión/admin.
                datos.MaquinaDetenida = (this.MaquinaDetenidaActual === 1) ? 1 : 0;

            // 🔥 FIRMAS: solo viaja la firma del rol que está guardando.
            // Reenviar las demás haría que el servidor recodificara sus PNG
            // (el modal las carga desde archivo). Vacías ⇒ el SP las conserva.
            const firmas = this.gestionFirmas.obtenerTodasLasFirmas();
            const firmaPropia = this.correccionAdministrador ? '' : FirmaRequerida;
            Object.assign(datos, this._firmaSoloDelRol(firmas, firmaPropia));

            // 🔥 GUARDAR LA ORDEN DE TRABAJO
            await this.guardarOTDefinitivo(datos);

        } catch (error) {
            // ❌ Manejar cualquier error
            console.error('Error en el proceso:', error);
            AlertManager.mostrar('No es posible guardar la orden de trabajo: ', 'warning', "alertOrdenContainer");
            $('#btnGuardarOT').html('<i class="bi bi-save me-1"></i>Guardar').prop('disabled', false);
        }

        return false;
    }

    // ============================================================
    // 🔔 Aviso explícito: falta asignar técnicos (sólo guardado definitivo)
    // Marca el campo, enfoca y muestra el mensaje junto a la sección de
    // técnicos, además de dejarlo en el contenedor general de la orden.
    // ============================================================
    _marcarFaltaTecnicos() {
        const mensaje = 'Debe asignar al menos un técnico a la orden de trabajo antes de finalizarla. Puede guardar como borrador sin técnicos.';

        $('#BuscarTecnico').addClass('is-invalid');

        if ($('#alertTecnicosContainer').length) {
            $('#alertTecnicosContainer').empty();
        }
        AlertManager.mostrar(mensaje, 'warning', 'alertTecnicosContainer');

        const $busqueda = $('#BusquedaTecnicosContainer');
        if ($busqueda.length) {
            const el = $busqueda[0];
            if (el.scrollIntoView) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }

        $('#BuscarTecnico').trigger('focus');
        $('#btnGuardarOT').html('<i class="bi bi-save me-1"></i>Guardar').prop('disabled', false);

        return false;
    }


    // 🔥 GUARDAR BORRADOR DE OT CORRECTIVO
    async guardarOTBorrador(e) {

        e.preventDefault();

        // ✅ Candado de fechas/horas
        if (!this.appReferencia.validarRangoHoras(true)) return false;

        // Mostrar loading
        $('#btnGuardarBorrador').html('<span class="spinner-border spinner-border-sm me-2"></span>Guardando Borrador...').prop('disabled', true);

        try {
            const datos = GlobalUtil.obtenerDatosAnyFormulario("formOrdenMantenimiento");

            datos.Usuario = this.datos_usuario[0].EMAIL;
            datos.TipoOperacion = "B"; // B = Borrador (Draft)
            datos.EstatusOrden = 2; // Status 2 = Draft
            datos.HoraInicio = datos.HoraInicioTrabajo;

            datos.TecnicosAsignados = this.gestionTecnicos.obtenerNominasComoString();
            datos.IdMantenimiento = this.ID_MANTENIMIENTO;
            datos.TOKEN = this.TOKEN_OT;

            // Estado de máquina detenida
            datos.MaquinaDetenida = $('#MaquinaDetenidaToggle').is(':checked') ? 1 : 0;

            // 🔥 FIRMAS: el borrador solo lo guarda el técnico, así que solo
            // se envía "Realizo". Las demás se conservan tal cual en la BD.
            const firmas = this.gestionFirmas.obtenerTodasLasFirmas();
            Object.assign(datos, this._firmaSoloDelRol(firmas, "Realizo"));

            // Guardar el borrador
            await this.guardarOTBorradorDefinitivo(datos);

        } catch (error) {
            console.error('Error en el proceso:', error);
            AlertManager.mostrar('No es posible guardar el borrador: ' + error, 'warning', "alertOrdenContainer");
            $('#btnGuardarBorrador').html('<i class="bi bi-pencil-square me-1"></i>Guardar Borrador').prop('disabled', false);
        }

        return false;
    }

    // ✅ Método para convertir de 12h a 24h (formato TIME)
    convertirA24Horas(hora12h) {
        if (!hora12h || hora12h.trim() === '') {
            return null;
        }

        try {
            // Separar hora y AM/PM
            const [time, modifier] = hora12h.trim().split(' ');
            let [hours, minutes] = time.split(':');

            hours = parseInt(hours, 10);

            // Convertir a formato 24 horas
            if (modifier && modifier.toUpperCase() === 'PM' && hours !== 12) {
                hours += 12;
            }
            if (modifier && modifier.toUpperCase() === 'AM' && hours === 12) {
                hours = 0;
            }

            // Retornar en formato HH:MM:SS
            return `${hours.toString().padStart(2, '0')}:${minutes.padStart(2, '0')}:00`;

        } catch (error) {
            console.error('Error al convertir hora:', hora12h, error);
            return null;
        }
    }
    // 🔥 MÉTODO SEPARADO PARA GUARDAR LA OT (también async)
    async guardarOTDefinitivo(datos) {
        let TipoUsuario = this.datos_usuario[0].TIPOUSUARIO;
        return new Promise((resolve, reject) => {
            $.ajax({
                url: `/${this.URLBase}/InsertarOrdenTrabajoMC`,
                type: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Rol-Usuario': TipoUsuario  // 👈 esto
                },
                contentType: 'application/json; charset=utf-8',
                data: JSON.stringify(datos),
                dataType: 'json',
                success: (response) => {
                    if (response.Status === 'CONFLICTO') {
                        AlertManager.mostrar(
                            response.Message || 'La OT fue modificada por otro usuario. Cierra y vuelve a abrir la OT para ver los cambios mas recientes.',
                            'warning',
                            "alertOrdenContainer"
                        );
                        try { $('#tablaMantenimientosRango').DataTable().ajax.reload(null, false); } catch (e) { }
                        $('#btnGuardarOT').html('<i class="bi bi-save me-1"></i>Guardar').prop('disabled', false);
                        resolve(false);
                        return;
                    }

                    if (response.Status === 'SI') {
                        if (response.Token) this.TOKEN_OT = response.Token;
                        AlertManager.mostrar(
                            response.Message,
                            'success',
                            "alertOrdenContainer"
                        );

                        // Recargar la tabla
                        $('#tablaMantenimientosRango').DataTable().ajax.reload(null, false);

                        // Cerrar modal después de 2 segundos
                        setTimeout(() => {
                            $('#modalOrdenMantenimiento').modal('hide');
                            $('#formOrdenMantenimiento')[0].reset();
                            this.gestionTecnicos.limpiar();
                        }, 2000);

                        resolve(true);
                    } else {
                        AlertManager.mostrar(response.Message || 'Error al guardar la orden de trabajo', 'warning', "alertOrdenContainer");
                        reject(false);
                    }

                    // Restaurar botón
                    $('#btnGuardarOT').html('<i class="bi bi-save me-1"></i>Guardar').prop('disabled', false);
                },
                error: (xhr, status, error) => {
                    AlertManager.mostrar('Error al conectar con el servidor', 'warning', "alertOrdenContainer");
                    $('#btnGuardarOT').html('<i class="bi bi-save me-1"></i>Guardar').prop('disabled', false);
                    reject(error);
                }
            });
        });
    }


    // 🔥 MÉTODO PARA GUARDAR EL BORRADOR EN LA BD
    async guardarOTBorradorDefinitivo(datos) {
        let TipoUsuario = this.datos_usuario[0].TIPOUSUARIO;
        return new Promise((resolve, reject) => {
            $.ajax({
                url: `/${this.URLBase}/InsertarOrdenTrabajoMCBorrador`,
                type: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Rol-Usuario': TipoUsuario
                },
                contentType: 'application/json; charset=utf-8',
                data: JSON.stringify(datos),
                dataType: 'json',
                success: (response) => {
                    if (response.Status === 'CONFLICTO') {
                        AlertManager.mostrar(
                            response.Message || 'La OT fue modificada por otro usuario. Cierra y vuelve a abrir la OT para ver los cambios mas recientes.',
                            'warning',
                            "alertOrdenContainer"
                        );
                        try { $('#tablaMantenimientosRango').DataTable().ajax.reload(null, false); } catch (e) { }
                        $('#btnGuardarBorrador').html('<i class="bi bi-pencil-square me-1"></i>Guardar Borrador').prop('disabled', false);
                        resolve(false);
                        return;
                    }

                    if (response.Status === 'SI') {
                        if (response.Token) this.TOKEN_OT = response.Token;
                        AlertManager.mostrar(
                            'Borrador guardado correctamente, puede seguir editando o cerrar la ventana.',
                            'success',
                            "alertOrdenContainer"
                        );

                        $('#tablaMantenimientosRango').DataTable().ajax.reload(null, false);

                        resolve(true);

                        // Cerrar modal después de 2 segundos
                        // setTimeout(() => {
                        //     $('#modalOrdenMantenimiento').modal('hide');
                        //     $('#formOrdenMantenimiento')[0].reset();
                        //     this.gestionTecnicos.limpiar();
                        //     // Recargar tabla si existe
                        //     if ($('#tablaMantenimientosRango').DataTable) {
                        //         try {
                        //             $('#tablaMantenimientosRango').DataTable().ajax.reload(null, false);
                        //         } catch (e) {
                        //             console.log('Tabla no disponible para recargar');
                        //         }
                        //     }
                        // }, 2000);

                    } else {
                        AlertManager.mostrar(response.Message || 'Error al guardar el borrador', 'warning', "alertOrdenContainer");
                        reject(false);
                    }

                    // Restaurar botón
                    $('#btnGuardarBorrador').html('<i class="bi bi-pencil-square me-1"></i>Guardar Borrador').prop('disabled', false);
                },
                error: (xhr, status, error) => {
                    AlertManager.mostrar('Error al conectar con el servidor', 'warning', "alertOrdenContainer");
                    $('#btnGuardarBorrador').html('<i class="bi bi-pencil-square me-1"></i>Guardar Borrador').prop('disabled', false);
                    reject(error);
                }
            });
        });
    }

    getDataFromButtonMC(btn) {
        const d = btn.data();

        return {
            idSolicitud: d.idsolicitud,
            idEquipo: d.idequipo,
            planta: d.planta,
            numeroDocPmCalidad: d.numerodocpmcalidad,
            nombreEquipo: d.nombreequipo,
            descripcionEquipo: d.descripcionequipo,
            idArea: d.idarea,
            area: d.area,
            idLineaProduccion: d.idlineaproduccion,
            lineaProduccion: d.lineaproduccion,
            centroCostos: d.centrocostos,
            tipoMantenimiento: d.tipomantenimiento,
            solicitante: d.solicitante,
            nominaSolicitante: d.nominasolicitante,
            claseMantenimiento: d.clasemantenimiento,
            textoCorto: d.textocorto,
            scrap: d.scrap,
            horaCierreMan: d.horacierreman,
            fechaCreacion: d.fechacreacion,
            numeroOrden: d.numeroorden,
            horaApertura: d.horaapertura,
            horaCierre: d.horacierre,

            // 🔥 NUEVOS
            horaInicio: d.horainicio,
            horaFin: d.horafin,
            horaInicioTime: d.horainiciotime,
            horaFinTime: d.horafintime,
            textoSecuencia: d.textosecuencia,
            duracionHrs: d.duracionhrs,

            estatusOrden: d.estatusorden,
            descEstatusOrden: d.descestatusorden,
            ordenTrabajoFinalizada: d.ordenfinalizada || '',
            idMantenimiento: d.idmantenimiento,
            TOKEN: d.token,

            firmaRealizo: d.firmarealizo || '',
            nombreRealizo: d.nombrerealizo || '',
            firmaSuperviso: d.firmasuperviso || '',
            nombreSuperviso: d.nombresuperviso || '',
            firmaMantenimiento: d.firmamantenimiento || '',
            nombreMantenimiento: d.nombremantenimiento || '',
            MaquinaDetenida: d.maquinadetenida || '',
        };
    }

    // ============================
    // TOOLTIPS
    // ============================
    inicializarTooltips() {
        const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
        this.tooltipList = tooltipTriggerList.map(function (tooltipTriggerEl) {
            return new bootstrap.Tooltip(tooltipTriggerEl);
        });
    }

    refreshTooltips() {
        // Destruir tooltips existentes
        if (this.tooltipList) {
            this.tooltipList.forEach(t => t.dispose());
        }

        // Reinicializar
        this.inicializarTooltips();
    }

    // ========================================
    // 🔧 CONFIGURAR VISTA TÉCNICO (CORRECTIVO)
    // ========================================
    configurarVistaTecnico(MaquinaDetenida, HoraAperturaOT, HoraCierreOT, HoraInicioTrabajo, HoraFinTrabajo, EstatusOrden, FirmaTecnico) {

        let Detenida = (parseInt(MaquinaDetenida) == 1 ? true : false);
        // SECCIONES
        $('#EvidenciaOrdenTrabajo').removeClass('d-none');
        $('#CierreOrdenTrabajo').removeClass('d-none');
        $('#SeccionFirmas').removeClass('d-none');

        // ========================================
        // 🔥 CONFIGURAR BANNER DE MÁQUINA DETENIDA
        // ========================================
        this._configurarBannerMaquinaDetenida(Detenida, EstatusOrden);

        // BOTONES
        if (EstatusOrden == '4' && FirmaTecnico != "") {
            $('#btnGuardarOT').addClass('d-none').prop('disabled', true);
            $('#btnGuardarBorrador').addClass('d-none').prop('disabled', true);
        }
        else {
            $('#btnGuardarOT').removeClass('d-none').prop('disabled', false);
            $('#btnGuardarBorrador').removeClass('d-none').prop('disabled', false);
        }

        $('#btnExportMantenimientoPDF').addClass('d-none');

        // ========================================
        // 🔥 SI STATUS 4: DESHABILITAR TODO
        // ========================================
        if (EstatusOrden == '4') {
            // Deshabilitar sección de cierre
            $('#CierreOrdenTrabajo input').prop('readonly', true).prop('required', false);
            $('#HoraInicioTrabajo').prop('readonly', true).prop('required', false);
            $('#HoraFin').prop('readonly', true).prop('required', false);
            $('#TextoSecuencia').prop('readonly', true).prop('required', false);
            $('#BuscarTecnico').prop('readonly', true).prop('required', false).prop('disabled', true);

            // Deshabilitar búsqueda de técnicos
            $('#BusquedaTecnicosContainer').addClass('d-none');

            // Deshabilitar uploader
            $('#uploadArea').addClass('upload-area-disabled');
            $('#uploadInfo').hide();
            $('#clearAll').hide();
            const uploader = $('#uploadArea').data('imageUploader');
            if (uploader && uploader.disableUpload) {
                uploader.disableUpload();
            }

            // Campos de cierre bloqueados
            $("#Scrap").attr('readonly', true).prop('required', false);
            $("#HoraCierreMan").attr('readonly', true).prop('required', false);

            //TIEMPOS ANALITICOS
            this.calcularTiemposCierreOT(MaquinaDetenida, HoraAperturaOT, HoraCierreOT, HoraInicioTrabajo, HoraFinTrabajo);
        }
        // ========================================
        // 🔥 SI NO ES STATUS 4: PERMITIR EDICIÓN
        // ========================================
        else {
            // ACTIVAR CAMPOS
            $("#BusquedaTecnicosContainer").removeClass("d-none");

            // DESACTIVAR CAMPOS
            $("#TiempoEsperaContainer").addClass("d-none");
            $("#TiempoReparacionContainer").addClass("d-none");
            $("#TiempoMuertoContainer").addClass("d-none");

            // READONLY Y DISABLED
            $('#BuscarTecnico, #fileInput').prop('readonly', false).prop('disabled', false);


            // REQUIRED
            $('#EvidenciaOrdenTrabajo input:not(#fileInput)').prop('required', true);
            $('#CierreOrdenTrabajo input:not(#BuscarTecnico)').prop('required', true);
            $('#BuscarTecnico, #fileInput').prop('required', false);
            $('#MaquinaDetenidaToggle').prop('required', false);

            // UPLOADER
            $('#previewArea').empty();
            $('#clearAll').hide();
            $('#uploadArea').removeClass('upload-area-disabled');
            $('#uploadInfo').show();

            const uploader = $('#uploadArea').data('imageUploader');
            if (uploader && uploader.enableUpload) {
                uploader.enableUpload();
            }

            // CAMPOS EDITABLES
            $("#Scrap").removeAttr('readonly').prop('required', true);
            $("#HoraCierreMan").removeAttr('readonly').prop('required', true);

        }

        // 🔥 FIRMAS - TECNICO SOLO PUEDE FIRMAR EN REALIZO
        this.gestionFirmas.mostrarFirma('Realizo', true);
        $("#nombreRealizo").val(this.datos_usuario[0].NOMBRECOMPLETO.toUpperCase()).attr('readonly', true);
        this.gestionFirmas.mostrarFirma('Superviso', true);  // MOSTRAR pero deshabilitar
        this.gestionFirmas.deshabilitarFirma('Superviso', true);
        this.gestionFirmas.mostrarFirma('Mantenimiento', true);  // MOSTRAR pero deshabilitar
        this.gestionFirmas.deshabilitarFirma('Mantenimiento', true);



        $('#firmaRealizoContainer input[type="text"]').prop('required', true);
        $('#firmaSupervisoContainer input[type="text"]').prop('required', false);
        $('#firmaMantenimientoContainer input[type="text"]').prop('required', false);

        if (typeof GlobalUtil !== 'undefined' && typeof GlobalUtil.ocultarFirmaMantenimiento === 'function') {
            GlobalUtil.ocultarFirmaMantenimiento();
        } else {
            try {
                $('#firmaMantenimientoContainer').addClass('d-none');
                if (this.gestionFirmas && this.gestionFirmas.deshabilitarFirma) {
                    this.gestionFirmas.deshabilitarFirma('Mantenimiento', true);
                }
            } catch (e) { console.warn('No fue posible ocultar firma Mantenimiento (fallback)', e); }
        }
    }

    // ========================================
    // 👨‍💼 CONFIGURAR VISTA ADMIN (CORRECTIVO)
    // ========================================
    configurarVistaProduccion(MaquinaDetenida, EstatusOrden, FirmaTecnico, FirmaSuperviso, FirmaMantenimiento, HoraAperturaOT, HoraCierreOT, HoraInicioTrabajo, HoraFinTrabajo) {

        // MOSTRAR FIRMAS
        let Detenida = (parseInt(MaquinaDetenida) == 1 ? true : false);

        $('#SeccionFirmas').removeClass('d-none');

        // REQUIRED OFF PARA ADMIN, SIEMPRE LO LLENA EL TECNICO
        $('#EvidenciaOrdenTrabajo input').prop('required', false);
        $('#EvidenciaOrdenTrabajo input').prop('readonly', true);
        $('#CierreOrdenTrabajo input').prop('required', false);
        $('#CierreOrdenTrabajo input').prop('readonly', true);
        // 🔥 CAMPOS BLOQUEADOS DEFAULT ADMIN
        $("#Scrap").attr('readonly', true).prop('required', false);
        $("#HoraCierreMan").attr('readonly', true).prop('required', false);

        // ========================================
        // 🔥 CONFIGURAR BANNER DE MÁQUINA DETENIDA
        // ========================================
        this._configurarBannerMaquinaDetenida(Detenida, EstatusOrden);

        // 🔥 FIRMAS
        this._configureFirmas({
            showRealizo: true,
            showSuperviso: true,
            showMantenimiento: false,
            nombreSuperviso: this.datos_usuario[0].NOMBRECOMPLETO.toUpperCase(),
            deshabilitarRealizo: (FirmaTecnico != ""),
            bloquearRealizo: (FirmaTecnico === ""),
            deshabilitarSuperviso: (FirmaSuperviso != ""),
            bloquearSuperviso: (FirmaSuperviso == "" ? false : true),
            deshabilitarMantenimiento: (FirmaMantenimiento != ""),
            bloquearMantenimiento: (FirmaMantenimiento === ""),
        });

        // Para perfil Producción NO se muestra la firma de Mantenimiento pero se permite guardar OT
        try {
            $('#firmaMantenimientoContainer').addClass('d-none');
            $('#btnGuardarOT').removeClass('d-none').prop('disabled', false).removeClass('btn_disabled');
        } catch (e) { console.warn('No fue posible ocultar firma Mantenimiento (fallback)', e); }

        // bloquear correctamente
        if (FirmaTecnico != "")
            this.gestionFirmas._bloquearFirma("Realizo", true);
        else
            this.gestionFirmas.deshabilitarFirma("Realizo", true);

        if (FirmaMantenimiento != "")
            this.gestionFirmas._bloquearFirma("Mantenimiento", true);
        else
            this.gestionFirmas.deshabilitarFirma("Mantenimiento", true);

        // MOSTRAR SECCIONES SI LA ORDEN YA FUE ATENDIDA POR EL TÉCNICO
        if (EstatusOrden == 4) {
            $('#EvidenciaOrdenTrabajo').removeClass('d-none');
            $('#CierreOrdenTrabajo').removeClass('d-none');

            //TEXTO DE SECUENCIA
            $("#TextoSecuencia").prop('readonly', true);

            // BOTONES
            $('#btnGuardarOT').removeClass('d-none');
            $('#btnExportMantenimientoPDF').removeClass('d-none');

            //INPUTS FIRMAS
            $('#firmaMantenimientoContainer input[type="text"]').prop('required', false);
            $('#firmaRealizoContainer input[type="text"]').prop('required', false);
            $('#firmaSupervisoContainer input[type="text"]').prop('required', true);

            //LISTA DE TECNICOS
            $('#listaTecnicosAsignados').addClass('tecnicos-readonly');
            $("#BusquedaTecnicosContainer").addClass("d-none");

            //TIEMPOS ANALITICOS
            this.calcularTiemposCierreOT(MaquinaDetenida, HoraAperturaOT, HoraCierreOT, HoraInicioTrabajo, HoraFinTrabajo);

            // Deshabilitar y dar estilo distintivo al switch
            $('#MaquinaDetenidaToggle').prop('disabled', true);
            $('#maquinaDetenidaBanner').addClass('maquina-detenida-banner');

        }
        // OCULTAR SECCIONES SI LA ORDEN NO HA SIDO ATENDIDA POR EL TÉCNICO
        else {
            $('#EvidenciaOrdenTrabajo').addClass('d-none');
            $('#CierreOrdenTrabajo').addClass('d-none');

            // BOTONES
            $('#btnGuardarOT').addClass('d-none');
            $('#btnExportMantenimientoPDF').removeClass('d-none');

            //INPUTS FIRMAS
            $('#firmaMantenimientoContainer input[type="text"]').prop('required', false);
            $('#firmaRealizoContainer input[type="text"]').prop('required', false);
            $('#firmaSupervisoContainer input[type="text"]').prop('required', false);

            $("#TiempoEsperaContainer").addClass("d-none");
            $("#TiempoReparacionContainer").addClass("d-none");
        }

        //IMPORTANTE SI YA FIRMO MANTENIMIENTO OCULTAR BOTON GUARDAR
        if (FirmaSuperviso != "") {
            $("#btnGuardarOT").prop("disabled", true).addClass("d-none");
        }

    }

    // ========================================
    // 👨‍💼 CONFIGURAR VISTA ADMIN (CORRECTIVO)
    // ========================================
    configurarVistaAdministrador(MaquinaDetenida, EstatusOrden, FirmaTecnico, FirmaMantenimiento, FirmaSuperviso, HoraAperturaOT, HoraCierreOT, HoraInicioTrabajo, HoraFinTrabajo) {

        // MOSTRAR FIRMAS
        $('#SeccionFirmas').removeClass('d-none');

        // REQUIRED OFF PARA ADMIN, SIEMPRE LO LLENA EL TECNICO
        $('#EvidenciaOrdenTrabajo input').prop('required', false);
        $('#EvidenciaOrdenTrabajo input').prop('readonly', true);
        $('#CierreOrdenTrabajo input').prop('required', false);
        $('#CierreOrdenTrabajo input').prop('readonly', true);
        // 🔥 CAMPOS BLOQUEADOS DEFAULT ADMIN
        $("#Scrap").attr('readonly', true).prop('required', false);
        $("#HoraCierreMan").attr('readonly', true).prop('required', false);

        // ========================================
        // 🔓 REGLA DE NEGOCIO: CORRECCIÓN POR EL ADMINISTRADOR
        // Mientras falte al menos una firma, el administrador puede corregir
        // los datos capturados por el técnico (horas, cierre, texto y scrap).
        // En correctivos la última firma es la del supervisor de producción:
        // con FIRMA_SUPERVISO capturada la OT queda bloqueada.
        // ========================================
        const tipoUsuarioActual = this.datos_usuario[0].TIPOUSUARIO;
        const esAdministrador = tipoUsuarioActual === 'AdminMtto' ||
            tipoUsuarioActual === 'Administrador';

        const adminPuedeEditar =
            esAdministrador &&
            String(EstatusOrden) === '4' &&
            (FirmaSuperviso === '' || FirmaSuperviso === null || FirmaSuperviso === undefined);

        this.correccionAdministrador = adminPuedeEditar;

        // 🔥 FIRMAS
        this.gestionFirmas.mostrarFirma('Realizo', true);
        this.gestionFirmas.mostrarFirma('Superviso', true);
        this.gestionFirmas.mostrarFirma('Mantenimiento', true); // mantener por si se reactiva
        $("#nombreMantenimiento").val(this.datos_usuario[0].NOMBRECOMPLETO.toUpperCase()).attr('readonly', true);

        // Para perfil Administrador no mostrar la firma de Mantenimiento ni permitir guardar OT
        // Ocultar firma y botón mediante helper global (con fallback si no está disponible)
        if (typeof GlobalUtil !== 'undefined' && typeof GlobalUtil.ocultarFirmaMantenimiento === 'function') {
            GlobalUtil.ocultarFirmaMantenimiento();
        } else {
            try {
                $('#firmaMantenimientoContainer').addClass('d-none');
                $('#btnGuardarOT').addClass('d-none').prop('disabled', true).addClass('btn_disabled');
                if (this.gestionFirmas && this.gestionFirmas.deshabilitarFirma) {
                    this.gestionFirmas.deshabilitarFirma('Mantenimiento', true);
                }
            } catch (e) { console.warn('No fue posible ocultar firma Mantenimiento (fallback)', e); }
        }

        // bloquear correctamente
        if (FirmaTecnico != "")
            this.gestionFirmas._bloquearFirma("Realizo", true);
        else
            this.gestionFirmas.deshabilitarFirma("Realizo", true);

        if (FirmaSuperviso != "")
            this.gestionFirmas._bloquearFirma("Superviso", true);
        else
            this.gestionFirmas.deshabilitarFirma("Superviso", true);
        //this.gestionFirmas._bloquearFirma("Realizo");
        //this.gestionFirmas._bloquearFirma("Superviso");

        // MOSTRAR SECCIONES SI LA ORDEN YA FUE ATENDIDA POR EL TÉCNICO
        if (EstatusOrden == 4) {
            $('#EvidenciaOrdenTrabajo').removeClass('d-none');
            $('#CierreOrdenTrabajo').removeClass('d-none');

            //TEXTO DE SECUENCIA
            $("#TextoSecuencia").prop('readonly', true);

            // 🔓 Mientras falte la firma del supervisor, el administrador
            // puede corregir horas, cierre, texto y scrap del técnico.
            if (adminPuedeEditar) {
                this._habilitarCorreccionAdministrador();
            }

            // BOTONES
            $('#btnGuardarOT').removeClass('d-none');
            $('#btnExportMantenimientoPDF').removeClass('d-none');

            //INPUTS FIRMAS (La firma de "Mantenimiento" ya no es requerida)
            $('#firmaMantenimientoContainer input[type="text"]').prop('required', false);
            $('#firmaRealizoContainer input[type="text"]').prop('required', false);
            $('#firmaSupervisoContainer input[type="text"]').prop('required', false);

            //LISTA DE TECNICOS
            $('#listaTecnicosAsignados').addClass('tecnicos-readonly');
            $("#BusquedaTecnicosContainer").addClass("d-none");

            //TIEMPOS ANALITICOS
            this.calcularTiemposCierreOT(MaquinaDetenida, HoraAperturaOT, HoraCierreOT, HoraInicioTrabajo, HoraFinTrabajo);

            // Deshabilitar y dar estilo distintivo al switch
            $('#MaquinaDetenidaToggle').prop('disabled', true);
            $('#maquinaDetenidaBanner').addClass('maquina-detenida-banner');
        }
        // OCULTAR SECCIONES SI LA ORDEN NO HA SIDO ATENDIDA POR EL TÉCNICO
        else {
            $('#EvidenciaOrdenTrabajo').addClass('d-none');
            $('#CierreOrdenTrabajo').addClass('d-none');

            // BOTONES
            $('#btnGuardarOT').addClass('d-none');
            $('#btnExportMantenimientoPDF').removeClass('d-none');

            //INPUTS FIRMAS
            $('#firmaMantenimientoContainer input[type="text"]').prop('required', false);
            $('#firmaRealizoContainer input[type="text"]').prop('required', false);
            $('#firmaSupervisoContainer input[type="text"]').prop('required', false);

            $("#TiempoEsperaContainer").addClass("d-none");
            $("#TiempoReparacionContainer").addClass("d-none");
        }

        //IMPORTANTE SI YA FIRMO MANTENIMIENTO OCULTAR BOTON GUARDAR
        if (FirmaMantenimiento != "") {
            $("#btnGuardarOT").prop("disabled", true);
            $("#btnGuardarOT").addClass("btn_disabled");
        }

        // Asegurar que para Administrador el botón siga oculto,
        // salvo que todavía falte una firma: entonces puede guardar sus correcciones.
        if (adminPuedeEditar) {
            $('#btnGuardarOT')
                .removeClass('d-none btn_disabled')
                .prop('disabled', false)
                .html('<i class="bi bi-save me-1"></i>Guardar');
        } else {
            $('#btnGuardarOT').addClass('d-none').prop('disabled', true).addClass('btn_disabled');
        }

        // 🔥 BANNER + SWITCH "MÁQUINA DETENIDA"
        // La vista de administrador no configuraba el banner, así que al reabrir
        // una OT cerrada se veía el texto por defecto y el switch quedaba apagado.
        // Se aplica al final para que el estado guardado prevalezca.
        this._configurarBannerMaquinaDetenida(MaquinaDetenida, EstatusOrden);
    }

    // ============================
    // Helper: configurar uploader (activar/desactivar)
    // ============================
    _setupUploader(enable) {
        if (enable) {
            $('#previewArea').empty();
            $('#clearAll').hide();
            $('#uploadArea').removeClass('upload-area-disabled');
            $('#uploadInfo').show();

            const uploader = $('#uploadArea').data('imageUploader');
            if (uploader && uploader.enableUpload) {
                uploader.enableUpload();
            }
        } else {
            $('#previewArea').empty();
            $('#clearAll').hide();
            $('#uploadArea').addClass('upload-area-disabled');
            $('#uploadInfo').hide();

            const uploader = $('#uploadArea').data('imageUploader');
            if (uploader && uploader.disableUpload) {
                uploader.disableUpload();
            }
        }
    }

    // ============================
    // Helper: configurar campos editables (Scrap, HoraCierre)
    // ============================
    _setCamposEditable(scrapEditable, horaCierreEditable) {
        if (scrapEditable) {
            $("#Scrap").removeAttr('readonly').prop('required', true);
        } else {
            $("#Scrap").attr('readonly', true).prop('required', false);
        }

        if (horaCierreEditable) {
            $("#HoraCierreMan").removeAttr('readonly').prop('required', true);
        } else {
            $("#HoraCierreMan").attr('readonly', true).prop('required', false);
        }
    }

    // ============================================================
    // 🔒 PAYLOAD DE FIRMAS: solo la del rol que está guardando
    // Las firmas que no corresponden al rol viajan vacías; el SP conserva
    // la columna (P_FIRMA… vacío/NULL ⇒ no la pisa) y así el PNG ya
    // almacenado nunca se vuelve a escribir ni se recodifica.
    // ============================================================
    _firmaSoloDelRol(firmas, tipoFirma) {
        const esRealizo = tipoFirma === 'Realizo';
        const esSuperviso = tipoFirma === 'Superviso';
        const esMantenimiento = tipoFirma === 'Mantenimiento';

        return {
            FirmaRealizo: esRealizo ? (firmas.realizo.firma || '') : '',
            NombreRealizo: esRealizo ? (firmas.realizo.nombre || '') : '',
            FirmaSuperviso: esSuperviso ? (firmas.superviso.firma || '') : '',
            NombreSuperviso: esSuperviso ? (firmas.superviso.nombre || '') : '',
            FirmaMantenimiento: esMantenimiento ? (firmas.mantenimiento.firma || '') : '',
            NombreMantenimiento: esMantenimiento ? (firmas.mantenimiento.nombre || '') : ''
        };
    }

    // ============================
    // Helper: habilitar la corrección de datos del administrador
    // (solo mientras falte al menos una firma)
    // ============================
    _habilitarCorreccionAdministrador() {
        // Horas capturadas por el técnico + cierre de la OT
        $('#HoraInicioTrabajo, #HoraFin, #HoraCierreMan').prop('readonly', false);

        // Texto de secuencia / actividad realizada
        $('#TextoSecuencia').prop('readonly', false);

        // Scrap real
        $('#Scrap').prop('readonly', false);
    }

    // ============================
    // 🔥 CONFIGURAR BANNER MÁQUINA DETENIDA
    // ============================
    _configurarBannerMaquinaDetenida(Detenida, EstatusOrden) {
        const $banner = $('#maquinaDetenidaBanner');
        const $container = $('#StopMachineInputContainer');
        const $toggle = $('#MaquinaDetenidaToggle');
        const $icon = $('#maquina_detenida_icon');
        const $title = $('#maquina_detenida_title');

        // 🔥 El switch debe reflejar SIEMPRE el estado guardado en la OT.
        // Antes solo se marcaba cuando la OT NO estaba en estatus 4, por lo que al
        // reabrir una OT cerrada con "máquina detenida" el switch aparecía apagado.
        const detenida = (Detenida === true || Detenida === 1 || Detenida === '1' || Detenida === 'true');
        $toggle.prop('checked', detenida);
        $('#MaquinaDetenidaHidden').val(detenida ? 'true' : 'false');

        // Si es status 4 (completado): Mostrar banner sin switch
        if (EstatusOrden == '4') {
            $container.addClass('d-none');
            $toggle.prop('disabled', true);

            if (detenida) {
                // Máquina estuvo detenida
                $banner.addClass('banner-stopped').addClass('maquina-detenida-banner-stopped');
                $icon.removeClass('bi-check-circle-fill').addClass('bi-exclamation-octagon-fill');
                $icon.css('color', '#dc2626');
                $title.text('La máquina estuvo detenida');
                $banner.css('animation', 'pulse-stopped 2s ease-in-out infinite');
            } else {
                // Máquina operó normalmente
                $banner.removeClass('banner-stopped').removeClass('maquina-detenida-banner-stopped');
                $icon.removeClass('bi-exclamation-octagon-fill').addClass('bi-check-circle-fill');
                $icon.css('color', '#1291ce');
                $icon.css('animation', 'bounce-check 0.6s ease');
                $title.text('El equipo operó normalmente');
                $banner.css('animation', 'pulse-normal 2s ease-in-out infinite');
            }

            $banner.addClass('maquina-detenida-banner');
        }
        // Si NO es status 4: Mostrar switch editable
        else {
            $container.removeClass('d-none');
            $toggle.prop('disabled', false);
            $toggle.prop('required', false);
            $banner.removeClass('banner-stopped').removeClass('maquina-detenida-banner-stopped').removeClass('maquina-detenida-banner');
            $banner.css('animation', 'none');
            $icon.removeClass('bi-exclamation-octagon-fill').addClass('bi-info-circle');
            $icon.css('color', '#6c757d');
            $title.text('Máquina detenida');
        }
    }

    // ============================
    // 🔥 SINCRONIZAR EL SWITCH "MÁQUINA DETENIDA"
    // Mantiene al día: el input oculto (que alimenta la carátula impresa),
    // el banner y los tiempos analíticos mientras el usuario captura.
    // ============================
    _sincronizarToggleMaquinaDetenida() {
        const detenida = $('#MaquinaDetenidaToggle').is(':checked');
        $('#MaquinaDetenidaHidden').val(detenida ? 'true' : 'false');

        // Solo se refrescan los tiempos si la sección de cierre es visible
        if ($('#TiempoMuertoContainer').length && !$('#TiempoMuertoContainer').hasClass('d-none')) {
            const horas = this._horasOTActuales || {};
            this.calcularTiemposCierreOT(
                detenida ? 1 : 0,
                horas.apertura,
                horas.cierre,
                horas.inicio,
                horas.fin
            );
        }
    }

    _bindToggleMaquinaDetenida() {
        if (this._toggleMaquinaDetenidaBound) return;
        this._toggleMaquinaDetenidaBound = true;

        $('#MaquinaDetenidaToggle').on('change', () => {
            this._sincronizarToggleMaquinaDetenida();
        });
    }

    // ============================
    // Helper: configurar firmas (mostrar, bloquear y nombres)
    // ============================
    _configureFirmas({ showRealizo = true, showSuperviso = true, showMantenimiento = true, nombreRealizo = null, nombreSuperviso = null, nombreMantenimiento = null, deshabilitarRealizo = false, bloquearRealizo = false, deshabilitarSuperviso = false, bloquearSuperviso = false, deshabilitarMantenimiento = false, bloquearMantenimiento = false } = {}) {
        if (showRealizo) this.gestionFirmas.mostrarFirma('Realizo', true);
        else this.gestionFirmas.mostrarFirma('Realizo', false);

        if (showSuperviso) this.gestionFirmas.mostrarFirma('Superviso', true);
        else this.gestionFirmas.mostrarFirma('Superviso', false);

        if (showMantenimiento) this.gestionFirmas.mostrarFirma('Mantenimiento', true);
        else this.gestionFirmas.mostrarFirma('Mantenimiento', false);

        if (nombreRealizo) $("#nombreRealizo").val(nombreRealizo).attr('readonly', true);
        if (nombreSuperviso) $("#nombreSuperviso").val(nombreSuperviso).attr('readonly', true);
        if (nombreMantenimiento) $("#nombreMantenimiento").val(nombreMantenimiento).attr('readonly', true);

        if (bloquearRealizo) this.gestionFirmas._bloquearFirma('Realizo');
        else if (deshabilitarRealizo)
            this.gestionFirmas.deshabilitarFirma('Realizo', true);

        if (bloquearSuperviso) this.gestionFirmas._bloquearFirma('Superviso');
        else if (deshabilitarSuperviso)
            this.gestionFirmas.deshabilitarFirma('Superviso', true);

        if (bloquearMantenimiento) this.gestionFirmas._bloquearFirma('Mantenimiento');
        else if (deshabilitarMantenimiento) this.gestionFirmas.deshabilitarFirma('Mantenimiento', true);
    }

    calcularTiemposCierreOT(MaquinaDetenida, HoraAperturaOT, HoraCierreOT, HoraInicioTrabajo, HoraFinTrabajo) {

        // 🔥 Se recuerdan las horas de la OT para poder recalcular los tiempos
        // desde el cambio del switch "Máquina detenida" sin volver a leer la fila.
        this._horasOTActuales = {
            apertura: HoraAperturaOT,
            cierre: HoraCierreOT,
            inicio: HoraInicioTrabajo,
            fin: HoraFinTrabajo
        };

        // 🔥 Formato seguro: calcularDiferenciaHoras devuelve null cuando falta
        // una fecha/hora y antes se imprimía el texto crudo "null HRS".
        const formatoHoras = (valor) => {
            if (valor === null || valor === undefined || valor === '') return 'N/A';
            const numero = Number(valor);
            if (isNaN(numero) || !isFinite(numero)) return 'N/A';
            return numero.toFixed(2);
        };

        // Tiempo de espera
        let TE = GlobalUtil.calcularDiferenciaHoras(HoraAperturaOT, HoraInicioTrabajo);
        let teTexto = formatoHoras(TE);
        $('#TiempoEspera').val(teTexto === 'N/A' ? 'N/A' : teTexto + ' HRS');

        // Tiempo reparación: mismo criterio que el tiempo muerto (trabajo del técnico).
        // Con apertura→fin daba 0 cuando la OT se registró después de terminar.
        let TR = GlobalUtil.calcularDiferenciaHoras(HoraInicioTrabajo || HoraAperturaOT, HoraFinTrabajo);
        let trTexto = formatoHoras(TR);
        $('#TiempoReparacion').val(trTexto === 'N/A' ? 'N/A' : trTexto + ' HRS');

        // Tiempo muerto: arranca cuando el técnico inicia el trabajo, no cuando
        // se registró la OT (la captura puede ser posterior al fin del trabajo).
        if (MaquinaDetenida) {
            let TM = GlobalUtil.calcularDiferenciaHoras(HoraInicioTrabajo || HoraAperturaOT, HoraFinTrabajo);
            let tmTexto = formatoHoras(TM);
            $('#TiempoMuerto').val(tmTexto === 'N/A' ? 'N/A' : tmTexto + ' HRS');
        }
        else {
            $('#TiempoMuerto').val('N/A');
        }

        $("#TiempoEsperaContainer").removeClass("d-none");
        $("#TiempoReparacionContainer").removeClass("d-none");
        $("#TiempoMuertoContainer").removeClass("d-none");
    }
}

// GestionFirmas se ha movido a Scripts/Global.js para evitar duplicación.
// Usa la clase centralizada: new GestionFirmas()

// ========================================
// GESTION TECNICOS CORRECTIVOS
// ========================================
// GestionTecnicos se ha movido a Scripts/Global.js para evitar duplicación.
// Usa la clase centralizada: new GestionTecnicos(URLBase)

// ========================================
// GESTOR DE ESTATUS
// ========================================
class EstatusManager {
    static obtenerClaseBadge(estatus) {
        switch (estatus) {
            case 'En espera de refacción':
                return 'bg-warning';
            case 'Liberado por mantenimiento':
                return 'bg-success';
            case 'Cerrado':
                return 'bg-secondary';
            case 'Nueva':
                return 'bg-info';
            case 'Abierta':
                return 'bg-success';
            default:
                return 'bg-info';
        }
    }

    static actualizarBadge(fila, nuevoEstatus) {
        const claseBadge = this.obtenerClaseBadge(nuevoEstatus);

        fila.find('.badge')
            .removeClass('bg-info bg-warning bg-success bg-secondary')
            .addClass(claseBadge)
            .text(nuevoEstatus);
    }
}

// ========================================
// GESTOR DE PDFs PARA SOLICITUDES DE MANTENIMIENTO CORRECTIVO
// ========================================
class PDFManagerMantenimiento {
    constructor() {
        this.logoUrl = `${window.location.origin}/Content/Images/LogoPTMWhite.png`;
        this.printEngine = new PrintEngine();
    }

    inicializar() {
        console.log('✅ PDFManagerMantenimiento (Correctivo) inicializado correctamente');
    }

    async exportarOrdenMantenimiento() {
        return PDFUtils.exportarOrdenMantenimiento({
            btnSelector: '#btnExportMantenimientoPDF',
            obtenerDatosDocumento: this.obtenerDatosDocumento.bind(this),
            generarContenidoHTML: this.generarContenidoHTML.bind(this),
            printEngine: this.printEngine,
            tituloTemplate: (d) => `Orden Correctiva - ${escapeHtml(d.NumeroOrden)}`
        });
    }

    // ============================
    // OBTENER DATOS DEL DOCUMENTO
    // ============================
    obtenerDatosDocumento() {
        return {
            // Header
            FechaImpresion: $('#fechaImpresion').text() || new Date().toLocaleString('es-MX'),

            // Datos de la Orden
            NumeroOrden: $('#NumeroOrden').val() || '',
            Solicitante: $('#Solicitante').val() || '',
            NominaSolicitante: $('#NominaSolicitante').val() || '',
            EstatusOrden: $('#EstatusOrden').val() || '',
            FechaInicioExtrema: $('#FechaInicioExtrema').val() || '',
            HoraInicio: $('#HoraInicio').val() || '',
            UbicacionTecnica: $('#UbicacionTecnica').val() || '',
            TipoMantenimiento: $('#TipoMantenimiento').val() || '',
            TextoCorto: $('#TextoCorto').val() || '',

            // Datos del Equipo
            ClaseMantenimiento: $('#ClaseMantenimiento').val() || '',
            NombreEquipo: $('#NombreEquipo').val() || '',
            DescEquipo: $('#DescEquipo').val() || '',
            CentroCostos: $('#CentroCostos').val() || '',
            NumDocPmCalidad: $('#NumDocPmCalidad').val() || '',
            Linea: $('#Linea').val() || '',

            // Registro de Trabajo
            RegistroTrabajo: this.obtenerRegistroTrabajo(),
            Tecnicos: this.obtenerTecnicosAsignados(),
            Firmas: this.obtenerFirmas()
        };
    }

    // ============================
    // REGISTRO DE TRABAJO
    // ============================
    obtenerRegistroTrabajo() {
        return {
            HoraInicio: this.formatearFechaHora($('#HoraInicioTrabajo').val()),
            HoraFin: this.formatearFechaHora($('#HoraFin').val()),
            TextoSecuencia: $('#TextoSecuencia').val() || '',
            DuracionHrs: $('#DuracionHrs').val() || '',
            TiempoEspera: $('#TiempoEspera').val() || '',
            TiempoReparacion: $('#TiempoReparacion').val() || '',
            TiempoMuerto: $('#TiempoMuerto').val() || ''
        };
    }

    // ============================
    // TÉCNICOS ASIGNADOS
    // ============================
    obtenerTecnicosAsignados() {
        const tecnicos = [];
        $('#listaTecnicosAsignados .tecnico-badge').each(function () {
            const nombre = $(this).find('.tecnico-nombre').text().trim();
            const nomina = $(this).find('.tecnico-nomina').text().trim();
            if (nombre && nomina) {
                tecnicos.push({ nombre, nomina });
            }
        });
        return tecnicos;
    }

    // ============================
    // FIRMAS DIGITALES
    // ============================
    obtenerFirmas() {
        const extraerFirma = (canvasId, hiddenId, nombreId) => {
            let imagenBase64 = '';

            const hiddenVal = $(`#${hiddenId}`).val();
            if (hiddenVal && hiddenVal.trim() !== '') {
                imagenBase64 = hiddenVal;
            } else {
                const canvas = document.getElementById(canvasId);
                if (canvas) {
                    try {
                        const ctx = canvas.getContext('2d');
                        const pixelData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
                        const tieneContenido = pixelData.some(channel => channel !== 0);
                        if (tieneContenido) {
                            imagenBase64 = canvas.toDataURL('image/png');
                        }
                    } catch (e) {
                        console.warn(`⚠️ No se pudo leer canvas ${canvasId}:`, e);
                    }
                }
            }

            return {
                imagen: imagenBase64,
                nombre: $(`#${nombreId}`).val() || ''
            };
        };

        return {
            Realizo: extraerFirma('canvasRealizo', 'firmaRealizoData', 'nombreRealizo'),
            Superviso: extraerFirma('canvasSuperviso', 'firmaSupervisoData', 'nombreSuperviso'),
            Mantenimiento: extraerFirma('canvasMantenimiento', 'firmaMantenimientoData', 'nombreMantenimiento')
        };
    }

    // ============================
    // GENERAR HTML COMPLETO
    // ============================
    generarContenidoHTML(datos) {
        return `
            <div style="
                width: 202mm;
                margin: 0 auto;
                padding: 3mm;
                box-sizing: border-box;
                font-family: Arial, sans-serif;
                font-size: 11px;">

                <!-- HEADER -->
                <div style="background:#2b74c0; color:white; padding:15px; border-radius:8px; margin-bottom:20px;">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <div>
                            <img src="${this.logoUrl}" style="height:40px;">
                        </div>
                        <div style="text-align:right; font-size:10px;">
                            <div>
                                <strong>Fecha:</strong> ${DateUtils.obtenerFechaHora()}
                            </div>
                            <div style="margin-top:5px;">
                                <img src="${escapeHtml(datos.QR)}" style="width:70px;">
                            </div>
                        </div>
                    </div>
                </div>

                <!-- TIPO DE MANTENIMIENTO -->
                <div class="page-break-avoid" style="background-color: #f0f9ff; border-left: 4px solid #dc2626; padding: 15px; margin-bottom: 15px;">
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <span style="font-size: 24px;">🔧</span>
                        <div>
                            <p style="margin: 0; font-weight: bold; font-size: 13px;">MANTENIMIENTO MAQUINARIA E INSTALACIONES</p>
                            <p style="margin: 5px 0 0 0; font-size: 12px; color: #dc2626; font-weight: bold;">REPARACIÓN MANTENIMIENTO CORRECTIVO</p>
                        </div>
                    </div>
                </div>

                <!-- DATOS DE LA ORDEN -->
                <div class="page-break-avoid" style="border: 1px solid #e5e7eb; border-radius: 8px; padding: 15px; margin-bottom: 15px;">
                    <div style="background: #1976d2; color: white; padding: 8px; margin: -15px -15px 15px -15px; border-radius: 7px 7px 0 0; font-weight: bold; font-size: 10.5px;">
                        📋 DATOS DE LA ORDEN
                    </div>
                    <table style="width: 100%; border-collapse: collapse;">
                        ${this.generarFilaDetalle('Número de Orden', datos.NumeroOrden, 'Solicitante', datos.Solicitante)}
                        ${this.generarFilaDetalle('Número de Nómina', datos.NominaSolicitante, 'Estatus de la Orden', datos.EstatusOrden)}
                        ${this.generarFilaDetalle('Fecha Apertura OT', this.formatearFechaHora(datos.FechaInicioExtrema), 'Hora', datos.HoraInicio)}
                        ${this.generarFilaDetalle('Ubicación Técnica', datos.UbicacionTecnica, 'Tipo de Mantenimiento', datos.TipoMantenimiento)}
                    </table>

                    <!-- Texto Corto full width -->
                    <div style="padding: 8px 0; margin-top: 10px; border-top: 1px solid #e5e7eb;">
                        <strong style="font-size:9.5px;">📝 Texto Corto (Descripción de la Falla):</strong><br>
                        <div style="border: 1px solid #d1d5db; padding: 10px; background: #fffbeb; margin-top: 5px; border-radius: 4px; min-height: 40px; font-size: 10px;">
                            ${escapeHtml(datos.TextoCorto || '')}
                        </div>
                    </div>
                </div>

                <!-- DATOS DEL EQUIPO -->
                <div class="page-break-avoid" style="border: 1px solid #e5e7eb; border-radius: 8px; padding: 15px; margin-bottom: 15px;">
                    <div style="background: #1976d2; color: white; padding: 8px; margin: -15px -15px 15px -15px; border-radius: 7px 7px 0 0; font-weight: bold; font-size: 10.5px;">
                        ⚙️ DATOS DEL EQUIPO
                    </div>
                    <table style="width: 100%; border-collapse: collapse;">
                        ${this.generarFilaDetalle('Clase de Mantenimiento', datos.ClaseMantenimiento, 'Nombre Equipo', datos.NombreEquipo)}
                        ${this.generarFilaDetalle('Descripción Equipo', datos.DescEquipo, 'Centro de Costos', datos.CentroCostos)}
                        ${this.generarFilaDetalle('Número Doc PM Calidad', datos.NumDocPmCalidad, 'Línea', datos.Linea)}
                    </table>
                </div>

                <!-- REGISTRO DE TRABAJO -->
                  <div style="page-break-inside: avoid; break-inside: avoid;">
                ${this.generarSeccionRegistroTrabajo(datos.RegistroTrabajo, datos.Tecnicos)}
                 </div>

                 <!-- REGISTRO DE TIEMPOS DE CIERRE -->
                  <div style="page-break-inside: avoid; break-inside: avoid;">
                ${this.generarSeccionRegistroTiemposReparacion(datos.RegistroTrabajo)}
                 </div>

                <!-- FIRMAS -->
                <div style="page-break-inside: avoid; break-inside: avoid;">
                    ${this.generarSeccionFirmas(datos.Firmas)}
                </div>

            </div>
        `;
    }

    // ============================
    // HTML REGISTRO DE TRABAJO
    // ============================
    generarSeccionRegistroTrabajo(registro, tecnicos) {
        const tieneDatos = registro.HoraInicio || registro.HoraFin || registro.TextoSecuencia || registro.DuracionHrs;
        if (!tieneDatos && (!tecnicos || tecnicos.length === 0)) return '';

        const tecnicosHTML = tecnicos && tecnicos.length > 0 ? `
            <tr>
                <td colspan="2" style="padding: 8px; vertical-align: top;">
                    <strong style="font-size:9.5px;">👷 Técnicos Asignados:</strong><br>
                    <div style="margin-top: 6px; display: flex; flex-wrap: wrap; gap: 6px;">
                        ${tecnicos.map(t => `
                            <span style="
                                display: inline-flex; align-items: center; gap: 5px;
                                background: #eff6ff; border: 1px solid #bfdbfe;
                                border-radius: 20px; padding: 3px 10px; font-size: 9.5px; color: #1e40af;">
                                <strong>${escapeHtml(t.nomina)}</strong> ${escapeHtml(t.nombre)}
                            </span>
                        `).join('')}
                    </div>
                </td>
            </tr>
        ` : '';

        const textoHTML = registro.TextoSecuencia ? `
            <tr>
                <td colspan="2" style="padding: 8px; vertical-align: top;">
                    <strong style="font-size:9.5px;">📝 Actividad Realizada:</strong><br>
                    <div style="border: 1px solid #d1d5db; padding: 8px; background: #f9fafb; font-size: 10px; border-radius: 4px; margin-top: 4px; min-height: 40px;">
                        ${escapeHtml(registro.TextoSecuencia)}
                    </div>
                </td>
            </tr>
        ` : '';

        return `
            <div class="page-break-avoid" style="border: 1px solid #e5e7eb; border-radius: 8px; padding: 15px; margin-bottom: 15px;">
                <div style="background: #1976d2; color: white; padding: 8px; margin: -15px -15px 15px -15px; border-radius: 7px 7px 0 0; font-weight: bold; font-size: 10.5px;">
                    🔩 REGISTRO DE TRABAJO
                </div>
                <table style="width: 100%; border-collapse: collapse;">
                    ${this.generarFilaDetalle('⏰ Hora Inicio', registro.HoraInicio, '⏱️ Hora Fin', registro.HoraFin)}
                    ${registro.DuracionHrs ? this.generarFilaDetalle('⌛ Duración (Hrs)', registro.DuracionHrs, '', '') : ''}
                    ${tecnicosHTML}
                    ${textoHTML}
                </table>
            </div>
        `;
    }

    generarSeccionRegistroTiemposReparacion(registro) {
        const tieneDatos = registro.TiempoEspera || registro.TiempoReparacion || registro.TiempoMuerto;
        if (!tieneDatos) return '';
        return `
            <div class="page-break-avoid" style="border: 1px solid #e5e7eb; border-radius: 8px; padding: 15px; margin-bottom: 15px;">
                <div style="background: #1976d2; color: white; padding: 8px; margin: -15px -15px 15px -15px; border-radius: 7px 7px 0 0; font-weight: bold; font-size: 10.5px;">
                    🔩 REGISTRO DE TIEMPOS DE CIERRE
                </div>
                <table style="width: 100%; border-collapse: collapse;">
                    ${this.generarFilaDetalle('⏰ Tiempo Espera', registro.TiempoEspera, '⏱️ Tiempo Reparación', registro.TiempoReparacion)}
                    ${this.generarFilaDetalle('⏰ Tiempo Muerto', registro.TiempoMuerto, '', '')}
                </table>
            </div>
        `;
    }

    // ============================
    // HTML FIRMAS DIGITALES
    // ============================
    generarSeccionFirmas(firmas) {
        const firmaCard = (titulo, color, firma) => {
            const tieneImagen = firma.imagen && firma.imagen.trim() !== '';
            const tieneNombre = firma.nombre && firma.nombre.trim() !== '';

            return `
                <td style="width: 33.33%; padding: 8px; vertical-align: top;">
                    <div style="border: 2px solid ${color}; border-radius: 8px; overflow: hidden;">
                        <div style="background: ${color}; color: white; padding: 6px 10px; font-size: 9.5px; font-weight: bold;">
                            ${titulo}
                        </div>
                        <div style="padding: 8px; background: #f8f9fa; min-height: 80px; display: flex; align-items: center; justify-content: center;">
                            ${tieneImagen
                    ? `<img src="${escapeHtml(firma.imagen)}" alt="Firma ${escapeHtml(titulo)}" style="max-width: 100%; max-height: 80px; display: block;">`
                    : `<span style="font-size: 9px; color: #9ca3af; font-style: italic;">Sin firma</span>`
                }
                        </div>
                        <div style="padding: 6px 10px; border-top: 1px solid #e5e7eb; font-size: 9.5px; min-height: 28px;">
                            <strong>Nombre:</strong>
                            <span style="border-bottom: 1px solid #000; display: inline-block; min-width: 100px; padding: 1px 2px;">
                                ${tieneNombre ? escapeHtml(firma.nombre) : ''}
                            </span>
                        </div>
                    </div>
                </td>
            `;
        };

        return `
            <div class="page-break-avoid" style="border: 1px solid #e5e7eb; border-radius: 8px; padding: 15px; margin-bottom: 15px; page-break-inside: avoid; break-inside: avoid;">
                <div style="background: #1976d2; color: white; padding: 8px; margin: -15px -15px 15px -15px; border-radius: 7px 7px 0 0; font-weight: bold; font-size: 10.5px;">
                    ✍️ FIRMAS DIGITALES
                </div>
                <table style="width: 100%; border-collapse: collapse;">
                    <tr>
                        ${firmaCard('Técnico MTTO', '#1d4ed8', firmas.Realizo)}
                        ${firmaCard('Supervisor Producción', '#15803d', firmas.Superviso)}
                    </tr>
                </table>
            </div>
        `;
    }

    // ============================
    // MÉTODOS UTILITARIOS
    // ============================
    generarFilaDetalle(label1, valor1, label2, valor2) {
        const icon1 = this.obtenerIconoCampo(label1);
        const icon2 = this.obtenerIconoCampo(label2);
        if (label2 && valor2) {
            return `
                <tr>
                    <td style="width: 50%; padding: 8px; vertical-align: top;">
                        <strong style="font-size:9.5px;">${icon1} ${label1}:</strong><br>
                        <span style="font-size:10px; border-bottom: 1px solid #000; display: inline-block; min-width: 180px; padding: 2px;">
                            ${escapeHtml(valor1 || '')}
                        </span>
                    </td>
                    <td style="width: 50%; padding: 8px; vertical-align: top;">
                        <strong style="font-size:9.5px;">${icon2} ${label2}:</strong><br>
                        <span style="font-size:10px; border-bottom: 1px solid #000; display: inline-block; min-width: 180px; padding: 2px;">
                            ${escapeHtml(valor2 || '')}
                        </span>
                    </td>
                </tr>
                `;
        }
        else {
            return `
            <tr>
                <td style="width: 50%; padding: 8px; vertical-align: top;">
                    <strong style="font-size:9.5px;">${icon1} ${label1}:</strong><br>
                    <span style="font-size:10px; border-bottom: 1px solid #000; display: inline-block; min-width: 180px; padding: 2px;">
                        ${escapeHtml(valor1 || '')}
                    </span>
                </td>
            </tr>
            `;
        }
    }

    formatearFecha(fecha) {
        if (!fecha) return '';
        if (fecha.includes('-')) {
            const [anio, mes, dia] = fecha.split('-');
            return `${dia}/${mes}/${anio}`;
        }
        return fecha;
    }

    // "2026-09-30T10:45" | "30/09/2026 10:45:00" -> "30/09/2026 10:45"
    formatearFechaHora(valor) {
        if (!valor) return '';
        valor = String(valor).trim();

        let m = valor.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2}))?/);
        if (m) return `${m[3]}/${m[2]}/${m[1]}` + (m[4] ? ` ${m[4].padStart(2, '0')}:${m[5]}` : '');

        m = valor.match(/^(\d{2}\/\d{2}\/\d{4})(?:[T ](\d{1,2}):(\d{2}))?/);
        if (m) return m[1] + (m[2] ? ` ${m[2].padStart(2, '0')}:${m[3]}` : '');

        return valor;
    }

    obtenerOpcionesPDF() {
        const numeroOrden = document.getElementById('NumeroOrden')?.value || 'SIN_NUMERO';
        const fecha = new Date().toISOString().split('T')[0];
        return {
            margin: [4, 4, 4, 4],
            filename: `Orden_Mantenimiento_Correctivo_${numeroOrden}_${fecha}.pdf`,
            html2canvas: { scale: 1.5, useCORS: true, letterRendering: true },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
            pagebreak: {
                mode: ['avoid-all', 'css', 'legacy'],
                before: '.page-break-before',
                after: '.page-break-after',
                avoid: '.page-break-avoid'
            }
        };
    }

    obtenerIconoCampo(label) {
        const iconos = {
            'Número de Orden': '📄',
            'Solicitante': '👤',
            'Número de Nómina': '🪪',
            'Estatus de la Orden': '📊',
            'Fecha Inicio Extrema': '📅',
            'Hora': '⏰',
            'Ubicación Técnica': '📍',
            'Tipo de Mantenimiento': '🔧',
            'Clase de Mantenimiento': '⚙️',
            'Nombre Equipo': '🏭',
            'Descripción Equipo': '📝',
            'Centro de Costos': '💰',
            'Número Doc PM Calidad': '📋',
            'Línea': '📈',
            'Hora Inicio': '▶️',
            'Hora Fin': '⏹️'
        };
        return iconos[label] || '▪️';
    }
}

// ========================================
// GESTOR DE IMPRESIÓN PARA LISTADO MANTENIMIENTO CORRECTIVO
// ========================================
class PrintManagerMantenimiento {
    constructor(PdfManagerMantenimiento, MantenimientoManager) {
        this.PdfManagerMantenimiento = PdfManagerMantenimiento;
        this.MantenimientoManager = MantenimientoManager;
        this.logoUrl = `${window.location.origin}/Content/Images/LogoPTMWhite.png`;

        this.genericPrint = new PrintManagerGeneric({
            logoUrl: this.logoUrl,
            getDatosDelBoton: this.obtenerDatosDelBoton.bind(this),
            getDatosExtra: async (datos, btn, win) => {
                // cargar técnicos asignados
                const tecnicos = await this.MantenimientoManager.cargarTecnicosLista(datos.NumeroOrden, 'MC');
                return { TecnicosAsignados: (tecnicos || []).map(t => ({ nombre: t.Nombre, nomina: t.Nomina })) };
            },
            generarContenidoHTML: this.generarContenidoHTML.bind(this),
            obtenerEstilos: this.obtenerEstilos.bind(this),
            tituloTemplate: (d) => `Orden Correctiva - ${escapeHtml(d.NumeroOrden)}`
        });
    }

    inicializar() {
        console.log('✅ PrintManagerMantenimiento inicializado correctamente');
    }

    async prepararImpresionDirecta(btn) {
        // Delegar a manager genérico
        return this.genericPrint.prepararImpresionDirecta(btn);
    }

    imprimirOrdenMantenimiento(datos, ventanaImpresion) {
        try {

            const html = this.generarContenidoHTML(datos);

            this.printEngine.imprimir({
                html,
                titulo: `Orden Correctiva - ${escapeHtml(datos.NumeroOrden)}`,
                estilos: this.obtenerEstilos(), // 🔥 CLAVE
                autoClose: true,
                win: ventanaImpresion // 🔥 reutiliza la ventana
            });

        } catch (error) {
            console.error('Error al generar impresión:', error);
        }
    }

    obtenerDatosDelBoton(btn) {

        return {

            FechaImpresion: DateUtils.obtenerFechaHora(),

            NumeroOrden: btn.data('numeroorden') || '',
            Solicitante: btn.data('solicitante') || '',
            NominaSolicitante: btn.data('nominasolicitante') || '',
            EstatusOrden: btn.data('descestatusorden') || '',

            TipoMantenimiento: btn.data('tipomantenimiento') || '',
            ClaseMantenimiento: btn.data('clasemantenimiento') || '',

            NombreEquipo: btn.data('nombreequipo') || '',
            DescEquipo: btn.data('descripcionequipo') || '',
            CentroCostos: btn.data('centrocostos') || '',
            NumDocPmCalidad: btn.data('numerodocpmcalidad') || '',
            Linea: btn.data('lineaproduccion') || '',

            TextoCorto: btn.data('textocorto') || '',

            HoraInicio: btn.data('horaapertura') || '',
            HoraCierre: btn.data('horacierre') || '',

            AreaTecnica: btn.data('area') || '',

            // 🔥🔥🔥 TRABAJO REAL
            HoraInicioTrabajo: this.formatearFechaHora(btn.data('horainicio')),
            HoraFin: this.formatearFechaHora(btn.data('horafin')),
            DuracionHrs: btn.data('duracionhrs') || '',
            TextoSecuencia: btn.data('textosecuencia') || '',

            // ⚠️ aquí ojo
            TecnicosAsignados: [],

            Comentarios: ''
        };
    }

    obtenerTecnicosAsignados() {
        const tecnicos = [];
        $('#listaTecnicosAsignados .tecnico-badge').each(function () {
            const nombre = $(this).find('.tecnico-nombre').text().trim();
            const nomina = $(this).data('tecnico-nomina').text().trim();
            if (nombre && nomina) {
                tecnicos.push({ nombre, nomina });
            }
        });
        return tecnicos;
    }

    generarContenidoHTML(datos) {
        return `
    <div class="contenedor-principal">

        <div class="encabezado page-break-avoid">
    <div class="encabezado-contenido">

            <div class="encabezado-logo">
               <img src="${this.logoUrl}" alt="Logo PTM" />
            </div>

            <div class="encabezado-fecha">
                <div>
                    <strong>Fecha:</strong> ${escapeHtml(datos.FechaImpresion)}
                </div>
                <div style="margin-top:5px;">
                    <img src="${escapeHtml(datos.QR)}" style="width:70px;">
                </div>
            </div>

        </div>
    </div>

        <!-- TIPO DE MANTENIMIENTO -->
        <div class="banner-tipo page-break-avoid">
            <div class="banner-tipo-contenido">
                <div class="banner-tipo-icono">🔧</div>
                <div class="banner-tipo-texto">
                    <p class="banner-tipo-titulo">MANTENIMIENTO MAQUINARIA E INSTALACIONES</p>
                    <p class="banner-tipo-subtitulo">REPARACIÓN MANTENIMIENTO CORRECTIVO</p>
                </div>
            </div>
        </div>

        <!-- DATOS DE LA ORDEN -->
        <div class="seccion page-break-avoid">
            <div class="seccion-header">📋 DATOS DE LA ORDEN<br>🔧 ÁREA TÉCNICA ${escapeHtml(datos.AreaTecnica)}</div>
            <table class="tabla-detalles">
                ${this.generarFilaDetalle('Número de Orden', datos.NumeroOrden, 'Solicitante', datos.Solicitante)}
                ${this.generarFilaDetalle('Número de Nómina', datos.NominaSolicitante, 'Estatus de la Orden', datos.EstatusOrden)}
                ${this.generarFilaDetalle('Fecha Apertura OT', this.formatearFechaHora(datos.FechaInicioExtrema), 'Hora', datos.HoraInicio)}
                ${this.generarFilaDetalle('Scrap', '', 'Hora Cierre', '')}
                ${this.generarFilaDetalle('Ubicación Técnica', 'ÁREA ' + datos.AreaTecnica, 'Tipo de Mantenimiento', datos.TipoMantenimiento)}
            </table>
            
            <div class="texto-corto-contenedor">
                <span class="texto-corto-label">Texto Corto (Descripción de la Falla):</span>
                <div class="texto-corto-valor">${escapeHtml(datos.TextoCorto || 'N/A')}</div>
            </div>
        </div>

        <!-- DATOS DEL EQUIPO -->
        <div class="seccion page-break-avoid">
            <div class="seccion-header">⚙️ DATOS DEL EQUIPO</div>
            <table class="tabla-detalles">
                ${this.generarFilaDetalle('Clase de Mantenimiento', datos.ClaseMantenimiento, 'Nombre Equipo', datos.NombreEquipo)}
                ${this.generarFilaDetalle('Descripción Equipo', datos.DescEquipo, 'Centro de Costos', datos.CentroCostos)}
                ${this.generarFilaDetalle('Número Doc PM Calidad', datos.NumDocPmCalidad, 'Línea', datos.Linea)}
            </table>
        </div>

        <!-- TRABAJO REALIZADO -->
        ${datos.TextoSecuencia || (datos.TecnicosAsignados && datos.TecnicosAsignados.length > 0) ? `
        <div class="seccion page-break-avoid">
            <div class="seccion-header">🔧 TRABAJO REALIZADO</div>
            
            <table class="tabla-detalles">
                ${datos.HoraInicioTrabajo && datos.HoraFin ? this.generarFilaDetalle('Hora Inicio', datos.HoraInicioTrabajo, 'Hora Fin', datos.HoraFin) : ''}
                ${datos.DuracionHrs ? `
                <tr>
                    <td colspan="2">
                        <span class="campo-label">Duración:</span>
                        <span class="campo-valor">${escapeHtml(datos.DuracionHrs)} Hrs</span>
                    </td>
                </tr>
                ` : ''}
            </table>

            ${datos.TecnicosAsignados && datos.TecnicosAsignados.length > 0 ? `
            <div class="tecnicos-contenedor">
                <span class="tecnicos-label">Técnicos Asignados:</span>
                <div class="tecnicos-lista">
                    ${datos.TecnicosAsignados.map((tec, idx) => `
                        <div class="tecnico-item ${idx < datos.TecnicosAsignados.length - 1 ? 'tecnico-item-separador' : ''}">
                            👤 <strong>${escapeHtml(tec.nombre)}</strong> - Nómina: ${escapeHtml(tec.nomina)}
                        </div>
                    `).join('')}
                </div>
            </div>
            ` : ''}

            ${datos.TextoSecuencia ? `
            <div>
                <span class="tecnicos-label">Texto de Secuencia:</span>
                <div class="texto-corto-valor">${escapeHtml(datos.TextoSecuencia)}</div>
            </div>
            ` : ''}
        </div>
        ` : ''}

        <!-- ✅ COMENTARIOS -->
        <div class="seccion page-break-avoid">
            <div class="seccion-header">💬 COMENTARIOS</div>
            <div class="comentarios-valor">${escapeHtml(datos.Comentarios || '')}</div>
        </div>

        <!-- FOOTER -->
        <div class="footer">
            <p>🛡️ Sistema de Gestión de Mantenimiento - PTM © 2025</p>
        </div>
    </div>
`;
    }

    generarFilaDetalle(label1, valor1, label2, valor2) {

        const icon1 = this.obtenerIconoCampo(label1);
        const icon2 = this.obtenerIconoCampo(label2);

        return `
    <tr>
        <td>
            <span class="campo-label">
                ${icon1} ${label1}:
            </span>
            <span class="campo-valor">${escapeHtml(valor1)}</span>
        </td>

        <td>
            <span class="campo-label">
                ${icon2} ${label2}:
            </span>
            <span class="campo-valor">${escapeHtml(valor2)}</span>
        </td>
    </tr>
    `;
    }

    formatearFecha(fecha) {
        if (!fecha) return 'N/A';
        if (fecha.includes('-')) {
            const [anio, mes, dia] = fecha.split('-');
            return `${dia}/${mes}/${anio}`;
        }
        return fecha;
    }

    // "2026-09-30T10:45" | "30/09/2026 10:45:00" -> "30/09/2026 10:45"
    formatearFechaHora(valor) {
        if (!valor) return '';
        valor = String(valor).trim();

        let m = valor.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2}))?/);
        if (m) return `${m[3]}/${m[2]}/${m[1]}` + (m[4] ? ` ${m[4].padStart(2, '0')}:${m[5]}` : '');

        m = valor.match(/^(\d{2}\/\d{2}\/\d{4})(?:[T ](\d{1,2}):(\d{2}))?/);
        if (m) return m[1] + (m[2] ? ` ${m[2].padStart(2, '0')}:${m[3]}` : '');

        return valor;
    }

    obtenerIconoCampo(label) {

        const iconos = {
            'Número de Orden': '📄',
            'Solicitante': '👤',
            'Número de Nómina': '🪪',
            'Estatus de la Orden': '📊',
            'Fecha Inicio Extrema': '📅',
            'Hora': '⏰',
            'Scrap': '⚠️',
            'Hora Cierre': '🕓',
            'Ubicación Técnica': '📍',
            'Tipo de Mantenimiento': '🔧',
            'Clase de Mantenimiento': '⚙️',
            'Nombre Equipo': '🏭',
            'Descripción Equipo': '📝',
            'Centro de Costos': '💰',
            'Número Doc PM Calidad': '📋',
            'Línea': '📈',
            'Hora Inicio': '▶️',
            'Hora Fin': '⏹️'
        };

        return iconos[label] || '▪️';
    }

    obtenerEstilos() {
        return `
        * { margin: 0; padding: 0; box-sizing: border-box; }

        body { 
            font-family: Arial, sans-serif; 
            padding: 15px;
            background: white;
            color: #000;
        }

        @media print {
            @page { margin: 10mm; size: A4 portrait; }
            body { margin: 0; padding: 0; }
            .page-break-avoid { page-break-inside: avoid; break-inside: avoid; }
            .no-print { display: none !important; }
        }

        .contenedor-principal {
            width: 100%;
            max-width: 190mm;
            margin: 0 auto;
            font-size: 11px;
            line-height: 1.4;
        }

        .encabezado {
            background: #1976d2;
            color: white;
            padding: 12px;
            margin-bottom: 15px;
            border-radius: 6px;
        }

        .encabezado-contenido { display: table; width: 100%; }
        .encabezado-logo { display: table-cell; width: 100px; vertical-align: middle; }
        .encabezado-logo img { max-width: 100px; max-height: 40px; display: block; }
        .encabezado-fecha { display: table-cell; text-align: right; vertical-align: middle; font-size: 9px; }

        .banner-tipo {
            background-color: #f0f9ff;
            border-left: 4px solid #dc2626;
            padding: 12px;
            margin-bottom: 12px;
            border-radius: 4px;
        }

        .banner-tipo-contenido { display: table; width: 100%; }
        .banner-tipo-icono { display: table-cell; width: 30px; font-size: 20px; vertical-align: middle; }
        .banner-tipo-texto { display: table-cell; vertical-align: middle; padding-left: 8px; }

        .seccion {
            border: 1px solid #e5e7eb;
            border-radius: 6px;
            padding: 12px;
            margin-bottom: 12px;
        }

        .seccion-header {
            background: #1976d2;
            color: white;
            padding: 8px;
            margin: -12px -12px 12px -12px;
            border-radius: 5px 5px 0 0;
            font-weight: bold;
            font-size: 11px;
        }

        .tabla-detalles { width: 100%; border-collapse: collapse; font-size: 10px; }
        .tabla-detalles td { width: 50%; padding: 6px; vertical-align: top; }

        .campo-label { font-weight: bold; font-size: 9px; display: block; margin-bottom: 2px; }

        .campo-valor {
            border-bottom: 1px solid #000;
            display: inline-block;
            width: 95%;
            padding: 2px;
            font-size: 9px;
        }

        .texto-corto-contenedor { padding: 6px 0; margin-top: 8px; border-top: 1px solid #e5e7eb; }

        .texto-corto-label { font-weight: bold; font-size: 10px; display: block; margin-bottom: 4px; }

        .texto-corto-valor {
            border: 1px solid #d1d5db;
            padding: 8px;
            background: #fffbeb;
            border-radius: 3px;
            min-height: 30px;
            font-size: 9px;
        }

        .comentarios-valor {
            border: 1px solid #d1d5db;
            padding: 10px;
            background: #fffbeb;
            border-radius: 3px;
            min-height: 60px;
            font-size: 10px;
            white-space: pre-wrap;
        }

        .tecnicos-contenedor { margin-bottom: 12px; }

        .tecnicos-label {
            display: block;
            margin-bottom: 6px;
            color: #374151;
            font-weight: bold;
            font-size: 10px;
        }

        .tecnicos-lista {
            border: 1px solid #e5e7eb;
            padding: 8px;
            background: #f9fafb;
            border-radius: 3px;
            font-size: 9px;
        }

        .footer {
            border-top: 1px solid #e5e7eb;
            padding-top: 8px;
            margin-top: 12px;
            text-align: center;
            color: #6b7280;
            font-size: 8px;
        }
    `;
    }
}




