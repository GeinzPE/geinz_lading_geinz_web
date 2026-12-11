import { db } from "../../../db/db.js";
import { tiendaSubDoc } from "../../../rutas/rutas.js";
import { APP } from "../nucleo/estado.js";
import { entradasDeOpcion } from "../nucleo/utilidades.js";
import { runTransaction } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { escribirEnTx, filasPorDiferencia } from "../../../sesion/libro_stock.js";

/* ══════════════ Descuento y devolución de stock de un pedido ══════════════
   TODO el pedido se mueve en UNA sola transacción, junto con la marca del pedido
   (stock_descontado / stock_devuelto) y las filas del libro de stock. Por eso:
   - Si dos dispositivos intentan descontar el mismo pedido, solo el primero lo hace.
   - Si algo falla a la mitad, no queda nada a medias ni el pedido marcado sin haber descontado.
   - Cada movimiento queda en el libro de stock (quién, cuándo, de cuánto a cuánto).
   - Si el producto tiene stock = null (sin control), no se toca.
   Si el pedido pasa a rechazado/cancelado DESPUÉS de haber descontado, el stock se devuelve
   (una sola vez). Si se reactiva, se vuelve a descontar. */

/**
 * opts.pedidoRef : documento del pedido (activa la marca atómica y evita dobles movimientos).
 * opts.lanzar    : si es true, un error se propaga (para que el llamador no marque nada).
 *                  Por defecto se registra en consola y se devuelve [] (como antes).
 * opts.motivo    : texto para el libro cuando se devuelve.
 */
async function moverStockPedido(pedido, signo, opts = {}) {
  const productos = Array.isArray(pedido.productos) ? pedido.productos : [];
  const agotados = [];
  const ctx = { localidad: APP.localidad, tiendaId: APP.tiendaId };
  const pedidoId = opts.pedidoRef?.id || pedido.id || pedido.pedidoId || pedido.codigo || null;

  const lineas = productos.filter(
    (it) => it.id && it.categoria && !it.esPromo && (Number(it.cantidad) || 0) > 0,
  );
  const refs = new Map();
  lineas.forEach((it) => {
    const k = `${it.categoria}/${it.id}`;
    if (!refs.has(k))
      refs.set(
        k,
        tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "productos", it.categoria, it.categoria, it.id),
      );
  });

  try {
    await runTransaction(db, async (tx) => {
      agotados.length = 0; // por si la transacción se reintenta

      // 1) Lecturas (todas antes de escribir)
      if (opts.pedidoRef) {
        const sp = await tx.get(opts.pedidoRef);
        const pd = sp.exists() ? sp.data() : {};
        if (signo < 0 && pd.stock_descontado === true && pd.stock_devuelto !== true) return; // ya se descontó
        if (signo > 0 && (pd.stock_descontado !== true || pd.stock_devuelto === true)) return; // nada que devolver
      }
      const docs = new Map();
      for (const [k, ref] of refs) {
        const s = await tx.get(ref);
        if (!s.exists()) continue;
        const antes = s.data();
        const ahora = {
          ...antes,
          condiciones: Array.isArray(antes.condiciones)
            ? antes.condiciones.map((c) => ({ ...c, opciones: (c.opciones || []).map((o) => ({ ...o })) }))
            : antes.condiciones,
        };
        docs.set(k, { ref, antes, ahora, tocoCond: false });
      }

      // 2) Cálculo (en memoria; varias líneas del mismo producto se acumulan)
      for (const it of lineas) {
        const d = docs.get(`${it.categoria}/${it.id}`);
        if (!d) continue;
        const cantidad = Number(it.cantidad) || 0;
        let agotadoItem = null;

        const seleccion = it.opciones || null;
        if (
          seleccion &&
          typeof seleccion === "object" &&
          Array.isArray(d.ahora.condiciones) &&
          d.ahora.condiciones.length
        ) {
          d.ahora.condiciones.forEach((cond) => {
            const elegidas = entradasDeOpcion(seleccion[cond.nombre]);
            if (!elegidas.length) return;
            (cond.opciones || []).forEach((op) => {
              const hit = elegidas.find(([n]) => n === op.nombre);
              if (!hit || typeof op.stock !== "number") return;
              const mov = hit[1] * cantidad;
              d.tocoCond = true;
              if (signo < 0) {
                const nuevo = Math.max(0, op.stock - mov);
                if (nuevo <= 0 && op.stock > 0 && !agotadoItem)
                  agotadoItem = { nombre: `${d.ahora.nombre || it.nombre} (${op.nombre})`, tipo: "variante" };
                op.stock = nuevo;
                if (nuevo <= 0) op.activo = false;
              } else {
                const nuevo = op.stock + mov;
                if (op.stock <= 0 && nuevo > 0) op.activo = true;
                op.stock = nuevo;
              }
            });
          });
        }

        if (typeof d.ahora.stock === "number") {
          if (signo < 0) {
            const nuevo = Math.max(0, d.ahora.stock - cantidad);
            if (d.ahora.autoDesactivar && nuevo <= 0) d.ahora.disponible = false;
            if (nuevo <= 0 && d.ahora.stock > 0 && !agotadoItem)
              agotadoItem = { nombre: d.ahora.nombre || it.nombre, tipo: "producto" };
            d.ahora.stock = nuevo;
          } else {
            const nuevo = d.ahora.stock + cantidad;
            if (d.ahora.stock <= 0 && d.ahora.autoDesactivar && nuevo > 0) d.ahora.disponible = true;
            d.ahora.stock = nuevo;
          }
        }
        if (agotadoItem) agotados.push(agotadoItem);
      }

      // 3) Escrituras: productos, marca del pedido y libro de stock
      for (const [k, d] of docs) {
        const cambios = {};
        if (typeof d.antes.stock === "number") cambios.stock = d.ahora.stock;
        if (d.tocoCond) cambios.condiciones = d.ahora.condiciones;
        if (d.ahora.disponible !== d.antes.disponible) cambios.disponible = d.ahora.disponible;
        if (!Object.keys(cambios).length) continue;
        tx.update(d.ref, cambios);
        const categoriaId = k.split("/")[0];
        const productoId = k.split("/").slice(1).join("/");
        escribirEnTx(
          tx,
          ctx,
          filasPorDiferencia(ctx, d.antes, d.ahora, {
            tipo: signo < 0 ? "venta" : "anulacion",
            productoId,
            categoriaId,
            producto: d.ahora.nombre,
            ref: pedidoId,
            motivo:
              signo < 0
                ? "Pedido (se descuenta al aceptar o entregar)"
                : opts.motivo || "Pedido rechazado o anulado: vuelve al stock",
          }),
        );
      }
      if (opts.pedidoRef)
        tx.update(
          opts.pedidoRef,
          signo < 0 ? { stock_descontado: true, stock_devuelto: false } : { stock_devuelto: true },
        );
    });
  } catch (err) {
    console.error(`No se pudo ${signo < 0 ? "descontar" : "devolver"} el stock del pedido:`, err);
    if (opts.lanzar) throw err;
    return [];
  }
  return signo < 0 ? agotados : [];
}

export const descontarStockPedido = (pedido, opts) => moverStockPedido(pedido, -1, opts);
export const devolverStockPedido = (pedido, opts) => moverStockPedido(pedido, 1, opts);
