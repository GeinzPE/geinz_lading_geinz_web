import { importarCss } from "../nucleo/css.js";

const cssAjustesMovil = importarCss(import.meta.url, "./ajustes-movil.css");
const cssAjustesMovil2 = importarCss(import.meta.url, "./ajustes-movil-2.css");
const cssAjustesMovil3 = importarCss(import.meta.url, "./ajustes-movil-3.css");

let mobStyle;
let tgStyle;
let boardFix;

export function iniciarAjustesMovil() {
  mobStyle = document.createElement("style");
  mobStyle.textContent = cssAjustesMovil();
  document.head.appendChild(mobStyle);

  /* ══════ Estados plegables: botón junto al buscador ══════ */
  tgStyle = document.createElement("style");
  tgStyle.textContent = cssAjustesMovil2();
  document.head.appendChild(tgStyle);

  (function () {
    const tabs = document.getElementById("statusTabs");
    const wrap = document.querySelector(".pedido-search-wrap");
    if (!tabs || !wrap) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "tabsToggleBtn";
    btn.innerHTML = `<span>📋</span><span class="tg-txt">Estados</span>`;
    wrap.appendChild(btn);

    const abierto = localStorage.getItem("geinz_tabs_open") === "1"; // por defecto oculto
    tabs.classList.toggle("tabs-plegadas", !abierto);
    btn.classList.toggle("on", abierto);

    btn.addEventListener("click", () => {
      const ocultar = !tabs.classList.contains("tabs-plegadas");
      tabs.classList.toggle("tabs-plegadas", ocultar);
      btn.classList.toggle("on", !ocultar);
      localStorage.setItem("geinz_tabs_open", ocultar ? "0" : "1");
    });
  })();

  boardFix = document.createElement("style");
  boardFix.textContent = cssAjustesMovil3();
  document.head.appendChild(boardFix);
}
