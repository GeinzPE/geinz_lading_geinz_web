import { tiendaSubDoc } from "../../../rutas/rutas.js";
import { iniciarCamara } from "../../scan_camara.js";
import { importarCss } from "../nucleo/css.js";
import { pedidosMap } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { showToast, toDate } from "../nucleo/utilidades.js";
import { npBeep } from "../nuevo-pedido/avisos-escaner.js";
import {
  codigoCortoPedido,
  limpiarResaltadoBusqueda,
  mostrarResultadoBusqueda,
  resaltarPedidoEncontrado,
} from "../pedidos/buscador.js";
import { diaLima, waFiltro } from "./filtro-fecha.js";
import { getDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const cssEscanerPedidos = importarCss(import.meta.url, "./escaner-pedidos.css");

let wscStyle;
let waScanOv;

let waPararCam = null,
  waBuscando = false,
  waClearT,
  waAbierto = false,
  waUltimoFallo = { c: "", t: 0 };

function waEstado(txt, error = false) {
  const el = document.getElementById("waScanStatus");
  if (!el) return;
  el.textContent = txt;
  el.classList.remove("err");
  void el.offsetWidth; // reinicia la animación del aviso
  el.classList.toggle("err", error);
}
function waCerrarScan() {
  waAbierto = false;
  waPararCam?.();
  waPararCam = null;
  waScanOv.classList.remove("show");
}
function waCodigos(raw) {
  return String(raw || "")
    .split(/[^A-Za-z0-9]+/)
    .filter((t) => t.length >= 4)
    .reverse();
}
function waBuscarLocal(raw) {
  for (const t of waCodigos(raw)) {
    const T = t.toUpperCase();
    for (const [id] of pedidosMap) {
      const I = id.toUpperCase();
      if (I === T || (T.length >= 6 && I.startsWith(T))) return id;
    }
  }
  return null;
}
export function waMostrar(id) {
  APP.pedidoSearchActivoId = id;
  if (!resaltarPedidoEncontrado(id)) {
    APP.pedidoSearchActivoId = null;
    showToast("Ese pedido no es de WhatsApp / carrito", true);
    return false;
  }
  showToast(`🔎 Pedido #${codigoCortoPedido(id)}`);
  clearTimeout(waClearT);
  waClearT = setTimeout(() => {
    if (APP.pedidoSearchActivoId === id) {
      APP.pedidoSearchActivoId = null;
      limpiarResaltadoBusqueda();
      mostrarResultadoBusqueda("", "");
    }
  }, 20000);
  return true;
}
async function waProcesar(raw) {
  if (waBuscando || !waAbierto) return false;
  const clave = String(raw || "")
    .trim()
    .toUpperCase();
  // mismo código que ya falló hace poco: se ignora (la cámara lo lee mil veces)
  if (clave === waUltimoFallo.c && Date.now() - waUltimoFallo.t < 3000)
    return false;
  waBuscando = true;
  try {
    const id = waBuscarLocal(raw);
    if (id) {
      npBeep(true);
      waCerrarScan(); // ✅ encontrado: se apaga la cámara y se cierra
      return waMostrar(id);
    }
    // no está en el día visible: se busca por ID completo y se salta a su fecha
    for (const t of waCodigos(raw)) {
      if (t.length < 15) continue;
      const s = await getDoc(
        tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "pedidos", t),
      ).catch(() => null);
      const f = s?.exists() ? toDate(s.data().timestamp) : null;
      if (f) {
        npBeep(true);
        waCerrarScan();
        waFiltro({ type: "custom", day: diaLima(f) }, s.id);
        return true;
      }
    }
    // ❌ no encontrado: la cámara sigue abierta, solo se avisa
    waUltimoFallo = { c: clave, t: Date.now() };
    npBeep(false);
    waEstado(
      "❌ No encontré ese pedido en esta fecha. Prueba otro día 📅",
      true,
    );
    return false;
  } finally {
    setTimeout(() => (waBuscando = false), 600);
  }
}

export function iniciarEscanerPedidos() {
  /* ── Escáner de pedidos ── */
  wscStyle = document.createElement("style");
  wscStyle.textContent = cssEscanerPedidos();
  document.head.appendChild(wscStyle);

  waScanOv = document.createElement("div");
  waScanOv.className = "dlv-ov";
  waScanOv.innerHTML = `
  <div class="wsc-box">
    <button type="button" class="wsc-x" id="waScanX" aria-label="Cerrar">✕</button>
    <div class="wsc-ico">🔎</div>
    <div class="wsc-title">Buscar pedido</div>
    <div class="wsc-sub">Apunta al QR del pedido</div>
    <div class="wsc-cam">
      <video id="waScanVideo" playsinline muted></video>
      <span class="wsc-c tl"></span><span class="wsc-c tr"></span>
      <span class="wsc-c bl"></span><span class="wsc-c br"></span>
      <div class="wsc-line"></div>
    </div>
    <div class="wsc-status" id="waScanStatus">📷 Escaneando…</div>
    <div class="wsc-or">o escribe el código</div>
    <div class="wsc-input">
      <input type="text" id="waScanCode" placeholder="Ej: A1B2C3" autocomplete="off" autocapitalize="characters">
      <button type="button" id="waScanGo">Buscar</button>
    </div>
  </div>`;
  document.body.appendChild(waScanOv);

  document.getElementById("waScanBtn").addEventListener("click", async () => {
    waAbierto = true;
    waUltimoFallo = { c: "", t: 0 };
    waScanOv.classList.add("show");
    document.getElementById("waScanCode").value = "";
    waEstado("📷 Escaneando…");
    try {
      const parar = await iniciarCamara(
        document.getElementById("waScanVideo"),
        (c) => waProcesar(c),
      );
      // si ya se cerró mientras la cámara arrancaba, se apaga de inmediato
      if (!waAbierto) parar?.();
      else waPararCam = parar;
    } catch (e) {
      console.warn(e);
      waEstado("No se pudo abrir la cámara, escribe el código", true);
    }
  });
  document.getElementById("waScanX").onclick = waCerrarScan;
  waScanOv.addEventListener("click", (e) => {
    if (e.target === waScanOv) waCerrarScan();
  });
  document.getElementById("waScanGo").addEventListener("click", () => {
    const v = document.getElementById("waScanCode").value.trim();
    if (v) waProcesar(v);
  });
  document.getElementById("waScanCode").addEventListener("keydown", (e) => {
    if (e.key === "Enter") document.getElementById("waScanGo").click();
  });
}
