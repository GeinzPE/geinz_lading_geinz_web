// Drawer (mobile)  (líneas 5883-6119 del original)
import { estadoGlobal } from "./00-variables-compartidas.js";
import { totalLinea } from "./00b-pack-precio.js";
import { carrito, productosPorId } from "./01-config-de-enlaces.js";
import { descuentoVigente } from "./02-ubicacion-gps-del-cliente-opcional-para.js";
import { calcularDescuentoCupon } from "./05-cupones-fidelizacion.js";
import { puedeEditarOpciones } from "./06-cupones-estado-y-helpers.js";
import { renderCuponBar } from "./07-dialogo-cupon-de-otra-cuenta-sin-sesion.js";
import { imgOrLogoHTML } from "./14-carga-progresiva-scroll-infinito.js";
import { renderQtyControls } from "./15-lightbox-de-imagenes-del-producto.js";
import { opcionesDetalleHTML, pintarDeliveryInfo } from "./16-logica-del-carrito-map-o-1.js";
import { animateTotal, calcularPuntosTotales } from "./19-pintar-sugeridos.js";
import { closeCheckout } from "./22-modal-de-checkout-datos-del-cliente.js";
import { formatVenceDescuento, persistirCarrito, pintarProgresoGratis, pintarProgresoMinimoCupon, promoDeliveryGratis, showToast } from "./23-chips-de-con-cuanto-paga.js";
import { pintarAdicionalesCarrito } from "./25-adicionales-solo-comida-y-restaurantes.js";

/* Decide qué mensaje mostrar en los bloques de puntos:
   - Si el pedido no da puntos -> vacío (se oculta igual con classList.toggle)
   - Si el usuario ya sigue la tienda -> "Ganas X puntos"
   - Si NO la sigue -> invita a seguir la tienda para poder ganarlos */
function textoPuntosHTML(puntosTotales, esCheckout = false) {
  if (puntosTotales <= 0) return "";

  if (estadoGlobal.siguiendoTienda) {
    return esCheckout
      ? `🎁 Ganas ${puntosTotales} puntos con este pedido`
      : `🎁 Ganas ${puntosTotales} puntos`;
  }

  const nombreSeguro = escapeHtmlCarrito(estadoGlobal.bizNombre || "este negocio");
  const estilo =
    "background:none;border:none;padding:0;font:inherit;color:inherit;text-decoration:underline;cursor:pointer;text-align:left;";

   if (!estadoGlobal.usuarioLogeado) {
    return `<span>⭐ Con una cuenta de <strong>${nombreSeguro}</strong> ganarías puntos</span>`;
  }
  return `<button type="button" data-puntos-accion="seguir" style="${estilo}">⭐ Sigue a <strong>${nombreSeguro}</strong> para ganar y canjear puntos</button>`;
}

function escapeHtmlCarrito(s) {
  return String(s ?? "").replace(
    /[&<>"']/g,
    (m) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[m],
  );
}

function updateCartUI() {
  const items = [...carrito.values()];
  persistirCarrito();
  const count = items.reduce((s, i) => s + i.cantidad, 0);
  const subtotal = items.reduce((s, i) => s + totalLinea(i), 0);
  const descuentoCupon = calcularDescuentoCupon(subtotal);
  const total = +(subtotal - descuentoCupon).toFixed(2);

  try {
    renderCartList(document.getElementById("drawerItems"), items);
    renderCartList(document.getElementById("sidebarItems"), items);
  } catch (err) {
    console.error("Error renderizando el carrito:", err);
    showToast("⚠️ Hubo un problema mostrando el carrito, intenta de nuevo");
  }

  renderCuponBar(subtotal);
  pintarAdicionalesCarrito();
  pintarProgresoGratis();
  pintarProgresoMinimoCupon(); // ← NUEVA
  if (estadoGlobal.bizData) pintarDeliveryInfo();
  const cartCountEl = document.getElementById("cartCount");
  cartCountEl.textContent = count;
  if (count !== estadoGlobal.prevCartCount) {
    cartCountEl.classList.remove("bump");
    void cartCountEl.offsetWidth;
    cartCountEl.classList.add("bump");
    estadoGlobal.prevCartCount = count;
  }

  animateTotal(document.getElementById("cartTotal"), total);
  animateTotal(document.getElementById("drawerTotal"), total);
  animateTotal(document.getElementById("sidebarTotal"), total);
  document.getElementById("sidebarCount").textContent =
    `${count} item${count === 1 ? "" : "s"}`;
  const puntosTotales = calcularPuntosTotales(items);
  const puntosHTML = textoPuntosHTML(puntosTotales);
  [
    document.getElementById("cartPuntos"),
    document.getElementById("drawerPuntos"),
    document.getElementById("sidebarPuntos"),
  ].forEach((el) => {
    if (!el) return;
    el.innerHTML = puntosHTML;
    el.classList.toggle("hidden", puntosTotales === 0);
  });
  document.getElementById("cartBar").classList.toggle("show", count > 0);
  document.getElementById("checkoutBtnMobile").disabled =
    count === 0 || !estadoGlobal.horarioEstado.abierto;
  document.getElementById("checkoutBtnDesktop").disabled =
    count === 0 || !estadoGlobal.horarioEstado.abierto;

  if (count === 0) {
    closeDrawer();
    closeCheckout();
  }
}

const cartRowElements = new Map();

 // wrap -> Map(key -> rowEl)

function promoBadgeHTML(it) {
  if (!it.esPromo) return "";
  const label = (
    it.categoria || (it.esOfertaTiempo ? "Oferta" : "Promoción")
  ).replace(/</g, "&lt;");
  const dg = promoDeliveryGratis(it)
    ? `<span class="cart-dg-chip">🚚 Delivery gratis</span>`
    : "";
  return `<span class="cart-row-promo-badge" style="display:inline-block;font-size:9.5px;font-weight:900;text-transform:uppercase;letter-spacing:.04em;padding:2px 7px;border-radius:999px;margin-bottom:3px;background:rgba(var(--dr),var(--dg),var(--db),.18);color:rgb(var(--dr),var(--dg),var(--db));">🏷️ ${label}</span>${dg}`;
}

function descuentoVenceHTMLParaItem(it) {
  if (!it.precioOriginal) return "";
  const p = productosPorId.get(it.id);
  if (!p) return "";
  const descInfo = descuentoVigente(p.descuento);
  if (!descInfo) return "";
  const txt = formatVenceDescuento(p.descuento, descInfo);
  return txt
    ? `<p class="text-[10px] font-bold mt-0.5" style="color:#fca5a5;">${txt}</p>`
    : "";
}

function lineaPrecioCarritoHTML(it, precioNum) {
  if (it.precioOriginal && it.precioOriginal > precioNum) {
    return `<span style="color:#d1d5db;font-weight:600;text-decoration:line-through;text-decoration-color:#fb7185;text-decoration-thickness:2px;">S/ ${it.precioOriginal.toFixed(2)}</span>
      <span style="color:#fb7185;font-weight:800;"> -${Math.round(it.descuentoPorcentaje)}%</span>
      → <span style="color:#fff;font-weight:800;">S/ ${precioNum.toFixed(2)}</span> c/u = <span class="font-bold text-gray-300">S/ ${totalLinea(it, precioNum).toFixed(2)}</span>`;
  }
  return `S/ ${precioNum.toFixed(2)} c/u = <span class="font-bold text-gray-300">S/ ${totalLinea(it, precioNum).toFixed(2)}</span>`;
}

function renderCartList(wrap, items) {
  if (!cartRowElements.has(wrap)) cartRowElements.set(wrap, new Map());
  const rowsMap = cartRowElements.get(wrap);

  if (!items.length) {
    rowsMap.clear();
    wrap.innerHTML = `<p class="text-center text-gray-500 py-10 text-sm">Tu carrito está vacío</p>`;
    return;
  }

  if (!rowsMap.size && wrap.querySelector("p")) wrap.innerHTML = "";

  const keysActuales = new Set(items.map((it) => it.cartKey || it.id));
  rowsMap.forEach((rowEl, key) => {
    if (!keysActuales.has(key)) {
      rowEl.remove();
      rowsMap.delete(key);
    }
  });

  items.forEach((it, idx) => {
    const key = it.cartKey || it.id;
    if (it.esCanje) {
    }
    const precioNum = Number(it.precio) || 0;
    let row = rowsMap.get(key);

    if (!row && it.esAdicional) {
      row = document.createElement("div");
      row.className = "item-row cart-adic-row";
      row.innerHTML = `
        <div class="cart-adic-info">
          <p class="cart-adic-nombre cart-row-nombre">${escapeHtmlCarrito(it.nombre)}</p>
          <p class="cart-adic-precio cart-row-precio">S/ ${precioNum.toFixed(2)} c/u</p>
        </div>
        <div class="cart-adic-qty" data-qty-key="${key}"></div>
        <span class="cart-adic-total">S/ ${totalLinea(it, precioNum).toFixed(2)}</span>
        <button type="button" class="cart-remove-btn cart-adic-del" title="Quitar" data-key="${key}" data-id="${it.id}">✕</button>
      `;
      wrap.appendChild(row);
      rowsMap.set(key, row);
    } else if (row && it.esAdicional) {
      row.querySelector(".cart-adic-precio").textContent =
        `S/ ${precioNum.toFixed(2)} c/u`;
      row.querySelector(".cart-adic-total").textContent =
        `S/ ${totalLinea(it, precioNum).toFixed(2)}`;
    } else if (!row) {
      // Fila nueva: se crea UNA sola vez (con su <img>). De aquí en adelante solo se actualiza texto.
      row = document.createElement("div");
      row.className = "item-row flex items-center gap-3 glass rounded-2xl p-3";
      row.innerHTML = `
        ${imgOrLogoHTML(it.imagen, it.nombre, "w-14 h-14 rounded-xl bg-white/5 flex-shrink-0")}
        <div class="flex-1 min-w-0">
          <div class="cart-row-promo-badge-wrap">${promoBadgeHTML(it)}</div>
          <p class="font-bold text-[14px] truncate cart-row-nombre">${it.nombre || "Producto"}</p>
            <div class="text-[11px] text-gray-500 cart-row-opciones"${opcionesDetalleHTML(it) ? "" : ' style="display:none"'}>${opcionesDetalleHTML(it)}</div>
          <p class="text-[12.5px] text-gray-500 mb-2 cart-row-precio">${lineaPrecioCarritoHTML(it, precioNum)}</p>
          <div class="cart-row-descuento-vence">${descuentoVenceHTMLParaItem(it)}</div>
          <div class="flex items-center gap-1.5" data-qty-key="${key}"></div>
        </div>
          <div class="flex flex-col items-center gap-1.5 flex-shrink-0 self-start">
        ${
          puedeEditarOpciones(it)
            ? `<button type="button" class="cart-edit-btn w-7 h-7 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-gray-300" title="Agregar extras" data-key="${key}" data-id="${it.id}">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
      </button>`
            : ""
        }
          ${
            it.esCanje
              ? "" /* se remueve solo desde el botón "Quitar" de la barra del cupón, así se libera el cupón correctamente */
              : `<button type="button" class="cart-remove-btn w-7 h-7 flex items-center justify-center rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400" title="Quitar del carrito" data-key="${key}" data-id="${it.id}">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6h16Z"/></svg>
          </button>`
          }
        </div>
      `;
      wrap.appendChild(row);
      rowsMap.set(key, row);
    } else {
      // Fila ya existía: solo se actualiza texto/precio, el <img> NUNCA se toca
      row.querySelector(".cart-row-nombre").textContent =
        it.nombre || "Producto";
      const detalleHTML = opcionesDetalleHTML(it);
      const opcionesEl = row.querySelector(".cart-row-opciones");
      opcionesEl.innerHTML = detalleHTML;
      opcionesEl.style.display = detalleHTML ? "" : "none";
      row.querySelector(".cart-row-precio").innerHTML = lineaPrecioCarritoHTML(
        it,
        precioNum,
      );
      const descVenceEl = row.querySelector(".cart-row-descuento-vence");
      if (descVenceEl) descVenceEl.innerHTML = descuentoVenceHTMLParaItem(it);
      const badgeWrap = row.querySelector(".cart-row-promo-badge-wrap");
      if (badgeWrap) badgeWrap.innerHTML = promoBadgeHTML(it);
    }

    if (wrap.children[idx] !== row)
      wrap.insertBefore(row, wrap.children[idx] || null);

    const qtyHolder = row.querySelector(`[data-qty-key="${CSS.escape(key)}"]`);
    if (qtyHolder) renderQtyControls(qtyHolder, it, key);
  });
}

/* ══════════════ Drawer (mobile) ══════════════ */
function openDrawer() {
  document.getElementById("drawerOverlay").classList.add("show");
  document.getElementById("drawer").classList.add("show");
  document.body.style.overflow = "hidden";
}

function closeDrawer() {
  document.getElementById("drawerOverlay").classList.remove("show");
  document.getElementById("drawer").classList.remove("show");
  if (!document.getElementById("checkoutOverlay").classList.contains("show")) {
    document.body.style.overflow = "";
  }
}

export { closeDrawer, escapeHtmlCarrito, openDrawer, textoPuntosHTML, updateCartUI };
