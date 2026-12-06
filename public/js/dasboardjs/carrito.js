// carrito.js — archivo principal. Importa todos los módulos y arranca la página.
import "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import "../rutas/rutas.js";
import "./calles_cercanas.js";
import "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { configurarColoresNegocio } from "../../js/colores_dinamicos/dinamicos.js";
import "../dasboardjs/comprobante_mesa.js";
import "../../carrito/js/juego_dialogo.js";
import "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import "https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js";
import "../favicon/favicon.js";

import { estadoGlobal } from "./carrito-modulos/00-variables-compartidas.js";
import { DASHBOARD_BASE_URL, LANDING_BASE_URL, aliasNegocio, carrito, enviarPedidoSeguro, getLandingBase, mesaId, productosPorId, tiendaId } from "./carrito-modulos/01-config-de-enlaces.js";
import { normalizeText } from "./carrito-modulos/02-ubicacion-gps-del-cliente-opcional-para.js";
import { PEDIDO_MESA_CSS } from "./carrito-modulos/03-modal-de-detalle-de-oferta-momentaneas-i.js";
import "./carrito-modulos/04-pedido-activo-de-mesa-presencial.js";
import { calcularDescuentoCupon } from "./carrito-modulos/05-cupones-fidelizacion.js";
import "./carrito-modulos/06-cupones-estado-y-helpers.js";
import "./carrito-modulos/07-dialogo-cupon-de-otra-cuenta-sin-sesion.js";
import { seguirNegocioDesdeCarrito } from "./carrito-modulos/08-datos-una-sola-carga.js";
import "./carrito-modulos/09-catalogo-progresivo.js";
import "./carrito-modulos/10-render-tienda-logo-color.js";
import { hidePedidoLoader, seleccionarEntrega, showPedidoLoader } from "./carrito-modulos/11-recojo-en-punto-destinado.js";
import { actualizarTextoWhatsapp, bindLoginPromptEvents, normalizarWhatsapp, openLoginPromptModal, whatsappValido9 } from "./carrito-modulos/12-modal-inicia-sesion-registrate.js";
import { applyFilters, searchClear, searchInput } from "./carrito-modulos/13-busqueda-inteligente-debounced-sin-tilde.js";
import { letraNegocio } from "./carrito-modulos/14-carga-progresiva-scroll-infinito.js";
import "./carrito-modulos/15-lightbox-de-imagenes-del-producto.js";
import { ZONA_OTRA, abrirDialogoZonaOtra, clonarSeleccion, getDeliveryCfg, infoDeliveryPedido, pintarDeliveryInfo, zonaOtraConfirmada } from "./carrito-modulos/16-logica-del-carrito-map-o-1.js";
import { addToCart, editCartSelection, primerGrupoIncompleto } from "./carrito-modulos/17-vuelo-al-carrito-estilo-clash-royale.js";
import "./carrito-modulos/18-todas-marcadas.js";
import { cerrarOptionsModal, guardarOpcionesCanje } from "./carrito-modulos/19-pintar-sugeridos.js";
import { closeDrawer, openDrawer } from "./carrito-modulos/20-drawer-mobile.js";
import { bindClearButton, habilitarArrastreSheet } from "./carrito-modulos/21-arrastrar-bottom-sheets-hacia-abajo-para.js";
import { checkoutModal, checkoutOverlay, closeCheckout, efectivoCollapse, obtenerUbicacionCliente, openCheckout, optionsModalEl, setCollapseOpen } from "./carrito-modulos/22-modal-de-checkout-datos-del-cliente.js";
import { abrirLoginPopup, abrirModalSalirCupon, cuponDeCanjeActivo, envioGratisActivo, guardarCarritoParaLogin, limpiarCarritoPersistido, pedirCalleSiFalta, salidaCuponConfirmada, showToast } from "./carrito-modulos/23-chips-de-con-cuanto-paga.js";
import { DISP_CSS } from "./carrito-modulos/24-disponibilidad-por-categoria-producto.js";
import { init } from "./carrito-modulos/25-adicionales-solo-comida-y-restaurantes.js";
import { campanaIdActiva, mostrarCampanaNoDisponible } from "./carrito-modulos/26-campanas-fisicas-el-servidor-cuenta-todo.js";
import { construirLinkWhatsapp, pedidoPorWhatsappActivo, registrarPedidoWhatsapp } from "./carrito-modulos/27-pedido-directo-por-whatsapp.js";

configurarColoresNegocio({ legible: true });

;(function () {
  if (document.getElementById("paStyle")) return;
  const st = document.createElement("style");
  st.id = "paStyle";
  st.textContent = PEDIDO_MESA_CSS;
  document.head.appendChild(st);
})();

// Si la página del carrito se restaura desde el caché de "atrás/adelante"
// del navegador (bfcache) — típicamente porque el cliente ya confirmó su
// pedido, llegó a la pantalla de seguimiento y le dio "atrás" — el loader
// de "Enviando tu pedido…" NO debe seguir visible: ese pedido ya se envió,
// no se está reintentando nada.
window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    hidePedidoLoader();
  }
});

document.getElementById("guestLoginLink")?.addEventListener("click", (e) => {
  guardarCarritoParaLogin();
  if (!window.__NEGOCIO_HOSTNAME_DETECTADO__) return; // geinztech.com: link normal
  e.preventDefault();
  abrirLoginPopup();
});

bindLoginPromptEvents();

document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-puntos-accion]");
  if (!btn) return;
  e.preventDefault();
  if (btn.dataset.puntosAccion === "login") {
    openLoginPromptModal();
  } else if (btn.dataset.puntosAccion === "seguir") {
    seguirNegocioDesdeCarrito();
  }
});

searchInput.addEventListener("input", () => {
  searchClear.classList.toggle("show", searchInput.value.length > 0);
  clearTimeout(estadoGlobal.searchDebounce);
  estadoGlobal.searchDebounce = setTimeout(() => {
    estadoGlobal.filtroTexto = normalizeText(searchInput.value);
    applyFilters();
    estadoGlobal.todoCargadoP.then(() => {
      if (estadoGlobal.filtroTexto) applyFilters();
    });
  }, 120);
});

searchClear.addEventListener("click", () => {
  searchInput.value = "";
  searchClear.classList.remove("show");
  estadoGlobal.filtroTexto = "";
  applyFilters();
  searchInput.focus();
});

window.__geinzImgFallback = function (imgEl) {
  const cls = imgEl.className;
  const wrap = document.createElement("div");
  wrap.className = cls + " logo-ph-wrap";
  wrap.innerHTML = `<div class="logo-ph-badge">${
    estadoGlobal._bizLogoUrl
      ? `<img src="${estadoGlobal._bizLogoUrl}" alt="" loading="lazy" onerror="this.outerHTML='<span class=&quot;ph-letter&quot;>${letraNegocio()}</span>'">`
      : `<span class="ph-letter">${letraNegocio()}</span>`
  }</div>`;
  imgEl.replaceWith(wrap);
};

// Si pasa la hora del recargo con el checkout abierto, se actualiza solo
setInterval(() => {
  if (estadoGlobal.tipoEntrega === "Delivery" && !mesaId && estadoGlobal.bizData) pintarDeliveryInfo();
}, 60000);

document.addEventListener(
  "click",
  (e) => {
    estadoGlobal._clk = {
      x: e.clientX,
      y: e.clientY,
      t: Date.now(),
      enCarrito: !!e.target.closest("#cartSidebar, #drawer"),
    };
  },
  true,
);

;(function injectFlyStyles() {
  if (document.getElementById("flyStyle")) return;
  const st = document.createElement("style");
  st.id = "flyStyle";
  st.textContent = `
  .fly-item{position:fixed;left:0;top:0;z-index:10080;pointer-events:none;border-radius:18px;overflow:hidden;
   background:rgba(var(--dr),var(--dg),var(--db),.25);border:2px solid rgb(var(--dr),var(--dg),var(--db));
    box-shadow:0 10px 30px -6px rgba(var(--dr),var(--dg),var(--db),.7);will-change:transform,opacity;}
  .fly-item img{width:100%;height:100%;object-fit:cover;display:block;}
  .fly-item .fly-emoji{width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:34px;}
  .fly-ping{position:fixed;left:0;top:0;z-index:10079;pointer-events:none;width:44px;height:44px;border-radius:50%;
    border:2px solid rgb(var(--dr),var(--dg),var(--db));will-change:transform,opacity;}
  @keyframes cartHit{0%{transform:scale(1)}40%{transform:scale(1.12)}100%{transform:scale(1)}}
  .cart-hit{animation:cartHit .45s cubic-bezier(.34,1.56,.64,1);}
  `;
  document.head.appendChild(st);
})();

document.getElementById("closeOptionsBtn").onclick = cerrarOptionsModal;

document.getElementById("optionsOverlay").addEventListener("click", (e) => {
  if (e.target.id === "optionsOverlay") cerrarOptionsModal();
});

document.getElementById("confirmOptionsBtn").onclick = () => {
  if (!estadoGlobal.productoParaOpciones) return;
  if (estadoGlobal.canjeEditCtx) {
    guardarOpcionesCanje();
    return;
  }

  const falta = primerGrupoIncompleto();
  if (falta) {
    const sec = [...document.querySelectorAll("#optionsBody .opt-grp")].find(
      (s) => s.dataset.grp === falta.nombre,
    );
    if (sec) {
      sec.scrollIntoView({ behavior: "smooth", block: "center" });
      sec.classList.remove("shake");
      void sec.offsetWidth;
      sec.classList.add("shake");
    }
    showToast(`Elige una opción en "${falta.nombre}"`);
    return;
  }
  if (estadoGlobal.sugAbierto) {
    const s = productosPorId.get(estadoGlobal.sugAbierto);
    showToast(
      `Termina de elegir las opciones de "${s?.nombre || "el producto"}" o ciérralas con ✕`,
    );
    document
      .querySelector("#optionsSugeridos .opt-sugp")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  const prod = estadoGlobal.productoParaOpciones;
  const sugs = Object.entries(estadoGlobal.sugeridosModal);
  if (estadoGlobal.cartKeyEnEdicion) {
    editCartSelection(
      estadoGlobal.cartKeyEnEdicion,
      prod,
      clonarSeleccion(estadoGlobal.seleccionOpciones),
    );
  } else {
    addToCart(prod, clonarSeleccion(estadoGlobal.seleccionOpciones));
    sugs.forEach(([, l]) => {
      const s = productosPorId.get(l.id);
      if (s) for (let i = 0; i < l.cant; i++) addToCart(s, l.sel);
    });
  }
  cerrarOptionsModal();
};

document.getElementById("cartBarBtn").onclick = openDrawer;

document.getElementById("closeDrawerBtn").onclick = closeDrawer;

document.getElementById("drawerOverlay").onclick = closeDrawer;

bindClearButton(document.getElementById("clearCartBtn"));

bindClearButton(document.getElementById("clearCartBtnDesktop"));

document
  .getElementById("obtenerUbicacionBtn")
  .addEventListener("click", obtenerUbicacionCliente);

document.getElementById("checkoutBtnMobile").onclick = () => {
  closeDrawer();
  openCheckout();
};

document.getElementById("checkoutBtnDesktop").onclick = openCheckout;

document.getElementById("closeCheckoutBtn").onclick = closeCheckout;

checkoutOverlay.addEventListener("click", (e) => {
  if (e.target === checkoutOverlay) closeCheckout();
});

/* ══════════════ Bottom sheets: arrastrar para cerrar ══════════════ */
habilitarArrastreSheet({
  sheet: document.getElementById("drawer"),
  zonas: [
    document.getElementById("drawerDragZone"),
    document.getElementById("drawerHeader"),
  ],
  overlay: document.getElementById("drawerOverlay"),
  cerrar: closeDrawer,
  mq: "(max-width: 1023px)",
});

habilitarArrastreSheet({
  sheet: checkoutModal,
  zonas: [
    checkoutModal.querySelector(".drawer-handle"),
    checkoutModal.children[1],
  ],
  overlay: checkoutOverlay,
  cerrar: closeCheckout,
});

habilitarArrastreSheet({
  sheet: optionsModalEl,
  zonas: [
    optionsModalEl.querySelector(".drawer-handle"),
    optionsModalEl.children[1],
  ],
  overlay: document.getElementById("optionsOverlay"),
  cerrar: cerrarOptionsModal,
});

document.getElementById("entregaToggle").addEventListener("click", (e) => {
  const opt = e.target.closest(".toggle-opt");
  if (!opt) return;
  if (getDeliveryCfg()?.hace === false && opt.dataset.val === "Delivery")
    return;
  seleccionarEntrega(opt.dataset.val);
});

document.getElementById("pagoToggle").addEventListener("click", (e) => {
  const opt = e.target.closest(".toggle-opt");
  if (!opt) return;
  estadoGlobal.metodoPago = opt.dataset.val;
  estadoGlobal.metodoPagoKey = opt.dataset.key || "";
  document.querySelectorAll("#pagoToggle .toggle-opt").forEach((o) => {
    const active = o === opt;
    o.classList.toggle("active", active);
    o.style.background = active ? "rgb(var(--dr),var(--dg),var(--db))" : "";
  });
  setCollapseOpen(efectivoCollapse, estadoGlobal.metodoPagoKey === "efectivo");
  actualizarTextoWhatsapp();
});

;(function () {
  if (document.getElementById("vueltoStyle")) return;
  const st = document.createElement("style");
  st.id = "vueltoStyle";
  st.textContent = `
  .vuelto-chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px;}
  .vuelto-chip{
    padding:9px 16px;border-radius:14px;font-size:13.5px;font-weight:800;cursor:pointer;
    color:#e4e4e7;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);
    box-shadow:0 2px 0 rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.06);
    transition:transform .12s ease, background .15s ease, border-color .15s ease, box-shadow .12s ease;
  }
  .vuelto-chip:active{transform:translateY(2px);box-shadow:0 0 0 rgba(0,0,0,.35);}
  .vuelto-chip.exacto{
    color:rgb(var(--dr),var(--dg),var(--db));
    background:rgba(var(--dr),var(--dg),var(--db),.10);
    border-color:rgba(var(--dr),var(--dg),var(--db),.45);
  }
  .vuelto-chip.on{
    color:#fff;background:rgb(var(--dr),var(--dg),var(--db));
    border-color:transparent;
    box-shadow:0 6px 16px -6px rgba(var(--dr),var(--dg),var(--db),.7);
  }
  .vuelto-chip:disabled{opacity:.3;cursor:not-allowed;transform:none;}`;
  document.head.appendChild(st);
})();

/* Envío final por WhatsApp */
/* Envío final del pedido */
document
  .getElementById("sendWhatsappBtn")
  .addEventListener("click", async () => {
    // ══ Última barrera: si se cerró justo en este instante, no se procesa ══
    if (!estadoGlobal.horarioEstado.abierto) {
      showToast(
        `🔒 ${estadoGlobal.horarioEstado.mensaje || "El negocio está cerrado ahora"}`,
      );
      closeCheckout();
      return;
    }

    const nombreInput = document.getElementById("clienteNombre");
    const direccionInput = document.getElementById("clienteDireccion");
    const waInput = document.getElementById("clienteWhatsapp");
    const nombre = nombreInput.value.trim();
    const direccion = direccionInput.value.trim();

    nombreInput.classList.remove("field-error");
    direccionInput.classList.remove("field-error");
    waInput.classList.remove("field-error");

    if (!nombre) {
      nombreInput.classList.add("field-error");
      nombreInput.focus();
      showToast("Falta tu nombre");
      return;
    }
    if (await pedirCalleSiFalta()) return; // abrió el aviso de calles cercanas
    if (estadoGlobal.tipoEntrega === "Delivery" && !direccion) {
      direccionInput.classList.add("field-error");
      direccionInput.focus();
      showToast("Falta la dirección de entrega");
      return;
    }
    const cfgD = getDeliveryCfg();
    if (
      estadoGlobal.tipoEntrega === "Delivery" &&
      !mesaId &&
      cfgD?.tarifaActiva &&
      cfgD.modo === "zonas" &&
      !envioGratisActivo() && // antes: !cuponAplicado?.envioGratis &&
      !estadoGlobal.zonaDeliverySel
    ) {
      showToast("Elige tu zona de entrega");
      document.getElementById("deliveryZonaSel")?.focus();
      return;
    }
    if (estadoGlobal.zonaDeliverySel === ZONA_OTRA && !zonaOtraConfirmada) {
      abrirDialogoZonaOtra();
      return;
    }

    // ══ WhatsApp + invitado (antes faltaba en este flujo) ══
    const whatsappRaw = waInput.value.trim();
    const whatsapp = normalizarWhatsapp(whatsappRaw);
    const esInvitado = !estadoGlobal.usuarioLogeado;

    const esEfectivo = estadoGlobal.metodoPagoKey === "efectivo";

    if (esInvitado && !whatsapp) {
      waInput.classList.add("field-error");
      waInput.focus();
      showToast("Falta un WhatsApp válido para contactarte");
      return;
    }
    if (esEfectivo && !whatsappValido9(whatsappRaw)) {
      waInput.classList.add("field-error");
      waInput.focus();
      showToast(
        "Con pago en efectivo el WhatsApp es obligatorio: 9 dígitos, sin números repetidos",
      );
      return;
    }
    if (!esInvitado && whatsappRaw && !whatsapp) {
      waInput.classList.add("field-error");
      waInput.focus();
      showToast("El WhatsApp no es válido");
      return;
    }
    const tokenSeguimiento = esInvitado
      ? crypto.randomUUID().replace(/-/g, "")
      : null;

    const vuelto = document.getElementById("clienteVuelto").value.trim();
    const nota = document.getElementById("clienteNota").value.trim();
    const items = [...carrito.values()];
    const subtotal = items.reduce((s, i) => s + i.cantidad * i.precio, 0);
    const descuentoCupon = calcularDescuentoCupon(subtotal);
    const deliv = infoDeliveryPedido();
    const total = +(subtotal - descuentoCupon + (deliv?.costo || 0)).toFixed(2);

        if (estadoGlobal.metodoPagoKey === "efectivo" && vuelto) {
      const paga = parseFloat(vuelto.replace(",", "."));
      if (!Number.isFinite(paga) || paga < total) {
        document.getElementById("clienteVuelto").classList.add("field-error");
        showToast(`Con cuánto pagas debe ser al menos S/ ${total.toFixed(2)}`);
        return;
      }
    }
    if (
      estadoGlobal.cuponAplicado?.tipo === "manual" &&
      !estadoGlobal.cuponAplicado.envioGratis &&
      Number(estadoGlobal.cuponAplicado.compraMinima || 0) > subtotal
    ) {
      showToast(
        `⚠️ El cupón requiere compra mínima de S/ ${Number(estadoGlobal.cuponAplicado.compraMinima).toFixed(2)}`,
      );
      return;
    }
    // ══ Modo "pedido directo por WhatsApp": no se guarda en el dashboard ══
    // (no aplica a mesas ni campañas, que siempre van al dashboard)
    if (pedidoPorWhatsappActivo() && !mesaId && !campanaIdActiva()) {
      const link = construirLinkWhatsapp({
        items,
        nombre,
        whatsapp,
        direccion,
        vuelto:
          estadoGlobal.metodoPagoKey === "efectivo" ? vuelto || "" : "",
        nota,
        subtotal,
        descuentoCupon,
        deliv,
        total,
      });
      if (!link) {
        showToast("⚠️ Este negocio no tiene WhatsApp configurado");
        return;
      }
      if (esInvitado) {
        try {
          localStorage.setItem(
            "geinz_guest",
            JSON.stringify({ nombre, whatsapp }),
          );
        } catch {}
      }
      // Registro simple para que el negocio lo vea en su dashboard (sin seguimiento)
      document.getElementById("sendWhatsappBtn").disabled = true; // evita doble toque
      await registrarPedidoWhatsapp({
        items,
        nombre,
        whatsapp,
        direccion,
        vuelto:
          estadoGlobal.metodoPagoKey === "efectivo" ? vuelto || "" : "",
        nota,
        total,
        deliveryCosto: deliv?.costo || 0,
      });
      // El carrito se conserva: si el cliente no llega a enviar el mensaje, no pierde su pedido
      window.location.href = link;
      return;
    }

    const btn = document.getElementById("sendWhatsappBtn");
    btn.disabled = true;
    const textoOriginal = btn.innerHTML;
    btn.innerHTML = "Guardando pedido…";

    const resultado = await enviarPedidoSeguro({
      items,
      nombre,
      whatsapp: whatsapp || null,
      direccion,
      vuelto: estadoGlobal.metodoPagoKey === "efectivo" ? vuelto || "" : "",
      nota: nota || "",
      totalCliente: total,
      tokenSeguimiento,
    });

    if (!resultado.ok) {
      if (resultado.motivo === "campana_invalida") {
        mostrarCampanaNoDisponible();
        return;
      }
      btn.disabled = false;
      btn.innerHTML = textoOriginal;
      showToast(
        "⚠️ " +
          (resultado.mensaje ||
            "No se pudo guardar tu pedido, intenta de nuevo"),
      );
      if (
        [
          "precio_cambio",
          "producto_no_disponible",
          "promo_no_disponible",
          "opcion_invalida",
        ].includes(resultado.motivo)
      ) {
        setTimeout(() => location.reload(), 2200); // el carrito se restaura con precios frescos
      }
      return;
    }
    const pedidoId = resultado.id;
    const tokenFinal = resultado.token || tokenSeguimiento;
    estadoGlobal.pedidoEnviado = true;
    carrito.clear(); // opcional pero recomendado
    limpiarCarritoPersistido();
    if (esInvitado) {
      try {
        localStorage.setItem(
          "geinz_guest",
          JSON.stringify({ nombre, whatsapp }),
        );
      } catch {}
    }
    if (
      estadoGlobal.cuponAplicado?.origen === "banner" &&
      estadoGlobal.bizData?.banner?.unaVezPorCliente
    ) {
      try {
        localStorage.setItem(
          `geinz_banner_used_${tiendaId}_${estadoGlobal.usuarioLogeado?.id || "anon"}`,
          "1",
        );
      } catch {}
    }

    const sufijo = tokenFinal ? `?t=${tokenFinal}` : "";
    const linkPedido =
      (window.__NEGOCIO_HOSTNAME__
        ? `${getLandingBase()}/pedido/${pedidoId}`
        : aliasNegocio
          ? `${LANDING_BASE_URL}/perfil/${encodeURIComponent(aliasNegocio)}/${pedidoId}`
          : `${DASHBOARD_BASE_URL}/${tiendaId}/${pedidoId}`) + sufijo;

    closeCheckout();
    showPedidoLoader();

    // pequeña pausa para que se alcance a ver la animación antes de navegar
    setTimeout(() => {
      window.location.href = linkPedido;
    }, 900);

    // Reset para el próximo pedido
    estadoGlobal.clienteLat = null;
    estadoGlobal.clienteLng = null;
    const btnUbic = document.getElementById("obtenerUbicacionBtn");
    const btnUbicTexto = document.getElementById("ubicacionBtnTexto");
    const statusUbic = document.getElementById("ubicacionStatus");
    if (btnUbic)
      btnUbic.classList.remove("border-green-500/40", "text-green-400");
    if (btnUbicTexto)
      btnUbicTexto.textContent = "Usar mi ubicación (más precisión)";
    if (statusUbic) statusUbic.classList.add("hidden");
  });

;(function () {
  const old = document.getElementById("gratisStyle");
  if (old) old.remove();
  const st = document.createElement("style");
  st.id = "gratisStyle";
  st.textContent = `
.hint-box{
  margin:8px 20px 10px;
  padding:9px 12px;
  border-radius:14px;
  text-align:center;
  background:rgba(var(--dr),var(--dg),var(--db),.07);
  border:1px solid rgba(var(--dr),var(--dg),var(--db),.25);
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;
}
  .hint-txt{
    margin:0;
    font-size:12px;font-weight:600;line-height:1.35;
    color:#c4c4cc;
    text-align:center;
  }
  .hint-txt b{color:#fff;font-weight:800;}
  .hint-track{
    width:100%;height:5px;border-radius:99px;
    background:rgba(255,255,255,.09);
    overflow:hidden;
  }
  .hint-fill{
    height:100%;border-radius:99px;
    background:linear-gradient(90deg,rgba(var(--dr),var(--dg),var(--db),.6),rgb(var(--dr),var(--dg),var(--db)));
    transition:width .5s cubic-bezier(.22,1,.36,1);
  }
  .hint-box.ok{
    background:rgba(74,222,128,.08);
    border-color:rgba(74,222,128,.3);
  }
  .hint-box.ok .hint-txt{color:#4ade80;font-weight:700;}
  .hint-box.ok .hint-track{display:none;}`;
  document.head.appendChild(st);
})();

;(function () {
  if (document.getElementById("dgStyle")) return;
  const st = document.createElement("style");
  st.id = "dgStyle";
  st.textContent = `
  .prod-delivery-badge{position:absolute;left:8px;bottom:8px;z-index:3;padding:4px 9px;border-radius:999px;
    font-size:10px;font-weight:900;color:#04240f;background:#4ade80;box-shadow:0 6px 16px -4px rgba(34,197,94,.6);}
  .prod-delivery-txt{margin:4px 0 0;font-size:11px;font-weight:800;color:#4ade80;}
  .promo-detail-delivery{display:none;align-items:center;gap:8px;margin:0 0 16px;padding:10px 14px;border-radius:14px;
    font-size:13.5px;font-weight:800;color:#4ade80;background:rgba(34,197,94,.1);border:1px dashed rgba(74,222,128,.45);}
  .cart-dg-chip{display:inline-block;margin:0 0 3px 4px;font-size:9.5px;font-weight:900;padding:2px 7px;border-radius:999px;
    color:#04240f;background:#4ade80;}`;
  document.head.appendChild(st);
})();

;(function () {
  if (document.getElementById("calleStyle")) return;
  const st = document.createElement("style");
  st.id = "calleStyle";
  st.textContent = `
  #calleBox{margin-bottom:12px;}
  .calle-wrap{position:relative;}
  .calle-lista{position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:20;max-height:220px;overflow-y:auto;
    border-radius:14px;background:#15131c;border:1px solid rgba(255,255,255,.14);
    box-shadow:0 16px 40px -10px rgba(0,0,0,.7);display:none;}
  .calle-lista.open{display:block;}
  .calle-item{padding:11px 14px;font-size:13.5px;font-weight:600;color:#e4e4e7;cursor:pointer;
    border-top:1px solid rgba(255,255,255,.05);}
  .calle-item:first-child{border-top:none;}
  .calle-item:hover{background:rgba(var(--dr),var(--dg),var(--db),.15);}
  .calle-vacio{padding:12px 14px;font-size:12.5px;color:#8b8b95;}
  #calleRefWrap{display:none;margin-top:10px;}
  #calleRefWrap.show{display:block;}`;
  document.head.appendChild(st);
})();

;(function () {
  if (document.getElementById("collapseFixStyle")) return;
  const st = document.createElement("style");
  st.id = "collapseFixStyle";
  st.textContent = `
  #direccionCollapse.open{max-height:none !important;overflow:visible !important;}
  #direccionCollapse.open .collapse-inner{overflow:visible !important;}`;
  document.head.appendChild(st);
})();

// Botón "atrás" del navegador / gesto de retroceso en el celular
window.addEventListener("popstate", () => {
  if (salidaCuponConfirmada) return;

  if (cuponDeCanjeActivo()) {
    // Se vuelve a poner la entrada de guardia y se pregunta antes de dejarlo salir
    history.pushState(null, document.title, location.href);
    abrirModalSalirCupon();
  } else if (estadoGlobal.guardEntryPushed) {
    // El cupón ya se quitó o el pedido ya se envió: se consume la entrada extra
    // para que un solo "atrás" sí lo saque de la página
    estadoGlobal.guardEntryPushed = false;
    history.back();
  }
});

// Botón "‹" de la cabecera del carrito (#backBtn)
document.addEventListener(
  "click",
  (e) => {
    const back = e.target.closest?.("#backBtn");
    if (!back || !cuponDeCanjeActivo()) return;
    e.preventDefault();
    e.stopPropagation();
    abrirModalSalirCupon();
  },
  true,
);

;(function inyectarEstilosDisp() {
  if (document.getElementById("dispStyle")) return;
  const st = document.createElement("style");
  st.id = "dispStyle";
  st.textContent = DISP_CSS;
  document.head.appendChild(st);
})();

;(function () {
  const old = document.getElementById("destacadoStyle");
  if (old) old.remove();
  const st = document.createElement("style");
  st.id = "destacadoStyle";
  st.textContent = `
  .prod-img-wrap{position:relative;}

  .prod-card.prod-destacado{
    position:relative;
    border-color:transparent !important;
    box-shadow:0 14px 34px -12px var(--de-c1), 0 0 26px -10px var(--de-c2);
  }
  /* borde con degradado del día especial */
  .prod-card.prod-destacado::before{
    content:"";position:absolute;inset:0;padding:2px;border-radius:inherit;pointer-events:none;z-index:4;
    background:var(--de-grad);
    -webkit-mask:linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
    -webkit-mask-composite:xor;mask-composite:exclude;
  }
  .prod-destacado-badge{
    position:absolute;top:8px;left:8px;z-index:3;
    padding:4px 10px;border-radius:999px;font-size:10px;font-weight:900;
    letter-spacing:.03em;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.45);
    background:var(--de-grad, linear-gradient(135deg,#f97316,#e11d48));
    box-shadow:0 6px 16px -4px var(--de-c1, rgba(0,0,0,.4));
  }

  /* texto del día especial: sólido y legible (sin degradado) */
  .prod-destacado-txt{
    color:#e4e4e7 !important;
    -webkit-text-fill-color:#e4e4e7 !important;
    background:none !important;
  }

  /* botón Agregar con el degradado del día especial */
  .prod-card.prod-destacado .btn-add{
    background:var(--de-grad) !important;
    color:#fff !important;
    text-shadow:0 1px 4px rgba(0,0,0,.45);
    box-shadow:0 8px 20px -8px var(--de-c1) !important;
  }
  .prod-card.prod-destacado .qty-btn{
    background:var(--de-c1) !important;
    color:#fff !important;
  }

  /* precio con el primer color del día especial */
  .prod-card.prod-destacado .accent{
    color:var(--de-c1) !important;
  }`;
  document.head.appendChild(st);
})();

init();
