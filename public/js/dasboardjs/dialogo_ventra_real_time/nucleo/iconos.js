import { escapeHtml } from "./utilidades.js";

/* ═══════════════════════════════════════════════════════════
   ÚNICO LUGAR DE LOGOS DEL DASHBOARD
   ───────────────────────────────────────────────────────────
   · Aquí (y solo aquí) pones las rutas.
   · Un nombre suelto ("yape_logo.webp") se busca en CARPETA_IMG.
   · Una ruta completa ("/img/x.webp" o "https://...") se usa tal cual.
   · Si dejas "" o la imagen no carga, se muestra un emoji de respaldo.
   ═══════════════════════════════════════════════════════════ */
export const CARPETA_IMG = "../img/";

export const LOGOS = {
  /* Métodos de pago (la clave es la misma de metodos_pago en Firestore) */
  pago: {
    efectivo: "../../../../img/efectivo_logo.webp",
    yape: "../../../../img/yape_logo.webp",
    plin: "../../../../img/logo_plin.webp",
    agora: "../../../../img/logo_agora.webp",
    visa_mastercard: "../../../../img/visa_logo.webp",
  },

  /* Íconos de la interfaz. Llénalos cuando tengas el archivo. */
  ui: {
    whatsapp: "../../../../img/whatsapp_icon.png", // botón Escribir y etiqueta del número
    llamar: "../../../../img/llamada_icon.png",
    copiar: "",
    cliente: "",
    pago: "",
    vuelto: "",
    entrega: "",
    recojo: "",
    nota: "",
    productos: "",
  },
};

/* Emoji de respaldo cuando no hay ruta o la imagen falla */
const EMOJI = {
  efectivo: "💵",
  yape: "📱",
  plin: "📱",
  agora: "🏦",
  visa_mastercard: "💳",
  whatsapp: "💬",
  llamar: "📞",
  copiar: "📋",
  cliente: "👤",
  pago: "💳",
  vuelto: "💰",
  entrega: "🛵",
  recojo: "📍",
  nota: "📝",
  productos: "🧾",
};

export function urlLogo(grupo, clave) {
  const archivo = LOGOS[grupo]?.[clave];
  if (!archivo) return "";
  return /^(https?:|\/|\.)/.test(archivo) ? archivo : CARPETA_IMG + archivo;
}

/* HTML de un logo: <img> si hay ruta; si falla o no hay, el respaldo */
export function logoHtml(grupo, clave, { tam = 20, fallback, clase = "" } = {}) {
  const fb = fallback ?? `<span class="logo-fb">${EMOJI[clave] || "•"}</span>`;
  const url = urlLogo(grupo, clave);
  if (!url) return fb;
  return `<img class="logo-img ${clase}" src="${escapeHtml(url)}" alt="" width="${tam}" height="${tam}" decoding="async" data-fb="${escapeHtml(fb)}" onerror="this.outerHTML=this.dataset.fb">`;
}

/* Deja las imágenes en caché antes de mostrarlas */
export function precargarLogos(grupo) {
  Object.keys(LOGOS[grupo] || {}).forEach((c) => {
    const u = urlLogo(grupo, c);
    if (u) new Image().src = u;
  });
}