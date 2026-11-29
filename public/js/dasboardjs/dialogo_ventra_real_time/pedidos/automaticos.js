import { db } from "../../../db/db.js";
import { tiendaSubDoc } from "../../../rutas/rutas.js";
import { getPedidosDeMesa } from "../mesas/grid.js";
import {
  bellRingFeedback,
  notificarAutoLiberacionReserva,
  notificarAutoRechazo,
} from "../notificaciones/notificaciones.js";
import { ESTADOS, gruposMap, mesasMap, pedidosMap } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import {
  autoRejectingIds,
  autoResReleasingIds,
} from "../nucleo/filtros-estado.js";
import { PLAN_PED } from "../nucleo/sesion.js";
import { showToast, toDate } from "../nucleo/utilidades.js";
import { playAutoRejectAlarm, playAutoResAlarm } from "../sonidos/alarmas.js";
import { cambiarEstado } from "./cambiar-estado.js";
import { getOrigen } from "./origen-cupones.js";
import { writeBatch } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════════ Chequeo periódico de auto-rechazo ══════════════
           El auto-rechazo por tiempo solo puede revisar pedidos "pendiente" que ya estén
           cargados en pedidosMap — es decir, dentro del rango de fecha actualmente
           suscrito. En la práctica esto siempre incluye "Hoy" cuando el operador tiene la
           pantalla abierta con el filtro por defecto, que es el caso que importa: un pedido
           recién llegado que nadie atiende. Si el operador navega a "semana pasada", el
           auto-rechazo simplemente no aplica sobre pedidos antiguos (ya no tiene sentido
           rechazar automáticamente algo de hace días).

           IMPORTANTE: pedidos "en_pausa" nunca se auto-rechazan (el filtro estado !== "pendiente"
           ya los excluye, ya que ESTADOS.includes(p.estado) los distingue de "pendiente"). */
export function chequearAutoRechazo() {
  if (
    !APP.autoRejectEnabled ||
    !PLAN_PED.autoOff ||
    APP.dateFilter.type !== "hoy"
  )
    return;
  const limiteMs = APP.autoRejectMinutes * 60000;
  const rechazadosAhora = [];

  pedidosMap.forEach((p, id) => {
    const estado = ESTADOS.includes(p.estado) ? p.estado : "pendiente";
    if (estado !== "pendiente") return; // esto ya excluye en_pausa, en_proceso, etc.
    if (getOrigen(p).tipo !== "whatsapp") return; // el auto-rechazo solo aplica a WhatsApp
    if (autoRejectingIds.has(id)) return;
    if (p.delivery_pendiente?.estado === "propuesto") return; // esperando al cliente
    const fecha = toDate(p.timestamp);
    if (!fecha) return;
    if (Date.now() - fecha.getTime() >= limiteMs) {
      autoRejectingIds.add(id);
      rechazadosAhora.push([id, p]);
    }
  });

  if (!rechazadosAhora.length) return;

  rechazadosAhora.forEach(([id, p]) => {
    cambiarEstado(id, "rechazado", null, { auto: true });
  });

  playAutoRejectAlarm();
  bellRingFeedback();
  rechazadosAhora.forEach(([, p]) => notificarAutoRechazo(p));
  const nombres = rechazadosAhora
    .map(([, p]) => p.cliente?.nombre || "Cliente")
    .join(", ");
  showToast(
    rechazadosAhora.length === 1
      ? `⏱️ Pedido de ${nombres} rechazado automáticamente (${APP.autoRejectMinutes} min sin confirmar)`
      : `⏱️ ${rechazadosAhora.length} pedidos rechazados automáticamente por tiempo`,
    true,
  );
}

/* ══════════════ Chequeo periódico de auto-liberación de reservas ══════════════
           Revisa tanto mesas individuales reservadas como grupos reservados. Si el tiempo
           reservado_en supera autoResMinutes sin que la mesa/grupo pase a "ocupada", se
           libera automáticamente en Firestore, suena una alarma y se avisa por toast. */
async function chequearReservasVencidas() {
  if (!APP.autoResEnabled || !PLAN_PED.autoReserva) return;
  const limiteMs = APP.autoResMinutes * 60000;
  const gruposVencidos = new Set();
  const mesasSueltasVencidas = [];
  const nombresVencidos = [];

  mesasMap.forEach((m, mesaDocId) => {
    if (m.estado !== "reservada") return;
    if (getPedidosDeMesa(m.numero_mesa).length > 0) return; // ya se ocupó, el snapshot lo resolverá

    if (m.grupoId) {
      if (gruposVencidos.has(m.grupoId) || autoResReleasingIds.has(m.grupoId))
        return;
      const grupo = gruposMap.get(m.grupoId);
      const fecha =
        toDate(grupo?.hora_reservada) ||
        toDate(grupo?.reservado_en) ||
        toDate(m.hora_reservada) ||
        toDate(m.reservado_en);
      if (!fecha) return;
      if (Date.now() - fecha.getTime() >= limiteMs) {
        gruposVencidos.add(m.grupoId);
        autoResReleasingIds.add(m.grupoId);
        nombresVencidos.push(m.nombre_alias || `Mesa ${m.numero_mesa}`);
      }
      return;
    }

    if (autoResReleasingIds.has(mesaDocId)) return;
    const fecha = toDate(m.reservado_en);
    if (!fecha) return;
    if (Date.now() - fecha.getTime() >= limiteMs) {
      autoResReleasingIds.add(mesaDocId);
      mesasSueltasVencidas.push([mesaDocId, m]);
      nombresVencidos.push(m.nombre_alias || `Mesa ${m.numero_mesa}`);
    }
  });

  if (!gruposVencidos.size && !mesasSueltasVencidas.length) return;

  try {
    const batch = writeBatch(db);
    mesasSueltasVencidas.forEach(([mesaDocId]) => {
      const mesaRef = tiendaSubDoc(
        APP.localidad,
        "tiendas",
        APP.tiendaId,
        "mesas",
        mesaDocId,
      );

      batch.set(
        mesaRef,
        { estado: "libre", reservado_en: null },
        { merge: true },
      );
    });
    gruposVencidos.forEach((grupoId) => {
      const grupo = gruposMap.get(grupoId);
      (
        grupo?.mesas ||
        [...mesasMap.entries()]
          .filter(([, m]) => m.grupoId === grupoId)
          .map(([id]) => ({ id }))
      ).forEach((m) => {
        const mesaRef = tiendaSubDoc(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "mesas",
          m.id,
        );
        batch.set(
          mesaRef,
          {
            estado: "libre",
            grupoId: null,
            grupo_color: null,
            reservado_en: null,
          },
          { merge: true },
        );
      });
      batch.set(
        tiendaSubDoc(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "grupos_mesas",
          grupoId,
        ),
        { estado: "cerrado" },
        { merge: true },
      );
    });
    await batch.commit();
  } catch (err) {
    console.error("Error liberando reservas vencidas:", err);
    mesasSueltasVencidas.forEach(([mesaDocId]) =>
      autoResReleasingIds.delete(mesaDocId),
    );
    gruposVencidos.forEach((grupoId) => autoResReleasingIds.delete(grupoId));
    return;
  }

  playAutoResAlarm();
  bellRingFeedback();
  const nombres = nombresVencidos.join(", ");
  notificarAutoLiberacionReserva(nombres);
  showToast(`🔔 Reserva vencida y quitada automáticamente: ${nombres}`, true);
}

export function iniciarAutomaticos() {
  setInterval(chequearAutoRechazo, 15000);
  setInterval(chequearReservasVencidas, 15000);
}
