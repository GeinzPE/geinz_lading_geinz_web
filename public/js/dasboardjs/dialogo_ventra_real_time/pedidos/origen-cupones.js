import { fmtMoney } from "../nucleo/utilidades.js";

/* ══════════════ Origen del pedido: WhatsApp o Mesa ══════════════
           Cada pedido trae su propio campo "mesa" (map) cuando viene de una
           mesa física: { id: "mesa_2", nombre: "Mesa 2", numero: 2 }. Si ese
           campo no existe (o no tiene número), el pedido es de WhatsApp.
           Ya no dependemos del ID del documento para saber el origen. */
export const CANJE_DA_PUNTOS = false;

// Todos los cupones del pedido (el servidor manda p.cupones; antes solo p.cupon)
export function cuponesDePedido(p) {
  const arr =
    Array.isArray(p?.cupones) && p.cupones.length
      ? p.cupones
      : p?.cupon
        ? [p.cupon]
        : [];
  return arr.filter(Boolean);
}
function lineasCanje(p) {
  return (Array.isArray(p?.productos) ? p.productos : []).filter(
    (it) => it.esCanje === true,
  );
}
// Un pedido puede tener varias cosas a la vez (canje + descuento + cupón)
export function categoriasCupon(p) {
  const cups = cuponesDePedido(p);
  const out = [];
  if (
    cups.some((c) => c.origen === "fidelizacion" && c.tipo === "producto") ||
    (!cups.length && lineasCanje(p).length)
  )
    out.push("canje_puntos");
  if (cups.some((c) => c.origen === "fidelizacion" && c.tipo !== "producto"))
    out.push("descuento_fidelizacion");
  if (cups.some((c) => c.origen !== "fidelizacion"))
    out.push("cupon_descuento");
  return out;
}
export function getTipoCuponPedido(p) {
  return categoriasCupon(p)[0] || null; // canje > descuento fidelización > cupón
}

function textoBeneficioCupon(c) {
  const d = c?.descuento || {};
  switch (c?.tipoBeneficio) {
    case "monto":
      return `Descuento de ${fmtMoney(d.monto)} en el producto`;
    case "porcentaje":
      return `${Number(d.porcentaje) || 0}% de descuento en el producto`;
    case "cantidad":
      return `Lleva ${d.compraUnidades ?? "?"} · paga ${d.pagaUnidades ?? "?"}`;
    default:
      return "Producto GRATIS con puntos";
  }
}

// Un bloque por producto canjeado, con todo lo que el negocio necesita saber
export function detalleCanjesPedido(p) {
  const porCodigo = new Map(cuponesDePedido(p).map((c) => [c.codigo, c]));
  return lineasCanje(p).map((it) => {
    const codigos =
      Array.isArray(it.cuponCodigos) && it.cuponCodigos.length
        ? it.cuponCodigos
        : it.cuponCodigo
          ? [it.cuponCodigo]
          : [];
    const cs = codigos.map((c) => porCodigo.get(c)).filter(Boolean);
    const pagado = Number(it.subtotal) || 0;
    const normal =
      cs.length && cs.every((c) => c.precioOriginal != null)
        ? cs.reduce(
            (s, c) =>
              s +
              Number(c.precioOriginal) *
                (c.tipoBeneficio === "cantidad"
                  ? Number(c.descuento?.compraUnidades) || 1
                  : 1),
            0,
          )
        : null;
    return {
      it,
      codigos,
      unidades: Number(it.cantidad) || 0,
      pagado,
      normal,
      ahorro: normal != null ? Math.max(0, normal - pagado) : null,
      puntos: cs
        .filter((c) => c.origen === "fidelizacion")
        .reduce((s, c) => s + (Number(c.costoPuntos) || 0), 0),
      beneficio: cs[0] ? textoBeneficioCupon(cs[0]) : "Canje con cupón",
    };
  });
}
export function puntosGastadosPedido(p) {
  return cuponesDePedido(p)
    .filter((c) => c.origen === "fidelizacion")
    .reduce((s, c) => s + (Number(c.costoPuntos) || 0), 0);
}
export function getOrigen(p) {
  const mesa = p && p.mesa;
  if (mesa && mesa.numero != null) {
    return {
      tipo: "mesa",
      numero: Number(mesa.numero),
      nombre: mesa.nombre || null,
      mesaId: mesa.id || null,
    };
  }
  // Pedidos de mesa guardados en el histórico (formato plano: mesaId / mesaNumero)
  if (p && p.mesaId && p.mesaNumero != null) {
    return {
      tipo: "mesa",
      numero: Number(p.mesaNumero),
      nombre: p.mesaNombre || null,
      mesaId: p.mesaId,
    };
  }
  if (Array.isArray(p?.mesas) && p.mesas.length) {
    return {
      tipo: "mesa",
      numero: Number(p.mesas[0].numero),
      nombre: p.mesas.map((m) => m.nombre).join(" + "),
      mesaId: p.mesas[0].id,
    };
  }
  return { tipo: "whatsapp", numero: null, nombre: null, mesaId: null };
}
