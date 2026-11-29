import { APP } from "../nucleo/estado.js";

// Revisa que estos nombres sean iguales a los de tu carpeta public/img
function archivoPago(clave) {
  return {
    efectivo: "efectivo_logo.webp",
    yape: "yape_logo.webp", // revisa este nombre
    plin: "logo_plin.webp",
    agora: "logo_agora.webp",
    visa_mastercard: "visa_logo.webp",
  }[clave];
}
export function iconoPago(clave) {
  const archivo = archivoPago(clave);
  if (!archivo) return "";
  // El círculo ya tiene su tamaño: la imagen aparece dentro, suavemente
  return `<span class="np-pago-ico"><img src="../img/${archivo}" alt="" width="34" height="34" onload="this.classList.add('listo')" onerror="this.remove()"></span>`;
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

export function iniciarMetodosPago() {
  // Precarga: los logos quedan listos antes de mostrar los botones
  ["efectivo", "yape", "plin", "agora", "visa_mastercard"].forEach((c) => {
    new Image().src = `../img/${archivoPago(c)}`;
  });
}
