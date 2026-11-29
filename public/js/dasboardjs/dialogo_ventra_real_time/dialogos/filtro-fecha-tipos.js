import { importarCss } from "../nucleo/css.js";
import { APP } from "../nucleo/estado.js";
import { FILTROS_PEDIDO } from "../pedidos/buscador.js";
import { renderBoard } from "../pedidos/tablero.js";
import { waFechaOv, waPintarFecha } from "./filtro-fecha.js";

const cssFiltroFechaTipos = importarCss(
  import.meta.url,
  "./filtro-fecha-tipos.css",
);

export function iniciarFiltroFechaTipos() {
  (function () {
    const box = waFechaOv.querySelector(".dlv-box");
    const sec = document.createElement("div");
    sec.innerHTML = `
    <div class="dlv-prev-title">Tipo de pedido</div>
    <div class="wf-grid" id="wfTipos">
      ${FILTROS_PEDIDO.map(
        ([k, l]) =>
          `<button type="button" class="oc-btn ghost wf-tipo${k === "todos" ? " active" : ""}" data-tipo="${k}">${l}</button>`,
      ).join("")}
    </div>`;
    box.appendChild(sec);

    const st = document.createElement("style");
    st.textContent = cssFiltroFechaTipos();
    document.head.appendChild(st);

    sec.addEventListener("click", (e) => {
      const b = e.target.closest("[data-tipo]");
      if (!b) return;
      APP.filtroTipoPedido = b.dataset.tipo;
      sec
        .querySelectorAll(".wf-tipo")
        .forEach((c) => c.classList.toggle("active", c === b));
      waPintarFecha();
      renderBoard();
    });
  })();
}
