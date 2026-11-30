import { tiendaDoc } from "../../../rutas/rutas.js";
import { topActionsEl } from "../controles/auto-rechazo.js";
import { importarCss } from "../nucleo/css.js";
import { APP } from "../nucleo/estado.js";
import { PLAN_PED } from "../nucleo/sesion.js";
import { showToast } from "../nucleo/utilidades.js";
import { updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const cssAjusteTiempos = importarCss(import.meta.url, "./ajuste-tiempos.css");

/* ══════════════ TIEMPOS ESTIMADOS ══════════════ */
export function getTiemposCfg() {
  const t = APP.bizDataGlobal?.tiempos_estimados || {};

  const rango = (r, dMin, dMax) => ({
    min: Number(r?.min) || dMin,
    max: Number(r?.max) || dMax,
  });
  return {
    activo: PLAN_PED.tiempos && t.activo !== false,
    delivery: rango(t.delivery, 20, 30),
    recojo: rango(t.recojo, 10, 15),
  };
}

/* ── Atajos de tiempo por sección ── */
const PRESETS_DEL = [
  [20, 30],
  [30, 45],
  [45, 60],
];
const PRESETS_REC = [
  [10, 15],
  [15, 25],
  [20, 30],
];

let tmpOv;
export let tmpBtn;

function atInyectarEstilos() {
  if (document.getElementById("at-styles")) return;
  const st = document.createElement("style");
  st.id = "at-styles";
  st.textContent = cssAjusteTiempos();
  document.head.appendChild(st);
}

/* HTML de una sección (Delivery o Recojo). Los ids se mantienen: tmpDelMin, tmpDelMax, tmpRecMin, tmpRecMax */
function seccionHtml(icono, titulo, pref, presets) {
  return `
    <section class="at-sec" data-sec="${pref}">
      <div class="at-sec-h"><span>${icono}</span>${titulo}</div>
      <div class="at-range">
        <div class="at-field">
          <label for="tmp${pref}Min">Desde</label>
          <div class="at-inwrap">
            <input type="number" id="tmp${pref}Min" class="at-inp" min="1" inputmode="numeric">
            <span class="at-unit">min</span>
          </div>
        </div>
        <span class="at-sep">a</span>
        <div class="at-field">
          <label for="tmp${pref}Max">Hasta</label>
          <div class="at-inwrap">
            <input type="number" id="tmp${pref}Max" class="at-inp" min="1" inputmode="numeric">
            <span class="at-unit">min</span>
          </div>
        </div>
      </div>
      <div class="at-chips">
        ${presets
          .map(
            ([a, b]) =>
              `<button type="button" class="at-chip" data-min="${a}" data-max="${b}">${a}–${b} min</button>`,
          )
          .join("")}
      </div>
    </section>`;
}

/* Crea el modal la primera vez que se abre (así el CSS ya está cargado) */
function crearModal() {
  if (tmpOv) return;
  atInyectarEstilos();

  tmpOv = document.createElement("div");
  tmpOv.className = "at-ov";
  tmpOv.setAttribute("role", "dialog");
  tmpOv.setAttribute("aria-modal", "true");
  tmpOv.setAttribute("aria-labelledby", "atTitulo");
  tmpOv.innerHTML = `
  <div class="at-box">
    <div class="at-head">
      <div class="at-ico">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9.5 2.5h5"/>
        </svg>
      </div>
      <div class="at-ttl">
        <h3 id="atTitulo">Tiempos estimados</h3>
        <p>Este rango se le muestra al cliente al confirmar su pedido. Podrás cambiarlo en cada pedido cuando lo aceptes.</p>
      </div>
      <button type="button" class="at-x" data-x aria-label="Cerrar">✕</button>
    </div>

    <label class="at-toggle">
      <span>Mostrar tiempo al cliente</span>
      <input type="checkbox" id="tmpActivo">
      <span class="at-sw"></span>
    </label>

    <div class="at-secs">
      ${seccionHtml("🛵", "Delivery", "Del", PRESETS_DEL)}
      ${seccionHtml("🏬", "Recojo en local", "Rec", PRESETS_REC)}
    </div>

    <p class="at-err" id="atErr" aria-live="polite"></p>
    <button type="button" class="at-save" id="tmpGuardar">Guardar cambios</button>
  </div>`;
  document.body.appendChild(tmpOv);

  const box = tmpOv.querySelector(".at-box");
  const errEl = tmpOv.querySelector("#atErr");
  const $ = (id) => tmpOv.querySelector("#" + id);
  const inputs = [...tmpOv.querySelectorAll(".at-inp")];

  const marcarChips = () => {
    tmpOv.querySelectorAll(".at-sec").forEach((sec) => {
      const pref = sec.dataset.sec;
      const mn = Number($("tmp" + pref + "Min").value);
      const mx = Number($("tmp" + pref + "Max").value);
      sec.querySelectorAll(".at-chip").forEach((c) =>
        c.classList.toggle(
          "on",
          Number(c.dataset.min) === mn && Number(c.dataset.max) === mx,
        ),
      );
    });
  };
  const limpiarError = () => {
    errEl.textContent = "";
    inputs.forEach((i) => i.classList.remove("err"));
  };
  const cerrar = () => tmpOv.classList.remove("show");

  /* Atajos */
  tmpOv.querySelectorAll(".at-chip").forEach((c) =>
    c.addEventListener("click", () => {
      const pref = c.closest(".at-sec").dataset.sec;
      $("tmp" + pref + "Min").value = c.dataset.min;
      $("tmp" + pref + "Max").value = c.dataset.max;
      limpiarError();
      marcarChips();
    }),
  );
  inputs.forEach((i) =>
    i.addEventListener("input", () => {
      limpiarError();
      marcarChips();
    }),
  );

  /* Interruptor: atenúa las secciones cuando está apagado */
  $("tmpActivo").addEventListener("change", () =>
    box.classList.toggle("off", !$("tmpActivo").checked),
  );

  /* Cerrar */
  tmpOv.addEventListener("click", (e) => {
    if (e.target === tmpOv || e.target.hasAttribute("data-x")) cerrar();
  });
  document.addEventListener("keydown", (e) => {
    if (!tmpOv.classList.contains("show")) return;
    if (e.key === "Escape") cerrar();
    else if (e.key === "Enter" && e.target.classList?.contains("at-inp")) {
      e.preventDefault();
      $("tmpGuardar").click();
    }
  });

  /* Guardar */
  const btnGuardar = $("tmpGuardar");
  btnGuardar.addEventListener("click", async () => {
    const n = (id) => Math.max(1, Math.round(Number($(id).value) || 1));
    const delivery = { min: n("tmpDelMin"), max: n("tmpDelMax") };
    const recojo = { min: n("tmpRecMin"), max: n("tmpRecMax") };

    const malDel = delivery.max < delivery.min;
    const malRec = recojo.max < recojo.min;
    if (malDel || malRec) {
      limpiarError();
      errEl.textContent = "El máximo no puede ser menor que el mínimo";
      if (malDel) $("tmpDelMax").classList.add("err");
      if (malRec) $("tmpRecMax").classList.add("err");
      box.classList.remove("shake");
      void box.offsetWidth; // reinicia la animación
      box.classList.add("shake");
      return showToast("El máximo no puede ser menor que el mínimo", true);
    }

    const cfg = { activo: $("tmpActivo").checked, delivery, recojo };
    btnGuardar.disabled = true;
    try {
      await updateDoc(tiendaDoc(APP.localidad, "tiendas", APP.tiendaId), {
        tiempos_estimados: cfg,
      });
      APP.bizDataGlobal = {
        ...(APP.bizDataGlobal || {}),
        tiempos_estimados: cfg,
      };
      cerrar();
      showToast("⏱️ Tiempos guardados");
    } catch (e) {
      console.error(e);
      showToast("❌ No se pudo guardar", true);
    } finally {
      btnGuardar.disabled = false;
    }
  });
}

function abrirAjusteTiempos() {
  crearModal();
  const c = getTiemposCfg();
  const $ = (id) => tmpOv.querySelector("#" + id);
  $("tmpActivo").checked = c.activo;
  $("tmpDelMin").value = c.delivery.min;
  $("tmpDelMax").value = c.delivery.max;
  $("tmpRecMin").value = c.recojo.min;
  $("tmpRecMax").value = c.recojo.max;
  tmpOv.querySelector(".at-box").classList.toggle("off", !c.activo);
  $("atErr").textContent = "";
  tmpOv.querySelectorAll(".at-inp").forEach((i) => i.classList.remove("err"));
  tmpOv.querySelectorAll(".at-sec").forEach((sec) => {
    const pref = sec.dataset.sec;
    const mn = Number($("tmp" + pref + "Min").value);
    const mx = Number($("tmp" + pref + "Max").value);
    sec.querySelectorAll(".at-chip").forEach((ch) =>
      ch.classList.toggle(
        "on",
        Number(ch.dataset.min) === mn && Number(ch.dataset.max) === mx,
      ),
    );
  });
  requestAnimationFrame(() => tmpOv.classList.add("show"));
}

export function iniciarAjusteTiempos() {
  // Botón en la barra superior (muévelo a tu HTML si prefieres)
  tmpBtn = document.createElement("button");
  tmpBtn.type = "button";
  tmpBtn.className = "oc-btn ghost";
  tmpBtn.textContent = "⏱️ Tiempos";
  tmpBtn.addEventListener("click", abrirAjusteTiempos);
  (topActionsEl || document.body).appendChild(tmpBtn);
}