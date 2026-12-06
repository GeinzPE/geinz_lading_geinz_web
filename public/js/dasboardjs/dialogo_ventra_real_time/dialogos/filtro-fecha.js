import { importarCss } from "../nucleo/css.js";
import { pedidosMap } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { showToast } from "../nucleo/utilidades.js";
import {
  FILTROS_PEDIDO,
  limpiarResaltadoBusqueda,
} from "../pedidos/buscador.js";
import { labelDateFilter } from "../pedidos/filtro-fechas.js";
import { suscribirPedidos } from "../pedidos/listener.js";
import { renderBoard } from "../pedidos/tablero.js";

const cssFiltroFecha = importarCss(import.meta.url, "./filtro-fecha.css");

/* ── Filtro de fecha ── */
export const diaLima = (d) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(d);

export function waPintarFecha() {
  const tipo = FILTROS_PEDIDO.find(([k]) => k === APP.filtroTipoPedido);
  const extra =
    APP.filtroTipoPedido !== "todos"
      ? ` · ${tipo[1].replace(/^\S+\s/, "")}`
      : "";
  document.getElementById("waFechaLbl").textContent = labelDateFilter() + extra;
  document
    .getElementById("waFechaBtn")
    .classList.toggle(
      "on",
      APP.dateFilter.type !== "hoy" || APP.filtroTipoPedido !== "todos",
    );
}
export function waFiltro(f, pendId = null) {
  APP.dateFilter = f;
  APP.waPendienteId = pendId;
  APP.pedidoSearchActivoId = null;
  limpiarResaltadoBusqueda();
  pedidosMap.clear();
  APP.isFirstSnapshot = true;
  waPintarFecha();
  renderBoard();
  suscribirPedidos();
  window.dispatchEvent(new Event("geinz:filtro-fecha"));
}
export let waFechaOv;
let wfStyle;

/* Marca lo que está activo y rellena los campos con el filtro actual */
function wfMarcarActivo() {
  const f = APP.dateFilter || {};
  waFechaOv.querySelectorAll(".wf-chip").forEach((b) => {
    const on = b.dataset.f
      ? f.type === b.dataset.f
      : f.type === "ultimos" && Number(f.dias) === Number(b.dataset.ult);
    b.classList.toggle("active", on);
  });
  waFechaOv
    .querySelectorAll(".wf-tipo")
    .forEach((b) =>
      b.classList.toggle("active", b.dataset.tipo === APP.filtroTipoPedido),
    );
  const dia = document.getElementById("waFechaInput");
  const desde = document.getElementById("waDesde");
  const hasta = document.getElementById("waHasta");
  dia.value = f.type === "custom" ? f.day || "" : "";
  desde.value = f.type === "rango" ? f.desde || "" : "";
  hasta.value = f.type === "rango" ? f.hasta || "" : "";
}

export function iniciarFiltroFecha() {
  waFechaOv = document.createElement("div");
  waFechaOv.className = "dlv-ov wf-ov";
  waFechaOv.innerHTML = `
  <div class="dlv-box wf-box" role="dialog" aria-label="Ver pedidos de">
    <div class="dlv-head"><span>📅 Ver pedidos de…</span><button type="button" data-x aria-label="Cerrar">✕</button></div>

    <div class="wf-grid">
      <button type="button" class="wf-chip" data-f="hoy">Hoy</button>
      <button type="button" class="wf-chip" data-f="ayer">Ayer</button>
      <button type="button" class="wf-chip" data-f="anteayer">Anteayer</button>
      <button type="button" class="wf-chip" data-ult="3">Últimos 3 días</button>
      <button type="button" class="wf-chip" data-ult="5">Últimos 5 días</button>
      <button type="button" class="wf-chip" data-ult="7">Últimos 7 días</button>
      <button type="button" class="wf-chip" data-ult="15">Últimos 15 días</button>
      <button type="button" class="wf-chip" data-ult="30">Últimos 30 días</button>
    </div>

    <div class="dlv-prev-title">Un día en específico</div>
    <div class="wf-row">
      <input type="date" id="waFechaInput" class="wf-input" aria-label="Día">
      <button type="button" class="wf-btn" id="waFechaVer">Ver día</button>
    </div>

    <div class="dlv-prev-title">Rango de fechas · máx. 31 días</div>
    <div class="wf-row2">
      <label class="wf-lbl"><span>Desde</span><input type="date" id="waDesde" class="wf-input"></label>
      <label class="wf-lbl"><span>Hasta</span><input type="date" id="waHasta" class="wf-input"></label>
    </div>
    <button type="button" class="wf-btn primary" id="waRangoVer">Ver rango</button>
  </div>`;
  document.body.appendChild(waFechaOv);

  wfStyle = document.createElement("style");
  wfStyle.textContent = cssFiltroFecha();
  document.head.appendChild(wfStyle);

  waFechaOv.addEventListener("click", (e) => {
    if (e.target === waFechaOv || e.target.hasAttribute("data-x"))
      return waFechaOv.classList.remove("show");
    const f = e.target.closest("[data-f]")?.dataset.f;
    const u = e.target.closest("[data-ult]")?.dataset.ult;
    if (f) {
      waFiltro({ type: f, day: null });
      waFechaOv.classList.remove("show");
    } else if (u) {
      waFiltro({ type: "ultimos", dias: Number(u) });
      waFechaOv.classList.remove("show");
    }
  });

  document.getElementById("waFechaVer").addEventListener("click", () => {
    const v = document.getElementById("waFechaInput").value;
    if (!v) return showToast("Elige una fecha", true);
    waFiltro({ type: "custom", day: v });
    waFechaOv.classList.remove("show");
  });

  document.getElementById("waRangoVer").addEventListener("click", () => {
    const desde = document.getElementById("waDesde").value;
    const hasta = document.getElementById("waHasta").value;
    if (!desde || !hasta) return showToast("Elige desde y hasta", true);
    if (desde > hasta)
      return showToast("'Desde' no puede ser después de 'Hasta'", true);
    const dias = (new Date(hasta) - new Date(desde)) / 86400000 + 1;
    if (dias > 31) return showToast("Máximo 31 días por consulta", true);
    waFiltro({ type: "rango", desde, hasta });
    waFechaOv.classList.remove("show");
  });

  document.getElementById("waFechaBtn").addEventListener("click", () => {
    const hoy = diaLima(new Date());
    ["waFechaInput", "waDesde", "waHasta"].forEach(
      (id) => (document.getElementById(id).max = hoy),
    );
    wfMarcarActivo();
    waFechaOv.classList.add("show");
  });
}