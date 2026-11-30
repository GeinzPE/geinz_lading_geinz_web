import { tiendaSubCol, tiendaSubDoc } from "../../../rutas/rutas.js";
import { renderMesaDetail } from "../dialogos/detalle-mesa.js";
import {
  bellRingFeedback,
  playMesaChime,
} from "../notificaciones/notificaciones.js";
import { gruposMap } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { showToast } from "../nucleo/utilidades.js";
import { renderMesaGrid } from "./grid.js";
import {
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════════ Franja de mesas (solo visible cuando el filtro de origen = "mesa") ══════════════
           Muestra TODAS las mesas registradas en /mesas, tengan o no pedidos ahora mismo.
           El punto verde indica que esa mesa tiene al menos un pedido pendiente o en proceso
           dentro del periodo de fecha actualmente cargado. */
/* ── Mozo intermediario / alertas de mesa ── */
export const llamadosMap = new Map();
let llamadosPrimero = true;
let llamadosIniciado = false;

export function pedidoEsperaMozo(ped) {
  return (
    APP.bizDataGlobal?.mesas_config?.mozoIntermediario === true &&
    ped?.estadoMozo !== "confirmado" &&
    !ped?.mozoConfirmo
  );
}
export function mesaEsperaMozo(m) {
  const g = m.grupoId ? gruposMap.get(m.grupoId) : null;
  const ped = g ? g.pedido : m.pedido;
  return !!ped && pedidoEsperaMozo(ped);
}
export function compPendienteDeMesa(m) {
  const g = m.grupoId ? gruposMap.get(m.grupoId) : null;
  const c = (g ? g.pedido : m.pedido)?.comprobante;
  return c && c.estado === "pendiente" ? c : null;
}
export function quitadoPendienteDeMesa(m) {
  const g = m.grupoId ? gruposMap.get(m.grupoId) : null;
  const n = (g ? g.pedido : m.pedido)?.novedad;
  return n?.quitados?.length && !n.visto ? n : null;
}
// cuenta > ayuda > comprobante > quitaron platos > esperando mozo > listo
export function alertaDeMesas(lista) {
  if (!lista.some((m) => ["ocupado", "pedido_pendiente"].includes(m.estado)))
    return "";
  const nums = new Set(lista.map((m) => Number(m.numero_mesa)));
  const ll = [...llamadosMap.values()].filter(
    (l) => l.estado === "pendiente" && nums.has(Number(l.mesaNumero)),
  );
  if (ll.some((l) => l.motivo === "cuenta")) return "cuenta";
  if (ll.some((l) => l.motivo === "ayuda")) return "ayuda";
  const cp = lista.map(compPendienteDeMesa).find(Boolean);
  if (cp) return "comp_" + (["ticket", "boleta", "factura"].includes(cp.tipo) ? cp.tipo : "ticket");
  if (lista.some(quitadoPendienteDeMesa)) return "quito";
  if (lista.some(mesaEsperaMozo)) return "mozo";
  if (
    lista.some(
      (m) =>
        (m.grupoId ? gruposMap.get(m.grupoId)?.pedido : m.pedido)?.estado ===
        "listo",
    )
  )
    return "listo";
  return "";
}
const AL_LABEL = {
  cuenta: "🧾 Pide la cuenta",
  ayuda: "🔔 Llama al mozo",
  mozo: "🧑‍🍳 Esperando al mozo",
  listo: "✅ Pedido listo",
  quito: "🗑️ Quitaron platos",
  comp_ticket: "🧾 Pide ticket",
  comp_boleta: "📄 Pide boleta",
  comp_factura: "🏢 Pide factura",
};
export function alertaBadgeHtml(al) {
  return al
    ? `<span class="mesa-alerta-badge ${al}">${AL_LABEL[al]}</span>`
    : "";
}
export async function atenderLlamadosMesa(nums) {
  const ls = [...llamadosMap.values()].filter((l) =>
    nums.includes(Number(l.mesaNumero)),
  );
  await Promise.all(
    ls.map((l) =>
      updateDoc(
        tiendaSubDoc(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "llamados_mesa",
          l.id,
        ),
        {
          estado: "atendido",
          atendidoPor: "Panel",
          atendidoEn: serverTimestamp(),
        },
      ),
    ),
  );
}
export function iniciarListenerLlamados() {
  if (!APP.tiendaId || llamadosIniciado) return;
  llamadosIniciado = true;
  onSnapshot(
    query(
      tiendaSubCol(APP.localidad, "tiendas", APP.tiendaId, "llamados_mesa"),
      where("estado", "==", "pendiente"),
    ),
    (snap) => {
      const nuevos = [];
      snap.docChanges().forEach((ch) => {
        if (ch.type === "removed") return llamadosMap.delete(ch.doc.id);
        const d = { id: ch.doc.id, ...ch.doc.data() };
        if (ch.type === "added" && !llamadosPrimero) nuevos.push(d);
        llamadosMap.set(ch.doc.id, d);
      });
      llamadosPrimero = false;
      if (APP.originFilter === "mesa") renderMesaGrid();
      if (APP.activeModalId && String(APP.activeModalId).startsWith("mesa:"))
        renderMesaDetail(Number(String(APP.activeModalId).split(":")[1]));
      if (nuevos.length) {
        playMesaChime();
        bellRingFeedback();
        showToast(
          nuevos
            .map(
              (l) =>
                `${l.motivo === "cuenta" ? "🧾" : "🔔"} ${l.mesaNombre || "Mesa " + l.mesaNumero}`,
            )
            .join(" · "),
        );
      }
    },
    (err) => console.warn("llamados_mesa:", err),
  );
}
