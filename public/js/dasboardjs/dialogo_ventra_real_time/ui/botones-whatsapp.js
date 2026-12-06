import { importarCss } from "../nucleo/css.js";
import { APP } from "../nucleo/estado.js";

const cssBotonesWhatsapp = importarCss(
  import.meta.url,
  "./botones-whatsapp.css",
);

let wa2Style;
let waBtns;

export function sincronizarBotonesWa() {
  const on = APP.originFilter === "whatsapp";
  const w = document.getElementById("waTopBtns");
  if (w) w.style.display = on ? "flex" : "none";
  const t = document.getElementById("tabsToggleBtn");
  if (t) t.style.display = on ? "flex" : "none";
  // El escáner de pedidos solo sirve con el dashboard completo:
  // en modo "solo WhatsApp" no hay QR ni seguimiento que escanear.
  document
    .getElementById("waScanBtn")
    ?.classList.toggle(
      "vista-oculta",
      APP.bizDataGlobal?.pedidos_por_whatsapp === true,
    );
}

export function iniciarBotonesWhatsapp() {
  /* ══════ Escanear pedido + filtro de fecha (WhatsApp / carrito) ══════ */
  wa2Style = document.createElement("style");
  wa2Style.textContent = cssBotonesWhatsapp();
  document.head.appendChild(wa2Style);

  // si el reloj queda solo en su contenedor, lo ocultamos también
  (function () {
    const p = document.getElementById("clockTime")?.parentElement;
    if (
      p &&
      [...p.children].every((c) => c.id === "clockTime" || c.id === "clockDate")
    )
      p.style.display = "none";
  })();

  waBtns = document.createElement("div");
  waBtns.id = "waTopBtns";
  waBtns.style.cssText =
    "display:flex;gap:8px;align-items:center;flex:0 0 auto;";
  waBtns.innerHTML = `
  <button type="button" class="autorej-btn" id="waScanBtn"><span class="ico">📷</span><span class="lbl-text">Escanear</span></button>
  <button type="button" class="autorej-btn" id="waFechaBtn"><span class="ico">📅</span><span class="lbl-text" id="waFechaLbl">Hoy</span></button>`;
  document
    .querySelector(".head-right")
    ?.insertBefore(waBtns, document.getElementById("bellBtn"));
  sincronizarBotonesWa();
}
