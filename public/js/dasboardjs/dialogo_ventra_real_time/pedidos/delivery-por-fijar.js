import { tiendaSubDoc } from "../../../rutas/rutas.js";
import { importarCss } from "../nucleo/css.js";
import { APP } from "../nucleo/estado.js";
import { URL_NOTIFICAR_CLIENTE } from "../nucleo/sesion.js";
import { fmtMoney, showToast } from "../nucleo/utilidades.js";
import {
  serverTimestamp,
  updateDoc,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const cssDeliveryPorFijar = importarCss(
  import.meta.url,
  "./delivery-por-fijar.css",
);

/* ══════════ Delivery por fijar (el negocio pone el precio) ══════════ */
export const deliveryBrillo = new Set(); // pedidos cuyo cliente aceptó el delivery (brillan hasta abrirlos)
let dlvDraft = { id: null, v: "" };

export function deliveryBloquea(p) {
  const d = p?.delivery_pendiente;
  return !!d && d.estado !== "aceptado";
}
export function bloquearAceptarDelivery(container, estado, p) {
  if (estado !== "pendiente" || !deliveryBloquea(p)) return;
  const esperando = p.delivery_pendiente.estado === "propuesto";
  const b = container.querySelector(
    '[data-action="en_proceso"],[data-action="pendiente_pago"],[data-action="listo"]',
  );
  if (b) {
    b.disabled = true;
    b.textContent = esperando
      ? "⏳ Esperando al cliente"
      : "🛵 Fija el delivery primero";
  }
  container.insertAdjacentHTML(
    "afterbegin",
    `<div class="oc-puntos-aceptar" style="width:100%;">🛵 ${
      esperando
        ? `Delivery propuesto: <strong>${fmtMoney(p.delivery_pendiente.costo)}</strong>. Esperando que el cliente lo acepte.`
        : "Este pedido necesita que fijes el precio del delivery (ábrelo)."
    }</div>`,
  );
}
export function deliveryFijarHTML(p) {
  const d = p.delivery_pendiente;
  if (!d) return "";
  const base = Number(p.total) || 0;
  if (d.estado === "aceptado")
    return `<div class="dm-meta-item full"><div class="deli-precio gratis">✅ El cliente aceptó el delivery · ${fmtMoney(d.costo)}</div></div>`;
  const esperando = d.estado === "propuesto";
  return `
    <div class="dm-meta-item full">
      <div class="dm-meta-label">🛵 Precio del delivery</div>
      ${esperando ? `<div class="deli-precio total"><span>⏳ Propuesto: esperando respuesta del cliente</span><strong>${fmtMoney(d.costo)}</strong></div>` : ""}
      <div style="display:flex;gap:8px;align-items:center;margin-top:8px;">
        <span style="font-size:13px;font-weight:700;">S/</span>
        <input type="number" id="fdInput" class="deli-inp" min="0" step="0.5" inputmode="decimal"
          placeholder="${esperando ? "Nuevo precio" : "Ej: 5"}" style="flex:1;height:44px;">
        <button type="button" class="oc-btn primary v-green" id="fdEnviar" style="min-height:44px;">${esperando ? "Cambiar" : "Enviar al cliente"}</button>
      </div>
      <div class="deli-precio total" style="margin-top:8px;"><span>Productos ${fmtMoney(base)} + delivery = Nuevo total</span><strong id="fdTotal">—</strong></div>
    </div>`;
}
export function enlazarDeliveryFijar(id, p) {
  const inp = document.getElementById("fdInput");
  if (!inp) return;
  const base = Number(p.total) || 0;
  if (dlvDraft.id === id && dlvDraft.v !== "") inp.value = dlvDraft.v;
  const act = () => {
    dlvDraft = { id, v: inp.value };
    const c = parseFloat(String(inp.value).replace(",", "."));
    const t = document.getElementById("fdTotal");
    if (t)
      t.textContent = Number.isFinite(c) && c >= 0 ? fmtMoney(base + c) : "—";
  };
  inp.addEventListener("input", act);
  act();
  document
    .getElementById("fdEnviar")
    ?.addEventListener("click", () => fijarDeliveryPedido(id, p));
}
async function fijarDeliveryPedido(id, p) {
  const c = parseFloat(
    String(document.getElementById("fdInput")?.value).replace(",", "."),
  );
  if (!Number.isFinite(c) || c < 0 || c > 500)
    return showToast("Precio de delivery inválido", true);
  const prev = p.delivery_pendiente;
  if (!prev || prev.estado === "aceptado") return;
  const costo = +c.toFixed(2);
  const totalProp = +((Number(p.total) || 0) + costo).toFixed(2);
  try {
    await updateDoc(
      tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "pedidos", id),
      {
        delivery_pendiente: {
          estado: "propuesto",
          costo,
          total_propuesto: totalProp,
          propuesto_en: serverTimestamp(),
        },
      },
    );
    dlvDraft = { id: null, v: "" };
    showToast(`🛵 Delivery ${fmtMoney(costo)} enviado al cliente`);
    notificarDeliveryAlCliente(p, costo, totalProp);
  } catch (e) {
    console.error(e);
    showToast("❌ No se pudo enviar el precio", true);
  }
}
async function notificarDeliveryAlCliente(p, costo, total) {
  const idUser = p?.cliente?.id_cliente;
  if (!URL_NOTIFICAR_CLIENTE || !idUser) return;
  try {
    await fetch(URL_NOTIFICAR_CLIENTE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id_user: idUser,
        title: APP.bizNombreGlobal || "Geinz",
        body: `El delivery cuesta ${fmtMoney(costo)}. Nuevo total ${fmtMoney(total)}. Entra a tu pedido para aceptarlo.`,
        logo: APP.bizLogoUrl || "",
        id_tienda: APP.tiendaId || "",
        tipo_notificacion: "logo",
        prioridad: "high",
      }),
    });
  } catch (e) {
    console.warn("No se pudo notificar el delivery:", e);
  }
}
let dlvOkStyle;

export function iniciarDeliveryPorFijar() {
  dlvOkStyle = document.createElement("style");
  dlvOkStyle.textContent = cssDeliveryPorFijar();
  document.head.appendChild(dlvOkStyle);
}
