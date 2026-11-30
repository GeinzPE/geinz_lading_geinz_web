import { ESTADOS, limiteCol, pedidosMap } from "../nucleo/datos.js";
import { renderBoard } from "./tablero.js";
import { APP } from "../nucleo/estado.js";
import { toDate } from "../nucleo/utilidades.js";
import { labelEstado } from "./cambiar-estado.js";
import { categoriasCupon } from "./origen-cupones.js";
import { pedidoVisible } from "./visibilidad-pedido.js";

/* ══════════════ Buscador local de pedidos por código ══════════════
   100% cliente: busca solo dentro de pedidosMap (lo que ya está cargado
   por el rango de fecha activo), resalta la tarjeta ya existente en el DOM
   y hace scroll hacia ella. NUNCA llama a renderBoard() ni toca Firestore,
   así que no "recompone" nada — es puramente visual. */
export function linkSeguimientoPedido(id, p) {
  let base;
  if (APP.bizDominioGlobal) {
    // Dominio propio: mismo formato que usa pedidos.js -> /pedido/{pedidoId}
    base = `https://${APP.bizDominioGlobal}/pedido/${id}`;
  } else if (APP.bizAliasGlobal) {
    base = `https://geinztech.com/perfil/${encodeURIComponent(APP.bizAliasGlobal)}/${id}`;
  } else {
    base = `https://geinztech.com/pedidos/${APP.tiendaId}/${id}`; // fallback formato viejo
  }

  // Pedidos de invitado: la página exige ?t=token_seguimiento
  const token =
    !p.cliente?.id_cliente && p.token_seguimiento
      ? `?t=${encodeURIComponent(p.token_seguimiento)}`
      : "";

  return base + token;
}
export function codigoCortoPedido(id) {
  return id.slice(0, 6).toUpperCase();
}

/* Si el pedido está más allá del límite de su columna (aún sin dibujar),
   sube el límite justo lo necesario y repinta. Devuelve true si tuvo que repintar. */
function asegurarTarjeta(id) {
  const p = pedidosMap.get(id);
  if (!p) return false;
  const est = (x) => (ESTADOS.includes(x.estado) ? x.estado : "pendiente");
  const e = est(p);
  const t = toDate(p.timestamp)?.getTime() || 0;
  let pos = 0; // cuántos pedidos más nuevos hay antes en su columna
  pedidosMap.forEach((q, i) => {
    if (i === id || est(q) !== e || !pedidoVisible(i, q)) return;
    if ((toDate(q.timestamp)?.getTime() || 0) >= t) pos++;
  });
  if (pos < (limiteCol[e] || 30)) return false;
  limiteCol[e] = pos + 2;
  renderBoard();
  return true;
}

export function limpiarResaltadoBusqueda() {
  document
    .querySelectorAll(".order-card.oc-search-match")
    .forEach((el) => el.classList.remove("oc-search-match"));
}

export function mostrarResultadoBusqueda(msg, tipo) {
  const el = document.getElementById("pedidoSearchResult");
  if (!el) return;
  el.textContent = msg;
  el.className = `ps-result ${tipo}`;
  el.style.display = msg ? "block" : "none";
}

// Resalta (y opcionalmente hace scroll hacia) el pedido encontrado.
export function resaltarPedidoEncontrado(id, { scroll = true } = {}) {
  limpiarResaltadoBusqueda();
  const card = document.getElementById(`order-${id}`);
  if (!card) {
    if (asegurarTarjeta(id)) {
      requestAnimationFrame(() => resaltarPedidoEncontrado(id, { scroll }));
      return true;
    }
    return false;
  }

  card.classList.add("oc-search-match");

  const p = pedidosMap.get(id);
  const estado = ESTADOS.includes(p?.estado) ? p.estado : "pendiente";

  // En vista mobile (una sola columna visible a la vez), cambia a la
  // pestaña del estado donde está el pedido para que quede visible.
  const tab = document.querySelector(`.stab[data-s="${estado}"]`);
  if (tab && APP.activeTab !== estado) {
    APP.activeTab = estado;
    document
      .querySelectorAll(".stab")
      .forEach((t) => t.classList.toggle("active", t === tab));
    document
      .querySelectorAll(".board-col")
      .forEach((c) =>
        c.classList.toggle("col-active", c.dataset.status === APP.activeTab),
      );
  }

  if (scroll) card.scrollIntoView({ behavior: "smooth", block: "center" });

  mostrarResultadoBusqueda(`📍 Encontrado en “${labelEstado(estado)}”`, "ok");
  return true;
}

let busquedaTexto = "";
let busquedaIds = [];
let busquedaIdx = 0;

export const FILTROS_PEDIDO = [
  ["todos", "Todos"],
  ["Delivery", "🛵 Delivery"],
  ["Recojo en local", "🏬 Recojo en local"],
  ["Recojo en punto", "📍 Recojo en punto"],
  ["Campaña física", "📣 Campaña"],
  ["canje_puntos", "🎁 Canjeados"],
  ["descuento_fidelizacion", "⭐ Desc. fidelización"],
  ["cupon_descuento", "🎟️ Cupón"],
];
const ENTREGAS = [
  "Delivery",
  "Recojo en local",
  "Recojo en punto",
  "Campaña física",
];

const normBusq = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export function pedidoCumpleTipo(p) {
  if (APP.filtroTipoPedido === "todos") return true;
  if (ENTREGAS.includes(APP.filtroTipoPedido))
    return p.cliente?.tipo_entrega === APP.filtroTipoPedido;
  return categoriasCupon(p).includes(APP.filtroTipoPedido);
}

function pedidoCoincideTexto(id, p, q) {
  if (codigoCortoPedido(id).toLowerCase().startsWith(q)) return true;
  if (normBusq(p.cliente?.nombre).includes(q)) return true;
  const digitos = q.replace(/\D/g, "");
  if (digitos.length >= 3) {
    const tel = String(p.cliente?.whatsapp || "").replace(/\D/g, "");
    if (tel.includes(digitos)) return true;
  }
  return false;
}

function irAPedidoBusqueda(id) {
  const p = pedidosMap.get(id);
  const estado = ESTADOS.includes(p?.estado) ? p.estado : "pendiente";
  if (estado === "rechazado")
    document
      .querySelector('.board-col[data-status="rechazado"]')
      ?.classList.add("expanded");
  if (APP.activeTab !== estado) {
    APP.activeTab = estado;
    document
      .querySelectorAll(".stab")
      .forEach((t) => t.classList.toggle("active", t.dataset.s === estado));
    document
      .querySelectorAll(".board-col")
      .forEach((c) =>
        c.classList.toggle("col-active", c.dataset.status === estado),
      );
  }
  document
    .getElementById(`order-${id}`)
    ?.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
}

/* Ilumina todas las coincidencias (se vuelve a llamar después de cada renderBoard) */
export function reaplicarBusqueda({ scroll = false } = {}) {
  const q = normBusq(busquedaTexto.replace(/^#/, ""));
  if (!q) {
    busquedaIds = [];
    if (APP.pedidoSearchActivoId) {
      if (pedidosMap.has(APP.pedidoSearchActivoId)) {
        resaltarPedidoEncontrado(APP.pedidoSearchActivoId, { scroll: false });
      } else {
        APP.pedidoSearchActivoId = null;
        limpiarResaltadoBusqueda();
        mostrarResultadoBusqueda(
          "El pedido resaltado ya no está en este periodo",
          "warn",
        );
      }
    } else {
      limpiarResaltadoBusqueda();
      mostrarResultadoBusqueda("", "");
    }
    return;
  }

  busquedaIds = [...pedidosMap.entries()]
    .filter(([id, p]) => pedidoVisible(id, p) && pedidoCoincideTexto(id, p, q))
    .sort(
      (a, b) =>
        (toDate(b[1].timestamp)?.getTime() || 0) -
        (toDate(a[1].timestamp)?.getTime() || 0),
    )
    .map(([id]) => id);

  limpiarResaltadoBusqueda();
  if (!busquedaIds.length) {
    mostrarResultadoBusqueda("Sin coincidencias en el periodo visible", "warn");
    return;
  }
  busquedaIdx = Math.min(busquedaIdx, busquedaIds.length - 1);
  busquedaIds.forEach((id) =>
    document.getElementById(`order-${id}`)?.classList.add("oc-search-match"),
  );
  if (scroll) {
    const idAct = busquedaIds[busquedaIdx];
    if (asegurarTarjeta(idAct))
      requestAnimationFrame(() => irAPedidoBusqueda(idAct));
    else irAPedidoBusqueda(idAct);
  }

  const n = busquedaIds.length;
  mostrarResultadoBusqueda(
    n === 1
      ? "📍 1 pedido encontrado"
      : `📍 ${busquedaIdx + 1} de ${n} · Enter para el siguiente`,
    "ok",
  );
}

function ejecutarBusquedaPedido(valorCrudo) {
  busquedaTexto = valorCrudo;
  const clearBtn = document.getElementById("pedidoSearchClear");
  if (clearBtn) clearBtn.style.display = valorCrudo.trim() ? "flex" : "none";
  APP.pedidoSearchActivoId = null;
  busquedaIdx = 0;
  reaplicarBusqueda({ scroll: true });
}

let pedidoSearchDebounce;

export function iniciarBuscador() {
  document
    .getElementById("pedidoSearchInput")
    ?.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || busquedaIds.length < 2) return;
      e.preventDefault();
      busquedaIdx = (busquedaIdx + 1) % busquedaIds.length;
      reaplicarBusqueda({ scroll: true });
    });
  document
    .getElementById("pedidoSearchInput")
    ?.addEventListener("input", (e) => {
      clearTimeout(pedidoSearchDebounce);
      const valor = e.target.value;
      pedidoSearchDebounce = setTimeout(
        () => ejecutarBusquedaPedido(valor),
        180,
      );
    });
  document
    .getElementById("pedidoSearchClear")
    ?.addEventListener("click", () => {
      const input = document.getElementById("pedidoSearchInput");
      if (input) input.value = "";
      ejecutarBusquedaPedido("");
      input?.focus();
    });
}
