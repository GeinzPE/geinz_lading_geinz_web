import { tiendaSubCol } from "../../../rutas/rutas.js";
import { renderMesaDetail } from "../dialogos/detalle-mesa.js";
import {
  bellRingFeedback,
  playMesaChime,
} from "../notificaciones/notificaciones.js";
import { gruposMap } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { pintarBadgesOrigen } from "../ui/badges-origen.js";
import { showToast } from "../nucleo/utilidades.js";
import { pedidoEsperaMozo } from "./alertas.js";
import { renderMesaGrid } from "./grid.js";
import { onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

let gruposListenerIniciado = false;
let primerGruposDash = true;
const grupoFirmaDash = new Map();
const grupoCompFirmas = new Map();
export function iniciarListenerGrupos() {
  if (!APP.tiendaId || gruposListenerIniciado) return;
  gruposListenerIniciado = true;
  const gruposRef = tiendaSubCol(
    APP.localidad,
    "tiendas",
    APP.tiendaId,
    "grupos_mesas",
  );
  onSnapshot(
    gruposRef,
    (snap) => {
        const nuevos = [];
      const compNuevos = [];
      gruposMap.clear();
      snap.forEach((d) => {
        const g = { id: d.id, ...d.data() };
        gruposMap.set(d.id, g);
        const p = g.pedido;
        const cmp = p?.comprobante;
        if (
          cmp?.estado === "pendiente" &&
          ["activo", "pedido_pendiente"].includes(g.estado)
        ) {
          const fc = cmp.ts || 1;
          if (!primerGruposDash && grupoCompFirmas.get(d.id) !== fc)
            compNuevos.push({ g, cmp });
          grupoCompFirmas.set(d.id, fc);
        } else grupoCompFirmas.delete(d.id);
        if (p && ["activo", "pedido_pendiente"].includes(g.estado)) {
          const f = `${p.total_items || 0}|${p.total || 0}|${p.estadoMozo || ""}`;
          if (
            !primerGruposDash &&
            grupoFirmaDash.get(d.id) !== f &&
            !pedidoEsperaMozo(p)
          )
            nuevos.push(g);
          grupoFirmaDash.set(d.id, f);
        }
      });
         primerGruposDash = false;
      pintarBadgesOrigen();
      if (compNuevos.length) {
        playMesaChime();
        bellRingFeedback();
        showToast(
          compNuevos
            .map(
              ({ g, cmp }) =>
                `🧾 ${(g.mesas || []).map((m) => m.nombre).join(" + ")} pide ${cmp.tipo || "ticket"}`,
            )
            .join(" · "),
        );
      }
      if (APP.originFilter === "mesa") renderMesaGrid();
      if (APP.activeModalId && String(APP.activeModalId).startsWith("mesa:")) {
        renderMesaDetail(Number(String(APP.activeModalId).split(":")[1]));
      }
      if (nuevos.length) {
        playMesaChime();
        bellRingFeedback();
        showToast(
          "🍽️ Pedido nuevo en " +
            nuevos
              .map((g) => (g.mesas || []).map((m) => m.nombre).join(" + "))
              .join(", "),
        );
      }
    },
    (err) => console.warn("No se pudieron cargar los grupos de mesas:", err),
  );
}
