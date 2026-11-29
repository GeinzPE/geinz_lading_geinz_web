import { aplicarEstadoGrupal } from "../mesas/grupos.js";
import { NuevoPedido } from "../nuevo-pedido/nuevo-pedido.js";

export function iniciarNuevoPedidoDialogos() {
  /* ══════ Diálogos (se inyectan solos, no tocas el HTML) ══════ */
  document.body.insertAdjacentHTML(
    "beforeend",
    `
<div id="npDetOverlay" class="np-opt-overlay"><div class="np-opt-modal np-det-modal"><button class="np-det-x" id="npDetX">✕</button><div id="npDetBody"></div></div></div>
<div id="npCamOverlay" class="np-opt-overlay"><div class="np-opt-modal np-cam-box">
  <div class="np-opt-head"><span>📷 Escanear código</span><button id="npCamX">✕</button></div>
  <div class="np-cam-wrap"><video id="npCamVideo" playsinline muted></video><div class="np-cam-line"></div></div>
  <p class="np-cam-hint">Apunta al código de barras. Puedes escanear varios seguidos.</p></div></div>
<div id="npPairOverlay" class="np-opt-overlay"><div class="np-opt-modal np-pair-box">
  <div class="np-opt-head"><span>📱 Celular como escáner</span><button id="npPairX">✕</button></div>
  <div id="npPairBody"></div></div></div>`,
  );

  document.getElementById("npDetX").onclick = () => NuevoPedido.cerrarDetalle();
  document.getElementById("npDetOverlay").addEventListener("click", (e) => {
    if (e.target.id === "npDetOverlay") NuevoPedido.cerrarDetalle();
  });
  document.getElementById("npPairX").onclick = () =>
    document.getElementById("npPairOverlay").classList.remove("show");
}

export function iniciarNuevoPedidoDialogos2() {
  document.getElementById("npOptOverlay")?.addEventListener("click", (e) => {
    if (e.target.id === "npOptOverlay") NuevoPedido.cerrarOpciones();
  });
  document
    .getElementById("npOptConfirm")
    ?.addEventListener("click", () => NuevoPedido.confirmarOpciones());

  document
    .getElementById("mesasGrupoReservarBtn")
    ?.addEventListener("click", () => aplicarEstadoGrupal("reservada"));
}
