import { mesasMap } from "../nucleo/datos.js";
import {
  escapeHtml,
  fmtMoney,
  opcionesDetalleLineas,
} from "../nucleo/utilidades.js";
import { esPedidoCampana } from "./estados-visibles.js";
import {
  categoriasCupon,
  cuponesDePedido,
  detalleCanjesPedido,
  getOrigen,
  getTipoCuponPedido,
  puntosGastadosPedido,
} from "./origen-cupones.js";

/* ══════════════ Tarjeta colapsada (vista de columna) ══════════════ */
export const ICONOS_ENTREGA = {
  Delivery: "🛵",
  "Recojo en local": "🏬",
  "Recojo en punto": "📍",
  "En mesa": "🍽️",
  "Campaña física": "📣", // 👈 NUEVO
};
export const ICONOS_PAGO = { "Yape / Plin": "📱", Efectivo: "💵" };

export function detalleCuponHtml(p) {
  const tipo = getTipoCuponPedido(p);
  if (!tipo) return "";
  const cups = cuponesDePedido(p);
  const total = Number(p.total) || 0;
  const subtotal = Number(p.subtotal) || 0;
  const descuento = Number(p.descuentoCupon) || 0;
  const deliv = Number(p.delivery?.costo) || 0;
  const canjes = detalleCanjesPedido(p);
  const puntosGastados = puntosGastadosPedido(p);
  const manual = cups.find((c) => c.tipo !== "producto") || null;
  const pagadoCanjes = canjes.reduce((s, x) => s + x.pagado, 0);
  const otros = (Array.isArray(p.productos) ? p.productos : []).filter(
    (it) => !it.esCanje,
  );
  const ahorroTotal =
    canjes.length && canjes.every((x) => x.ahorro != null)
      ? canjes.reduce((s, x) => s + x.ahorro, 0)
      : null;

  const map = {
    canje_puntos: {
      titulo: "🎁 Canje de puntos",
      bg: "rgba(251,191,36,.08)",
      bd: "rgba(251,191,36,.3)",
      col: "#fbbf24",
    },
    descuento_fidelizacion: {
      titulo: "⭐ Descuento por fidelización",
      bg: "rgba(124,92,255,.08)",
      bd: "rgba(124,92,255,.3)",
      col: "#a78bfa",
    },
    cupon_descuento: {
      titulo: "🎟️ Cupón de descuento",
      bg: "rgba(34,197,94,.08)",
      bd: "rgba(34,197,94,.3)",
      col: "#4ade80",
    },
  };
  const cfg = map[tipo];
  const fila = (l, v, estilo = "") =>
    `<div class="dm-cupon-row"${estilo ? ` style="${estilo}"` : ""}><span>${l}</span><span>${v}</span></div>`;
  const SEP =
    "border-top:1px dashed rgba(255,255,255,.14);padding-top:6px;margin-top:4px;";

  /* ── Un recuadro por producto canjeado ── */
  const bloquesCanje = canjes
    .map((x) => {
      const ops = opcionesDetalleLineas(x.it);
      const gratis = x.pagado <= 0.004;
      return `
      <div style="border:1px solid rgba(251,191,36,.3);background:rgba(251,191,36,.06);border-radius:12px;padding:10px 12px;margin-bottom:10px;">
        <div style="font-weight:800;font-size:13px;color:#fde68a;margin-bottom:4px;">👉 ENTREGAR: ${x.unidades}× ${escapeHtml(x.it.nombre)}</div>
        ${ops.map((o) => `<div class="dm-prod-cat" style="color:#a78bfa;">• ${escapeHtml(o)}</div>`).join("")}
        <div style="margin-top:6px;">
          ${fila("Beneficio canjeado", escapeHtml(x.beneficio))}
          ${x.normal != null ? fila("Precio normal", `<span style="text-decoration:line-through;color:var(--ink-faint);">${fmtMoney(x.normal)}</span>`) : ""}
          ${fila("Paga por este producto", gratis ? `<b style="color:#4ade80;">GRATIS</b>` : `<b>${fmtMoney(x.pagado)}</b>`)}
          ${x.ahorro != null && x.ahorro > 0.004 ? fila("Ahorro del cliente", `<b style="color:#4ade80;">-${fmtMoney(x.ahorro)}</b>`) : ""}
          ${x.puntos > 0 ? fila("Puntos descontados", `<b style="color:#fbbf24;">-${x.puntos} pts</b>`) : ""}
          ${x.codigos.length ? fila(x.codigos.length > 1 ? "Cupones" : "Cupón", `<span class="mono">${x.codigos.map((c) => escapeHtml(c)).join(", ")}</span>`) : ""}
        </div>
      </div>`;
    })
    .join("");

  /* ── Descuento manual (% / monto / envío gratis), si lo hay ── */
  let bloqueManual = "";
  if (manual) {
    const tipoTxt = manual.envioGratis
      ? "Envío gratis"
      : manual.tipoDescuentoManual === "porcentaje"
        ? `${manual.porcentajeManual || 0}% sobre el subtotal`
        : manual.tipoDescuentoManual === "monto"
          ? `Monto fijo de ${fmtMoney(manual.montoManual || 0)}`
          : "Descuento";
    bloqueManual = `
      <div style="margin-bottom:6px;">
        <div class="dm-prod-cat" style="font-weight:800;margin-bottom:4px;">${manual.origen === "fidelizacion" ? "⭐ Descuento canjeado con puntos" : "🎟️ Cupón del negocio"}</div>
        ${manual.codigo ? fila("Código de cupón", `<span class="mono">${escapeHtml(manual.codigo)}</span>`) : ""}
        ${fila("Tipo de descuento", tipoTxt)}
        ${Number(manual.compraMinima) > 0 ? fila("Compra mínima", fmtMoney(manual.compraMinima)) : ""}
        ${descuento > 0 ? fila("Descuento aplicado", `<b style="color:#4ade80;">-${fmtMoney(descuento)}</b>`) : ""}
      </div>`;
  }

  /* ── Resumen de dinero ── */
  const resumen = [];
  if (canjes.length && otros.length)
    resumen.push(
      fila(
        `Resto del pedido (${otros.length} producto${otros.length === 1 ? "" : "s"}, se cobra normal)`,
        fmtMoney(Math.max(0, subtotal - pagadoCanjes)),
      ),
    );
  resumen.push(fila("Subtotal", fmtMoney(subtotal)));
  if (descuento > 0)
    resumen.push(
      fila(
        "Descuento por cupón",
        `<span style="color:#4ade80;">-${fmtMoney(descuento)}</span>`,
      ),
    );
  if (deliv > 0) resumen.push(fila("Delivery", fmtMoney(deliv)));
  resumen.push(
    fila(`<b>Total a cobrar al cliente</b>`, `<b>${fmtMoney(total)}</b>`, SEP),
  );
  if (puntosGastados > 0)
    resumen.push(
      fila(
        "Puntos usados por el cliente",
        `<b style="color:#fbbf24;">-${puntosGastados} pts</b>`,
      ),
    );
  if (ahorroTotal != null && ahorroTotal > 0.004)
    resumen.push(
      fila(
        "Ahorro total del cliente",
        `<b style="color:#4ade80;">${fmtMoney(ahorroTotal)}</b>`,
      ),
    );

  const mixto =
    canjes.length && otros.length
      ? `<span style="font-weight:600;font-size:11px;color:var(--ink-dim);"> · pedido mixto</span>`
      : "";
  const aviso = canjes.length
    ? "⚠️ El cliente ya pagó este canje con puntos: entrega el producto tal como se indica arriba. Si rechazas el pedido, los puntos se le devuelven."
    : "⚠️ Verifica este descuento antes de aceptar el pedido, ya se aplicó automáticamente en el total.";

  return `
    <div class="dm-cupon-card" style="background:${cfg.bg};border:1px solid ${cfg.bd};">
      <p style="color:${cfg.col};font-weight:800;font-size:12.5px;margin-bottom:8px;">${cfg.titulo}${mixto}</p>
      ${bloquesCanje}
      ${bloqueManual}
      ${resumen.join("")}
      <p style="font-size:10.5px;color:var(--ink-faint);margin-top:8px;">${aviso}</p>
    </div>`;
}
export function canjeResumenCardHtml(p) {
  const canjes = detalleCanjesPedido(p);
  if (!canjes.length) return "";
  const pts = puntosGastadosPedido(p);
  const nombres = canjes.map((x) => `${x.unidades}× ${x.it.nombre}`).join(", ");
  return `<div class="oc-canje-line" style="font-size:11px;font-weight:700;color:#fbbf24;margin-top:2px;">🎁 Canje: ${escapeHtml(nombres)}${pts ? ` · −${pts} pts` : ""}</div>`;
}
// Precio de una línea en la lista de productos del detalle
export function precioLineaHtml(it) {
  const sub =
    Number(
      it.subtotal ?? Number(it.precio_unitario || 0) * Number(it.cantidad || 0),
    ) || 0;
  if (it.esCanje && sub <= 0.004)
    return `<span style="color:#4ade80;">GRATIS</span>`;
  return `S/ ${sub.toFixed(2)}`;
}
// Etiqueta bajo el nombre del producto canjeado
export function canjeLineaBadgeHtml(it) {
  if (!it.esCanje) return "";
  const codigos =
    Array.isArray(it.cuponCodigos) && it.cuponCodigos.length
      ? it.cuponCodigos
      : it.cuponCodigo
        ? [it.cuponCodigo]
        : [];
  return `<div style="font-size:10.5px;font-weight:800;color:#fbbf24;margin-top:2px;">🎁 Canjeado con puntos${codigos.length ? " · cupón " + codigos.map((c) => escapeHtml(c)).join(", ") : ""}</div>`;
}
export function cuponTagHtml(p) {
  const map = {
    canje_puntos: {
      ico: "🎁",
      label: "Canje de puntos",
      bg: "rgba(251,191,36,.15)",
      col: "#fbbf24",
    },
    descuento_fidelizacion: {
      ico: "⭐",
      label: "Descuento fidelización",
      bg: "rgba(124,92,255,.15)",
      col: "#a78bfa",
    },
    cupon_descuento: {
      ico: "🎟️",
      label: "Cupón de descuento",
      bg: "rgba(34,197,94,.15)",
      col: "#4ade80",
    },
  };
  return categoriasCupon(p)
    .map((t) => {
      const c = map[t];
      return `<span class="oc-cupon-tag" style="background:${c.bg};color:${c.col};">${c.ico} ${c.label}</span>`;
    })
    .join("");
}
export function origenTagHtml(p) {
  const origen = getOrigen(p);
  if (origen.tipo === "mesa") {
    const alias =
      origen.nombre ||
      mesasMap.get(origen.mesaId)?.nombre_alias ||
      `Mesa ${origen.numero}`;
    return `<span class="oc-origin-tag mesa">🍽️ ${escapeHtml(alias)}</span>`;
  }
  if (esPedidoCampana(p)) {
    return `<span class="oc-origin-tag" style="background:rgba(236,72,153,.15);color:#ec4899;">📣 Campaña</span>`;
  }
  return `<span class="oc-origin-tag">💬 WhatsApp</span>`;
}
