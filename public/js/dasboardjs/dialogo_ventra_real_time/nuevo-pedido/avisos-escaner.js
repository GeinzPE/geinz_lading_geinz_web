import { importarCss } from "../nucleo/css.js";
import { ensureAudio } from "../sonidos/alarmas.js";

const cssAvisosEscaner = importarCss(import.meta.url, "./avisos-escaner.css");

let npNfStyle;

let _npNfTimer;
function npNoEncontrado(code) {
  let ov = document.getElementById("npNoEncontrado");
  if (!ov) {
    ov = document.createElement("div");
    ov.id = "npNoEncontrado";
    ov.innerHTML = `
      <div class="np-nf-box">
        <div class="np-nf-ico">🚫</div>
        <div class="np-nf-title">Ese producto no existe</div>
        <div class="np-nf-code"></div>
      </div>`;
    ov.addEventListener("click", () => {
      clearTimeout(_npNfTimer);
      ov.classList.remove("show");
    });
    document.body.appendChild(ov);
  }
  ov.querySelector(".np-nf-code").textContent = code || "";

  // reinicia la animación si se escanea otro código seguido
  const box = ov.querySelector(".np-nf-box");
  box.style.animation = "none";
  void box.offsetWidth;
  box.style.animation = "";

  ov.classList.add("show");
  clearTimeout(_npNfTimer);
  _npNfTimer = setTimeout(() => ov.classList.remove("show"), 1500);
}
/* ══════ Sonido de confirmación del escáner ══════ */
export function npBeep(ok) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const o = ctx.createOscillator(),
    g = ctx.createGain();
  o.frequency.value = ok ? 1200 : 220;
  o.type = ok ? "sine" : "sawtooth";
  g.gain.setValueAtTime(0.12, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(
    0.001,
    ctx.currentTime + (ok ? 0.12 : 0.35),
  );
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + (ok ? 0.13 : 0.36));
}

export function iniciarAvisosEscaner() {
  /* ══════ Cartel central: producto no encontrado ══════ */
  npNfStyle = document.createElement("style");
  npNfStyle.textContent = cssAvisosEscaner();
  document.head.appendChild(npNfStyle);
}
