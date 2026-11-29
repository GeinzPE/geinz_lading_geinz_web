import { APP } from "../nucleo/estado.js";
import { showToast } from "../nucleo/utilidades.js";
import { autoresBtn, autoresPop } from "./auto-reservas.js";

let autorejBtn;
export let autorejPop;
let autorejToggle;
let autorejMinutesInput;
let autorejVal;
let autorejSave;
export let topActionsEl;

function paintAutorejBtn() {
  autorejBtn.classList.toggle("on", APP.autoRejectEnabled);
  autorejVal.textContent = APP.autoRejectEnabled
    ? `${APP.autoRejectMinutes}m`
    : "Off";
}

export function iniciarAutoRechazo() {
  /* ══════════════ Control de auto-rechazo (popover) ══════════════ */
  autorejBtn = document.getElementById("autorejBtn");
  autorejPop = document.getElementById("autorejPop");
  autorejToggle = document.getElementById("autorejToggle");
  autorejMinutesInput = document.getElementById("autorejMinutes");
  autorejVal = document.getElementById("autorejVal");
  autorejSave = document.getElementById("autorejSave");

  topActionsEl = autorejBtn?.closest(".autorej-wrap")?.parentElement;
  if (topActionsEl) topActionsEl.classList.add("top-actions-scroll");
  autorejToggle.checked = APP.autoRejectEnabled;
  autorejMinutesInput.value = APP.autoRejectMinutes;
  paintAutorejBtn();

  autorejBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    autorejPop.classList.toggle("show");
    autoresPop.classList.remove("show");
  });
  document.addEventListener("click", (e) => {
    if (!autorejPop.contains(e.target) && e.target !== autorejBtn)
      autorejPop.classList.remove("show");
    if (!autoresPop.contains(e.target) && e.target !== autoresBtn)
      autoresPop.classList.remove("show");
  });
  autorejPop.addEventListener("click", (e) => e.stopPropagation());

  autorejSave.addEventListener("click", () => {
    const mins = Math.max(
      1,
      Math.min(120, Math.round(Number(autorejMinutesInput.value) || 5)),
    );
    autorejMinutesInput.value = mins;
    APP.autoRejectMinutes = mins;
    APP.autoRejectEnabled = autorejToggle.checked;
    localStorage.setItem("geinz_autorej_on", APP.autoRejectEnabled ? "1" : "0");
    localStorage.setItem("geinz_autorej_min", String(mins));
    paintAutorejBtn();
    autorejPop.classList.remove("show");
    showToast(
      APP.autoRejectEnabled
        ? `⏱️ Auto-rechazo activado: ${mins} min sin confirmar`
        : "⏱️ Auto-rechazo desactivado",
    );
  });
}
