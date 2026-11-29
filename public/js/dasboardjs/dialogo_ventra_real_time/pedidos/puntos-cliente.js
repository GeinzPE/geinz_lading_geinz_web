import { db } from "../../../db/db.js";
import {
  clienteCuponDoc,
  clienteDoc,
  tiendaSubCol,
  tiendaSubDoc,
} from "../../../rutas/rutas.js";
import { APP } from "../nucleo/estado.js";
import { showToast } from "../nucleo/utilidades.js";
import { cuponesDePedido } from "./origen-cupones.js";
import {
  addDoc,
  doc,
  increment,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════════ Acreditar puntos al cliente en el doc de la TIENDA ══════════════
   Ruta: Tiendas/.../tiendas/{tiendaId}/clientes/{uid}
   - Si el doc no existe, crea fecha_inicio (primera vez que compra en esta tienda).
   - "puntos" se acumula con increment (atómico, no se pisa entre pedidos simultáneos).
   - "ultimo_consumo" se actualiza siempre.
   - Guarda además un historial de compras en clientes/{uid}/historial para que la
     tienda vea qué compró cada cliente y quién invierte más. */
export async function devolverPuntosCuponSiAplica(pedidoId, pedido) {
  if (!pedido || pedido.puntos_cupon_devueltos) return;
  const uid = pedido.cliente?.id_cliente;
  const cups = cuponesDePedido(pedido).filter(
    (c) => c.origen === "fidelizacion" && c.codigo,
  );
  const puntos = cups.reduce((s, c) => s + (Number(c.costoPuntos) || 0), 0);
  if (!uid || puntos <= 0) return;

  try {
    const batch = writeBatch(db);
    batch.update(clienteDoc(APP.localidad, APP.tiendaId, uid), {
      puntos: increment(puntos),
    });
    cups.forEach((c) => {
      batch.set(
        clienteCuponDoc(APP.localidad, APP.tiendaId, uid, c.codigo),
        {
          estado: "cancelado",
          canceladoEn: serverTimestamp(),
          devueltoPorPedido: pedidoId,
        },
        { merge: true },
      );
    });
    const histRef = doc(
      tiendaSubCol(
        APP.localidad,
        "tiendas",
        APP.tiendaId,
        "clientes",
        uid,
        "historial",
      ),
    );
    batch.set(histRef, {
      tipo: "devolucion",
      fecha: serverTimestamp(),
      puntos,
      concepto: `Pedido rechazado #${pedidoId.slice(0, 6).toUpperCase()} · puntos devueltos`,
      pedidoId,
      codigosCupon: cups.map((c) => c.codigo),
    });
    batch.update(
      tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "pedidos", pedidoId),
      { puntos_cupon_devueltos: true },
    );
    await batch.commit();
    showToast(`↩️ Se devolvieron ${puntos} puntos al cliente`);
  } catch (err) {
    console.error("No se pudieron devolver los puntos del cupón:", err);
    showToast("⚠️ No se pudieron devolver los puntos, revisa el pedido", true);
  }
}

export async function acreditarPuntosCliente(
  uid,
  tiendaId,
  puntosGanados,
  pedidoId,
  pedidoActual,
) {
  const clienteRef = tiendaSubDoc(
    APP.localidad,
    "tiendas",
    tiendaId,
    "clientes",
    uid,
  );

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(clienteRef);
      const updates = {
        id: uid,
        id_usuario: uid,
        puntos: increment(puntosGanados),
        ultimo_consumo: serverTimestamp(),
      };
      if (!snap.exists()) updates.fecha_inicio = serverTimestamp();
      tx.set(clienteRef, updates, { merge: true });
    });

    const historialRef = tiendaSubCol(
      APP.localidad,
      "tiendas",
      tiendaId,
      "clientes",
      uid,
      "historial",
    );
    await addDoc(historialRef, {
      tipo: "ganado",
      pedidoId,
      fecha: serverTimestamp(),
      total: Number(pedidoActual.total) || 0,
      puntos_ganados: puntosGanados,
      tipo_entrega: pedidoActual.cliente?.tipo_entrega || null,
      productos: (pedidoActual.productos || []).map((it) => ({
        id: it.id || null,
        nombre: it.nombre || "",
        categoria: it.categoria || null,
        cantidad: it.cantidad || 0,
        precio_unitario: Number(it.precio_unitario) || 0,
        subtotal: Number(it.subtotal) || 0,
      })),
    });

    return true;
  } catch (err) {
    console.error(
      "No se pudieron acreditar los puntos al cliente (doc tienda):",
      err,
    );
    return false;
  }
}
