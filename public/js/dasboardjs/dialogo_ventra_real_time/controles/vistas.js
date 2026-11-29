import { actualizarBadgeWhatsapp } from "../notificaciones/notificaciones.js";
import { APP } from "../nucleo/estado.js";
import { renderBoard } from "../pedidos/tablero.js";
import { sincronizarBotonesWa } from "../ui/botones-whatsapp.js";
import { autorejPop } from "./auto-rechazo.js";
import { autoresBtn, autoresPop } from "./auto-reservas.js";
import { actualizarVisibilidadDeli } from "./tarifa-delivery.js";

/* ══════════════ Control de filtro de origen (Todos / WhatsApp / Mesas) ══════════════
           Esto SOLO filtra en el cliente sobre lo que ya trajo la query de fecha — no requiere
           una nueva suscripción a Firestore, porque el volumen ya está acotado por fecha. */
const VISTAS = {
  whatsapp: { board: true, tabs: true, mesas: false, directo: false },
  mesa: { board: false, tabs: false, mesas: true, directo: false },
  directo: { board: false, tabs: false, mesas: false, directo: true },
};

export function aplicarVista(origen) {
  const v = VISTAS[origen] || VISTAS.whatsapp;
  const set = (id, show, displayMostrado = "") => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle("vista-oculta", !show);
    el.style.display = show ? displayMostrado : ""; // quita el inline viejo
  };
  set("board", v.board);
  set("statusTabs", v.tabs);
  set("mesasStripWrap", v.mesas, "flex");
  set("nuevoPedidoWrap", v.directo, "flex");

  // En "Nuevo pedido" solo quedan las pestañas de origen
  document
    .querySelector(".head-top")
    ?.classList.toggle("vista-oculta", v.directo); // configuración y campanita

  // En "Mesas" se oculta Configuración (la campana sigue visible)
  // #cfgBtn aún puede no existir cuando se llama por primera vez: todo con ?.
  document
    .getElementById("cfgBtn")
    ?.parentElement?.classList.toggle("vista-oculta", v.mesas);

  // Buscador por código: oculto en "Nuevo pedido" y en "Mesas"
  document
    .getElementById("pedidoSearchWrap")
    ?.classList.toggle("vista-oculta", v.directo || v.mesas);

  if (v.directo || v.mesas)
    document.getElementById("cfgPanel")?.classList.remove("show");

  // Auto-liberación de reservas: su contenedor vive en .mesas-panel-head
  const autoresWrap = document
    .getElementById("autoresBtn")
    ?.closest(".autorej-wrap");
  if (autoresWrap) {
    if (v.mesas) {
      const head = document.querySelector(".mesas-panel-head");
      if (head && autoresWrap.parentElement !== head)
        head.appendChild(autoresWrap);
    }
    autoresWrap.classList.toggle("vista-oculta", !v.mesas);
  }

  document.getElementById("mesaEmptyBanner")?.classList.add("vista-oculta");
  sincronizarBotonesWa();
}
export let originBar;
let mesasStripWrap;

export function iniciarVistas() {
  aplicarVista("whatsapp");
  originBar = document.getElementById("originBar");
  mesasStripWrap = document.getElementById("mesasStripWrap");

  originBar.querySelectorAll(".origin-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      APP.originFilter = chip.dataset.origin;
      originBar
        .querySelectorAll(".origin-chip")
        .forEach((c) => c.classList.toggle("active", c === chip));
      actualizarVisibilidadDeli();
      aplicarVista(APP.originFilter);
      // El auto-rechazo por tiempo es una funcionalidad exclusiva de WhatsApp
      const autorejWrapEl = document
        .getElementById("autorejBtn")
        ?.closest(".autorej-wrap");
      if (autorejWrapEl)
        autorejWrapEl.style.display =
          APP.originFilter === "mesa" ? "none" : "block";
      if (APP.originFilter === "mesa") autorejPop.classList.remove("show");
      // El auto-liberación de reservas es exclusiva de Mesas
      if (autoresBtn)
        autoresBtn.style.display =
          APP.originFilter === "mesa" ? "inline-flex" : "none";
      if (APP.originFilter !== "mesa") autoresPop.classList.remove("show");

      if (APP.originFilter === "whatsapp") {
        APP.whatsappUnseen = 0;
        actualizarBadgeWhatsapp();
      }
      renderBoard();
    });
  });
}