import { SND_NUEVO_PEDIDO } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { showToast } from "../nucleo/utilidades.js";
import { colaAlarmas, ensureAudio, playSoundOnce } from "../sonidos/alarmas.js";

export let bellBtn;

function paintBell() {
  bellBtn.classList.toggle("on", APP.soundEnabled);
  bellBtn.innerHTML =
    (APP.soundEnabled ? "🔔" : "🔕") +
    `<span class="bell-dot" id="bellDot"></span>`;
}

export function iniciarCampana() {
  /* ══════════════ Botón de campana: sonido + permiso de notificaciones ══════════════ */
  bellBtn = document.getElementById("bellBtn");
  paintBell();

  bellBtn.addEventListener("click", async () => {
    APP.soundEnabled = !APP.soundEnabled;
    localStorage.setItem("geinz_sound_enabled", APP.soundEnabled ? "1" : "0");
    paintBell();
    if (APP.soundEnabled) {
      ensureAudio();
      playSoundOnce(SND_NUEVO_PEDIDO); // beep de confirmación, ya no pasa por la cola de pedidos
      if (window.Notification && Notification.permission === "default") {
        try {
          await Notification.requestPermission();
        } catch {}
      }
      showToast("🔔 Notificaciones de sonido activadas");
    } else {
      // Corta cualquier alarma sonando y vacía la cola de pedidos pendientes
      colaAlarmas.length = 0;
      if (APP.alarmaActual) {
        APP.alarmaActual.audio.pause();
        APP.alarmaActual.audio.currentTime = 0;
        APP.alarmaActual = null;
      }
      showToast("🔕 Notificaciones de sonido desactivadas");
    }
  });
}
