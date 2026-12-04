/* QR DE PAGO — Yape / Plin / Agora
   Muestra la imagen del QR (completa) + número y titular, para que el cliente pague.
   - Se abre con los tres puntitos del botón o manteniéndolo presionado.
   - Tocar la imagen la muestra en pantalla completa (zoom).
   - Botón "atrás": primero quita el zoom, luego cierra el diálogo
     (lo maneja ui/hojas-movil.js, igual que los demás diálogos). */
import { cssListo, importarCss } from "../nucleo/css.js";
import { APP } from "../nucleo/estado.js";
import { escapeHtml, showToast } from "../nucleo/utilidades.js";
import { logoMetodoPago } from "../pedidos/metodos-pago.js";
import { registrarHoja } from "../ui/hojas-movil.js";

const cssQrPago = importarCss(import.meta.url, "./qr-pago.css");

/* importarCss solo descarga el CSS: aquí se mete en la página (una vez) */
function inyectarEstilos() {
  if (document.getElementById("qrp-styles")) return;
  const texto = cssQrPago();
  if (!texto) return;
  const st = document.createElement("style");
  st.id = "qrp-styles";
  st.textContent = texto;
  document.head.appendChild(st);
}
cssListo().then(inyectarEstilos);

const CON_QR = ["yape", "plin", "agora"];
const NOMBRES = { yape: "Yape", plin: "Plin", agora: "Agora" };
const COLORES = { yape: "#8e2bb4", plin: "#00b2a9", agora: "#7c5cff" };
const PRESION_MS = 500; // tiempo para "mantener presionado"

function datosPago(clave) {
  return APP.bizDataGlobal?.metodos_pago?.[clave] || {};
}

/* Yape / Plin / Agora siempre llevan los puntitos (si están activos) */
export function tieneQrPago(clave) {
  return CON_QR.includes(clave);
}

function soloDigitos(n) {
  return String(n || "").replace(/\D/g, "");
}
function formatoNumero(n) {
  const s = soloDigitos(n);
  return s.length === 9 ? s.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3") : s;
}

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    const t = document.createElement("textarea");
    t.value = texto;
    t.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(t);
    t.select();
    const ok = document.execCommand("copy");
    t.remove();
    return ok;
  }
}

/* ── Diálogo principal (se crea una sola vez) ── */
let ov = null;
function crearDialogo() {
  if (ov) return ov;
  ov = document.createElement("div");
  ov.id = "qrPagoOverlay";
  ov.className = "qrp-ov";
  ov.innerHTML = `
    <div class="qrp-box" role="dialog" aria-modal="true" aria-labelledby="qrPagoTitulo">
      <button type="button" class="qrp-x" id="qrPagoClose" aria-label="Cerrar">✕</button>
      <div id="qrPagoBody"></div>
    </div>`;
  document.body.appendChild(ov);
  ov.addEventListener("click", (e) => {
    if (e.target === ov || e.target.closest("#qrPagoClose")) cerrarQrPago();
    else if (e.target.closest("[data-qrp-zoom]")) abrirZoom();
    else if (e.target.closest("[data-qrp-copiar]"))
      copiarNumero(e.target.closest("[data-qrp-copiar]"));
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (zoom?.classList.contains("show")) cerrarZoom();
    else if (ov.classList.contains("show")) cerrarQrPago();
  });
  registrarHoja(ov, cerrarQrPago, ov.querySelector(".qrp-box"));
  return ov;
}

async function copiarNumero(btn) {
  const ok = await copiar(btn.dataset.qrpCopiar);
  if (!ok) return showToast("No se pudo copiar", true);
  const lbl = btn.querySelector(".qrp-copiar");
  if (lbl) {
    lbl.textContent = "✓ Copiado";
    clearTimeout(btn._t);
    btn._t = setTimeout(() => (lbl.textContent = "Copiar"), 1600);
  }
}

let urlActual = "";
export function abrirQrPago(clave) {
  if (!tieneQrPago(clave)) return;
  inyectarEstilos();
  const d = datosPago(clave);
  const o = crearDialogo();
  const nom = NOMBRES[clave];
  const num = formatoNumero(d.numero);
  urlActual = d.qr || "";
  o.style.setProperty("--qrp-color", COLORES[clave]);

  const imagen = d.qr
    ? `<button type="button" class="qrp-img" data-qrp-zoom aria-label="Ver QR en pantalla completa">
         <span class="qrp-img-sk"></span>
         <img src="${escapeHtml(d.qr)}" alt="QR de ${nom}" onload="this.classList.add('listo')">
         <span class="qrp-lupa">⤢ Ampliar</span>
       </button>`
    : "";
  const datos =
    num || d.nombre
      ? `<div class="qrp-datos">
           ${
             num
               ? `<button type="button" class="qrp-num" data-qrp-copiar="${escapeHtml(soloDigitos(d.numero))}">
                    <span>${escapeHtml(num)}</span><small class="qrp-copiar">Copiar</small>
                  </button>`
               : ""
           }
           ${d.nombre ? `<div class="qrp-nombre">${escapeHtml(d.nombre)}</div>` : ""}
         </div>`
      : "";

  o.querySelector("#qrPagoBody").innerHTML = `
    <div class="qrp-head">
      ${logoMetodoPago(clave, 30)}
      <div>
        <div class="qrp-titulo" id="qrPagoTitulo">Paga con ${nom}</div>
        <div class="qrp-sub">Muéstrale esto a tu cliente</div>
      </div>
    </div>
    ${
      !d.qr && !num
        ? `<div class="qrp-sinqr">Aún no guardaste el QR ni el número de ${nom}.<br>Agrégalos en <strong>Mi negocio → Métodos de pago</strong>.</div>`
        : imagen + datos
    }`;
  o.classList.add("show");
}

export function cerrarQrPago() {
  cerrarZoom();
  ov?.classList.remove("show");
}

/* ── Zoom: imagen completa en pantalla ── */
let zoom = null;
function crearZoom() {
  if (zoom) return zoom;
  zoom = document.createElement("div");
  zoom.id = "qrZoomOverlay";
  zoom.className = "qrz-ov";
  zoom.innerHTML = `
    <div class="qrz-box">
      <img alt="QR de pago">
      <button type="button" class="qrz-x" id="qrZoomClose" aria-label="Cerrar">✕</button>
    </div>`;
  document.body.appendChild(zoom);
  zoom.addEventListener("click", () => cerrarZoom()); // tocar en cualquier parte cierra
  registrarHoja(zoom, cerrarZoom, zoom.querySelector(".qrz-box"));
  return zoom;
}
function abrirZoom() {
  if (!urlActual) return;
  const z = crearZoom();
  z.querySelector("img").src = urlActual;
  z.classList.add("show");
}
function cerrarZoom() {
  zoom?.classList.remove("show");
}

/* Mantener presionado un botón de pago → selecciona y abre el QR.
   Sirve para dedo (celular) y mouse (PC). */
export function enlazarQrPago(row, seleccionar) {
  if (!row || row._qrPagoListo) return;
  row._qrPagoListo = true;

  let t = null, x0 = 0, y0 = 0;
  const cancelar = () => { clearTimeout(t); t = null; };

  row.addEventListener("pointerdown", (e) => {
    const btn = e.target.closest(".np-pago-btn");
    if (!btn || !tieneQrPago(btn.dataset.clave)) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    x0 = e.clientX;
    y0 = e.clientY;
    cancelar();
    t = setTimeout(() => {
      t = null;
      seleccionar(btn);
      navigator.vibrate?.(15);
      abrirQrPago(btn.dataset.clave);
    }, PRESION_MS);
  });
  // si el dedo se mueve (está haciendo scroll), no cuenta como presión larga
  row.addEventListener("pointermove", (e) => {
    if (t && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) cancelar();
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach((ev) =>
    row.addEventListener(ev, cancelar),
  );
  // evita el menú del navegador al mantener presionado en celular
  row.addEventListener("contextmenu", (e) => {
    if (e.target.closest(".np-pago-btn")) e.preventDefault();
  });
}