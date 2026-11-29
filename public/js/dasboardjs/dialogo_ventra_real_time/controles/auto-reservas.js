import { APP } from "../nucleo/estado.js";
import { showToast } from "../nucleo/utilidades.js";
import { autorejPop } from "./auto-rechazo.js";

export let autoresBtn;
export let autoresPop;
let autoresToggle;
let autoresMinutesInput;
let autoresVal;
let autoresSave;

function paintAutoresBtn() {
  autoresBtn.classList.toggle("on", APP.autoResEnabled);
  autoresVal.textContent = APP.autoResEnabled
    ? `${APP.autoResMinutes}m`
    : "Off";
}

export function iniciarAutoReservas() {
  /* ══════════════ Control de auto-liberación de reservas (popover) ══════════════ */
  autoresBtn = document.getElementById("autoresBtn");
  autoresPop = document.getElementById("autoresPop");
  autoresToggle = document.getElementById("autoresToggle");
  autoresMinutesInput = document.getElementById("autoresMinutes");
  autoresVal = document.getElementById("autoresVal");
  autoresSave = document.getElementById("autoresSave");
}

export function iniciarAutoReservas2() {
  autoresToggle.checked = APP.autoResEnabled;
  autoresMinutesInput.value = APP.autoResMinutes;
  paintAutoresBtn();

  autoresBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    autoresPop.classList.toggle("show");
    autorejPop.classList.remove("show");
  });
  autoresPop.addEventListener("click", (e) => e.stopPropagation());

  autoresSave.addEventListener("click", () => {
    const mins = Math.max(
      1,
      Math.min(240, Math.round(Number(autoresMinutesInput.value) || 20)),
    );
    autoresMinutesInput.value = mins;
    APP.autoResMinutes = mins;
    APP.autoResEnabled = autoresToggle.checked;
    localStorage.setItem("geinz_autores_on", APP.autoResEnabled ? "1" : "0");
    localStorage.setItem("geinz_autores_min", String(mins));
    paintAutoresBtn();
    autoresPop.classList.remove("show");
    showToast(
      APP.autoResEnabled
        ? `🔔 Auto-liberación de reservas activada: ${mins} min sin ocupar`
        : "🔔 Auto-liberación de reservas desactivada",
    );
  });
}
