# Mapa de carrito.js

Pégale este mapa a la IA, dile qué quieres cambiar y envíale solo el archivo que te pida.

## carrito.js
Archivo principal: imports y código de arranque (listeners, inicializaciones).

## carrito-modulos/01-config-de-enlaces.js
Sección: Config de enlaces
Funciones/variables: db, DASHBOARD_BASE_URL, LANDING_BASE_URL, getLandingBase, AUTH_ORIGIN, FUNCTIONS_REGION, crearPedidoFn, registrarEventoCampanaFn, claveEnvio, enviarPedidoSeguro, statsCuponUpdate, localidad, tiendaId, mesaId, mesaNombre, mesaNumero, aliasNegocio, promoParam, promosGlobal, cuponParam, campanaParam, cuponAplicado, ofertaParam, filtroInicialParam, mesaIdPath, mozoAsignadoMesa, cargarMozosActivos, elegirMozo, validarMesaDesdePath, resolverParamsCarrito, productosGlobal, catalogoGlobal, productosPorId, cardElements, carrito, filtroCategoria, filtroTexto, searchDebounce, bizData, tipoTiendaFisica, bizNombre, _bizLogoUrl, pedidoActivoMesa, _bizAliasKey, grupoActivo, tipoEntrega, metodoPago, metodoPagoKey, actualizarCatalogoGlobal, usuarioLogeado, nombreUsuarioLogeado, siguiendoTienda
Elementos de pantalla: #mzOpts | #mzCancel

## carrito-modulos/02-ubicacion-gps-del-cliente-opcional-para.js
Sección: Ubicación GPS del cliente (opcional, para precisión del driver)
Funciones/variables: clienteLat, clienteLng, filtroPromoCategoria, zonaDeliverySel, renderFiltrosPromos, paintActivePromoChip, normalizeText, parseFechaISOaMsLima, obtenerDiaSemanaLima, descuentoVigente
Elementos de pantalla: #filtrosPromos | .chip | #filtrosPromos .chip

## carrito-modulos/03-modal-de-detalle-de-oferta-momentaneas-i.js
Sección: Modal de detalle de oferta (🔥 / momentaneas⏰) — igual que perfil
Funciones/variables: PROMO_DETAIL_CSS, PEDIDO_MESA_CSS, injectPromoDetailStyles, bindPromoDetailModal, cerrarPromoDetailModal, _promoDetailToken, urlCompartirPromo, abrirPromoDetailModal
Elementos de pantalla: #promoDetailStyle | #promoDetailModal | .promo-detail-modal | .promo-detail-box | .promo-detail-handle | .promo-detail-scroll | .promo-detail-media | .promo-detail-media-inner | .promo-detail-loader | #promoDetailLoader | .promo-detail-loader-card | .promo-detail-loader-spinner | .promo-detail-expiry | #promoDetailExpiry | #promoDetailImg | .promo-detail-price | #promoDetailPrice | .promo-detail-close | #promoDetailClose | .promo-detail-body | .promo-detail-title | #promoDetailTitle | .promo-detail-desc | #promoDetailDesc | .promo-detail-delivery | #promoDetailDelivery | #pd_body | .promo-detail-actions | #promoDetailActions | .promo-detail-btn | #promoDetailAddBtn | .promo-detail-btn.promo-detail-btn-share | #promoDetailShareBtn | #checkoutOverlay | #drawer | #optionsOverlay | #pd_body .opt-grp

## carrito-modulos/04-pedido-activo-de-mesa-presencial.js
Sección: Pedido activo de mesa (presencial)
Funciones/variables: loadPedidoMesa, resolveGrupoActivo, llamarMozo, cancelarPedidoMesa, estItemC, guardarComprobanteMesa

## carrito-modulos/05-cupones-fidelizacion.js
Sección: Cupones (fidelización)
Funciones/variables: clientePuedeComprobante, pedirCuentaConComprobante, enviarLlamado, PASOS_MESA, metodosPagoMesaHTML, renderPedidoActivoMesa, _estadoMesaPrev, limpiarSeleccionesCarrito, aplicarPedidoEnVivo, _unsubGrupoMesa, _grupoVisto, iniciarSeguimientoMesa, confirmarPedidoMesaDirecto, ajustarTextosMesa, descuentoDeCupon, calcularDescuentoCupon
Elementos de pantalla: .pa-pay | .pa-pay-logo | .pa-pay-info | .pa-pay-name | .pa-pay-num | .pa-pay-sub | .pa-qr | .pa-copy | .pa-pay-title | main .min-w-0 | #pedidoActivoWrap | .glass.rounded- | .flex.items-center.justify-between | .display.font-extrabold.text-lg | .text- | .pa-wait | .pa-steps | .pa-track | .pa-fill | .pa-step | .pa-dot | .pa-lbl | #pedidoActivoItems | .flex.flex-col.gap-2 | .flex.items-center.justify-between.text-green-400.text- | .flex.items-center.justify-between.pt-3.border-t.border-white | .text-gray-400.font-semibold.text-sm | .display.font-extrabold.text-xl | .grid | #paMozo | .glass.rounded-2xl.py-3.font-bold.text- | #paCuenta | .rounded-2xl.py-3.font-bold.text- | #paCancel | .item-row.flex.items-center.gap-3.glass.rounded-2xl.p-3 | .flex-1.min-w-0 | .font-bold.text- | #clienteWhatsapp | #checkoutBtnMobile | #checkoutBtnDesktop

## carrito-modulos/06-cupones-estado-y-helpers.js
Sección: Cupones: estado y helpers
Funciones/variables: cuponesProducto, cuponesProductoActivos, varianteCanje, canjesPanelAbierto, CANJES_VISIBLES, canjeEditCtx, fijoPorDueno, selCanje, extrasDeSeleccion, puedeEditarOpciones, calcCanje, agregarProductoDeCupon, recalcularLineaCanje, quitarCodigosDeLinea, lineaDeCodigo, aplicarVarianteCanje, quitarGrupoCanje, quitarTodosLosCanjes, quitarCupon, todosLosCupones, resumenCupon

## carrito-modulos/07-dialogo-cupon-de-otra-cuenta-sin-sesion.js
Sección: Diálogo: cupón de otra cuenta / sin sesión
Funciones/variables: abrirModalCuponAjeno, validarPropietarioCupon, aplicarCuponDesdeDoc, leerCupon, buscarYAplicarCupon, cuponBarItemHTML, cuponBarHTML, renderCuponBar, urlBannerCuponParam, urlTieneBannerCupon, aplicarCuponBanner, bindCuponInputs, cargarUsuarioLogeado
Elementos de pantalla: #cuponAjenoModal | .login-prompt-modal | .login-prompt-box | .login-prompt-close | #cuponAjenoClose | .login-prompt-glow | #cuponAjenoLogo | .login-prompt-title | .login-prompt-desc | #cuponAjenoDesc | .login-prompt-actions | #cuponAjenoLogin | .login-prompt-btn-primary | #cuponAjenoCancel | .login-prompt-btn-secondary | #checkoutOverlay | #drawer | .login-prompt-logo | .login-prompt-letter | .text- | .cupon-bar.flex.items-center.justify-between.gap-2.rounded-2xl.px-3 | .min-w-0 | .cupon-remove-btn.text- | .cupon-grupo-btn | .cupon-bar | .cupon-all-btn | .cupon-more-btn | .cupon-remove-btn

## carrito-modulos/08-datos-una-sola-carga.js
Sección: Datos (una sola carga)
Funciones/variables: _siguiendoBusy, seguirNegocioDesdeCarrito, loadTipoTienda, loadTienda, getStockInfo, getStockDisponible

## carrito-modulos/09-catalogo-progresivo.js
Sección: Catálogo progresivo
Funciones/variables: MAX_CATS_CON_TODOS, modoSinTodos, catalogoPintado, todoCargadoP, _catsMeta, _cargaCat, _catsListas, _catsVacias, conteoCat, listarCategorias, contarCategorias, mapearProducto, PRIMERA_PAGINA, _catsCompletas, bizListaP, asegurarCategoria, registrarProductos, cargarResto
Elementos de pantalla: #totalCount

## carrito-modulos/10-render-tienda-logo-color.js
Sección: Render tienda (logo + color)
Funciones/variables: pintarMesaBadge, METODOS_PAGO_ORDEN, METODOS_PAGO_CONFIG, renderMetodosPago, aplicarModeloNegocio
Elementos de pantalla: #mesaBadge | #mesaBadgeText | #pagoToggle | .toggle-opt | .pago-icon | #entregaToggle .toggle-opt[data-val= | #entregaToggle | #soloDeliveryBanner | #direccionCollapse | #entregaToggle .toggle-opt | .collapse-inner

## carrito-modulos/11-recojo-en-punto-destinado.js
Sección: Recojo en punto destinado
Funciones/variables: TIPO_PUNTO, getPuntoEntrega, seleccionarEntrega, actualizarDireccionPorEntrega, aplicarPuntoEntrega, getLocalEntrega, pintarPuntoEntrega, renderTienda, pintarLogoEnBotones, showPedidoLoader, hidePedidoLoader
Elementos de pantalla: #entregaToggle .toggle-opt | #direccionCollapse | #soloDeliveryBanner | #entregaToggle | .toggle-opt[data-val= | .toggle-opt | #puntoEntregaInfo | #puntoSkelStyle | .dlv-card | #deliveryInfo | .dlv-title | .dlv-muted | .dlv-note | .dlv-cost | .punto-map | #puntoMapWrap | .punto-map-skel | .punto-map-expand | #puntoMapExpand | #tiendaNombre | #bizLogo | #bizLogoPh | #pedidoLoaderLogo | #pedidoLoader

## carrito-modulos/12-modal-inicia-sesion-registrate.js
Sección: Modal: inicia sesión / regístrate
Funciones/variables: openLoginPromptModal, closeLoginPromptModal, bindLoginPromptEvents, aplicarComportamientoBotonAtras, normalizarWhatsapp, whatsappValido9, whatsappObligatorio, actualizarTextoWhatsapp, prepararCheckoutInvitado, getBizWhatsapp, paintActiveChip
Elementos de pantalla: #loginPromptModal | #checkoutOverlay | #drawer | #loginPromptClose | #loginPromptCancel | #loginPromptLoginBtn | #backBtn | link[data-back-prefetch] | #whatsappOpcionalTxt | #guestNotice | #guestNoticeBiz | #clienteNombre | #clienteWhatsapp | #filtros .chip

## carrito-modulos/13-busqueda-inteligente-debounced-sin-tilde.js
Sección: Búsqueda inteligente (debounced, sin tildes, por palabras)
Funciones/variables: searchInput, searchClear, renderFiltros, setActiveCategoria, applyFilters
Elementos de pantalla: #searchInput | #searchClear | #filtros | .chip | #lista | .sk | #resultCount

## carrito-modulos/14-carga-progresiva-scroll-infinito.js
Sección: Carga progresiva (scroll infinito)
Funciones/variables: BLOQUE_CARDS, listaFiltrada, renderedCount, scrollObs, sentinelEl, renderSiguienteBloque, reobservarSentinel, buildAllCards, asegurarCardRenderizada, renderLista, letraNegocio, createLogoPlaceholderEl, logoPlaceholderHTML, imgOrLogoHTML
Elementos de pantalla: #lista | #noResultsMsg | .logo-ph-wrap | .logo-ph-badge | .ph-letter

## carrito-modulos/15-lightbox-de-imagenes-del-producto.js
Sección: Lightbox de imágenes del producto
Funciones/variables: _lightboxImages, _lightboxIdx, openProductLightbox, moveLightbox, paintLightbox, closeProductLightbox, productoCard, precioDesdeInfo, imagenOpcionElegida, productoSinStock, crearBotonDeshabilitado, crearBadgeSinStock, renderQtyControls
Elementos de pantalla: #prodLightboxModal | .prod-lightbox | .prod-lightbox-close | #prodLightboxClose | .prod-lightbox-nav.prod-lightbox-prev | #prodLightboxPrev | #prodLightboxImg | .prod-lightbox-nav.prod-lightbox-next | #prodLightboxNext | .prod-lightbox-counter | #prodLightboxCounter | .prod-lightbox-nav | #optionsOverlay | .prod-card.glass.rise.accent-border-hover | .prod-img-wrap | .prod-descuento-badge | .prod-delivery-badge | .prod-destacado-badge | .prod-img-count | .flex-1.min-w-0.prod-info | .text-gray-400.text- | .display.font-extrabold.text- | .font-bold.text- | .mt-1 | .text- | .prod-delivery-txt | .prod-disp-msg | .flex-shrink-0.prod-qty-row | .btn-add.pop | .btn-add.pop.opacity-50.cursor-not-allowed.bg-white | .qty-stepper.pop | .qty-btn | .w-6.text-center.font-black.text- | .btn-add.accent-grad.pop

## carrito-modulos/16-logica-del-carrito-map-o-1.js
Sección: Lógica del carrito (Map = O(1))
Funciones/variables: valoresDe, clonarSeleccion, entradasDe, seleccionATexto, opcionesDetalleHTML, cartKeyFor, productoEnCarrito, calcPrecioFinal, calcPrecioOriginal, horaAMin, hora12, minutosLimaAhora, recargoEnHora, getDeliveryCfg, distanciaKm, calcularDeliveryCliente, refrescarResumenCheckout, tiempoEstimadoPedido, infoDeliveryPedido, DELIVERY_UI_CSS, injectDeliveryStyles, ZONA_OTRA, zonaOtraConfirmada, abrirDialogoZonaOtra, pintarDeliveryInfo
Elementos de pantalla: .block | .text-gray-300 | .text-gray-600 | #checkoutOverlay | #dlvUiStyle | #zonaOtraModal | .login-prompt-modal | .login-prompt-box | .login-prompt-glow | .login-prompt-title | .login-prompt-desc | .login-prompt-actions | .login-prompt-btn-primary | #zonaOtraOk | .login-prompt-btn-secondary | #zonaOtraNo | #deliveryInfo | #direccionCollapse | .dlv-card | .dlv-note.on | .dlv-note | .dlv-title | .dlv-select-wrap | #deliveryZonaSel | .dlv-select | .dlv-cost | .dlv-muted

## carrito-modulos/17-vuelo-al-carrito-estilo-clash-royale.js
Sección: Vuelo al carrito (estilo Clash Royale)
Funciones/variables: _clk, destinoVuelo, pingCarrito, volarAlCarrito, addToCart, editCartSelection, removeFromCart, modoPromo, optEl, productoParaOpciones, seleccionOpciones, cartKeyEnEdicion, gruposModal, OPT_CSS, injectOptionsStyles, el, textoReglaGrupo, cantidadElegida, totalUnidadesGrupo, grupoEstaCompleto, primerGrupoIncompleto, exclusivaElegida, opsReales
Elementos de pantalla: #cartSidebar | h2 | #cartBar | .accent-grad | .fly-ping | #optionsOverlay.show, #promoDetailModal.show | #card- | .prod-img-wrap | img.loaded | .fly-item | .fly-emoji | #optStyle

## carrito-modulos/18-todas-marcadas.js
Funciones/variables: todasMarcadas, alternarTodas, alternarOpcion, setCantidadOpcion, thumbOpcion, pintarGrupo, sugeridosModal, sugAbierto, sugSel, textoSeleccionCompleto, sugeridosDisponibles, sugLineasDe, sugCantTotal, precioSugLinea, totalSugeridos, sugMax, refrescarModalOpciones, actualizarNavSug, abrirPanelSug, pintarPanelSug
Elementos de pantalla: .opt-thumb | .opt-badge | .opt-list | .opt-sug-track | .opt-sug-nav | .opt-sug-arrow | .opt-sug-hint | # | .opt-grp

## carrito-modulos/19-pintar-sugeridos.js
Funciones/variables: pintarSugeridos, abrirOptionsModal, actualizarHeroOpciones, actualizarResumenOpciones, actualizarEstadoBotonConfirmar, cerrarOptionsModal, abrirOptionsModalCanje, guardarOpcionesCanje, syncCartChange, syncMainListCard, pulseCard, animateTotal, prevCartCount, calcularPuntosTotales
Elementos de pantalla: .opt-sug-track | .opt-sug-title | .opt-sug-nav | .opt-sug-arrow | .opt-sug-hint | .opt-sugp | .opt-sug-img | #optionsProdNombre | #optionsBody | #optionsOverlay | img | .opt-sug-del | #promoDetailAddBtn | #confirmOptionsBtn | #checkoutOverlay | #drawer | #canjeAplicarTodos | #card- | #qty- | #disp-

## carrito-modulos/20-drawer-mobile.js
Sección: Drawer (mobile)
Funciones/variables: textoPuntosHTML, escapeHtmlCarrito, updateCartUI, cartRowElements, promoBadgeHTML, descuentoVenceHTMLParaItem, lineaPrecioCarritoHTML, renderCartList, openDrawer, closeDrawer
Elementos de pantalla: #drawerItems | #sidebarItems | #cartCount | #cartTotal | #drawerTotal | #sidebarTotal | #sidebarCount | #cartPuntos | #drawerPuntos | #sidebarPuntos | #cartBar | #checkoutBtnMobile | #checkoutBtnDesktop | .cart-dg-chip | .cart-row-promo-badge | .text- | .font-bold.text-gray-300 | .text-center.text-gray-500.py-10.text-sm | p | .item-row.cart-adic-row | .cart-adic-info | .cart-adic-nombre.cart-row-nombre | .cart-adic-precio.cart-row-precio | .cart-adic-qty | .cart-adic-total | .cart-remove-btn.cart-adic-del | .cart-adic-precio | .item-row.flex.items-center.gap-3.glass.rounded-2xl.p-3 | .flex-1.min-w-0 | .cart-row-promo-badge-wrap | .font-bold.text- | .cart-row-descuento-vence | .flex.items-center.gap-1 | .flex.flex-col.items-center.gap-1 | .cart-edit-btn.w-7.h-7.flex.items-center.justify-center.rounded-lg.bg-white | .cart-remove-btn.w-7.h-7.flex.items-center.justify-center.rounded-lg.bg-red-500 | .cart-row-nombre | .cart-row-opciones | .cart-row-precio | [data-qty-key=

## carrito-modulos/21-arrastrar-bottom-sheets-hacia-abajo-para.js
Sección: Arrastrar bottom sheets hacia abajo para cerrarlos (reutilizable)
Funciones/variables: habilitarArrastreSheet, bindClearButton

## carrito-modulos/22-modal-de-checkout-datos-del-cliente.js
Sección: Modal de checkout (datos del cliente)
Funciones/variables: checkoutOverlay, checkoutModal, direccionCollapse, efectivoCollapse, setCollapseOpen, obtenerUbicacionCliente, delivDesactivado, ocultarTodoDelivery, aplicarDisponibilidadDelivery, openCheckout, closeCheckout, optionsModalEl, renderCheckoutSummary
Elementos de pantalla: #checkoutOverlay | #checkoutModal | #direccionCollapse | #efectivoCollapse | #obtenerUbicacionBtn | #ubicacionBtnTexto | #ubicacionStatus | #clienteDireccion | #entregaToggle .toggle-opt[data-val= | #entregaToggle .toggle-opt | #clienteNombre | #drawer | #optionsModal | #checkoutSummary | .step-summary-row | .text-gray-500.text- | .block.text-gray-500.text- | .step-summary-row.text-green-400 | #checkoutTotal | #checkoutPuntos

## carrito-modulos/23-chips-de-con-cuanto-paga.js
Sección: Chips de "¿Con cuánto paga?"
Funciones/variables: BILLETES_VUELTO, setVueltoModo, actualizarChipsVuelto, montarChipsVuelto, paintToggleDefaults, toastTimer, showToast, hidePageLoader, bindCartEditDelegation, DIAS_SEMANA, DIAS_SEMANA_LABEL, horarioEstado, horarioCheckInterval, iniciarValidacionOfertasEnVivo, parseHoraAMinutos, formatMinutosAHora, calcularProximaApertura, evaluarHorarioNegocio, pintarBannerHorario, aplicarEstadoHorario, iniciarValidacionHorarioEnVivo, parseFechaHoraLimaOferta, DIAS_DESCUENTO_LABEL_CARRITO, formatVenceDescuento, formatVenceOferta, purgarDescuentosVencidos, iniciarValidacionDescuentosEnVivo, purgarOfertasVencidas, loadOfertasActivas, diaOk, bannerItemsDe, envioGratisOtro, subtotalCarritoBruto, cfgGratisDesde, envioGratisPorMonto, envioGratisActivo, notaGratisFaltante, pintarProgresoGratis, pintarProgresoMinimoCupon, promoDeliveryGratis, diaEspecialHoy, gradienteDiaEspecial, condicionesDePromo, normalizarPromociones, renderPromos, aplicarFiltroInicial, aplicarOfertaDesdeLink, aplicarPromoDesdeLink, JUEGO_CSS, abrirJuegoModal, montarBotonJuego, callesDistrito, callesPromise, calleSel, calleRef, ubicDeCalle, calleOmitida, seleccionarCalleCercana, slugUbi, getUbigeoTienda, cargarCalles, actualizarDireccionDesdeCalle, elegirCalle, limpiarCalle, pintarListaCalles, montarSelectorCalle, pedirCalleSiFalta, pedidoEnviado, guardEntryPushed, salidaCuponConfirmada, cuponesCanjeActivos, cuponDeCanjeActivo, activarGuardaCupon, urlFidelizacion, GUARD_CUPON_CSS, inyectarEstilosGuardaCupon, abrirModalSalirCupon, cerrarModalSalirCupon, CART_LOGIN_KEY, guardarCarritoParaLogin, PERFIL_CART_PENDING_KEY, aplicarCarritoDesdePerfil, restaurarCarritoTrasLogin, CART_PERSIST_KEY, persistirCarrito, restaurarCarritoPersistido, limpiarCarritoPersistido, abrirLoginPopup, _loginPorTokenPromise, getDeviceId, mostrarMesaLlena, registrarDispositivoMesa
Elementos de pantalla: #clienteVuelto | #vueltoChips | .vuelto-chip | #checkoutTotal | [data-monto] | .vuelto-chips | .vuelto-chip.exacto | #entregaToggle .toggle-opt.active | #pagoToggle .toggle-opt.active | #toast | #pageLoader | #horarioBanner | #horarioBannerText | #horarioBannerIcon | #checkoutBtnMobile | #checkoutBtnDesktop | .dlv-note | #gratis_ | .hint-box.ok | .hint-txt | .hint-box | .hint-track | .hint-fill | #minimo_ | #promosSection | #promosLista | #lista | #card- | #juegoStrip | #juegoStyle | .juego-strip | .juego-strip-txt | .juego-strip-btn | .juego-strip-x | #calleBox .calle-wrap | #calleBuscar | #clienteDireccion | #calleLista | #calleReferencia | #calleRefWrap

## carrito-modulos/24-disponibilidad-por-categoria-producto.js
Sección: Disponibilidad por categoría / producto
Funciones/variables: normalizarHorarioCategoria, ventanaHoy, ventanaAyer, rangoSimple, textoProximaVentana, estadoDisponibilidadProducto, DISP_CSS, pintarDisponibilidad, avisarProductosNoDisponibles, _dispPrev, refrescarDisponibilidadCategorias

## carrito-modulos/25-adicionales-solo-comida-y-restaurantes.js
Sección: Adicionales (solo Comida y Restaurantes)
Funciones/variables: adicionalesGlobal, esRestauranteCarrito, loadAdicionales, addAdicional, pintarAdicionalesCarrito, init
Elementos de pantalla: .adic-box | .adic-toggle | .adic-title | .adic-count | .adic-arrow | .adic-panel | .adic-chips | .adic-chip | #drawerItems | #sidebarItems | #entregaField | #direccionCollapse | #pagoToggle | #efectivoCollapse | #checkoutBtnMobile | #checkoutBtnDesktop | #lista | #emptyMsg | p.font-bold | p.text-sm | #totalCount

## carrito-modulos/26-campanas-fisicas-el-servidor-cuenta-todo.js
Sección: Campañas físicas (el servidor cuenta todo)
Funciones/variables: RE_CAMP, CAMP_KEY, CAMP_TTL, CAMP_ENTREGA, leerCampana, guardarCampana, campanaIdActiva, esCampana, enviarEventoCampana, capturarCampana, iniciarCampana, aplicarModoCampana, mostrarCampanaNoDisponible
Elementos de pantalla: #entregaField | #entregaToggle | .toggle-opt.active | #clienteNota | input, textarea, select | #campBanner | #campBannerStyle | .camp-banner | .camp-banner-ico | .camp-banner-t | .camp-banner-s | main .min-w-0 | #pedidoLoader
