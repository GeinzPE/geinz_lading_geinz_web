import { importarCss } from "../nucleo/css.js";

const cssAnimaciones = importarCss(import.meta.url, "./animaciones.css");

let animStyle;

export function iniciarAnimaciones() {
  animStyle = document.createElement("style");
  animStyle.textContent = cssAnimaciones();
  document.head.appendChild(animStyle);
}
