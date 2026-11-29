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
import { APP } from "../nucleo/estado.js";
import { imprimirComprobantePedido } from "../nucleo/negocio.js";
import {
  escapeHtml,
  fmtMoney,
  opcionesDetalleHtmlLineas,
  showToast,
  timeAgo,
  toDate,
} from "../nucleo/utilidades.js";
import { accionEstado } from "../pedidos/accion-estado.js";
import { linkSeguimientoPedido } from "../pedidos/buscador.js";
import {
  bloquearAceptarDelivery,
  deliveryBrillo,
  deliveryFijarHTML,
  enlazarDeliveryFijar,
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
import { getOrigen } from "../pedidos/origen-cupones.js";
import { getPuntosItemDesdeCache, getPuntosPedido } from "../pedidos/puntos.js";
import { aplicarPagoExtra, textoLlegada } from "../pedidos/tarjeta.js";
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

export let detailOverlay;
export let detailModal;

export function openDetail(id) {
  deliveryBrillo.delete(id);
  document.getElementById(`order-${id}`)?.classList.remove("oc-delivery-ok");
  APP.activeModalId = id;
  renderDetail(id);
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

  // ── WhatsApp del cliente (ahora `cliente` ya está inicializado) ──
  const waLimpio = String(cliente.whatsapp || "").replace(/[^\d]/g, "");
  const linkPedido = linkSeguimientoPedido(id, p);
  const mensajeWa = mensajeWaPedido(id, p, estado, linkPedido);
  const confirmarEfectivo =
    pago.metodo === "Efectivo" &&
    estado === "pendiente" &&
    ["Delivery", "Recojo en local", "Recojo en punto"].includes(
      cliente.tipo_entrega,
    );
  const whatsappBlock = waLimpio
    ? `<div class="dm-meta-item full">
       <div class="dm-meta-label">📱 WhatsApp del cliente</div>
       <div class="dm-meta-value">${escapeHtml(cliente.whatsapp)}</div>
       ${
         confirmarEfectivo
           ? `<div class="oc-puntos-aceptar" style="margin-top:8px;">📞 <strong>Llama al cliente para confirmar</strong> el pedido: es en efectivo y se paga contra entrega. Así evitas pedidos falsos.</div>`
           : ""
       }
       <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
         <a class="oc-btn ghost" style="text-decoration:none;text-align:center;flex:1;min-width:90px;color:#25d366;" href="https://wa.me/${waLimpio}?text=${encodeURIComponent(mensajeWa)}" target="_blank" rel="noopener">💬 Escribir</a>
         <a class="oc-btn ghost" style="text-decoration:none;text-align:center;flex:1;min-width:90px;" href="tel:+${waLimpio}">📞 Llamar</a>
         <button type="button" class="oc-btn ghost" style="flex:1;min-width:90px;" data-copiar-num="${waLimpio}">📋 Copiar</button>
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
      ? `<div class="dm-meta-item full"><div class="dm-meta-label">⏱️ Motivo</div><div class="dm-meta-value">Rechazado automáticamente por superar ${APP.autoRejectMinutes} min sin pasar a "En proceso"</div></div>`
      : "";

  const mesaInfoBlock =
    origen.tipo === "mesa"
      ? `
        <div class="dm-meta-item">
          <div class="dm-meta-label">🍽️ Mesa</div>
          <div class="dm-meta-value">${escapeHtml(origen.nombre || mesasMap.get(origen.mesaId)?.nombre_alias || "Mesa " + origen.numero)}</div>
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
      ? `<div class="dm-meta-item full">
          <div style="display:flex;gap:12px;flex-wrap:wrap;">
            ${p.pago?.voucher_url ? vImg(p.pago.voucher_url, "💸 Comprobante de pago") : ""}
            ${p.pago_extra?.voucher_url ? vImg(p.pago_extra.voucher_url, `💸 Comprobante de la diferencia (${fmtMoney(p.pago_extra.monto)})`) : ""}
          </div>
        </div>`
      : "";
  const subirPagoBlock =
    estado === "pendiente_pago"
      ? `<div class="dm-meta-item full"><button type="button" class="oc-btn ghost" data-subir-pago style="width:100%;">📤 ${p.pago?.voucher_url ? "Cambiar comprobante de pago" : "Subir comprobante de pago"}</button></div>`
      : "";
  const dlvBtnBlock =
    origen.tipo !== "mesa" && cliente.tipo_entrega === "Delivery"
      ? `<div class="dm-meta-item full">
           <button type="button" class="oc-btn primary v-green" data-dlv-enviar style="width:100%;">🏍️ Enviar a mi delivery</button>
         </div>`
      : "";
  document.getElementById("dmBody").innerHTML = `
    ${detalleCuponHtml(p)}
    <div>
      <div class="dm-section-title">Datos del pedido</div>
      <div class="dm-meta-grid">
        <div class="dm-meta-item">
          <div class="dm-meta-label">🗓️ Fecha y hora</div>
          <div class="dm-meta-value">${escapeHtml(fechaHora || "Sin registrar")}</div>
        </div>
        ${mesaInfoBlock}
        <div class="dm-meta-item">
          <div class="dm-meta-label">${entregaIco} Tipo de entrega</div>
          <div class="dm-meta-value">${escapeHtml(cliente.tipo_entrega || (origen.tipo === "mesa" ? "Consumo en mesa" : "Sin especificar"))}</div>
        </div>
        ${
          cliente.tipo_entrega === "Delivery"
            ? `
        <div class="dm-meta-item full">
          <div class="dm-meta-label">📍 Dirección de entrega</div>
          <div class="dm-meta-value ${cliente.direccion ? "" : "dim"}">${cliente.direccion ? escapeHtml(cliente.direccion) : "Sin dirección registrada"}</div>
        </div>`
            : ""
        }
        ${whatsappBlock}
        ${
          p.cliente_en_local
            ? `<div class="dm-meta-item full">
                <div class="dm-meta-label">📍 Aviso de llegada</div>
                <div class="dm-meta-value" style="color:#ec4899;font-weight:800;">${escapeHtml(textoLlegada(p))}${
                  toDate(p.cliente_en_local_en)
                    ? ` · último aviso ${escapeHtml(timeAgo(toDate(p.cliente_en_local_en)))}`
                    : ""
                }</div>
              </div>`
            : ""
        }
        <div class="dm-meta-item">
          <div class="dm-meta-label">${pagoIco} Método de pago</div>
                    <div class="dm-meta-value">${escapeHtml(pago.metodo || "Sin especificar")}${pago.metodo_anterior ? ` <small style="color:var(--ink-faint);">(antes: ${escapeHtml(pago.metodo_anterior)})</small>` : ""}</div>
          ${origen.tipo !== "mesa" ? `<button type="button" class="oc-btn ghost" data-cambiar-pago style="margin-top:6px;width:100%;">🔄 Cambiar método de pago</button>` : ""}
        </div>
        <div class="dm-meta-item">
          <div class="dm-meta-label">💰 Vuelto</div>
          <div class="dm-meta-value ${pago.metodo === "Efectivo" && pago.vuelto ? "" : "dim"}">${pago.metodo === "Efectivo" && pago.vuelto ? "Paga con S/ " + escapeHtml(pago.vuelto) : "No aplica"}</div>
        </div>
        ${voucherBlock}
                ${subirPagoBlock}
               ${deliveryFijarHTML(p)}
               ${mapaDeliveryHTML(p) || deliveryBlockSinMapa(p)}
               ${puntoEntregaDetalleHTML(p)}
             ${dlvBtnBlock}
        <div class="dm-meta-item full">
          <div class="dm-meta-label">📝 Nota del cliente</div>
          <div class="dm-meta-value ${p.nota ? "" : "dim"}">${p.nota ? escapeHtml(p.nota) : "Sin especificaciones adicionales"}</div>
        </div>
        ${autoNote}
      </div>
    </div>

    <div>
      <div class="dm-section-title">Productos · ${totalItems} item${totalItems === 1 ? "" : "s"}</div>
      ${
        origen.tipo === "mesa" && Array.isArray(p.bloques) && p.bloques.length
          ? bloquesHtml(p.bloques)
          : `<div class="dm-products">${prodRows}</div>`
      }
    </div>

    <div class="dm-total-row">
      <span class="dm-total-lbl">Total del pedido</span>
      <span class="dm-total-val">${fmtMoney(p.total)}</span>
    </div>
  `;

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
  const actionsWrap = document.createElement("div");
  actionsWrap.className = "oc-actions";
  renderModalActions(actionsWrap, id, estado, p);
  const dmActions = document.getElementById("dmActions");
  dmActions.innerHTML = "";
  dmActions.appendChild(actionsWrap);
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
}

export function iniciarDetallePedido2() {
  document.getElementById("dmClose").addEventListener("click", closeDetail);
  detailOverlay.addEventListener("click", (e) => {
    if (e.target === detailOverlay) closeDetail();
  });
}
