import { importarCss } from "../nucleo/css.js";

const cssMesaAdmin = importarCss(import.meta.url, "./mesa-admin.css");
const cssNpUi = importarCss(import.meta.url, "./np-ui.css");
const cssDeli = importarCss(import.meta.url, "./deli.css");
const cssVoucher = importarCss(import.meta.url, "./voucher.css");
const cssPs = importarCss(import.meta.url, "./ps.css");
const cssNp = importarCss(import.meta.url, "./np.css");
const cssMapa = importarCss(import.meta.url, "./mapa.css");

/* ══════════════ Estilos de reserva/grupo de mesas (inyectados) ══════════════ */

let styleTag;

export function iniciarEstilosBase() {
  styleTag = document.createElement("style");
  styleTag.textContent = cssMesaAdmin() + cssDeli();
  document.head.appendChild(styleTag);

  styleTag.textContent =
    cssMesaAdmin() +
    cssNp() +
    cssNpUi() +
    cssPs() +
    cssVoucher() +
    cssMapa() +
    cssDeli();
}
