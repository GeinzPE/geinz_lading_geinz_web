import { openDetail } from "../dialogos/detalle-pedido.js";
import { abrirModalPausa, textoRespuestaCliente } from "../dialogos/pausa.js";
import { ESTADOS, clientesSeguidoresCache } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { escapeHtml, fmtMoney, timeAgo, toDate } from "../nucleo/utilidades.js";
import { accionEstado } from "./accion-estado.js";
import {
  bloquearAceptarDelivery,
  deliveryBrillo,
} from "./delivery-por-fijar.js";
import {
  ICONOS_ENTREGA,
  canjeResumenCardHtml,
  cuponTagHtml,
  origenTagHtml,
} from "./detalle-cupones.js";
import { esPedidoCampana, requierePagoOnline } from "./estados-visibles.js";
import { getPuntosPedido } from "./puntos.js";

/* ── Aviso "ya llegué" del cliente (puede avisar varias veces) ── */
export function numAvisosLlegada(p) {
  return p?.cliente_en_local ? Math.max(1, Number(p.avisos_llegada) || 1) : 0;
}
export function textoLlegada(p) {
  const n = numAvisosLlegada(p);
  if (!n) return "";
  const lugar =
    p.cliente?.tipo_entrega === "Recojo en punto"
      ? "en el punto de entrega"
      : "en el local";
  return `📍 Cliente ${lugar}${n > 1 ? ` · avisó ${n} veces` : ""}`;
}
// true si es el primer aviso o un aviso repetido
export function esAvisoLlegadaNuevo(anterior, data) {
  if (!data.cliente_en_local) return false;
  if (!anterior?.cliente_en_local) return true;
  if (
    (Number(data.avisos_llegada) || 0) > (Number(anterior.avisos_llegada) || 0)
  )
    return true;
  const t1 = data.cliente_en_local_en?.toMillis?.() || 0;
  const t0 = anterior.cliente_en_local_en?.toMillis?.() || 0;
  return t0 > 0 && t1 > t0;
}
export function buildCard(id, p) {
  const estado = ESTADOS.includes(p.estado) ? p.estado : "pendiente";
  const fecha = toDate(p.timestamp);
  const tsMs = fecha ? fecha.getTime() : null;
  const cliente = p.cliente || {};
  const productos = Array.isArray(p.productos) ? p.productos : [];
  const totalItems =
    p.total_items ?? productos.reduce((s, i) => s + (i.cantidad || 0), 0);
  const entregaIco = ICONOS_ENTREGA[cliente.tipo_entrega] || "📦";
  const esUrgente =
    estado === "pendiente" &&
    APP.autoRejectEnabled &&
    tsMs &&
    (Date.now() - tsMs) / 60000 >= APP.autoRejectMinutes * 0.7;

  const card = document.createElement("div");
  const extraPend = !!p.pago_extra?.voucher_url && !p.pago_extra?.voucher_visto;
  const voucherPendienteVer =
    !extraPend && !!p.pago?.voucher_url && !p.pago?.voucher_visto;
  const enLocalPend = !!p.cliente_en_local && !p.cliente_en_local_visto;
  card.className =
    "order-card" +
    (voucherPendienteVer ? " oc-pago-recibido" : "") +
    (extraPend ? " oc-pago-extra" : "") +
    (enLocalPend ? " oc-en-local" : "") +
    (deliveryBrillo.has(id) ? " oc-delivery-ok" : "");
  card.id = `order-${id}`;

  const hitArea = document.createElement("div");
  hitArea.className = "oc-hit";
  const esSeguidor = clientesSeguidoresCache.get(cliente.id_cliente) === true;
  hitArea.innerHTML = `
    <div class="oc-top">
      <span class="oc-id mono">#${id.slice(0, 6).toUpperCase()}</span>
      <span class="oc-time${esUrgente ? " urgent" : ""}" ${tsMs ? `data-ts="${tsMs}"` : ""}><span class="pulse"></span><span class="ts-label">${fecha ? timeAgo(fecha) : "—"}</span></span>
    </div>
    <div class="oc-name">${escapeHtml(cliente.nombre || "Cliente sin nombre")}${esSeguidor ? ` <span style="font-size:10px;font-weight:800;color:#7c5cff;background:rgba(124,92,255,.15);padding:2px 7px;border-radius:999px;">⭐ Seguidor</span>` : ""}</div>
    <div class="oc-entrega-line">${entregaIco} ${escapeHtml(cliente.tipo_entrega || "Sin especificar")}</div>
    ${cliente.whatsapp ? `<div style="font-size:11px;font-weight:700;color:#25d366;margin-top:2px;">📱 ${escapeHtml(cliente.whatsapp)}</div>` : ""}
    ${p.cliente_en_local ? `<div style="font-size:11px;font-weight:800;color:#ec4899;margin-top:2px;">${textoLlegada(p)}</div>` : ""}
           ${getPuntosPedido(id, p) > 0 ? `<div class="oc-puntos-line" style="font-size:11px;font-weight:700;color:#fbbf24;margin-top:2px;">🎁 +${getPuntosPedido(id, p)} pts al cliente</div>` : ""}
       ${Number(p.descuentoCupon) > 0 ? `<div class="oc-descuento-line" style="font-size:11px;font-weight:700;color:#4ade80;margin-top:2px;">🏷️ Descuento aplicado: -${fmtMoney(p.descuentoCupon)}</div>` : ""}
       ${canjeResumenCardHtml(p)}
      ${p.tiempo_estimado ? `<div style="font-size:11px;font-weight:700;color:#a78bfa;margin-top:2px;">⏱️ ${p.tiempo_estimado.min}–${p.tiempo_estimado.max} min</div>` : ""}
       <div class="oc-summary">
   <span class="oc-summary-left">${origenTagHtml(p)}${cuponTagHtml(p)}</span>
      <div class="oc-summary-right">
        <span class="oc-summary-total">${fmtMoney(p.total)}</span>
        <span class="oc-chevron">›</span>
      </div>
    </div>
  `;
  hitArea.addEventListener("click", () => openDetail(id));
  card.appendChild(hitArea);

  const actionsWrap = document.createElement("div");
  renderCardActions(actionsWrap, id, estado, p);
  bloquearAceptarDelivery(actionsWrap, estado, p);
  card.appendChild(actionsWrap);

  return card;
}

export function aplicarPagoExtra(container, estado, p) {
  const x = p.pago_extra;
  if (estado !== "en_pausa" || !x || x.estado === "confirmado") return;
  if (x.tipo === "devolucion") {
    container.insertAdjacentHTML(
      "afterbegin",
      `<div class="oc-puntos-aceptar" style="width:100%;">↩️ El nuevo total es menor: devuelve <strong>${fmtMoney(x.monto)}</strong> al cliente (pagó ${fmtMoney(x.ya_pagado)}). Luego reanuda el pedido.</div>`,
    );
    return;
  }
  const b = container.querySelector(
    '[data-action="en_proceso"],[data-action="listo"]',
  );
  if (b && !x.voucher_url) {
    b.disabled = true;
    b.textContent = "⏳ Esperando pago de la diferencia";
  }
  container.insertAdjacentHTML(
    "afterbegin",
    `<div class="oc-puntos-aceptar" style="width:100%;">💳 Diferencia a cobrar: <strong>${fmtMoney(x.monto)}</strong> ${
      x.voucher_url
        ? `· <a href="${escapeHtml(x.voucher_url)}" target="_blank" rel="noopener" style="color:#fcd34d;text-decoration:underline;">Ver comprobante</a>. Revísalo y reanuda.`
        : "· el cliente aún no sube el comprobante."
    }</div>`,
  );
}
function renderCardActions(container, id, estado, p) {
  container.innerHTML = "";

  if (estado === "pendiente") {
    const camp = esPedidoCampana(p);
    const destino = camp
      ? "listo"
      : requierePagoOnline(p)
        ? "pendiente_pago"
        : "en_proceso";
    const txt = camp
      ? "Aceptar →"
      : requierePagoOnline(p)
        ? "Aceptar y pedir pago →"
        : "Aceptar →";
    const puntosCalc = getPuntosPedido(id, p);
    const puntosNota =
      puntosCalc > 0
        ? `<div class="oc-puntos-aceptar" style="width:100%;">🎁 Al aceptar, el cliente ganará <strong>+${puntosCalc} puntos</strong></div>`
        : "";
    container.innerHTML = `
    ${puntosNota}
    <div class="oc-actions">
      <button class="oc-btn ghost danger" data-action="rechazado">✕ Rechazar</button>
      <button class="oc-btn ghost" data-action="_pausar">⏸️ Pausar</button>
      <button class="oc-btn primary v-violet" data-action="${destino}">${txt}</button>
    </div>`;
  } else if (estado === "pendiente_pago") {
    const tieneVoucher = !!p.pago?.voucher_url;
    container.innerHTML = `
    <div class="oc-final-tag" style="width:100%;background:rgba(251,191,36,.12);color:#fbbf24;">
      ${tieneVoucher ? "💸 Comprobante recibido, revísalo" : "⏳ Esperando comprobante del cliente"}
    </div>
    <div class="oc-actions" style="margin-top:8px;">
      <button class="oc-btn ghost danger" data-action="rechazado">✕ Rechazar</button>
      <button class="oc-btn ghost" data-action="_pausar">⏸️ Pausar</button>
<button class="oc-btn primary v-green" data-action="en_proceso">✅ Confirmar pago</button>    </div>`;
  } else if (estado === "en_proceso") {
    // ya NO hay botón de pausar
    container.innerHTML = `
    <div class="oc-actions">
      <button class="oc-btn ghost" data-action="${requierePagoOnline(p) ? "pendiente_pago" : "pendiente"}">← Atrás</button>
      <button class="oc-btn primary v-green" data-action="listo">Listo ✓</button>
    </div>`;
  } else if (estado === "listo") {
    container.innerHTML = `
    <div class="oc-final-tag" style="width:100%;background:rgba(45,212,191,.12);color:#2dd4bf;">🛎️ Listo${p.cliente_en_local ? " · " + textoLlegada(p) : ""}</div>
    <div class="oc-actions" style="margin-top:8px;">
      <button class="oc-btn ghost" data-action="${esPedidoCampana(p) ? "pendiente" : "en_proceso"}">← Atrás</button>
      <button class="oc-btn primary v-green" data-action="entregado">Entregado ✓</button>
    </div>`;
  } else if (estado === "en_pausa") {
    const r = p.respuesta_cliente;
    container.innerHTML = `
      <div class="oc-final-tag" style="width:100%;background:rgba(56,189,248,.12);color:#38bdf8;">⏸️ Pedido en pausa</div>
      ${
        r
          ? `<div style="width:100%;font-size:12.5px;color:#38bdf8;padding:6px 2px;">Cliente eligió: <strong>${escapeHtml(textoRespuestaCliente(r))}</strong>`
          : `<div style="width:100%;font-size:12px;color:var(--ink-faint);padding:6px 2px;">Esperando respuesta del cliente…</div>`
      }
      <button class="oc-btn ghost danger" style="width:100%; margin-bottom:10px; margin-top:10px;" data-action="rechazado">✕ Cancelar pedido</button>
      <button class="oc-btn primary v-violet" style="width:100%;" data-action="${esPedidoCampana(p) ? "listo" : "en_proceso"}">▶️ Reanudar pedido</button> `;
  } else if (estado === "entregado") {
    container.innerHTML = `
      <div class="oc-final-row">
        <div class="oc-final-tag">✅ Entregado</div>
        <span class="oc-undo" data-action="${esPedidoCampana(p) ? "listo" : "en_proceso"}">↺ Reabrir</span>
      </div>`;
  } else if (estado === "rechazado") {
    const auto = !!p.auto_rechazado;
    const canceladoCliente = !!p.cancelado_por_cliente;
    const tagTexto = canceladoCliente
      ? "🚫 Cancelado por el cliente"
      : auto
        ? "⏱️ Auto-rechazado"
        : "✕ Rechazado";
    container.innerHTML = `
      <div class="oc-final-row">
        <div class="oc-final-tag${auto ? " auto" : ""}">${tagTexto}</div>
        <span class="oc-undo" data-action="pendiente">↺ Reactivar</span>
      </div>`;
  }
  aplicarPagoExtra(container, estado, p);
  container.querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (btn.dataset.action === "_pausar") return abrirModalPausa(id, p);
      accionEstado(id, p, estado, btn.dataset.action, btn);
    });
  });
}
