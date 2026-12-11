// Piezas compartidas: dinero, resortes (springs), hojas arrastrables, avisos y vibración.

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function esc(t) {
  return String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function dinero(n, moneda = "S/") {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  return `${moneda} ${v.toFixed(2)}`;
}

export const reducirMovimiento = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Celulares de gama baja: se marcan para quitar sombras y efectos caros (ver base.css).
export const GAMA_BAJA = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
if (GAMA_BAJA) document.documentElement.classList.add("gama-baja");

export function vibrar(ms = 8) { try { navigator.vibrate?.(ms); } catch {} }

// ---------- Resorte con los parámetros de Apple: amortiguación (damping) y respuesta (response) ----------
// Arranca desde el valor actual y hereda la velocidad: se puede interrumpir en cualquier momento.
export function resorte({ desde, hasta, velocidad = 0, amortiguacion = 1, respuesta = 0.35, alCambiar, alTerminar }) {
  if (reducirMovimiento()) { alCambiar(hasta); alTerminar?.(); return { parar() {} }; }
  const k = Math.pow((2 * Math.PI) / respuesta, 2);
  const c = (4 * Math.PI * amortiguacion) / respuesta;
  let x = desde, v = velocidad, ultimo = performance.now(), id = 0, vivo = true;
  const paso = (t) => {
    if (!vivo) return;
    let dt = Math.min(0.064, (t - ultimo) / 1000); ultimo = t;
    // subpasos para estabilidad
    const n = Math.ceil(dt / 0.004); dt /= n;
    for (let i = 0; i < n; i++) { const a = -k * (x - hasta) - c * v; v += a * dt; x += v * dt; }
    alCambiar(x);
    if (Math.abs(v) < 2 && Math.abs(x - hasta) < 0.3) { alCambiar(hasta); vivo = false; alTerminar?.(); return; }
    id = requestAnimationFrame(paso);
  };
  id = requestAnimationFrame(paso);
  return { parar() { vivo = false; cancelAnimationFrame(id); }, get valor() { return x; }, get velocidad() { return v; } };
}

// Proyección de impulso de Apple: hacia dónde va el gesto, no dónde se soltó.
export const proyectar = (v, d = 0.998) => ((v / 1000) * d) / (1 - d);

function goma(exceso, dim, k = 0.55) { return (exceso * dim * k) / (dim + k * Math.abs(exceso)); }

// ---------- Botón «atrás» nativo ----------
// Cada hoja o alerta abierta es una «capa» con su propia entrada en el historial:
// el atrás del celular (o el gesto de deslizar desde el borde) cierra la capa de arriba en vez de salir de la página.
let capas = [];
let esperandoPropio = null;
let colaHistorial = Promise.resolve();
let alVolverFn = null;
export function alVolver(fn) { alVolverFn = fn; }

const encolar = (fn) => (colaHistorial = colaHistorial.then(fn).catch(() => {}));
export const empujarEstado = (estado) => encolar(() => history.pushState(estado, ""));
export const reemplazarEstado = (estado) => encolar(() => history.replaceState(estado, ""));
// Retrocede una entrada que pusimos nosotros, sin que el oyente la trate como un «atrás» del usuario.
export const volverPropio = () => encolar(() => new Promise((ok) => {
  const t = setTimeout(() => { esperandoPropio = null; ok(); }, 1200);
  esperandoPropio = () => { esperandoPropio = null; clearTimeout(t); ok(); };
  history.back();
}));

export function apilarCapa(cerrarFn) {
  capas.push(cerrarFn);
  empujarEstado({ ...(history.state || {}), capa: capas.length });
}
export function desapilarCapa(cerrarFn, desdeSistema) {
  const i = capas.indexOf(cerrarFn); if (i < 0) return;
  capas.splice(i, 1);
  if (!desdeSistema) volverPropio();
}
export const hayCapas = () => capas.length > 0;

// En iOS, :active solo responde al instante si la página escucha toques.
document.addEventListener("touchstart", () => {}, { passive: true });
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

if (history.state?.capa) history.replaceState(null, ""); // tras recargar no quedan capas abiertas
addEventListener("popstate", (e) => {
  if (esperandoPropio) return esperandoPropio();
  const arriba = capas[capas.length - 1];
  if (arriba) return arriba(true);
  alVolverFn?.(e);
});

// ---------- Hoja inferior (bottom sheet) ----------
// Se arrastra 1:1 desde el asa o desde arriba del contenido, se lanza para cerrar y se puede agarrar en pleno vuelo.
let pilaHojas = [];
export function abrirHoja(hoja, { alCerrar } = {}) {
  const velo = hoja.previousElementSibling?.classList.contains("velo") ? hoja.previousElementSibling : null;
  const cuerpo = hoja.querySelector(".hoja-cuerpo") || hoja;
  let y = 0, anim = null, alto = 0, abierta = true;
  const pintar = (val) => {
    y = val;
    const vis = val < 0 ? goma(val, alto) : val;
    hoja.style.transform = `translate3d(0, ${vis}px, 0)`;
    if (velo) velo.style.opacity = String(Math.max(0, Math.min(1, 1 - val / (alto || 1))));
  };

  // Si la misma hoja aún se estaba cerrando, se corta esa animación y se reabre desde donde está.
  const previa = hoja._ctrl; if (previa) previa.cortar();
  hoja.hidden = false; if (velo) velo.hidden = false;
  document.documentElement.classList.add("sin-scroll");
  alto = hoja.getBoundingClientRect().height;
  pilaHojas.push(cerrar);
  const capa = (desdeSistema) => cerrar(0, desdeSistema);
  apilarCapa(capa);
  const desdeY = previa ? previa.y : alto;
  pintar(desdeY);
  anim = resorte({ desde: desdeY, hasta: 0, amortiguacion: 1, respuesta: 0.38, alCambiar: pintar });

  function cerrar(velocidad = 0, desdeSistema = false) {
    if (!abierta) return; abierta = false;
    pilaHojas = pilaHojas.filter((f) => f !== cerrar);
    desapilarCapa(capa, desdeSistema);
    document.activeElement?.blur?.(); // baja el teclado como en una app
    anim?.parar();
    alto = hoja.getBoundingClientRect().height;
    let hecho = false;
    const terminar = () => {
      if (hecho) return; hecho = true; anim?.parar();
      hoja.hidden = true; if (velo) velo.hidden = true;
      if (!pilaHojas.length) document.documentElement.classList.remove("sin-scroll");
      quitar(); if (hoja._ctrl === ctrl) hoja._ctrl = null; alCambiarCerrar();
    };
    // Termina en cuanto sale de la pantalla: no hace falta esperar a que el resorte se asiente.
    anim = resorte({ desde: y, hasta: alto + 24, velocidad, amortiguacion: 1, respuesta: 0.32,
      alCambiar: (v) => { pintar(v); if (v >= alto) terminar(); }, alTerminar: terminar });
  }
  const alCambiarCerrar = () => alCerrar?.();

  // ---- arrastre ----
  let arrastrando = false, inicioY = 0, base = 0, historial = [], candidato = false;
  const abajo = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    const enAsa = e.target.closest(".hoja-asa, .hoja-cabecera-arrastre");
    const arriba = cuerpo.scrollTop <= 0;
    if (!enAsa && !arriba) return;
    if (e.target.closest("input, textarea, select, button, label, a") && !enAsa) return;
    candidato = true; inicioY = e.clientY; base = y; historial = [{ y: e.clientY, t: e.timeStamp }];
  };
  const mover = (e) => {
    if (!candidato) return;
    const dy = e.clientY - inicioY;
    if (!arrastrando) {
      if (Math.abs(dy) < 8) return;
      if (dy < 0 && cuerpo.scrollTop <= 0 && !e.target.closest(".hoja-asa")) { candidato = false; return; }
      arrastrando = true; anim?.parar(); hoja.setPointerCapture?.(e.pointerId);
      hoja.classList.add("arrastrando");
    }
    e.preventDefault();
    historial.push({ y: e.clientY, t: e.timeStamp }); if (historial.length > 6) historial.shift();
    pintar(base + dy);
  };
  const arriba = (e) => {
    if (!candidato) return; candidato = false;
    if (!arrastrando) return; arrastrando = false; hoja.classList.remove("arrastrando");
    const a = historial[0], b = historial[historial.length - 1];
    const v = b && a && b.t > a.t ? ((b.y - a.y) / (b.t - a.t)) * 1000 : 0;
    const destino = y + proyectar(v);
    if (destino > alto * 0.45) { vibrar(6); cerrar(v); }
    else anim = resorte({ desde: y, hasta: 0, velocidad: v, amortiguacion: 0.82, respuesta: 0.32, alCambiar: pintar });
  };
  // En táctil hay que frenar el scroll nativo al jalar hacia abajo desde arriba; si no, el navegador cancela el gesto.
  const tmover = (e) => {
    if (!candidato) return;
    const dy = e.touches[0].clientY - inicioY;
    if (arrastrando || (dy > 0 && cuerpo.scrollTop <= 0)) e.preventDefault();
  };
  const tecla = (e) => { if (e.key === "Escape" && pilaHojas[pilaHojas.length - 1] === cerrar) cerrar(); };
  const clicVelo = () => cerrar();

  hoja.addEventListener("pointerdown", abajo);
  hoja.addEventListener("pointermove", mover, { passive: false });
  hoja.addEventListener("pointerup", arriba);
  hoja.addEventListener("pointercancel", arriba);
  hoja.addEventListener("touchmove", tmover, { passive: false });
  document.addEventListener("keydown", tecla);
  velo?.addEventListener("click", clicVelo);
  function quitar() {
    hoja.removeEventListener("touchmove", tmover);
    hoja.removeEventListener("pointerdown", abajo);
    hoja.removeEventListener("pointermove", mover);
    hoja.removeEventListener("pointerup", arriba);
    hoja.removeEventListener("pointercancel", arriba);
    document.removeEventListener("keydown", tecla);
    velo?.removeEventListener("click", clicVelo);
  }
  // Para que una reapertura corte este cierre sin ocultar la hoja nueva.
  const ctrl = {
    cerrar,
    get y() { return y; },
    cortar() {
      anim?.parar(); pilaHojas = pilaHojas.filter((f) => f !== cerrar);
      if (abierta) desapilarCapa(capa, false);
      abierta = false; quitar();
    },
  };
  hoja._ctrl = ctrl;
  return ctrl;
}

// ---------- Aviso flotante ----------
let avisoT = 0;
export function aviso(texto, tipo = "ok") {
  let el = $("#aviso");
  if (!el) { el = document.createElement("div"); el.id = "aviso"; el.setAttribute("role", "status"); document.body.append(el); }
  el.className = `aviso aviso-${tipo}`;
  el.textContent = texto;
  requestAnimationFrame(() => el.classList.add("visible"));
  clearTimeout(avisoT); avisoT = setTimeout(() => el.classList.remove("visible"), 2400);
}

// Color de marca → variables CSS (incluye un tono legible para texto sobre el color).
export function aplicarColor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return;
  const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  const s = document.documentElement.style;
  s.setProperty("--marca", `#${m[1]}`);
  s.setProperty("--marca-rgb", `${r} ${g} ${b}`);
  s.setProperty("--sobre-marca", lum > 0.62 ? "#111" : "#fff");
}

// ---------- Precio de un producto con sus variantes ----------
export function precioUnitario(prod, sel = {}) {
  let t = Number(prod.precio) || 0;
  for (const g of prod.grupos || []) for (const oid of sel[g.id] || []) {
    const o = g.opciones.find((x) => x.id === oid); if (o) t += Number(o.precio) || 0;
  }
  return t;
}

// "desde S/ X" cuando el precio depende de una variante obligatoria.
export function precioDesde(prod) {
  let base = Number(prod.precio) || 0, tieneVar = false;
  for (const g of prod.grupos || []) {
    if (g.obligatorio && g.opciones.length) {
      const min = Math.min(...g.opciones.map((o) => Number(o.precio) || 0));
      if (g.opciones.some((o) => (Number(o.precio) || 0) !== min)) tieneVar = true;
      base += min;
    }
  }
  return { precio: base, desde: tieneVar };
}
