/* ══════════════════════════════════════════
   Bloque "Facturación electrónica SUNAT" (dentro de Mi comprobante)

   Estados (los devuelve la Cloud Function  estadoFacturacion({ tiendaId })):
     "bloqueado" (por defecto) → botón para contactar por WhatsApp
     "en_proceso"              → te estamos configurando la facturación
     "activa"                  → facturación electrónica lista

   El cliente NO puede activarse solo: quien activa es el administrador (pantalla
   admin_facturacion.html). El estado vive en Firestore (facturacion_tiendas/{tiendaId}), que
   solo escriben las Cloud Functions, y las funciones de emisión vuelven a comprobarlo en el servidor.
   ══════════════════════════════════════════ */

const WHATSAPP = "51958120920"; // 👈 tu número de ventas / soporte (sin +)

import { app } from "../db/db.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js";

const root = document.getElementById("facturacionCard");
const consultarEstado = httpsCallable(getFunctions(app, "southamerica-east1"), "estadoFacturacion");
let estadoServidor = null; // { estado, ambiente } devuelto por la función

const ESTADOS = {
  bloqueado: {
    icono: "🔒",
    titulo: "Facturación electrónica SUNAT",
    etiqueta: "No activada",
    clase: "off",
    texto:
      "Emite facturas y boletas electrónicas válidas ante SUNAT directamente desde tu negocio. " +
      "Te ayudamos a configurarlo: nos llamas, lo coordinamos contigo y lo dejamos funcionando.",
    boton: true,
  },
  en_proceso: {
    icono: "⏳",
    titulo: "Facturación electrónica SUNAT",
    etiqueta: "En configuración",
    clase: "wait",
    texto:
      "Estamos configurando tu facturación electrónica. Te avisaremos apenas esté lista. " +
      "Si necesitas algo, escríbenos.",
    boton: true,
  },
  activa: {
    icono: "✅",
    titulo: "Facturación electrónica SUNAT",
    etiqueta: "Activa",
    clase: "on",
    texto: "Tu facturación electrónica está activa. Ya puedes emitir facturas y boletas válidas ante SUNAT.",
    boton: false,
  },
};

let tienda = null;
let tiendaId = sessionStorage.getItem("tiendaId") || localStorage.getItem("tiendaId") || "";

function leerTienda() {
  try {
    return window.parent?.APP_STATE?.tienda || tienda;
  } catch {
    return tienda;
  }
}

function enlaceWhatsApp(t) {
  const nombre = t?.nombre_tienda || t?.nombre || sessionStorage.getItem("nombreTienda") || "mi negocio";
  const id = t?.id_tienda || tiendaId;
  const msg =
    `Hola GEINZ, quiero activar la facturación electrónica SUNAT en mi negocio "${nombre}"` +
    (id ? ` (código ${id})` : "") +
    ". ¿Podemos coordinar una llamada?";
  return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;
}

function pintar() {
  if (!root) return;
  const t = leerTienda();
  const clave = estadoServidor?.estado;
  const e = ESTADOS[clave] || ESTADOS.bloqueado;
  const amb = clave === "activa" && estadoServidor?.ambiente === "beta" ? " · modo pruebas" : "";

  root.className = `card fact ${e.clase}`;
  root.innerHTML = `
    <div class="fact-top">
      <h2>${e.icono} ${e.titulo}</h2>
      <span class="fact-tag">${e.etiqueta}${amb}</span>
    </div>
    <p class="fact-txt">${e.texto}</p>
    ${
      e.boton
        ? `<a class="btn fact-btn" id="factContactar" target="_blank" rel="noopener" href="${enlaceWhatsApp(t)}">
             Contactar para activar
           </a>
           <p class="hint" style="margin-top:8px">El costo de la activación se confirma en la llamada.</p>`
        : ""
    }`;
}

/* Estilos propios (usan las variables de la pantalla) */
const css = document.createElement("style");
css.textContent = `
  .fact{border-color:var(--border2)}
  .fact-top{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
  .fact-top h2{margin:0}
  .fact-tag{font-size:12px;font-weight:700;padding:4px 10px;border-radius:99px;background:rgba(255,255,255,.08);color:var(--text2)}
  .fact.on .fact-tag{background:rgba(52,211,153,.16);color:var(--ok)}
  .fact.wait .fact-tag{background:rgba(251,191,36,.16);color:#FBBF24}
  .fact-txt{color:var(--text2);font-size:14px;line-height:1.5;margin:10px 0 14px}
  .fact-btn{display:inline-block;text-decoration:none;text-align:center;font-size:14px;font-weight:600;
    border-radius:10px;padding:11px 18px;background:var(--accent);color:#fff}
  .fact-btn:hover{background:var(--accent2)}
`;
document.head.appendChild(css);

/* Pregunta al servidor el estado real de ESTA tienda (si falla, queda "no activada") */
let ultimoConsultado = "";
async function refrescarEstado() {
  const id = tiendaId || leerTienda()?.id_tienda || "";
  if (!id || id === ultimoConsultado) return;
  ultimoConsultado = id;
  try {
    estadoServidor = (await consultarEstado({ tiendaId: id })).data;
  } catch {
    estadoServidor = null;
  }
  pintar();
}

pintar();
refrescarEstado();

/* El panel manda los datos de la tienda por postMessage: repintar cuando lleguen o cambien */
window.addEventListener("message", (e) => {
  if (e.origin !== location.origin) return;
  const d = e.data;
  const tipo = d?.type || d?.tipo;
  if (tipo === "DATOS_TIENDA") {
    if (d.payload) tienda = d.payload;
    tiendaId = d.tiendaId || d.id || d.payload?.id_tienda || tiendaId;
    pintar();
    refrescarEstado();
  } else if (tipo === "PATCH_TIENDA") {
    pintar();
  }
});
