import { tiendaSubDoc } from "../../../rutas/rutas.js";
import { APP } from "../nucleo/estado.js";
import { CANJE_DA_PUNTOS } from "./origen-cupones.js";
import { renderBoard } from "./tablero.js";
import { getDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════════ Cálculo de puntos por pedido (respaldo) ══════════════
   Si el pedido no trae "puntos_ganados" guardado (ej. el bot de WhatsApp no lo
   calculó), se calcula aquí revisando la config real de cada producto en el
   catálogo (producto.puntos.activo / puntos.cantidad). Se cachea para no
   volver a consultar Firestore innecesariamente. */
const productoPuntosCache = new Map(); // "categoria::id" -> {activo, cantidad} | null
export const puntosPedidoCache = new Map(); // pedidoId -> number ya calculado
const puntosPedidoCalculando = new Set(); // evita fetches duplicados

async function obtenerPuntosProducto(categoria, id) {
  const key = `${categoria}::${id}`;
  if (productoPuntosCache.has(key)) return productoPuntosCache.get(key);
  try {
    const ref = tiendaSubDoc(
      APP.localidad,
      "tiendas",
      APP.tiendaId,
      "productos",
      categoria,
      categoria,
      id,
    );
    const snap = await getDoc(ref);
    const puntos = snap.exists() ? snap.data().puntos || null : null;
    productoPuntosCache.set(key, puntos);
    return puntos;
  } catch {
    productoPuntosCache.set(key, null);
    return null;
  }
}

async function calcularPuntosPedidoAsync(pedidoId, p) {
  if (puntosPedidoCalculando.has(pedidoId)) return;
  puntosPedidoCalculando.add(pedidoId);
  try {
    const productos = Array.isArray(p.productos) ? p.productos : [];
    let total = 0;
    for (const it of productos) {
      if (it.esCanje && !CANJE_DA_PUNTOS) continue;
      if (!it.id || !it.categoria) continue;
      const conf = await obtenerPuntosProducto(it.categoria, it.id);
      if (conf?.activo && Number(conf.cantidad) > 0) {
        total += Number(conf.cantidad) * (Number(it.cantidad) || 0);
      }
    }
    puntosPedidoCache.set(pedidoId, total);
    if (total > 0) renderBoard(); // repinta ya con los puntos listos
  } finally {
    puntosPedidoCalculando.delete(pedidoId);
  }
}

/* Puntos que da UN ítem específico del carrito, leyendo la caché ya poblada
   por calcularPuntosPedidoAsync(). Si el producto aún no se consultó,
   devuelve 0 (se repintará solo cuando la caché tenga el dato real). */
export function getPuntosItemDesdeCache(it) {
  if (it.esCanje && !CANJE_DA_PUNTOS) return 0;
  if (!it.id || !it.categoria) return 0;
  const conf = productoPuntosCache.get(`${it.categoria}::${it.id}`);
  if (conf?.activo && Number(conf.cantidad) > 0) {
    return Number(conf.cantidad) * (Number(it.cantidad) || 0);
  }
  return 0;
}
/* Devuelve los puntos a mostrar: usa el valor guardado en el pedido si existe;
   si no, dispara el cálculo (una sola vez) y mientras tanto devuelve lo que
   ya esté en caché (0 la primera vez, luego el valor real). */
export function getPuntosPedido(pedidoId, p) {
  const guardados = Number(p.puntos_ganados) || 0;
  if (guardados > 0) return guardados;
  if (puntosPedidoCache.has(pedidoId)) return puntosPedidoCache.get(pedidoId);
  calcularPuntosPedidoAsync(pedidoId, p);
  return 0;
}

/* Puntos que dan estos ítems según la config ACTUAL de cada producto en el
   catálogo (no se confía en ningún número que venga del cliente).
   items: [{ id, categoria, cantidad, esCanje }] */
export async function calcularPuntosItems(items) {
  let total = 0;
  for (const it of Array.isArray(items) ? items : []) {
    if (it.esCanje && !CANJE_DA_PUNTOS) continue;
    if (!it.id || !it.categoria) continue;
    const conf = await obtenerPuntosProducto(it.categoria, it.id);
    if (conf?.activo && Number(conf.cantidad) > 0) {
      total += Number(conf.cantidad) * (Number(it.cantidad) || 0);
    }
  }
  return total;
}
