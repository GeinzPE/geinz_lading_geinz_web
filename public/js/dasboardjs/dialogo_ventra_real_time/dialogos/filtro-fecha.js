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
}
export let waFechaOv;
let wfStyle;

export function iniciarFiltroFecha() {
  waFechaOv = document.createElement("div");
  waFechaOv.className = "dlv-ov";
  waFechaOv.innerHTML = `
  <div class="dlv-box">
    <div class="dlv-head"><span>📅 Ver pedidos de…</span><button type="button" data-x>✕</button></div>

    <div class="wf-grid">
      <button type="button" class="oc-btn ghost" data-f="hoy">Hoy</button>
      <button type="button" class="oc-btn ghost" data-f="ayer">Ayer</button>
      <button type="button" class="oc-btn ghost" data-f="anteayer">Anteayer</button>
      <button type="button" class="oc-btn ghost" data-ult="3">Últimos 3 días</button>
      <button type="button" class="oc-btn ghost" data-ult="5">Últimos 5 días</button>
      <button type="button" class="oc-btn ghost" data-ult="7">Últimos 7 días</button>
      <button type="button" class="oc-btn ghost" data-ult="15">Últimos 15 días</button>
      <button type="button" class="oc-btn ghost" data-ult="30">Últimos 30 días</button>
    </div>

    <div class="dlv-prev-title">Un día en específico</div>
    <input type="date" id="waFechaInput" class="deli-inp" style="width:100%;height:46px;margin-bottom:8px;">
    <button type="button" class="oc-btn ghost" id="waFechaVer" style="width:100%;min-height:46px;">Ver ese día</button>

    <div class="dlv-prev-title">Rango de fechas (máx. 31 días)</div>
    <div style="display:flex;gap:8px;margin-bottom:8px;">
      <label style="flex:1;font-size:11px;color:var(--ink-dim);">Desde
        <input type="date" id="waDesde" class="deli-inp" style="width:100%;height:46px;margin-top:4px;"></label>
      <label style="flex:1;font-size:11px;color:var(--ink-dim);">Hasta
        <input type="date" id="waHasta" class="deli-inp" style="width:100%;height:46px;margin-top:4px;"></label>
    </div>
    <button type="button" class="np-confirmar-btn" id="waRangoVer">Ver rango</button>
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
    waFechaOv.classList.add("show");
  });
}
