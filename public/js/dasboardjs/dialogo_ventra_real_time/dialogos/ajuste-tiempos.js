import { tiendaDoc } from "../../../rutas/rutas.js";
import { topActionsEl } from "../controles/auto-rechazo.js";
import { APP } from "../nucleo/estado.js";
import { PLAN_PED } from "../nucleo/sesion.js";
import { showToast } from "../nucleo/utilidades.js";
import { updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════════ TIEMPOS ESTIMADOS ══════════════ */
export function getTiemposCfg() {
  const t = APP.bizDataGlobal?.tiempos_estimados || {};

  const rango = (r, dMin, dMax) => ({
    min: Number(r?.min) || dMin,
    max: Number(r?.max) || dMax,
  });
  return {
    activo: PLAN_PED.tiempos && t.activo !== false,
    delivery: rango(t.delivery, 20, 30),
    recojo: rango(t.recojo, 10, 15),
  };
}
let tmpOv;

function abrirAjusteTiempos() {
  const c = getTiemposCfg();
  document.getElementById("tmpActivo").checked = c.activo;
  document.getElementById("tmpDelMin").value = c.delivery.min;
  document.getElementById("tmpDelMax").value = c.delivery.max;
  document.getElementById("tmpRecMin").value = c.recojo.min;
  document.getElementById("tmpRecMax").value = c.recojo.max;
  tmpOv.classList.add("show");
}
export let tmpBtn;

export function iniciarAjusteTiempos() {
  /* ── Modal de ajustes ── */
  tmpOv = document.createElement("div");
  tmpOv.className = "dlv-ov";
  tmpOv.innerHTML = `
  <div class="dlv-box">
    <div class="dlv-head"><span>⏱️ Tiempos estimados</span><button type="button" data-x>✕</button></div>
    <p class="dlv-cfg-sub">Este rango se le muestra al cliente al confirmar su pedido. Podrás cambiarlo en cada pedido cuando lo aceptes.</p>

    <div class="dlv-cfg-row">
      <span class="l">Mostrar tiempo al cliente</span>
      <label class="switch"><input type="checkbox" id="tmpActivo"><span class="switch-track"></span></label>
    </div>
    <div class="dlv-prev-title">🛵 Delivery (minutos)</div>
    <div style="display:flex;gap:8px;align-items:center;">
      <input type="number" id="tmpDelMin" class="deli-inp" min="1" style="flex:1"> <span>a</span>
      <input type="number" id="tmpDelMax" class="deli-inp" min="1" style="flex:1">
    </div>
    <div class="dlv-prev-title">🏬 Recojo en local (minutos)</div>
    <div style="display:flex;gap:8px;align-items:center;">
      <input type="number" id="tmpRecMin" class="deli-inp" min="1" style="flex:1"> <span>a</span>
      <input type="number" id="tmpRecMax" class="deli-inp" min="1" style="flex:1">
    </div>
    <button type="button" class="np-confirmar-btn" id="tmpGuardar" style="margin-top:16px;">Guardar</button>
  </div>`;
  document.body.appendChild(tmpOv);
  tmpOv.addEventListener("click", (e) => {
    if (e.target === tmpOv || e.target.hasAttribute("data-x"))
      tmpOv.classList.remove("show");
  });

  document.getElementById("tmpGuardar").addEventListener("click", async () => {
    const n = (id) =>
      Math.max(1, Math.round(Number(document.getElementById(id).value) || 1));
    const delivery = { min: n("tmpDelMin"), max: n("tmpDelMax") };
    const recojo = { min: n("tmpRecMin"), max: n("tmpRecMax") };
    if (delivery.max < delivery.min || recojo.max < recojo.min)
      return showToast("El máximo no puede ser menor que el mínimo", true);
    const cfg = {
      activo: document.getElementById("tmpActivo").checked,
      delivery,
      recojo,
    };
    try {
      await updateDoc(tiendaDoc(APP.localidad, "tiendas", APP.tiendaId), {
        tiempos_estimados: cfg,
      });
      APP.bizDataGlobal = {
        ...(APP.bizDataGlobal || {}),
        tiempos_estimados: cfg,
      };
      tmpOv.classList.remove("show");
      showToast("⏱️ Tiempos guardados");
    } catch (e) {
      console.error(e);
      showToast("❌ No se pudo guardar", true);
    }
  });

  // Botón en la barra superior (muévelo a tu HTML si prefieres)
  tmpBtn = document.createElement("button");
  tmpBtn.type = "button";
  tmpBtn.className = "oc-btn ghost";
  tmpBtn.textContent = "⏱️ Tiempos";
  tmpBtn.addEventListener("click", abrirAjusteTiempos);
  (topActionsEl || document.body).appendChild(tmpBtn);
}
