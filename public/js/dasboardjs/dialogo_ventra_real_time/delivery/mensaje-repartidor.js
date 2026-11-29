import { calcularPrecioDelivery } from "../controles/tarifa-delivery.js";
import { dlvCfgLeer } from "../dialogos/gestion-repartidores.js";
import { APP } from "../nucleo/estado.js";
import { fmtMoney, opcionesDetalleLineas } from "../nucleo/utilidades.js";
import { codigoCortoPedido } from "../pedidos/buscador.js";
import { calcularDistanciaKm } from "./mapa.js";

/* ── Mensaje de WhatsApp para el delivery ── */
function dlvCostoDeliveryTexto(p, ejemplo) {
  if (ejemplo) return "S/ 5.00";
  if (p.delivery?.costo != null)
    return p.delivery.gratis
      ? "Gratis (promo)"
      : fmtMoney(p.delivery.costo) +
          (p.delivery.zona ? ` (${p.delivery.zona})` : "");
  if (p.cupon?.envioGratis === true) return "Gratis (promo)";
  const ub = p.cliente?.ubicacion;
  if (
    !ub ||
    typeof ub.lat !== "number" ||
    APP.bizLat == null ||
    APP.bizLng == null
  )
    return null;
  const precio = calcularPrecioDelivery(
    calcularDistanciaKm(APP.bizLat, APP.bizLng, ub.lat, ub.lng),
  );
  return precio === null ? null : fmtMoney(precio);
}

export function dlvMensaje(id, p, cfg = dlvCfgLeer(), ejemplo = false) {
  const c = p.cliente || {};
  const ub = c.ubicacion;
  const tieneUb =
    ub && typeof ub.lat === "number" && typeof ub.lng === "number";
  const L = [];

  if (cfg.intro) L.push(cfg.intro, "");

  if (cfg.codigo) L.push(`🛵 *Pedido #${codigoCortoPedido(id)}*`);
  if (cfg.cliente) L.push(`👤 Cliente: ${c.nombre || "—"}`);

  if (cfg.celular) {
    const tel = String(c.whatsapp || "").replace(/\D/g, "");
    if (tel) L.push(`📱 Cel: +${tel}`);
  }
  if (cfg.direccion && c.direccion)
    L.push(`📍 Dirección / Ref: ${c.direccion}`);

  if (cfg.pin && tieneUb)
    L.push(`📌 Ubicación: https://www.google.com/maps?q=${ub.lat},${ub.lng}`);

  if (cfg.ruta && tieneUb) {
    const origin =
      APP.bizLat != null && APP.bizLng != null
        ? `&origin=${APP.bizLat},${APP.bizLng}`
        : "";
    L.push(
      `🗺️ Ruta: https://www.google.com/maps/dir/?api=1${origin}&destination=${ub.lat},${ub.lng}&travelmode=driving`,
    );
  }

  if (cfg.productos) {
    const prods = Array.isArray(p.productos) ? p.productos : [];
    if (prods.length) {
      L.push("", "🛍️ *Productos:*");
      prods.forEach((it) => {
        const ops = opcionesDetalleLineas(it).join(" · ");
        L.push(`• ${it.cantidad}x ${it.nombre}${ops ? ` (${ops})` : ""}`);
      });
    }
  }

  if (cfg.total) L.push(`💰 Total del pedido: ${fmtMoney(p.total)}`);

  if (cfg.costoDelivery) {
    const costo = dlvCostoDeliveryTexto(p, ejemplo);
    if (costo) L.push(`🛵 Costo de delivery: ${costo}`);
  }

  if (cfg.pago) {
    const pago = p.pago || {};
    if (pago.metodo) {
      let t = `💳 Pago: ${pago.metodo}`;
      if (pago.metodo === "Efectivo" && pago.vuelto)
        t += ` (paga con S/ ${pago.vuelto})`;
      L.push(t);
    }
  }

  if (cfg.nota && p.nota) L.push(`📝 Nota: ${p.nota}`);

  return L.join("\n").trim();
}
