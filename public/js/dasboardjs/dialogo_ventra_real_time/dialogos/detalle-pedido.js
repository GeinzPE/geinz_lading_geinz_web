import { tiendaSubDoc } from "../../../rutas/rutas.js";
import {
  bindMapaDeliveryClicks,
  deliveryBlockSinMapa,
  mapaDeliveryHTML,
} from "../delivery/mapa.js";
import {
  ESTADOS,
  clientesSeguidoresCache,
  mesasMap,
  pedidosMap,
} from "../nucleo/datos.js";
import { importarCss } from "../nucleo/css.js";
import { APP } from "../nucleo/estado.js";
import { logoHtml } from "../nucleo/iconos.js";
import { imprimirComprobantePedido } from "../nucleo/negocio.js";
import {
  escapeHtml,
  fmtMoney,
  opcionesDetalleHtmlLineas,
  opcionesDetalleLineas, // ← nuevo
  showToast,
  timeAgo,
  toDate,
} from "../nucleo/utilidades.js";
import { abrirConfigTiquetera, enviarATiquetera } from "./tiquetera.js";
import { accionEstado } from "../pedidos/accion-estado.js";
import { linkSeguimientoPedido } from "../pedidos/buscador.js";
import {
  bloquearAceptarDelivery,
  deliveryBrillo,
  deliveryFijarHTML,
  enlazarDeliveryFijar,
  deliveryBloquea,
} from "../pedidos/delivery-por-fijar.js";
import {
  ICONOS_ENTREGA,
  ICONOS_PAGO,
  canjeLineaBadgeHtml,
  cuponTagHtml,
  detalleCuponHtml,
  origenTagHtml,
  precioLineaHtml,
} from "../pedidos/detalle-cupones.js";
import {
  esPedidoCampana,
  quitarPausaSiOff,
  requierePagoOnline,
} from "../pedidos/estados-visibles.js";
import { mensajeWaPedido } from "../pedidos/mensajes-wa.js";
import {
  claveMetodoPorLabel,
  logoMetodoPago,
} from "../pedidos/metodos-pago.js";
import { getOrigen } from "../pedidos/origen-cupones.js";
import { getPuntosItemDesdeCache, getPuntosPedido } from "../pedidos/puntos.js";
import { aplicarPagoExtra, textoLlegada } from "../pedidos/tarjeta.js";
import { iniciarHojasMovil, registrarHoja } from "../ui/hojas-movil.js";
import { rnAbrir } from "./direccion-negocio.js";
import { dlvAbrirSelector } from "./gestion-repartidores.js";
import {
  cambiarMetodoPagoPedido,
  subirComprobantePagoNegocio,
} from "./pago.js";
import { abrirModalPausa, textoRespuestaCliente } from "./pausa.js";
import { puntoEntregaDetalleHTML } from "./punto-entrega.js";
import { abrirModalTiempo } from "./tiempo-estimado.js";
import { updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const cssDetallePedido = importarCss(import.meta.url, "./detalle-pedido.css");

/* ── Íconos de respaldo (SVG). Los logos reales se ponen en nucleo/iconos.js ── */
const WA_ICONO = `<svg class="dm-wa-logo" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>`;
const ICO_LLAMAR = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/></svg>`;
const ICO_COPIAR = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>`;

let detailStyle;
/* Bloques plegables que estaban abiertos ("ruta", "punto"): se conservan al refrescarse el detalle */
const abiertos = new Set();
let tabActiva = "cliente";
export function tabDetalle(k) {
  if (k) tabActiva = k;
  return tabActiva;
}
export let detailOverlay;
export let detailModal;

export function openDetail(id) {
  deliveryBrillo.delete(id);
  document.getElementById(`order-${id}`)?.classList.remove("oc-delivery-ok");
  APP.activeModalId = id;
  abiertos.clear();
  tabActiva = "cliente";
  renderDetail(id);
  detailModal.scrollTop = 0;
  detailOverlay.classList.add("show");
  requestAnimationFrame(() => detailModal.classList.add("show"));
  document.body.style.overflow = "hidden";

  const p = pedidosMap.get(id);
  if (p?.pago?.voucher_url && !p.pago?.voucher_visto) {
    const ref = tiendaSubDoc(
      APP.localidad,
      "tiendas",
      APP.tiendaId,
      "pedidos",
      id,
    );
    updateDoc(ref, { "pago.voucher_visto": true }).catch(() => {});
  }
  if (p?.pago_extra?.voucher_url && !p.pago_extra?.voucher_visto) {
    updateDoc(
      tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "pedidos", id),
      {
        "pago_extra.voucher_visto": true,
      },
    ).catch(() => {});
  }
  if (p?.cliente_en_local && !p.cliente_en_local_visto) {
    updateDoc(
      tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "pedidos", id),
      {
        cliente_en_local_visto: true,
      },
    ).catch(() => {});
  }
}
export function closeDetail() {
  detailModal.classList.remove("show");
  detailOverlay.classList.remove("show");
  document.body.style.overflow = "";
  APP.activeModalId = null;
}

function bloquesHtml(bloques) {
  return bloques
    .map(
      (bloque, idx) => `
    <div style="margin-bottom:12px;">
      <div class="dm-prod-cat" style="margin-bottom:6px;">${idx === 0 ? "Pedido inicial" : "Agregado"} · ${escapeHtml(bloque.hora)}${bloque.mesaOrigenNombre ? ` · 🪑 ${escapeHtml(bloque.mesaOrigenNombre)}` : ""}</div>
      <div class="dm-products">
        ${bloque.items
          .map((it) => {
            const ptsItem = getPuntosItemDesdeCache(it);
            return `
          <div class="dm-prod-row">
            <div>
              <div class="dm-prod-name">${escapeHtml(it.nombre)}</div>
              ${opcionesDetalleHtmlLineas(it)}
              <div class="dm-prod-qty">${it.cantidad} × S/ ${Number(it.precio_unitario || 0).toFixed(2)} c/u</div>
              ${ptsItem > 0 ? `<div class="dm-prod-puntos" style="font-size:10.5px;font-weight:700;color:#fbbf24;margin-top:2px;">🎁 +${ptsItem} pts</div>` : ""}
            </div>
            <div class="dm-prod-price">S/ ${Number(it.subtotal || 0).toFixed(2)}</div>
          </div>`;
          })
          .join("")}
      </div>
    </div>`,
    )
    .join("");
}

/* Un grupo = una tarjeta con título. Si no tiene contenido, no se dibuja. */
function grupo(icono, titulo, cuerpo) {
  if (!String(cuerpo).trim()) return "";
  return `
    <section class="dm-grupo">
      <h3 class="dm-grupo-tit">${logoHtml("ui", icono, { tam: 16 })}<span>${titulo}</span></h3>
      <div class="dm-grupo-body">${cuerpo}</div>
    </section>`;
}

export function renderDetail(id) {
  const p = pedidosMap.get(id);
  if (!p) return false;

  const estado = ESTADOS.includes(p.estado) ? p.estado : "pendiente";
  const fecha = toDate(p.timestamp);
  const tsMs = fecha ? fecha.getTime() : null;
  const cliente = p.cliente || {};
  const pago = p.pago || {};
  const productos = Array.isArray(p.productos) ? p.productos : [];
  const totalItems =
    p.total_items ?? productos.reduce((s, i) => s + (i.cantidad || 0), 0);
  const entregaIco = ICONOS_ENTREGA[cliente.tipo_entrega] || "📦";
  const pagoIco = ICONOS_PAGO[pago.metodo] || "💳";
  const origen = getOrigen(p);

  // ── WhatsApp del cliente ──
  const waLimpio = String(cliente.whatsapp || "").replace(/[^\d]/g, "");
  const linkPedido = linkSeguimientoPedido(id, p);
  const mensajeWa = mensajeWaPedido(id, p, estado, linkPedido);
  const confirmarEfectivo =
    pago.metodo === "Efectivo" &&
    estado === "pendiente" &&
    ["Delivery", "Recojo en local", "Recojo en punto"].includes(
      cliente.tipo_entrega,
    );
  const waLogo = (tam) =>
    logoHtml("ui", "whatsapp", {
      tam,
      fallback: WA_ICONO,
      clase: "dm-wa-logo",
    });
  const llamarLogo = logoHtml("ui", "llamar", {
    tam: 16,
    fallback: ICO_LLAMAR,
  });
  const copiarLogo = logoHtml("ui", "copiar", {
    tam: 16,
    fallback: ICO_COPIAR,
  });

  const whatsappBlock = waLimpio
    ? `<div class="dm-dato full dm-wa">
       <div class="dm-meta-label">${waLogo(14)} WhatsApp del cliente</div>
       <div class="dm-meta-value dm-wa-num">${escapeHtml(cliente.whatsapp)}</div>
       ${
         confirmarEfectivo
           ? `<div class="oc-puntos-aceptar" style="margin-top:8px;">📞 <strong>Llama al cliente para confirmar</strong> el pedido: es en efectivo y se paga contra entrega. Así evitas pedidos falsos.</div>`
           : ""
       }
       <div class="dm-wa-acts">
         <a class="dm-wa-btn escribir" href="https://wa.me/${waLimpio}?text=${encodeURIComponent(mensajeWa)}" target="_blank" rel="noopener">${waLogo(18)}<span>Escribir</span></a>
         <a class="dm-wa-btn llamar" href="tel:+${waLimpio}">${llamarLogo}<span>Llamar</span></a>
         <button type="button" class="dm-wa-btn copiar" data-copiar-num="${waLimpio}">${copiarLogo}<span>Copiar</span></button>
       </div>
     </div>`
    : "";

  detailModal.dataset.status = estado;
  document.getElementById("dmId").innerHTML =
    `#${id.slice(0, 8).toUpperCase()} ${origenTagHtml(p)}${cuponTagHtml(p)}`;

  const esSeguidorDetalle =
    clientesSeguidoresCache.get(cliente.id_cliente) === true;
  document.getElementById("dmName").innerHTML =
    `${escapeHtml(cliente.nombre || "Cliente sin nombre")}${esSeguidorDetalle ? ` <span style="font-size:10px;font-weight:800;color:#7c5cff;background:rgba(124,92,255,.15);padding:2px 7px;border-radius:999px;">⭐ Seguidor</span>` : ""}`;

  const dmTime = document.getElementById("dmTime");
  if (tsMs) {
    dmTime.dataset.ts = tsMs;
    dmTime.innerHTML = `<span class="pulse"></span><span class="ts-label">${timeAgo(fecha)}</span>`;
  } else {
    dmTime.removeAttribute("data-ts");
    dmTime.innerHTML = `<span class="pulse"></span><span class="ts-label">—</span>`;
  }

  const fechaHora = [p.fecha, p.hora].filter(Boolean).join(" · ");
  const prodRows =
    productos
      .map((it) => {
        const ptsItem = getPuntosItemDesdeCache(it);
        return `
    <div class="dm-prod-row">
      <div>
        <div class="dm-prod-name">${escapeHtml(it.nombre)}</div>
        ${it.categoria ? `<div class="dm-prod-cat">${escapeHtml(it.categoria)}</div>` : ""}
        ${canjeLineaBadgeHtml(it)}
        ${opcionesDetalleHtmlLineas(it)}
        <div class="dm-prod-qty">${it.cantidad} × S/ ${Number(it.precio_unitario || 0).toFixed(2)} c/u</div>
        ${ptsItem > 0 ? `<div class="dm-prod-puntos" style="font-size:10.5px;font-weight:700;color:#fbbf24;margin-top:2px;">🎁 +${ptsItem} pts</div>` : ""}
      </div>
      <div class="dm-prod-price">${precioLineaHtml(it)}</div>
    </div>
  `;
      })
      .join("") ||
    `<p style="font-size:12.5px;color:var(--ink-faint);padding:6px 2px;">Sin productos registrados</p>`;

  const autoNote =
    estado === "rechazado" && p.auto_rechazado
      ? `<div class="dm-dato full"><div class="dm-meta-label">⏱️ Motivo</div><div class="dm-meta-value">Rechazado automáticamente por superar ${APP.autoRejectMinutes} min sin pasar a "En proceso"</div></div>`
      : "";

  const mesaInfoBlock =
    origen.tipo === "mesa"
      ? `
        <div class="dm-dato">
          <div class="dm-meta-label">🍽️ Mesa</div>
          <div class="dm-meta-value">${escapeHtml(origen.nombre || mesasMap.get(origen.mesaId)?.nombre_alias || "Mesa " + origen.numero)}</div>
        </div>`
      : "";

  const llegadaBlock = p.cliente_en_local
    ? `<div class="dm-dato full">
         <div class="dm-meta-label">📍 Aviso de llegada</div>
         <div class="dm-meta-value" style="color:#ec4899;font-weight:800;">${escapeHtml(textoLlegada(p))}${
           toDate(p.cliente_en_local_en)
             ? ` · último aviso ${escapeHtml(timeAgo(toDate(p.cliente_en_local_en)))}`
             : ""
         }</div>
       </div>`
    : "";

  const vImg = (url, titulo) =>
    `<div style="flex:1;min-width:140px;">
       <div class="dm-meta-label">${titulo}</div>
       <a href="${escapeHtml(url)}" target="_blank" rel="noopener">
         <img src="${escapeHtml(url)}" alt="${titulo}" style="width:100%;max-width:220px;border-radius:12px;margin-top:6px;border:1px solid var(--line);display:block;">
       </a>
     </div>`;
  const voucherBlock =
    p.pago?.voucher_url || p.pago_extra?.voucher_url
      ? `<div class="dm-dato full">
          <div style="display:flex;gap:12px;flex-wrap:wrap;">
            ${p.pago?.voucher_url ? vImg(p.pago.voucher_url, "💸 Comprobante de pago") : ""}
            ${p.pago_extra?.voucher_url ? vImg(p.pago_extra.voucher_url, `💸 Comprobante de la diferencia (${fmtMoney(p.pago_extra.monto)})`) : ""}
          </div>
        </div>`
      : "";
  const subirPagoBlock =
    estado === "pendiente_pago"
      ? `<div class="dm-dato full"><button type="button" class="oc-btn ghost dm-fino" data-subir-pago style="width:100%;">📤 ${p.pago?.voucher_url ? "Cambiar comprobante de pago" : "Subir comprobante de pago"}</button></div>`
      : "";

  /* ═════════ GRUPO 1 · Cliente y pedido (a quién) ═════════ */
  const cuerpoCliente = `
    <div class="dm-fila-2">
      <div class="dm-dato">
        <div class="dm-meta-label">🗓️ Fecha y hora</div>
        <div class="dm-meta-value">${escapeHtml(fechaHora || "Sin registrar")}</div>
      </div>
      <div class="dm-dato">
        <div class="dm-meta-label">${entregaIco} Tipo de entrega</div>
        <div class="dm-meta-value">${escapeHtml(cliente.tipo_entrega || (origen.tipo === "mesa" ? "Consumo en mesa" : "Sin especificar"))}</div>
      </div>
      ${mesaInfoBlock}
    </div>
    ${whatsappBlock}
    ${llegadaBlock}
    ${autoNote}`;

  /* ═════════ GRUPO 2 · Pago y vuelto ═════════ */
  const claveMetodo = claveMetodoPorLabel(pago.metodo);
  const logoMetodo = claveMetodo
    ? logoMetodoPago(claveMetodo, 22)
    : `<span class="logo-fb">${pagoIco}</span>`;
  const cuerpoPago = `
    <div class="dm-fila-2">
      <div class="dm-dato">
        <div class="dm-meta-label">Método de pago</div>
        <div class="dm-pago-metodo">${logoMetodo}<span class="dm-meta-value">${escapeHtml(pago.metodo || "Sin especificar")}</span></div>
        ${pago.metodo_anterior ? `<small style="color:var(--ink-faint);">(antes: ${escapeHtml(pago.metodo_anterior)})</small>` : ""}
        ${origen.tipo !== "mesa" ? `<button type="button" class="dm-cambiar" data-cambiar-pago><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3l4 4-4 4"/><path d="M3 11V9a2 2 0 0 1 2-2h16"/><path d="M7 21l-4-4 4-4"/><path d="M21 13v2a2 2 0 0 1-2 2H3"/></svg><span>Cambiar</span></button>` : ""}      </div>
      <div class="dm-dato">
        <div class="dm-meta-label">💰 Vuelto</div>
        <div class="dm-meta-value ${pago.metodo === "Efectivo" && pago.vuelto ? "" : "dim"}">${pago.metodo === "Efectivo" && pago.vuelto ? "Paga con S/ " + escapeHtml(pago.vuelto) : "No aplica"}</div>
      </div>
    </div>
    ${voucherBlock}
    ${subirPagoBlock}`;

  /* ═════════ GRUPO 3 · Entrega: dirección, precio, ruta o punto de recojo (a dónde) ═════════ */
  const direccionBlock =
    cliente.tipo_entrega === "Delivery"
      ? `<div class="dm-dato full">
           <div class="dm-meta-label">📍 Dirección de entrega</div>
           <div class="dm-meta-value ${cliente.direccion ? "" : "dim"}">${cliente.direccion ? escapeHtml(cliente.direccion) : "Sin dirección registrada"}</div>
         </div>`
      : "";

  /* Recojo en punto: se puede ocultar / mostrar igual que la ruta */
  const puntoHtml = (puntoEntregaDetalleHTML(p) || "").trim();
  const puntoBlock = puntoHtml
    ? `<details class="dm-meta-item full dm-ruta dm-punto">
         <summary>
           <span class="dm-ruta-ico">📍</span>
           <span class="dm-ruta-tit"><b>Recojo en punto destinado</b><small>Toca para ver el mapa</small></span>
           <span class="dm-ruta-chev">▼</span>
         </summary>
         <div class="dm-ruta-body">${puntoHtml}</div>
       </details>`
    : "";

  const dlvBtnBlock =
    origen.tipo !== "mesa" && cliente.tipo_entrega === "Delivery"
      ? `<button type="button" class="oc-btn primary v-green dm-dlv-btn" data-dlv-enviar>🏍️ Enviar a mi delivery</button>`
      : "";

  const cuerpoEntrega = `
    ${direccionBlock}
    ${deliveryFijarHTML(p)}
    ${mapaDeliveryHTML(p) || deliveryBlockSinMapa(p)}
    ${puntoBlock}
    ${dlvBtnBlock}`;
  const tituloEntrega =
    cliente.tipo_entrega === "Delivery"
      ? "Entrega a domicilio"
      : cliente.tipo_entrega === "Recojo en punto"
        ? "Recojo en punto"
        : cliente.tipo_entrega === "Recojo en local"
          ? "Recojo en local"
          : "Entrega";

  /* ═════════ GRUPO 4 · Productos, nota y total (qué lleva) ═════════ */
  const cuerpoProductos = `
    <div class="dm-nota">
      <div class="dm-meta-label">📝 Nota del cliente</div>
      <div class="dm-meta-value ${p.nota ? "" : "dim"}">${p.nota ? escapeHtml(p.nota) : "Sin especificaciones adicionales"}</div>
    </div>
    ${
      origen.tipo === "mesa" && Array.isArray(p.bloques) && p.bloques.length
        ? bloquesHtml(p.bloques)
        : `<div class="dm-products">${prodRows}</div>`
    }
    <div class="dm-total-row">
      <span class="dm-total-lbl">Total del pedido</span>
      <span class="dm-total-val">${fmtMoney(p.total)}</span>
    </div>`;
const tqBlock = ["pendiente", "pendiente_pago", "en_proceso", "listo", "entregado"].includes(estado)
    ? `<button type="button" class="mx-btn violet fino" data-tq-enviar>🖨️ Enviar a tiquetera<small>Imprime el pedido para cocina</small></button>`
    : "";
  const entregaHtml =
    origen.tipo === "mesa"
      ? ""
      : grupo(
          cliente.tipo_entrega === "Delivery" ? "entrega" : "recojo",
          tituloEntrega,
          cuerpoEntrega,
        );
  const hayEntrega = !!entregaHtml.trim();
  const entregaPendiente =
    deliveryBloquea(p) && cliente.tipo_entrega === "Delivery";
  const tabs = [
    { k: "cliente", t: "Cliente y pago" },
    ...(hayEntrega
      ? [{ k: "entrega", t: "Entrega", punto: entregaPendiente }]
      : []),
    { k: "productos", t: "Productos", n: totalItems },
  ];
  if (!tabs.some((x) => x.k === tabActiva)) tabActiva = "cliente";
  const panel = (k, html) =>
    `<div class="dm-panel${tabActiva === k ? " activo" : ""}" data-panel="${k}">${html}</div>`;

  document.getElementById("dmBody").innerHTML = `
    <div class="dm-tabs-wrap">
      <div class="dm-tabs" role="tablist">
        ${tabs
          .map(
            (x) =>
              `<button type="button" role="tab" class="dm-tab${tabActiva === x.k ? " activo" : ""}" data-tab="${x.k}" aria-selected="${tabActiva === x.k}">${x.t}${x.n != null ? `<span class="dm-tab-n">${x.n}</span>` : ""}${x.punto ? `<span class="dm-tab-punto"></span>` : ""}</button>`,
          )
          .join("")}
      </div>
    </div>
        <div class="dm-paneles">
      ${panel(
        "cliente",
        grupo("cliente", "Cliente y pedido", cuerpoCliente) +
          grupo("pago", "Pago", cuerpoPago),
      )}
      ${hayEntrega ? panel("entrega", entregaHtml) : ""}
      ${panel(
        "productos",
        detalleCuponHtml(p) +
          grupo(
            "productos",
            `Productos · ${totalItems} item${totalItems === 1 ? "" : "s"}`,
            cuerpoProductos,
          ) +
          tqBlock,
      )}
    </div>
  `;
  /* Recuerda qué bloques plegables estaban abiertos antes de refrescar */
  document.querySelectorAll("#dmBody details.dm-ruta").forEach((d) => {
    const k = d.classList.contains("dm-punto") ? "punto" : "ruta";
    d.dataset.k = k;
    if (abiertos.has(k)) d.setAttribute("open", "");
  });

  bindMapaDeliveryClicks();
  document
    .querySelector("[data-copiar-num]")
    ?.addEventListener("click", async (e) => {
      const n = "+" + e.currentTarget.dataset.copiarNum;
      try {
        await navigator.clipboard.writeText(n);
        showToast("📋 Número copiado: " + n);
      } catch {
        showToast("No se pudo copiar", true);
      }
    });
  enlazarDeliveryFijar(id, p);
  document
    .querySelector("[data-abrir-ruta-negocio]")
    ?.addEventListener("click", () => rnAbrir());
  document
    .querySelector("[data-dlv-enviar]")
    ?.addEventListener("click", () => dlvAbrirSelector(id, p));
  document
    .querySelector("[data-cambiar-pago]")
    ?.addEventListener("click", () => cambiarMetodoPagoPedido(id, p));
  document
    .querySelector("[data-subir-pago]")
    ?.addEventListener("click", () => subirComprobantePagoNegocio(id));
    document
  .querySelector("[data-tq-enviar]")
  ?.addEventListener("click", () => imprimirPedidoTiquetera(p));
  const actionsWrap = document.createElement("div");
  actionsWrap.className = "oc-actions";
  renderModalActions(actionsWrap, id, estado, p);
  const dmActions = document.getElementById("dmActions");
  dmActions.innerHTML = "";
  dmActions.appendChild(actionsWrap);
}
async function imprimirPedidoTiquetera(p) {
  const items = (Array.isArray(p.productos) ? p.productos : []).map((it) => ({
    cantidad: it.cantidad,
    nombre: it.nombre,
    detalle: opcionesDetalleLineas(it).join(", "),
    nota: it.observacion || "",
  }));
  if (!items.length) return showToast("No hay productos para imprimir", true);
  const c = p.cliente || {};
  const r = await enviarATiquetera({
    titulo: "PEDIDO WHATSAPP",
    mesa: [c.tipo_entrega, c.nombre].filter(Boolean).join(" · ") || "WhatsApp",
    items,
    nota: p.nota || "",
  });
  if (r.ok) return showToast("🖨️ Enviado a la tiquetera");
  if (r.codigo === "sin_agente" || r.codigo === "sin_impresora")
    return abrirConfigTiquetera();
  showToast("❌ " + (r.error || "No se pudo imprimir"), true);
}
function renderModalActions(container, id, estado, p) {
  container.innerHTML = "";

  if (estado === "pendiente") {
    const camp = esPedidoCampana(p);
    const puntosCalc = getPuntosPedido(id, p);
    const puntosNota =
      puntosCalc > 0
        ? `<div class="oc-puntos-aceptar" style="width:100%;">🎁 Al aceptar, el cliente ganará <strong>+${puntosCalc} puntos</strong></div>`
        : "";
    const destino = camp
      ? "listo"
      : requierePagoOnline(p)
        ? "pendiente_pago"
        : "en_proceso";
    const txt = camp
      ? "Aceptar pedido →"
      : requierePagoOnline(p)
        ? "Aceptar y pedir pago →"
        : "Aceptar pedido →";
    container.innerHTML = `
    ${puntosNota} 
    <button class="oc-btn ghost danger" data-action="rechazado">✕ Rechazar pedido</button>
    <button class="oc-btn ghost" data-action="_pausar">⏸️ Pausar pedido</button>
    
    <button class="oc-btn primary v-violet" data-action="${destino}">${txt}</button>`;
  } else if (estado === "pendiente_pago") {
    const tieneVoucher = !!p.pago?.voucher_url;
    container.innerHTML = `
    <div class="oc-final-tag" style="width:100%;background:rgba(251,191,36,.12);color:#fbbf24;">
      ${tieneVoucher ? "💸 Comprobante recibido, revísalo" : "⏳ Esperando comprobante del cliente"}
    </div>
    <button class="oc-btn ghost danger" data-action="rechazado">✕ Rechazar pedido</button>
    <button class="oc-btn ghost" data-action="_pausar">⏸️ Pausar pedido</button>
   <button class="oc-btn primary v-green" data-action="en_proceso">✅ Confirmar pago</button>`;
  } else if (estado === "en_proceso") {
    container.innerHTML = `
      <button class="oc-btn ghost" data-action="pendiente">← Volver a pendiente</button>
      <button class="oc-btn ghost" data-action="_pausar">⏸️ Pausar pedido</button>
      <button class="oc-btn primary v-green"data-action="listo">Marcar listo ✓</button>`;
  } else if (estado === "listo") {
    container.innerHTML = `
    <div class="oc-final-tag" style="width:100%;background:rgba(45,212,191,.12);color:#2dd4bf;">🛎️ Pedido listo${p.cliente_en_local ? " · " + textoLlegada(p) : ""}</div>
    <button class="oc-btn ghost" data-action="${esPedidoCampana(p) ? "pendiente" : "en_proceso"}">← Volver a ${esPedidoCampana(p) ? "pendiente" : "en proceso"}</button>
    <button class="oc-btn primary v-green" data-action="entregado">Marcar entregado ✓</button>`;
  } else if (estado === "en_pausa") {
    const r = p.respuesta_cliente;
    container.innerHTML = `
      <div class="oc-final-tag" style="width:100%;background:rgba(56,189,248,.12);color:#38bdf8;">⏸️ Pedido en pausa</div>
      ${
        r
          ? `<div style="width:100%;font-size:12.5px;color:#38bdf8;padding:6px 2px;">Cliente eligió: <strong>${escapeHtml(textoRespuestaCliente(r))}</strong>`
          : `<div style="width:100%;font-size:12px;color:var(--ink-faint);padding:6px 2px;">Esperando respuesta del cliente…</div>`
      }
      <button class="oc-btn ghost danger" style="width:100%;" data-action="rechazado">✕ Cancelar pedido</button>
      <button class="oc-btn primary v-violet" style="width:100%;" data-action="${esPedidoCampana(p) ? "listo" : "en_proceso"}">▶️ Reanudar pedido</button>`;
  } else if (estado === "entregado") {
    container.innerHTML = `
  <div class="oc-final-tag" style="width:100%;">✅ Este pedido ya fue entregado</div>
  <button class="oc-btn ghost" style="width:100%;" data-action="_comprobante">🖨️ Imprimir comprobante</button>
  <div class="dm-undo-row" style="width:100%;"><span class="oc-undo" data-action="${esPedidoCampana(p) ? "listo" : "en_proceso"}">↺ Reabrir pedido</span></div>`;
  } else if (estado === "rechazado") {
    const auto = !!p.auto_rechazado;
    const canceladoCliente = !!p.cancelado_por_cliente;
    const tagTexto = canceladoCliente
      ? "🚫 Este pedido fue cancelado por el cliente"
      : auto
        ? "⏱️ Rechazado automáticamente por tiempo"
        : "✕ Este pedido fue rechazado";
    container.innerHTML = `
      <div class="oc-final-tag${auto ? " auto" : ""}" style="width:100%;">${tagTexto}</div>
      <div class="dm-undo-row" style="width:100%;"><span class="oc-undo" data-action="pendiente">↺ Reactivar pedido</span></div>`;
  }
  quitarPausaSiOff(container);
  bloquearAceptarDelivery(container, estado, p);
  aplicarPagoExtra(container, estado, p);
  container.querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation?.();
      if (btn.dataset.action === "_pausar") return abrirModalPausa(id, p);
      if (btn.dataset.action === "_comprobante")
        return imprimirComprobantePedido({ id, ...p });
      if (btn.dataset.action === "_aceptar")
        return abrirModalTiempo(id, p, btn);
      accionEstado(id, p, estado, btn.dataset.action, btn);
    });
  });
}

export function iniciarDetallePedido() {
  /* ══════════════ Modal de detalle completo ══════════════ */
  detailOverlay = document.getElementById("detailOverlay");
  detailModal = document.getElementById("detailModal");

  /* Estilos del detalle (grupos, botones finos y plegables incluidos) */
  detailStyle = document.createElement("style");
  detailStyle.textContent = cssDetallePedido();
  document.head.appendChild(detailStyle);

  /* Hojas del celular: arrastrar para cerrar y botón "atrás" */
  iniciarHojasMovil();
}
/* ── Pestañas: cambiar con clic o arrastrando hacia los lados (móvil y PC) ── */
let swipeT = 0;

function irTab(k) {
  const body = document.getElementById("dmBody");
  const tabs = [...body.querySelectorAll(".dm-tab")];
  if (k === tabActiva || !tabs.some((t) => t.dataset.tab === k)) return;
  const orden = tabs.map((t) => t.dataset.tab);
  const dir = orden.indexOf(k) > orden.indexOf(tabActiva) ? "der" : "izq";
  tabActiva = k;
  tabs.forEach((t) => {
    const on = t.dataset.tab === k;
    t.classList.toggle("activo", on);
    t.setAttribute("aria-selected", on);
  });
  body.querySelectorAll(".dm-panel").forEach((pn) => {
    pn.classList.remove("activo", "de-der", "de-izq");
    if (pn.dataset.panel === k) {
      void pn.offsetWidth;
      pn.classList.add("activo", "de-" + dir);
    }
  });
  detailModal.scrollTop = 0;
}

function enlazarTabs() {
  const body = document.getElementById("dmBody");

  body.addEventListener(
    "click",
    (e) => {
      /* Si acaba de ser un arrastre, no dejamos pasar el clic */
      if (Date.now() - swipeT < 350) {
        e.stopPropagation();
        e.preventDefault();
        return;
      }
      const b = e.target.closest("[data-tab]");
      if (b) irTab(b.dataset.tab);
    },
    true,
  );

  let id = null,
    x0 = 0,
    y0 = 0,
    horiz = false,
    vert = false;
  body.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (e.target.closest("input,textarea,select,iframe,.mapa-delivery-mini")) {
      id = null;
      return;
    }
    id = e.pointerId;
    x0 = e.clientX;
    y0 = e.clientY;
    horiz = false;
    vert = false;
  });
  body.addEventListener("pointermove", (e) => {
    if (id !== e.pointerId || vert) return;
    const dx = e.clientX - x0;
    const dy = e.clientY - y0;
    if (!horiz) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
        vert = true;
        return;
      }
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.3) horiz = true;
      else return;
    }
    if (e.pointerType === "mouse") window.getSelection()?.removeAllRanges();
  });
  body.addEventListener("pointerup", (e) => {
    if (id !== e.pointerId) return;
    const dx = e.clientX - x0;
    const era = horiz;
    id = null;
    horiz = false;
    if (!era || Math.abs(dx) < 60) return;
    swipeT = Date.now();
    const orden = [...body.querySelectorAll(".dm-tab")].map(
      (t) => t.dataset.tab,
    );
    const sig = orden[orden.indexOf(tabActiva) + (dx < 0 ? 1 : -1)];
    if (sig) irTab(sig);
  });
  body.addEventListener("pointercancel", () => {
    id = null;
    horiz = false;
  });
}
export function iniciarDetallePedido2() {
  document.getElementById("dmClose").addEventListener("click", closeDetail);
  detailOverlay.addEventListener("click", (e) => {
    if (e.target === detailOverlay) closeDetail();
  });

  /* El detalle también se cierra arrastrándolo hacia abajo o con "atrás" */
  registrarHoja(detailOverlay, closeDetail, detailModal);
  enlazarTabs();
  /* Recuerda qué bloques plegables (ruta / punto de recojo) están desplegados */
  document.getElementById("dmBody").addEventListener(
    "toggle",
    (e) => {
      const d = e.target;
      if (!d.classList?.contains("dm-ruta") || !d.dataset.k) return;
      if (d.open) abiertos.add(d.dataset.k);
      else abiertos.delete(d.dataset.k);
    },
    true,
  );
}
