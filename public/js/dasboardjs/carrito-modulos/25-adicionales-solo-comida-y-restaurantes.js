// Adicionales (solo Comida y Restaurantes)  (líneas 8704-9032 del original)
import { getDocs } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { tiendaSubCol } from "../../rutas/rutas.js";
import { aplicarColoresDesdeCache } from "../../../js/colores_dinamicos/dinamicos.js";
import { setFaviconCircular } from "../../favicon/favicon.js";
import { estadoGlobal } from "./00-variables-compartidas.js";
import { actualizarCatalogoGlobal, carrito, catalogoGlobal, cuponParam, filtroInicialParam, localidad, mesaId, ofertaParam, productosGlobal, productosPorId, promoParam, resolverParamsCarrito, tiendaId, validarMesaDesdePath } from "./01-config-de-enlaces.js";
import { normalizeText } from "./02-ubicacion-gps-del-cliente-opcional-para.js";
import { loadPedidoMesa } from "./04-pedido-activo-de-mesa-presencial.js";
import { ajustarTextosMesa, confirmarPedidoMesaDirecto, iniciarSeguimientoMesa } from "./05-cupones-fidelizacion.js";
import { aplicarCuponBanner, bindCuponInputs, buscarYAplicarCupon, cargarUsuarioLogeado, urlTieneBannerCupon } from "./07-dialogo-cupon-de-otra-cuenta-sin-sesion.js";
import { loadTienda, loadTipoTienda } from "./08-datos-una-sola-carga.js";
import { asegurarCategoria, cargarResto, listarCategorias } from "./09-catalogo-progresivo.js";
import { aplicarModeloNegocio, pintarMesaBadge, renderMetodosPago } from "./10-render-tienda-logo-color.js";
import { actualizarDireccionPorEntrega, aplicarPuntoEntrega, renderTienda } from "./11-recojo-en-punto-destinado.js";
import { aplicarComportamientoBotonAtras } from "./12-modal-inicia-sesion-registrate.js";
import { applyFilters, renderFiltros } from "./13-busqueda-inteligente-debounced-sin-tilde.js";
import { buildAllCards } from "./14-carga-progresiva-scroll-infinito.js";
import { syncMainListCard } from "./19-pintar-sugeridos.js";
import { escapeHtmlCarrito, updateCartUI } from "./20-drawer-mobile.js";
import { aplicarDisponibilidadDelivery, openCheckout } from "./22-modal-de-checkout-datos-del-cliente.js";
import { _loginPorTokenPromise, aplicarCarritoDesdePerfil, aplicarFiltroInicial, aplicarOfertaDesdeLink, aplicarPromoDesdeLink, bindCartEditDelegation, evaluarHorarioNegocio, hidePageLoader, iniciarValidacionDescuentosEnVivo, iniciarValidacionHorarioEnVivo, iniciarValidacionOfertasEnVivo, loadOfertasActivas, montarChipsVuelto, normalizarPromociones, paintToggleDefaults, pintarBannerHorario, registrarDispositivoMesa, restaurarCarritoPersistido, restaurarCarritoTrasLogin, showToast } from "./23-chips-de-con-cuanto-paga.js";
import { refrescarDisponibilidadCategorias } from "./24-disponibilidad-por-categoria-producto.js";
import { aplicarModoCampana, capturarCampana, esCampana, iniciarCampana } from "./26-campanas-fisicas-el-servidor-cuenta-todo.js";

/* ══════════════ Adicionales (solo Comida y Restaurantes) ══════════════ */
let adicionalesGlobal = [];

const esRestauranteCarrito = () =>
  normalizeText(estadoGlobal.bizData?.categoria_tienda) === "comida y restaurantes";

async function loadAdicionales() {
  if (!esRestauranteCarrito()) return [];
  try {
    const snap = await getDocs(
      tiendaSubCol(localidad, "tiendas", tiendaId, "adicionales"),
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((a) => a.activo !== false && a.nombre)
      .map((a) => ({
        id: `adic__${a.id}`,
        esAdicional: true,
        nombre: a.nombre,
        categoria: "",
        precio: Number(a.precio) || 0,
        imagen: a.imagen?.url || "",
        imagenes: [],
        condiciones: [],
        stock: null,
        puntos: null,
        descuento: null,
      }));
  } catch (e) {
    console.warn("No se pudieron cargar los adicionales:", e.message);
    return [];
  }
}

function addAdicional(id) {
  const a = productosPorId.get(id);
  if (!a) return;
  if (!estadoGlobal.horarioEstado.abierto) {
    showToast(`🔒 ${estadoGlobal.horarioEstado.mensaje || "El negocio está cerrado ahora"}`);
    return;
  }
  const ex = carrito.get(id);
  if (ex) ex.cantidad += 1;
  else carrito.set(id, { ...a, cantidad: 1, cartKey: id, seleccion: null });
  updateCartUI();
  showToast(`${a.nombre} agregado`);
}

function pintarAdicionalesCarrito() {
  if (!adicionalesGlobal.length) return;
  const hayProductos = [...carrito.values()].some((i) => !i.esAdicional);
  const totalAdic = [...carrito.values()]
    .filter((i) => i.esAdicional)
    .reduce((s, i) => s + i.cantidad, 0);

  [
    ["drawerItems", "adicDrawer"],
    ["sidebarItems", "adicSidebar"],
  ].forEach(([wrapId, id]) => {
    const wrap = document.getElementById(wrapId);
    if (!wrap) return;

    let box = document.getElementById(id);

    // Se construye UNA sola vez: así la animación nunca se corta
    if (!box) {
      box = document.createElement("div");
      box.id = id;
      box.className = "adic-box";
      box.innerHTML = `
        <button type="button" class="adic-toggle" aria-expanded="false">
          <span class="adic-title">➕ ¿Algo más? <span class="adic-count"></span></span>
          <svg class="adic-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <path d="m6 9 6 6 6-6"/>
          </svg>
        </button>
        <div class="adic-panel"><div class="adic-chips"></div></div>`;
      wrap.after(box);

      box.addEventListener("click", (e) => {
        const t = e.target.closest(".adic-toggle");
        if (t) {
          const abierto = box.classList.toggle("open");
          t.setAttribute("aria-expanded", abierto);
          return;
        }
        const b = e.target.closest("[data-adic]");
        if (b) addAdicional(b.dataset.adic);
      });
    }

    box.style.display = hayProductos ? "block" : "none";

    // Solo se actualiza el contador y los chips; el panel NO se vuelve a crear
    box.querySelector(".adic-count").textContent = totalAdic || "";
    box.querySelector(".adic-chips").innerHTML = adicionalesGlobal
      .map((a) => {
        const n = carrito.get(a.id)?.cantidad || 0;
        return `<button type="button" data-adic="${a.id}" class="adic-chip${n ? " on" : ""}">+ ${escapeHtmlCarrito(a.nombre)} · S/ ${a.precio.toFixed(2)}${n ? ` · ${n}` : ""}</button>`;
      })
      .join("");
  });
}

async function init() {
  await resolverParamsCarrito();
  aplicarColoresDesdeCache(tiendaId); // ← nueva: 0 ms si ya visitó este negocio
  await validarMesaDesdePath();
  await _loginPorTokenPromise;
  pintarMesaBadge();
  // (se quitó setBusinessFaviconById: ahora se pone más abajo con el biz ya cargado)
  paintToggleDefaults();
  bindCartEditDelegation(document.getElementById("drawerItems"));
  bindCartEditDelegation(document.getElementById("sidebarItems"));
  if (mesaId) {
    estadoGlobal.tipoEntrega = "En mesa";
    document.getElementById("entregaField")?.classList.add("hidden");
    document.getElementById("direccionCollapse")?.classList.remove("open");
    document.getElementById("direccionCollapse")?.classList.add("hidden");
    document
      .getElementById("pagoToggle")
      ?.closest("div")
      ?.classList.add("hidden");
    document.getElementById("efectivoCollapse")?.classList.add("hidden");
    ajustarTextosMesa();

    const avisoCerrado = () =>
      showToast(
        `🔒 ${estadoGlobal.horarioEstado.mensaje || "El negocio está cerrado ahora"}`,
      );
    const btnMobile = document.getElementById("checkoutBtnMobile");
    const btnDesktop = document.getElementById("checkoutBtnDesktop");
    if (btnMobile)
      btnMobile.onclick = () => {
        if (!estadoGlobal.horarioEstado.abierto) return avisoCerrado();
        confirmarPedidoMesaDirecto();
      };
    if (btnDesktop)
      btnDesktop.onclick = () => {
        if (!estadoGlobal.horarioEstado.abierto) return avisoCerrado();
        confirmarPedidoMesaDirecto();
      };
  }

  if (!tiendaId) {
    document.getElementById("lista").innerHTML = "";
    document
      .getElementById("emptyMsg")
      .querySelector("p.font-bold").textContent = "Falta información";
    document.getElementById("emptyMsg").querySelector("p.text-sm").textContent =
      "No se indicó el negocio (falta ?id= en la URL).";
    document.getElementById("emptyMsg").classList.remove("hidden");
    document.getElementById("emptyMsg").classList.add("flex");
    hidePageLoader();
    return;
  }
  if (mesaId && !(await registrarDispositivoMesa())) {
    hidePageLoader();
    return;
  }
  capturarCampana();

  // ══ WAVE 1: todo sale a la vez ══
  const bizP = loadTienda();
  estadoGlobal.bizListaP = bizP.then((b) => { estadoGlobal.bizData = b; });
  const catsP = listarCategorias();
  const usuarioP = cargarUsuarioLogeado(); // NO bloquea el pintado
  const tipoP = loadTipoTienda();          // NO bloquea
  loadPedidoMesa();                        // solo hace algo en mesa; NO bloquea

  const [biz, catIds] = await Promise.all([bizP, catsP]);

  // ══ WAVE 2: ofertas + primera página de las 3 primeras categorías, a la vez ══
  estadoGlobal.modoSinTodos = false; // "Todos" siempre visible
  const primerasIds = catIds.slice(0, 3);
  const primerasP = primerasIds.map((id) => asegurarCategoria(id).primera);
  const ofertasActivas = await loadOfertasActivas(); // ya ve bizData

  estadoGlobal.promosGlobal = [...normalizarPromociones(biz), ...ofertasActivas];
  estadoGlobal.promosGlobal.sort((a, b) => (b.destacado ? 1 : 0) - (a.destacado ? 1 : 0));
  estadoGlobal.promosGlobal.forEach((p) => productosPorId.set(p.id, p));

  // Solo la PRIMERA PÁGINA de esas categorías bloquea el pintado
  await Promise.all(primerasP);

  if (esCampana()) {
    await usuarioP;
    if (!(await iniciarCampana())) return;
  }

  actualizarCatalogoGlobal();
  document.getElementById("totalCount").textContent = catalogoGlobal.length;
  bindCuponInputs();
  await renderTienda(biz);
  aplicarComportamientoBotonAtras();
  renderMetodosPago(biz);
  montarChipsVuelto();
  aplicarModoCampana();
  estadoGlobal.horarioEstado = evaluarHorarioNegocio(estadoGlobal.bizData, new Date());
  pintarBannerHorario(estadoGlobal.horarioEstado);
  if (mesaId) iniciarSeguimientoMesa();

  if (!catIds.length && !estadoGlobal.promosGlobal.length) {
    document.getElementById("lista").innerHTML = "";
    document.getElementById("emptyMsg").classList.remove("hidden");
    document.getElementById("emptyMsg").classList.add("flex");
    hidePageLoader();
    return;
  }

  // ══ PINTADO ══
  renderFiltros();
  buildAllCards();
  estadoGlobal.catalogoPintado = true;
  applyFilters();
  updateCartUI();
  hidePageLoader();
  if (biz?.img_tienda?.logo_tienda) setFaviconCircular(biz.img_tienda.logo_tienda);

  // ══ Todo lo demás, ya con la pantalla visible ══
  estadoGlobal.todoCargadoP = Promise.all([
    ...primerasIds.map((id) => asegurarCategoria(id).completa),
    cargarResto(catIds),
  ]);

  tipoP.then((t) => {
    estadoGlobal.tipoTiendaFisica = t;
    aplicarModeloNegocio(biz);
    aplicarDisponibilidadDelivery();
    aplicarPuntoEntrega();
    actualizarDireccionPorEntrega();
  });
  usuarioP.then(() => updateCartUI());
  loadAdicionales().then((a) => {
    adicionalesGlobal = a;
    a.forEach((x) => productosPorId.set(x.id, x));
    updateCartUI();
  });

  iniciarValidacionHorarioEnVivo();
  iniciarValidacionOfertasEnVivo();
  iniciarValidacionDescuentosEnVivo();
  refrescarDisponibilidadCategorias();
  setInterval(refrescarDisponibilidadCategorias, 30000);

  // ── Lo que sí necesita usuario / catálogo completo ──
  await usuarioP;
  if (urlTieneBannerCupon()) await aplicarCuponBanner();
  await estadoGlobal.todoCargadoP;
  if (!productosGlobal.length && !estadoGlobal.promosGlobal.length) {
    document.getElementById("lista").innerHTML = "";
    document.getElementById("emptyMsg").classList.remove("hidden");
    document.getElementById("emptyMsg").classList.add("flex");
  }
  if (cuponParam) {
    await buscarYAplicarCupon(cuponParam, { desdeLink: true });
    const u = new URL(location.href);
    u.searchParams.delete("cupon");
    history.replaceState(null, "", u.pathname + u.search + u.hash);
  }
  const carritoRestaurado = await restaurarCarritoTrasLogin();
  if (!carritoRestaurado) await restaurarCarritoPersistido();
  updateCartUI();
  productosGlobal.forEach((p) => syncMainListCard(p.id));

  const carritoDesdePerfil = await aplicarCarritoDesdePerfil();
  if (carritoDesdePerfil) {
    showToast("Tu selección se agregó al carrito 🛒");
  } else if (promoParam) {
    aplicarPromoDesdeLink(promoParam);
  }
  if (filtroInicialParam === "ofertas") aplicarFiltroInicial();
  if (carritoRestaurado && estadoGlobal.usuarioLogeado) {
    showToast("Sesión iniciada, continúa con tu pedido 🛒");
    if (!mesaId) openCheckout();
  }
  if (ofertaParam) aplicarOfertaDesdeLink(ofertaParam);
}

export { init, pintarAdicionalesCarrito };
