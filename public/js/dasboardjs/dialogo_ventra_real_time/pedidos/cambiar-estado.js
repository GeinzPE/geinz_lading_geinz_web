import { data_user_logeado, tiendaSubDoc } from "../../../rutas/rutas.js";
import { closeDetail } from "../dialogos/detalle-pedido.js";
import { bellRingFeedback } from "../notificaciones/notificaciones.js";
import { clientesSeguidoresCache, pedidosMap } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { autoRejectingIds } from "../nucleo/filtros-estado.js";
import { URL_NOTIFICAR_CLIENTE, datosVendedor } from "../nucleo/sesion.js";
import { showToast } from "../nucleo/utilidades.js";
import { detenerSoundLoopParaPedido } from "../sonidos/alarmas.js";
import {
  notificarStockAgotado,
  playStockAgotadoAlarm,
} from "../sonidos/sonidos.js";
import {
  acreditarPuntosCliente,
  devolverPuntosCuponSiAplica,
} from "./puntos-cliente.js";
import { puntosPedidoCache } from "./puntos.js";
import { descontarStockPedido, devolverStockPedido } from "./stock.js";
import { renderBoard } from "./tablero.js";
import {
  getDoc,
  increment,
  serverTimestamp,
  updateDoc,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════════ Notifica al cliente que su pedido cambió de estado ══════════════
           Llama a la cloud function que ya tienes, mandando el id del cliente,
           un mensaje según el nuevo estado, y el logo del negocio como imagen. */
function labelEstadoParaCliente(estado) {
  return (
    {
      pendiente: "Tu pedido está pendiente de confirmación",
      en_proceso: "¡Tu pedido está en preparación!",
      en_pausa: "Tu pedido está en pausa, revisa los detalles",
      entregado: "¡Tu pedido fue entregado! Gracias por tu compra",
      rechazado: "Tu pedido fue rechazado",
      pendiente_pago:
        "¡Tu pedido fue aceptado! Sube tu comprobante de pago para que lo preparemos",
      listo: "¡Tu pedido está listo! Puedes recogerlo en el local",
    }[estado] || "El estado de tu pedido cambió"
  );
}

async function notificarCambioEstadoAlCliente(pedido, nuevoEstado) {
  if (!URL_NOTIFICAR_CLIENTE) return; // aún no configurada la URL
  const idUser = pedido?.cliente?.id_cliente;
  if (!idUser) return; // pedido sin cliente registrado (ej. venta directa), no se notifica

  try {
    await fetch(URL_NOTIFICAR_CLIENTE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id_user: idUser,
        title: APP.bizNombreGlobal || "Geinz",
        body: labelEstadoParaCliente(nuevoEstado),
        logo: APP.bizLogoUrl || "",
        id_tienda: APP.tiendaId || "",
        tipo_notificacion: "logo",
        prioridad: "high",
      }),
    });
  } catch (err) {
    console.warn("No se pudo notificar el cambio de estado al cliente:", err);
  }
}
/* ══════════════ Cambiar estado en Firestore ══════════════ */
export async function cambiarEstado(pedidoId, nuevoEstado, btnEl, opts = {}) {
  if (btnEl) btnEl.disabled = true;
  detenerSoundLoopParaPedido(pedidoId);
  try {
    const ref = tiendaSubDoc(
      APP.localidad,
      "tiendas",
      APP.tiendaId,
      "pedidos",
      pedidoId,
    );

    const payload = { estado: nuevoEstado, actualizado: serverTimestamp() };
    if (nuevoEstado !== "rechazado") payload.auto_rechazado = false;
    if (nuevoEstado !== "rechazado") payload.cancelado_por_cliente = false;
    if (opts.auto) payload.auto_rechazado = true;
    if (nuevoEstado === "entregado") Object.assign(payload, datosVendedor());
    if (nuevoEstado === "en_proceso" && "tiempoEstimadoMin" in opts) {
      payload.tiempo_estimado_min = opts.tiempoEstimadoMin;
      payload.tiempo_estimado_desde = serverTimestamp();
    }
    if (nuevoEstado === "pendiente_pago")
      payload.pago_solicitado_en = serverTimestamp();
    if (opts.tiempo) {
      const esDel =
        pedidosMap.get(pedidoId)?.cliente?.tipo_entrega === "Delivery";
      payload.tiempo_estimado = {
        min: opts.tiempo.min,
        max: opts.tiempo.max,
        tipo: esDel ? "delivery" : "recojo",
      };
    }
    if (nuevoEstado === "en_proceso")
      payload.tiempo_estimado_desde = serverTimestamp();
    const peExtra = pedidosMap.get(pedidoId);
    if (
      peExtra?.pago_extra &&
      (peExtra.pago_extra.voucher_url ||
        peExtra.pago_extra.tipo === "devolucion") &&
      peExtra.pago_extra.estado !== "confirmado" &&
      ["en_proceso", "listo"].includes(nuevoEstado)
    ) {
      payload["pago_extra.estado"] = "confirmado";
      payload["pago.monto_pagado"] = Number(peExtra.total) || 0;
    }
    // ═══ 1) Actualiza el estado YA MISMO, sin esperar nada más ═══
    await updateDoc(ref, payload);
    if (!opts.auto) showToast(`Pedido movido a ${labelEstado(nuevoEstado)}`);
    if (!opts.auto && APP.activeModalId === pedidoId) closeDetail();
    const pedidoParaNotificar = pedidosMap.get(pedidoId);
    if (pedidoParaNotificar) {
      notificarCambioEstadoAlCliente(pedidoParaNotificar, nuevoEstado);
    }

    // ═══ 2) Descuento de stock y puntos: EN SEGUNDO PLANO, ya no bloquean la UI ═══
    // ═══ 2) Descuento de stock: se dispara la PRIMERA vez que el pedido
    //        pasa a "en_proceso" (aceptado) o a "entregado" — lo que ocurra
    //        primero. El flag stock_descontado evita que se descuente 2 veces. ═══
    if (nuevoEstado === "en_proceso" || nuevoEstado === "entregado") {
      const pedidoActual = pedidosMap.get(pedidoId);
      // Se descuenta si aún no se descontó, o si se había devuelto (pedido reactivado).
      // La marca se escribe DENTRO de la misma transacción: no hay doble descuento ni marca sin descuento.
      if (pedidoActual && (!pedidoActual.stock_descontado || pedidoActual.stock_devuelto)) {
        descontarStockPedido({ ...pedidoActual, id: pedidoActual.id ?? pedidoId }, { pedidoRef: ref, lanzar: true })
          .then((agotados) => {
            if (agotados && agotados.length) {
              playStockAgotadoAlarm();
              bellRingFeedback();
              const nombres = agotados.map((a) => a.nombre).join(", ");
              showToast(`📦 Sin stock: ${nombres}`, true);
              notificarStockAgotado(nombres);
            }
          })
          .catch((err) => console.error("Error descontando stock:", err));
      }
    }

    // ═══ 3) Puntos de fidelización: solo cuando el pedido realmente se
    //        entrega, no solo al aceptarlo. ═══
    if (nuevoEstado === "entregado") {
      const pedidoActual = pedidosMap.get(pedidoId);
      if (pedidoActual && !pedidoActual.puntos_acreditados) {
        const uid = pedidoActual.cliente?.id_cliente;
        const puntosGanados =
          Number(pedidoActual.puntos_ganados) ||
          puntosPedidoCache.get(pedidoId) ||
          0;
        if (uid && puntosGanados > 0) {
          (async () => {
            try {
              await updateDoc(data_user_logeado(uid), {
                [`puntos.${APP.tiendaId}`]: increment(puntosGanados),
              });
              await acreditarPuntosCliente(
                uid,
                APP.tiendaId,
                puntosGanados,
                pedidoId,
                pedidoActual,
              );
              await updateDoc(ref, { puntos_acreditados: true });
            } catch (err) {
              console.error("No se pudieron acreditar los puntos:", err);
            }
          })();
        }
      }
    }
    if (nuevoEstado === "rechazado" || nuevoEstado === "cancelado") {
      const pedidoActual = pedidosMap.get(pedidoId);
      // Si ya se había descontado stock, vuelve al almacén (una sola vez) y queda en el libro de stock
      if (pedidoActual && pedidoActual.stock_descontado && !pedidoActual.stock_devuelto) {
        devolverStockPedido(
          { ...pedidoActual, id: pedidoActual.id ?? pedidoId },
          { pedidoRef: ref, lanzar: true, motivo: `Pedido ${nuevoEstado}: vuelve al stock` },
        ).catch((err) => console.error("Error devolviendo stock:", err));
      }
    }
    if (nuevoEstado === "rechazado") {
      const pedidoActual = pedidosMap.get(pedidoId);
      if (pedidoActual) devolverPuntosCuponSiAplica(pedidoId, pedidoActual);
    }
  } catch (err) {
    console.error("Error actualizando pedido:", err);
    showToast("❌ No se pudo actualizar el pedido", true);
    if (btnEl) btnEl.disabled = false;
    if (opts.auto) autoRejectingIds.delete(pedidoId);
  }
}
async function verificarSeguidor(uid) {
  if (!uid) return false;
  if (clientesSeguidoresCache.has(uid)) return clientesSeguidoresCache.get(uid);
  try {
    const snap = await getDoc(data_user_logeado(uid));
    const existe = snap.exists();
    clientesSeguidoresCache.set(uid, existe);
    return existe;
  } catch (err) {
    console.error("Error verificando seguidor:", err);
    return false;
  }
}

export async function precargarSeguidores() {
  const pendientes = [];
  pedidosMap.forEach((p) => {
    const uid = p.cliente?.id_cliente;
    if (uid && !clientesSeguidoresCache.has(uid)) pendientes.push(uid);
  });
  const unicos = [...new Set(pendientes)];
  if (!unicos.length) return;
  await Promise.all(unicos.map((uid) => verificarSeguidor(uid)));
  renderBoard(); // repinta ya con el badge de seguidor listo
}

export function labelEstado(e) {
  return (
    {
      pendiente: "Pendiente",
      en_proceso: "En proceso",
      en_pausa: "En pausa",
      entregado: "Entregado",
      rechazado: "Rechazado",
      pendiente_pago: "Pendiente de pago",
      listo: "Listo",
    }[e] || e
  );
}
