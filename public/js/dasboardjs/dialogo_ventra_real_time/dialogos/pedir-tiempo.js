import { importarCss } from "../nucleo/css.js";
import { showToast } from "../nucleo/utilidades.js";
import { getTiemposCfg } from "./ajuste-tiempos.js";

const cssPedirTiempo = importarCss(import.meta.url, "./pedir-tiempo.css");

/* ── Modal al aceptar un pedido: pide/ajusta el tiempo ── */
/* ============================================================
   pedirTiempo(p) — modal moderno "¿Cuánto se demorará?"
   - El CSS se inyecta solo (una vez). No necesitas tocar tu .css
   - Usa clases pt-* para no chocar con dlv-ov / deli-inp / etc.
   - Devuelve: {min,max} | {} (mantener) | null (cerrar/cancelar)
   ============================================================ */

function ptInyectarEstilos() {
  if (document.getElementById("pt-styles")) return;
  const st = document.createElement("style");
  st.id = "pt-styles";
  st.textContent = cssPedirTiempo();
  document.head.appendChild(st);
}

export function pedirTiempo(p) {
  return new Promise((resolve) => {
    ptInyectarEstilos();

    const cfg = getTiemposCfg();
    const esDelivery = p.cliente?.tipo_entrega === "Delivery";
    const base = p.tiempo_estimado || (esDelivery ? cfg.delivery : cfg.recojo);

    const presets = [
      [10, 20],
      [20, 30],
      [30, 45],
      [45, 60],
    ];

    const ov = document.createElement("div");
    ov.className = "pt-ov";
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.setAttribute("aria-labelledby", "ptTitulo");
    ov.innerHTML = `
      <div class="pt-box">
        <div class="pt-head">
          <div class="pt-ico">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9.5 2.5h5"/>
            </svg>
          </div>
          <div class="pt-ttl">
            <h3 id="ptTitulo">¿Cuánto se demorará?</h3>
            <p>Se lo mostramos al cliente en su seguimiento.</p>
          </div>
          <button type="button" class="pt-x" data-x aria-label="Cerrar">✕</button>
        </div>

        <span class="pt-tag">${esDelivery ? "🛵 Delivery" : "🏬 Recojo"}</span>

        <div class="pt-range">
          <div class="pt-field">
            <label for="ptMin">Desde</label>
            <div class="pt-inwrap">
              <input type="number" id="ptMin" class="pt-inp" min="1" inputmode="numeric" value="${base.min}">
              <span class="pt-unit">min</span>
            </div>
          </div>
          <span class="pt-sep">a</span>
          <div class="pt-field">
            <label for="ptMax">Hasta</label>
            <div class="pt-inwrap">
              <input type="number" id="ptMax" class="pt-inp" min="1" inputmode="numeric" value="${base.max}">
              <span class="pt-unit">min</span>
            </div>
          </div>
        </div>

        <div class="pt-chips">
          ${presets
            .map(
              ([a, b]) =>
                `<button type="button" class="pt-chip" data-min="${a}" data-max="${b}">${a}–${b} min</button>`,
            )
            .join("")}
        </div>

        <p class="pt-err" id="ptErr" aria-live="polite"></p>

        <div class="pt-actions">
          <button type="button" class="pt-btn primary" id="ptOk">Confirmar y aceptar</button>
          <button type="button" class="pt-btn ghost" id="ptKeep">Mantener el tiempo actual</button>
        </div>
      </div>`;
    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add("show"));

    const box = ov.querySelector(".pt-box");
    const inMin = ov.querySelector("#ptMin");
    const inMax = ov.querySelector("#ptMax");
    const errEl = ov.querySelector("#ptErr");
    const chips = [...ov.querySelectorAll(".pt-chip")];

    const marcarChip = () => {
      chips.forEach((c) =>
        c.classList.toggle(
          "on",
          Number(c.dataset.min) === Number(inMin.value) &&
            Number(c.dataset.max) === Number(inMax.value),
        ),
      );
    };
    const limpiarError = () => {
      errEl.textContent = "";
      inMin.classList.remove("err");
      inMax.classList.remove("err");
    };

    let cerrado = false;
    const cerrar = (val) => {
      if (cerrado) return;
      cerrado = true;
      document.removeEventListener("keydown", onKey);
      ov.classList.remove("show");
      setTimeout(() => ov.remove(), 300);
      resolve(val);
    };

    const confirmar = () => {
      const min = Math.max(1, Math.round(Number(inMin.value) || 1));
      const max = Math.max(1, Math.round(Number(inMax.value) || 1));
      if (max < min) {
        errEl.textContent = "El máximo no puede ser menor que el mínimo";
        inMax.classList.add("err");
        box.classList.remove("shake");
        void box.offsetWidth; // reinicia la animación
        box.classList.add("shake");
        if (typeof showToast === "function")
          showToast("El máximo no puede ser menor que el mínimo", true);
        return;
      }
      cerrar({ min, max });
    };

    const onKey = (e) => {
      if (e.key === "Escape") cerrar(null);
      else if (e.key === "Enter") {
        e.preventDefault();
        confirmar();
      }
    };
    document.addEventListener("keydown", onKey);

    chips.forEach((c) =>
      c.addEventListener("click", () => {
        inMin.value = c.dataset.min;
        inMax.value = c.dataset.max;
        limpiarError();
        marcarChip();
      }),
    );
    [inMin, inMax].forEach((i) =>
      i.addEventListener("input", () => {
        limpiarError();
        marcarChip();
      }),
    );

    ov.addEventListener("click", (e) => {
      if (e.target === ov || e.target.hasAttribute("data-x")) cerrar(null);
    });
    ov.querySelector("#ptKeep").onclick = () => cerrar({});
    ov.querySelector("#ptOk").onclick = confirmar;

    marcarChip();
    setTimeout(() => {
      inMin.focus();
      inMin.select();
    }, 80);
  });
}
