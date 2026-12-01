// Render tienda (logo + color)  (líneas 2779-2909 del original)
import { estadoGlobal } from "./00-variables-compartidas.js";
import { mesaId, mesaNombre, mesaNumero } from "./01-config-de-enlaces.js";
import { actualizarTextoWhatsapp } from "./12-modal-inicia-sesion-registrate.js";
import { efectivoCollapse, setCollapseOpen } from "./22-modal-de-checkout-datos-del-cliente.js";
import { esCampana } from "./26-campanas-fisicas-el-servidor-cuenta-todo.js";

/* ══════════════ Render tienda (logo + color) ══════════════ */

function pintarMesaBadge() {
  if (!mesaId) return;
  const badge = document.getElementById("mesaBadge");
  const text = document.getElementById("mesaBadgeText");
  if (!badge || !text) return;
  text.textContent =
    mesaNombre || (mesaNumero ? `Mesa ${mesaNumero}` : "Mesa asignada");
  badge.classList.remove("hidden");
  badge.classList.add("flex");
}

const METODOS_PAGO_ORDEN = [
  "yape",
  "plin",
  "efectivo",
  "visa_mastercard",
  "agora",
];

const METODOS_PAGO_CONFIG = {
  yape: { label: "Yape", icon: "../../img/yape_logo.webp" },
  plin: { label: "Plin", icon: "../../img/logo_plin.webp" },
  efectivo: { label: "Efectivo", icon: "../../img/efectivo_logo.webp" },
  visa_mastercard: {
    label: "Visa / Mastercard",
    icon: "../../img/visa_logo.webp",
  },
  agora: { label: "Agora", icon: "../../img/logo_agora.webp" },
};

function renderMetodosPago(biz) {
  const wrap = document.getElementById("pagoToggle");
  if (!wrap) return;

  const metodos = biz?.metodos_pago;
  let habilitados = [];

  if (metodos && typeof metodos === "object") {
    habilitados = METODOS_PAGO_ORDEN.filter(
      (key) => metodos[key]?.enable === true,
    );
  }

  // Compatibilidad con negocios viejos que todavía no tienen "metodos_pago"
  if (!habilitados.length) {
    habilitados = ["yape", "efectivo"];
  }

  wrap.innerHTML = "";
  habilitados.forEach((key, idx) => {
    const cfg = METODOS_PAGO_CONFIG[key] || {
      label: key,
      icon: "../img/pagos/generico.png",
    };
    const opt = document.createElement("div");
    opt.className = "toggle-opt" + (idx === 0 ? " active" : "");
    opt.dataset.val = cfg.label;
    opt.dataset.key = key;
    opt.innerHTML = `
      <img src="${cfg.icon}" alt="${cfg.label}" class="pago-icon"
           onerror="this.style.display='none'">
      <span>${cfg.label}</span>
    `;
    if (idx === 0) opt.style.background = "rgb(var(--dr),var(--dg),var(--db))";
    wrap.appendChild(opt);
  });
  const primero = habilitados[0] || "efectivo";
  estadoGlobal.metodoPagoKey = primero;
  estadoGlobal.metodoPago = (METODOS_PAGO_CONFIG[primero] || { label: primero }).label;
  setCollapseOpen(efectivoCollapse, estadoGlobal.metodoPagoKey === "efectivo");
  actualizarTextoWhatsapp();
}

function aplicarModeloNegocio(biz) {
  if (esCampana()) return;
  // En modo mesa (QR / dine-in) no aplica
  if (mesaId) return;
  if (biz?.delivery?.hace === false) return;

  const esSoloDelivery = estadoGlobal.tipoTiendaFisica === false;
  const pickupBtn = document.querySelector(
    '#entregaToggle .toggle-opt[data-val="Recojo en local"]',
  );
  const entregaToggle = document.getElementById("entregaToggle");
  const bannerEl = document.getElementById("soloDeliveryBanner");
  const direccionEl = document.getElementById("direccionCollapse");

  if (esSoloDelivery) {
    if (pickupBtn) pickupBtn.style.setProperty("display", "none", "important");
    entregaToggle?.style.setProperty("grid-template-columns", "1fr");
    estadoGlobal.tipoEntrega = "Delivery";
    document.querySelectorAll("#entregaToggle .toggle-opt").forEach((o) => {
      const active = o.dataset.val === "Delivery";
      o.classList.toggle("active", active);
      o.style.background = active ? "rgb(var(--dr),var(--dg),var(--db))" : "";
    });
    if (direccionEl) {
      direccionEl.classList.remove("hidden", "acc-collapse", "open");
      direccionEl.style.setProperty("display", "block", "important");
      direccionEl.style.setProperty("max-height", "none", "important");
      direccionEl.style.setProperty("opacity", "1", "important");
      direccionEl.style.setProperty("overflow", "visible", "important");
      direccionEl.style.setProperty("margin-top", "4px", "important");

      const inner = direccionEl.querySelector(".collapse-inner");
      if (inner) {
        inner.style.setProperty("display", "block", "important");
        inner.style.setProperty("overflow", "visible", "important");
      }
    }
    if (bannerEl) bannerEl.classList.remove("hidden");
  } else {
    if (pickupBtn) pickupBtn.style.removeProperty("display");
    entregaToggle?.style.removeProperty("grid-template-columns");
    if (bannerEl) bannerEl.classList.add("hidden");

    if (direccionEl) {
      direccionEl.style.removeProperty("display");
      direccionEl.style.removeProperty("max-height");
      direccionEl.style.removeProperty("opacity");
      direccionEl.style.removeProperty("overflow");
      direccionEl.style.removeProperty("margin-top");
      direccionEl.classList.add("acc-collapse");

      const inner = direccionEl.querySelector(".collapse-inner");
      if (inner) {
        inner.style.removeProperty("display");
        inner.style.removeProperty("overflow");
      }

      setCollapseOpen(direccionEl, estadoGlobal.tipoEntrega === "Delivery");
    }
  }
}

export { METODOS_PAGO_CONFIG, METODOS_PAGO_ORDEN, aplicarModeloNegocio, pintarMesaBadge, renderMetodosPago };
