import { maxMesasPlan } from "../mesas/grid.js";
import {
  _pedidoRaw,
  traspasarMesa,
  unirMesasConPedidos,
} from "../mesas/traspaso.js";
import { mesasMap } from "../nucleo/datos.js";
import { escapeHtml, fmtMoney, showToast } from "../nucleo/utilidades.js";
import { closeDetail } from "./detalle-pedido.js";

let mtOv;

let mtModo = null;
let mtOrigen = null;
const mtSel = new Set();

function mtPintarSel() {
  mtOv.querySelectorAll(".mt-row").forEach((r) => {
    const on = mtSel.has(r.dataset.mt);
    r.classList.toggle("mt-on", on);
    r.querySelector(".mt-check").textContent = on ? "●" : "○";
  });
  const ok = document.getElementById("mtOk");
  ok.disabled = !mtSel.size;
  ok.textContent =
    mtModo === "traspasar"
      ? "Trasladar aquí"
      : `Unir ${mtSel.size ? mtSel.size + 1 : ""} mesas`.replace("  ", " ");
}

export function abrirTrasladoMesas(modo, origenId) {
  const o = mesasMap.get(origenId);
  if (!o) return;
  mtModo = modo;
  mtOrigen = origenId;
  mtSel.clear();
  document.getElementById("mtTitulo").textContent =
    modo === "traspasar"
      ? "🔀 Trasladar a otra mesa"
      : "🔗 Unir con otras mesas";
  document.getElementById("mtSub").textContent =
    modo === "traspasar"
      ? "Elige una mesa libre. El pedido se mueve completo a esa mesa."
      : "Elige las mesas a juntar. Los pedidos se unen en una sola cuenta y al separar vuelven a su mesa.";

  const permitidos =
    modo === "traspasar"
      ? ["libre", "reservada"]
      : ["libre", "reservada", "ocupado", "pedido_pendiente"];
  const cand = [...mesasMap.entries()]
    .sort((a, b) => (a[1].numero_mesa || 0) - (b[1].numero_mesa || 0))
    .slice(0, maxMesasPlan() ?? undefined)
    .filter(
      ([id, m]) =>
        id !== origenId &&
        !m.grupoId &&
        permitidos.includes(m.estado) &&
        !(modo === "traspasar" && m.pedido),
    );

  document.getElementById("mtList").innerHTML =
    cand
      .map(([id, m]) => {
        const ped = _pedidoRaw(m);
        const txt = ped
          ? `Ocupada · ${fmtMoney(ped.total)}`
          : m.estado === "reservada"
            ? "Reservada"
            : m.estado === "ocupado"
              ? "Ocupada (sin pedido)"
              : "Libre";
        return `<div class="dlv-item pick mt-row" data-mt="${id}">
          <div class="dlv-info"><b>${escapeHtml(m.nombre_alias || "Mesa " + m.numero_mesa)}</b><small>${txt}</small></div>
          <span class="mt-check">○</span></div>`;
      })
      .join("") ||
    `<div class="dlv-empty">No hay mesas disponibles para esta acción.</div>`;

  mtPintarSel();
  mtOv.classList.add("show");
}

export function iniciarSelectorMesas() {
  /* ══════════════ Selector de mesas (trasladar / unir) ══════════════ */
  mtOv = document.createElement("div");
  mtOv.className = "dlv-ov";
  mtOv.innerHTML = `
  <div class="dlv-box">
    <div class="dlv-head"><span id="mtTitulo"></span><button type="button" data-x>✕</button></div>
    <p class="dlv-cfg-sub" id="mtSub"></p>
    <div id="mtList"></div>
    <button type="button" class="np-confirmar-btn" id="mtOk" style="margin-top:14px;" disabled></button>
  </div>`;
  document.body.appendChild(mtOv);
  mtOv.addEventListener("click", (e) => {
    if (e.target === mtOv || e.target.hasAttribute("data-x"))
      mtOv.classList.remove("show");
  });

  document.getElementById("mtList").addEventListener("click", (e) => {
    const row = e.target.closest("[data-mt]");
    if (!row) return;
    const id = row.dataset.mt;
    if (mtModo === "traspasar") {
      mtSel.clear();
      mtSel.add(id);
    } else if (mtSel.has(id)) mtSel.delete(id);
    else mtSel.add(id);
    mtPintarSel();
  });

  document.getElementById("mtOk").addEventListener("click", async () => {
    if (!mtSel.size) return;
    const btn = document.getElementById("mtOk");
    btn.disabled = true;
    try {
      const ok =
        mtModo === "traspasar"
          ? await traspasarMesa(mtOrigen, [...mtSel][0])
          : await unirMesasConPedidos([mtOrigen, ...mtSel]);
      if (ok) {
        mtOv.classList.remove("show");
        closeDetail();
      }
    } catch (err) {
      console.error(err);
      showToast("❌ No se pudo completar la acción", true);
    } finally {
      btn.disabled = !mtSel.size;
    }
  });
}
