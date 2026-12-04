import { tiendaSubCol } from "../../../rutas/rutas.js";
import { waMostrar } from "../dialogos/escaner-pedidos.js";
import {
  actualizarBadgeWhatsapp,
  bellRingFeedback,
  notificarPedidoCanceladoPorCliente,
  notificarPedidoNuevo,
  notificarRespuestaCliente,
} from "../notificaciones/notificaciones.js";
import { ESTADOS, pedidosMap } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { autoRejectingIds } from "../nucleo/filtros-estado.js";
import { hideLoader } from "../nucleo/loader.js";
import { fmtMoney, showToast } from "../nucleo/utilidades.js";
import {
  detenerSoundLoopParaPedido,
  playCanceladoPorClienteAlarm,
  playChime,
  playClienteCanceloPedidoAlarm,
  playRespuestaClienteAlarm,
  playSoundOnce,
} from "../sonidos/alarmas.js";
import {
  SND_CLIENTE_EN_LOCAL,
  playDeliveryAceptadoAlarm,
  playPagoExtraAlarm,
  voucherNotificados,
} from "../sonidos/sonidos.js";
import { chequearAutoRechazo } from "./automaticos.js";
import { precargarSeguidores } from "./cambiar-estado.js";
import { deliveryBrillo } from "./delivery-por-fijar.js";
import { getDateFilterRange } from "./filtro-fechas.js";
import { getOrigen } from "./origen-cupones.js";
import { renderBoard } from "./tablero.js";
import { esAvisoLlegadaNuevo, numAvisosLlegada } from "./tarjeta.js";
import {
  Timestamp,
  onSnapshot,
  orderBy,
  query,
  where,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════════ Listener en vivo de pedidos (acotado por fecha en el servidor) ══════════════
           CLAVE PARA ESCALABILIDAD: la query incluye where("timestamp", ">=", from) y
           where("timestamp", "<=", to) según el filtro de fecha activo. Así, sin importar
           si la colección "pedidos" acumula 500 o 50,000 documentos históricos, Firestore
           solo transmite (y cobra) los que caen dentro del periodo visible en pantalla.
           Cada vez que el usuario cambia el filtro de fecha, cerramos la suscripción
           anterior (unsubscribe) y abrimos una nueva con el rango correspondiente. */
let unsubscribePedidos = null;

// Venta anulada desde el historial: no pertenece a pedidos en vivo. Si no se
// filtra, su estado "anulado" (que no está en ESTADOS) se leería como
// "pendiente" y dispararía la alerta de pedido nuevo.
const esAnulado = (d) =>
  d?.anulada === true || String(d?.estado || "").toLowerCase() === "anulado";

export function suscribirPedidos() {
  if (!APP.tiendaId) return;

  if (typeof unsubscribePedidos === "function") {
    unsubscribePedidos();
    unsubscribePedidos = null;
  }

  const [from, to] = getDateFilterRange();
  const pedidosRef = tiendaSubCol(
    APP.localidad,
    "tiendas",
    APP.tiendaId,
    "pedidos",
  );
  const q = query(
    pedidosRef,
    where("timestamp", ">=", Timestamp.fromDate(from)),
    where("timestamp", "<=", Timestamp.fromDate(to)),
    orderBy("timestamp", "desc"),
  );

  unsubscribePedidos = onSnapshot(
    q,
    (snap) => {
      // Primera carga de este rango: solo llenamos el mapa, sin disparar
      // notificaciones de pedidos "nuevos" (evita spam de sonido al cambiar de fecha).
      if (APP.isFirstSnapshot) {
        pedidosMap.clear();
        snap.forEach((d) => {
          const data = d.data();
          if (!esAnulado(data)) pedidosMap.set(d.id, data);
        });
        APP.isFirstSnapshot = false;
        renderBoard();
        if (APP.waPendienteId) {
          const pid = APP.waPendienteId;
          APP.waPendienteId = null;
          if (pedidosMap.has(pid)) waMostrar(pid);
        }
        hideLoader();
        chequearAutoRechazo();
        precargarSeguidores();
        return;
      }
      const nuevosPendientes = [];
      const respuestasClienteNuevas = []; // cliente respondió y sigue en pausa
      const canceladosPorClienteEnPausa = []; // canceló estando en pausa
      const canceladosPorClientePendiente = []; // canceló estando pendiente (sin pasar por pausa)
      const pagosRecibidosNuevos = [];
      const pagosExtraNuevos = [];
      const enLocalNuevos = [];
      const deliveryAceptados = [];
      snap.docChanges().forEach((change) => {
        const id = change.doc.id;
        const data = change.doc.data();

        // Anulada (o ya anulada): sin sonidos ni avisos, y fuera del tablero
        if (esAnulado(data)) {
          pedidosMap.delete(id);
          autoRejectingIds.delete(id);
          detenerSoundLoopParaPedido(id);
          return;
        }

        const estadoNuevo = ESTADOS.includes(data.estado)
          ? data.estado
          : "pendiente";

        if (change.type === "added") {
          if (
            estadoNuevo === "pendiente" &&
            getOrigen(data).tipo === "whatsapp"
          )
            nuevosPendientes.push({ id, data });
        } else if (change.type === "modified") {
          const anterior = pedidosMap.get(id);
          const estadoAnterior = anterior
            ? ESTADOS.includes(anterior.estado)
              ? anterior.estado
              : "pendiente"
            : null;

          // El pedido dejó de estar "pendiente" (lo aceptó/pausó/rechazó el negocio,
          // o lo canceló el cliente desde su seguimiento) → se corta su alarma ya mismo
          if (estadoAnterior === "pendiente" && estadoNuevo !== "pendiente") {
            detenerSoundLoopParaPedido(id);
          }

          // El cliente respondió (reemplazo / sin producto) mientras el pedido sigue en pausa
          // El cliente respondió (reemplazo / sin producto) mientras el pedido sigue en pausa
          const respAnterior = anterior?.respuesta_cliente;
          const respNueva = data.respuesta_cliente;
          if (
            estadoNuevo === "en_pausa" &&
            respNueva &&
            !respAnterior &&
            respNueva.accion !== "cancelado"
          ) {
            respuestasClienteNuevas.push({ id, data });
          }

          // El cliente canceló su propio pedido desde el seguimiento
          // El cliente canceló su propio pedido desde el seguimiento.
          // Si venía de "en_pausa" suena una alarma; si canceló estando
          // pendiente (sin llegar a pausa), suena una alarma distinta.
          if (
            estadoNuevo === "rechazado" &&
            data.cancelado_por_cliente === true &&
            estadoAnterior !== "rechazado"
          ) {
            if (estadoAnterior === "en_pausa") {
              canceladosPorClienteEnPausa.push({ id, data });
            } else {
              canceladosPorClientePendiente.push({ id, data });
            }
          }
          if (
            estadoNuevo === "pendiente" &&
            estadoAnterior !== "pendiente" &&
            getOrigen(data).tipo === "whatsapp"
          )
            nuevosPendientes.push({ id, data });
          const voucherAnterior = anterior?.pago?.voucher_url;
          const voucherNuevo = data.pago?.voucher_url;
          if (
            voucherNuevo &&
            !voucherAnterior &&
            !voucherNotificados.has(id) &&
            data.pago?.voucher_por !== "Negocio"
          ) {
            voucherNotificados.add(id);
            pagosRecibidosNuevos.push({ id, data });
          }
          if (
            data.pago_extra?.voucher_url &&
            !anterior?.pago_extra?.voucher_url &&
            !voucherNotificados.has(id + "_x")
          ) {
            voucherNotificados.add(id + "_x");
            pagosExtraNuevos.push({ id, data });
          }
          if (esAvisoLlegadaNuevo(anterior, data))
            enLocalNuevos.push({ id, data });
          if (
            anterior?.delivery_pendiente?.estado === "propuesto" &&
            data.delivery_pendiente?.estado === "aceptado"
          ) {
            deliveryBrillo.add(id);
            deliveryAceptados.push({ id, data });
          }
        }

        if (change.type === "removed") {
          pedidosMap.delete(id);
          autoRejectingIds.delete(id);
          detenerSoundLoopParaPedido(id);
        } else pedidosMap.set(id, data);
      });

      precargarSeguidores();
      renderBoard();
      if (nuevosPendientes.length) {
        nuevosPendientes.forEach(({ id, data }) => playChime(id, data));
        bellRingFeedback();
        nuevosPendientes.forEach(({ data }) => notificarPedidoNuevo(data));
        const nombres = nuevosPendientes
          .map(({ data }) => data.cliente?.nombre || "Cliente")
          .join(", ");
        showToast(
          nuevosPendientes.length === 1
            ? `🛎️ Nuevo pedido de ${nombres}`
            : `🛎️ ${nuevosPendientes.length} pedidos nuevos`,
        );

        if (nuevosPendientes.length && APP.originFilter === "mesa") {
          APP.whatsappUnseen += nuevosPendientes.length;
          actualizarBadgeWhatsapp();
        }
        // 👇 nuevo: avisa al panel padre para el punto rojo del sidebar
        window.parent.postMessage(
          { type: "NUEVO_PEDIDO_VIVO" },
          window.location.origin,
        );
      }
      if (respuestasClienteNuevas.length) {
        playRespuestaClienteAlarm();
        bellRingFeedback();
        respuestasClienteNuevas.forEach(({ data }) =>
          notificarRespuestaCliente(data),
        );
        const nombresResp = respuestasClienteNuevas
          .map(({ data }) => data.cliente?.nombre || "Cliente")
          .join(", ");
        showToast(
          respuestasClienteNuevas.length === 1
            ? `💬 ${nombresResp} respondió su pedido en pausa`
            : `💬 ${respuestasClienteNuevas.length} clientes respondieron sus pedidos en pausa`,
        );
      }
      if (pagosRecibidosNuevos.length) {
        playDeliveryAceptadoAlarm();
        bellRingFeedback();
        const nombres = pagosRecibidosNuevos
          .map(({ data }) => data.cliente?.nombre || "Cliente")
          .join(", ");
        showToast(
          pagosRecibidosNuevos.length === 1
            ? `💸 ${nombres} envió su comprobante de pago`
            : `💸 ${pagosRecibidosNuevos.length} clientes enviaron su comprobante de pago`,
        );
      }
      if (pagosExtraNuevos.length) {
        playPagoExtraAlarm();
        bellRingFeedback();
        showToast(
          pagosExtraNuevos
            .map(
              ({ data }) =>
                `💸 ${data.cliente?.nombre || "Cliente"} envió el comprobante de la diferencia (${fmtMoney(data.pago_extra?.monto)})`,
            )
            .join(" · "),
        );
      }
      if (deliveryAceptados.length) {
        playDeliveryAceptadoAlarm();
        bellRingFeedback();
        showToast(
          deliveryAceptados
            .map(
              ({ data }) =>
                `✅ ${data.cliente?.nombre || "Cliente"} aceptó el delivery (${fmtMoney(data.delivery_pendiente?.costo)})`,
            )
            .join(" · "),
        );
      }
      if (enLocalNuevos.length) {
        playSoundOnce(SND_CLIENTE_EN_LOCAL); // suena en cada aviso, también en los repetidos
        bellRingFeedback();
        showToast(
          enLocalNuevos
            .map(({ data }) => {
              const n = numAvisosLlegada(data);
              return `📍 ${data.cliente?.nombre || "Cliente"} ya llegó${n > 1 ? ` (aviso #${n})` : ""}`;
            })
            .join(" · "),
        );
      }
      if (canceladosPorClienteEnPausa.length) {
        playCanceladoPorClienteAlarm();
        bellRingFeedback();
        canceladosPorClienteEnPausa.forEach(({ data }) =>
          notificarPedidoCanceladoPorCliente(data),
        );
        const nombresCancel = canceladosPorClienteEnPausa
          .map(({ data }) => data.cliente?.nombre || "Cliente")
          .join(", ");
        showToast(
          canceladosPorClienteEnPausa.length === 1
            ? `🚫 ${nombresCancel} canceló su pedido`
            : `🚫 ${canceladosPorClienteEnPausa.length} clientes cancelaron su pedido`,
          true,
        );
      }

      if (canceladosPorClientePendiente.length) {
        playClienteCanceloPedidoAlarm();
        bellRingFeedback();
        canceladosPorClientePendiente.forEach(({ data }) =>
          notificarPedidoCanceladoPorCliente(data),
        );
        const nombresCancelPend = canceladosPorClientePendiente
          .map(({ data }) => data.cliente?.nombre || "Cliente")
          .join(", ");
        showToast(
          canceladosPorClientePendiente.length === 1
            ? `🚫 ${nombresCancelPend} canceló su pedido`
            : `🚫 ${canceladosPorClientePendiente.length} clientes cancelaron su pedido`,
          true,
        );
      }
      hideLoader();
    },
    (err) => {
      console.error("Error escuchando pedidos:", err);
      showToast("⚠️ Conexión interrumpida, reintentando…", true);
      hideLoader();
    },
  );
}
