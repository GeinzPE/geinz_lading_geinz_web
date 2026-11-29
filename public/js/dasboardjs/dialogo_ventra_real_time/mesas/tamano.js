import { APP } from "../nucleo/estado.js";
import { renderMesaGrid } from "./grid.js";

/* ══════════════ Tamaño de los recuadros de mesa (ajustable, se recuerda) ══════════════ */
const MESA_SIZES = {
  chico: { col: 170, h: 150 },
  mediano: { col: 210, h: 168 },
  grande: { col: 270, h: 208 },
};
let mesaSize;

function aplicarMesaSize() {
  const cfg = MESA_SIZES[mesaSize] || MESA_SIZES.mediano;
  document.documentElement.dataset.mesaSize = mesaSize;
  document.documentElement.style.setProperty("--mesa-size", cfg.col + "px");
  document.documentElement.style.setProperty("--mesa-h", cfg.h + "px");
  document.querySelectorAll("#mesaSizeCtrl .ms-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.size === mesaSize);
  });
}
let resizeDebounce;

export function iniciarTamano() {
  mesaSize = localStorage.getItem("geinz_mesa_size") || "mediano";
  aplicarMesaSize();
  window.addEventListener("resize", () => {
    clearTimeout(resizeDebounce);
    resizeDebounce = setTimeout(() => {
      if (APP.originFilter === "mesa") renderMesaGrid();
    }, 150);
  });
  document.getElementById("mesaSizeCtrl").addEventListener("click", (e) => {
    const btn = e.target.closest(".ms-btn");
    if (!btn) return;
    mesaSize = btn.dataset.size;
    localStorage.setItem("geinz_mesa_size", mesaSize);
    aplicarMesaSize();
  });
}
