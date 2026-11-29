import { importarCss } from "../nucleo/css.js";

const cssCargaDiferida = importarCss(import.meta.url, "./carga-diferida.css");

let npLazyCss;

export function iniciarCargaDiferida() {
  npLazyCss = document.createElement("style");
  npLazyCss.textContent = cssCargaDiferida();
  document.head.appendChild(npLazyCss);
}
