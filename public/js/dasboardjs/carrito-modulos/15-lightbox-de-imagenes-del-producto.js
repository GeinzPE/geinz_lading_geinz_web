// Lightbox de imágenes del producto  (líneas 3608-4017 del original)
import { estadoGlobal } from "./00-variables-compartidas.js";
import { carrito } from "./01-config-de-enlaces.js";
import { descuentoVigente } from "./02-ubicacion-gps-del-cliente-opcional-para.js";
import { abrirPromoDetailModal } from "./03-modal-de-detalle-de-oferta-momentaneas-i.js";
import { createLogoPlaceholderEl } from "./14-carga-progresiva-scroll-infinito.js";
import { calcPrecioFinal, entradasDe, productoEnCarrito } from "./16-logica-del-carrito-map-o-1.js";
import { addToCart, removeFromCart } from "./17-vuelo-al-carrito-estilo-clash-royale.js";
import { formatVenceDescuento, promoDeliveryGratis } from "./23-chips-de-con-cuanto-paga.js";
import { estadoDisponibilidadProducto, pintarDisponibilidad } from "./24-disponibilidad-por-categoria-producto.js";

/* ══════════════ Lightbox de imágenes del producto ══════════════ */
let _lightboxImages = [];

let _lightboxIdx = 0;

function openProductLightbox(images, idx = 0) {
  _lightboxImages = images;
  _lightboxIdx = idx;
  let modal = document.getElementById("prodLightboxModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "prodLightboxModal";
    modal.className = "prod-lightbox";
    modal.innerHTML = `
      <button class="prod-lightbox-close" id="prodLightboxClose">✕</button>
      <button class="prod-lightbox-nav prod-lightbox-prev" id="prodLightboxPrev">‹</button>
      <img id="prodLightboxImg" alt="">
      <button class="prod-lightbox-nav prod-lightbox-next" id="prodLightboxNext">›</button>
      <span class="prod-lightbox-counter" id="prodLightboxCounter"></span>
    `;
    document.body.appendChild(modal);
    document.getElementById("prodLightboxClose").onclick = closeProductLightbox;
    document.getElementById("prodLightboxPrev").onclick = () =>
      moveLightbox(-1);
    document.getElementById("prodLightboxNext").onclick = () => moveLightbox(1);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeProductLightbox();
    });
  }
  paintLightbox();
  modal.classList.add("show");
  document.body.style.overflow = "hidden";
}

function moveLightbox(dir) {
  _lightboxIdx =
    (_lightboxIdx + dir + _lightboxImages.length) % _lightboxImages.length;
  paintLightbox();
}

function paintLightbox() {
  document.getElementById("prodLightboxImg").src =
    _lightboxImages[_lightboxIdx];
  document.getElementById("prodLightboxCounter").textContent =
    `${_lightboxIdx + 1} / ${_lightboxImages.length}`;
  document.querySelectorAll(".prod-lightbox-nav").forEach((b) => {
    b.style.display = _lightboxImages.length > 1 ? "flex" : "none";
  });
}

function closeProductLightbox() {
  document.getElementById("prodLightboxModal")?.classList.remove("show");
  const hayModalAbierto = document
    .getElementById("optionsOverlay")
    ?.classList.contains("show");
  if (!hayModalAbierto) document.body.style.overflow = "";
}

function productoCard(p, index = 0, prioritaria = false) {
  const card = document.createElement("div");
  card.id = `card-${p.id}`;
  card.className =
    "prod-card glass rise accent-border-hover" +
    (productoEnCarrito(p.id) ? " in-cart" : "") +
    (p.destacado ? " prod-destacado" : "");
  card.style.animationDelay = `${Math.min(index, 12) * 30}ms`;
  if (p.destacado) {
    card.style.setProperty("--de-grad", p.destacadoGrad);
    card.style.setProperty("--de-c1", p.destacadoC1);
    card.style.setProperty("--de-c2", p.destacadoC2);
  }
  const descInfoCard = descuentoVigente(p.descuento);

  const imgWrap = document.createElement("div");
  imgWrap.className = "prod-img-wrap";
   if (p.imagen) {
    imgWrap.classList.add("img-loading");
    const img = document.createElement("img");
    img.alt = p.nombre;
    img.loading = prioritaria ? "eager" : "lazy";
    img.decoding = "async";
    if (prioritaria) img.fetchPriority = "high";
    img.onload = () => {
      img.classList.add("loaded");
      imgWrap.classList.remove("img-loading");
    };
    img.onerror = () => {
      imgWrap.classList.remove("img-loading");
      imgWrap.innerHTML = "";
      imgWrap.classList.add("no-img");
      imgWrap.appendChild(createLogoPlaceholderEl());
    };
    img.src = p.imagen;
    imgWrap.appendChild(img);
  } else {
    imgWrap.classList.add("no-img");
    imgWrap.appendChild(createLogoPlaceholderEl());
  }
  if (descInfoCard) {
    const badge = document.createElement("span");
    badge.className = "prod-descuento-badge";
    badge.textContent = `-${Math.round(descInfoCard.porcentaje)}%`;
    imgWrap.appendChild(badge);
  }
  if (promoDeliveryGratis(p)) {
    const bd = document.createElement("span");
    bd.className = "prod-delivery-badge";
    bd.textContent = "🚚 Delivery gratis";
    imgWrap.appendChild(bd);
  }
  if (p.destacado) {
    const b = document.createElement("span");
    b.className = "prod-destacado-badge";
    b.textContent = "⭐ Destacado por hoy";
    imgWrap.appendChild(b);
  }
  const galeria =
    p.imagenes && p.imagenes.length ? p.imagenes : p.imagen ? [p.imagen] : [];
  if (galeria.length && !(p.esPromo || p.esOfertaTiempo)) {
    imgWrap.style.cursor = "zoom-in";
    imgWrap.addEventListener("click", () => openProductLightbox(galeria, 0));
    if (galeria.length > 1) {
      const badge = document.createElement("span");
      badge.className = "prod-img-count";
      badge.textContent = `📷 ${galeria.length}`;
      imgWrap.appendChild(badge);
    }
  }

  const info = document.createElement("div");
  info.className = "flex-1 min-w-0 prod-info";
  const condLine = (p.condiciones || [])
    .map((c) => ({
      ...c,
      opciones: c.opciones.filter((o) => !o.agotado && !o.todas),
    }))
    .filter((c) => c.opciones.length)
    .map((c) => `${c.nombre}: ${c.opciones.map((o) => o.nombre).join(", ")}`)
    .join(" · ");
  const descuentoVenceTxt = descInfoCard
    ? formatVenceDescuento(p.descuento, descInfoCard)
    : "";
  const dd = precioDesdeInfo(p);
  const preDesde = dd.varia
    ? `<span class="text-gray-400 text-[10.5px] font-semibold mr-1">Desde</span>`
    : "";
  const precioTachado = p.precio + dd.extra;
  const precioFinalCard = dd.precio;
  const precioHTML = descInfoCard
    ? `<span style="color:#d1d5db;text-decoration:line-through;text-decoration-color:#fb7185;text-decoration-thickness:2px;font-size:11.5px;margin-right:6px;">S/ ${precioTachado.toFixed(2)}</span>${preDesde}<span class="display font-extrabold text-[14px] sm:text-[15px]" style="color:#fb7185;">S/ ${precioFinalCard.toFixed(2)}</span>`
    : `${preDesde}<span class="display font-extrabold text-[14px] sm:text-[15px] accent">S/ ${precioFinalCard.toFixed(2)}</span>`;

  const nombreEl = document.createElement("p");
  nombreEl.className =
    "font-bold text-[13px] sm:text-[14px] leading-tight line-clamp-2";
  nombreEl.textContent = p.nombre;

  const precioEl = document.createElement("div");
  precioEl.className = "mt-1";
  precioEl.innerHTML = precioHTML;

  info.append(nombreEl, precioEl);
  if (p.destacado && p.destacadoTexto) {
    const t = document.createElement("p");
    t.className = "text-[11px] font-bold mt-0.5 prod-destacado-txt";
    t.textContent = `🎉 ${p.destacadoTexto}`;
    info.appendChild(t);
  }
  if (promoDeliveryGratis(p)) {
    const dg = document.createElement("p");
    dg.className = "prod-delivery-txt";
    dg.textContent = "🚚 ¡Cómpralo con delivery gratis!";
    info.appendChild(dg);
  }
  if (condLine) {
    const condEl = document.createElement("p");
    condEl.className = "text-[10.5px] text-gray-500 mt-0.5 line-clamp-2";
    condEl.textContent = condLine;
    info.appendChild(condEl);
  }

  if (descuentoVenceTxt) {
    const venceEl = document.createElement("p");
    venceEl.className = "text-[10px] font-bold mt-0.5";
    venceEl.style.color = "#fca5a5";
    venceEl.textContent = descuentoVenceTxt;
    info.appendChild(venceEl);
  }

  if (p.puntos) {
    const ptsEl = document.createElement("p");
    ptsEl.className = "text-[10.5px] font-semibold mt-0.5 accent";
    ptsEl.textContent = `🎁 +${p.puntos.cantidad} pts`;
    info.appendChild(ptsEl);
  }

  const dispEl = document.createElement("p");
  dispEl.id = `disp-${p.id}`;
  dispEl.className = "prod-disp-msg";
  dispEl.style.display = "none";
  info.appendChild(dispEl);
  const qtyWrap = document.createElement("div");
  qtyWrap.className = "flex-shrink-0 prod-qty-row";
  qtyWrap.id = `qty-${p.id}`;

  card.append(imgWrap, info, qtyWrap);
  renderQtyControls(qtyWrap, p);
  if (p.esPromo || p.esOfertaTiempo) {
    card.style.cursor = "pointer";
    card.addEventListener("click", (e) => {
      if (e.target.closest("button")) return; // no interferir con +/- ni "Agregar"
      abrirPromoDetailModal(p);
    });
  }
  pintarDisponibilidad(card, dispEl, p);
  return card;
}

// "Desde": precio mínimo posible según los grupos OBLIGATORIOS.
// varia = true solo si las opciones de algún grupo obligatorio tienen precios distintos.
// Ignora las opciones agotadas.
function precioDesdeInfo(p) {
  const sel = {};
  let varia = false;
  let extra = 0;
  (p.condiciones || []).forEach((c) => {
    const ops = c.opciones.filter((o) => !o.agotado && !o.todas);
    if (!c.obligatoria || !ops.length) return;
    const costos = ops.map((o) => Number(o.costoAdicional) || 0);
    const min = Math.min(...costos);
    if (min !== Math.max(...costos)) varia = true;
    const menor = ops.find((o) => (Number(o.costoAdicional) || 0) === min);
    sel[c.nombre] = { [menor.nombre]: 1 };
    extra += min;
  });
  return { varia, extra, precio: calcPrecioFinal(p, sel) };
}

// Foto de la última opción elegida que tenga imagen ("" si ninguna)
function imagenOpcionElegida(p, seleccion) {
  let src = "";
  (p.condiciones || []).forEach((c) =>
    entradasDe(seleccion?.[c.nombre]).forEach(([n]) => {
      const op = c.opciones.find((o) => o.nombre === n);
      if (op?.imagen) src = op.imagen;
    }),
  );
  return src;
}

function productoSinStock(p) {
  // if (p.esOfertaTiempo) return false;   ← BORRAR
  if (typeof p.stock === "number" && p.stock <= 0) return true;
  if (p.grupoObligatorioAgotado) return true;
  return false;
}

function crearBotonDeshabilitado(texto, title = "") {
  const btn = document.createElement("button");
  btn.className = "btn-add pop";
  btn.style.cssText =
    "background:rgba(255,255,255,.06) !important;color:#9ca3af !important;border:1px solid rgba(255,255,255,.1) !important;box-shadow:none !important;width:100%;opacity:.65;cursor:not-allowed;white-space:normal;line-height:1.15;font-size:clamp(10.5px,2.9vw,13px);padding-left:6px;padding-right:6px;";
  btn.textContent = texto;
  if (title) btn.title = title;
  btn.disabled = true;
  return btn;
}

function crearBadgeSinStock() {
  const btn = document.createElement("button");
  btn.className =
    "btn-add pop opacity-50 cursor-not-allowed bg-white/5 text-gray-400";
  btn.style.cssText =
    "background:rgba(255,255,255,.06);color:#9ca3af;border:1px solid rgba(255,255,255,.1);box-shadow:none;width:100%;white-space:normal;line-height:1.15;font-size:clamp(10.5px,2.9vw,13px);padding-left:6px;padding-right:6px;";
  btn.textContent = "Sin stock disponible";
  btn.disabled = true;
  return btn;
}

function renderQtyControls(container, p, cartKey = null) {
  container.innerHTML = "";

  // Caso 1: es una línea específica del carrito (puede tener una variante ya elegida)
  if (cartKey) {
    const cartItem = carrito.get(cartKey);
    const cantidad = cartItem?.cantidad || 0;

    if (cartItem?.esCanje) {
      const badge = document.createElement("span");
      badge.className =
        "text-[10.5px] font-bold px-2.5 py-1.5 rounded-full flex-shrink-0";
      badge.style.background = "rgba(var(--dr),var(--dg),var(--db),.15)";
      badge.style.color = "rgb(var(--dr),var(--dg),var(--db))";
      badge.textContent =
        cartItem.cantidad > 1
          ? `🎁 Canjeado ×${cartItem.cantidad}`
          : "🎁 Canjeado";
      container.appendChild(badge);
      return;
    }
    const stepper = document.createElement("div");
    stepper.className = "qty-stepper pop";

    const minus = document.createElement("button");
    minus.className = "qty-btn";
    minus.textContent = "−";
    minus.onclick = () => removeFromCart(cartKey, p.id);

    const count = document.createElement("span");
    count.className = "w-6 text-center font-black text-[15px] bump";
    count.textContent = cantidad;

    const plus = document.createElement("button");
    plus.className = "qty-btn";
    plus.textContent = "+";
    plus.onclick = () => addToCart(p, carrito.get(cartKey)?.seleccion || null);
    const dispLinea = estadoDisponibilidadProducto(p);
    if (!estadoGlobal.horarioEstado.abierto || !dispLinea.disponible) {
      plus.disabled = true;
      plus.classList.add("opacity-30", "cursor-not-allowed");
      plus.title = !dispLinea.disponible
        ? dispLinea.mensaje
        : estadoGlobal.horarioEstado.mensaje || "Cerrado ahora";
    }

    stepper.append(minus, count, plus);
    container.appendChild(stepper);
    return;
  }

  // Caso 2: tarjeta principal de un producto CON condiciones
  const disp = estadoDisponibilidadProducto(p);
  if (!disp.disponible && !productoEnCarrito(p.id)) {
    container.appendChild(
      crearBotonDeshabilitado("No disponible ahora", disp.mensaje),
    );
    return;
  }
  if (!productoEnCarrito(p.id) && productoSinStock(p)) {
    container.appendChild(crearBadgeSinStock());
    return;
  }
  if (p.condiciones && p.condiciones.length) {
    const variantes = [...carrito.values()].filter((it) => it.id === p.id);
    const totalCantidad = variantes.reduce((s, it) => s + it.cantidad, 0);

    if (!estadoGlobal.horarioEstado.abierto && variantes.length === 0) {
      container.appendChild(crearBotonDeshabilitado("Cerrado ahora"));
      return;
    }

    if (variantes.length === 0) {
      // Nada en el carrito todavía -> abre el popup a elegir
      const btn = document.createElement("button");
      btn.className = "btn-add accent-grad pop";
      btn.textContent = "Agregar";
      btn.onclick = () => addToCart(p, null, { sugerir: true });
      container.appendChild(btn);
    } else {
      // Más de una variante -> se manejan desde el carrito
      if (!estadoGlobal.horarioEstado.abierto || !disp.disponible) {
        container.appendChild(
          crearBotonDeshabilitado(
            `${totalCantidad} en carrito`,
            estadoGlobal.horarioEstado.mensaje || "Cerrado ahora",
          ),
        );
      } else {
        const btn = document.createElement("button");
        btn.className = "btn-add accent-grad pop";
        btn.textContent = `${totalCantidad} en carrito · Agregar otra`;
        btn.onclick = () => addToCart(p);
        container.appendChild(btn);
      }
    }
    return;
  }

  // Caso 3: tarjeta principal de un producto SIN condiciones
  const cantidad = carrito.get(p.id)?.cantidad || 0;
  if (cantidad === 0) {
    if (!estadoGlobal.horarioEstado.abierto) {
      container.appendChild(crearBotonDeshabilitado("Cerrado ahora"));
      return;
    }
    const btn = document.createElement("button");
    btn.className = "btn-add accent-grad pop";
    btn.textContent = "Agregar";
    btn.onclick = () => addToCart(p);
    container.appendChild(btn);
  } else {
    const stepper = document.createElement("div");
    stepper.className = "qty-stepper pop";

    const minus = document.createElement("button");
    minus.className = "qty-btn";
    minus.textContent = "−";
    minus.onclick = () => removeFromCart(p.id, p.id);

    const count = document.createElement("span");
    count.className = "w-6 text-center font-black text-[15px] bump";
    count.textContent = cantidad;

    const plus = document.createElement("button");
    plus.className = "qty-btn";
    plus.textContent = "+";
    plus.onclick = () => addToCart(p);
    if (!estadoGlobal.horarioEstado.abierto || !disp.disponible) {
      plus.disabled = true;
      plus.classList.add("opacity-30", "cursor-not-allowed");
      plus.title = estadoGlobal.horarioEstado.mensaje || "Cerrado ahora";
    }

    stepper.append(minus, count, plus);
    container.appendChild(stepper);
  }
}

export { imagenOpcionElegida, openProductLightbox, precioDesdeInfo, productoCard, productoSinStock, renderQtyControls };
