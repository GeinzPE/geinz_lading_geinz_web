import { tiendaSubCol } from "../../../rutas/rutas.js";
import { renderMesaDetail } from "../dialogos/detalle-mesa.js";
import {
  bellRingFeedback,
  notificarPedidoMesa,
  playMesaChime,
} from "../notificaciones/notificaciones.js";
import { gruposMap, mesasMap } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { showToast } from "../nucleo/utilidades.js";
import {
  detenerSoundLoopParaReserva,
  encolarAlarmaReserva,
} from "../sonidos/alarmas.js";
import { mesasNuevas, pintarBadgesOrigen } from "../ui/badges-origen.js";
import { pedidoEsperaMozo } from "./alertas.js";
import { renderMesaGrid } from "./grid.js";
import {
  onSnapshot,
  orderBy,
  query,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════════ Listener de mesas (independiente del de pedidos) ══════════════
           /Tiendas/{localidad}/{localidad}/{tiendaId}/mesas/{mesa_N}
           Este listener alimenta la franja de mesas y el badge de cada tarjeta/detalle;
           no toca ni depende del listener de "pedidos". Se suscribe una sola vez. */
let mesasListenerIniciado = false;
let mesasFirstSnapshot = true;
const compFirmas = new Map();
const mesaPedidoSignatures = new Map();// mesaDocId -> firma del último pedido ya notificado

function firmaPedidoMesa(pedido) {
  return `${pedido?.total_items || 0}|${pedido?.total || 0}|${pedido?.estadoMozo || ""}|${pedido?.novedad?.ts || 0}`;
}

export function iniciarListenerMesas() {
  if (!APP.tiendaId || mesasListenerIniciado) return;
  mesasListenerIniciado = true;
  const mesasRef = tiendaSubCol(
    APP.localidad,
    "tiendas",
    APP.tiendaId,
    "mesas",
  );
  const q = query(mesasRef, orderBy("numero_mesa"));
  onSnapshot(
    q,
    (snap) => {
      const nuevosPedidosMesa = [];
      const compNuevos = [];      const reservasNuevasKeys = new Set();
      const reservasNuevasParaAlertar = [];

      snap.forEach((d) => {
        const estadoAnterior = mesasMap.get(d.id)?.estado;
        const data = d.data();
        mesasMap.set(d.id, data);
        const cmp = data.pedido?.comprobante;
        if (cmp?.estado === "pendiente") {
          const f = cmp.ts || 1;
          if (!mesasFirstSnapshot && compFirmas.get(d.id) !== f)
            compNuevos.push({ data, cmp });
          compFirmas.set(d.id, f);
        } else compFirmas.delete(d.id);

        if (
          data.estado === "reserva_pendiente" &&
          estadoAnterior !== "reserva_pendiente" &&
          !mesasFirstSnapshot
        ) {
          const key = data.grupoId || d.id;
          if (!reservasNuevasKeys.has(key)) {
            reservasNuevasKeys.add(key);
            reservasNuevasParaAlertar.push({ mesaId: d.id, data, key });
          }
        }
        if (
          estadoAnterior === "reserva_pendiente" &&
          data.estado !== "reserva_pendiente"
        ) {
          const numerosParar = data.grupoId
            ? (gruposMap.get(data.grupoId)?.mesas || []).map((m) => m.numero)
            : [data.numero_mesa];
          detenerSoundLoopParaReserva(numerosParar.filter(Boolean));
        }

        if (
          (data.estado === "ocupado" || data.estado === "pedido_pendiente") &&
          data.pedido
        ) {
          const firma = firmaPedidoMesa(data.pedido);
          const firmaAnterior = mesaPedidoSignatures.get(d.id);
          if (
            !mesasFirstSnapshot &&
            firma !== firmaAnterior &&
            !pedidoEsperaMozo(data.pedido)
          ) {
            nuevosPedidosMesa.push({ mesaId: d.id, data });
            if (APP.originFilter !== "mesa") mesasNuevas.add(d.id);
          }
          mesaPedidoSignatures.set(d.id, firma);
        } else if (!data.pedido) {
          mesaPedidoSignatures.delete(d.id);
        }
      });
      mesasFirstSnapshot = false;
      if (compNuevos.length) {
        bellRingFeedback();
        playMesaChime();
        showToast(
          compNuevos
            .map(
              ({ data, cmp }) =>
                `🧾 ${data.mesaNombre || data.nombre_alias || "Mesa " + (data.numero_mesa ?? "")} pide ${cmp.tipo || "ticket"}`,
            )
            .join(" · "),
        );
      }

      // Globito de "Mesas" en las pestañas de arriba
      pintarBadgesOrigen();

      if (APP.originFilter === "mesa") renderMesaGrid();
      if (APP.activeModalId && String(APP.activeModalId).startsWith("mesa:")) {
        renderMesaDetail(Number(String(APP.activeModalId).split(":")[1]));
      }

      if (nuevosPedidosMesa.length) {
        bellRingFeedback();
        nuevosPedidosMesa.forEach(({ data }) => {
          const numero = data.mesaNumero ?? data.pedido?.mesa?.numero ?? null;
          playMesaChime();
          const nombreMesa = data.mesaNombre || `Mesa ${numero ?? ""}`;
          notificarPedidoMesa(nombreMesa, data.pedido);
        });
        showToast(
          nuevosPedidosMesa
            .map(({ data }) => {
              const nm =
                data.mesaNombre ||
                data.nombre_alias ||
                `Mesa ${data.numero_mesa ?? ""}`;
              const nov = data.pedido?.novedad;
              if (nov?.quitados?.length)
                return `🗑️ ${nm}: quitaron ${nov.quitados.map((i) => `${i.cantidad} ${i.nombre}`).join(", ")} (${nov.por}, ${nov.hora})`;
              return nov?.items?.length
                ? `🍽️ ${nm}: ${nov.items.map((i) => `+${i.cantidad} ${i.nombre}`).join(", ")} (${nov.por}, ${nov.hora})`
                : `🍽️ Pedido nuevo en ${nm}`;
            })
            .join(" · "),
        );
        window.parent.postMessage(
          { type: "NUEVO_PEDIDO_VIVO" },
          window.location.origin,
        );
      }

      if (reservasNuevasParaAlertar.length) {
        bellRingFeedback();
        reservasNuevasParaAlertar.forEach(({ data }) => {
          const numeros = data.grupoId
            ? (gruposMap.get(data.grupoId)?.mesas || [])
                .map((m) => m.numero)
                .filter(Boolean)
            : [data.numero_mesa];
          encolarAlarmaReserva(numeros.length ? numeros : [data.numero_mesa]);
        });
        const nombresRes = reservasNuevasParaAlertar
          .map(({ data }) => data.reserva?.nombre || "Cliente")
          .join(", ");
        showToast(
          reservasNuevasParaAlertar.length === 1
            ? `🔔 Nueva solicitud de reserva de ${nombresRes}`
            : `🔔 Nuevas solicitudes de reserva: ${nombresRes}`,
        );
      }
    },
    (err) => console.warn("No se pudieron cargar las mesas:", err),
  );
}