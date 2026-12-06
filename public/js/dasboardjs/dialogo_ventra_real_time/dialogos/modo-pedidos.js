import { tiendaDoc } from "../../../rutas/rutas.js";
import { APP } from "../nucleo/estado.js";
import { showToast } from "../nucleo/utilidades.js";
import { updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════ MODO DE PEDIDOS: dashboard completo o solo WhatsApp ══════════
   Se guarda en el documento del negocio: pedidos_por_whatsapp (true / false).
   El carrito del cliente lo lee para decidir si guarda el pedido en el
   dashboard o si abre WhatsApp con el pedido ya escrito. */
let modoOv;

const soloWa = () => APP.bizDataGlobal?.pedidos_por_whatsapp === true;

function modoAbrir() {
  const wa = soloWa();
  modoOv.querySelector(`input[value="${wa ? "wa" : "dash"}"]`).checked = true;
  document.getElementById("cfgPanel")?.classList.remove("show");
  modoOv.classList.add("show");
}

export function iniciarModoPedidos() {
  modoOv = document.createElement("div");
  modoOv.className = "dlv-ov";
  modoOv.innerHTML = `
  <div class="dlv-box">
    <div class="dlv-head"><span>🧾 Cómo recibir pedidos</span><button type="button" data-x>✕</button></div>
    <label class="pausa-field" style="display:block;cursor:pointer;margin-bottom:10px;">
      <input type="radio" name="modoPed" value="dash">
      <b> Dashboard completo</b>
      <div class="dlv-cfg-sub">Los pedidos llegan al panel en tiempo real. Incluye seguimiento para el cliente, mesas, stock, cupones y puntos.</div>
    </label>
    <label class="pausa-field" style="display:block;cursor:pointer;">
      <input type="radio" name="modoPed" value="wa">
      <b> Solo WhatsApp</b>
      <div class="dlv-cfg-sub">El cliente arma su pedido y se abre tu WhatsApp con todo escrito. No se guarda en el panel y el cliente no tiene seguimiento del pedido. Tú lo anotas desde el chat.</div>
    </label>
    <button type="button" class="np-confirmar-btn" id="modoPedGuardar" style="margin-top:14px;">Guardar</button>
  </div>`;
  document.body.appendChild(modoOv);

  modoOv.addEventListener("click", (e) => {
    if (e.target === modoOv || e.target.hasAttribute("data-x"))
      modoOv.classList.remove("show");
  });

  document
    .getElementById("modoPedGuardar")
    .addEventListener("click", async () => {
      const valor = modoOv.querySelector("input[name=modoPed]:checked")?.value === "wa";
      try {
        await updateDoc(tiendaDoc(APP.localidad, "tiendas", APP.tiendaId), {
          pedidos_por_whatsapp: valor,
        });
        APP.bizDataGlobal = {
          ...(APP.bizDataGlobal || {}),
          pedidos_por_whatsapp: valor,
        };
        modoOv.classList.remove("show");
        window.dispatchEvent(new Event("geinz:modo-pedidos"));
        showToast(valor ? "💬 Pedidos solo por WhatsApp" : "🧾 Dashboard completo activado");
      } catch (e) {
        console.error(e);
        showToast("❌ No se pudo guardar", true);
      }
    });

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "oc-btn ghost";
  btn.textContent = "🧾 Cómo recibir pedidos";
  btn.addEventListener("click", modoAbrir);
  document.getElementById("cfgPanel")?.appendChild(btn);
}
