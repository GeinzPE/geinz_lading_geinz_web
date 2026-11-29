import { tiendaSubDoc } from "../../../rutas/rutas.js";
import { elegirFoto } from "../../comprobante_mesa.js";
import { APP } from "../nucleo/estado.js";
import { datosVendedor } from "../nucleo/sesion.js";
import { escapeHtml, showToast } from "../nucleo/utilidades.js";
import { metodosPagoActivos } from "../pedidos/metodos-pago.js";
import {
  serverTimestamp,
  updateDoc,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

export async function subirComprobantePagoNegocio(id) {
  const url = await elegirFoto();
  if (!url) return;
  try {
    await updateDoc(
      tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "pedidos", id),
      {
        "pago.voucher_url": url,
        "pago.voucher_visto": true,
        "pago.voucher_por": "Negocio",
      },
    );
    showToast("💸 Comprobante guardado");
  } catch (e) {
    console.error(e);
    showToast("❌ No se pudo subir el comprobante", true);
  }
}

export function cambiarMetodoPagoPedido(id, p) {
  const actual = p.pago?.metodo || "";
  let lista = metodosPagoActivos().map((m) => m.label);
  if (!lista.length) lista = ["Efectivo"];
  if (actual && !lista.includes(actual)) lista.unshift(actual);

  const ov = document.createElement("div");
  ov.className = "dlv-ov show";
  ov.style.zIndex = 500;
  ov.innerHTML = `
    <div class="dlv-box">
      <div class="dlv-head"><span>💳 Método de pago</span><button type="button" data-x>✕</button></div>
      <p class="dlv-cfg-sub">Pago actual: <b>${escapeHtml(actual || "Sin especificar")}</b>. Elige el nuevo método:</p>
      ${lista
        .map(
          (l) =>
            `<button type="button" class="oc-btn ghost" data-m="${escapeHtml(l)}" style="width:100%;margin-bottom:8px;min-height:48px;${l === actual ? "border-color:#7c5cff;" : ""}">${escapeHtml(l)}${l === actual ? " ✓" : ""}</button>`,
        )
        .join("")}
    </div>`;
  document.body.appendChild(ov);

  ov.addEventListener("click", async (e) => {
    if (e.target === ov || e.target.hasAttribute("data-x")) return ov.remove();
    const b = e.target.closest("[data-m]");
    if (!b) return;
    const nuevo = b.dataset.m;
    ov.remove();
    if (nuevo === actual) return;
    try {
      await updateDoc(
        tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "pedidos", id),
        {
          "pago.metodo": nuevo,
          "pago.metodo_anterior": actual || null,
          "pago.cambiado_en": serverTimestamp(),
          "pago.cambiado_por": datosVendedor().vendedor?.nombre || "Negocio",
          ...(nuevo !== "Efectivo" ? { "pago.vuelto": "" } : {}),
        },
      );
      showToast(`💳 Pago cambiado a ${nuevo}`);
    } catch (err) {
      console.error(err);
      showToast("❌ No se pudo cambiar el método de pago", true);
    }
  });
}
