import { APP } from "../nucleo/estado.js";
import { renderBoard } from "../pedidos/tablero.js";
import {
  iniciarBadgesOrigen,
  mesasNuevas,
  pintarBadgesOrigen,
} from "../ui/badges-origen.js";
import { sincronizarBotonesWa } from "../ui/botones-whatsapp.js";
import { autorejPop } from "./auto-rechazo.js";
import { modoSoloWhatsapp, mostrarPanelSoloWa } from "../pedidos/solo-whatsapp.js";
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
  // Negocio en modo "solo WhatsApp": sin Kanban ni buscador, solo tarjetas
  const soloWa = origen !== "mesa" && origen !== "directo" && modoSoloWhatsapp();
  mostrarPanelSoloWa(soloWa);
  set("board", v.board && !soloWa);
  set("statusTabs", v.tabs && !soloWa);
  set("mesasStripWrap", v.mesas, "flex");
  set("nuevoPedidoWrap", v.directo, "flex");

  // En "Nuevo pedido" solo quedan las pestañas de origen
  document
    .querySelector(".head-top")
    ?.classList.toggle("vista-oculta", v.directo); // configuración y campanita

  // En "Mesas" se oculta Configuración
  // #cfgBtn aún puede no existir cuando se llama por primera vez: todo con ?.
  document
    .getElementById("cfgBtn")
    ?.parentElement?.classList.toggle("vista-oculta", v.mesas);

  // La campanita es solo de WhatsApp / carrito: se oculta en Mesas
  document.getElementById("bellBtn")?.classList.toggle("vista-oculta", v.mesas);

  // Buscador por código: oculto en "Nuevo pedido" y en "Mesas"
  document
    .getElementById("pedidoSearchWrap")
    ?.classList.toggle("vista-oculta", v.directo || v.mesas || soloWa);

  if (v.directo || v.mesas)
    document.getElementById("cfgPanel")?.classList.remove("show");

  // Auto-liberación de reservas: ahora se configura dentro de "Config. mesas",
  // así que el botón viejo queda siempre oculto.
  document
    .getElementById("autoresBtn")
    ?.closest(".autorej-wrap")
    ?.classList.add("vista-oculta");

  document.getElementById("mesaEmptyBanner")?.classList.add("vista-oculta");
  sincronizarBotonesWa();
}
export let originBar;
let mesasStripWrap;

export function iniciarVistas() {
  aplicarVista("whatsapp");
  // Cuando se carga o cambia la config del negocio (modo de pedidos), se repinta la vista
  window.addEventListener("geinz:modo-pedidos", () =>
    aplicarVista(APP.originFilter || "whatsapp"),
  );
  originBar = document.getElementById("originBar");
  mesasStripWrap = document.getElementById("mesasStripWrap");

  // Globitos con la cantidad de pedidos sin atender en cada pestaña
  iniciarBadgesOrigen();
  pintarBadgesOrigen();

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
      if (autoresBtn) autoresBtn.style.display = "none";
      autoresPop.classList.remove("show");

      if (APP.originFilter === "mesa") mesasNuevas.clear();
      renderBoard();
      pintarBadgesOrigen();
    });
  });
}