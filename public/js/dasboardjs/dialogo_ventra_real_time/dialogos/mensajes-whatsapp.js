import { tiendaDoc } from "../../../rutas/rutas.js";
import { APP } from "../nucleo/estado.js";
import { showToast } from "../nucleo/utilidades.js";
import { WA_MSG_DEF, waPlantilla } from "../pedidos/mensajes-wa.js";
import { updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════ MENSAJES DE WHATSAPP EDITABLES ══════════ */
const WA_ESTADOS_EDIT = [
  ["pendiente_pago", "💳 Pendiente de pago"],
  ["listo", "🛎️ Listo"],
  ["en_pausa", "⏸️ En pausa"],
  ["general", "💬 Otros estados"],
];
const WA_VARS = [
  ["{cliente}", "Nombre del cliente"],
  ["{negocio}", "Nombre del negocio"],
  ["{codigo}", "Código del pedido"],
  ["{link}", "Link del pedido"],
  ["{motivo}", "Motivo de pausa"],
  ["{productos}", "Productos agotados"],
];
let waMsgOv;

let waMsgFoco = null;

function waMsgAbrir() {
  waMsgOv.querySelectorAll("[data-wam]").forEach((ta) => {
    ta.value = waPlantilla(ta.dataset.wam);
  });
  document.getElementById("cfgPanel")?.classList.remove("show");
  waMsgOv.classList.add("show");
}
let waMsgBtn;

export function iniciarMensajesWhatsapp() {
  waMsgOv = document.createElement("div");
  waMsgOv.className = "dlv-ov";
  waMsgOv.innerHTML = `
  <div class="dlv-box">
    <div class="dlv-head"><span>💬 Mensajes de WhatsApp</span><button type="button" data-x>✕</button></div>
    <p class="dlv-cfg-sub">Edita el texto que se envía al cliente según el estado. Toca una variable para insertarla donde tengas el cursor.</p>
    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">
      ${WA_VARS.map(([v, l]) => `<button type="button" class="np-adic-chip" data-var="${v}" title="${l}">${v}</button>`).join("")}
    </div>
    ${WA_ESTADOS_EDIT.map(
      ([k, l]) => `
      <div class="dlv-prev-title">${l}</div>
      <textarea class="pausa-field" rows="5" data-wam="${k}"></textarea>`,
    ).join("")}
    <button type="button" class="np-confirmar-btn" id="waMsgGuardar" style="margin-top:14px;">Guardar</button>
    <button type="button" class="oc-btn ghost" id="waMsgReset" style="width:100%;margin-top:8px;">Restaurar textos originales</button>
  </div>`;
  document.body.appendChild(waMsgOv);
  waMsgOv.addEventListener("click", (e) => {
    if (e.target === waMsgOv || e.target.hasAttribute("data-x"))
      waMsgOv.classList.remove("show");
  });
  waMsgOv.addEventListener("focusin", (e) => {
    if (e.target.matches("[data-wam]")) waMsgFoco = e.target;
  });
  waMsgOv.addEventListener("click", (e) => {
    const b = e.target.closest("[data-var]");
    if (!b) return;
    const ta = waMsgFoco || waMsgOv.querySelector("[data-wam]");
    const i = ta.selectionStart ?? ta.value.length;
    const f = ta.selectionEnd ?? i;
    ta.value = ta.value.slice(0, i) + b.dataset.var + ta.value.slice(f);
    ta.focus();
    ta.selectionStart = ta.selectionEnd = i + b.dataset.var.length;
  });

  document.getElementById("waMsgReset").addEventListener("click", () => {
    waMsgOv.querySelectorAll("[data-wam]").forEach((ta) => {
      ta.value = WA_MSG_DEF[ta.dataset.wam];
    });
  });

  document
    .getElementById("waMsgGuardar")
    .addEventListener("click", async () => {
      const obj = {};
      waMsgOv.querySelectorAll("[data-wam]").forEach((ta) => {
        const v = ta.value.trim();
        if (v && v !== WA_MSG_DEF[ta.dataset.wam]) obj[ta.dataset.wam] = v;
      });
      try {
        await updateDoc(tiendaDoc(APP.localidad, "tiendas", APP.tiendaId), {
          mensajes_whatsapp: obj,
        });
        APP.bizDataGlobal = {
          ...(APP.bizDataGlobal || {}),
          mensajes_whatsapp: obj,
        };
        waMsgOv.classList.remove("show");
        showToast("💬 Mensajes guardados");
      } catch (e) {
        console.error(e);
        showToast("❌ No se pudo guardar", true);
      }
    });

  waMsgBtn = document.createElement("button");
  waMsgBtn.type = "button";
  waMsgBtn.className = "oc-btn ghost";
  waMsgBtn.textContent = "💬 Mensajes de WhatsApp";
  waMsgBtn.addEventListener("click", waMsgAbrir);
  document.getElementById("cfgPanel")?.appendChild(waMsgBtn);
}
