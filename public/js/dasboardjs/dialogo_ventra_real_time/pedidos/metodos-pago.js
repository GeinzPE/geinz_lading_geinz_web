import { APP } from "../nucleo/estado.js";
import { logoHtml, precargarLogos, urlLogo } from "../nucleo/iconos.js";

/* Las rutas de los logos ya NO están aquí: se editan en nucleo/iconos.js */
export function iconoPago(clave) {
  const url = urlLogo("pago", clave);
  if (!url) return "";
  // El círculo ya tiene su tamaño: la imagen aparece dentro, suavemente
  return `<span class="np-pago-ico"><img src="${url}" alt="" width="34" height="34" onload="this.classList.add('listo')" onerror="this.remove()"></span>`;
}

const METODOS_LABEL = {
  efectivo: ["💵", "Efectivo"],
  yape: ["📱", "Yape"],
  plin: ["📱", "Plin"],
  visa_mastercard: ["💳", "Visa / Mastercard"],
  agora: ["🏦", "Agora"],
};

export function metodosPagoActivos() {
  const cfg = APP.bizDataGlobal?.metodos_pago || {};
  return Object.entries(cfg)
    .filter(([, v]) => v?.enable === true)
    .map(([clave]) => {
      const [ico, label] = METODOS_LABEL[clave] || ["💳", clave];
      return { clave, ico, label };
    });
}

/* "Yape" → "yape" (para pedir su logo a partir del texto guardado en el pedido) */
export function claveMetodoPorLabel(label) {
  const q = String(label || "").trim().toLowerCase();
  const hit = Object.entries(METODOS_LABEL).find(
    ([clave, [, l]]) => clave === q || l.toLowerCase() === q,
  );
  return hit ? hit[0] : null;
}

/* Logo chico de un método (con emoji de respaldo) para listas y detalle */
export function logoMetodoPago(clave, tam = 24) {
  const ico = METODOS_LABEL[clave]?.[0] || "💳";
  return logoHtml("pago", clave, {
    tam,
    fallback: `<span class="logo-fb">${ico}</span>`,
  });
}

export function iniciarMetodosPago() {
  // Precarga: los logos quedan listos antes de mostrar los botones
  precargarLogos("pago");
}