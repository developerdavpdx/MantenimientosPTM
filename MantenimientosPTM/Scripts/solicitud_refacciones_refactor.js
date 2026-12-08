// ========================================
// APLICACIÓN PRINCIPAL
// ========================================
class SolicitudRefaccionesApp {
    constructor() {
        this.URLBase = "Almacen";
        this.datos_usuario = GlobalUtil.getDatosUsuario();
        this.solicitudIdCounter = 6;
        this._isReloadingRefacciones = false;
        this.idsSeleccionado = [];

        this.datosSolicitanteOriginal = {
            nombre: '',
            numeroNomina: ''
        };

        this.busquedaSolicitantePendiente = null;

       
        // ✅ Guardar referencia para métodos enlazados
        this._recargarTablaSolicitudRefacciones = this._recargarTablaSolicitudRefacciones.bind(this);

        // ✅ Inicializar gestión de artículos (se pasa this como referencia)
        this.gestionArticulosMP = new GestionArticulosCustom(
            '#BuscarArticuloMP',
            '#sugerenciasArticulosMP',
            '#CodigoArticuloMP',
            '#DescripcionArticuloMP',
            '#bodyArticulosRefaccionMP',
            'Planeacion',
            'alertRefaccionContainer',
            '102,104', // 102 = INSUMOS, 104 = REFACCIONES
            false,
            this.datos_usuario
        );

        // ✅ Inicializar solicitudManager PASANDO this como referencia
        this.solicitudManager = new SolicitudManager(
            this.URLBase,
            this.datos_usuario,
            this  // ← Referencia a la app principal
        );

        // ✅ Exponer globalmente SOLO para debugging (opcional)
        // En producción no es necesario, pero lo dejamos controlado
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
            window.AppSolicitudRefacciones = this;
        }
    }

    inicializar() {
        UIManager.inicializarUI(this.datos_usuario[0]);
        this.solicitudManager.inicializar();
        this.configurarEventosFiltros();
        this.configurarEventos();
        this.initHubSolicitudRefacciones();

        console.log('✅ Sistema de Solicitud de Refacciones inicializado correctamente');
        console.log('Usuario:', this.datos_usuario[0]?.EMAIL);
    }

    configurarEventosFiltros() {
        // ✅ Cambio automático en fechas y planta
        const filtrarCallback = () => {
            const fechaInicio = $('#FiltroFechaInicio').val();
            const fechaFin = $('#FiltroFechaFin').val();

            if (fechaInicio && fechaFin) {
                const inicio = new Date(fechaInicio);
                const fin = new Date(fechaFin);
                if (inicio > fin) {
                    AlertManager.mostrar('La fecha de inicio no puede ser mayor a la fecha de fin.', 'warning');
                    return;
                }
            }

            this._recargarDataTable();
        };

        $('#FiltroFechaInicio, #FiltroFechaFin, #FiltroPlanta, #FiltroNivelUrgencia').on('change', filtrarCallback);

        // ✅ Orden de trabajo — solo al presionar Enter
        $('#FiltroOrdenTrabajo').on('keypress', (e) => {
            if (e.which === 13) {
                e.preventDefault();
                this._recargarDataTable();
            }
        });

        // ✅ Botón Aplicar
        $('#btnAplicarFiltros').on('click', filtrarCallback);

        // ✅ Botón Limpiar
        $('#btnLimpiarFiltros').on('click', () => {
            $('#FiltroOrdenTrabajo').val('');
            $('#FiltroNivelUrgencia').val('');

            // La planta del combo es de SOLO LECTURA (es la del usuario): al limpiar
            // se conserva, si no el listado mostraba OTs de otra planta.
            const plantaUsuario = (this.datos_usuario && this.datos_usuario[0])
                ? String(this.datos_usuario[0].PLANTA || '')
                : '';
            if (plantaUsuario) $('#FiltroPlanta').val(plantaUsuario);

            // Reponer el mes actual (el servidor usa el mes actual si las fechas van vacías,
            // pero el usuario no lo veía y no entendía por qué no aparecía una OT vieja).
            const hoy = new Date();
            const primero = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
            const ultimo = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
            const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            $('#FiltroFechaInicio').val(iso(primero));
            $('#FiltroFechaFin').val(iso(ultimo));

            this._recargarDataTable();
        });

        // ✅ Exportar el backorder de refacciones a Excel (respeta los filtros de pantalla)
        $('#btnExportarBackorder').on('click', () => {
            const exporter = new ExcelExporterBackorder(this.URLBase);
            exporter.exportarConFormato();
        });
    }

    configurarEventos() {
        // ✅ Guardar referencia para no perder el contexto
        const self = this;

        // Generar solicitud de compra (botón individual)
        $(document).on('click', '.btn-solicitud-compra', (e) => {
            self.solicitudManager.abrirModalSolicitudCompra($(e.currentTarget));
        });

        // ✅ Generar solicitud de compra con checkboxes (CORREGIDO)
        $(document).on('click', '#btnGenerarSolicitudCompra', async () => {
            await self._generarSolicitudCompraMultiple();
        });

        // Guardar refacción (cambiar artículo)
        $('#formIntercambiarRefaccionOT').on('submit', (e) => self.solicitudManager.cambiarRefaccionOT(e));

        // Solicitud de compra
        $('#formSolicitudCompra').on('submit', (e) => self.solicitudManager.enviarSolicitudCompra(e));

        // ✅ Botón de cambiar refacción (CORREGIDO - sin window.window)
        $(document).on('click', '.btn-change-ref', (e) => {
            e.preventDefault();
            const $btn = $(e.currentTarget);

            // Deshabilitado (completamente surtida o ya surtida parcialmente)
            if ($btn.hasClass('disabled') || $btn.prop('disabled')) return;
            if (!$btn.data('idsolicitud')) return;

            self.solicitudManager.IdSolicitudR = $btn.data('idsolicitud');
            self.solicitudManager.OrdenTrabajo = $btn.data('ordentrabajo');
            // El tipo actual se conserva como default en el select al reemplazar la refaccion
            self.gestionArticulosMP.TipoRefaccionDefault = String($btn.data('tipo') || 'IDONEO').toUpperCase();
            self.gestionArticulosMP.articulosAgregados = [];
            $("#bodyArticulosRefaccionMP").empty();
            $("#solicitarRefAlmModal").modal("show");
        });

        // ✅ Botón para marcar una refacción como NO SURTIDA (almacén)
        $(document).on('click', '.btn-no-surtir', (e) => {
            e.preventDefault();
            const $btn = $(e.currentTarget);

            // El botón puede venir deshabilitado (surtida/devuelta/cancelada): no hacer nada
            if ($btn.hasClass('disabled') || $btn.prop('disabled')) return;
            const idSolicitud = $btn.data('idsolicitud');
            if (!idSolicitud) return;

            self.solicitudManager.IdSolicitudR = idSolicitud;
            self.solicitudManager.OrdenTrabajo = $btn.data('ordentrabajo');
            self.solicitudManager.Refaccion = $btn.data('nombrearticulo');
            self.solicitudManager.marcarNoSurtido();
        });

        // ✅ Botón para marcar VARIAS refacciones como NO SURTIDAS (seleccionadas)
        $(document).on('click', '#btnNoSurtirSeleccionadas', (e) => {
            e.preventDefault();
            self.solicitudManager.marcarNoSurtidoSeleccionadas();
        });

        // Entrada de mercancía
        $(document).on('click', '.btn-entrada-mercancia', (e) => {
            self.solicitudManager.currentOC = {};
            self.solicitudManager.currentDocLinesOC = {};
            self.solicitudManager.clearModal("#entradaMercancia");

            const id = $(e.currentTarget).data('id');
            const fila = $(`#tablaSolicitudesRefacciones tr:has(button[data-id="${id}"])`);
            const Solicitante = fila.find('td:eq(7)').text();
            $("#nombre").val(Solicitante);
            self._initDateInputsEM();
            $('#entradaMercancia').modal('show');
        });

        // Guardar entrada de mercancía
        $("#SaveEM").on("click", () => {
            self.solicitudManager.guardarEntradaMercancia();
        });

        // Salida de mercancía
        $(document).on('click', '.btn-salida-mercancia', async (e) => {
            await self._abrirModalSalidaMercancia(e);
        });

        // ========================================
        // TRIGGER: ya no pre-filtramos, mandamos todo crudo al render
        // ========================================
        $(document).on('click', '#btnGenerarDevolucion, .btn-devolucion-mercancia', async (e) => {
            await self._abrirModalDevolucion(e);
        });

        // Contador de caracteres
        $(document).on('input', '#devolucionComentarios', function () {
            $('#contadorComentarios').text(this.value.length);
        });

        $('#devolucionMercancia').on('hidden.bs.modal', () => {
            $('#devolucionComentarios').val('').removeClass('is-invalid');
            $('#contadorComentarios').text(0);
        });

        // Guardar devolución (botón en modal de devolución)
        $(document).on('click', '#btnGuardarDevolucion', (e) => {
            e.preventDefault();
            const $btn = $(e.currentTarget);
            $btn.prop('disabled', true).html('<span class="spinner-border spinner-border-sm me-2"></span>Guardando...');
            // Delegar la lógica de armado de payload y envío
            self.guardarDevolucion($btn).finally(() => {
                // En caso de que postEntradaDevolucionMercancia no re-habilite
                $btn.prop('disabled', false).html('<i class="bi bi-floppy-fill me-1"></i> Guardar');
            });
        });

        // Limpiar y cerrar vale
        $("#btnLimpiarVale, #btnCerrarVale").on("click", () => {
            self.solicitudManager.limpiarFormulario();
        });

        // Guardar vale (salida o devolución)
        $("#btnGuardarVale").on("click", (e) => {
            self._guardarVale(e);
        });

        // Rechazo de devolución
        $("#btnRechazarDev").on("click", () => {

            let idsSeleccionado = this.solicitudManager.obtenerIdsSolicitudSeleccionadas();
            if (idsSeleccionado.length > 0) {
                $('#devolucionMercancia').modal('hide');
                $("#rechazoDevolucion").modal("show");
            }
            else
                AlertManager.mostrar('Debes seleccionar al menos una solicitud para continuar.', 'warning');
        });

        // Cancelar rechazo
        $("#btnCancelarRech").on("click", () => {
            $("#rechazoDevolucion").modal("hide");
            $('#devolucionMercancia').modal('show');
        });

        // Guardar rechazo
        $("#btnGuardarRech").on("click", () => {
            self._guardarRechazo();
        });

        // Checkboxes de artículos en salida
        $(document).on('change', '#chkSelAllArticulos', (e) => {
            const checked = $(e.currentTarget).is(':checked');
            $('#bodyArticulosSalida .chk-articuloSalida').prop('checked', checked);
            self.solicitudManager.actualizarContadorArticulos();
        });

        $(document).on('change', '.chk-articuloSalida', () => {
            self.solicitudManager.actualizarContadorArticulos();
        });

        //Eventos para busqueda de solicitantes
        $('#numEmpleado')
            .off('input blur')
            .on('input', function () {
                $(this).data('editado', true);
            })
            .on('blur', (e) => {
                const $el = $(e.currentTarget);

                if (!$el.data('editado')) return;
                $el.data('editado', false);

                this.busquedaSolicitanteDevPendiente =
                    self.solicitudManager.buscarDatosSolicitanteChangeDev('nomina', 'salida');
            });
    }

    // ========================================
    // MÉTODOS PRIVADOS DE LA APP (organizados)
    // ========================================

    _recargarDataTable() {
        if ($.fn.DataTable.isDataTable('#tablaSolicitudesRefacciones')) {
            $('#tablaSolicitudesRefacciones').DataTable().ajax.reload();
        } else {
            this.solicitudManager.llenarSolicitudesRefacciones();
        }
    }

    async _generarSolicitudCompraMultiple() {
        const checkedRows = $('#tablaSolicitudesRefacciones tbody .chk-solicitud:checked');

        if (checkedRows.length === 0) {
            AlertManager.mostrar('Debes seleccionar al menos una solicitud para continuar.', 'warning');
            return;
        }

        const otsUnicas = new Set();
        checkedRows.each(function () {
            const ordenTrabajo = $(this).data('ordentrabajo');
            if (ordenTrabajo) otsUnicas.add(ordenTrabajo);
        });

        if (otsUnicas.size === 0) {
            AlertManager.mostrar('No se encontró información de Orden de Trabajo.', 'warning');
            return;
        }

        GlobalUtil.mostrarLoader(true);

        try {
            const todosArticulos = [];
            for (const ot of otsUnicas) {
                const articulos = await this.solicitudManager.obtenerArticulosPorOT(ot);
                const pendientes = articulos.filter(art => art.ESTATUS === 'Pendiente');
                todosArticulos.push(...pendientes);
            }

            if (todosArticulos.length === 0) {
                AlertManager.mostrar('No hay artículos con estatus Pendiente en las órdenes de trabajo seleccionadas.', 'warning');
                return;
            }

            // Normalizar nombres de propiedades recibidas desde el servidor
            const solicitudesTransformadas = todosArticulos.map(art => ({
                idSolicitud: art.ID_SOLICITUD ?? art.IdSolicitud ?? art.idSolicitud ?? 0,
                ordenTrabajo: art.ORDEN_TRABAJO ?? art.OrdenTrabajo ?? art.ordenTrabajo ?? '',
                codigoRefaccion: art.REFACCION_SOLICITADA ?? art.RefaccionSolicitada ?? art.codigoRefaccion ?? '',
                refaccion: art.NOMBRE_ARTICULO ?? art.NombreArticulo ?? art.refaccion ?? '',
                cantidad: art.CANTIDAD ?? art.Cantidad ?? art.cantidad ?? 0,
                stock: art.STOCK ?? art.Stock ?? 0,
                minStock: art.MIN_STOCK ?? art.MinStock ?? art.minStock ?? 0,
                maxStock: art.MAX_STOCK ?? art.MaxStock ?? art.maxStock ?? 0,
                estatus: art.ESTATUS ?? art.estatus ?? ''
            }));

            this.solicitudManager.abrirModalSolicitudCompra(solicitudesTransformadas);
        } catch (error) {
            console.error('Error al obtener artículos:', error);
            AlertManager.mostrar('Error al obtener los artículos de las órdenes de trabajo.', 'warning');
        } finally {
            GlobalUtil.mostrarLoader(false);
        }
    }

    async _abrirModalSalidaMercancia(e) {
        const $btn = $(e.currentTarget);
        const solicita = $btn.data('solicita');
        const Nombresolicita = $btn.data('nombresolicita');
        const ordenTrabajo = $btn.data('ordentrabajo');
        const numeroempleado = $btn.data('numeroempleado');
        const departamento = $btn.data('departamento');

        this.datosSolicitanteOriginal = {
            nombre: Nombresolicita || '',
            numeroNomina: numeroempleado || ''
        };

        GlobalUtil.mostrarLoader(true);

        // Limpiar tablas
        $('#bodyArticulosSalida').html(`
            <tr>
                <td colspan="14" class="text-center text-muted py-4">
                    <div class="spinner-border spinner-border-sm text-primary me-2"></div>
                    Cargando artículos...
                </td>
            </tr>
        `);
        $('#contadorSeleccionados').text('0');
        $('#badgeTotalArticulos').text('0');
        $('#chkSelAllArticulos').prop('checked', false);

        try {
            const [articulos, objDepSucursal, objLastSM, salidas] = await Promise.all([
                this.solicitudManager.obtenerArticulosPorOT(ordenTrabajo),
                this.solicitudManager.getDepartamentoSucursalUser(solicita),
                this.solicitudManager.getLastSM(),
                this.solicitudManager.obtenerSalidasPorOrdenTrabajo(ordenTrabajo)
            ]);

            // Guardar datos del usuario
            this.solicitudManager.datosUsuarioSalida = {
                dept: objDepSucursal?.PrcCode || '',
                cedis: `${objDepSucursal?.Sucursal || ''}`,
                nombre: objDepSucursal?.Nombre || ''
            };

            // Solicitante sin centro de costos en SAP: avisar y forzar eleccion manual.
            // Antes el select de Departamento quedaba en la primera opcion y la salida
            // se enviaba con ese centro, que SAP rechazaba como invalido.
            if (!this.solicitudManager.datosUsuarioSalida.dept) {
                AlertManager.mostrar(
                    'El solicitante no tiene centro de costos (departamento) asignado en SAP. ' +
                    'Seleccione uno valido en la columna "Depto." antes de guardar la salida; ' +
                    'de lo contrario SAP rechazara el documento.',
                    'warning'
                );
            }

            // Renderizar tabla
            this.solicitudManager.renderTablaArticulosSalida(articulos, salidas);

            // Generar folio
            const fol = (objLastSM?.DocNum || 0) + 1;
            this.solicitudManager.setFolio(`SM-${fol}`);
            $("#numAjuste").val(fol);

            // Fecha actual
            const hoy = new Date().toISOString().split('T')[0];
            $('#fechaDia').val(hoy);

           

            //Datos del solicitante
            $('#solicitante').val(Nombresolicita || '');
            $('#numEmpleado').val(numeroempleado || '');
            $('#area').val(departamento || '');


            //Buscamos la informacion correcta del solicitante
            const datosSolicitante = await this.buscarDatosSolicitante(Nombresolicita, numeroempleado)

            //Se agregan los datos si encontro algo
            if (datosSolicitante) {
                $('#solicitante').val(datosSolicitante.datos.NOMBRE_COMPLETO || Nombresolicita || '');
                $('#numEmpleado').val(datosSolicitante.datos.NUM_NOMINA || numeroempleado || '');
                $('#area').val(datosSolicitante.datos.DEPARTAMENTO || departamento || '');

                // Actualizamos la referencia para evitar búsquedas repetidas
                this.datosSolicitanteOriginal = {
                    nombre: $('#solicitante').val(),
                    numeroNomina: $('#numEmpleado').val()
                };  
            }                      



            // Firmas
            await this.solicitudManager.llenarFirmas(datosSolicitante);

            $("#titleSalidaMercancia").text("Entrega de Materiales");
            $("#btnGuardarVale").attr("operacion", "SALIDA");
            $("#btnGuardarVale").attr("ordentrabajo", ordenTrabajo);
            $("#btnGuardarVale").attr("solicita", Nombresolicita);

            $('#salidaMercancia').modal('show');
        } catch (error) {
            console.error('Error al abrir salida:', error);
            AlertManager.mostrar('Error al cargar los datos.', 'warning');
        } finally {
            GlobalUtil.mostrarLoader(false);
        }
    }

    async _abrirModalDevolucion(e) {
        const $btn = $(e.currentTarget);
        const ot = $btn.data('ordentrabajo');
        const solicita = $btn.data('solicita');
        const Nombresolicita = $btn.data('nombresolicita');
        const numeroempleado = $btn.data('numeroempleado');
        const departamento = $btn.data('departamento');

        GlobalUtil.mostrarLoader(true);
        try {
            const [salidas, devoluciones] = await Promise.all([
                this.solicitudManager.obtenerSalidasPorOrdenTrabajo(ot),
                this.solicitudManager.obtenerDevolucionesPorOrdenTrabajo(ot)
            ]);

            if (!salidas || salidas.length === 0) {
                AlertManager.mostrar('No hay artículos disponibles para devolver.', 'info');
                return;
            }

            //Datos del solicitante
            $('#devolucionSolicitante').val(Nombresolicita || '');
            $('#devolucionNumEmpleado').val(numeroempleado || '');
            $('#devolucionArea').val(departamento || '');

            this.busquedaSolicitanteDevPendiente =
                this.solicitudManager.buscarDatosSolicitanteChangeDev('nomina','devolucion');

            // ✅ Ya no filtramos aquí: el render decide qué es editable
            this.solicitudManager.abrirModalDevolucion(salidas, devoluciones);

        } catch (error) {
            console.error('Error al obtener artículos atendidos:', error);
            AlertManager.mostrar('Error al obtener los artículos atendidos.', 'warning');
        } finally {
            GlobalUtil.mostrarLoader(false);
        }
    }

    //Buscar datos del solicitante
    async buscarDatosSolicitante(nombre, numeroNomina) {

        // Limpiar valores
        nombre = (nombre || '').toString().trim();
        numeroNomina = (numeroNomina || '').toString().trim();

        // Si no viene ni nómina ni nombre, no buscar
        if (!numeroNomina && !nombre) {
            return null;
        }

        try {

            const response = await $.ajax({
                url: `/${this.URLBase}/GetObtenerDatosSolicitante`,
                type: 'GET',
                data: {
                    planta: this.datos_usuario[0].PLANTA,
                    nombreSolicitante: nombre,
                    numeroNomina: numeroNomina
                }
            });

            // No encontró información
            if (!response.encontrado) {
                           
                return null;
            }

            return response;

        } catch (error) {

            
            AlertManager.mostrar('Error al buscar datos del solicitante:' + error, 'warning');
            return null;
        }
    }

    //Busquda de solicitante en salida de mercancia
    async buscarDatosSolicitanteChange(tipoBusqueda) {

        const nombre = ($('#solicitante').val() || '').toString().trim();
        const numeroNomina = ($('#numEmpleado').val() || '').toString().trim();

        let nombreBusqueda = '';
        let nominaBusqueda = '';

        if (tipoBusqueda === 'nombre') {

            nombreBusqueda = nombre;

        } else if (tipoBusqueda === 'nomina') {

            nominaBusqueda = numeroNomina;

        }

        if (!nombreBusqueda && !nominaBusqueda) {
            return;
        }

        const datosSolicitante = await this.buscarDatosSolicitante(
            nombreBusqueda,
            nominaBusqueda
        );

        if (datosSolicitante) {

            $('#solicitante').val(
                datosSolicitante.datos.NOMBRE_COMPLETO || ''
            );

            $('#numEmpleado').val(
                datosSolicitante.datos.NUM_NOMINA || ''
            );

            $('#area').val(
                datosSolicitante.datos.DEPARTAMENTO || ''
            );

            await this.solicitudManager.llenarFirmas(datosSolicitante);

        } else {

            $('#solicitante').val('');
            $('#numEmpleado').val('');
            $('#area').val('');

            await this.solicitudManager.llenarFirmas(null);

            AlertManager.mostrar(
                'No se encontró el solicitante ingresado. Verifique que el nombre o número de nómina sean correctos y que pertenezca a la misma planta.',
                'info'
            );
        }
    }

    async _guardarVale(e) {
        e.preventDefault();

        if (this.busquedaSolicitantePendiente) {
            await this.busquedaSolicitantePendiente;
            this.busquedaSolicitantePendiente = null;
        }

        const $btn = $(e.currentTarget);
        $btn.prop('disabled', true).html('<span class="spinner-border spinner-border-sm me-1"></span>Guardando...');

        const operacion = $btn.attr("operacion");
        const ordenTrabajo = $btn.attr("ordentrabajo");

        // Validar campos
        const solicitante = $("#solicitante").val().trim();
        const numEmpleado = $("#numEmpleado").val().trim();
        const area = $("#area").val().trim();
        const entrega = $("#firmaAlmacen").val();
        const autoriza = $("#firmaAutoriza").val();

        // ✅ A SAP (Reference2 / U_EMPLEADO) y a la bitácora va la ABREVIATURA del empleado
        //    (campo Pager en SAP), no el nombre completo. Sin abreviatura no se puede guardar:
        //    el movimiento de la bitácora no se puede registrar y la salida queda sin rastro.
        const entregaAbrev = String($("#firmaAlmacen option:selected").data('abreviatura'));
        const autorizaAbrev = String($("#firmaAutoriza option:selected").data('abreviatura'));

        const sinAbreviatura = [];
        if (entregaAbrev === '0') sinAbreviatura.push('el almacenista (Entrega)');
        if (autorizaAbrev === '0') sinAbreviatura.push('quien recibe (Autorización)');

        if (sinAbreviatura.length > 0) {
            AlertManager.mostrar(
                `No se puede guardar el vale: ${sinAbreviatura.join(' y ')} no tiene abreviatura configurada en SAP ` +
                '(campo Pager del empleado). Solicite a Sistemas que la capture en el maestro de empleados y vuelva a intentar.',
                'warning',
                'alertValeContainer'
            );
            $btn.prop('disabled', false).html('<i class="bi bi-floppy-fill me-1"></i> Guardar Vale');
            return;
        }

        if (!solicitante || !numEmpleado || !area || !entrega || !autoriza) {
            AlertManager.mostrar('Por favor complete los campos requeridos (Número de empleado, Área, Firma Entrega, Firma Autoriza)', 'warning', 'alertValeContainer');
            $btn.prop('disabled', false).html('<i class="bi bi-floppy-fill me-1"></i> Guardar Vale');
            return;
        }

        // Obtener artículos seleccionados
        let articulosValidos = true;
        const articulosSeleccionados = [];
        $("#bodyArticulosSalida tr").each(function () {
            const $fila = $(this);
            const $chk = $fila.find('.chk-articuloSalida');
            if ($chk.is(':checked')) {

                let Cantidad = $fila.find('.cantidadEditable').val()

                if (!Cantidad || Cantidad == "0") {
                    AlertManager.mostrar('Por favor especifique una cantidad valida para l@s artículos seleccionados.', 'warning', 'alertValeContainer');
                    $btn.prop('disabled', false).html('<i class="bi bi-floppy-fill me-1"></i> Guardar Vale');
                    articulosValidos = false;
                    return;
                }

                // ✅ No se puede entregar más de lo pendiente de surtir
                const pendienteSurtir = parseFloat($chk.data('cantidad')) || 0;
                if (parseFloat(Cantidad) > pendienteSurtir) {
                    AlertManager.mostrar(
                        `La cantidad a entregar de ${$chk.data('codigo') || 'un artículo'} (${Cantidad}) es mayor a lo pendiente de surtir (${pendienteSurtir}). ` +
                        'Si ya se generó la salida en SAP, primero regístrela o concilie el movimiento antes de volver a surtir.',
                        'warning',
                        'alertValeContainer'
                    );
                    $btn.prop('disabled', false).html('<i class="bi bi-floppy-fill me-1"></i> Guardar Vale');
                    articulosValidos = false;
                    return;
                }

                // Ninguna dimension de costeo puede ir vacia: SAP rechaza el documento
                // con "centro de costos invalido" (caso real: solicitante sin dept asignado).
                const Departamento = ($fila.find('.departamento').val() || '').trim();
                const Proceso = ($fila.find('.proceso').val() || '').trim();
                const Gastos = ($fila.find('.gastos').val() || '').trim();
                const Cedis = ($fila.find('.cedis').val() || '').trim();

                const faltante = [['Departamento', Departamento], ['Proceso', Proceso], ['Gastos', Gastos], ['Cedis', Cedis]]
                    .find(par => !par[1]);

                if (faltante) {
                    AlertManager.mostrar(
                        `No se puede guardar la salida: falta seleccionar el centro de costos "${faltante[0]}" en la fila de ${$chk.data('codigo') || 'un articulo'}. ` +
                        'Verifique que el solicitante tenga departamento asignado en SAP o elijalo manualmente.',
                        'warning',
                        'alertValeContainer'
                    );
                    $btn.prop('disabled', false).html('<i class="bi bi-floppy-fill me-1"></i> Guardar Vale');
                    articulosValidos = false;
                    return;
                }

                articulosSeleccionados.push({
                    IdSolicitud: $chk.data('idsolicitud'),
                    ItemCode: $chk.data('codigo'),
                    Cantidad: Cantidad,
                    Departamento: Departamento,
                    Proceso: Proceso,
                    Gastos: Gastos,
                    Cedis: Cedis,
                    AddAlm: $chk.data('addalm')
                });

                articulosValidos = true;
            }
        });

        if (!articulosValidos)
            return;

        if (articulosSeleccionados.length === 0) {
            AlertManager.mostrar('Seleccione al menos un artículo para continuar.', 'warning', 'alertValeContainer');
            $btn.prop('disabled', false).html('<i class="bi bi-floppy-fill me-1"></i> Guardar Vale');
            return;
        }

        const payload = {
            Planta: this.datos_usuario[0].PLANTA,
            Usuario: this.datos_usuario[0].EMAIL,
            IdEquipo: 1,
            IdMantenimiento: 1,
            Referencia: ordenTrabajo,
            OrdenTrabajo: ordenTrabajo,
            Contabilizacion: articulosSeleccionados,
            DataMovimiento: {
                Solicitante: solicitante,
                NumEmpleado: numEmpleado,
                Area: area,
                Entrega: entrega,
                Recibe: $("#firmaAutoriza").val()
            },
            NombreEmpleado: solicitante,
            AlmacenistaEntrega: entrega
        };

        this.solicitudManager.postCreateSalidaMercancia(payload, $btn);
    }

    // Construye payload desde el modal de devolución y envía la petición
    async guardarDevolucion($btn = null) {

        // Esperar búsqueda del solicitante si existe
        if (this.solicitudManager.busquedaSolicitanteDevPendiente) {
            await this.solicitudManager.busquedaSolicitanteDevPendiente;
            this.solicitudManager.busquedaSolicitanteDevPendiente = null;
        }     

        try {
            const items = [];

            // --- VALIDACIÓN DE CAMPOS DEL MODAL ---
            // ✅ MEJORADO: Validar explícitamente campos requeridos
            const solicitante = ($('#devolucionSolicitante').val() || '').toString().trim();
            const numEmpleado = ($('#devolucionNumEmpleado').val() || '').toString().trim();
            const area = ($('#devolucionArea').val() || '').toString().trim();
            const entrega = ($('#devolucionEntrega').val() || '').toString().trim();
            const recibe = ($('#devolucionRecibe').val() || '').toString().trim();
            const comentarios = ($('#devolucionComentarios').val() || '').toString().trim();

            //const entrega = ($('#devolucionEntrega').val() || $('#firmaAlmacen').val() || '').toString().trim();
            //const recibe = ($('#devolucionRecibe').val() || $('#firmaAutoriza').val() || '').toString().trim();

            // ✅ Validación individual con mensajes específicos
            if (!solicitante) {
                AlertManager.mostrar('Por favor ingrese el Solicitante.', 'warning', 'alertDevolucionContainer');
                $('#devolucionSolicitante').addClass('is-invalid').focus();
                if ($btn && $btn.length) {
                    $btn.prop('disabled', false).html('<i class="bi bi-floppy-fill me-1"></i> Guardar');
                }
                return;
            }

            if (!numEmpleado) {
                AlertManager.mostrar('Por favor ingrese el Número de Empleado.', 'warning', 'alertDevolucionContainer');
                $('#devolucionNumEmpleado').addClass('is-invalid').focus();
                if ($btn && $btn.length) {
                    $btn.prop('disabled', false).html('<i class="bi bi-floppy-fill me-1"></i> Guardar');
                }
                return;
            }

            if (!area) {
                AlertManager.mostrar('Por favor ingrese el Área.', 'warning', 'alertDevolucionContainer');
                $('#devolucionArea').addClass('is-invalid').focus();
                if ($btn && $btn.length) {
                    $btn.prop('disabled', false).html('<i class="bi bi-floppy-fill me-1"></i> Guardar');
                }
                return;
            }

            // ✅ Igual que en la salida: sin abreviatura (campo Pager) no se puede registrar
            const entregaAbrevDev = String($("#devolucionEntrega option:selected").data('abreviatura'));
            const recibeAbrevDev = String($("#devolucionRecibe option:selected").data('abreviatura'));

            const sinAbreviaturaDev = [];
            if (entregaAbrevDev === '0') sinAbreviaturaDev.push('el almacenista (Entrega)');
            if (recibeAbrevDev === '0') sinAbreviaturaDev.push('quien recibe (Recibe)');

            if (sinAbreviaturaDev.length > 0) {
                AlertManager.mostrar(
                    `No se puede guardar la devolución: ${sinAbreviaturaDev.join(' y ')} no tiene abreviatura configurada en SAP ` +
                    '(campo Pager del empleado). Solicite a Sistemas que la capture en el maestro de empleados y vuelva a intentar.',
                    'warning',
                    'alertDevolucionContainer'
                );
                if ($btn && $btn.length) {
                    $btn.prop('disabled', false).html('<i class="bi bi-floppy-fill me-1"></i> Guardar');
                }
                return;
            }

            if (!entrega) {
                AlertManager.mostrar('Por favor complete el campo Entrega.', 'warning', 'alertDevolucionContainer');
                $('#devolucionEntrega').addClass('is-invalid').focus();
                if ($btn && $btn.length) {
                    $btn.prop('disabled', false).html('<i class="bi bi-floppy-fill me-1"></i> Guardar');
                }
                return;
            }

            if (!recibe) {
                AlertManager.mostrar('Por favor complete el campo Recibe.', 'warning', 'alertDevolucionContainer');
                $('#devolucionRecibe').addClass('is-invalid').focus();
                if ($btn && $btn.length) {
                    $btn.prop('disabled', false).html('<i class="bi bi-floppy-fill me-1"></i> Guardar');
                }
                return;
            }

            let valido = true;

            $('#bodyArticulosDevolucion tr').each(function () {
                const $row = $(this);
                const $chk = $row.find('.chk-articulo-devolucion');

                // Si no hay checkbox, omitir
                if (!$chk.length) return;
                if (!$chk.is(':checked')) return;

                // ✅ Leer desde data-* del input (independiente del orden de columnas)
                const $input = $row.find('.cant-devolver');
                const idSolicitud = parseInt($chk.data('idsolicitud') || 0, 10);
                const ordenTrabajo = ($input.data('ordentrabajo') || $row.find('td:eq(3) .badge').text().trim() || '').toString();
                const codigo = ($input.data('codigo') || $row.find('td:eq(4) small').text().trim() || '').toString();
                const articulo = ($input.data('articulo') || $row.find('td:eq(5)').text().trim() || '').toString();
                const cantidadSolicitada = parseInt($input.data('cantidadsolicitada') || 0, 10);
                const cantidadSurtida = parseInt($input.data('cantidadsurtidabruta') || 0, 10);
                const cantidadDevolver = parseInt($input.val() || 0, 10);
                const maxDevolver = parseInt($input.attr('max') || 0, 10);
                const departamento = ($input.data('departamento') || '').toString();
                const proceso = ($input.data('proceso') || '').toString();
                const gastos = ($input.data('gastos') || '').toString();
                const cedis = ($input.data('cedis') || '').toString();

                // ✅ No se puede devolver más de lo disponible (surtido - ya devuelto)
                if (cantidadDevolver > maxDevolver) {
                    AlertManager.mostrar(
                        `No se puede devolver ${cantidadDevolver} pza(s) de ${codigo}: solo hay ${maxDevolver} disponible(s) para devolver.`,
                        'warning',
                        'alertDevolucionContainer'
                    );
                    valido = false;
                    return false;
                }

                items.push({
                    IdSolicitud: idSolicitud,
                    OrdenTrabajo: ordenTrabajo,
                    Codigo: codigo,
                    Articulo: articulo,
                    CantidadSolicitada: cantidadSolicitada,
                    CantidadSurtida: cantidadSurtida,
                    CantidadDevolver: cantidadDevolver,
                    Departamento: departamento,
                    Proceso: proceso,
                    Gastos: gastos,
                    Cedis: cedis
                });
            });

            if (!valido) return;

            if (items.length === 0) {
                AlertManager.mostrar('Debes seleccionar al menos un artículo para devolver.', 'warning', 'alertDevolucionContainer');
                return;
            }

            // Validar cantidades
            for (const it of items) {
                if (!it.CantidadDevolver || it.CantidadDevolver <= 0) {
                    AlertManager.mostrar('Ingrese cantidad a devolver mayor a 0 en los artículos seleccionados.', 'warning', 'alertDevolucionContainer');
                    return;
                }
            }

           

            // ✅ Limpiar clases de error si todas las validaciones pasaron
            $('#devolucionSolicitante, #devolucionNumEmpleado, #devolucionArea, #devolucionEntrega, #devolucionRecibe, #devolucionComentarios')
                .removeClass('is-invalid');

            // Armar DataMovimiento desde inputs del modal (usando los valores validados)
            const dataMovimiento = {
                Solicitante: solicitante,
                NumEmpleado: numEmpleado,
                Area: area,
                Entrega: entrega,
                Recibe: recibe,
                Comentarios: comentarios
            };

            const payload = {
                Articulos: items,
                DataMovimiento: dataMovimiento,
                Referencia: $('#numAjuste').val() || $('#valeFolio').text().trim() || '',
                OrdenTrabajo: items[0].OrdenTrabajo || '',
                Planta: this.datos_usuario[0].PLANTA || '',
            };

            // Enviar
            const okdev = await this.solicitudManager.postEntradaDevolucionMercancia(payload, $btn);

            // Si todo OK, cerrar modal
            if (okdev) {
                $('#devolucionMercancia').modal('hide');
            }

        } catch (err) {
            console.error('Error en guardarDevolucion:', err);
            AlertManager.mostrar('Error al procesar la devolución.', 'warning', 'alertDevolucionContainer');
            if ($btn && $btn.length) {
                $btn.prop('disabled', false).html('<i class="bi bi-floppy-fill me-1"></i> Guardar');
            }
        }
    }

    _guardarRechazo() {
        const $btn = $("#btnGuardarRech");
        $btn.prop('disabled', true).html('<span class="spinner-border spinner-border-sm me-1"></span>Guardando...');

        const motivo = $("#motivoRech").val();
        if (!motivo) {
            AlertManager.mostrar('Por favor selecciona el motivo de rechazo.', 'warning');
            $btn.prop('disabled', false).html('<i class="bi bi-floppy-fill me-1"></i> Aceptar');
            return;
        }

        // ✅ NUEVO: Obtener IDs seleccionados
        const idsSeleccionados = this.solicitudManager.obtenerIdsSolicitudSeleccionadas();
        if (idsSeleccionados.length === 0) {
            AlertManager.mostrar('Debes seleccionar al menos una solicitud para continuar.', 'warning');
            $btn.prop('disabled', false).html('<i class="bi bi-floppy-fill me-1"></i> Aceptar');
            return;
        }

        const formData = new FormData();
        formData.append("Motivo", motivo);
        formData.append("Comentario", $("#CommentRech").val().trim());
        // ✅ NUEVO: Enviar array de IDs como JSON
        formData.append("IdsSeleccionados", JSON.stringify(idsSeleccionados));

        if (window.imagenesRutina && window.imagenesRutina.length > 0) {
            window.imagenesRutina.forEach((file) => {
                formData.append('files', file);
            });
        }

        $.ajax({
            url: `/${this.URLBase}/GuardarRechazoDevolucion`,
            type: "POST",
            data: formData,
            processData: false,
            contentType: false,
            success: (response) => {
                if (response.Status === "OK") {
                    AlertManager.mostrar('Rechazo registrado correctamente.', 'success');
                    $("#rechazoDevolucion").modal("hide");
                    this.solicitudManager.clearModal("#rechazoDevolucion");
                    this._recargarDataTable();
                } else {
                    AlertManager.mostrar(response.Message || 'Error al guardar el rechazo.', 'warning');
                }
            },
            error: () => {
                AlertManager.mostrar('Error al conectar con el servidor.', 'warning');
            },
            complete: () => {
                $btn.prop('disabled', false).html('<i class="bi bi-floppy-fill me-1"></i> Aceptar');
            }
        });
    }

    _initDateInputsEM() {
        const hoy = new Date().toISOString().split('T')[0];
        $('#FechaCount').val(hoy);
        $('#FechaDoc').val(hoy);
    }

    _recargarTablaSolicitudRefacciones() {
        if (this._isReloadingRefacciones) return;

        this._isReloadingRefacciones = true;

        // Cerrar modales abiertos
        $('.modal.show').modal('hide');

        if ($.fn.DataTable.isDataTable('#tablaSolicitudesRefacciones')) {
            $('#tablaSolicitudesRefacciones').DataTable().ajax.reload(() => {
                this._isReloadingRefacciones = false;
            }, false);
        } else {
            this.solicitudManager.llenarSolicitudesRefacciones();
            this._isReloadingRefacciones = false;
        }
    }

    // ========================================
    // SIGNALR MANAGER
    // ========================================
    initHubSolicitudRefacciones() {
        const self = this;
        const hub = $.connection.mantenimientoHub;
        let reconnectDelay = 5000;

        const miRol = this.datos_usuario[0]?.TIPOUSUARIO || '';
        const debeRecibirAviso = (rolQueCambio) => miRol !== rolQueCambio;

        let modalActualizacion = null;
        const $modalEl = document.getElementById('actualizacionRefaccionesModal');

        if ($modalEl) {
            modalActualizacion = new bootstrap.Modal($modalEl, { backdrop: 'static', keyboard: false });
            const btnConfirmar = document.getElementById('btnConfirmarActualizacion');
            if (btnConfirmar) {
                btnConfirmar.addEventListener('click', () => {
                    modalActualizacion.hide();
                    self._recargarTablaSolicitudRefacciones();
                });
            }
        }

        hub.client.actualizarTablaSolicitudRefacciones = function (rolQueCambio) {
            console.warn("📡 Actualización refacciones recibida | Origen:", rolQueCambio || "desconocido");

            if (!debeRecibirAviso(rolQueCambio)) {
                console.info("🔕 Aviso ignorado — no corresponde a este rol:", miRol);
                return;
            }

            if ($modalEl && $modalEl.classList.contains('show')) return;
            if (self._isReloadingRefacciones) return;

            if (modalActualizacion) {
                modalActualizacion.show();
            } else {
                self._recargarTablaSolicitudRefacciones();
            }
        };

        $.connection.hub.start({
            transport: ['webSockets', 'longPolling']
        }).done(function () {
            console.log("✅ SignalR Refacciones conectado | Rol:", miRol);
        }).fail(function (error) {
            console.error("❌ Error al conectar SignalR Refacciones:", error);
        });

        $.connection.hub.reconnecting(function () {
            console.warn("🔄 SignalR Refacciones reconectando...");
        });

        $.connection.hub.reconnected(function () {
            console.info("✅ SignalR Refacciones reconectado | Rol:", miRol);
            self._recargarTablaSolicitudRefacciones();
            reconnectDelay = 5000;
        });

        $.connection.hub.disconnected(function () {
            console.error("❌ SignalR Refacciones desconectado");
            setTimeout(function () {
                console.warn(`🔁 Reintentando conexión en ${reconnectDelay / 1000}s...`);
                $.connection.hub.start();
                reconnectDelay = Math.min(reconnectDelay * 2, 30000);
            }, reconnectDelay);
        });
    }
}

// ========================================
// GESTOR DE SOLICITUDES
// ========================================
class SolicitudManager {
    constructor(URLBase, datos_usuario, appPrincipal) {
        this.URLBase = URLBase;
        this.datos_usuario = datos_usuario;
        this.appPrincipal = appPrincipal;  // ✅ Referencia a la app principal

        // ✅ Propiedades inicializadas
        this.IdSolicitudR = "";
        this.OrdenTrabajo = "";
        this.Refaccion = "";
        this.currentOC = {};
        this.currentDocLinesOC = {};
        this.datosUsuarioSalida = {};
        this.ListDepartamentos = [];
        this.ListProcesos = [];
        this.ListGastos = [];
        this.ListCedis = [];
        this.solicitudesSeleccionadas = [];
        this.articulosAtendidos = [];

        // ✅ Mapeo de equipos por OT
        this.otEquipos = {
            'OT-005': 'ENS-100',
            'OT-008': 'MEZ-850',
            'OT-012': 'HORNO-7G',
            'OT-018': 'ML-2200',
            'OT-022': 'CNC-789-XF',
            'OT-025': 'ROB-6AX',
            'OT-028': 'EMP-345'
        };

        // ✅ Nombres para autocomplete
        this.nombresClientes = ["Juan Pérez", "María López", "Carlos Ramírez", "Ana Torres"];

        // ✅ Bind de métodos que se usan como callbacks
        this.actualizarContadorArticulos = this.actualizarContadorArticulos.bind(this);
        this.llenarSolicitudesRefacciones = this.llenarSolicitudesRefacciones.bind(this);

        this.busquedaSolicitanteDevPendiente = null;
        this.cargaFirmasPendiente = null;
    }

    inicializar() {
        this.configurarEventosGestionArticulos();
        this.configurarAutoCompletados();
        this.llenarSolicitudesRefacciones();
        this.obtenerCentrosCostos();  // ← AGREGAR ESTA LÍNEA
        console.log('✅ SolicitudManager inicializado correctamente');
    }

    // ========================================
    // DATATABLE - SOLICITUDES REFACCIONES
    // ========================================

    llenarSolicitudesRefacciones() {
        try {
            $('#filaVacia').remove();

            if ($.fn.DataTable.isDataTable('#tablaSolicitudesRefacciones')) {
                $('#tablaSolicitudesRefacciones').DataTable().destroy();
            }

            const calcularHeaderOffset = () => {
                if (window.innerWidth < 768) return 160;
                if (window.innerWidth < 1400) return 150;
                return 113;
            };

            const table = $('#tablaSolicitudesRefacciones').DataTable({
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
                        renderer: (api, rowIdx, columns) => this._renderDetallesResponsive(columns)
                    }
                },
                ajax: {
                    url: `/${this.URLBase}/GetSolicitudesRefacciones`,
                    type: "POST",
                    dataType: "json",
                    beforeSend: () => GlobalUtil.mostrarLoader(true),
                    complete: () => GlobalUtil.mostrarLoader(false),
                    data: (d) => {
                        return $.extend({}, d, {
                            "FiltroFechaInicio": $("#FiltroFechaInicio").val() || null,
                            "FiltroFechaFin": $("#FiltroFechaFin").val() || null,
                            "FiltroOrdenTrabajo": $("#FiltroOrdenTrabajo").val() || null,
                            "FiltroPlanta": $("#FiltroPlanta").val() || null,
                            "FiltroNivelUrgencia": $("#FiltroNivelUrgencia").val() || null,
                        });
                    },
                    dataSrc: (json) => json.data
                },
                columns: this._getColumnDefs(),
                columnDefs: this._getColumnDefsConfig(),
                ordering: false,
                info: true,
                bPaginate: true,
                pageLength: 50,
                lengthMenu: [[10, 25, 50, 100, 200], [10, 25, 50, 100, 200]],
                language: {
                    lengthMenu: "Mostrar _MENU_ registros",
                    zeroRecords: "No se encontraron solicitudes",
                    info: "Registros del _START_ al _END_ de un total de _TOTAL_ registros",
                    infoEmpty: "Registros del 0 al 0 de un total de 0 registros",
                    infoFiltered: "(filtrado de un total de _MAX_ registros)",
                    oPaginate: {
                        sFirst: "Primero",
                        sLast: "Último",
                        sNext: "Siguiente",
                        sPrevious: "Anterior"
                    },
                    sProcessing: "Cargando datos, por favor espere...",
                    emptyTable: "No hay solicitudes disponibles"
                },
                createdRow: (row, data) => {
                    $(row).attr('data-orden-trabajo', data.OrdenTrabajo);
                    $(row).attr('data-estatus', data.Estatus);
                },
                drawCallback: () => {
                    table.columns.adjust();
                    this._configurarEventosDataTable();
                }
            });

            // ✅ Manejar resize de ventana
            $(window).off('resize.solicitudes').on('resize.solicitudes', () => {
                if ($.fn.DataTable.isDataTable('#tablaSolicitudesRefacciones')) {
                    const nuevoOffset = calcularHeaderOffset();
                    $('#tablaSolicitudesRefacciones').DataTable().fixedHeader.headerOffset(nuevoOffset);
                    $('#tablaSolicitudesRefacciones').DataTable().fixedHeader.adjust();
                }
            });

            return table;

        } catch (error) {
            AlertManager.mostrar('No es posible mostrar las solicitudes: ' + error, 'warning');
            console.error('Error en llenarSolicitudesRefacciones:', error);
        }
    }

    // ========================================
    // CONFIGURACIÓN DE AUTOCOMPLETADOS
    // ========================================

    configurarAutoCompletados() {
        // ✅ Autocomplete de nombres de clientes
        // Nota: el input #nombre no existe en esta vista (SolicitudRefacciones), solo el contenedor #acNombre.
        // Se condiciona para no invocar createAutoComplete con elementos vacíos (evita el warning en consola).
        const inputNombre = $("#nombre");
        const listaNombre = $("#acNombre");
        if (inputNombre.length && listaNombre.length) {
            UIManager.createAutoComplete(inputNombre, listaNombre, this.nombresClientes);
        }

        // ✅ Autocomplete de órdenes de compra
        UIManager.createAutoCompleteAjax(
            $("#ordenCompra"),
            $("#acOC"),
            `/${this.URLBase}/GetOrdenCompraFilter`,
            (item) => {
                console.log("OC Seleccionada:", item);
                $("#nombreProv").val(item.CardName);
                $("#codigoProv").val(item.CardCode);
                this.currentOC = item;
                this.getDetalleOC(item.DocEntry);
            },
            (item) => {
                return `
                    <div class="d-flex justify-content-between">
                        <span>${item.DocNum}</span>
                        <small class="text-muted">Proveedor ${item.CardCode}</small>
                    </div>
                `;
            },
            "DocNum"
        );
    }

    configurarEventosGestionArticulos() {
        // ✅ CORREGIDO: Usar appPrincipal en lugar de window
        $('#BuscarArticuloMP').on('input', (e) => {
            const query = $(e.target).val().trim();
            if (query.length >= 2) {
                this.appPrincipal.gestionArticulosMP.buscarArticulos(
                    query,
                    this.datos_usuario[0].EMAIL,
                    0
                );
            } else {
                this.appPrincipal.gestionArticulosMP.ocultarSugerencias();
            }
        });

        // ✅ Click fuera para cerrar sugerencias
        $(document).on('click', (e) => {
            if (!$(e.target).closest('#BuscarArticuloMP, #sugerenciasArticulosMP').length) {
                this.appPrincipal.gestionArticulosMP.ocultarSugerencias();
            }
        });
        //Validacion de cantidades en salidas
        $(document).on('input', '.cantidadEditable', function () {

            const $input = $(this);

            clearTimeout($input.data('timer'));

            const timer = setTimeout(() => {

                const cantidad = parseInt($input.val()) || 0;
                const maximo = parseInt($input.attr('max')) || 0;

                if (cantidad > maximo) {

                    $input.val(maximo);

                    AlertManager.mostrar(
                        `La cantidad máxima permitida es ${maximo} de acuerdo a la cantidad pediente de surtir`,
                        'warning'
                    );
                }

            }, 1000);

            $input.data('timer', timer);
        });
    }

    // ========================================
    // MÉTODOS DE OBTENCIÓN DE DATOS (API)
    // ========================================

    async obtenerArticulosPorOT(ordenTrabajo) {
        try {
            const PLANTA = this.datos_usuario[0].PLANTA;
            const response = await $.ajax({
                url: `/${this.URLBase}/GetArticulosPorOrdenTrabajo`,
                method: 'GET',
                data: { ordenTrabajo, planta: PLANTA },
                //Estatus: "ELIMINADA,Cerrada"
                dataType: 'json'
            });

            if (response.Status === 'OK') {
                return JSON.parse(response.Data);
            }
            AlertManager.mostrar(response.Message || 'Error al obtener artículos.', 'warning');
            return [];
        } catch (error) {
            console.error('Error al obtener artículos por OT:', error);
            AlertManager.mostrar('No fue posible obtener los artículos de la orden de trabajo.', 'warning');
            return [];
        }
    }

    async getLastSM() {
        try {
            const response = await $.ajax({
                url: `/${this.URLBase}/GetLastDocEntrySM`,
                method: 'GET',
                dataType: 'json'
            });

            if (response.Status === "OK") {
                const data = JSON.parse(response.Data);
                return data[0] || {};
            }
            return {};
        } catch (error) {
            console.error('Error al obtener último SM:', error);
            return {};
        }
    }

    async getDepartamentoSucursalUser(correo) {
        try {
            const response = await $.ajax({
                url: `/${this.URLBase}/GetDepSucursalUser`,
                method: 'GET',
                data: { email: correo },
                dataType: 'json'
            });

            if (response.Status === "OK") {
                const data = JSON.parse(response.Data);
                return data[0] || {};
            }
            return {};
        } catch (error) {
            console.error('Error al obtener departamento:', error);
            return {};
        }
    }

    async obtenerSalidasPorOrdenTrabajo(ordenTrabajo) {
        try {
            const response = await $.ajax({
                url: `/${this.URLBase}/GetSalidasPorOrdenTrabajo`,
                method: 'GET',
                data: { ordenTrabajo },
                dataType: 'json'
            });

            console.log("salidas:" + response.Data);

            if (response.Status === 'OK') {
                return JSON.parse(response.Data);
            }
            return [];
        } catch (error) {
            console.error('Error al obtener salidas por OT:', error);
            return [];
        }
    }

    async obtenerDevolucionesPorOrdenTrabajo(ordenTrabajo) {
        try {
            const response = await $.ajax({
                url: `/${this.URLBase}/GetDevolucionesPorOrdenTrabajo`,
                method: 'GET',
                data: { ordenTrabajo },
                dataType: 'json'
            });

            console.log("devoluciones:" + response.Data);

            if (response.Status === 'OK') {
                return JSON.parse(response.Data);
            }
            return [];
        } catch (error) {
            console.error('Error al obtener salidas por OT:', error);
            return [];
        }
    }

    async obtenerCentrosCostos() {
        try {
            const [departamentos, procesos, gastos, cedis] = await Promise.all([
                this.getCentroCostos(1),
                this.getCentroCostos(2),
                this.getCentroCostos(3),
                this.getCentroCostos(4)
            ]);
            this.ListDepartamentos = departamentos;
            this.ListProcesos = procesos;
            this.ListGastos = gastos;
            this.ListCedis = cedis;

            console.log('Centros de costo cargados:', { procesos: procesos.length, gastos: gastos.length });

        } catch (error) {
            console.error('Error al obtener centros de costo:', error);
            this.ListDepartamentos = [];
            this.ListProcesos = [];
            this.ListGastos = [];
            this.ListCedis = [];

        }
    }

    async getDetalleOC(docEntry) {
        try {
            const response = await $.ajax({
                url: `/${this.URLBase}/GetOrdenDetalleOC`,
                method: 'GET',
                data: { DocEntry: docEntry },
                dataType: 'json'
            });

            if (response.Status === "OK") {
                this.currentDocLinesOC = JSON.parse(response.Data);
                this.llenarTablaOC(this.currentDocLinesOC);
            }
        } catch (error) {
            console.error('Error al obtener detalle de OC:', error);
            AlertManager.mostrar('No es posible obtener el detalle de la orden de compra.', 'warning');
        }
    }

    async getCentroCostos(idcc) {
        try {
            const response = await $.ajax({
                url: `/${this.URLBase}/GetCentroCostos`,
                method: 'GET',
                data: { dimCode: idcc },
                dataType: 'json'
            });

            if (response.Status === "OK") {
                return JSON.parse(response.Data);
            }
            return [];
        } catch (error) {
            console.error('Error al obtener centro de costos:', error);
            return [];
        }
    }

    // ========================================
    // MÉTODOS DE UTILIDAD GENERAL
    // ========================================

    actualizarContadorArticulos() {
        const total = $('#bodyArticulosSalida .chk-articuloSalida').length;
        const seleccionados = $('#bodyArticulosSalida .chk-articuloSalida:checked').length;

        $('#contadorSeleccionados').text(seleccionados);
        $('#chkSelAllArticulos').prop('checked', total > 0 && total === seleccionados);
        $('#chkSelAllArticulos').prop('indeterminate', seleccionados > 0 && seleccionados < total);
    }

    setFolio(folio) {
        $('#valeFolio').text('# ' + folio);
    }

    clearModal(modalId) {
        const $modal = $(modalId);
        if (!$modal.length) return;

        $modal.find('input, textarea, select').each(function () {
            const $el = $(this);
            if ($el.is(':checkbox') || $el.is(':radio')) {
                $el.prop('checked', false);
            } else if ($el.is('select')) {
                $el[0].selectedIndex = 0;  // ✅ Esto está bien
            } else if (!$el.prop('readonly') && !$el.hasClass('cantidadEditable')) {
                $el.val('');
            }
        });

        $modal.find('.list-group').empty().addClass('d-none');
        $modal.find('.is-invalid, .is-valid').removeClass('is-invalid is-valid');
        $modal.find('table tbody').empty();

        // ✅ CORREGIDO: Buscar cualquier contenedor de alerta, no solo '.alert-container'
        $modal.find('[class*="alert"]').empty();
    }

    limpiarFormulario() {
        $('#frmVale')[0]?.reset();
        $('#bodyArticulosSalida').html(`
            <tr>
                <td colspan="14" class="text-center text-muted py-4">
                    <i class="bi bi-info-circle me-1"></i>Seleccione una solicitud para ver los artículos
                </td>
            </tr>
        `);
        $('#contadorSeleccionados').text('0');
        $('#badgeTotalArticulos').text('0');
        $('#chkSelAllArticulos').prop('checked', false);
        this.setFolio('000000');
    }

    // ========================================
    // MÉTODO PARA CAMBIAR REFACCIÓN (CORREGIDO)
    // ========================================

    cambiarRefaccionOT(e) {
        e.preventDefault();
        const $btn = $("#btnCargarRefacciones");

        // ✅ CORREGIDO: Usar appPrincipal en lugar de window
        const articulos = this.appPrincipal.gestionArticulosMP.obtenerArticulos();
        const cantidad = $('#tablaArticulosRefaccionMP .cantidad-articulo').val();

        if (!articulos || articulos.length === 0) {
            AlertManager.mostrar('Debes seleccionar al menos un artículo para continuar.', 'warning', 'alertCambioRefaccionContainer');
            $('#badgeTotalArticulos').text('0');
            return;
        }

        $('#badgeTotalArticulos').text(articulos.length);

        const refaccionData = {
            ID_SOLICITUD: this.IdSolicitudR,
            REFACCIONSOLICITADA: articulos[0].CodigoArticulo,
            CANTIDAD: cantidad,
            ORDENTRABAJO: this.OrdenTrabajo,
            USUARIOATIENDE: this.datos_usuario[0].EMAIL,
            TIPO_REFACCION: (articulos[0].TipoRefaccion || 'IDONEO')
        };

        // Reutilizar la lógica común
        this._postActualizarRefaccionOT(refaccionData, $btn, 'Refacción reemplazada correctamente');
    }

    // ========================================
    // Confirmación propia para "No surtir" (sin ícono/leyenda de eliminar)
    // ========================================
    _confirmarNoSurtir({ titulo, mensaje, onConfirm }) {
        $('#noSurtirTitulo').text(titulo);
        $('#noSurtirMensaje').html(mensaje);

        $('#btnConfirmarNoSurtir').off('click').on('click', () => {
            $('#modalConfirmarNoSurtir').modal('hide');
            onConfirm();
        });

        $('#modalConfirmarNoSurtir').modal('show');
    }

    // ========================================
    // MÉTODO PARA MARCAR UNA REFACCIÓN COMO NO SURTIDA
    // (la solicitud se conserva para reportes; libera la OT si ya no quedan pendientes)
    // ========================================
    marcarNoSurtido() {
        this._confirmarNoSurtir({
            titulo: `¿Marcar refacción como no surtida? (OT #${this.OrdenTrabajo})`,
            mensaje: `
            <div style="text-align:left; font-size:0.9rem; line-height:2;">
                <div><i class="bi bi-tools me-2 text-primary"></i><strong>Refacción:</strong> ${this.Refaccion}</div>
                <hr style="margin:8px 0;">
                <span class="text-warning"><i class="bi bi-exclamation-triangle-fill me-1"></i>La solicitud se conserva en el historial. Si ya no quedan refacciones pendientes, la OT se libera.</span>
            </div>`,
            onConfirm: () => {
                GlobalUtil.mostrarLoader(true);

                const refaccionData = {
                    ID_SOLICITUD: this.IdSolicitudR,
                    ESTATUS: 'NO SURTIDO',
                    ORDENTRABAJO: this.OrdenTrabajo,
                    USUARIOATIENDE: this.datos_usuario[0].EMAIL
                };

                const $btn = $("#btnCargarRefacciones");
                this._postActualizarRefaccionOT(refaccionData, $btn, 'Refacción marcada como no surtida', { patchRow: true, mantenerModal: true });
            }
        });
    }

    // ========================================
    // MÉTODO PARA MARCAR VARIAS REFACCIONES COMO NO SURTIDAS
    // (solo las seleccionadas de la OT que se está surtiendo)
    // ========================================
    marcarNoSurtidoSeleccionadas() {
        const checks = $('#bodyArticulosSalida .chk-articuloSalida:checked:not(:disabled)');
        if (checks.length === 0) {
            AlertManager.mostrar('Selecciona al menos una refacción pendiente de surtir.', 'warning');
            return;
        }

        const solicitudes = [];
        checks.each(function () {
            solicitudes.push({
                idSolicitud: $(this).data('idsolicitud'),
                ordenTrabajo: $(this).data('ordentrabajo')
            });
        });

        this._confirmarNoSurtir({
            titulo: `¿Marcar ${solicitudes.length} refacción(es) como no surtidas?`,
            mensaje: `
            <div style="text-align:left; font-size:0.9rem; line-height:2;">
                <div><i class="bi bi-tools me-2 text-primary"></i><strong>Refacciones seleccionadas:</strong> ${solicitudes.length}</div>
                <hr style="margin:8px 0;">
                <span class="text-warning"><i class="bi bi-exclamation-triangle-fill me-1"></i>Las solicitudes se conservan en el historial. Si ya no quedan refacciones pendientes, la OT se libera.</span>
            </div>`,
            onConfirm: async () => {
                GlobalUtil.mostrarLoader(true);
                const $btn = $('#btnNoSurtirSeleccionadas');
                if ($btn.length) { $btn.prop('disabled', true); }

                const tipoUsuario = this.datos_usuario[0].TIPOUSUARIO;
                const usuario = this.datos_usuario[0].EMAIL;
                let errores = 0;

                for (const sol of solicitudes) {
                    try {
                        const response = await $.ajax({
                            url: `/${this.URLBase}/ActualizarRefaccionOT`,
                            type: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'X-Rol-Usuario': tipoUsuario
                            },
                            contentType: 'application/json; charset=utf-8',
                            data: JSON.stringify({
                                ID_SOLICITUD: sol.idSolicitud,
                                ESTATUS: 'NO SURTIDO',
                                ORDENTRABAJO: sol.ordenTrabajo,
                                USUARIOATIENDE: usuario
                            }),
                            dataType: 'json'
                        });
                        if (response.Status !== 'SI') { errores++; }
                    } catch (e) {
                        errores++;
                    }
                }

                if ($.fn.DataTable.isDataTable('#tablaSolicitudesRefacciones')) {
                    $('#tablaSolicitudesRefacciones').DataTable().ajax.reload(null, false);
                }

                // ✅ Refrescar en segundo plano las filas del vale (sin cerrar ni recargar)
                solicitudes.forEach(sol => this._marcarFilaNoSurtida(sol.idSolicitud));

                if (errores === 0) {
                    AlertManager.mostrar('Refacciones marcadas como no surtidas', 'success', 'alertValeContainer');
                } else {
                    AlertManager.mostrar(`Se marcaron ${solicitudes.length - errores} de ${solicitudes.length}. Revisa las que fallaron.`, 'warning', 'alertValeContainer');
                }

                GlobalUtil.mostrarLoader(false);
                if ($btn.length) { $btn.prop('disabled', false); }
            }
        });
    }

    // Método privado para centralizar la llamada AJAX de actualización/eliminación de refacción
    _postActualizarRefaccionOT(refaccionData, $btn, successMessage, opciones = {}) {
        if (!$btn || !$btn.length) {
            $btn = $("#btnCargarRefacciones");
        }

        $btn.html('<span class="spinner-border spinner-border-sm me-2"></span>Guardando...');
        $btn.prop("disabled", true);

        const tipoUsuario = this.datos_usuario[0].TIPOUSUARIO;

        $.ajax({
            url: `/${this.URLBase}/ActualizarRefaccionOT`,
            type: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Rol-Usuario': tipoUsuario
            },
            contentType: 'application/json; charset=utf-8',
            data: JSON.stringify(refaccionData),
            dataType: 'json',
            success: (response) => {
                if (response.Status === 'SI') {
                    AlertManager.mostrar(successMessage, 'success');

                    // Limpiar formulario
                    $("#formIntercambiarRefaccionOT")[0].reset();
                    $("#formIntercambiarRefaccionOT").removeClass("was-validated");

                    // ✅ Refrescar SOLO la fila afectada del vale (sin recargar la vista)
                    if (opciones.patchRow) {
                        this._marcarFilaNoSurtida(refaccionData.ID_SOLICITUD);
                    }

                    // Refrescar la grilla de fondo
                    if ($.fn.DataTable.isDataTable('#tablaSolicitudesRefacciones')) {
                        $('#tablaSolicitudesRefacciones').DataTable().ajax.reload(null, false);
                    }

                    setTimeout(() => {
                        $btn.html('<i class="bi bi-save me-1"></i>Guardar');
                        $btn.prop("disabled", false);
                        if (!opciones.mantenerModal) {
                            $('.modal').modal('hide');
                        }
                    }, opciones.patchRow ? 600 : 2000);
                } else {
                    AlertManager.mostrar(response.Message || 'Error al realizar la solicitud de refacción', 'warning', "alertRefaccionContainer");
                    $btn.html('<i class="bi bi-save me-1"></i>Guardar');
                    $btn.prop("disabled", false);
                }
            },
            error: () => {
                AlertManager.mostrar('Error al conectar con el servidor', 'warning', "alertRefaccionContainer");
                $btn.html('<i class="bi bi-save me-1"></i>Guardar');
                $btn.prop("disabled", false);
            },
            complete: () => {
                GlobalUtil.mostrarLoader(false);
            }
        });
    }

    // ========================================
    // REFRESCO EN SEGUNDO PLANO DE UNA FILA DEL VALE
    // (al marcar "No surtir" no se recarga la vista ni se cierra el modal)
    // ========================================
    _marcarFilaNoSurtida(idSolicitud) {
        const $chk = $(`#bodyArticulosSalida .chk-articuloSalida[data-idsolicitud="${idSolicitud}"]`);
        if (!$chk.length) return;

        const $row = $chk.closest('tr');

        // checkbox fuera de juego y sin pendiente
        $chk.prop('checked', false).prop('disabled', true).attr('data-cantidad', '0');

        // estatus de la fila (3a columna) -> "No surtido"
        $row.children('td').eq(2).html(
            '<span class="badge badge-cancelada"><i class="bi bi-flag-fill me-1"></i>No surtido</span>'
        );

        $row.addClass('salida_cancelada').removeClass('salida_completada');

        // acciones y captura deshabilitadas
        $row.find('.btn-no-surtir, .btn-change-ref').addClass('disabled').prop('disabled', true);
        $row.find('.cantidadEditable').val(0).prop('disabled', true);
        $row.find('.departamento, .proceso, .gastos, .cedis, .nombre_empleado').prop('disabled', true);

        // quitar el indicador "N pendiente" de esa fila
        $row.find('.badge.bg-danger').remove();

        this._recalcularPendientesVale();
    }

    _recalcularPendientesVale() {
        const hayPendiente = $('#bodyArticulosSalida .chk-articuloSalida').filter(function () {
            const pendiente = parseFloat($(this).attr('data-cantidad')) || 0;
            return !this.disabled && pendiente > 0;
        }).length > 0;

        if (hayPendiente) {
            $('#btnGuardarVale').removeClass('d-none');
            $('#chkSelAllArticulos, #btnNoSurtirSeleccionadas').prop('disabled', false);
        } else {
            $('#btnGuardarVale').addClass('d-none');
            $('#chkSelAllArticulos, #btnNoSurtirSeleccionadas').prop('disabled', true);
        }
    }

    // ========================================
    // MÉTODO PARA LLENAR TABLA OC
    // ========================================

    llenarTablaOC(items) {
        const tbody = $("#tablaArticulos tbody");
        tbody.empty();

        if (!items || items.length === 0) {
            tbody.html(`
                <tr><td colspan="20" class="text-center">No hay artículos disponibles</td></tr>
            `);
            return;
        }

        items.forEach((item) => {
            const {
                Linea, NArticulo, Descripcion, Detalles,
                Cantidad, PrecioU, PorDesc, IVAImporte,
                Total, Almacen, Departamento, Proceso,
                Gastos, Cedes, CodOp, Unidad, ArtUnidad,
                FolioFact, Lote
            } = item;

            tbody.append(`
                <tr>
                    <td class="text-center">${Linea || ''}</td>
                    <td><i class="bi bi-arrow-right-short"></i>${NArticulo || ''}</td>
                    <td>${Descripcion || ''}</td>
                    <td>${Detalles || ''}</td>
                    <td class="text-center">${Cantidad || 0}</td>
                    <td class="text-end">${PrecioU || 0}</td>
                    <td class="text-center">${PorDesc || 0}%</td>
                    <td class="text-end">${IVAImporte || 0}</td>
                    <td class="text-end">${Total || 0}</td>
                    <td>${Almacen || ''}</td>
                    <td class="sap-yellow">${Departamento || ''}</td>
                    <td class="sap-yellow">${Proceso || ''}</td>
                    <td class="sap-yellow">${Gastos || ''}</td>
                    <td class="sap-yellow">${Cedes || ''}</td>
                    <td>${CodOp || ''}</td>
                    <td>${Unidad || ''}</td>
                    <td>${ArtUnidad || ''}</td>
                    <td class="sap-yellow">${FolioFact || ''}</td>
                    <td>${Lote || ''}</td>
                </tr>
            `);
        });
    }

    // ========================================
    // MÉTODO PARA RENDERIZAR TABLA DE ARTÍCULOS (SALIDA) - VERSIÓN SIMPLIFICADA
    // ========================================

    renderTablaArticulosSalida(articulos, salidas = []) {
        const tbody = $('#bodyArticulosSalida');
        tbody.empty();
        console.log(articulos);
        if (!articulos || articulos.length === 0) {
            tbody.html(`
        <tr>
            <td colspan="20" class="text-center text-muted py-4">
                <i class="bi bi-inbox me-2"></i>No hay artículos disponibles
            </td>
        </tr>
    `);
            $('#badgeTotalArticulos').text('0');
            return;
        }

        // ✅ NUEVO: agrupar el historial REAL de salidas por ID_SOLICITUD
        // (el SP SpPdxMTTOGetSalidasPorOT ahora regresa un renglón por CADA
        // movimiento de salida, no solo el último)
        const salidasPorSolicitud = {};
        (salidas || []).forEach(mov => {
            const key = mov.ID_SOLICITUD;
            if (!salidasPorSolicitud[key]) salidasPorSolicitud[key] = [];
            salidasPorSolicitud[key].push(mov);
        });

        // ✅ Verificar si hay cantidad PENDIENTE POR SURTIR (excluyendo canceladas)
        const hayPendiente = articulos.some(art => {
            const cantidadOriginal = art.CANTIDAD || art.Cantidad || 0;
            const CantidadConsumidaTotal = art.CANTIDAD_CONSUMIDA ?? 0;
            const pendiente = cantidadOriginal - CantidadConsumidaTotal;

            const estatusOriginal = (art.ESTATUS || '').trim();
            const esCanceladaCheck = estatusOriginal === 'Cerrada' || estatusOriginal === 'ELIMINADA' || estatusOriginal === 'Cancelada' || estatusOriginal === 'NO SURTIDO';

            return pendiente > 0 && !esCanceladaCheck;
        });

        // ✅ Datos comunes del usuario
        const dept = this.datosUsuarioSalida.dept || '';
        const cedis = this.datosUsuarioSalida.cedis || '';
        const nombreEmpleado = this.datosUsuarioSalida.nombre || '';

        // ✅ Obtener opciones de selects
        // Sin dept del solicitante se antepone una opcion vacia para forzar la
        // eleccion manual; antes el navegador preseleccionaba la primera opcion
        // y la salida se enviaba con ese centro de costos.
        const placeholderDept = dept ? '' : '<option value="" selected disabled>— Elija el centro de costos —</option>';
        const departamentosHtml = placeholderDept + this.buildOptions(this.ListDepartamentos, 'PrcCode', dept);
        const procesosHtml = this.buildOptions(this.ListProcesos, 'PrcCode', 'PPVC');
        const gastosHtml = this.buildOptions(this.ListGastos, 'PrcCode', 'GIF');
        const cedisHtml = this.buildOptions(this.ListCedis, 'PrcCode', this.datos_usuario[0].PLANTA == "1" ? 'CCOR' : 'PLANTA2');

        $('#badgeTotalArticulos').text(articulos.length);

        articulos.forEach((art, index) => {
            // ✅ Acceso directo a las propiedades
            const FolioSalida = art.FOLIO_SALIDA ?? art.Folio_Salida ?? "";
            const cantidadOriginal = art.CANTIDAD || art.Cantidad || 0;
            const CantidadSurtida = art.CANTIDAD_SURTIDA ?? art.Cantidad_Surtida ?? "";
            const CantidadConsumidaTotal = art.CANTIDAD_CONSUMIDA ?? 0;
            const refaccionSolicitada = art.REFACCION_SOLICITADA || '';
            const nombreMostrar = art.NOMBRE_ARTICULO || art.NombreArticulo || refaccionSolicitada || 'N/A';
            const minStock = art.MIN_STOCK ?? art.MinStock ?? 0;
            const maxStock = art.MAX_STOCK ?? art.MaxStock ?? 0;

            // ✅ Historial real de movimientos de salida para ESTA solicitud
            const historialSalidas = salidasPorSolicitud[art.ID_SOLICITUD] || [];

            // 🆕 Leer estado de devolución del primer movimiento del historial
            // (ESTADO_DEVOLUCION y DEVOLUCION_RECHAZADA vienen iguales en todos
            //  los renglones de la misma solicitud, tomamos el primero)
            const primerMov = historialSalidas[0] || {};
            const estadoDevolucion = primerMov.ESTADO_DEVOLUCION ?? 0; // 0=sin dev | 1=parcial | 2=total
            const devolucionRechazada = primerMov.DEVOLUCION_RECHAZADA ?? 0; // 0=no | 1=sí

            const tienDevolucionTotal = estadoDevolucion === 2;
            const tieneDevolucionParcial = estadoDevolucion === 1;

            // ✅ Calcular cantidad PENDIENTE
            const cantidadPendiente = Math.max(0, cantidadOriginal - CantidadConsumidaTotal);
            const completamenteSurtido = cantidadPendiente <= 0;

            // ✅ NUEVO: Verificar si la solicitud fue Cerrada/Eliminada (cancelada) - no debe ser editable
            const estatusOriginal = (art.ESTATUS || '').trim();
            const esCancelada = estatusOriginal === 'Cerrada' || estatusOriginal === 'ELIMINADA' || estatusOriginal === 'Cancelada' || estatusOriginal === 'NO SURTIDO';

            // 🆕 Incorporar devolución total al flag noEditable
            const noEditable = completamenteSurtido || esCancelada || tienDevolucionTotal;

            const isReadOnly = (noEditable ? 'readonly' : '');

            // 🆕 Deshabilitar btn-change-ref si ya se surtió al menos una pieza
            const yaSeInicioSurtido = CantidadConsumidaTotal > 0;

            const urgenciaClass = this._getUrgenciaClass(art.NIVEL_URGENCIA);

            // 🆕 Disfrazamos el estatus si es Atendida pero surtido parcial
            const esAtendida = estatusOriginal === 'Atendida';
            const esParcial = esAtendida && CantidadConsumidaTotal > 0 && CantidadConsumidaTotal < cantidadOriginal;

            // 🆕 Texto y clase de estatus extendidos con devolución
            let estatusText;
            let estatusClass;

            if (esCancelada) {
                estatusText = (estatusOriginal === 'NO SURTIDO') ? 'No surtido' : art.ESTATUS;
                estatusClass = 'badge-cancelada';
            } else if (tienDevolucionTotal) {
                estatusText = 'Devuelto';
                estatusClass = 'badge-cancelada text-white';
            } else if (tieneDevolucionParcial) {
                estatusText = 'Dev. Parcial';
                estatusClass = 'bg-orange text-dark';
            } else if (esParcial) {
                estatusText = 'Atendida Parcialmente';
                estatusClass = 'bg-orange text-dark';
            } else if (completamenteSurtido) {
                estatusText = art.ESTATUS;
                estatusClass = 'badge btn-ptm-primary badge-custom';
            } else {
                estatusText = art.ESTATUS || 'N/A';
                estatusClass = 'bg-warning text-dark';
            }

            const urgenciaText = art.NIVEL_URGENCIA || 'N/A';

            // Tipo de refaccion (por linea): IDONEO / ALTERNATIVO
            const tipoRefaccion = String(art.TIPO_REFACCION || 'IDONEO').toUpperCase();
            const tipoRefaccionBadge = tipoRefaccion === 'ALTERNATIVO'
                ? { texto: 'Alternativo', className: 'bg-warning text-dark' }
                : { texto: 'Idóneo', className: 'bg-success' };

            // ✅ CAMBIO AQUÍ: Indicador visual de pendiente
            // Solo mostrar si hay pendiente SIN CONTAR DEVOLUCIONES
            const indicadorPendiente = (cantidadPendiente > 0 && !esCancelada && !completamenteSurtido && !tieneDevolucionParcial && !tienDevolucionTotal)
                ? `<span class="badge bg-danger ms-2 fw-semibold">${cantidadPendiente} pendiente</span>`
                : '';

            // 🆕 Construcción de botones con lógica separada para btn-change-ref
            let botonesAccion;

            if (noEditable) {
                // Completamente surtido, devuelto o cancelado: ambos REALMENTE deshabilitados
                // (solo con la clase CSS seguían siendo clickeables).
                botonesAccion = `
            <button class="btn btn-sm btn-ptm-edit btn-no-surtir disabled" disabled title="No surtir (no disponible)">
                <i class="bi bi-slash-circle fs-6"></i>
            </button>
            <button class="btn btn-sm btn-ptm-edit btn-change-ref disabled" disabled title="Cambiar refacción (no disponible)">
                <i class="bi bi-arrow-repeat fs-6"></i>
            </button>`;
            } else {
                // Editable: btn-no-surtir siempre activo, btn-change solo si NO se ha surtido nada aún
                const changeBtnHtml = yaSeInicioSurtido
                    ? `<button class="btn btn-sm btn-ptm-edit btn-change-ref disabled" disabled
                           data-bs-toggle="tooltip"
                           title="No se puede cambiar: ya se surtió al menos una pieza">
                       <i class="bi bi-arrow-repeat fs-6"></i>
                   </button>`
                    : `<button class="btn btn-sm btn-ptm-edit btn-change-ref"
                           data-idsolicitud="${art.ID_SOLICITUD}"
                           data-codigo="${refaccionSolicitada}"
                           data-nombrearticulo="${art.NOMBRE_ARTICULO}"
                           data-ordentrabajo="${art.ORDEN_TRABAJO}"
                           data-tipo="${(art.TIPO_REFACCION || 'IDONEO')}"
                           data-bs-toggle="tooltip"
                           title="🔄 Cambiar refacción">
                       <i class="bi bi-arrow-repeat fs-6"></i>
                   </button>`;

                botonesAccion = `
            <button class="btn btn-sm btn-ptm-edit btn-no-surtir"
                    data-idsolicitud="${art.ID_SOLICITUD}"
                    data-codigo="${refaccionSolicitada}"
                    data-nombrearticulo="${art.NOMBRE_ARTICULO}"
                    data-ordentrabajo="${art.ORDEN_TRABAJO}"
                    data-bs-toggle="tooltip"
                    title="Marcar como no surtida (no se surtirá)">
                <i class="bi bi-slash-circle fs-6"></i>
            </button>
            ${changeBtnHtml}`;
            }

            // ✅ CRÍTICO: Construir contenido del popover con el historial REAL
            // (ya no se simula dividiendo un folio con comas)
            const popoverContent = this._construirContenidoPopover(historialSalidas, CantidadConsumidaTotal, cantidadOriginal);
            const popoverContentEscaped = popoverContent.replace(/"/g, '&quot;').replace(/'/g, '&#39;');

            // ✅ Folio principal a mostrar: el de la salida MÁS RECIENTE del historial real
            const folioMasReciente = historialSalidas.length > 0
                ? (historialSalidas[historialSalidas.length - 1].FOLIO_SALIDA || 'Sin folio')
                : (FolioSalida || 'Sin folio');

            // ✅ Badge con el conteo de movimientos, solo si hay más de uno
            const badgeConteo = historialSalidas.length > 1
                ? `<span class="badge bg-primary ms-1" title="${historialSalidas.length} movimientos de salida">${historialSalidas.length}</span>`
                : '';

            // 🆕 Clase de fila extendida
            const claseFila = esCancelada
                ? 'salida_cancelada'
                : (tienDevolucionTotal
                    ? 'salida_cancelada'   // misma clase gris que cancelada, o crea una nueva
                    : (completamenteSurtido ? 'salida_completada' : ''));

            const tooltipFila = esCancelada
                ? `data-bs-toggle="tooltip" data-bs-placement="top" data-bs-custom-class="custom-tooltip" data-bs-title="Solicitud Cerrada/Cancelada"`
                : (tienDevolucionTotal
                    ? `data-bs-toggle="tooltip" data-bs-placement="top" data-bs-custom-class="custom-tooltip" data-bs-title="Material devuelto al almacén"`
                    : (completamenteSurtido
                        ? `data-bs-toggle="tooltip" data-bs-placement="top" data-bs-custom-class="custom-tooltip" data-bs-title="Refacción Completamente Surtida"`
                        : ''));

            tbody.append(`
            <tr class="${claseFila}" ${tooltipFila}>
                <td class="text-center align-middle">${index + 1}</td>
                <td class="text-center align-middle">${botonesAccion}</td>
                <td class="text-center align-middle">
                    <span class="badge ${estatusClass}">
                        <i class="bi bi-flag-fill me-1"></i>${estatusText}
                    </span>
                </td>
                <td class="text-center align-middle">
                <div class="folios-container position-relative d-flex justify-content-center align-items-center">
                    <span class="badge bg-secondary cursor-pointer folio-badge"
                          role="button"
                          tabindex="0"
                          data-bs-toggle="popover"
                          data-bs-trigger="focus"
                          data-bs-html="true"
                          data-bs-placement="left"
                          data-bs-custom-class="popover-folios"
                          title="&lt;i class=&quot;bi bi-history me-2&quot;&gt;&lt;/i&gt;Historial de Salidas"
                          data-bs-content="${popoverContentEscaped}">
                        <i class="bi bg-info bi-info-circle"></i>
                    </span>
                </div>
            </td>
                <td class="text-center align-middle">
                    <input type="checkbox" class="form-check-input chk-articuloSalida"
                           data-idsolicitud="${art.ID_SOLICITUD}"
                           data-codigo="${refaccionSolicitada}"
                           data-nombrearticulo="${art.NOMBRE_ARTICULO}"
                           data-ordentrabajo="${art.ORDEN_TRABAJO}"
                           data-nombre="${nombreMostrar}"
                           data-cantidad="${cantidadPendiente}"
                           data-cantidadoriginal="${cantidadOriginal}"
                           data-cantidadconsumida="${CantidadConsumidaTotal}"
                           ${noEditable ? 'disabled' : ''}>
                </td>
                <td class="text-center align-middle">
                    ${(cantidadPendiente > 0 && !esCancelada && !completamenteSurtido && !tieneDevolucionParcial && !tienDevolucionTotal) ? `<span class="punto-pulso-absolute"></span>` : ''}
                    <span class="badge bg-dark"><i class="bi bi-upc-scan me-1"></i>${refaccionSolicitada || 'N/A'}</span>
                </td>
                <td class="align-middle">
                    <i class="bi bi-box-seam text-muted me-1"></i>${nombreMostrar}
                </td>
                <td class="text-center align-middle">
                    <i class="bi bi-boxes text-info me-1"></i>${cantidadOriginal}
                </td>
                <td class="text-center align-middle">
                    <input type="number" min="1" max="${cantidadPendiente || maxStock}"
                           class="form-control form-control-sm text-center fw-bold cantidadEditable" ${noEditable ? 'disabled' : ''}
                           value="${noEditable ? 0 : cantidadPendiente}"
                           data-stock="${art.STOCK || 0}"
                           data-min="${minStock}"
                           data-max="${maxStock}"
                           data-pendiente="${cantidadPendiente}"
                           ${noEditable ? 'readonly' : ''}>
                </td>
                <td class="text-center align-middle">
                        <i class="bi bi-check-circle text-info me-1"></i>${CantidadConsumidaTotal || 0}
                    ${indicadorPendiente}
                </td>
                <td class="text-center align-middle">
                    <i class="bi bi-box-seam text-info me-1"></i>${art.STOCK || 0}
                </td>
                <td class="text-center align-middle">
                    <i class="bi bi-arrow-down-circle text-warning me-1"></i>${minStock}
                </td>
                <td class="text-center align-middle">
                    <i class="bi bi-arrow-up-circle text-success me-1"></i>${maxStock}
                </td>
                <td class="text-center align-middle">
                    <span class="badge ${urgenciaClass}">
                        <i class="bi bi-exclamation-triangle-fill me-1"></i>${urgenciaText}
                    </span>
                </td>
                <td class="text-center align-middle tipo-refaccion-col">
                    <span class="badge ${tipoRefaccionBadge.className}">
                        <i class="bi bi-tags-fill me-1"></i>${tipoRefaccionBadge.texto}
                    </span>
                </td>
                <td class="text-center align-middle">
                    <select ${isReadOnly} class="form-select form-select-sm departamento" ${!hayPendiente || noEditable ? 'disabled' : ''}>
                    ${departamentosHtml}    
                    </select>
                </td>
                <td class="text-center align-middle">
                    <select ${isReadOnly} class="form-select form-select-sm proceso" ${!hayPendiente || noEditable ? 'disabled' : ''}>
                        ${procesosHtml}
                    </select>
                </td>
                <td class="text-center align-middle">
                    <select ${isReadOnly} class="form-select form-select-sm gastos" ${!hayPendiente || noEditable ? 'disabled' : ''}>
                        ${gastosHtml}
                    </select>
                </td>
                <td class="text-center align-middle">
                    <select ${isReadOnly} class="form-select form-select-sm cedis" ${!hayPendiente || noEditable ? 'disabled' : ''}>
                        ${cedisHtml}
                    </select>
                </td>
                <td class="text-center align-middle">
                    <input ${isReadOnly} type="text" class="form-control form-control-sm nombre_empleado text-center"
                           value="${nombreEmpleado}" ${!hayPendiente || noEditable ? 'disabled' : ''}>
                </td>
            </tr>
        `);
        });

        // ✅ Ocultar botón si NO hay NINGÚN renglón realmente entregable.
        //    Antes se usaba `hayPendiente` (que no descuenta la devolución total), así que
        //    en OTs con todo devuelto el botón quedaba visible aunque no hubiera nada que entregar.
        const hayRenglonesEntregables = $('#bodyArticulosSalida .chk-articuloSalida')
            .filter(function () { return !this.disabled; }).length > 0;

        if (!hayRenglonesEntregables) {
            $("#btnGuardarVale").addClass("d-none");
            $("#chkSelAllArticulos").prop('disabled', true);
            $("#btnNoSurtirSeleccionadas").prop('disabled', true);
            $("#solicitante").prop('disabled', true);
            $("#numEmpleado").prop('disabled', true);
            $("#area").prop('disabled', true);
            $("#firmaAlmacen").prop('disabled', true);
            $("#firmaAutoriza").prop('disabled', true);
        } else {
            $("#btnGuardarVale").removeClass("d-none");
            $("#chkSelAllArticulos").prop('disabled', false);
            $("#btnNoSurtirSeleccionadas").prop('disabled', false);
            $("#solicitante").prop('disabled', false);
            $("#numEmpleado").prop('disabled', false);
            $("#area").prop('disabled', false);
            $("#firmaAlmacen").prop('disabled', false);
            $("#firmaAutoriza").prop('disabled', false);
        }

        // ✅ Reinicializar tooltips y popovers
        $('[data-bs-toggle="tooltip"]').tooltip();
        this._inicializarPopoversFolios();
    }

    _inicializarPopoversFolios() {
        // Destruir popovers anteriores
        $('[data-bs-toggle="popover"]').each(function () {
            const popover = bootstrap.Popover.getInstance(this);
            if (popover) popover.dispose();
        });

        // ✅ Inicializar en modo manual (nosotros controlamos show/hide)
        const popoverTriggerList = [].slice.call(
            document.querySelectorAll('[data-bs-toggle="popover"]')
        );

        const popoverInstances = popoverTriggerList.map((el) => {
            return new bootstrap.Popover(el, {
                trigger: 'manual',
                html: true
            });
        });

        // ✅ Toggle al hacer click en el trigger
        $('[data-bs-toggle="popover"]').off('click.popoverToggle').on('click.popoverToggle', function (e) {
            e.stopPropagation();
            const instance = bootstrap.Popover.getInstance(this);
            const estaVisible = $(this).attr('aria-describedby'); // Bootstrap marca así cuando está mostrado

            // Cerrar todos los demás popovers abiertos
            popoverInstances.forEach(p => {
                if (p !== instance) p.hide();
            });

            if (estaVisible) {
                instance.hide();
            } else {
                instance.show();
            }
        });

        // ✅ Cerrar SOLO si el click fue realmente fuera del popover Y del trigger
        $(document).off('click.popoverClose').on('click.popoverClose', (e) => {
            if (!$(e.target).closest('[data-bs-toggle="popover"], .popover').length) {
                popoverInstances.forEach(p => p.hide());
            }
        });
    }

    // ========================================
    // MÉTODOS DE APOYO PARA FOLIOS
    // ========================================

    /**
     * ✅ NUEVO: construye el popover a partir del historial REAL de movimientos
     * de salida (uno por cada renglón que regresa SpPdxMTTOGetSalidasPorOT
     * para el ID_SOLICITUD correspondiente), en vez de simularlo.
     *
     * @param {Array} historialSalidas - Movimientos reales: [{FOLIO_SALIDA, CANTIDAD_SALIDA, FECHA_INGRESO, ...}, ...]
     * @param {Number} cantidadConsumida - Total ya surtido (CANTIDAD_CONSUMIDA)
     * @param {Number} cantidadOriginal - Cantidad solicitada originalmente
     */
    _construirContenidoPopover(historialSalidas, cantidadConsumida, cantidadOriginal) {
        const cantidadPendiente = Math.max(0, cantidadOriginal - cantidadConsumida);
        const porcentajeSurtido = cantidadOriginal > 0
            ? Math.round((cantidadConsumida / cantidadOriginal) * 100)
            : 0;

        let contenidoFolios;

        if (!historialSalidas || historialSalidas.length === 0) {
            contenidoFolios = `
            <div class="text-center text-muted py-2">
                <i class="bi bi-inbox me-1"></i>Sin movimientos de salida registrados
            </div>
        `;
        } else {
            contenidoFolios = historialSalidas.map(mov => {
                const folio = mov.FOLIO_SALIDA || 'Sin folio';
                const cantidad = mov.CANTIDAD_SALIDA ?? mov.CANTIDAD_REAL ?? 0;
                const fecha = mov.FECHA_INGRESO || '';
                return `
                <div class="folio-item d-flex justify-content-between align-items-center py-2 border-bottom">
                    <div class="d-flex flex-column">
                        <div class="d-flex align-items-center">
                            <i class="bi bi-check-circle-fill text-success me-2"></i>
                            <span class="fw-semibold text-monospace">${folio}</span>
                        </div>
                        ${fecha ? `<small class="text-muted ms-4">${fecha}</small>` : ''}
                    </div>
                    <small class="text-muted">${cantidad} pz</small>
                </div>
            `;
            }).join('');
        }

        return `
        <div class="popover-folios-content">
            <div class="folios-list" style="max-height: 200px; overflow-y: auto;">
                ${contenidoFolios}
            </div>
            <div class="popover-footer py-2 border-top mt-2">
                <div class="d-flex justify-content-between mb-2">
                    <small><strong>Total Surtido:</strong></small>
                    <small class="text-success fw-bold">${cantidadConsumida} de ${cantidadOriginal} pz</small>
                </div>
                <div class="d-flex justify-content-between">
                    <small><strong>Pendiente:</strong></small>
                    <small class="text-warning fw-bold">${cantidadPendiente} pz ⏳</small>
                </div>
                <div class="mt-2">
                    <div class="progress" style="height: 6px;">
                        <div class="progress-bar bg-success" 
                             role="progressbar" 
                             style="width: ${porcentajeSurtido}%"
                             aria-valuenow="${porcentajeSurtido}" 
                             aria-valuemin="0" 
                             aria-valuemax="100"></div>
                    </div>
                    <small class="text-muted d-block mt-1">${porcentajeSurtido}% completado</small>
                </div>
            </div>
        </div>
    `;
    }

    _construirPopoverDevoluciones(historialDev) {
        if (!historialDev || historialDev.length === 0) {
            return `
            <div class="text-center text-muted py-2">
                <i class="bi bi-inbox me-1"></i>Sin devoluciones registradas
            </div>
        `;
        }

        const filas = historialDev.map((dev, i) => {
            const fecha = dev.FECHA_DEVOLUCION
                ? new Date(dev.FECHA_DEVOLUCION).toLocaleDateString('es-MX', {
                    day: '2-digit', month: '2-digit', year: 'numeric',
                    hour: '2-digit', minute: '2-digit'
                })
                : '—';
            const folio = dev.FOLIO_DEVOLUCION || 'Sin folio';
            const cantidad = dev.CANTIDAD_DEVUELTA ?? 0;

            return `
            <div class="folio-item d-flex justify-content-between align-items-center py-2 border-bottom">
                <div class="d-flex flex-column">
                    <div class="d-flex align-items-center">
                        <i class="bi bi-arrow-return-left text-warning me-2"></i>
                        <span class="fw-semibold text-monospace">${folio}</span>
                    </div>
                    <small class="text-muted ms-4">${fecha}</small>
                </div>
                <small class="text-warning fw-bold">${cantidad} pz</small>
            </div>
        `;
        }).join('');

        return `
        <div class="popover-folios-content">
            <div class="folios-list" style="max-height: 200px; overflow-y: auto;">
                ${filas}
            </div>
        </div>
    `;
    }

    // ========================================
    // MÉTODOS PRIVADOS DE APOYO
    // ========================================

    _getUrgenciaClass(nivelUrgencia) {
        if (nivelUrgencia === 'Critico' || nivelUrgencia === 'Crítico') {
            return 'bg-danger';
        }
        if (nivelUrgencia === 'Urgente') {
            return 'bg-warning text-dark';
        }
        return 'bg-primary';
    }

    buildOptions(list, key, selectedValue) {
        if (!list || list.length === 0) {
            return `<option value="">Sin opciones</option>`;
        }

        let options = '';
        list.forEach(item => {
            const selected = item[key] === selectedValue ? 'selected' : '';
            options += `<option value="${item[key]}" ${selected}>${item[key]}</option>`;
        });
        return options;
    }

    obtenerEquipoPorOT(ot) {
        return this.otEquipos[ot] || '';
    }

    // ========================================
    // MÉTODOS DE FIRMAS Y AUTORIZACIONES
    // ========================================

    async buscarDatosSolicitanteDev(nombre, numeroNomina) {

        // Limpiar valores
        nombre = (nombre || '').toString().trim();
        numeroNomina = (numeroNomina || '').toString().trim();

        // Si no viene ni nómina ni nombre, no buscar
        if (!numeroNomina && !nombre) {
            return null;
        }

        try {

            const response = await $.ajax({
                url: `/${this.URLBase}/GetObtenerDatosSolicitante`,
                type: 'GET',
                data: {
                    planta: this.datos_usuario[0].PLANTA,
                    nombreSolicitante: nombre,
                    numeroNomina: numeroNomina
                }
            });

            // No encontró información
            if (!response.encontrado) {

                return null;
            }

            return response;

        } catch (error) {


            AlertManager.mostrar('Error al buscar datos del solicitante:' + error, 'warning');
            return null;
        }
    }


    //Busquda de solicitante en devoluciones
    async buscarDatosSolicitanteChangeDev(tipoBusqueda,origen) {

        let nombre = "";

        let numeroNomina = "";

        switch (origen) {
            case "devolucion":
                nombre = ($('#devolucionSolicitante').val() || '').toString().trim();
                numeroNomina = ($('#devolucionNumEmpleado').val() || '').toString().trim();
                break;

            case "salida":
                nombre = ($('#solicitante').val() || '').toString().trim();
                numeroNomina = ($('#numEmpleado').val() || '').toString().trim();
                break;
        }

        let nombreBusqueda = '';

        let nominaBusqueda = '';

        if (tipoBusqueda === 'nombre') {

            nombreBusqueda = nombre;

        } else if (tipoBusqueda === 'nomina') {

            nominaBusqueda = numeroNomina;

        }

        if (!nombreBusqueda && !nominaBusqueda) {
            return;
        }

        const datosSolicitante = await this.buscarDatosSolicitanteDev(
            nombreBusqueda,
            nominaBusqueda
        );

        if (datosSolicitante) {

            switch (origen)
            {
                case "devolucion":
                    $('#devolucionSolicitante').val(
                        datosSolicitante.datos.NOMBRE_COMPLETO || ''
                    );

                    $('#devolucionNumEmpleado').val(
                        datosSolicitante.datos.NUM_NOMINA || ''
                    );

                    $('#devolucionArea').val(
                        datosSolicitante.datos.DEPARTAMENTO || ''
                    );
                    break;

                case "salida":
                    $('#solicitante').val(
                        datosSolicitante.datos.NOMBRE_COMPLETO || ''
                    );

                    $('#numEmpleado').val(
                        datosSolicitante.datos.NUM_NOMINA || ''
                    );

                    $('#area').val(
                        datosSolicitante.datos.DEPARTAMENTO || ''
                    );
                    break;
            }

            

            this.cargaFirmasPendiente = this.llenarFirmas(datosSolicitante);

            await this.cargaFirmasPendiente;

            this.cargaFirmasPendiente = null;

        } else {

            switch (origen) {
                case "devolucion":
                    $('#devolucionSolicitante').val('');
                    $('#devolucionNumEmpleado').val('');
                    $('#devolucionArea').val('');
                    break;

                case "salida":
                    $('#solicitante').val('');
                    $('#numEmpleado').val('');
                    $('#area').val('');
                    break;
            }

            await this.llenarFirmas(null);

            AlertManager.mostrar(
                'No se encontró el solicitante ingresado. Verifique que el nombre o número de nómina sean correctos y que pertenezca a la misma planta.',
                'info'
            );
        }
    }

    async llenarFirmas(datosSolicitante) {
        // Limpiar todos los selects
        const selectsAlmacen = ["#firmaAlmacen", "#devolucionEntrega"];
        const selectsAutoriza = ["#firmaAutoriza", "#devolucionRecibe"];
        [...selectsAlmacen, ...selectsAutoriza].forEach(sel => {
            $(sel).empty().append(`<option value="">Cargando...</option>`).prop('disabled', true);
        });
        try {
            const [entregadores] = await Promise.all([
                this.obtenerEmpleadosAlmacenPorRol('ENTREGADOR')
            ]);

            const opcionesEntregadores = entregadores.length > 0
                ? entregadores.map(e => {
                    // value = abreviatura del empleado (campo Pager en SAP). NUNCA el nombre completo:
                    //  - SAP la usa en Reference2 (solo caben 15 caracteres)
                    //  - la bitácora la guarda en RECIBE/ENTREGA (limite 30)
                    const abrev = (e.IDENTIFICADOR || '').toString().trim();
                    const etiqueta = abrev
                        ? e.NOMBRE_COMPLETO
                        : `${e.NOMBRE_COMPLETO} — sin abreviatura en SAP`;
                    return `<option value="${abrev}" data-codigo="${e.CODIGO_EMPLEADO || ''}" data-abreviatura="${abrev ? 1 : 0}">${etiqueta}</option>`;
                }).join('')
                : `<option value="">Sin entregadores disponibles</option>`;

            selectsAlmacen.forEach(sel => {
                $(sel).empty().append(opcionesEntregadores).prop('disabled', false);
            });

            $("#firmaAlmacen").val($("#firmaAlmacen option:first").val());
            $("#devolucionEntrega").val($("#devolucionEntrega option:first").val());

            selectsAutoriza.forEach(sel => {
                $(sel).empty().append(`<option value="">Selecciona primero un entregador</option>`).prop('disabled', true);
            });

            // ✅ Evento: al cambiar el entregador seleccionado, buscar su gerente/autorizador
            $("#firmaAlmacen").off('change').on('change', (e) => this.onEntregadorSeleccionado(e, "#firmaAutoriza", datosSolicitante));
            $("#devolucionEntrega").off('change').on('change', (e) => this.onEntregadorSeleccionado(e, "#devolucionRecibe", datosSolicitante));

            // ✅ Disparar manualmente el evento para el valor que quedó seleccionado por default
            if (entregadores.length > 0) {

                await this.onEntregadorSeleccionado(
                    $("#firmaAlmacen"),
                    "#firmaAutoriza",
                    datosSolicitante
                );

                await this.onEntregadorSeleccionado(
                    $("#devolucionEntrega"),
                    "#devolucionRecibe",
                    datosSolicitante
                );

            }

        } catch (error) {
            console.error('Error al llenar firmas:', error);
            [...selectsAlmacen, ...selectsAutoriza].forEach(sel => {
                $(sel).empty().append(`<option value="">Error al cargar</option>`);
            });
        }
    }

    async onEntregadorSeleccionado(event, selectorDestino, datosSolicitante) {
        const $select = event.currentTarget
            ? $(event.currentTarget)
            : $(event);

        const codigoEmpleado = $select.find(':selected').data('codigo');

        if (!datosSolicitante || !datosSolicitante.datos) {

            $(selectorDestino)
                .empty()
                .append(`<option value="">Sin autorizador disponible</option>`)
                .prop('disabled', true);

            return;
        }

        if (!codigoEmpleado) {
            $(selectorDestino).empty().append(`<option value="">Sin autorizador</option>`).prop('disabled', true);
            return;
        }

        $(selectorDestino).empty().append(`<option value="">Cargando...</option>`).prop('disabled', true);

        try {
            /*const autorizadores = await this.obtenerEmpleadosAlmacenPorRol('AUTORIZADOR', codigoEmpleado);*/
            const autorizadores = await this.obtenerEmpleadosAlmacenPorRol('AUTORIZADOR', datosSolicitante.datos.CODIGO_EMPLEADO);

            const opciones = autorizadores.length > 0
                ? autorizadores.map(a => {
                    // Igual que el almacenista: el value es la abreviatura (Pager), no el nombre.
                    const abrev = (a.IDENTIFICADOR || '').toString().trim();
                    const etiqueta = abrev
                        ? a.NOMBRE_COMPLETO
                        : `${a.NOMBRE_COMPLETO} — sin abreviatura en SAP`;
                    return `<option value="${abrev}" data-abreviatura="${abrev ? 1 : 0}">${etiqueta}</option>`;
                }).join('')
                : `<option value="">Sin autorizador disponible</option>`;

            $(selectorDestino).empty().append(opciones).prop('disabled', false);

        } catch (error) {
            console.error('Error al buscar autorizador:', error);
            $(selectorDestino).empty().append(`<option value="">Error al cargar</option>`).prop('disabled', true);
        }
    }

    // ========================================
    // RENDER: tabla de devoluciones con historial completo
    // (pendiente, parcial, total, rechazada)
    // ========================================
    async abrirModalDevolucion(salidas, devoluciones = []) {

        this.salidasOriginales = salidas;

        // ✅ CORREGIDO: Agrupar historial REAL de devoluciones por ID_SOLICITUD
        // Preservando TODOS los registros del historial, no solo agrupando
        const devolucionesPorSolicitud = {};
        (devoluciones || []).forEach(dev => {
            const key = dev.ID_SOLICITUD;
            if (!devolucionesPorSolicitud[key]) {
                devolucionesPorSolicitud[key] = [];
            }
            devolucionesPorSolicitud[key].push({
                FOLIO_DEVOLUCION: dev.FOLIO_DEVOLUCION,
                CANTIDAD_DEVUELTA: dev.CANTIDAD_DEVUELTA,
                FECHA_DEVOLUCION: dev.FECHA_DEVOLUCION,
                DEVUELVE: dev.DEVUELVE
            });
        });

        // Base: un renglón por solicitud, con la salida bruta REAL sumada
        const articulosBase = this._agruparSalidasPorSolicitud(salidas);

        $('#badgeTotalDevolucion').text(articulosBase.length);

        const tbody = $('#bodyArticulosDevolucion');
        tbody.empty();

        if (articulosBase.length === 0) {
            tbody.html(`
            <tr>
                <td colspan="14" class="text-center text-muted py-4">
                    <i class="bi bi-info-circle me-1"></i>
                    No hay artículos para devolver
                </td>
            </tr>
        `);
            $("#btnGuardarDevolucion").addClass("d-none");
            $("#btnRechazarDev").addClass("d-none");
        } else {

            $("#btnRechazarDev").removeClass("d-none");

            // ✅ Verificar si hay AL MENOS UNA fila con algo pendiente por devolver
            const hayPendienteDevolver = articulosBase.some(art => {
                const pend = art.CANTIDAD_SALIDA_BRUTA - art.CANTIDAD_DEVUELTA;
                const rechazado = art.DEVOLUCION_RECHAZADA === 1 || art.DEVOLUCION_RECHAZADA === '1';
                return pend > 0 && !rechazado;
            });

            articulosBase.forEach((art, index) => {
                const idSolicitud = String(art.ID_SOLICITUD || '');
                const cantidadSolicitada = art.CANTIDAD_SOLICITADA;
                const cantidadSurtidaBruta = art.CANTIDAD_SALIDA_BRUTA;
                const cantidadDevuelta = art.CANTIDAD_DEVUELTA;

                // ✅ Lo realmente disponible para devolver AHORA
                const cantidadPendienteDevolver = Math.max(0, cantidadSurtidaBruta - cantidadDevuelta);
                const yaDevueltoTotal = cantidadPendienteDevolver <= 0;

                const esRechazado = art.DEVOLUCION_RECHAZADA === 1 || art.DEVOLUCION_RECHAZADA === '1';
                const noEditable = yaDevueltoTotal || esRechazado;

                const claseFila = esRechazado
                    ? 'fila-devolucion-rechazada'
                    : (yaDevueltoTotal ? 'salida_completada' : '');

                // Tooltip contextual
                let tooltipAttr = '';
                if (esRechazado) {
                    const motivo = art.MOTIVO_RECHAZO || 'Devolución rechazada';
                    const comentario = art.COMENTARIOS_RECHAZO || '';
                    const textoTooltip = `❌ Devolución Rechazada\nMotivo: ${motivo}${comentario ? '\nComentario: ' + comentario : ''}`;
                    tooltipAttr = `data-bs-toggle="tooltip" data-bs-placement="top"
                               data-bs-custom-class="tooltip-devolucion-rechazada"
                               data-bs-title="${textoTooltip.replace(/"/g, '&quot;')}"`;
                } else if (yaDevueltoTotal) {
                    tooltipAttr = `data-bs-toggle="tooltip" data-bs-placement="top"
                               data-bs-custom-class="custom-tooltip"
                               data-bs-title="Ya se devolvió el total de esta refacción"`;
                }

                // ✅ Estatus visual (igual patrón que salidas)
                let estatusText, estatusClass;
                if (esRechazado) {
                    estatusText = 'Rechazada';
                    estatusClass = 'badge-cancelada text-white';
                } else if (yaDevueltoTotal && cantidadDevuelta > 0) {
                    estatusText = 'Devuelto Total';
                    estatusClass = 'badge btn-ptm-primary badge-custom';
                } else if (cantidadDevuelta > 0) {
                    estatusText = 'Devolución Parcial';
                    estatusClass = 'bg-orange text-dark';
                } else {
                    estatusText = 'Pendiente';
                    estatusClass = 'bg-warning text-dark';
                }

                // ✅ CORREGIDO: Obtener historial REAL de devoluciones
                const historialDev = devolucionesPorSolicitud[art.ID_SOLICITUD] || [];
                const popoverDevContent = this._construirPopoverDevoluciones(historialDev);
                const popoverDevEscaped = popoverDevContent.replace(/"/g, '&quot;').replace(/'/g, '&#39;');

                const badgeConteoDev = historialDev.length > 1
                    ? `<span class="badge bg-warning text-dark ms-1" title="${historialDev.length} devoluciones parciales">${historialDev.length}</span>`
                    : '';

                // ✅ MOSTRAR SIEMPRE el badge (incluso sin devoluciones)
                const celdaHistorial = `<span class="badge bg-secondary cursor-pointer folio-badge"
                       role="button" tabindex="0"
                       data-bs-toggle="popover"
                       data-bs-trigger="focus"
                       data-bs-html="true"
                       data-bs-placement="left"
                       data-bs-custom-class="popover-folios"
                       title="&lt;i class=&quot;bi bi-arrow-return-left me-2&quot;&gt;&lt;/i&gt;Historial de Devoluciones"
                       data-bs-content="${popoverDevEscaped}">
                       <i class="bi bi-info-circle"></i>
                   </span>${badgeConteoDev}`;


                // Indicador de pendiente
                const indicadorPendiente = (cantidadPendienteDevolver > 0 && !esRechazado)
                    ? `<span class="badge bg-orange ms-2 fw-semibold">${cantidadPendienteDevolver} pendiente</span>`
                    : '';

                tbody.append(`
            <tr class="${claseFila}" ${tooltipAttr}>

                <td class="text-center align-middle">
                    ${esRechazado ? '<i class="bi bi-x-circle-fill icono-rechazo-devolucion"></i>' : ''}
                    ${index + 1}
                </td>

                <td class="text-center align-middle">${celdaHistorial}</td>

                <td class="text-center align-middle">
                    <input type="checkbox" data-idsolicitud="${idSolicitud}"
                           class="form-check-input chk-articulo-devolucion"
                           ${noEditable ? 'disabled' : 'checked'}>
                </td>

                <td class="text-center align-middle">
                    <span class="badge bg-blue-ptm badge-custom">${art.ORDEN_TRABAJO || 'N/A'}</span>
                </td>

                <td class="text-center align-middle">
                    <small class="text-muted fw-semibold">${art.ItemCode || 'N/A'}</small>
                </td>

                <td class="align-middle">${art.ItemName || 'N/A'}</td>

                <td class="text-center align-middle fw-semibold">${cantidadSolicitada}</td>

                <td class="text-center align-middle fw-semibold text-success">${cantidadSurtidaBruta}</td>

                <td class="text-center align-middle">
                    <span class="badge ${estatusClass}">
                        <i class="bi bi-flag-fill me-1"></i>${estatusText}
                    </span>
                    ${indicadorPendiente}
                </td>

                <td class="text-center align-middle">
                    <input type="number"
                           class="form-control form-control-sm cant-devolver cantidadEditable text-center"
                           min="1"
                           max="${cantidadPendienteDevolver}"
                           value="${noEditable ? 0 : cantidadPendienteDevolver}"
                           data-idsolicitud="${art.ID_SOLICITUD}"
                           data-ordentrabajo="${art.ORDEN_TRABAJO || ''}"
                           data-codigo="${art.ItemCode || ''}"
                           data-articulo="${art.ItemName || ''}"
                           data-cantidadsolicitada="${cantidadSolicitada}"
                           data-cantidadsurtidabruta="${cantidadSurtidaBruta}"
                           data-cantidadpendiente="${cantidadPendienteDevolver}"
                           data-departamento="${art.DEPT || ''}"
                           data-proceso="${art.PROCESO || ''}"
                           data-gastos="${art.GASTOS || ''}"
                           data-cedis="${art.CEDIS || ''}"
                           ${noEditable ? 'disabled readonly' : ''}
                           required>
                </td>

                <td class="text-center align-middle fw-semibold">${art.DEPT}</td>
                <td class="text-center align-middle fw-semibold">${art.PROCESO}</td>
                <td class="text-center align-middle fw-semibold">${art.GASTOS}</td>
                <td class="text-center align-middle fw-semibold">${art.CEDIS}</td>

            </tr>
        `);
            });

            if (!hayPendienteDevolver) {
                $("#btnGuardarDevolucion").addClass("d-none");
                $("#btnRechazarDev").addClass("d-none");
            } else {
                $("#btnGuardarDevolucion").removeClass("d-none");
                $("#btnRechazarDev").removeClass("d-none");
            }
        }

        this._configurarEventosDevolucion();
        await this.llenarFirmas(null);

        $('#formDevolucionMercancia').removeClass('was-validated');
        $('#alertDevolucionContainer').empty();

        setTimeout(() => {
            $('[data-bs-toggle="tooltip"]').tooltip('dispose');
            $('[data-bs-toggle="tooltip"]').tooltip();
            this._inicializarPopoversFolios();
        }, 100);

        $('#devolucionMercancia').modal('show');
    }

    // ========================================
    // HELPER: agrupa cada movimiento de SALIDA en un renglón único por ID_SOLICITUD
    // y calcula la salida BRUTA real sumando CANTIDAD_SALIDA de cada movimiento
    // ========================================
    _agruparSalidasPorSolicitud(salidas) {
        const map = {};
        (salidas || []).forEach(s => {
            const key = s.ID_SOLICITUD;
            if (!map[key]) {
                map[key] = {
                    ID_SOLICITUD: s.ID_SOLICITUD,
                    ORDEN_TRABAJO: s.ORDEN_TRABAJO,
                    ItemCode: s.ItemCode,
                    ItemName: s.ItemName,
                    CostoPromedio: Number(s.CostoPromedio || 0),
                    CANTIDAD_SOLICITADA: Number(s.CANTIDAD_SOLICITADA || 0),
                    CANTIDAD_SALIDA_BRUTA: 0,
                    CANTIDAD_DEVUELTA: Number(s.CANTIDAD_DEVUELTA ?? 0),
                    ESTADO_DEVOLUCION: s.ESTADO_DEVOLUCION ?? 0,
                    DEVOLUCION_RECHAZADA: s.DEVOLUCION_RECHAZADA ?? 0,
                    MOTIVO_RECHAZO: s.MOTIVO_RECHAZO || '',
                    COMENTARIOS_RECHAZO: s.COMENTARIOS_RECHAZO || '',
                    DEPT: s.DEPT || '',
                    PROCESO: s.PROCESO || '',
                    GASTOS: s.GASTOS || '',
                    CEDIS: s.CEDIS || ''
                };
            }
            // Suma la salida bruta real (cada movimiento de salida individual)
            map[key].CANTIDAD_SALIDA_BRUTA += Number(s.CANTIDAD_SALIDA || 0);
        });
        return Object.values(map);
    }

    _configurarEventosDevolucion() {
        // ✅ Lógica "Seleccionar todos" - SOLO los que NO están disabled
        $('#chkSelAllDevolucion').off('change').on('change', () => {
            const checked = $('#chkSelAllDevolucion').prop('checked');

            // ✅ NUEVO: Seleccionar SOLO los checkboxes que NO estén disabled
            $('.chk-articulo-devolucion:not(:disabled)').prop('checked', checked);

            // ✅ Habilitar/deshabilitar inputs de cantidad según corresponda
            $('.chk-articulo-devolucion:not(:disabled)').each((idx, el) => {
                const $input = $(el).closest('tr').find('.cant-devolver');
                $input.prop('disabled', !checked);
            });
        });

        // ✅ Cuando se desmarca una fila
        $(document).off('change', '.chk-articulo-devolucion').on('change', '.chk-articulo-devolucion', () => {
            const total = $('.chk-articulo-devolucion:not(:disabled)').length;
            const seleccionados = $('.chk-articulo-devolucion:not(:disabled):checked').length;

            $('#chkSelAllDevolucion').prop('checked', total === seleccionados && total > 0);
            $('#chkSelAllDevolucion').prop('indeterminate', seleccionados > 0 && seleccionados < total);

            // Habilitar/deshabilitar input según checkbox
            $('.chk-articulo-devolucion').each(function () {
                const $input = $(this).closest('tr').find('.cant-devolver');
                $input.prop('disabled', !$(this).prop('checked'));
            });
        });

        // Por defecto deshabilitar los que no están seleccionados
        $('.chk-articulo-devolucion').each(function () {
            if (!$(this).prop('checked')) {
                $(this).closest('tr').find('.cant-devolver').prop('disabled', true);
            }
        });


        $('#devolucionNumEmpleado')
            .off('input blur')
            .on('input', function () {
                $(this).data('editado', true);
            })
            .on('blur', (e) => {
                const $el = $(e.currentTarget);

                if (!$el.data('editado')) return;
                $el.data('editado', false);

                this.busquedaSolicitanteDevPendiente =
                    this.buscarDatosSolicitanteChangeDev('nomina','devolucion');
            });
    }

    // ========================================
    // OBTENER IDS DE DEVOLUCIONES SELECCIONADAS
    // ========================================

    obtenerIdsSolicitudSeleccionadas() {
        const idsSeleccionados = [];

        $('.chk-articulo-devolucion:checked').each(function () {
            const idSolicitud = parseInt($(this).data('idsolicitud'), 10);
            if (!isNaN(idSolicitud)) {
                idsSeleccionados.push(idSolicitud);
            }
        });

        return idsSeleccionados;
    }

    validarSolicitudesSeleccionadas() {
        const ids = this.obtenerIdsSolicitudSeleccionadas();

        if (ids.length === 0) {
            AlertManager.mostrar('Seleccione al menos una salida de mercancía para continuar.', 'warning', 'alertDevolucionContainer');
            return null;
        }

        return ids;
    }

    // ========================================
    // ENTRADA DE MERCANCÍA
    // ========================================

    guardarEntradaMercancia() {
        const lineas = [];

        this.currentDocLinesOC.forEach((item) => {
            lineas.push({
                NumeroLinea: item.Linea,
                Cantidad: item.Cantidad,
                PrecioUnitario: item.PrecioU
            });
        });

        const payload = {
            DocEntryOrdenCompra: this.currentOC.DocEntry,
            Lineas: lineas
        };

        console.log("Request Entrada Mercancía:", payload);
        this.postCreateEntradaMercancia(payload);
    }

    async postCreateEntradaMercancia(requestEM) {
        try {
            const response = await $.ajax({
                url: `/${this.URLBase}/GenerarEntradaMercancia`,
                type: 'POST',
                contentType: 'application/json; charset=utf-8',
                data: JSON.stringify(requestEM),
                dataType: 'json'
            });

            console.log("Respuesta Entrada Mercancía:", response);

            if (response.Status === "OK") {
                const data = JSON.parse(response.Data);
                AlertManager.mostrar(`Entrada de Mercancía generada correctamente. Documento: ${data.DocNum}`, 'success');
                $("#entradaMercancia").modal("hide");
                this.appPrincipal._recargarDataTable();
            } else {
                AlertManager.mostrar(response.Message || 'Error al generar entrada de mercancía', 'warning');
            }
        } catch (error) {
            console.error('Error en postCreateEntradaMercancia:', error);
            AlertManager.mostrar('Error al conectar con el servidor', 'warning');
        }
    }

    // ========================================
    // SALIDA DE MERCANCÍA
    // ========================================

    async postCreateSalidaMercancia(requestSalida, $btn = null) {
        try {
            const response = await $.ajax({
                url: `/${this.URLBase}/GenerarSalidaMercancia`,
                type: 'POST',
                contentType: 'application/json; charset=utf-8',
                data: JSON.stringify(requestSalida),
                dataType: 'json'
            });

            console.log("Respuesta Salida Mercancía:", response);

            if (response.Status === "OK") {
                const data = JSON.parse(response.Data);
                AlertManager.mostrar(`Salida de Mercancía generada correctamente. Folio: ${data.DocNum}`, 'success');
                $('#salidaMercancia').modal('hide');
                this.limpiarFormulario();
                this.appPrincipal._recargarDataTable();
            } else {
                AlertManager.mostrar(response.Message || 'Error al generar salida de mercancía', 'warning');

                // Si el documento SÍ se creó en SAP pero no se pudo registrar (WARNING),
                // se refresca el listado para no dar la impresión de que no pasó nada.
                if (response.Data) {
                    try {
                        JSON.parse(response.Data);
                        this.appPrincipal._recargarDataTable();
                    } catch (e) { /* respuesta sin datos */ }
                }
            }
        } catch (error) {
            console.error('Error en postCreateSalidaMercancia:', error);
            AlertManager.mostrar('Error al conectar con el servidor', 'warning');
        } finally {
            // ✅ CORREGIDO: Solo si $btn existe
            if ($btn && $btn.length) {
                $btn.prop('disabled', false).html('<i class="bi bi-save me-1"></i>Guardar');
            }
        }
    }

    // ========================================
    // DEVOLUCIÓN DE MERCANCÍA
    // ========================================

    async postEntradaDevolucionMercancia(requestDevolucion, $btn = null) {
        try {
            const response = await $.ajax({
                url: `/${this.URLBase}/GenerarDevolucionMercancia`,
                type: 'POST',
                contentType: 'application/json; charset=utf-8',
                data: JSON.stringify(requestDevolucion),
                dataType: 'json'
            });

            console.log("Respuesta Devolución Mercancía:", response);

            if (response.Status === "OK") {
                const data = JSON.parse(response.Data);
                AlertManager.mostrar(`Devolución de Mercancía generada correctamente. Folio: ${data.DocNum}`, 'success');
                $('#salidaMercancia').modal('hide');
                this.appPrincipal._recargarDataTable();
                return true;
            } else {
                AlertManager.mostrar(response.Message || 'Error al generar devolución de mercancía', 'warning');

                if (response.Data) {
                    try {
                        JSON.parse(response.Data);
                        this.appPrincipal._recargarDataTable();
                    } catch (e) { /* respuesta sin datos */ }
                }
                return false;
            }
        } catch (error) {
            console.error('Error en postEntradaDevolucionMercancia:', error);
            AlertManager.mostrar('Error al conectar con el servidor', 'warning');
            return false;
        } finally {
            // ✅ CORREGIDO: Solo si $btn existe
            if ($btn && $btn.length) {
                $btn.prop('disabled', false).html('<i class="bi bi-save me-1"></i>Guardar');
            }
        }
    }

    // ========================================
    // MÉTODO PARA OBTENER SALIDA POR ID
    // ========================================

    async getSalidaM(IdSolicitud) {
        try {
            const response = await $.ajax({
                url: `/${this.URLBase}/GetMovimientoSalida`,
                method: 'GET',
                data: { idSol: IdSolicitud },
                dataType: 'json'
            });

            console.log("RESPONSE SALIDA M:", response);

            if (response.Status === "OK") {
                const data = JSON.parse(response.Data);
                return data[0] || {};
            }
            return {};
        } catch (error) {
            console.error('Error en getSalidaM:', error);
            return {};
        }
    }

    // ========================================
    // MÉTODOS DE SOLICITUD DE COMPRA
    // ========================================

    abrirModalSolicitudCompra(solicitudes) {
        this.solicitudesSeleccionadas = solicitudes;

        // ✅ Actualizar subtítulo con contador
        $('#modalSolicitudCompraTitulo').text('Generar Solicitud de Compra');
        $('.modal-subtitle-custom').html(
            `<i class="bi bi-list-check me-1"></i> 
             <strong>${solicitudes.length}</strong> artículo(s) con estatus Pendiente`
        );

        const tbody = $('#bodySeleccionadas');
        tbody.empty();

        if (!solicitudes || solicitudes.length === 0) {
            tbody.html(`
                <tr><td colspan="6" class="text-center">No hay artículos seleccionados</td</tr>
            `);
            return;
        }

        solicitudes.forEach((solicitud, index) => {
            // Mapear propiedades al modelo ArticuloSolicitudRefaccion
            const idSolicitud = solicitud.IdSolicitud ?? solicitud.idSolicitud ?? 0;
            const ordenTrabajo = solicitud.OrdenTrabajo ?? solicitud.ordenTrabajo ?? '';
            const codigoRefaccion = solicitud.RefaccionSolicitada ?? solicitud.codigoRefaccion ?? '';
            const nombreArticulo = solicitud.NombreArticulo ?? solicitud.refaccion ?? '';
            const cantidadReq = solicitud.Cantidad ?? solicitud.cantidad ?? 0;
            const stock = (solicitud.Stock ?? solicitud.stock ?? 0);
            const minStock = (solicitud.MinStock ?? solicitud.minStock ?? 0);
            const maxStock = (solicitud.MaxStock ?? solicitud.maxStock ?? 0);

            tbody.append(`
            <tr>
                <td class="text-center">
                    <input type="checkbox" class="form-check-input chk-solicitud-sc" checked>
                </td>
                <td class="text-center">
                    <span class="badge bg-blue-ptm badge-custom"><i class="bi bi-file-earmark-text me-1"></i>${ordenTrabajo || 'N/A'}</span>
                </td>
                <td class="text-center">
                    <small class="text-muted fw-s"><i class="bi bi-upc-scan me-1"></i>${codigoRefaccion || 'N/A'}</small>
                </td>
                <td><i class="bi bi-box-seam text-muted me-1"></i>${nombreArticulo || 'N/A'}</td>
                <td class="text-end fw-semibold"><i class="bi bi-box-seam text-info me-1"></i>${stock.toLocaleString('es-MX')}</td>
                <td class="text-end fw-semibold"><i class="bi bi-arrow-down-circle text-warning me-1"></i>${minStock.toLocaleString('es-MX')}</td>
                <td class="text-end fw-semibold"><i class="bi bi-arrow-up-circle text-success me-1"></i>${maxStock.toLocaleString('es-MX')}</td>
                <td class="text-center fw-semibold"><span class="badge bg-blue-ptm badge-custom">${cantidadReq}</span></td>
                <td class="text-center">
                    <input type="number"
                        class="form-control form-control-sm cant-encargar text-center"
                        min="1"
                        max="${cantidadReq}"
                        value="${cantidadReq}"
                        data-idsolicitud="${idSolicitud}"
                        data-ordentrabajo="${ordenTrabajo}"
                        data-codigorefaccion="${codigoRefaccion}"
                        data-refaccion="${nombreArticulo}"
                        data-cantidad="${cantidadReq}"
                        data-index="${index}"
                        required>
                </td>
            </tr>
        `);
        });

        // ✅ Configurar eventos del modal
        this._configurarEventosSolicitudCompra();

        $('#ComentariosSC').val('');
        $('#formSolicitudCompra').removeClass('was-validated');
        $('#alertSolicitudCompraContainer').empty();

        $('#solicitudCompra').modal('show');
    }

    _configurarEventosSolicitudCompra() {
        // ✅ Seleccionar todos
        $('#chkSelectAllSC').prop('checked', true);

        $('#chkSelectAllSC').off('change').on('change', () => {
            const checked = $('#chkSelectAllSC').prop('checked');
            $('.chk-solicitud-sc').prop('checked', checked);
            $('.cant-encargar').prop('disabled', !checked);
        });

        // ✅ Cuando se desmarca una fila
        $(document).off('change', '.chk-solicitud-sc').on('change', '.chk-solicitud-sc', () => {
            const total = $('.chk-solicitud-sc').length;
            const seleccionados = $('.chk-solicitud-sc:checked').length;

            $('#chkSelectAllSC').prop('checked', total === seleccionados);
            $('#chkSelectAllSC').prop('indeterminate', seleccionados > 0 && seleccionados < total);

            // Habilitar/deshabilitar input según checkbox
            $('.chk-solicitud-sc').each(function () {
                const $input = $(this).closest('tr').find('.cant-encargar');
                $input.prop('disabled', !$(this).prop('checked'));
            });
        });

        // ✅ Por defecto, deshabilitar los no seleccionados
        $('.chk-solicitud-sc').each(function () {
            if (!$(this).prop('checked')) {
                $(this).closest('tr').find('.cant-encargar').prop('disabled', true);
            }
        });
    }

    enviarSolicitudCompra(e) {
        e.preventDefault();

        // ✅ Validar que haya al menos una fila seleccionada
        const checkedRows = $('.chk-solicitud-sc:checked');
        if (checkedRows.length === 0) {
            AlertManager.mostrar('Debes seleccionar al menos un artículo para continuar.', 'warning', 'alertSolicitudCompraContainer');
            return false;
        }

        // ✅ Validar cantidades
        let cantidadesValidas = true;
        checkedRows.each(function () {
            const $input = $(this).closest('tr').find('.cant-encargar');
            const valor = parseInt($input.val());
            if (!valor || valor < 1) {
                $input.addClass('is-invalid');
                cantidadesValidas = false;
            } else {
                $input.removeClass('is-invalid');
            }
        });

        if (!cantidadesValidas) {
            AlertManager.mostrar('Por favor, capture la cantidad a encargar en todas las filas seleccionadas.', 'warning', 'alertSolicitudCompraContainer');
            return false;
        }

        // ✅ Validar comentario
        const comentario = $('#ComentariosSC').val().trim();
        if (!comentario) {
            AlertManager.mostrar('Por favor, ingresa un comentario.', 'warning', 'alertSolicitudCompraContainer');
            return false;
        }

        // ✅ Armar array de solicitudes
        const lineas = [];
        checkedRows.each(function () {
            const $row = $(this).closest('tr');
            const $input = $row.find('.cant-encargar');
            lineas.push({
                IdSolicitud: $input.data('idsolicitud'),
                CantidadEncargar: $input.val(),
                CodigoArticulo: $input.data('codigorefaccion'),
                Articulo: $input.data('refaccion')
            });
        });

        const datos = {
            Solicitudes: lineas,
            Comentarios: comentario,
            UsuarioSolicita: this.datos_usuario[0].EMAIL,
            CodigoEmpleadoSolicita: this.datos_usuario[0].CODIGOEMPLEADO,
            Planta: this.datos_usuario[0].PLANTA
        };

        const $btn = $("#btnGuardarSC");
        $btn.html('<span class="spinner-border spinner-border-sm me-2"></span>Guardando...');
        $btn.prop("disabled", true);

        $.ajax({
            url: `/${this.URLBase}/InsertarSolicitudOrdenCompraMP`,
            type: 'POST',
            contentType: 'application/json; charset=utf-8',
            data: JSON.stringify(datos),
            dataType: 'json',
            success: (response) => {
                // ✅ CORREGIDO: Manejo de estados correctos
                if (response.Status === 'SI' || response.Status === 'OK') {
                    AlertManager.mostrar(response.Message || 'Solicitud de compra generada correctamente.', 'success', 'alertSolicitudCompraContainer');
                    this._limpiarYRecargarDespuesDeCompra($btn);
                } else if (response.Status === 'PARCIAL' || response.Status === 'PARTIAL') {
                    AlertManager.mostrar(response.Message || 'Solicitud procesada parcialmente. Algunos artículos no pudieron ser procesados.', 'warning', 'alertSolicitudCompraContainer');
                    this._limpiarYRecargarDespuesDeCompra($btn);
                } else {
                    AlertManager.mostrar(response.Message || 'Error al realizar la solicitud de compra', 'warning', 'alertSolicitudCompraContainer');
                    $btn.html('<i class="bi bi-floppy-fill me-1"></i> Guardar');
                    $btn.prop("disabled", false);
                }
            },
            error: (xhr, status, error) => {
                console.error('Error en enviarSolicitudCompra:', error);
                AlertManager.mostrar('Error al conectar con el servidor', 'warning', 'alertSolicitudCompraContainer');
                $btn.html('<i class="bi bi-floppy-fill me-1"></i> Guardar');
                $btn.prop("disabled", false);
            }
        });
    }

    _limpiarYRecargarDespuesDeCompra($btn) {
        $btn.prop("disabled", false);
        $("#formSolicitudCompra")[0].reset();
        $("#formSolicitudCompra").removeClass("was-validated");
        $btn.html('<i class="bi bi-check-circle-fill me-2 text-white"></i>Guardado');

        // ✅ Limpiar checkboxes
        $('#tablaSolicitudesRefacciones tbody .chk-solicitud').prop('checked', false);
        $('#chkSelectAll').prop('checked', false).prop('indeterminate', false);

        // ✅ Recargar DataTable
        if ($.fn.DataTable.isDataTable('#tablaSolicitudesRefacciones')) {
            $('#tablaSolicitudesRefacciones').DataTable().ajax.reload(null, false);
        }

        setTimeout(() => {
            $btn.html('<i class="bi bi-floppy-fill me-1"></i> Guardar');
            $("#solicitudCompra").modal('hide');
        }, 2000);
    }

    _renderDetallesResponsive(columns) {
        const hiddenColumns = columns.filter(col => col.hidden);
        if (hiddenColumns.length === 0) return false;

        const normalizar = (texto) => {
            return texto.toUpperCase()
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .trim();
        };

        const obtenerIcono = (titulo) => {
            const tituloNorm = normalizar(titulo);
            const iconos = {
                'ID SOLICITUD': 'bi bi-hash',
                'ORDEN TRABAJO': 'bi bi-file-earmark-text',
                'REFACCION SOLICITADA': 'bi bi-tools',
                'CANTIDAD': 'bi bi-123',
                'NIVEL URGENCIA': 'bi bi-exclamation-triangle-fill',
                'DESCRIPCION NECESIDAD': 'bi bi-card-text',
                'FECHA SOLICITUD': 'bi bi-calendar-event',
                'ESTATUS': 'bi bi-flag-fill',
                'USUARIO SOLICITA': 'bi bi-person-fill',
                'USUARIO ATIENDE': 'bi bi-person-check-fill',
                'FECHA ATENCION': 'bi bi-calendar-check',
                'ACCIONES': 'bi bi-lightning-fill'
            };
            return iconos[tituloNorm] || 'bi bi-circle-fill';
        };

        let detallesHtml = '';
        hiddenColumns.forEach((col) => {
            const iconClass = obtenerIcono(col.title);
            const valueContent = col.data || '<em class="text-muted">Sin información</em>';
            detallesHtml += `
                <div class="row mb-3 py-2 border-bottom align-items-center">
                    <div class="col-5">
                        <i class="${iconClass} me-2" style="font-size:1.3rem; color:#0D6EFD;"></i>
                        <strong>${col.title}</strong>
                    </div>
                    <div class="col-7">
                        <span class="badge px-3 py-2" style="background-color:#F2F2F2; color:#333;">${valueContent}</span>
                    </div>
                </div>
            `;
        });

        return `
            <div class="card shadow-sm mt-3">
                <div class="card-header bg-light">
                    <h5 class="mb-0"><i class="bi bi-tools me-2" style="color:#0D6EFD;"></i>Detalle de Solicitud</h5>
                </div>
                <div class="card-body">${detallesHtml}</div>
                <div class="card-footer bg-light text-muted">
                    <small>Última actualización: ${new Date().toLocaleDateString()}</small>
                </div>
            </div>
        `;
    }

    _getColumnDefs() {
        return [
            // Columna 0: Control Responsive
            { className: 'dtr-control', orderable: false, data: null, defaultContent: '', width: '30px' },

            // Columna 1: Checkbox
            {
                data: null, orderable: false, className: 'text-center all', width: '40px',
                render: (data, type, row) => {
                    return `<input type="checkbox" class="chk-solicitud form-check-input"
                          data-ordentrabajo="${row.OrdenTrabajo || ''}"
                          data-estatus="${row.Estatus || ''}"
                          data-solicita="${row.NombreEmpleado || ''}">`;
                }
            },

            // Columna 2: Acciones
            {
                data: null, orderable: false, className: 'all text-center', width: '100px',
                render: (data, type, row) => this._renderAcciones(row)
            },

            // Columna 3: Orden Trabajo
            {
                data: "OrdenTrabajo", className: "text-center",
                render: (data) => data ? `<span class="badge bg-primary badge-custom"><i class="bi bi-clipboard-data me-1"></i>${data}</span>` : ''
            },

            // Columna 4: Total Artículos
            {
                data: "TotalSolicitudes", className: "text-center",
                render: (data) => `<em class="text-muted"><i class="bi bi-box-seam me-1"></i>${data || 0}</em>`
            },

            // Columna 5: Total Cantidad
            {
                data: "TotalCantidad", className: "text-center",
                render: (data) => `<em class="text-muted"><i class="bi bi-boxes me-1"></i>${data || 0}</em>`
            },

            // Columna 6: Total Atendidas
            {
                data: "TotalAtendidas", className: "text-center",
                render: (data) => data && data > 0
                    ? `<span class="badge btn-ptm-primary badge-custom"><i class="bi bi-check-circle me-1"></i>${data}</span>`
                    : '<em class="text-muted"><i class="bi bi-check-circle me-1"></i>0</em>'
            },

            // Columna 7: Nivel Urgencia
            {
                data: "NivelUrgencia", className: "text-center",
                render: (data) => this._renderUrgencia(data)
            },

            // Columna 8: Fecha
            {
                data: null, className: "text-center",
                render: (data, type, row) => `<small class="text-muted"><i class="bi bi-calendar-event me-1"></i>${row.FechaPrimera || ''}</small>`
            },

            // Columna 9: Estatus
            {
                data: "Estatus", className: "all text-center",
                render: (data, type, row) => this._renderEstatus(data, row)
            },

            // Columna 10: Folio Compra
            {
                data: "FolioCompra", className: "text-center",
                render: (data) => data && data !== ''
                    ? `<span class="badge bg-primary badge-custom"><i class="bi bi-cash-stack me-1"></i>${data}</span>`
                    : '<em class="text-muted"><i class="bi bi-receipt me-1"></i>Sin OC</em>'
            },

            // Columna 11: Usuario Solicita
            {
                data: "UsuarioSolicita",
                render: (data, type, row) => {
                    const nombre = (row && row.NombreEmpleado) ? String(row.NombreEmpleado).trim() : '';
                    const correo = data ? String(data).trim() : '';

                    if (!nombre && !correo) {
                        return '<em class="text-muted"><i class="bi bi-person-x me-1"></i>N/A</em>';
                    }

                    // Se muestra el nombre; el correo queda en el tooltip.
                    const titulo = (nombre && correo)
                        ? ` title="${correo.replace(/"/g, '&quot;')}"`
                        : '';
                    const texto = nombre || correo;

                    return `<span class="badge btn-ptm-mid badge-custom"${titulo}><i class="bi bi-person-circle me-1"></i>${texto}</span>`;
                }
            },

            // Columna 12: Usuario Atiende
            {
                data: "UsuarioAtiende",
                render: (data, type, row) => {
                    if (!data) {
                        return '<em class="text-muted"><i class="bi bi-person-dash me-1"></i>Sin asignar</em>';
                    }
                    // El SP manda el detalle de las entregas (nombre + fecha) para el tooltip.
                    const detalle = (row && row.UsuarioAtiendeDetalle)
                        ? String(row.UsuarioAtiendeDetalle).replace(/"/g, '&quot;')
                        : '';
                    const titulo = detalle ? ` title="${detalle}"` : '';
                    return `<span class="badge btn-ptm-primary badge-custom"${titulo}><i class="bi bi-person-check me-1"></i>${data}</span>`;
                }
            }
        ];
    }

    _getColumnDefsConfig() {
        return [
            { orderable: false, targets: [0, 1, 2] },
            //{ visible: false, targets: [9] },
            { className: "text-center", targets: '_all' },
            // Prioridades responsive
            { responsivePriority: 1, targets: 0 },
            { responsivePriority: 2, targets: 1 },
            { responsivePriority: 3, targets: 2 },
            { responsivePriority: 4, targets: 8 },
            { responsivePriority: 5, targets: 9 },
            { responsivePriority: 6, targets: 3 },
            { responsivePriority: 7, targets: 4 },
            { responsivePriority: 8, targets: 5 },
            { responsivePriority: 9, targets: 6 },
            { responsivePriority: 10, targets: 7 },
            { responsivePriority: 11, targets: 10 },
            { responsivePriority: 12, targets: 11 },
        ];
    }

    _renderAcciones(row) {
        const ordenTrabajo = row.OrdenTrabajo || '';
        const estatus = row.Estatus || '';
        const solicita = row.UsuarioSolicita || '';
        const Nombresolicita = row.NombreEmpleado || '';
        const NumeroEmpleado = row.NumeroEmpleado || '';
        const Departamento = row.Departamento || '';

        const totalPendienteDevolucion =
            row.totalPendienteDevolucion || 0;
        const esAdmin = true; // o basado en this.datos_usuario[0].TIPOUSUARIO

        const dataAttrs = `data-ordentrabajo="${ordenTrabajo}" data-estatus="${estatus}" data-solicita="${solicita}" data-nombresolicita="${Nombresolicita}" data-numeroempleado="${NumeroEmpleado}" data-departamento="${Departamento}" data-totalatendidas="${totalPendienteDevolucion}"`;

        const btn = (color, cssClass, icon, tooltip, attrs = '') =>
            `<button class="btn btn-sm ${color} ${cssClass}" data-bs-toggle="tooltip" data-bs-title="${tooltip}" ${attrs} ${dataAttrs}>
                <i class="bi bi-${icon}"></i>
            </button>`;

        const enCompra = estatus === 'En Compra'; // 🆕
        const disabledAttr = enCompra ? 'disabled' : ''; // 🆕

        const devolucionBtn = esAdmin && totalPendienteDevolucion > 0
            ? btn('btn-ptm-primary', 'btn-devolucion-mercancia', 'arrow-return-left', 'Generar Devolución de Mercancía', disabledAttr) // 🆕
            : '';

        const salidaBtn = esAdmin
            ? btn('btn-ptm-mid', 'btn-salida-mercancia', 'box-arrow-up', 'Generar Salida de Mercancía', disabledAttr) // 🆕
            : '';

        return `${devolucionBtn}${salidaBtn}`;
    }

    _renderUrgencia(data) {
        if (!data) return '';

        const map = {
            'Normal': { class: 'btn-ptm-primary', icon: 'circle-fill' },
            'Urgente': { class: 'bg-warning text-dark', icon: 'exclamation-triangle-fill' },
            'Crítico': { class: 'bg-danger', icon: 'exclamation-octagon-fill' },
            'Critico': { class: 'bg-danger', icon: 'exclamation-octagon-fill' }
        };

        const cfg = map[data] || { class: 'bg-secondary', icon: 'circle' };
        return `<span class="badge ${cfg.class} badge-custom"><i class="bi bi-${cfg.icon} me-1"></i>${data}</span>`;
    }

    _renderEstatus(data, row = null) {
        if (!data) return '';

        const map = {
            'Pendiente': { icon: 'hourglass-split', color: 'bg-warning text-dark' },  // 🆕
            'Parcial': { icon: 'circle-half', color: 'bg-orange text-dark' },         // 🆕 neto incompleto
            'Atendida': { icon: 'check-circle-fill', color: 'btn-ptm-mid' },  // 🆕
            'No surtido': { icon: 'slash-circle-fill', color: 'badge-nosurtido' },    // 🆕 (bg-secondary no existe en el tema)
            'Devuelta': { icon: 'arrow-return-left', color: 'badge-devuelta' },       // 🆕
            'Cancelado': { icon: 'x-circle-fill', color: 'btn-ptm-danger' },  // 🆕
            'En Compra': { icon: 'cart-check-fill', color: 'btn-ptm-mid' },  // 🆕
        };

        const cfg = map[data] || { icon: 'circle-fill', color: 'btn-ptm-primary' };

        // ✅ Desglose: badge del estado dominante + contador "4/5" y tooltip
        //    con el detalle de las lineas (mezcla de atendidas / no surtidas / parciales).
        let contador = '';
        let tooltip = '';

        if (row) {
            const desglose = [
                ['Pendiente', Number(row.TotalPendientes) || 0, 'pendiente', 'pendientes'],
                ['Parcial', Number(row.TotalParciales) || 0, 'parcial', 'parciales'],
                ['No surtido', Number(row.TotalNoSurtidas) || 0, 'no surtida', 'no surtidas'],
                ['Devuelta', Number(row.TotalDevueltas) || 0, 'devuelta', 'devueltas'],
                ['Atendida', Number(row.TotalAtendidas) || 0, 'atendida', 'atendidas']
            ];

            const total = Number(row.TotalSolicitudes) || desglose.reduce((a, d) => a + d[1], 0);
            const propio = (desglose.find(d => d[0] === data) || [null, 0])[1];

            if (total > 1 && propio > 0) contador = ` ${propio}/${total}`;

            const partes = desglose
                .filter(d => d[1] > 0)
                .map(d => `${d[1]} ${d[1] === 1 ? d[2] : d[3]}`);

            // El tooltip se muestra SIEMPRE (aunque la OT sea de un solo estado),
            // para que al posarse sobre el badge siempre haya una explicación.
            if (partes.length > 0) {
                tooltip = `${total} ${total === 1 ? 'refacción' : 'refacciones'}: ${partes.join(' · ')}`;
            }
        }

        const titleAttr = tooltip
            ? ` data-bs-toggle="tooltip" data-bs-placement="top" data-bs-custom-class="custom-tooltip" data-bs-title="${tooltip.replace(/"/g, '&quot;')}"`
            : '';
        return `<span class="badge ${cfg.color} badge-custom"${titleAttr}><i class="bi bi-${cfg.icon} me-1"></i>${data}${contador}</span>`;
    }

    _configurarEventosDataTable() {
        // ✅ Select All
        $('#chkSelectAll').off('change').on('change', function () {
            const checked = $(this).is(':checked');
            $('#tablaSolicitudesRefacciones tbody .chk-solicitud').prop('checked', checked);
        });

        // ✅ Sync estado del chkSelectAll
        $('#tablaSolicitudesRefacciones tbody').off('change', '.chk-solicitud').on('change', '.chk-solicitud', () => {
            const total = $('#tablaSolicitudesRefacciones tbody .chk-solicitud').length;
            const seleccionados = $('#tablaSolicitudesRefacciones tbody .chk-solicitud:checked').length;
            $('#chkSelectAll').prop('checked', total === seleccionados);
            $('#chkSelectAll').prop('indeterminate', seleccionados > 0 && seleccionados < total);
        });

        // ✅ Reinicializar tooltips
        $('[data-bs-toggle="tooltip"]').tooltip();
    }

    async obtenerEmpleadosAlmacenPorRol(rol, codigoEmpleado = null) {
        try {
            const planta = this.datos_usuario[0].PLANTA;
            const data = { planta, rol };

            // Solo se manda cuando aplica (rol AUTORIZADOR)
            if (codigoEmpleado) {
                data.codigoEmpleado = codigoEmpleado;
            }

            const response = await $.ajax({
                url: `/${this.URLBase}/GetEmpleadosAlmacenPorRol`,
                method: 'GET',
                data: data,
                dataType: 'json'
            });
            if (response.Status === 'OK') {
                return JSON.parse(response.Data);
            }
            console.warn(`Sin empleados para rol ${rol}:`, response.Message);
            return [];
        } catch (error) {
            console.error(`Error al obtener empleados rol ${rol}:`, error);
            return [];
        }
    }
}

// ========================================
// GESTOR DE UI (CORREGIDO Y OPTIMIZADO)
// ========================================
class UIManager {

    // ========================================
    // INICIALIZACIÓN PRINCIPAL
    // ========================================

    static inicializarUI(datosUsuario) {
        // Configuración de navegación
        $("#SolicitudRefaccionesURL").addClass("selected-item");

        // Expandir contenedor padre
        $("#AlmacenContainer").addClass("selected");
        $("#AlmacenContainer a").addClass("whiteText");
        $("#almacen-collapse").addClass("show");

        // Configurar filtro de planta (readonly)
        $("#FiltroPlanta").val(datosUsuario.PLANTA);
        $("#FiltroPlanta").prop("disabled", true);

        // Inicializar tooltips
        this.inicializarTooltips();

        // Establecer fechas por defecto
        $('#FiltroFechaInicio').val(DateUtils.obtenerPrimerDiaMesActual());
        $('#FiltroFechaFin').val(DateUtils.obtenerUltimoDiaMesActual());
    }

    static inicializarTooltips() {
        // ✅ Versión más segura
        $('[data-bs-toggle="tooltip"]').each(function () {
            const tooltip = bootstrap.Tooltip.getInstance(this);
            if (tooltip) tooltip.dispose();
        });

        // Inicializar nuevos tooltips
        const tooltipTriggerList = [].slice.call(
            document.querySelectorAll('[data-bs-toggle="tooltip"]')
        );

        tooltipTriggerList.forEach((tooltipTriggerEl) => {
            return new bootstrap.Tooltip(tooltipTriggerEl);
        });
    }

    // ========================================
    // AUTOCOMPLETADORES
    // ========================================

    static createAutoComplete(input, list, data, onSelect) {
        // ✅ Validar que existan los elementos
        if (!input.length || !list.length) {
            console.warn('Elementos de autocomplete no encontrados');
            return;
        }

        let timeout = null;

        input.on("input", function () {
            const val = this.value.toLowerCase();

            if (timeout) clearTimeout(timeout);

            timeout = setTimeout(() => {
                list.empty().addClass("d-none");

                if (!val || val.length < 1) return;

                const filtered = data.filter(x => x.toLowerCase().includes(val));

                if (filtered.length === 0) {
                    list.append(`<button type="button" class="list-group-item list-group-item-action text-muted">Sin resultados</button>`);
                } else {
                    filtered.forEach(item => {
                        list.append(`<button type="button" class="list-group-item list-group-item-action">${item}</button>`);
                    });
                }

                list.removeClass("d-none");
            }, 300);
        });

        list.on("click", "button", function () {
            input.val($(this).text());
            list.addClass("d-none");
            if (onSelect && typeof onSelect === 'function') {
                onSelect($(this).text());
            }
        });

        // ✅ Cerrar al hacer click fuera
        $(document).on('click', (e) => {
            if (!input.is(e.target) && !list.is(e.target) && !list.has(e.target).length) {
                list.addClass("d-none");
            }
        });
    }

    static createAutoCompleteAjax(input, list, url, onSelect, renderItem, idValor) {
        // ✅ Validar que existan los elementos
        if (!input.length || !list.length) {
            console.warn('Elementos de autocomplete no encontrados');
            return;
        }

        let timeout = null;
        let currentRequest = null;

        input.on("input", function () {
            const val = $(this).val().trim();

            list.empty().addClass("d-none");

            if (timeout) clearTimeout(timeout);

            timeout = setTimeout(() => {
                if (!val || val.length < 2) return;

                if (currentRequest) {
                    currentRequest.abort();
                }

                list.removeClass("d-none").html(`<div class="list-group-item text-muted">Buscando...</div>`);

                currentRequest = $.ajax({
                    url: url,
                    method: "GET",
                    data: { ParamB: `${val}%` },
                    success: function (response) {
                        list.empty();

                        let data = [];
                        try {
                            data = JSON.parse(response.Data);
                        } catch (e) {
                            console.error('Error parsing response:', e);
                            list.append(`<div class="list-group-item text-danger">Error al procesar datos</div>`);
                            return;
                        }

                        if (!data || data.length === 0) {
                            list.append(`<div class="list-group-item text-muted">Sin resultados</div>`);
                            return;
                        }

                        data.forEach(item => {
                            const content = renderItem && typeof renderItem === 'function'
                                ? renderItem(item)
                                : item[idValor] || JSON.stringify(item);

                            list.append(`
                                <button type="button" class="list-group-item list-group-item-action" 
                                        data-val='${item[idValor] || ''}' 
                                        data-item='${JSON.stringify(item).replace(/'/g, "&#39;")}'>
                                    ${content}
                                </button>
                            `);
                        });
                    },
                    error: function (xhr, status) {
                        if (status !== "abort") {
                            list.html(`<div class="list-group-item text-danger">Error al buscar</div>`);
                        }
                    }
                });

            }, 400);
        });

        list.on("click", "button", function () {
            const item = $(this).data("item");
            const text = $(this).data("val");

            input.val(text);
            list.addClass("d-none");

            if (onSelect && typeof onSelect === 'function') {
                onSelect(item, text);
            }
        });

        // ✅ Cerrar al hacer click fuera
        $(document).on('click', (e) => {
            if (!input.is(e.target) && !list.is(e.target) && !list.has(e.target).length) {
                list.addClass("d-none");
            }
        });
    }

    static createAutoCompleteCC(input, list, url, onSelect, renderItem, idValor) {
        // ✅ Similar a createAutoCompleteAjax pero con diferentes parámetros
        let timeout = null;
        let currentRequest = null;

        input.on("input", function () {
            const val = $(this).val().trim();

            list.empty().addClass("d-none");

            if (timeout) clearTimeout(timeout);

            timeout = setTimeout(() => {
                if (!val || val.length < 2) return;

                if (currentRequest) {
                    currentRequest.abort();
                }

                list.removeClass("d-none").html(`<div class="list-group-item text-muted">Buscando...</div>`);

                currentRequest = $.ajax({
                    url: url,
                    method: "GET",
                    data: { dimCode: `${val}%` },
                    success: function (response) {
                        list.empty();

                        let data = [];
                        try {
                            data = JSON.parse(response.Data);
                        } catch (e) {
                            console.error('Error parsing response:', e);
                            list.append(`<div class="list-group-item text-danger">Error al procesar datos</div>`);
                            return;
                        }

                        console.log("Centro Costos:", data);

                        if (!data || data.length === 0) {
                            list.append(`<div class="list-group-item text-muted">Sin resultados</div>`);
                            return;
                        }

                        data.forEach(item => {
                            const content = renderItem && typeof renderItem === 'function'
                                ? renderItem(item)
                                : item[idValor] || JSON.stringify(item);

                            list.append(`
                                <button type="button" class="list-group-item list-group-item-action" 
                                        data-val='${item[idValor] || ''}' 
                                        data-item='${JSON.stringify(item).replace(/'/g, "&#39;")}'>
                                    ${content}
                                </button>
                            `);
                        });
                    },
                    error: function (xhr, status) {
                        if (status !== "abort") {
                            list.html(`<div class="list-group-item text-danger">Error al buscar</div>`);
                        }
                    }
                });

            }, 400);
        });

        list.on("click", "button", function () {
            const item = $(this).data("item");
            const text = $(this).data("val");

            input.val(text);
            list.addClass("d-none");

            if (onSelect && typeof onSelect === 'function') {
                onSelect(item, text);
            }
        });

        // ✅ Cerrar al hacer click fuera
        $(document).on('click', (e) => {
            if (!input.is(e.target) && !list.is(e.target) && !list.has(e.target).length) {
                list.addClass("d-none");
            }
        });
    }
}


// ========================================
// GESTOR DE BADGES (CORREGIDO)
// ========================================
class BadgeManager {
    static obtenerUrgenciaBadgeColor(urgencia) {
        const colores = {
            'Normal': 'primary',
            'Urgente': 'warning',
            'Crítico': 'danger',
            'Critico': 'danger'
        };
        return colores[urgencia] || 'secondary';
    }

    static obtenerUrgenciaBadgeIcono(urgencia) {
        const iconos = {
            'Normal': 'circle-fill',
            'Urgente': 'exclamation-triangle-fill',
            'Crítico': 'exclamation-octagon-fill',
            'Critico': 'exclamation-octagon-fill'
        };
        return iconos[urgencia] || 'circle';
    }

    static obtenerEstatusBadgeColor(estatus) {
        const colores = {
            'Pendiente': 'info',
            'Autorizado': 'success',
            'Rechazado': 'warning',
            'En tránsito': 'warning',
            'Entregado': 'success',
            'Atendida': 'success',
            'Cancelado': 'secondary'
        };
        return colores[estatus] || 'secondary';
    }

    static obtenerEstatusBadgeIcono(estatus) {
        const iconos = {
            'Pendiente': 'clock',
            'Autorizado': 'check-circle',
            'Rechazado': 'x-circle',
            'En tránsito': 'truck',
            'Entregado': 'box-seam',
            'Atendida': 'check-circle',
            'Cancelado': 'x-circle'
        };
        return iconos[estatus] || 'circle';
    }

    static crearBadge(texto, tipo, variante = '') {
        const color = this.obtenerUrgenciaBadgeColor(tipo);
        const icono = this.obtenerUrgenciaBadgeIcono(tipo);
        const extraClass = variante || '';

        return `<span class="badge bg-${color} ${extraClass}">
                    <i class="bi bi-${icono} me-1"></i>${texto}
                </span>`;
    }
}


// ========================================
// EXPORTADOR EXCEL - BACKORDER DE REFACCIONES
// 4 hojas: Resumen, Backorder por articulo, Detalle por OT y Bitacora.
// Usa los filtros de pantalla; el periodo se aplica por fecha de solicitud.
// ========================================
class ExcelExporterBackorder {
    constructor(urlBase) {
        this.urlBase = urlBase || 'Almacen';
        this.COLOR = {
            azul: '0066B3',
            azulOscuro: '004A8F',
            azulClaro: '1E9BD7',
            azulSuave: 'EAF3FB',
            borde: 'BFBFBF',
            verdeFondo: 'DFF5E3',
            verdeTexto: '1E7B34',
            ambarFondo: 'FFF3CD',
            ambarTexto: '8A6D00',
            rojoFondo: 'F8D7DA',
            rojoTexto: '8B1A1A',
            grisFondo: 'E9ECEF',
            grisTexto: '3A4149'
        };
    }

    // ---------------------------------------------------------------
    // Utilidades
    // ---------------------------------------------------------------
    _num(v) {
        const n = Number(v);
        return isNaN(n) ? 0 : n;
    }

    _fecha(v) {
        if (!v) return null;
        if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
        const s = String(v).trim();

        // El servidor manda la fecha/hora de Mexico SIN zona (ej. "2026-12-02T17:00:00").
        // Se arma con componentes UTC para que Excel muestre la misma hora de pared
        // (ExcelJS escribe el valor usando los componentes UTC del Date).
        const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
        if (m) {
            return new Date(Date.UTC(
                Number(m[1]), Number(m[2]) - 1, Number(m[3]),
                Number(m[4] || 0), Number(m[5] || 0), Number(m[6] || 0)
            ));
        }

        const d = new Date(s);
        return isNaN(d.getTime()) ? null : d;
    }

    _fmtYmd(ymd) {
        if (!ymd) return '—';
        const p = String(ymd).split('-');
        return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : String(ymd);
    }

    _persona(nombre, abrev) {
        const n = (nombre || '').trim();
        const a = (abrev || '').trim();
        if (n && a) return `${n} (${a})`;
        return n || a || '';
    }

    _estadoInfo(estado) {
        switch (String(estado || '').toUpperCase()) {
            case 'ATENDIDA': return { texto: '✔ Atendida', fill: this.COLOR.verdeFondo, font: this.COLOR.verdeTexto };
            case 'PARCIAL': return { texto: '⏳ Parcial', fill: this.COLOR.ambarFondo, font: this.COLOR.ambarTexto };
            case 'PENDIENTE': return { texto: '⚠ Pendiente', fill: 'FFF8E1', font: this.COLOR.ambarTexto };
            case 'NO SURTIDO': return { texto: '✖ No surtida', fill: this.COLOR.rojoFondo, font: this.COLOR.rojoTexto };
            case 'MIXTO': return { texto: '◑ Con no surtidas', fill: this.COLOR.rojoFondo, font: this.COLOR.rojoTexto };
            case 'DEVUELTA': return { texto: '↩ Devuelta', fill: this.COLOR.grisFondo, font: this.COLOR.grisTexto };
            default: return { texto: estado || '', fill: null, font: '000000' };
        }
    }

    _accionInfo(accion) {
        switch (String(accion || '').toUpperCase()) {
            case 'SOLICITUD': return { texto: '✚ Solicitud', fill: this.COLOR.azulSuave, font: this.COLOR.azulOscuro };
            case 'CAMBIO': return { texto: '✎ Cambio', fill: this.COLOR.ambarFondo, font: this.COLOR.ambarTexto };
            case 'NO_SURTIDO': return { texto: '✖ No surtida', fill: this.COLOR.rojoFondo, font: this.COLOR.rojoTexto };
            case 'AUTORIZA': return { texto: '✔ Autorizada', fill: this.COLOR.verdeFondo, font: this.COLOR.verdeTexto };
            case 'RECHAZA': return { texto: '⊘ Rechazada', fill: this.COLOR.grisFondo, font: this.COLOR.grisTexto };
            default: return { texto: accion || '', fill: null, font: '000000' };
        }
    }

    _borde() {
        const c = { style: 'thin', color: { argb: 'FF' + this.COLOR.borde } };
        return { top: c, left: c, bottom: c, right: c };
    }

    _filtros() {
        return {
            FiltroFechaInicio: $('#FiltroFechaInicio').val() || null,
            FiltroFechaFin: $('#FiltroFechaFin').val() || null,
            FiltroOrdenTrabajo: $('#FiltroOrdenTrabajo').val() || null,
            FiltroPlanta: $('#FiltroPlanta').val() || null,
            FiltroNivelUrgencia: $('#FiltroNivelUrgencia').val() || null,
            FiltroRefaccion: $('#FiltroRefaccion').val() || null
        };
    }

    _normalizar(l) {
        return {
            id: l.ID_SOLICITUD,
            ot: l.ORDEN_TRABAJO || '',
            planta: l.PLANTA || '',
            urgencia: l.NIVEL_URGENCIA || '',
            tipo: String(l.TIPO_REFACCION || 'IDONEO').toUpperCase(),
            fechaSolicitud: this._fecha(l.FECHA_SOLICITUD),
            itemCode: l.ITEMCODE || '',
            itemName: l.ITEMNAME || '',
            umi: l.UMI || '',
            cantidadFinal: this._num(l.CANTIDAD_FINAL),
            estatusSolicitud: l.ESTATUS_SOLICITUD || '',
            solicitante: l.SOLICITANTE_NOMBRE || '',
            nomina: l.SOLICITANTE_NUMERO || '',
            depto: l.SOLICITANTE_DEPTO || '',
            refaccionInicial: l.REFACCION_INICIAL || '',
            cantidadInicial: this._num(l.CANTIDAD_INICIAL),
            fechaCambio: this._fecha(l.FECHA_CAMBIO),
            fechaNoSurtido: this._fecha(l.FECHA_NO_SURTIDO),
            fechaAutorizacion: this._fecha(l.FECHA_AUTORIZACION),
            fechaUltimoCambio: this._fecha(l.FECHA_ULTIMO_CAMBIO),
            ultimaAccion: l.ULTIMA_ACCION || '',
            ultimoUsuario: l.ULTIMO_USUARIO || '',
            entregada: this._num(l.CANTIDAD_ENTREGADA),
            devuelta: this._num(l.CANTIDAD_DEVUELTA),
            pendiente: this._num(l.CANTIDAD_PENDIENTE),
            fechaEntrega: this._fecha(l.FECHA_ULTIMA_SALIDA),
            fechaDevolucion: this._fecha(l.FECHA_ULTIMA_DEVOLUCION),
            almacenistaEntrega: this._persona(l.ALMACENISTA_ENTREGA_NOMBRE, l.ALMACENISTA_ENTREGA_ABREV),
            autoriza: this._persona(l.AUTORIZA_SALIDA_NOMBRE, l.AUTORIZA_SALIDA_ABREV),
            recibeDevolucion: this._persona(l.RECIBE_DEVOLUCION_NOMBRE, l.RECIBE_DEVOLUCION_ABREV),
            entregaDevolucion: this._persona(l.ENTREGA_DEVOLUCION_NOMBRE, l.ENTREGA_DEVOLUCION_ABREV),
            folios: [l.FOLIOS_SALIDA, l.FOLIOS_DEVOLUCION].filter(Boolean).join(' / '),
            aprobacion: l.APROBACION_MANTENIMIENTO || '',
            motivoRechazo: l.MOTIVO_RECHAZO || '',
            estado: String(l.ESTADO_LINEA || '').toUpperCase()
        };
    }

    async _logoId(wb) {
        try {
            // Ruta absoluta: con 'Content/...' el navegador la resolvia contra /Almacen/ (404).
            const resp = await fetch('/Content/Images/LogoPTM.png', { cache: 'force-cache' });
            if (!resp.ok) return null;
            const buf = await resp.arrayBuffer();
            const bytes = new Uint8Array(buf);
            let bin = '';
            for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
            return wb.addImage({ base64: btoa(bin), extension: 'png' });
        } catch (e) {
            return null;
        }
    }

    _tituloHoja(ws, titulo, subtitulo, numCols) {
        ws.mergeCells(1, 1, 1, numCols);
        const t = ws.getCell(1, 1);
        t.value = titulo;
        t.font = { bold: true, size: 13, color: { argb: 'FFFFFFFF' } };
        t.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + this.COLOR.azulOscuro } };
        t.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
        ws.getRow(1).height = 26;

        ws.mergeCells(2, 1, 2, numCols);
        const s = ws.getCell(2, 1);
        s.value = subtitulo;
        s.font = { size: 9, italic: true, color: { argb: 'FF44546A' } };
        s.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
        ws.getRow(2).height = 18;
    }

    _pintarEncabezado(ws, fila, numCols) {
        const row = ws.getRow(fila);
        row.height = 26;
        for (let c = 1; c <= numCols; c++) {
            const cell = row.getCell(c);
            cell.font = { bold: true, size: 9, color: { argb: 'FFFFFFFF' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + this.COLOR.azul } };
            cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
            cell.border = this._borde();
        }
    }

    _bandas(ws, desde, hasta, numCols) {
        for (let r = desde; r <= hasta; r++) {
            const conFondo = ((r - desde) % 2 === 1);
            for (let c = 1; c <= numCols; c++) {
                const cell = ws.getRow(r).getCell(c);
                cell.border = this._borde();
                if (conFondo) {
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F9FD' } };
                }
            }
        }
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
            oddFooter: '&LPTM - Mantenimientos&R&P de &N'
        };
    }

    // ---------------------------------------------------------------
    // Exportacion
    // ---------------------------------------------------------------
    async exportarConFormato() {
        if (typeof ExcelJS === 'undefined') {
            console.error('ExcelJS no cargado');
            alert('Error: la libreria de Excel no esta disponible.');
            return;
        }

        try {
            GlobalUtil.mostrarLoader(true);

            const filtros = this._filtros();
            const response = await $.ajax({
                url: `/${this.urlBase}/GetBackorderRefacciones`,
                type: 'POST',
                data: filtros
            });

            if (!response || response.Status !== 'OK') {
                throw new Error((response && response.Message) || 'No fue posible obtener los datos del reporte.');
            }

            const lineas = ((response.Data && response.Data.Lineas) || []).map(l => this._normalizar(l));
            const bitacora = (response.Data && response.Data.Bitacora) || [];

            if (lineas.length === 0) {
                AlertManager.mostrar('No hay solicitudes de refaccion en el periodo seleccionado.', 'warning');
                return;
            }

            const periodo = response.Periodo || { Inicio: filtros.FiltroFechaInicio, Fin: filtros.FiltroFechaFin };
            const subtitulo = this._subtitulo(periodo, lineas, filtros);

            const workbook = new ExcelJS.Workbook();
            workbook.creator = 'PTM - Mantenimientos';
            workbook.created = new Date();

            const logoId = await this._logoId(workbook);

            await this._hojaResumen(workbook, lineas, subtitulo, logoId);
            this._hojaPorArticulo(workbook, lineas, subtitulo);
            this._hojaDetalle(workbook, lineas, subtitulo);
            this._hojaBitacora(workbook, bitacora, subtitulo);

            const buffer = await workbook.xlsx.writeBuffer();
            const blob = new Blob([buffer], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            });

            const hoy = new Date();
            const dos = (n) => String(n).padStart(2, '0');
            const stamp = `${hoy.getFullYear()}${dos(hoy.getMonth() + 1)}${dos(hoy.getDate())}_${dos(hoy.getHours())}${dos(hoy.getMinutes())}`;
            const planta = filtros.FiltroPlanta || 'TODAS';
            const nombreArchivo = `Backorder_Refacciones_P${planta}_${stamp}.xlsx`;

            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = nombreArchivo;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(link.href), 1500);

            AlertManager.mostrar('✔ Excel de backorder exportado correctamente', 'success');
        } catch (error) {
            console.error('Error al exportar el backorder:', error);
            AlertManager.mostrar('Error al exportar el backorder: ' + error.message, 'warning');
        } finally {
            GlobalUtil.mostrarLoader(false);
        }
    }

    _subtitulo(periodo, lineas, filtros) {
        const plantas = [...new Set(lineas.map(l => l.planta).filter(Boolean))].sort();
        const rango = `${this._fmtYmd(periodo.Inicio)} al ${this._fmtYmd(periodo.Fin)}`;
        const partes = [
            `Periodo (fecha de solicitud): ${rango}`,
            `Planta: ${plantas.length ? plantas.join(', ') : 'Todas'}`,
            `OT: ${filtros.FiltroOrdenTrabajo || 'Todas'}`,
            `Urgencia: ${filtros.FiltroNivelUrgencia || 'Todas'}`
        ];
        return partes.join('   |   ');
    }

    // ---------------------------------------------------------------
    // Hoja 1: Resumen
    // ---------------------------------------------------------------
    async _hojaResumen(wb, lineas, subtitulo, logoId) {
        const ws = wb.addWorksheet('Resumen', { views: [{ showGridLines: false }] });
        ws.columns = [
            { width: 26 }, { width: 40 }, { width: 14 }, { width: 14 },
            { width: 14 }, { width: 14 }, { width: 14 }, { width: 14 }
        ];

        // Encabezado
        ws.mergeCells(1, 1, 1, 7);
        const t = ws.getCell(1, 1);
        t.value = 'REPORTE DE BACKORDER DE REFACCIONES';
        t.font = { bold: true, size: 15, color: { argb: 'FFFFFFFF' } };
        t.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + this.COLOR.azulOscuro } };
        t.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
        ws.getRow(1).height = 34;

        if (logoId !== null && logoId !== undefined) {
            ws.addImage(logoId, { tl: { col: 7.1, row: 0.1 }, ext: { width: 110, height: 44 } });
        }

        ws.mergeCells(2, 1, 2, 8);
        const s = ws.getCell(2, 1);
        s.value = subtitulo;
        s.font = { size: 9, italic: true, color: { argb: 'FF44546A' } };
        s.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
        ws.getRow(2).height = 20;

        ws.mergeCells(3, 1, 3, 8);
        const gen = ws.getCell(3, 1);
        gen.value = `Generado: ${new Date().toLocaleString('es-MX')}   |   Registros: ${lineas.length}`;
        gen.font = { size: 9, color: { argb: 'FF7F7F7F' } };
        gen.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

        // Totales
        const totSolicitado = lineas.reduce((a, l) => a + l.cantidadFinal, 0);
        const totEntregado = lineas.reduce((a, l) => a + l.entregada, 0);
        const totDevuelto = lineas.reduce((a, l) => a + l.devuelta, 0);
        const totPendiente = lineas.reduce((a, l) => a + l.pendiente, 0);
        const neto = totEntregado - totDevuelto;
        const pct = totSolicitado > 0 ? (neto / totSolicitado) : 0;
        const ots = new Set(lineas.map(l => l.ot));
        const totNoSurtidas = lineas.reduce((a, l) =>
            a + (l.estado === 'NO SURTIDO' ? Math.max(l.cantidadFinal - (l.entregada - l.devuelta), 0) : 0), 0);
        const totFaltante = totPendiente + totNoSurtidas;

        const kpis = [
            { label: 'OTs con refacciones', valor: ots.size, fmt: '#,##0' },
            { label: 'Lineas solicitadas', valor: lineas.length, fmt: '#,##0' },
            { label: 'Piezas solicitadas', valor: totSolicitado, fmt: '#,##0' },
            { label: 'Piezas entregadas', valor: totEntregado, fmt: '#,##0' },
            { label: 'Piezas devueltas', valor: totDevuelto, fmt: '#,##0' },
            { label: 'Piezas pendientes', valor: totPendiente, fmt: '#,##0' },
            { label: 'Piezas no surtidas', valor: totNoSurtidas, fmt: '#,##0' },
            { label: 'Faltante (pend + no surt.)', valor: totFaltante, fmt: '#,##0' }
        ];

        const barra = (fila, texto) => {
            ws.mergeCells(fila, 1, fila, 8);
            const c = ws.getCell(fila, 1);
            c.value = texto;
            c.font = { bold: true, size: 10, color: { argb: 'FF' + this.COLOR.azulOscuro } };
            c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + this.COLOR.azulSuave } };
            c.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
            ws.getRow(fila).height = 22;
        };

        barra(5, 'INDICADORES DEL PERIODO');
        const filasKpi = [6, 9];
        const colsKpi = [1, 3, 5, 7];
        kpis.forEach((k, i) => {
            const fr = filasKpi[Math.floor(i / 4)];
            const fc = colsKpi[i % 4];
            ws.mergeCells(fr, fc, fr, fc + 1);
            ws.mergeCells(fr + 1, fc, fr + 1, fc + 1);

            const lbl = ws.getCell(fr, fc);
            lbl.value = k.label;
            lbl.font = { size: 9, bold: true, color: { argb: 'FF5A6B7B' } };
            lbl.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F7FC' } };
            lbl.alignment = { vertical: 'middle', horizontal: 'center' };
            lbl.border = this._borde();

            const val = ws.getCell(fr + 1, fc);
            val.value = k.valor;
            val.numFmt = k.fmt;
            val.font = { size: 16, bold: true, color: { argb: 'FF' + this.COLOR.azul } };
            val.alignment = { vertical: 'middle', horizontal: 'center' };
            val.border = this._borde();
        });
        ws.getRow(7).height = 30;
        ws.getRow(10).height = 30;

        // Cobertura neta (se conserva el % como linea, ya no como tarjeta)
        ws.mergeCells(11, 1, 11, 8);
        const cob = ws.getCell(11, 1);
        cob.value = `% Surtido neto: ${(pct * 100).toFixed(1)}%  =  (entregado ${totEntregado} - devuelto ${totDevuelto}) / solicitado ${totSolicitado}`;
        cob.font = { size: 9, italic: true, color: { argb: 'FF44546A' } };
        cob.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

        // Desglose por estatus
        barra(12, 'DESGLOSE POR ESTATUS');
        const hdr13 = ['Estatus', 'Lineas', 'Solicitado', 'Entregado', 'Devuelto', 'Pendiente', 'No surtidas', 'Faltante'];
        hdr13.forEach((h, i) => {
            const cell = ws.getRow(13).getCell(i + 1);
            cell.value = h;
            cell.font = { bold: true, size: 9, color: { argb: 'FFFFFFFF' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + this.COLOR.azul } };
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
            cell.border = this._borde();
        });
        ws.getRow(13).height = 22;

        const ordenEstados = ['ATENDIDA', 'PARCIAL', 'PENDIENTE', 'NO SURTIDO', 'DEVUELTA'];
        let fila = 14;
        ordenEstados.forEach(est => {
            const grupo = lineas.filter(l => l.estado === est);
            if (grupo.length === 0) return;
            const info = this._estadoInfo(est);
            const noSurtGrupo = grupo.reduce((a, l) =>
                a + (l.estado === 'NO SURTIDO' ? Math.max(l.cantidadFinal - (l.entregada - l.devuelta), 0) : 0), 0);
            const pendGrupo = grupo.reduce((a, l) => a + l.pendiente, 0);
            const vals = [
                info.texto,
                grupo.length,
                grupo.reduce((a, l) => a + l.cantidadFinal, 0),
                grupo.reduce((a, l) => a + l.entregada, 0),
                grupo.reduce((a, l) => a + l.devuelta, 0),
                pendGrupo,
                noSurtGrupo,
                pendGrupo + noSurtGrupo
            ];
            vals.forEach((v, i) => {
                const cell = ws.getRow(fila).getCell(i + 1);
                cell.value = v;
                cell.border = this._borde();
                cell.font = { size: 9, color: { argb: 'FF' + (i === 0 ? info.font : '000000') }, bold: i === 0 };
                cell.alignment = { horizontal: i === 0 ? 'left' : 'right', vertical: 'middle', indent: i === 0 ? 1 : 0 };
                if (i > 0) cell.numFmt = '#,##0';
                if (i === 0 && info.fill) {
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + info.fill } };
                }
            });
            fila++;
        });

        // Total del desglose
        const totales = [
            'TOTAL',
            lineas.length,
            totSolicitado,
            totEntregado,
            totDevuelto,
            totPendiente,
            totNoSurtidas,
            totFaltante
        ];
        totales.forEach((v, i) => {
            const cell = ws.getRow(fila).getCell(i + 1);
            cell.value = v;
            cell.border = this._borde();
            cell.font = { size: 9, bold: true };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE3EDF7' } };
            cell.alignment = { horizontal: i === 0 ? 'left' : 'right', vertical: 'middle', indent: i === 0 ? 1 : 0 };
            if (i > 0) cell.numFmt = '#,##0';
        });

        // Top 10 articulos con mas faltante (pendiente + no surtidas)
        const inicioTop = fila + 2;
        barra(inicioTop, 'TOP 10 ARTICULOS CON MAS FALTANTE (pendiente + no surtidas)');

        const porArticulo = this._agregarPorArticulo(lineas);
        const top = porArticulo.slice()
            .sort((a, b) => (b.faltante - a.faltante) || (b.solicitado - a.solicitado))
            .slice(0, 10);

        const hdrTop = ['Articulo', 'Descripcion', 'Faltante', 'Pendiente', 'No surtidas', 'Solicitado', 'Entregado', 'Devuelto'];
        hdrTop.forEach((h, i) => {
            const cell = ws.getRow(inicioTop + 1).getCell(i + 1);
            cell.value = h;
            cell.font = { bold: true, size: 9, color: { argb: 'FFFFFFFF' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + this.COLOR.azul } };
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
            cell.border = this._borde();
        });

        let filaTop = inicioTop + 2;
        top.forEach((a, idx) => {
            const vals = [a.itemCode, a.itemName, a.faltante, a.pendiente, a.noSurtidasPiezas, a.solicitado, a.entregado, a.devuelto];
            vals.forEach((v, i) => {
                const cell = ws.getRow(filaTop).getCell(i + 1);
                cell.value = v;
                cell.border = this._borde();
                cell.font = { size: 9 };
                cell.alignment = { horizontal: i >= 2 ? 'right' : 'left', vertical: 'middle' };
                if (i >= 2) cell.numFmt = '#,##0';
                if ((idx % 2) === 1) {
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F9FD' } };
                }
            });
            if (a.faltante > 0) {
                ws.getRow(filaTop).getCell(3).font = { size: 9, bold: true, color: { argb: 'FF' + this.COLOR.rojoTexto } };
            }
            filaTop++;
        });

        // Leyenda
        const filaLeyenda = filaTop + 1;
        ws.mergeCells(filaLeyenda, 1, filaLeyenda, 8);
        const ley = ws.getCell(filaLeyenda, 1);
        ley.value = 'Semáforo:  ✔ Atendida   ⏳ Parcial   ⚠ Pendiente   ◑ Con no surtidas   ✖ No surtida   ↩ Devuelta';
        ley.font = { size: 9, color: { argb: 'FF44546A' } };
        ley.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

        ws.mergeCells(filaLeyenda + 1, 1, filaLeyenda + 1, 8);
        const nota = ws.getCell(filaLeyenda + 1, 1);
        nota.value = 'Nota: el historial de cambios (solicitado inicial vs modificado) empieza el 02/12/2026. Las solicitudes anteriores muestran su valor actual como inicial (origen BACKFILL).';
        nota.font = { size: 8, italic: true, color: { argb: 'FF7F7F7F' } };
        nota.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };
        ws.getRow(filaLeyenda + 1).height = 26;

        ws.mergeCells(filaLeyenda + 2, 1, filaLeyenda + 2, 8);
        const notaCon = ws.getCell(filaLeyenda + 2, 1);
        notaCon.value = 'Pendiente = piezas por entregar (backorder). No surtidas = piezas que el almacen ya no surtira. Faltante = pendiente + no surtidas.';
        notaCon.font = { size: 8, italic: true, color: { argb: 'FF7F7F7F' } };
        notaCon.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };
        ws.getRow(filaLeyenda + 2).height = 26;

        ws.pageSetup = { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 1, paperSize: 9 };
    }

    _agregarPorArticulo(lineas) {
        const mapa = new Map();
        lineas.forEach(l => {
            const key = l.itemCode || '(sin codigo)';
            if (!mapa.has(key)) {
                mapa.set(key, {
                    itemCode: key,
                    itemName: l.itemName,
                    umi: l.umi,
                    ots: new Set(),
                    solicitado: 0,
                    inicial: 0,
                    entregado: 0,
                    devuelto: 0,
                    pendiente: 0,
                    noSurtidasPiezas: 0,
                    lineas: 0,
                    noSurtidas: 0,
                    idoneos: 0,
                    alternativos: 0
                });
            }
            const a = mapa.get(key);
            a.ots.add(l.ot);
            a.solicitado += l.cantidadFinal;
            a.inicial += l.cantidadInicial;
            a.entregado += l.entregada;
            a.devuelto += l.devuelta;
            a.pendiente += l.pendiente;
            a.lineas += 1;
            if (l.tipo === 'ALTERNATIVO') a.alternativos += 1; else a.idoneos += 1;
            if (l.estado === 'NO SURTIDO') {
                a.noSurtidas += 1;
                // Piezas que quedaron sin cubrir en la linea no surtida (lo entregado se descuenta).
                a.noSurtidasPiezas += Math.max(l.cantidadFinal - (l.entregada - l.devuelta), 0);
            }
            if (!a.itemName && l.itemName) a.itemName = l.itemName;
            if (!a.umi && l.umi) a.umi = l.umi;
        });
        return Array.from(mapa.values()).map(a => ({
            itemCode: a.itemCode,
            itemName: a.itemName,
            umi: a.umi,
            numOts: a.ots.size,
            solicitado: a.solicitado,
            inicial: a.inicial,
            entregado: a.entregado,
            devuelto: a.devuelto,
            pendiente: a.pendiente,
            noSurtidasPiezas: a.noSurtidasPiezas,
            faltante: a.pendiente + a.noSurtidasPiezas,
            lineas: a.lineas,
            noSurtidas: a.noSurtidas,
            idoneos: a.idoneos,
            alternativos: a.alternativos
        }));
    }

    // ---------------------------------------------------------------
    // Hoja 2: Backorder por articulo
    // ---------------------------------------------------------------
    _hojaPorArticulo(wb, lineas, subtitulo) {
        const ws = wb.addWorksheet('Backorder por articulo', {
            views: [{ state: 'frozen', ySplit: 3, xSplit: 2 }]
        });

        const cols = [
            { h: 'Articulo', w: 15 },
            { h: 'Descripcion', w: 52 },
            { h: 'UM', w: 8 },
            { h: 'OTs', w: 7 },
            { h: 'Solicitado', w: 12 },
            { h: 'Modificado', w: 12 },
            { h: 'Entregado', w: 12 },
            { h: 'Devuelto', w: 12 },
            { h: 'Pendiente', w: 12 },
            { h: 'No surtidas', w: 12 },
            { h: 'Faltante', w: 12 },
            { h: '% Surtido neto', w: 13 },
            { h: 'Estado', w: 15 }
        ];
        const tipoOnArticulo = window.TIPO_REFACCION_HABILITADO === true;
        if (tipoOnArticulo) {
            cols.push({ h: 'Idoneos', w: 10 }, { h: 'Alternativos', w: 12 });
        }
        cols.forEach((c, i) => { ws.getColumn(i + 1).width = c.w; });

        this._tituloHoja(ws, 'BACKORDER POR ARTICULO', subtitulo, cols.length);

        const hdr = 3;
        cols.forEach((c, i) => { ws.getRow(hdr).getCell(i + 1).value = c.h; });
        this._pintarEncabezado(ws, hdr, cols.length);

        const notasArticulo = {
            9: 'Piezas que aun se esperan del almacen (backorder). No incluye lineas no surtidas ni devueltas.',
            10: 'Piezas que el almacen ya no surtira (no cuentan como pendientes).',
            11: 'Faltante = pendiente + no surtidas (lo que no se cubrio).',
            12: '% Surtido neto = (entregado - devuelto) / solicitado.'
        };
        Object.keys(notasArticulo).forEach(c => {
            ws.getRow(hdr).getCell(Number(c)).note = notasArticulo[c];
        });

        const datos = this._agregarPorArticulo(lineas)
            .sort((a, b) => (b.faltante - a.faltante) || a.itemCode.localeCompare(b.itemCode));

        let fila = hdr + 1;
        datos.forEach(a => {
            const pct = a.solicitado > 0 ? ((a.entregado - a.devuelto) / a.solicitado) : 0;
            const estado = this._estadoArticulo(a);
            const info = this._estadoInfo(estado);

            const row = ws.getRow(fila);
            const valores = [
                a.itemCode, a.itemName, a.umi, a.numOts,
                a.inicial, a.solicitado, a.entregado, a.devuelto, a.pendiente,
                a.noSurtidasPiezas, a.faltante, pct, info.texto
            ];
            if (tipoOnArticulo) {
                valores.push(a.idoneos, a.alternativos);
            }

            valores.forEach((v, i) => {
                const cell = row.getCell(i + 1);
                cell.value = v;
                cell.font = { size: 9 };
                cell.border = this._borde();
                cell.alignment = {
                    horizontal: (i >= 3 && i <= 10) || i === 13 || i === 14 ? 'right' : 'left',
                    vertical: 'middle',
                    wrapText: i === 1,
                    indent: (i === 0 || i === 1 || i === 12) ? 1 : 0
                };
                if (i === 11) cell.numFmt = '0.0%';
                if ((i >= 3 && i <= 10) || i === 13 || i === 14) cell.numFmt = '#,##0';
                if (i === 12) {
                    cell.font = { size: 9, bold: true, color: { argb: 'FF' + info.font } };
                    if (info.fill) {
                        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + info.fill } };
                    }
                }
                if ((fila - hdr) % 2 === 0 && i !== 12) {
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F9FD' } };
                }
            });

            if (a.faltante > 0) {
                row.getCell(11).font = { size: 9, bold: true, color: { argb: 'FF' + this.COLOR.rojoTexto } };
            }
            fila++;
        });

        // Total
        const tot = datos.reduce((acc, a) => {
            acc.solicitado += a.solicitado;
            acc.inicial += a.inicial;
            acc.entregado += a.entregado;
            acc.devuelto += a.devuelto;
            acc.pendiente += a.pendiente;
            acc.noSurtidasPiezas += a.noSurtidasPiezas;
            acc.faltante += a.faltante;
            acc.ots += a.numOts;
            acc.idoneos += a.idoneos;
            acc.alternativos += a.alternativos;
            return acc;
        }, { solicitado: 0, inicial: 0, entregado: 0, devuelto: 0, pendiente: 0, noSurtidasPiezas: 0, faltante: 0, ots: 0, idoneos: 0, alternativos: 0 });

        const filaTot = fila;
        const totales = ['TOTAL', '', '', tot.ots, tot.inicial, tot.solicitado, tot.entregado, tot.devuelto, tot.pendiente,
            tot.noSurtidasPiezas, tot.faltante,
            tot.solicitado > 0 ? ((tot.entregado - tot.devuelto) / tot.solicitado) : 0, ''];
        if (tipoOnArticulo) {
            totales.push(tot.idoneos, tot.alternativos);
        }
        totales
            .forEach((v, i) => {
                const cell = ws.getRow(filaTot).getCell(i + 1);
                cell.value = v === '' ? null : v;
                cell.font = { size: 9, bold: true };
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE3EDF7' } };
                cell.border = this._borde();
                cell.alignment = { horizontal: (i >= 3 && i <= 10) || i === 13 || i === 14 ? 'right' : 'left', vertical: 'middle', indent: (i === 0) ? 1 : 0 };
                if ((i >= 3 && i <= 10) || i === 13 || i === 14) cell.numFmt = '#,##0';
                if (i === 11) cell.numFmt = '0.0%';
            });

        ws.autoFilter = { from: { row: hdr, column: 1 }, to: { row: hdr, column: cols.length } };
        this._configImpresion(ws, `${this._rangoTitulos(hdr)}`);
    }

    _rangoTitulos(hdr) {
        return `1:${hdr}`;
    }

    _estadoArticulo(a) {
        if (a.pendiente > 0) return 'PENDIENTE';
        if (a.noSurtidas >= a.lineas) return 'NO SURTIDO';
        if (a.entregado > 0 && a.devuelto >= a.entregado) return 'DEVUELTA';
        // Mezcla: algo se entrego y algunas lineas se marcaron como no surtidas.
        // Antes se mostraba "Atendida" con un % bajo, lo que confundia.
        if (a.noSurtidas > 0) return 'MIXTO';
        return 'ATENDIDA';
    }

    // ---------------------------------------------------------------
    // Hoja 3: Detalle por OT
    // ---------------------------------------------------------------
    _hojaDetalle(wb, lineas, subtitulo) {
        const ws = wb.addWorksheet('Detalle por OT', {
            views: [{ state: 'frozen', ySplit: 3, xSplit: 2 }]
        });

        const cols = [
            { h: 'Planta', w: 7 },
            { h: 'OT', w: 13 },
            { h: 'Codigo', w: 14 },
            { h: 'Descripcion', w: 40 },
            { h: 'UM', w: 6 },
            { h: 'Urgencia', w: 11 },
            { h: 'Solicitado inicial', w: 10 },
            { h: 'Modificado', w: 10 },
            { h: 'Dif.', w: 7 },
            { h: 'Entregado', w: 10 },
            { h: 'Devuelto', w: 10 },
            { h: 'Pendiente', w: 10 },
            { h: 'Estatus', w: 15 },
            { h: 'Fecha solicitud', w: 12 },
            { h: 'Fecha modificacion', w: 14 },
            { h: 'Fecha entrega', w: 14 },
            { h: 'Fecha devolucion', w: 14 },
            { h: 'Quien solicita', w: 30 },
            { h: 'Nomina', w: 9 },
            { h: 'Departamento', w: 22 },
            { h: 'Autoriza (salida)', w: 30 },
            { h: 'Almacenista entrega', w: 30 },
            { h: 'Recibe devolucion', w: 30 },
            { h: 'Entrega devolucion', w: 30 },
            { h: 'Folios SAP', w: 22 },
            { h: 'Aprob. mtto.', w: 9 },
            { h: 'Rechazo devolucion', w: 26 }
        ];
        const tipoOnDetalle = window.TIPO_REFACCION_HABILITADO === true;
        if (tipoOnDetalle) cols.push({ h: 'Tipo', w: 13 });
        cols.forEach((c, i) => { ws.getColumn(i + 1).width = c.w; });

        this._tituloHoja(ws, 'DETALLE POR ORDEN DE TRABAJO', subtitulo, cols.length);

        const hdr = 3;
        cols.forEach((c, i) => { ws.getRow(hdr).getCell(i + 1).value = c.h; });
        this._pintarEncabezado(ws, hdr, cols.length);

        const notasDetalle = {
            9: 'Dif. = modificado - solicitado inicial (puede ser negativo si se redujo la cantidad).',
            12: 'Piezas que aun se esperan (backorder). No incluye no surtidas ni devueltas.',
            15: 'Ultima modificacion: cambio de refaccion/cantidad, no surtido o autorizacion de mantenimiento.',
            26: 'Aprobacion de la solicitud por mantenimiento (Si/No). Un guion significa que aun no se aprueba.'
        };
        Object.keys(notasDetalle).forEach(c => {
            ws.getRow(hdr).getCell(Number(c)).note = notasDetalle[c];
        });

        let fila = hdr + 1;
        lineas.forEach((l, idx) => {
            const info = this._estadoInfo(l.estado);
            const fechas = {
                14: l.fechaSolicitud,
                15: l.fechaUltimoCambio,
                16: l.fechaEntrega,
                17: l.fechaDevolucion
            };

            const valores = [
                l.planta,
                l.ot,
                l.itemCode,
                l.itemName,
                l.umi,
                l.urgencia,
                l.cantidadInicial,
                l.cantidadFinal,
                l.cantidadFinal - l.cantidadInicial,
                l.entregada,
                l.devuelta,
                l.pendiente,
                info.texto,
                null, null, null, null,
                l.solicitante,
                l.nomina,
                l.depto,
                l.autoriza,
                l.almacenistaEntrega,
                l.recibeDevolucion,
                l.entregaDevolucion,
                l.folios,
                (l.aprobacion || '—'),
                l.motivoRechazo
            ];
            if (tipoOnDetalle) {
                valores.push(l.tipo === 'ALTERNATIVO' ? 'Alternativo' : 'Idóneo');
            }

            valores.forEach((v, i) => {
                const n = i + 1;
                const cell = ws.getRow(fila).getCell(n);
                cell.value = v;
                cell.font = { size: 9 };
                cell.border = this._borde();
                cell.alignment = {
                    horizontal: (n >= 7 && n <= 12) ? 'right' : (n === 1 || n === 5 || n === 26) ? 'center' : 'left',
                    vertical: 'top',
                    wrapText: (n === 4 || n === 18 || n === 20 || n === 21 || n === 22 || n === 23 || n === 24 || n === 27)
                };
                if (n >= 7 && n <= 12) cell.numFmt = '#,##0';
                if (n === 9) cell.numFmt = '+#,##0;-#,##0;0';
                if (n === 13) {
                    cell.font = { size: 9, bold: true, color: { argb: 'FF' + info.font } };
                    if (info.fill) {
                        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + info.fill } };
                    }
                }
                if ((idx % 2) === 1 && n !== 13) {
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F9FD' } };
                }
            });

            // Fechas con formato
            Object.keys(fechas).forEach(k => {
                const n = Number(k);
                const cell = ws.getRow(fila).getCell(n);
                const f = fechas[k];
                if (f) {
                    cell.value = f;
                    cell.numFmt = (n === 14) ? 'dd/mm/yyyy' : 'dd/mm/yyyy hh:mm';
                    cell.alignment = { horizontal: 'center', vertical: 'top' };
                } else {
                    cell.value = '';
                }
            });

            if (l.pendiente > 0) {
                ws.getRow(fila).getCell(12).font = { size: 9, bold: true, color: { argb: 'FF' + this.COLOR.rojoTexto } };
            }

            fila++;
        });

        ws.autoFilter = { from: { row: hdr, column: 1 }, to: { row: hdr, column: cols.length } };
        this._configImpresion(ws, `${this._rangoTitulos(hdr)}`);
    }

    // ---------------------------------------------------------------
    // Hoja 4: Bitacora de cambios
    // ---------------------------------------------------------------
    _hojaBitacora(wb, bitacora, subtitulo) {
        const ws = wb.addWorksheet('Bitacora de cambios', {
            views: [{ state: 'frozen', ySplit: 3, xSplit: 2 }]
        });

        const cols = [
            { h: 'ID', w: 8 },
            { h: 'OT', w: 13 },
            { h: 'Accion', w: 15 },
            { h: 'Fecha', w: 16 },
            { h: 'Usuario', w: 30 },
            { h: 'Articulo anterior', w: 14 },
            { h: 'Articulo nuevo', w: 14 },
            { h: 'Desc. anterior', w: 34 },
            { h: 'Desc. nueva', w: 34 },
            { h: 'Cant. anterior', w: 10 },
            { h: 'Cant. nueva', w: 10 },
            { h: 'Estatus anterior', w: 14 },
            { h: 'Estatus nuevo', w: 14 },
            { h: 'Origen', w: 10 },
            { h: 'Comentarios', w: 40 }
        ];
        const tipoOnBitacora = window.TIPO_REFACCION_HABILITADO === true;
        if (tipoOnBitacora) {
            cols.push({ h: 'Tipo anterior', w: 13 }, { h: 'Tipo nuevo', w: 13 });
        }
        cols.forEach((c, i) => { ws.getColumn(i + 1).width = c.w; });

        this._tituloHoja(ws, 'BITACORA DE CAMBIOS DE LA SOLICITUD', subtitulo, cols.length);

        const hdr = 3;
        cols.forEach((c, i) => { ws.getRow(hdr).getCell(i + 1).value = c.h; });
        this._pintarEncabezado(ws, hdr, cols.length);

        const datos = (bitacora || []).slice().sort((a, b) => {
            const fa = this._fecha(a.FECHA);
            const fb = this._fecha(b.FECHA);
            return (fb ? fb.getTime() : 0) - (fa ? fa.getTime() : 0);
        });

        let fila = hdr + 1;
        datos.forEach((b, idx) => {
            const info = this._accionInfo(b.ACCION);
            const f = this._fecha(b.FECHA);
            const usuario = b.USUARIO_NOMBRE
                ? `${b.USUARIO_NOMBRE}${b.USUARIO ? ' (' + b.USUARIO + ')' : ''}`
                : (b.USUARIO || '');

            const valores = [
                b.ID_BITACORA,
                b.ORDEN_TRABAJO,
                info.texto,
                null,
                usuario,
                b.REFACCION_ANTERIOR || '',
                b.REFACCION_NUEVA || '',
                b.ITEM_ANTERIOR || '',
                b.ITEM_NUEVO || '',
                b.CANTIDAD_ANTERIOR,
                b.CANTIDAD_NUEVA,
                b.ESTATUS_ANTERIOR || '',
                b.ESTATUS_NUEVO || '',
                b.ORIGEN || '',
                b.COMENTARIOS || ''
            ];
            if (tipoOnBitacora) {
                valores.push(b.TIPO_ANTERIOR || '', b.TIPO_NUEVO || '');
            }

            valores.forEach((v, i) => {
                const n = i + 1;
                const cell = ws.getRow(fila).getCell(n);
                cell.value = v === undefined ? null : v;
                cell.font = { size: 9 };
                cell.border = this._borde();
                cell.alignment = {
                    horizontal: (n === 1 || n === 10 || n === 11) ? 'center' : 'left',
                    vertical: 'top',
                    wrapText: (n === 5 || n === 8 || n === 9 || n === 15)
                };
                if (n === 3) {
                    cell.font = { size: 9, bold: true, color: { argb: 'FF' + info.font } };
                    if (info.fill) {
                        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + info.fill } };
                    }
                }
                if ((idx % 2) === 1 && n !== 3) {
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F9FD' } };
                }
            });

            const cellFecha = ws.getRow(fila).getCell(4);
            if (f) {
                cellFecha.value = f;
                cellFecha.numFmt = 'dd/mm/yyyy hh:mm';
                cellFecha.alignment = { horizontal: 'center', vertical: 'top' };
            }

            fila++;
        });

        if (datos.length === 0) {
            ws.mergeCells(hdr + 1, 1, hdr + 1, cols.length);
            const vacio = ws.getCell(hdr + 1, 1);
            vacio.value = 'Sin cambios registrados en el periodo (el historial empieza el 02/12/2026).';
            vacio.font = { size: 9, italic: true, color: { argb: 'FF7F7F7F' } };
            vacio.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
        }

        ws.autoFilter = { from: { row: hdr, column: 1 }, to: { row: hdr, column: cols.length } };
        this._configImpresion(ws, `${this._rangoTitulos(hdr)}`);
    }
}


// ========================================
// INICIALIZACIÓN FINAL
// ========================================
$(document).ready(function () {
    // ✅ Esperar a que SignalR esté listo si es necesario
    const iniciarApp = () => {
        const app = new SolicitudRefaccionesApp();
        app.inicializar();

        // ✅ Exponer para debugging (solo desarrollo)
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
            window.debugApp = app;
        }

        // ✅ Inicializar header fijo si existe la función
        if (typeof HeaderFijoGlobalManager !== 'undefined' && HeaderFijoGlobalManager.crear) {
            HeaderFijoGlobalManager.crear(
                '.card-header.header-fijo-custom',
                '.position-relative.header-custom',
                'headerMantenimientos',
                {
                    topOffset: 45,
                    backgroundColor: 'white',
                    boxShadow: '0 4px 12px rgba(0, 88, 161, 0.3)',
                    animacion: true
                }
            );
        }
    };

    // ✅ Si SignalR ya está cargado, iniciar inmediatamente
    if (typeof $.connection !== 'undefined') {
        iniciarApp();
    } else {
        // ✅ Esperar a que SignalR cargue
        console.log('Esperando carga de SignalR...');
        const checkSignalR = setInterval(() => {
            if (typeof $.connection !== 'undefined') {
                clearInterval(checkSignalR);
                iniciarApp();
            }
        }, 100);

        // Timeout por si acaso
        setTimeout(() => {
            clearInterval(checkSignalR);
            if (typeof $.connection === 'undefined') {
                console.warn('SignalR no cargado, iniciando app sin SignalR');
                iniciarApp();
            }
        }, 5000);
    }



});





