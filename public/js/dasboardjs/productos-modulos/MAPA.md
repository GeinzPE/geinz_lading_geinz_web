# Mapa de productos.js

Pégale este mapa a la IA, dile qué quieres cambiar y envíale solo el archivo que te pida.

## productos.js
Archivo principal: solo importa los módulos en orden. Todo el código (funciones y arranque) está en los módulos.

## productos-modulos/01-rendimiento-css-anti-lag-y-anti-parpadeo.js
Sección: RENDIMIENTO: CSS anti-lag y anti-parpadeo
Líneas del original: 36-399
Funciones/variables: _hayCardsNuevas, RAIZ_PRODUCTOS, PLAN_PRODUCTOS, CARTA_MAX_COLECCIONES, CARTA_MAX_FOTOS, ADIC_MAX, sugerenciasSeleccionadas, _nodo, _on, _flag, _num, _ocultar, tabInicialProducto, aplicarPlanProductos, DIAS_DESCUENTO, parseFechaISOaMsLima, obtenerDiaSemanaLima, descuentoVigente, normalizarCategoria, categoriaTienda, esRestaurante, TEXTOS_RESTAURANTE, TEXTOS_GENERAL, textosActuales, aplicarTextosPorCategoria, tiendaId, localidad, TIENDA_ID_STORAGE, tiendaDocRef, categoriasRef, productosRef, storagePathProducto, OPC_PRODUCTO, OPC_CARTA, OPC_ADICIONAL, subirImagenComprimida
Elementos de pantalla: #perf-fix | #btn-celular-scanner | #btn-prod-scan-cam | #scan-btn-cam | [data-tab-target= | .tab-btn-form | .tab-btn-form.active-tab | #carta-ayuda | .categoria | #cat-ejemplo-text | #input-cat-nombre | #input-prod-nombre | #input-prod-descripcion | #label-condiciones

## productos-modulos/02-super-avanzado-receta-con-insumos.js
Sección: Súper avanzado: receta con insumos
Líneas del original: 402-610
Funciones/variables: U_REC, UL_REC, insumosMap, insumosUnsub, insumosCargados, recetaItems, recetaOriginal, escR, numR, unidadesDeBase, entradaVigenteInsumo, baseInsumo, costoLinea, calcReceta, htmlMargen, refrescarMargenes, iniciarInsumos, nuevoItemReceta, catDe, opcionesCategorias, opcionesInsumos, primerInsumoDeCategoria, CLS_REC_INPUT
Elementos de pantalla: .text-purple-400 | .w-full.flex.items-center.justify-between.gap-2.text-left | .mt-1 | .flex.items-baseline.justify-between.gap-2 | .text-purple-100.truncate | .whitespace-nowrap | .text- | .producto-card | .pc-margen

## productos-modulos/03-detalle-de-precios-y-presets-de-vaso.js
Sección: Detalle de precios y presets de vaso
Líneas del original: 613-857
Funciones/variables: OZ_ML, VASOS_OZ, fmtCosto, textoPrecios, textoEquiv, htmlDetalleItem, htmlPresetsVaso, leerReceta, recetaParaGuardar, calcRecetaUI, renderRecetaItems, cargarRecetaEnModal
Elementos de pantalla: .text-purple-400 | .text-violet-300 | .flex.flex-wrap.items-center.gap-1 | .text- | .px-1 | #input-rec-rinde | #input-rec-margen | #input-rec-modo | #input-rec-redondear | #input-prod-precio | #input-rec-precio | .rounded-xl.bg- | .font-mono.text-sm.font-bold.text-white | #rec-tiles | #rec-margen-actual | #rec-items | .flex.flex-col.gap-1 | .w-full | .flex.items-center.gap-2 | .w-24 | .ml-auto.font-mono.text-xs.text-violet-300 | .w-6.h-6.shrink-0.flex.items-center.justify-center.rounded-lg.text-purple-400 | .font-mono.text- | #btn-rec-add | #btn-rec-usar-precio

## productos-modulos/04-super-avanzado-costo-por-variante.js
Sección: Súper avanzado: costo por variante
Líneas del original: 859-1136
Funciones/variables: CLS_VAR_INPUT, esMultiples, renderRecVariantes, opcionesActivas, tieneReceta, calcCombos, htmlCombos, calcVariantesUI, toastWrap, toast
Elementos de pantalla: #input-prod-variantes-multiples | #rec-variantes | .flex.flex-col.gap-1 | .w-full | .flex.items-center.gap-2 | .w-24 | .ml-auto.font-mono.text-xs.text-violet-300 | .w-6.h-6.shrink-0.flex.items-center.justify-center.rounded-lg.text-purple-400 | .font-mono.text- | .rounded-xl.bg- | .flex.items-center.justify-between.gap-2 | .text-xs.font-semibold.text-white | .font-mono.text-amber-300 | .text- | .flex.flex-col.gap-2 | .py-1 | .flex.justify-between.gap-2.text- | .text-purple-100 | .font-bold | #rec-variantes [data-vc] | [data-vi] | [data-vcost] | [data-vres] | #rec-combos | #input-prod-variante-obligatoria | #toast-wrap | .pointer-events-auto.animate-toastIn.w-full.sm

## productos-modulos/05-codigo-numerico-escaner.js
Sección: Código numérico / escáner
Líneas del original: 1139-1510
Funciones/variables: categoriasLista, scanModo, pararCam, scanProcesando, soloDigitos, buscarProductoPorCodigo, generarCodigoNumerico, llenarSelectCategorias, abrirScanner, encenderCamaraScan, detenerCamaraScan, manejarCodigoEscaneado, inputCodigo, _wBuf, _wLast, openOverlay, closeOverlay, activarTabProducto, confirmCallback, askConfirm, loadedImageUrls, quitarSkeletonInicial, updateSplashAndCheckDismiss, filtroEstadoActual, STOCK_BAJO_UMBRAL, btnTodos, btnActivos, btnAgotados, btnStockBajo, btnAgotadoHoy, btnCategorias, btnDescuento, btnCarrito, setFiltroEstado, setVista, vistaGuardada, toggleAccionesBtn, menuAcciones, cerrarMenuAcciones, toggleMenuAcciones
Elementos de pantalla: #scan-categoria-wrap | #scan-titulo | #scan-input-usb | #scan-video-wrap | #scan-video | #input-prod-codigo | #scan-categoria | #btn-escanear-producto | #btn-prod-scan-cam | #scan-btn-cam | .overlay.show | #overlay-producto | #producto-titulo | [data-close] | .overlay | .tab-btn-form | .tab-panel-form | #confirm-title | #confirm-body | #btn-confirm-action | #btn-confirm-action-label | .spinner | #skeleton-inicial | #btn-filter-todos | #btn-filter-activos | #btn-filter-agotados | #btn-filter-stockbajo | #btn-filter-agotadohoy | #btn-filter-categorias | #btn-filter-descuento | #btn-filter-carrito | .vista-btn | #btn-acciones-toggle | #panel-actions-menu

## productos-modulos/06-categorias.js
Sección: Categorías
Líneas del original: 1513-1592
Funciones/variables: formProducto, eliminarCategoria
Elementos de pantalla: #btn-nueva-categoria | #btn-nueva-categoria-empty | #form-producto | #form-categoria | #input-cat-nombre | #btn-guardar-categoria | #btn-guardar-categoria-label | .spinner

## productos-modulos/07-carrito-de-perfil.js
Sección: Carrito de Perfil
Líneas del original: 1595-1712
Funciones/variables: CARRITO_PERFIL_MAX, carritoPerfilActual, perfilCol, perfilDoc, datosParaPerfil, actualizarBotonesCarritoPerfil, toggleProductoEnCarritoPerfil, sincronizarProductoEnCarritoPerfil, parchePerfil, quitarProductoDeCarritoPerfilSiExiste
Elementos de pantalla: [data-carrito-perfil-btn] | .prod-carrito-badge

## productos-modulos/08-productos.js
Sección: Productos
Líneas del original: 1714-2454
Funciones/variables: categoriaActivaParaProducto, imagenesSeleccionadas, condicionesSeleccionadas, modoMasivoCat, casoProducto, aplicarCaso, productoEditandoId, productoEditandoCategoriaId, imagenesEnEdicionOriginal, renderImgDropSlots, validarConsistenciaStock, descuentoModoActivo, descuentoDiasSeleccionados, descuentoOriginalEditando, DIAS_DESCUENTO_LABEL, renderDiasDescuentoChips, setDescuentoModo, inDescPrecio, inDescPct, inDescFinal, lblDescCalculo, pintarCalculoDescuento, sincronizarDescuentoDesdePct, chipCheck, textoReglaAdmin, abrirSelectorImagenOpcion, limpiarOpcionesConImagen, renderCondiciones, renderSugerencias
Elementos de pantalla: #imgdrop-row | .relative.aspect-square.rounded-xl.border.border-dashed.border-purple-900 | .absolute.inset-0.w-full.h-full.object-cover | .absolute.top-1.right-1.z-10.w-5.h-5.rounded-full.bg-black | #input-prod-imgs | #aviso-stock-inconsistente | #input-prod-stock | .text- | #condiciones-container | #descuento-dias-chips | .descuento-dia-chip | .descuento-modo-btn | #descuento-modo-dias | #descuento-modo-duracion | #descuento-modo-fecha | #input-prod-descuento-activo | #descuento-detalle | #input-prod-precio | #input-prod-descuento-porcentaje | #input-prod-descuento-precio | #descuento-calculo | .inline-flex.items-center.gap-1 | .accent-violet-500 | .fixed.inset-0.z- | .w-full.max-w-xs.rounded-2xl.bg- | .text-xs.font-semibold.text-white.mb-3 | .grid.grid-cols-3.gap-2.mb-3 | .w-full.text- | [data-grid] | .aspect-square.rounded-lg.overflow-hidden.border.border-purple-900 | .w-full.h-full.object-cover | [data-ninguna] | #btn-add-condicion | .rounded-xl.bg- | .flex.flex-wrap.gap-3 | .flex.items-center.gap-1 | .flex-1.min-w-0.rounded-lg.bg- | .w-7.h-7.shrink-0.flex.items-center.justify-center.rounded-lg.text-purple-400 | .flex.flex-wrap.items-center.gap-2.mb-1 | .min-w-0.max-w-full.rounded-lg.bg-

## productos-modulos/09-produccion-stock-en-produccion.js
Sección: Producción: stock + en producción
Líneas del original: 2456-2669
Funciones/variables: pintarResumenProduccion, actualizarVisibilidadCantidadPorOpcion, IDS_SW_VARIANTES, aplicarSwitchesAGrupos, sincronizarSwitchesDesdeGrupos, abrirModalMasivo, guardarMasivo
Elementos de pantalla: #produccion-resumen | #input-prod-stock | #input-prod-produccion | #btn-prod-mover | #input-prod-mover | #input-prod-imgs | #input-prod-variantes-multiples | #variantes-cantidad-wrap | #tab-super | #input-prod-variantes-cantidad | #input-prod-variante-obligatoria | #form-producto | #producto-titulo | #producto-cat-hint | #btn-guardar-producto-label | #overlay-producto | #sec-opciones | #btn-guardar-producto | .spinner

## productos-modulos/10-b-tambien-puedes-agregar-a-toda-la-categ.js
Sección: B) TAMBIÉN PUEDES AGREGAR A TODA LA CATEGORÍA
Líneas del original: 2671-2751
Funciones/variables: sugMasivoCatId, sugMasivoSel, abrirModalSugMasivo
Elementos de pantalla: #sug-masivo-hint | #sug-masivo-modo | #sug-masivo-chips | .text- | #btn-guardar-sug-masivo | #btn-guardar-sug-masivo-label | .spinner

## productos-modulos/11-c-mayusculas-minusculas-a-toda-la-catego.js
Sección: C) MAYÚSCULAS / minúsculas A TODA LA CATEGORÍA
Líneas del original: 2754-3487
Funciones/variables: casoMasivoCatId, casoMasivoAplicar, transformarTexto, abrirModalCasoMasivo, cerrarSeccionesAvanzado, irASeccion, abrirModalNuevoProducto, abrirModalEditarProducto, eliminarProducto, skeletonCardHTML, renderSkeletons, textoVigenciaDescuento
Elementos de pantalla: #caso-masivo-hint | input[name= | #caso-masivo-chips | #btn-guardar-caso-masivo | #btn-guardar-caso-masivo-label | .spinner | #tab-avanzado details.pm-sec | #cat- | #form-producto | #input-prod-variante-obligatoria | #input-prod-variantes-multiples | #input-prod-variantes-cantidad | #btn-prod-scan-cam | #prod-codigo-hint | #input-prod-disponible | #input-prod-stock | #input-prod-produccion | #input-prod-mover | #input-prod-auto-desactivar | #input-prod-agotado-hoy | #input-prod-unidad | #input-prod-horario-desde | #input-prod-horario-hasta | #producto-cat-hint | #btn-guardar-producto-label | #input-prod-descuento-activo | #descuento-detalle | #input-prod-descuento-porcentaje | #input-descuento-duracion-cantidad | #input-descuento-duracion-unidad | #input-descuento-fecha-inicio | #input-descuento-fecha-fin | #input-descuento-fecha-hora | #input-prod-nombre | #input-prod-descripcion | #input-prod-precio | #btn-guardar-producto | .sk-card | .sk

## productos-modulos/12-render-tarjeta-producto.js
Sección: Render Tarjeta Producto
Líneas del original: 3489-3818
Funciones/variables: renderProductoCard
Elementos de pantalla: .producto-card.group.relative.flex.flex-col.rounded-2xl.bg- | .relative.w-full.aspect-square.bg- | .img-placeholder-fallback | .img-real-foto.w-full.h-full.object-cover.block | .prod-descuento-badge-admin | .prod-carrito-badge | .pc-body.flex.flex-col.p-3 | .pc-nombre.font-bold.text- | .pc-desc.text-xs.text-purple-300 | .pc-cond.flex.flex-col.gap-1 | .flex.flex-wrap.items-center.gap-1 | .text- | .pt-3.border-t.border-purple-900 | .pc-promo.rounded-lg.bg-rose-950 | .font-bold | .pc-promo-vig.block.text- | .pc-promo.text- | .flex.flex-wrap.items-end.justify-between.gap-2 | .pc-precio.flex.flex-col.leading-tight.whitespace-nowrap | .font-mono.text- | .font-mono.text-lg.font-bold.text-rose-300 | .font-mono.text-lg.font-bold.text-violet-300 | .pc-badges | .pc-badge-prod | .pc-margen.font-mono.text- | .pc-code.font-mono.text- | .flex.items-center.gap-1 | .inline-flex.items-center.gap-1 | .w-1 | .pc-estado-txt | .pc-btn-agotadohoy.inline-flex.items-center.gap-1.px-2.py-1.rounded-lg.text- | .pc-agotadohoy-txt | .flex.items-center.gap-0

## productos-modulos/13-render-categoria-shell.js
Sección: Render Categoria Shell
Líneas del original: 3821-4266
Funciones/variables: categoriasContainer, emptyGlobal, emptySearch, categoriaListeners, PRODUCTOS_INICIAL, PRODUCTOS_PASO, LIMITE_TODO, modoCompleto, categoriaLimite, categoriaCardsMap, conteosGlobales, conteosTimer, cargarConteos, programarConteos, _filtroRaf, programarFiltro, obsCategorias, obsMas, cargarTodo, suscribirProductos, renderCategoriaShell, pintarContadorCategoria, pintarMaxCategorias, inputBusqueda, debounceTimer, _ultimaQInput, mostrarCard, ocultarCard, mostrarCategoria, ocultarCategoria, ponerNumero, escRegex, _marcados, _ultimaBusq, resaltarBusqueda
Elementos de pantalla: #categorias-container | #empty-global | #empty-search | #cat- | .productos-grid | .categoria | .btn-card-add.group.flex.flex-col.items-center.justify-center.gap-2.min-h- | .w-10.h-10.rounded-full.bg-violet-950 | .text-xs.font-medium | .sentinel-mas | .sentinel-mas.col-span-full.flex.justify-center.py-3 | .spinner | .categoria.rounded-2xl.bg- | .categoria-head.flex.flex-col.gap-3.mb-5.border-b.border-purple-900 | .flex.flex-wrap.items-center.gap-2.sm | .categoria-titulo.text-lg.sm | .categoria-count.font-mono.text-xs.px-2 | .categoria-horario-badge.hidden.shrink-0.font-mono.text- | .categoria-actions.grid.grid-cols-2.gap-2.sm | .btn-horario-categoria | .btn-masivo-categoria | .btn-sug-categoria | .btn-caso-categoria | .btn-add-producto | .btn-del-categoria | .productos-grid.grid.grid-cols-1.sm | .categoria-titulo | .categoria-horario-badge | .categoria-count | #stat-categorias-max | #menu-nueva-cat-label | #input-busqueda | .categoria:not(.oculta) .categoria-titulo, | .buscar-hit | mark.buscar-hit

## productos-modulos/14-filtro-metricas.js
Sección: Filtro + métricas
Líneas del original: 4269-4414
Funciones/variables: aplicarFiltroYMetricas, qCategorias
Elementos de pantalla: .categoria | .btn-card-add | #stat-activos | #stat-agotados | #stat-stockbajo | #stat-agotadohoy | #stat-categorias | #stat-descuento | #stat-carrito

## productos-modulos/15-carta-digital-solo-comida-y-restaurantes.js
Sección: Carta digital (solo Comida y Restaurantes)
Líneas del original: 4417-4840
Funciones/variables: cartaColecciones, cartaLoaded, cartaTotal, cartaAbierta, cartaUltimoDoc, cartaHayMas, cartaCargando, CARTA_PAGINA, cartaCantidad, sentinelCartaHTML, obsCartaMas, pintarSubCarta, contarCarta, actualizarVisibilidadCarta, cargarCartaColecciones, cartaRef, cartaDocRef, htmlColeccion, htmlFotoSlot, renderCartaGridHTML, renderCartaColecciones, actualizarContadorColeccion, guardarTextoColeccion, subirFotoCarta, eliminarFotoCarta, eliminarColeccionCarta, subirImagenesOpciones, enlazarImagenesNuevasAOpciones, cartaListaEl
Elementos de pantalla: .flex.justify-center.py-3 | .spinner | #carta-sub | #carta-digital-section | #carta-colecciones-list | [data-carta-id] | [data-carta-mas] | .carta-coleccion-card | .carta-coleccion-head | .carta-coleccion-name | .carta-coleccion-preview | .carta-coleccion-count | .carta-del-btn | .carta-arrow | .carta-coleccion-body | .carta-body-inner | .carta-textarea | .carta-save-text-btn | .carta-photo-grid | .carta-photo-item.carga | .carta-photo-del | .carta-photo-item.carta-photo-add | .text-purple-300 | [data-carta-id= | #carta-toggle | #btn-nueva-coleccion | #form-carta | #input-carta-nombre | #btn-guardar-carta | #btn-guardar-carta-label | [data-carta-textarea] | [data-carta-toggle] | [data-carta-grid] | [data-carta-save-texto]

## productos-modulos/16-celular-como-escaner-qr-clave.js
Sección: Celular como escáner (QR + clave)
Líneas del original: 4842-4986
Funciones/variables: scanSesion, scanClave, unsubCodigos, scanSesRef, scanColRef, borrarSesionScan, pintarEstadoCelular, alLlegarCodigoCelular, abrirEmparejarCelular, terminarSesionCelular
Elementos de pantalla: #pair-estado | .text-xs.font-semibold.rounded-lg.px-3.py-2.mt-3 | #overlay-producto | #pair-body | .text-purple-300 | .text-rose-300.text-xs | .mx-auto.w-52.h-52.rounded-xl.bg-white.p-2 | .text- | .font-mono.text-3xl.font-extrabold.tracking- | #btn-celular-scanner | #pair-fin

## productos-modulos/17-horario-por-categoria.js
Sección: Horario por categoría
Líneas del original: 4988-5132
Funciones/variables: DIAS_HORARIO, horarioCatId, INPUT_HORA_CLS, htmlFilaDiaHorario, pintarFilaDiaHorario, actualizarPanelHorario, abrirModalHorarioCategoria
Elementos de pantalla: .flex.items-center.gap-2 | .relative.inline-block.w-9.h-5.shrink-0 | .hor-activo.peer.opacity-0.w-0.h-0 | .absolute.inset-0.rounded-full.bg-purple-950 | .w- | .text-purple-400 | .hor-activo | .hor-hora | #horario-activo | #horario-detalle | #horario-cat-nombre | #horario-mensaje | #horario-dias-list | [data-dia] | #horario-copiar-lunes | #horario-dias-list [data-dia] | .hor-desde | .hor-hasta | #btn-guardar-horario | #btn-guardar-horario-label | .spinner

## productos-modulos/18-adicionales-taper-bolsa-platos.js
Sección: Adicionales (taper, bolsa, platos…)
Líneas del original: 5135-5344
Funciones/variables: adicionalesMap, adicionalesUnsub, adEditId, adFile, adImgActual, adQuitarFoto, adicAbierto, adicCargado, adCol, adDoc, escAd, actualizarVisibilidadAdicionales, renderAdicionales, pintarFotoAdicional, abrirModalAdicional
Elementos de pantalla: #adicionales-section | #adic-list | #adic-sub | .sk | .text-purple-300 | .flex.items-center.gap-3.rounded-xl.bg- | .w-10.h-10.rounded-lg.bg- | .w-full.h-full.object-cover | .flex-1.min-w-0 | .text-sm.font-semibold.text-white.truncate | .text-xs.font-mono.text-amber-300 | .text-xs.px-2 | #adic-foto-prev | #btn-adic-quitar-foto | #adic-modal-titulo | #input-adic-nombre | #input-adic-precio | #btn-nuevo-adicional | #input-adic-foto | #adic-toggle | #form-adicional | #btn-guardar-adicional | #btn-guardar-adicional-label | .spinner

## productos-modulos/19-ingresos-inventario.js
Sección: Ingresos de inventario (fecha de cada cantidad que entra, vencimiento, nota). Se guardan en el campo `ingresos` del mismo doc del producto (0 lecturas extra). Registrar, editar, quitar y descargar CSV.
Funciones/variables: cargarIngresosEnModal, ingresosParaGuardar, registrarIngreso, ultimoIngreso, fmtCorta, hoyLima
Elementos de pantalla: #input-ing-cantidad | #input-ing-fecha | #input-ing-vence | #input-ing-nota | #btn-ing-agregar | #btn-ing-cancelar | #ingresos-historial | .pc-ingreso

## productos-modulos/20-menu-por-fecha.js
Sección: Menú por fecha. Categoría con `menuPorFecha: true`; cada plato tiene `menuFecha` (AAAA-MM-DD) y sus porciones son su `stock`. Chips de días, «−1 porción», borrar días pasados. Chips de lunes a domingo con flechas de semana (también en el modal). La tienda online (carrito-modulos/09) solo muestra los platos de hoy; pedidos en vivo, mesas y mozo muestran todos con la etiqueta del día.
Funciones/variables: prepararSeccionMenu, refrescarMenu, marcarCardMenu, prepararModalMenu, menuParaGuardar
Elementos de pantalla: .btn-menu-fecha | .menu-dias-bar | .menu-dia-chip | #wrap-menu-fecha | #input-prod-menu-fecha | #input-prod-menu-porciones | .pc-menu-vender

## productos-modulos/21-produccion-historial.js
Sección: Historial de producción. Campo `producciones` en el mismo doc del producto (0 lecturas extra). Cada lote guarda fecha, cantidad, nota y `aStock` (qué día pasó a stock, por FIFO desde «Pasar a stock»). Registrar, editar, quitar y descargar CSV. El botón de moldes suma y registra.
Funciones/variables: cargarProduccionesEnModal, produccionesParaGuardar, registrarProduccion, marcarProduccionAStock
Elementos de pantalla: #input-prh-cantidad | #input-prh-fecha | #input-prh-nota | #btn-prh-agregar | #btn-prh-cancelar | #produccion-historial

## productos-modulos/23-historial-inventario.js
Sección: Historial de inventario global. Botón «Historial de inventario» en el menú Agregar (arriba de Importar). Lee `ingresos`, `danados` y `producciones` de todos los productos, filtra por tipo/fechas/búsqueda y exporta Excel o PDF.
Funciones/variables: leerTodo, filtrados, exportar, abrirHistorialInventario
Elementos de pantalla: #btn-historial-inv | #hi-overlay
