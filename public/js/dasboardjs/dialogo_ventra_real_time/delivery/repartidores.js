import { importarCss } from "../nucleo/css.js";
import { APP } from "../nucleo/estado.js";
import { escapeHtml, showToast } from "../nucleo/utilidades.js";

const cssDlv = importarCss(import.meta.url, "./dlv.css");

const dlvKey = () => `geinz_deliverys_${APP.tiendaId}`;

export function dlvLeer() {
  try {
    return JSON.parse(localStorage.getItem(dlvKey()) || "[]");
  } catch {
    return [];
  }
}
export function dlvGuardar(lista) {
  try {
    localStorage.setItem(dlvKey(), JSON.stringify(lista));
    return true;
  } catch {
    showToast("⚠️ No hay espacio para guardar", true);
    return false;
  }
}
export function dlvNumero(raw) {
  let d = String(raw || "").replace(/\D/g, "");
  if (d.length === 9) d = "51" + d;
  return d.length >= 11 && d.length <= 15 ? d : null;
}
export function dlvAvatar(c) {
  return c.foto
    ? `<img src="${c.foto}" alt="">`
    : `<span>${escapeHtml((c.nombre || "?").trim().charAt(0).toUpperCase())}</span>`;
}
// Recorte cuadrado + WebP liviano
export function dlvComprimirFoto(file, size = 128) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.width, img.height);
      const c = document.createElement("canvas");
      c.width = c.height = size;
      c.getContext("2d").drawImage(
        img,
        (img.width - s) / 2,
        (img.height - s) / 2,
        s,
        s,
        0,
        0,
        size,
        size,
      );
      URL.revokeObjectURL(url);
      let out = c.toDataURL("image/webp", 0.72);
      if (!out.startsWith("data:image/webp"))
        out = c.toDataURL("image/jpeg", 0.72);
      resolve(out);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject();
    };
    img.src = url;
  });
}

/* ── Estilos ── */

let dlvStyle;

export function iniciarRepartidores() {
  dlvStyle = document.createElement("style");
  dlvStyle.textContent = cssDlv();
  document.head.appendChild(dlvStyle);
}
