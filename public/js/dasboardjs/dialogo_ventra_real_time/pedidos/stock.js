import { db } from "../../../db/db.js";
import { tiendaSubDoc } from "../../../rutas/rutas.js";
import { APP } from "../nucleo/estado.js";
import { entradasDeOpcion } from "../nucleo/utilidades.js";
import { runTransaction } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════════ Descuento de stock al entregar un pedido ══════════════
   Se descuenta SOLO la primera vez que el pedido llega a "entregado".
   - Si el producto tiene stock = null (sin control de stock), no se toca.
   - Si el pedido se rechaza, se reabre o se reactiva, NO se restaura el stock:
     el descuento es definitivo.
   - Usa runTransaction para que sea seguro aunque lleguen varios pedidos a la vez. */
export async function descontarStockPedido(pedido) {
  const productos = Array.isArray(pedido.productos) ? pedido.productos : [];
  const agotados = [];

  for (const it of productos) {
    if (!it.id || !it.categoria) continue;
    const cantidad = Number(it.cantidad) || 0;
    if (cantidad <= 0) continue;
    if (it.esPromo) continue; // las promos no tienen doc de stock
    const prodRef = tiendaSubDoc(
      APP.localidad,
      "tiendas",
      APP.tiendaId,
      "productos",
      it.categoria,
      it.categoria,
      it.id,
    );

    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(prodRef);
        if (!snap.exists()) return;
        const data = snap.data();
        const updates = {};
        let agotadoDeEsteItem = null; // ← solo UNA notificación por línea de pedido

        // 1) Variante específica (si el pedido trae opciones elegidas)
        // 1) Variantes (soporta texto, varias opciones y opciones con cantidad)
        const seleccion = it.opciones || null;
        if (
          seleccion &&
          typeof seleccion === "object" &&
          Array.isArray(data.condiciones) &&
          data.condiciones.length
        ) {
          updates.condiciones = data.condiciones.map((cond) => {
            const elegidas = entradasDeOpcion(seleccion[cond.nombre]);
            if (!elegidas.length) return cond;
            return {
              ...cond,
              opciones: (cond.opciones || []).map((op) => {
                const hit = elegidas.find(([n]) => n === op.nombre);
                if (!hit || typeof op.stock !== "number") return op;
                const nuevoStockOp = Math.max(0, op.stock - hit[1] * cantidad);
                if (nuevoStockOp <= 0 && op.stock > 0 && !agotadoDeEsteItem) {
                  agotadoDeEsteItem = {
                    nombre: `${data.nombre || it.nombre} (${op.nombre})`,
                    tipo: "variante",
                  };
                }
                return {
                  ...op,
                  stock: nuevoStockOp,
                  activo: nuevoStockOp > 0 ? op.activo : false,
                };
              }),
            };
          });
        }

        // 2) Stock general del producto (solo notifica si la variante no lo hizo ya)
        if (typeof data.stock === "number") {
          const nuevoStock = Math.max(0, data.stock - cantidad);
          updates.stock = nuevoStock;
          if (data.autoDesactivar && nuevoStock <= 0)
            updates.disponible = false;
          if (nuevoStock <= 0 && data.stock > 0 && !agotadoDeEsteItem) {
            agotadoDeEsteItem = {
              nombre: data.nombre || it.nombre,
              tipo: "producto",
            };
          }
        }

        if (agotadoDeEsteItem) agotados.push(agotadoDeEsteItem);
        if (Object.keys(updates).length) tx.update(prodRef, updates);
      });
    } catch (err) {
      console.error(
        `No se pudo descontar stock de "${it.nombre || it.id}":`,
        err,
      );
    }
  }
  return agotados;
}
