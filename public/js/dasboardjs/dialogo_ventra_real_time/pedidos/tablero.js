import { renderMesaDetail } from "../dialogos/detalle-mesa.js";
import { closeDetail, renderDetail } from "../dialogos/detalle-pedido.js";
import { renderMesaGrid } from "../mesas/grid.js";
import {
  ESTADOS,
  limiteCol,
  mesasMap,
  pedidosMap,
  prevMoney,
} from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { autoRejectingIds, mesaFilter } from "../nucleo/filtros-estado.js";
import { animateMoney, fmtMoney, toDate } from "../nucleo/utilidades.js";
import { reaplicarBusqueda } from "./buscador.js";
import { aplicarEstadosVisibles } from "./estados-visibles.js";
import { labelDateFilter } from "./filtro-fechas.js";
import { buildCard } from "./tarjeta.js";
import { pedidoVisible } from "./visibilidad-pedido.js";

/* ══════════════ Render del tablero completo ══════════════ */
const LIMITE_COL = 30;

let rafBoard = 0;

/* Agrupa varios snapshots seguidos en un solo repintado por frame */
export function renderBoard() {
  if (rafBoard) return;
  rafBoard = requestAnimationFrame(() => {
    rafBoard = 0;
    renderBoardAhora();
  });
}

function renderBoardAhora() {
  const grupos = {
    pendiente: [],
    pendiente_pago: [],
    en_proceso: [],
    listo: [],
    en_pausa: [],
    entregado: [],
    rechazado: [],
  };
  if (APP.originFilter === "mesa") {
    renderMesaGrid();
    document.getElementById("mesaEmptyBanner").style.display = "none";
    if (APP.activeModalId && String(APP.activeModalId).startsWith("mesa:")) {
      renderMesaDetail(Number(String(APP.activeModalId).split(":")[1]));
    } else if (APP.activeModalId) {
      if (pedidosMap.has(APP.activeModalId)) renderDetail(APP.activeModalId);
      else closeDetail();
    }
    // Si había un pedido resaltado por la búsqueda, lo volvemos a marcar en las
    // tarjetas recién creadas — SIN volver a hacer scroll, para no pelearle
    // el scroll al usuario en cada snapshot de Firestore.

    return;
  }

  [...pedidosMap.entries()]
    .filter(([id, p]) => pedidoVisible(id, p)) // ← aplica solo origen + mesa (la fecha ya viene filtrada de Firestore)
    .sort(
      (a, b) =>
        (toDate(b[1].timestamp)?.getTime() || 0) -
        (toDate(a[1].timestamp)?.getTime() || 0),
    )
    .forEach(([id, p]) => {
      const estado = ESTADOS.includes(p.estado) ? p.estado : "pendiente";
      grupos[estado].push([id, p]);
      // Si un pedido ya no está pendiente (o ya no existe como tal), liberamos su marca de "procesando auto-rechazo"
      if (estado !== "pendiente") autoRejectingIds.delete(id);
    });

  const totalVisible = ESTADOS.reduce((s, e) => s + grupos[e].length, 0);
  aplicarEstadosVisibles(grupos);
  ESTADOS.forEach((estado) => {
    const body = document.getElementById(`col-${estado}`);
    if (!body) return; // por si el HTML todavía no tiene la columna de en_pausa
    const items = grupos[estado];
    const count = items.length;
    const suma = items.reduce((s, [, p]) => s + Number(p.total || 0), 0);

    const cntEl = document.getElementById(`cnt-${estado}`);
    const headCntEl = document.getElementById(`head-cnt-${estado}`);
    const moneyEl = document.getElementById(`money-${estado}`);
    const headMoneyEl = document.getElementById(`head-money-${estado}`);
    if (cntEl) cntEl.textContent = count;
    if (headCntEl) headCntEl.textContent = count;
    if (moneyEl) moneyEl.textContent = fmtMoney(suma);
    if (headMoneyEl) animateMoney(headMoneyEl, suma);
    prevMoney[estado] = suma;

    body.innerHTML = "";
    if (!count) {
      const icoMap = {
        pendiente: "🌙",
        pendiente_pago: "💸",
        en_proceso: "🧊",
        listo: "🛎️",
        en_pausa: "⏸️",
        entregado: "📭",
        rechazado: "🚫",
      };
      const msgMap = {
        pendiente: "No hay pedidos pendientes",
        pendiente_pago: "Ningún pedido esperando pago",
        en_proceso: "Nada en preparación ahora mismo",
        listo: "Ningún pedido listo",
        en_pausa: "Ningún pedido en pausa",
        entregado: "Aún no hay entregas registradas",
        rechazado: "Sin pedidos rechazados",
      };
      body.innerHTML = `<div class="col-empty"><div class="ce-ico">${icoMap[estado]}</div><p>${msgMap[estado]} en este periodo</p></div>`;
      return;
    }

       const lim = limiteCol[estado] || LIMITE_COL;
    const frag = document.createDocumentFragment();
    items
      .slice(0, lim)
      .forEach(([id, p]) => frag.appendChild(buildCard(id, p)));
    if (count > lim) {
      const mas = document.createElement("button");
      mas.type = "button";
      mas.className = "oc-btn ghost col-ver-mas";
      mas.style.cssText = "width:100%;margin:8px 0;";
      mas.textContent = `Ver más (${count - lim} restantes)`;
      mas.addEventListener("click", () => {
        limiteCol[estado] = lim + LIMITE_COL;
        renderBoardAhora();
      });
      frag.appendChild(mas);
    }
    body.appendChild(frag);
  });

  // Banner explícito para la vista de mesas: si la mesa seleccionada (o todas, en el filtro
  // "Mesas") no tiene ningún pedido en el periodo mostrado, se avisa claramente en vez de
  // dejar las columnas vacías sin contexto.
  const banner = document.getElementById("mesaEmptyBanner");
  if (APP.originFilter === "mesa" && totalVisible === 0) {
    const mesa =
      mesaFilter !== null
        ? [...mesasMap.values()].find((m) => m.numero_mesa === mesaFilter)
        : null;
    const nombreMesa =
      mesa?.nombre_alias || (mesaFilter !== null ? `Mesa ${mesaFilter}` : null);
    banner.textContent = nombreMesa
      ? `🪑 No hay pedidos registrados en "${nombreMesa}" durante ${labelDateFilter().toLowerCase()}.`
      : `🪑 No hay pedidos de ninguna mesa registrados durante ${labelDateFilter().toLowerCase()}.`;
    banner.style.display = "flex";
  } else {
    banner.style.display = "none";
  }

  // Si el modal de detalle está abierto y ese pedido sigue existiendo, refrescamos su contenido en vivo
  if (APP.activeModalId) {
    if (pedidosMap.has(APP.activeModalId)) renderDetail(APP.activeModalId);
    else closeDetail();
  }
  reaplicarBusqueda();
}

export function iniciarTablero() {
  /* ══════════════ Tabs (mobile) ══════════════ */
  document.getElementById("statusTabs").addEventListener("click", (e) => {
    const tab = e.target.closest(".stab");
    if (!tab) return;
    APP.activeTab = tab.dataset.s;
    document
      .querySelectorAll(".stab")
      .forEach((t) => t.classList.toggle("active", t === tab));
    document
      .querySelectorAll(".board-col")
      .forEach((c) =>
        c.classList.toggle("col-active", c.dataset.status === APP.activeTab),
      );

    // La columna "Rechazado" solo se muestra cuando se hace clic en su chip,
    // y se puede volver a ocultar haciendo clic de nuevo.
    if (tab.dataset.s === "rechazado") {
      const colRechazado = document.querySelector(
        '.board-col[data-status="rechazado"]',
      );
      colRechazado?.classList.toggle("expanded");
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}
