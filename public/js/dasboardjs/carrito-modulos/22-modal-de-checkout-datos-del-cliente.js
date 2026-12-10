// Modal de checkout (datos del cliente)  (líneas 6213-6473 del original)
import { estadoGlobal } from "./00-variables-compartidas.js";
import { totalLinea } from "./00b-pack-precio.js";
import { carrito, mesaId } from "./01-config-de-enlaces.js";
import { calcularDescuentoCupon } from "./05-cupones-fidelizacion.js";
import { renderCuponBar } from "./07-dialogo-cupon-de-otra-cuenta-sin-sesion.js";
import { actualizarDireccionPorEntrega, aplicarPuntoEntrega } from "./11-recojo-en-punto-destinado.js";
import { prepararCheckoutInvitado } from "./12-modal-inicia-sesion-registrate.js";
import { getDeliveryCfg, infoDeliveryPedido, opcionesDetalleHTML, pintarDeliveryInfo, tiempoEstimadoPedido } from "./16-logica-del-carrito-map-o-1.js";
import { calcularPuntosTotales } from "./19-pintar-sugeridos.js";
import { textoPuntosHTML } from "./20-drawer-mobile.js";
import { actualizarChipsVuelto, montarSelectorCalle, promoDeliveryGratis, seleccionarCalleCercana, showToast } from "./23-chips-de-con-cuanto-paga.js";
import { avisarProductosNoDisponibles } from "./24-disponibilidad-por-categoria-producto.js";
import { aplicarModoCampana, esCampana } from "./26-campanas-fisicas-el-servidor-cuenta-todo.js";

/* ══════════════ Modal de checkout (datos del cliente) ══════════════ */
const checkoutOverlay = document.getElementById("checkoutOverlay");

const checkoutModal = document.getElementById("checkoutModal");

const direccionCollapse = document.getElementById("direccionCollapse");

const efectivoCollapse = document.getElementById("efectivoCollapse");

function setCollapseOpen(el, open) {
  if (!el) return;
  el.classList.toggle("open", open);
}

function obtenerUbicacionCliente() {
  if (delivDesactivado()) return;
  const btn = document.getElementById("obtenerUbicacionBtn");
  const btnTexto = document.getElementById("ubicacionBtnTexto");
  const statusEl = document.getElementById("ubicacionStatus");

  if (!navigator.geolocation) {
    statusEl.textContent = "Tu navegador no soporta geolocalización.";
    statusEl.classList.remove("hidden");
    return;
  }

  btn.disabled = true;
  btnTexto.textContent = "Obteniendo ubicación…";
  statusEl.classList.add("hidden");

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      estadoGlobal.clienteLat = pos.coords.latitude;
      estadoGlobal.clienteLng = pos.coords.longitude;
      estadoGlobal.ubicDeCalle = false;
      btn.disabled = false;
      btnTexto.textContent = "Ubicación obtenida ✓";
      btn.classList.add("border-green-500/40", "text-green-400");
      statusEl.textContent = `📍 Lat: ${estadoGlobal.clienteLat.toFixed(5)}, Lng: ${estadoGlobal.clienteLng.toFixed(5)}`;
      statusEl.classList.remove("hidden");
      showToast("Ubicación agregada al pedido 📍");
      pintarDeliveryInfo();
    seleccionarCalleCercana(estadoGlobal.clienteLat, estadoGlobal.clienteLng, pos.coords.accuracy);
    },
    (err) => {
      estadoGlobal.clienteLat = null;
      estadoGlobal.clienteLng = null;
      btn.disabled = false;
      btnTexto.textContent = "Usar mi ubicación (más precisión)";
      statusEl.textContent =
        err.code === err.PERMISSION_DENIED
          ? "Permiso de ubicación denegado. Puedes activarlo en los ajustes del navegador."
          : "No se pudo obtener tu ubicación, intenta de nuevo.";
      statusEl.classList.remove("hidden");
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
  );
}

function delivDesactivado() {
  const cfg = getDeliveryCfg();
  return !mesaId && !!cfg && cfg.hace === false;
}

function ocultarTodoDelivery() {
  const ids = [
    "obtenerUbicacionBtn", // botón "Usar mi ubicación"
    "ubicacionStatus", // texto de lat/lng
    "deliveryInfo", // costo de delivery
    "soloDeliveryBanner", // banner solo delivery
    "direccionCollapse", // campo de dirección
  ];
  ids.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add("hidden");
    el.classList.remove("open");
    el.style.setProperty("display", "none", "important");
  });

  // Por si la dirección tiene una etiqueta/contenedor propio
  document
    .getElementById("clienteDireccion")
    ?.closest(".field, .field-wrap, div")
    ?.style.setProperty("display", "none", "important");

  // Opción "Delivery" del toggle
  document
    .querySelector('#entregaToggle .toggle-opt[data-val="Delivery"]')
    ?.style.setProperty("display", "none", "important");

  // Forzar Recojo en local
  estadoGlobal.tipoEntrega = "Recojo en local";
  document.querySelectorAll("#entregaToggle .toggle-opt").forEach((o) => {
    const a = o.dataset.val === estadoGlobal.tipoEntrega;
    o.classList.toggle("active", a);
    o.style.background = a ? "rgb(var(--dr),var(--dg),var(--db))" : "";
  });

  // Borrar cualquier ubicación capturada
  estadoGlobal.clienteLat = null;
  estadoGlobal.clienteLng = null;
}

function aplicarDisponibilidadDelivery() {
  if (esCampana()) return;
  if (!delivDesactivado()) return;
  ocultarTodoDelivery();
}

function openCheckout() {
  if (!carrito.size) return;
  if (!estadoGlobal.horarioEstado.abierto) {
    showToast(`🔒 ${estadoGlobal.horarioEstado.mensaje || "El negocio está cerrado ahora"}`);
    return;
  }
  if (avisarProductosNoDisponibles()) return;
  renderCheckoutSummary();
  const nombreInput = document.getElementById("clienteNombre");
  if (estadoGlobal.nombreUsuarioLogeado && nombreInput && !nombreInput.value.trim()) {
    nombreInput.value = estadoGlobal.nombreUsuarioLogeado;
  }
  prepararCheckoutInvitado();
  pintarDeliveryInfo();
  aplicarDisponibilidadDelivery(); // ← AGREGAR
  aplicarPuntoEntrega();
  montarSelectorCalle(); // ← AGREGAR
  actualizarDireccionPorEntrega();
  aplicarModoCampana();
  checkoutOverlay.classList.add("show");
  requestAnimationFrame(() => checkoutModal.classList.add("show"));
  document.body.style.overflow = "hidden";
}

function closeCheckout() {
  checkoutModal.classList.remove("show");
  checkoutOverlay.classList.remove("show");
  if (!document.getElementById("drawer").classList.contains("show")) {
    document.body.style.overflow = "";
  }
}

const optionsModalEl = document.getElementById("optionsModal");

function renderCheckoutSummary() {
  const items = [...carrito.values()];
  const subtotal = items.reduce((s, i) => s + totalLinea(i), 0);
  const descuentoCupon = calcularDescuentoCupon(subtotal);
  const deliv = infoDeliveryPedido();
  const total = +(subtotal - descuentoCupon + (deliv?.costo || 0)).toFixed(2);

  const wrap = document.getElementById("checkoutSummary");
  wrap.innerHTML =
    items
      .map((it) => {
        const etiquetas = [];
        if (it.esCanje) etiquetas.push("🎁 Canjeado con puntos");
        else if (it.esPromo)
          etiquetas.push(`🏷️ ${it.categoria || "Promoción"}`);
        if (it.precioOriginal)
          etiquetas.push(`🏷️ -${it.descuentoPorcentaje}% OFF`);
        const etiquetasTxt = etiquetas.join(" · ");
        const detalle = opcionesDetalleHTML(it);
        return `
    <div class="step-summary-row">
      <span>${it.cantidad}× ${it.nombre}${etiquetasTxt ? ` <span class="text-gray-500 text-[11px]">(${etiquetasTxt})</span>` : ""}
        ${detalle ? `<span class="block text-gray-500 text-[11px] mt-0.5">${detalle}</span>` : ""}
      </span>
<span>${it.precioOriginal && it.precioOriginal > it.precio ? `<s style="color:#d1d5db;font-size:11px;margin-right:6px;text-decoration-color:#fb7185;">S/ ${(it.cantidad * it.precioOriginal).toFixed(2)}</s>` : ""}S/ ${totalLinea(it).toFixed(2)}</span>
    </div>`;
      })
      .join("") +
    (descuentoCupon > 0
      ? `<div class="step-summary-row text-green-400">
      <span>Descuento (${estadoGlobal.cuponAplicado.codigo})</span>
      <span>-S/ ${descuentoCupon.toFixed(2)}</span>
    </div>`
      : "") +
    (deliv
      ? `<div class="step-summary-row ${deliv.gratis ? "text-green-400" : ""}">
      <span>🛵 Delivery${deliv.zona ? ` · ${deliv.zona}` : ""}${deliv.aprox ? " (aprox.)" : ""}</span>
        <span>${deliv.sinPrecio ? "Por confirmar" : deliv.gratis ? "Gratis" : "S/ " + deliv.costo.toFixed(2)}</span>
    </div>`
      : "") +
    (() => {
      const cfgD = getDeliveryCfg();
      const sinTarifa = !cfgD || !cfgD.tarifaActiva;
      return !deliv &&
        sinTarifa &&
        estadoGlobal.tipoEntrega === "Delivery" &&
        !mesaId &&
        !esCampana() &&
        !delivDesactivado()
        ? `<div class="step-summary-row" style="display:block;margin-top:6px;padding:10px 12px;border-radius:12px;font-size:12px;line-height:1.45;font-weight:600;color:#fcd34d;background:rgba(251,191,36,.08);border:1px dashed rgba(251,191,36,.35);">
      🛵 El precio del delivery se colocará en la siguiente pantalla, ya que el negocio debe evaluar tu ruta y asignarle el costo. El total mostrado <b>no incluye el delivery</b>.
    </div>`
        : "";
    })() +
    (() => {
      const t = tiempoEstimadoPedido();
      return t
        ? `<div class="step-summary-row">
      <span>⏱️ Tiempo estimado ${t.tipo === "delivery" ? "de entrega" : "para recojo"}</span>
      <span>${t.min}–${t.max} min</span>
    </div>`
        : "";
    })() +
    (() => {
      const hay = [...carrito.values()].some((i) => promoDeliveryGratis(i));
      return hay && estadoGlobal.tipoEntrega !== "Delivery" && !mesaId && !esCampana()
        ? `<div class="step-summary-row" style="color:#fcd34d"><span>🚚 Tienes delivery gratis: elige "Delivery" para aprovecharlo</span></div>`
        : "";
    })();

  document.getElementById("checkoutTotal").textContent = total.toFixed(2);

  const puntosTotales = calcularPuntosTotales(items);
  const puntosEl = document.getElementById("checkoutPuntos");
  if (puntosEl) {
    puntosEl.innerHTML = textoPuntosHTML(puntosTotales, true);
    puntosEl.classList.toggle("hidden", puntosTotales === 0);
  }

  renderCuponBar(subtotal);
  actualizarChipsVuelto();
}

export { aplicarDisponibilidadDelivery, checkoutModal, checkoutOverlay, closeCheckout, delivDesactivado, direccionCollapse, efectivoCollapse, obtenerUbicacionCliente, openCheckout, optionsModalEl, renderCheckoutSummary, setCollapseOpen };
