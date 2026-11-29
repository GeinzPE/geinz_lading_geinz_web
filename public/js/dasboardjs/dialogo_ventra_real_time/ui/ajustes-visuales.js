import { aplicarVisibilidadPorTipoTienda } from "../dialogos/config-mesas.js";
import { importarCss } from "../nucleo/css.js";

const cssAjustesVisuales = importarCss(
  import.meta.url,
  "./ajustes-visuales.css",
);
const cssAjustesVisuales2 = importarCss(
  import.meta.url,
  "./ajustes-visuales-2.css",
);
const cssAjustesVisuales3 = importarCss(
  import.meta.url,
  "./ajustes-visuales-3.css",
);
const cssAjustesVisuales4 = importarCss(
  import.meta.url,
  "./ajustes-visuales-4.css",
);

let wfMobFix;
let skelFix;
let npOptCss;
let dlgFix;

export function iniciarAjustesVisuales() {
  aplicarVisibilidadPorTipoTienda();
  wfMobFix = document.createElement("style");
  wfMobFix.textContent = cssAjustesVisuales();
  document.head.appendChild(wfMobFix);
  skelFix = document.createElement("style");
  skelFix.textContent = cssAjustesVisuales2();
  document.head.appendChild(skelFix);
  npOptCss = document.createElement("style");
  npOptCss.textContent = cssAjustesVisuales3();
  document.head.appendChild(npOptCss);

  dlgFix = document.createElement("style");
  dlgFix.textContent = cssAjustesVisuales4();
  document.head.appendChild(dlgFix);
}
