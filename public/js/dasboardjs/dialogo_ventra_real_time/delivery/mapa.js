import { calcularPrecioDelivery } from "../controles/tarifa-delivery.js";
import { APP } from "../nucleo/estado.js";
import { escapeHtml, fmtMoney } from "../nucleo/utilidades.js";
import { getOrigen } from "../pedidos/origen-cupones.js";

/* ══════════════ Distancia y mini-mapa de delivery (Google Maps embed gratis) ══════════════ */
export function calcularDistanciaKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
function deliPrecioHtmlPedido(p) {
  const d = p.delivery;
  if (!d || d.costo == null || d.sinPrecio) return "";
  if (d.gratis)
    return `<div class="deli-precio gratis">🚚 Envío gratis (promo del negocio)</div>`;
  return `
    <div class="deli-precio">
      <span>Delivery${d.zona ? ` · ${escapeHtml(d.zona)}` : ""}${d.aprox ? " (aprox.)" : ""}${d.recargo > 0 ? ` · incl. recargo horario +${fmtMoney(d.recargo)}` : ""}</span>      <strong>${fmtMoney(d.costo)}</strong>
    </div>
    <div class="deli-precio total"><span>Total con delivery</span><strong>${fmtMoney(p.total)}</strong></div>`;
}
export function deliveryBlockSinMapa(p) {
  if (
    p.cliente?.tipo_entrega !== "Delivery" ||
    !p.delivery ||
    p.delivery.sinPrecio
  )
    return "";
  return `<div class="dm-meta-item full"><div class="dm-meta-label">🛵 Delivery</div>${deliPrecioHtmlPedido(p)}</div>`;
}
/* Origen de la ruta: primero ubicacion_ruta (config del panel), si no, ubicacion del perfil */
export function recalcularOrigenRuta() {
  const ur = APP.bizDataGlobal?.ubicacion_ruta;
  const ub = APP.bizDataGlobal?.ubicacion;
  let la = num(ur?.lat),
    lo = num(ur?.lng);
  if (la == null || lo == null) {
    la = num(ub?.latitud ?? ub?.lat);
    lo = num(ub?.longitud ?? ub?.lng);
  }
  const ok = la != null && lo != null;
  APP.bizLat = ok ? la : null;
  APP.bizLng = ok ? lo : null;
}
function num(v) {
  const n = typeof v === "string" ? parseFloat(v.replace(",", ".")) : Number(v);
  return Number.isFinite(n) ? n : null;
}

function coordsCliente(p) {
  const u = p.cliente?.ubicacion || p.cliente?.coordenadas || p.ubicacion;
  if (!u) return null;
  const lat = num(u.lat ?? u.latitud ?? u.latitude);
  const lng = num(u.lng ?? u.lon ?? u.longitud ?? u.longitude);
  return lat != null && lng != null ? { lat, lng } : null;
}

export function mapaDeliveryHTML(p) {
  if (getOrigen(p).tipo === "mesa") return "";
  if (p.cliente?.tipo_entrega !== "Delivery") return "";

  const c = coordsCliente(p);
  const direccion = (p.cliente?.direccion || "").trim();
  if (!c && !direccion) return "";

  const tieneNegocio = APP.bizLat != null && APP.bizLng != null;
  const destino = c ? `${c.lat},${c.lng}` : encodeURIComponent(direccion);

  let mapsUrl,
    linkUrl,
    distHtml = "",
    avisoHtml = "",
    icono = "📍",
    titulo = "Ubicación del cliente",
    kmCorto = "";

  if (tieneNegocio) {
    // RUTA real: negocio → cliente
    mapsUrl = `https://www.google.com/maps?saddr=${APP.bizLat},${APP.bizLng}&daddr=${destino}&dirflg=d&output=embed`;
    linkUrl = `https://www.google.com/maps/dir/?api=1&origin=${APP.bizLat},${APP.bizLng}&destination=${destino}&travelmode=driving`;
    icono = "🛵";
    titulo = "Ruta del negocio al cliente";
    if (c) {
      const km = calcularDistanciaKm(APP.bizLat, APP.bizLng, c.lat, c.lng);
      kmCorto = `${km.toFixed(1)} km en línea recta`;
      distHtml = `<div class="dm-meta-value">${km.toFixed(1)} km en línea recta desde el negocio</div>`;
    }
  } else {
    mapsUrl = c
      ? `https://www.google.com/maps?q=${c.lat},${c.lng}&z=17&output=embed`
      : `https://www.google.com/maps?q=${destino}&z=17&output=embed`;
    linkUrl = `https://www.google.com/maps/search/?api=1&query=${destino}`;
    avisoHtml = `
      <div class="deli-rec-hint" style="margin:0;">
        ⚠️ Para ver la ruta falta la dirección del negocio.
        <button type="button" class="oc-btn ghost" data-abrir-ruta-negocio style="width:100%;margin-top:6px;">🏠 Configurar dirección del negocio</button>
      </div>`;
    if (!c) titulo = "Ubicación aproximada (por dirección)";
  }

  // Precio: se muestra TODO junto (gratis/costo) sin esconder la ruta
  let precioHtml = "";
  const distKm =
    c && tieneNegocio
      ? calcularDistanciaKm(APP.bizLat, APP.bizLng, c.lat, c.lng)
      : null;
  const precioDeli = distKm != null ? calcularPrecioDelivery(distKm) : null;
  if (p.cupon?.envioGratis === true) {
    precioHtml = `<div class="deli-precio gratis">🚚 Envío gratis (promo del negocio)</div>`;
  } else if (precioDeli !== null) {
    precioHtml = `
      <div class="deli-precio"><span>Costo de delivery</span><strong>${fmtMoney(precioDeli)}</strong></div>
      <div class="deli-precio total"><span>Total + delivery</span><strong>${fmtMoney((Number(p.total) || 0) + precioDeli)}</strong></div>`;
  }
  if (p.delivery_pendiente && p.delivery_pendiente.estado !== "aceptado")
    precioHtml = "";
  else if (p.delivery?.costo != null) precioHtml = deliPrecioHtmlPedido(p);

  /* Resumen que se ve con el bloque cerrado (mismo criterio que el precio) */
  let chip = "",
    chipGratis = false;
  if (!(p.delivery_pendiente && p.delivery_pendiente.estado !== "aceptado")) {
    if (p.delivery?.costo != null) {
      chipGratis = !!p.delivery.gratis;
      chip = chipGratis ? "Envío gratis" : fmtMoney(p.delivery.costo);
    } else if (p.cupon?.envioGratis === true) {
      chipGratis = true;
      chip = "Envío gratis";
    } else if (precioDeli !== null) {
      chip = fmtMoney(precioDeli);
    }
  }

  /* Bloque desplegable: cerrado al inicio, el mapa solo carga al abrirlo */
  return `
    <details class="dm-meta-item full dm-ruta">
      <summary>
        <span class="dm-ruta-ico">${icono}</span>
        <span class="dm-ruta-tit">
          <b>${titulo}</b>
          <small>${kmCorto || "Toca para ver el mapa"}</small>
        </span>
        ${chip ? `<span class="dm-ruta-chip${chipGratis ? " gratis" : ""}">${chip}</span>` : ""}
        <span class="dm-ruta-chev">▼</span>
      </summary>
      <div class="dm-ruta-body">
        ${precioHtml}
        ${distHtml}
        ${avisoHtml}
        <div class="mapa-delivery-mini" data-maps-url="${escapeHtml(mapsUrl)}">
          <iframe src="${mapsUrl}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
          <div class="mapa-delivery-click-layer">🔍 Toca para ver el mapa completo</div>
        </div>
        <a href="${escapeHtml(linkUrl)}" target="_blank" rel="noopener"
           class="oc-btn ghost" style="display:block;text-align:center;text-decoration:none;">
          🧭 ${tieneNegocio ? "Abrir ruta en Google Maps" : "Abrir en Google Maps"}
        </a>
      </div>
    </details>`;
}
let cerrarMapaTimer;

export function bindMapaDeliveryClicks() {
  document.querySelectorAll(".mapa-delivery-mini").forEach((el) => {
    el.addEventListener("click", () => {
      const url = el.dataset.mapsUrl;
      const overlay = document.getElementById("mapaDeliveryOverlay");
      const iframe = document.getElementById("mapaDeliveryIframe");
      if (!overlay || !iframe || !url) return;

      clearTimeout(cerrarMapaTimer);
      iframe.classList.remove("loaded");
      iframe.onload = () =>
        requestAnimationFrame(() => iframe.classList.add("loaded"));

      overlay.classList.add("show");
      // Se carga el iframe después de que arranca el fade,
      // así la animación no se traba mientras Google Maps carga
      setTimeout(() => {
        iframe.src = url;
      }, 120);
    });
  });
}

function cerrarMapaDeliveryFullscreen() {
  const overlay = document.getElementById("mapaDeliveryOverlay");
  const iframe = document.getElementById("mapaDeliveryIframe");
  overlay?.classList.remove("show");
  clearTimeout(cerrarMapaTimer);
  // Espera a que termine el fade-out antes de vaciar el iframe
  cerrarMapaTimer = setTimeout(() => {
    if (iframe) {
      iframe.onload = null;
      iframe.classList.remove("loaded");
      iframe.src = "about:blank";
    }
  }, 300);
}

export function iniciarMapa() {
  document
    .getElementById("mapaDeliveryClose")
    ?.addEventListener("click", cerrarMapaDeliveryFullscreen);
  document
    .getElementById("mapaDeliveryOverlay")
    ?.addEventListener("click", (e) => {
      if (e.target.id === "mapaDeliveryOverlay") cerrarMapaDeliveryFullscreen();
    });
}