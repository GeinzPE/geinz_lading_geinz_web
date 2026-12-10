// Página pública de la invitación: i.html?id=XXXX&g=Nombre&p=2
// En el panel se usa como vista previa en vivo (i.html?preview=1) recibiendo los datos por postMessage.
// Móvil: una columna con dock inferior. PC (≥ 960 px): columna fija a la izquierda + cuadrícula a la derecha.
import { obtenerInvitacion, registrarRsvp, esc, soloDigitos } from "./nucleo.js";
import { TIPOS, cargarFuente, plantilla, esOscuro } from "./temas.js";
import { resorte, reducido, espera, mezcla } from "./resorte.js";
import { crearMusica, campanita, contexto } from "./musica.js";

const qs = new URLSearchParams(location.search);
const ID = qs.get("id") || decodeURIComponent((location.pathname.match(/\/invitacion\/([^/?#]+)/) || [])[1] || "");
const PREVIEW = qs.has("preview");
const INVITADO = (qs.get("g") || "").trim().slice(0, 60);
const MAX_P = Math.max(1, Math.min(20, parseInt(qs.get("p")) || 10));
const PC = () => matchMedia("(min-width: 960px)").matches;
const APPLE = /iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent);
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const cover = $("#cover"), main = $("#inv"), dock = $("#dock"), sheetRoot = $("#sheet-root");
let INV = null, abierta = false, animando = false, pendiente = null, gen = 0, relojTimer = 0, observador = null;
let musica = null, musicaSrc = "", reanudar = false;

// ---------- utilidades ----------
const url = (u) => (/^(https?:|data:image\/|blob:|builtin:)/i.test(u || "") ? u : "");
const conSaltos = (t) => esc(t).replace(/\n/g, "<br>");
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const fechaObj = (inv) => new Date(inv.fecha); // hora "de pared" del evento, para mostrarla tal cual
const fechaLarga = (inv) => cap(fechaObj(inv).toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
const fechaCorta = (inv) => fechaObj(inv).toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric" });
const hora = (inv) => fechaObj(inv).toLocaleTimeString("es-PE", { hour: "numeric", minute: "2-digit", hour12: true });
const lugarTexto = (inv) => [inv.lugar, inv.direccion].filter(Boolean).join(", ");

// Instante real del evento según la zona horaria donde ocurre (por defecto Lima),
// para que la cuenta regresiva y el calendario sean correctos aunque el invitado esté en otro país.
function desfase(zona, ms) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zona, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
    .formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - ms;
}
function instante(inv) {
  const [d = "", h = "00:00"] = String(inv.fecha || "").split("T");
  const [Y, M, D] = d.split("-").map(Number), [hh, mm] = h.split(":").map(Number);
  if (!Y) return new Date(NaN);
  let utc = Date.UTC(Y, M - 1, D, hh || 0, mm || 0);
  try { const z = inv.zona || "America/Lima"; const o1 = desfase(z, utc); utc -= o1; const o2 = desfase(z, utc); if (o2 !== o1) utc += o1 - o2; }
  catch { return fechaObj(inv); }
  return new Date(utc);
}
function monograma(t) {
  const partes = String(t || "").split(/\s*(?:&|\by\b|\+)\s*/i).map((s) => s.trim()).filter(Boolean);
  if (partes.length >= 2) return (partes[0][0] + "&" + partes[1][0]).toUpperCase();
  return (partes[0]?.[0] || "✦").toUpperCase();
}

const I = {
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  reloj: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 1 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  ruta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 18-8-8 18-2-8-8-2Z"/></svg>',
  mas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M12 13v5M9.5 15.5h5"/></svg>',
  gente: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 19c.8-3.3 3.2-5 6-5s5.2 1.7 6 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14c2.4 0 4 1.5 4.5 4"/></svg>',
  ropa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M9 3.5 4 6l-1.5 5 3 1V20.5h13V12l3-1L20 6l-5-2.5c-.5 1.7-1.6 2.6-3 2.6S9.5 5.2 9 3.5Z"/></svg>',
  nota: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 3.5h9l4 4v13H6z"/><path d="M9 11h7M9 14.5h7M9 18h4"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.1 5.1 0 0 0 1.1 2.7 11.7 11.7 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2l-.5-.3Z"/></svg>',
  compartir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12"/></svg>',
  play: '<svg class="ic-play" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.3-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5Z"/></svg>',
  g: '<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.4 14a6 6 0 0 1 0-4V7.4H3.1a10 10 0 0 0 0 9.1L6.4 14Z"/><path fill="#EA4335" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.4 3-4.1 5.6-4.1Z"/></svg>',
  apple: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7a4.6 4.6 0 0 0-3.6-1.9c-1.5-.2-3 .9-3.7.9-.8 0-2-.9-3.2-.8a4.8 4.8 0 0 0-4 2.4c-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.2-1.2 3-2.4a10 10 0 0 0 1.4-2.8 4.3 4.3 0 0 1-2.5-3.9ZM14 5.4a4.3 4.3 0 0 0 1-3.1 4.4 4.4 0 0 0-2.9 1.5 4.1 4.1 0 0 0-1 3c1.1.1 2.2-.5 2.9-1.4Z"/></svg>',
  outlook: '<svg viewBox="0 0 24 24"><rect x="2" y="5" width="12" height="14" rx="2" fill="#0A64C8"/><ellipse cx="8" cy="12" rx="3" ry="3.6" fill="none" stroke="#fff" stroke-width="1.8"/><path d="M14 8h7a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-7z" fill="#2F8BEA"/><path d="m14 9 4 3 4-3" fill="none" stroke="#fff" stroke-width="1.2"/></svg>',
  waze: '<svg viewBox="0 0 24 24"><path fill="#33CCFF" d="M12 3c5 0 9 3.4 9 7.8 0 3-1.9 5.3-4.6 6.6a2 2 0 0 1-3.6.6h-2.3a2 2 0 0 1-3.8-.3A7.5 7.5 0 0 1 3 13.6c.9-.3 1-1 1-2.4C4 6.6 7.6 3 12 3Z"/><circle cx="9.5" cy="10" r="1.1" fill="#1b1b1b"/><circle cx="14.5" cy="10" r="1.1" fill="#1b1b1b"/><path d="M9.2 13a3.3 3.3 0 0 0 5.6 0" fill="none" stroke="#1b1b1b" stroke-width="1.2" stroke-linecap="round"/></svg>',
  copiar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
};

// ---------- tema ----------
function aplicarTema(inv) {
  const f = cargarFuente(inv.fuente);
  const c = inv.colores || {};
  const r = document.documentElement.style;
  r.setProperty("--bg", c.fondo || "#f7f1e6");
  r.setProperty("--ink", c.texto || "#2b2420");
  r.setProperty("--acc", c.acento || "#a8843f");
  r.setProperty("--on-acc", esOscuro(c.acento) ? "#fff" : "#141414");
  r.setProperty("--fd", f.css);
  r.setProperty("--fd-track", f.track + "em");
  const b = document.body.dataset;
  b.t = plantilla(inv.plantilla).id; b.oscuro = esOscuro(c.fondo) ? "1" : "0";
  b.script = f.script ? "1" : "0"; b.fuente = f.id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", c.fondo || "#f7f1e6");
  if (!PREVIEW) document.title = `${inv.titulo} · Invitación`;
  // fondo ambiental (en PC se nota más): luz del acento + la portada muy desenfocada
  let amb = $(".ambiente");
  if (!amb) { amb = document.createElement("div"); amb.className = "ambiente"; amb.setAttribute("aria-hidden", "true"); document.body.prepend(amb); }
  const p = url(inv.portada);
  amb.style.setProperty("--foto", p ? `url("${p.replace(/"/g, "%22")}")` : "none");
  amb.classList.toggle("con-foto", !!p);
}

// ---------- portada ----------
function htmlPortada(inv) {
  const para = INVITADO ? `<p class="cv-para">Para <b>${esc(INVITADO)}</b></p>` : `<p class="cv-para">Tienes una invitación</p>`;
  const top = `<div class="cv-top"><p class="kicker">${esc(inv.subtitulo || TIPOS[inv.tipo]?.nombre || "")}</p>${para}</div>`;
  const fecha = `${fechaCorta(inv)}`;
  const mono = esc(monograma(inv.titulo));
  const sonido = url(inv.musica) && inv.musicaAlAbrir !== false ? `<p class="cv-sonido">♪ Con música · sube el volumen</p>` : "";
  switch (inv.entrada) {
    case "telon":
      return `<div class="cortina izq"></div><div class="cortina der"></div>${top}
        <div class="placa"><p class="kicker">${esc(TIPOS[inv.tipo]?.nombre || "")}</p><h1 class="display">${esc(inv.titulo)}</h1>
        <p class="fecha-cv">${fecha}</p><button class="btn-abrir" data-abrir>Abrir invitación</button>${sonido}</div>`;
    case "sello":
      return `${top}<div class="tarjeta-sello" data-tilt><h1 class="display">${esc(inv.titulo)}</h1><p class="fecha-cv">${fecha}</p>
        <button class="seal" data-abrir aria-label="Romper el sello y abrir">${mono}</button></div>
        <p class="cv-hint">Toca el sello</p>${sonido}`;
    case "fundido":
      return `${top}<div class="tarjeta-sello" data-tilt><h1 class="display">${esc(inv.titulo)}</h1><p class="fecha-cv">${fecha}</p>
        <button class="btn-abrir" data-abrir>Abrir invitación</button></div>${sonido}`;
    default:
      return `${top}<div class="env" data-abrir data-tilt role="button" tabindex="0" aria-label="Abrir el sobre">
        <div class="env-back"></div><div class="env-letter"><small>${esc(TIPOS[inv.tipo]?.nombre || "")}</small>
        <span class="display">${esc(inv.titulo)}</span><small>${fecha}</small></div>
        <div class="env-front"></div><div class="env-addr"><span class="display">${esc(inv.titulo)}</span><small>${fecha}</small></div><div class="env-flap"></div><button class="seal" tabindex="-1" aria-hidden="true">${mono}</button></div>
        <p class="cv-hint">Toca el sobre</p>${sonido}`;
  }
}

let tiltX = null, tiltY = null;
function inclinar(el) {
  // En PC la tarjeta se inclina un poco siguiendo al cursor (dos resortes independientes, interrumpibles).
  if (!el || !matchMedia("(pointer: fine)").matches || reducido()) return;
  let rx = 0, ry = 0;
  const pinta = () => (el.style.transform = `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg)`);
  tiltX = resorte({ desde: 0, hasta: 0, response: 0.5, alCambiar: (v) => { rx = v; pinta(); } });
  tiltY = resorte({ desde: 0, hasta: 0, response: 0.5, alCambiar: (v) => { ry = v; pinta(); } });
  cover.onpointermove = (e) => {
    const nx = e.clientX / innerWidth * 2 - 1, ny = e.clientY / innerHeight * 2 - 1;
    tiltX.redirigir(-ny * 6); tiltY.redirigir(nx * 8);
  };
  cover.onpointerleave = () => { tiltX.redirigir(0); tiltY.redirigir(0); };
}

function montarPortada(inv) {
  gen++;
  cover.hidden = false;
  cover.className = "cover cover--" + (inv.entrada || "sobre");
  cover.style.cssText = "";
  cover.innerHTML = htmlPortada(inv);
  document.body.classList.add("bloqueado");
  const gatillo = cover.querySelector("[data-abrir]");
  let usado = false;
  const ir = () => { if (usado) return; usado = true; abrir(inv); };
  gatillo.addEventListener("click", ir);
  gatillo.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ir(); } });
  const seal = cover.querySelector(".seal");
  gatillo.addEventListener("pointerdown", () => seal?.classList.add("press"));
  ["pointerup", "pointerleave", "pointercancel"].forEach((t) => gatillo.addEventListener(t, () => seal?.classList.remove("press")));
  inclinar(cover.querySelector("[data-tilt]"));
}

function sonidoDeApertura(inv) {
  // Se llama dentro del toque: así el navegador permite el audio (no es reproducción automática).
  try {
    contexto();
    if (inv.sonidoApertura !== false) campanita();
    if (url(inv.musica) && inv.musicaAlAbrir !== false) iniciarMusica(inv, url(inv.musica).startsWith("builtin:") ? 700 : 0);
  } catch (e) { console.warn(e); }
}

async function abrir(inv) {
  vibrar(12); animando = true; const mio = ++gen;
  sonidoDeApertura(inv);
  cover.onpointermove = cover.onpointerleave = null; tiltX?.parar(); tiltY?.parar();
  main.hidden = false; dock.hidden = false;
  posicionarPeeks();
  if (reducido()) {
    cover.style.transition = "opacity .25s"; cover.style.opacity = "0";
    await espera(260); if (mio === gen) terminarPortada(); return;
  }
  const tipo = inv.entrada || "sobre";
  if (tipo === "sobre") await abrirSobre();
  else if (tipo === "telon") await abrirTelon();
  else if (tipo === "sello") await abrirSello();
  else await desvanecer();
  if (mio === gen) terminarPortada();
}
function terminarPortada() {
  cover.hidden = true; cover.innerHTML = ""; cover.style.cssText = "";
  document.body.classList.remove("bloqueado");
  abierta = true; animando = false;
  brillos();
  revelarHero();
  if (pendiente) { const p = pendiente; pendiente = null; render(p, { conPortada: false }); }
}
function desvanecer(response = 0.55) {
  return resorte({ response, alCambiar: (v) => {
    cover.style.opacity = 1 - v; cover.style.transform = `scale(${1 + v * 0.06})`;
    cover.style.filter = `blur(${v * 10}px)`;
  } }).listo;
}
async function abrirSobre() {
  const env = $(".env", cover), flap = $(".env-flap", cover), letter = $(".env-letter", cover), seal = $(".seal", cover);
  $$(".cv-hint,.cv-sonido", cover).forEach((h) => (h.style.opacity = 0));
  env.style.transform = "";
  const addr = $(".env-addr", cover);
  resorte({ response: 0.3, alCambiar: (v) => (addr.style.opacity = 1 - v) });
  resorte({ response: 0.28, alCambiar: (v) => { seal.style.opacity = 1 - v; seal.style.transform = `scale(${1 - v * 0.4})`; } });
  await espera(120);
  resorte({ response: 0.6, alCambiar: (v) => {
    flap.style.transform = `rotateX(${v * 180}deg)`;
    if (v > 0.5) flap.style.zIndex = 0;
  } });
  await espera(380);
  resorte({ damping: 0.78, response: 0.55, alCambiar: (v) => { letter.style.transform = `translateY(${-v * 46}%)`; } });
  await espera(760);
  await desvanecer(0.5);
}
async function abrirTelon() {
  const izq = $(".cortina.izq", cover), der = $(".cortina.der", cover), placa = $(".placa", cover);
  resorte({ response: 0.35, alCambiar: (v) => { placa.style.opacity = 1 - v; placa.style.transform = `translateY(${-v * 24}px) scale(${1 - v * 0.04})`; } });
  const top = $(".cv-top", cover); if (top) top.style.opacity = 0;
  await espera(140);
  cover.style.background = "transparent";
  resorte({ damping: 0.88, response: 0.95, alCambiar: (v) => {
    izq.style.transform = `scaleX(${1 - v * 0.86}) skewY(${v * 1.5}deg)`;
    der.style.transform = `scaleX(${1 - v * 0.86}) skewY(${-v * 1.5}deg)`;
  } });
  await espera(720);
  await desvanecer(0.45);
}
async function abrirSello() {
  const seal = $(".seal", cover);
  const r = seal.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const mitades = [-1, 1].map((lado) => {
    const m = seal.cloneNode(true);
    m.className = "seal sello-mitad"; m.removeAttribute("data-abrir");
    Object.assign(m.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", margin: 0,
      clipPath: lado < 0 ? "polygon(0 0, 54% 0, 44% 38%, 56% 60%, 46% 100%, 0 100%)" : "polygon(54% 0, 100% 0, 100% 100%, 46% 100%, 56% 60%, 44% 38%)" });
    document.body.appendChild(m);
    return { m, lado };
  });
  seal.style.visibility = "hidden";
  const radioMax = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
  resorte({ response: 0.9, alCambiar: (t) => {
    for (const { m, lado } of mitades) {
      m.style.transform = `translate(${lado * 70 * t}px, ${380 * t * t}px) rotate(${lado * 40 * t}deg)`;
      m.style.opacity = String(1 - t);
    }
  }, alTerminar: () => mitades.forEach(({ m }) => m.remove()) });
  await espera(90);
  // El contenido se revela desde el sello: el origen de la transición es lo que tocaste.
  await resorte({ response: 0.7, alCambiar: (t) => {
    const rad = Math.max(0, t) * radioMax;
    const mk = `radial-gradient(circle at ${cx}px ${cy}px, transparent ${rad}px, #000 ${rad + 1}px)`;
    cover.style.webkitMaskImage = mk; cover.style.maskImage = mk;
  } }).listo;
}

// ---------- brillos al abrir (confeti en plantillas infantiles, destellos en el resto) ----------
function brillos() {
  if (reducido()) return;
  const cv = document.createElement("canvas"); cv.className = "brillos"; document.body.appendChild(cv);
  const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const g = cv.getContext("2d"); g.scale(dpr, dpr);
  const confeti = document.body.dataset.t === "confeti";
  const acc = getComputedStyle(document.documentElement).getPropertyValue("--acc").trim() || "#c9a55a";
  const colores = confeti ? ["#ffb703", "#4cc9f0", "#ff5f4a", "#8ac926", "#b388eb", "#ff8fab"] : [acc, acc, "#fff6dc", "#ffffff"];
  const n = confeti ? 140 : 90;
  const ps = Array.from({ length: n }, () => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * (confeti ? 2.4 : Math.PI * 2);
    const v = (confeti ? 9 : 5) + Math.random() * (confeti ? 9 : 6);
    return { x: W / 2 + (Math.random() - 0.5) * 60, y: H * (confeti ? 0.62 : 0.45), vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      r: confeti ? 4 + Math.random() * 5 : 1 + Math.random() * 2.6, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
      c: colores[(Math.random() * colores.length) | 0], vida: 1, dec: 0.006 + Math.random() * 0.008, estrella: !confeti && Math.random() < 0.18 };
  });
  let prev = performance.now();
  (function cuadro(t) {
    const k = Math.min(2.5, (t - prev) / 16.7); prev = t;
    g.clearRect(0, 0, W, H);
    let vivos = 0;
    for (const p of ps) {
      if (p.vida <= 0) continue; vivos++;
      p.vx *= Math.pow(confeti ? 0.985 : 0.96, k); p.vy = p.vy * Math.pow(confeti ? 0.985 : 0.96, k) + (confeti ? 0.32 : 0.06) * k;
      p.x += p.vx * k; p.y += p.vy * k; p.rot += p.vr * k; p.vida -= p.dec * k;
      g.globalAlpha = Math.max(0, Math.min(1, p.vida * 1.6));
      g.fillStyle = p.c;
      if (confeti) {
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, Math.cos(p.rot * 2)); g.fillRect(-p.r, -p.r * 0.45, p.r * 2, p.r * 0.9); g.restore();
      } else if (p.estrella) {
        const s = p.r * 3.2; g.save(); g.translate(p.x, p.y); g.rotate(p.rot * 0.3); g.beginPath();
        for (let i = 0; i < 8; i++) { const rr = i % 2 ? s * 0.28 : s; const a = (i * Math.PI) / 4; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        g.closePath(); g.fill(); g.restore();
      } else {
        g.shadowColor = p.c; g.shadowBlur = 8; g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
      }
    }
    if (vivos) requestAnimationFrame(cuadro); else cv.remove();
  })(prev);
}

// ---------- contenido ----------
function htmlContenido(inv) {
  const tipoNombre = TIPOS[inv.tipo]?.nombre || "";
  const deco = plantilla(inv.plantilla).deco;
  const portada = url(inv.portada);
  const galeria = (inv.galeria || []).map(url).filter(Boolean);
  const crono = (inv.cronograma || []).filter((c) => c.titulo || c.hora);
  const hayLugar = !!(inv.lugar || inv.direccion || inv.mapa);
  const extras = [
    inv.anfitriones && { ico: I.gente, t: "Anfitriones", v: inv.anfitriones },
    inv.vestimenta && { ico: I.ropa, t: "Código de vestimenta", v: inv.vestimenta },
    inv.notas && { ico: I.nota, t: "Notas", v: inv.notas },
  ].filter(Boolean);

  return `
  <div class="col-izq">
    <header class="hero" style="order:1">
      ${portada ? `<div class="portada rv fp-${esc(inv.fondoPortada || "normal")}" style="--foto:url('${esc(portada)}')"><img src="${esc(portada)}" alt="" decoding="async"></div>` : `<div class="deco rv" aria-hidden="true">${deco}</div>`}
      <p class="kicker rv">${esc(inv.subtitulo || tipoNombre)}</p>
      <h1 class="display rv">${esc(inv.titulo)}</h1>
      <p class="fecha-hero rv">${esc(fechaCorta(inv))} · ${esc(hora(inv))}</p>
    </header>
    <section class="count" style="order:3" aria-label="Cuenta regresiva">
      <p class="kicker rv">Faltan</p>
      <div class="count-grid rv" id="reloj">
        ${["Días", "Horas", "Min", "Seg"].map((n, i) => `<div class="cell"><b data-u="${i}">00</b><span>${n}</span></div>`).join("")}
      </div>
    </section>
    <div class="cta-pc rv">
      <button class="btn pri" data-rsvp>${I.wa} Confirmar asistencia</button>
      <button class="btn" data-share>${I.compartir} Compartir</button>
    </div>
  </div>

  <div class="col-der">
    <section class="greet bento" style="order:2">
      ${INVITADO ? `<p class="hola rv">Hola ${esc(INVITADO)},</p>` : `<p class="hola rv">¡Estás invitado!</p>`}
      ${inv.mensaje ? `<p class="msg rv">${conSaltos(inv.mensaje)}</p>` : ""}
    </section>

    <section class="bento" style="order:4">
      <h2 class="h2 rv">Cuándo y dónde</h2>
      <div class="card info rv">
        <div class="fila"><span class="ico">${I.cal}</span><div><small>Fecha</small><p>${esc(fechaLarga(inv))}</p></div></div>
        <div class="fila"><span class="ico">${I.reloj}</span><div><small>Hora</small><p>${esc(hora(inv))}</p></div></div>
        ${hayLugar ? `<div class="fila"><span class="ico">${I.pin}</span><div><small>Lugar</small><p>${esc(inv.lugar)}<span>${esc(inv.direccion)}</span></p></div></div>` : ""}
        <div class="acciones">
          ${hayLugar ? `<button class="btn" data-mapa>${I.ruta} Cómo llegar</button>` : ""}
          <button class="btn" data-cal ${hayLugar ? "" : 'style="grid-column:1/-1"'}>${I.mas} Al calendario</button>
        </div>
      </div>
    </section>

    ${crono.length ? `<section class="bento bento-tl" style="order:5">
      <h2 class="h2 rv">Programa</h2>
      <ol class="tl" id="tl"><span class="tl-fill"></span>
        ${crono.map((c) => `<li class="rv"><span class="dot"><i></i></span><div><span class="hora">${esc(c.hora)}</span><h3>${esc(c.titulo)}</h3>${c.detalle ? `<p>${esc(c.detalle)}</p>` : ""}</div></li>`).join("")}
      </ol>
    </section>` : ""}

    ${extras.length ? `<section class="extras" style="order:6">
      ${extras.map((x) => `<div class="card extra rv"><span class="ico">${x.ico}</span><div><h3>${x.t}</h3><p>${conSaltos(x.v)}</p></div></div>`).join("")}
    </section>` : ""}

    ${galeria.length ? `<section class="bento bento-gal" style="order:7">
      <h2 class="h2 rv">Momentos</h2>
      <div class="gal rv">${galeria.map((g) => `<figure><img src="${esc(g)}" alt="" loading="lazy" decoding="async"></figure>`).join("")}</div>
    </section>` : ""}

    <footer class="pie" style="order:8">
      <div class="deco" aria-hidden="true">${deco}</div>
      <button class="btn" data-share>${I.wa} Compartir por WhatsApp</button>
      <span class="firma">Invitación digital · Geinz</span>
    </footer>
  </div>`;
}

function htmlDock(inv) {
  return `${url(inv.musica) ? `<button class="btn ic" data-musica aria-label="Reproducir música" aria-pressed="false">${I.play}<span class="eq"><i></i><i></i><i></i></span></button>` : ""}
    <button class="btn pri" data-rsvp>${I.wa} Confirmar asistencia</button>
    <button class="btn ic" data-share aria-label="Compartir por WhatsApp">${I.compartir}</button>`;
}

function render(inv, { conPortada }) {
  INV = inv;
  aplicarTema(inv);
  main.innerHTML = htmlContenido(inv);
  dock.innerHTML = htmlDock(inv);
  if (musica && musicaSrc !== url(inv.musica)) { musica.pause(); musica = null; musicaSrc = ""; }
  pintarBotonMusica();
  montarPeeks(inv);
  iniciarReloj(inv);
  activarScroll();
  if (conPortada) { main.hidden = true; dock.hidden = true; montarPortada(inv); }
  else {
    cover.hidden = true; main.hidden = false; dock.hidden = false; abierta = true;
    document.body.classList.remove("bloqueado");
    main.querySelectorAll(".rv").forEach((el) => { el.classList.add("vis"); el.style.opacity = 1; });
    posicionarPeeks(); alScroll();
  }
}

// ---------- revelados con resorte ----------
function aparecer(el, demora = 0) {
  if (el.classList.contains("vis")) return;
  el.classList.add("vis");
  setTimeout(() => resorte({ damping: 0.86, response: 0.62, alCambiar: (v) => {
    el.style.opacity = Math.min(1, Math.max(0, v));
    el.style.transform = `translateY(${(1 - v) * 26}px)`;
  }, alTerminar: () => (el.style.transform = "") }), demora);
}
function revelarHero() {
  main.querySelectorAll(".col-izq .rv").forEach((el, i) => aparecer(el, i * 80));
  activarScroll();
  posicionarPeeks(); alScroll();
}
function activarScroll() {
  observador?.disconnect();
  observador = new IntersectionObserver((entradas) => {
    let n = 0;
    for (const e of entradas) if (e.isIntersecting && abierta) { aparecer(e.target, n++ * 70); observador.unobserve(e.target); }
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
  main.querySelectorAll(".rv").forEach((el) => observador.observe(el));
}
function actualizarTimeline() {
  const tl = $("#tl"); if (!tl) return;
  const r = tl.getBoundingClientRect(), linea = innerHeight * 0.62;
  const p = Math.max(0, Math.min(1, (linea - r.top) / r.height));
  $(".tl-fill", tl).style.transform = `scaleY(${p})`;
  tl.querySelectorAll("li").forEach((li) => li.classList.toggle("on", li.getBoundingClientRect().top + 16 < linea));
}

// ---------- stickers que se asoman por los bordes ----------
const peeksCapa = document.createElement("div");
peeksCapa.className = "peeks"; peeksCapa.setAttribute("aria-hidden", "true");
document.body.appendChild(peeksCapa);
let PEEKS = [];
function montarPeeks(inv) {
  PEEKS.forEach((p) => p.anim?.parar());
  peeksCapa.innerHTML = "";
  const lista = (inv.stickers || []).map(url).filter(Boolean).slice(0, 8);
  PEEKS = lista.map((src, k) => {
    const el = document.createElement("img");
    el.src = src; el.alt = ""; el.decoding = "async";
    const lado = k % 2 ? "der" : "izq";
    el.className = "peek peek--" + lado;
    peeksCapa.appendChild(el);
    return { el, lado, k, v: 0, top: 0, visto: false, rot: (k % 3 - 1) * 6 + (lado === "izq" ? 8 : -8) };
  });
  PEEKS.forEach(pintarPeek);
}
function posicionarPeeks() {
  if (!PEEKS.length || main.hidden) { peeksCapa.style.height = "0px"; return; }
  peeksCapa.style.height = "0px";
  const H = Math.max(document.documentElement.scrollHeight, main.offsetHeight);
  peeksCapa.style.height = H + "px";
  const n = PEEKS.length, ini = PC() ? 0.1 : 0.16;
  PEEKS.forEach((p, k) => { p.top = (ini + (0.92 - ini) * (k + 0.5) / n) * H; p.el.style.top = p.top + "px"; });
}
function pintarPeek(p) {
  const w = p.el.offsetWidth || 120;
  const oculto = w * 1.08, asomado = w * (PC() ? 0.34 : 0.44); // se asoma ~2/3 en PC y ~1/2 en móvil
  const x = mezcla(oculto, asomado, p.v);
  const centro = p.top + w / 2 - (scrollY + innerHeight / 2);
  const par = reducido() ? 0 : -centro * 0.12;
  const giro = p.rot * p.v + (reducido() ? 0 : centro * 0.01 * (p.lado === "izq" ? 1 : -1));
  p.el.style.transform = `translate(${p.lado === "izq" ? -x : x}px, ${par}px) rotate(${giro}deg)`;
  p.el.style.opacity = Math.min(1, p.v * 1.4);
}
function actualizarPeeks() {
  if (!abierta) return;
  for (const p of PEEKS) {
    if (!p.visto && p.top < scrollY + innerHeight * 0.8 && p.top > scrollY - innerHeight * 0.5) {
      p.visto = true;
      // Entra con un poco de rebote: se "asoma" con impulso, como un personaje que se asoma.
      p.anim = resorte({ desde: p.v, hasta: 1, damping: 0.62, response: 0.75, alCambiar: (v) => { p.v = v; pintarPeek(p); } });
    } else pintarPeek(p);
  }
}

let scrollRaf = 0;
function alScroll() { actualizarTimeline(); actualizarPeeks(); }
addEventListener("scroll", () => { cancelAnimationFrame(scrollRaf); scrollRaf = requestAnimationFrame(alScroll); }, { passive: true });
addEventListener("resize", () => { posicionarPeeks(); alScroll(); });

// ---------- cuenta regresiva ----------
function iniciarReloj(inv) {
  clearInterval(relojTimer);
  const meta = instante(inv).getTime();
  const tick = () => {
    const el = $("#reloj"); if (!el) return;
    const s = Math.floor((meta - Date.now()) / 1000);
    if (isNaN(s)) return;
    if (s <= 0) {
      const sigue = meta + (inv.duracionHoras || 5) * 3600e3 > Date.now();
      el.outerHTML = `<p class="count-fin">${sigue ? "¡Es hoy! Te esperamos 🎉" : "Gracias por acompañarnos 💛"}</p>`;
      clearInterval(relojTimer); return;
    }
    const v = [Math.floor(s / 86400), Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60];
    v.forEach((n, i) => { const b = el.querySelector(`[data-u="${i}"]`); const t = String(n).padStart(2, "0"); if (b.textContent !== t) b.textContent = t; });
  };
  tick(); relojTimer = setInterval(tick, 1000);
}

// ---------- calendario ----------
const utcTxt = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
function rango(inv) { const a = instante(inv); return [a, new Date(a.getTime() + (inv.duracionHoras || 4) * 3600e3)]; }
function enlaceGeneral(inv) {
  if (location.pathname.includes("/invitacion/") && inv.id) return `${location.origin}/invitacion/${encodeURIComponent(inv.id)}`;
  const u = new URL(location.href);
  ["g", "p", "preview"].forEach((k) => u.searchParams.delete(k));
  if (inv.id) u.searchParams.set("id", inv.id);
  return u.toString();
}
function descripcion(inv) { return `${inv.mensaje || ""}\n\nInvitación: ${enlaceGeneral(inv)}`.trim(); }
function urlGoogleCal(inv) {
  const [a, b] = rango(inv);
  const p = new URLSearchParams({ action: "TEMPLATE", text: inv.titulo || "Evento", dates: `${utcTxt(a)}/${utcTxt(b)}`, details: descripcion(inv), location: lugarTexto(inv) });
  return "https://calendar.google.com/calendar/render?" + p;
}
function urlOutlook(inv) {
  const [a, b] = rango(inv);
  const p = new URLSearchParams({ path: "/calendar/action/compose", rru: "addevent", subject: inv.titulo || "Evento", startdt: a.toISOString(), enddt: b.toISOString(), body: descripcion(inv), location: lugarTexto(inv) });
  return "https://outlook.live.com/calendar/0/deeplink/compose?" + p;
}
function textoIcs(inv) {
  const [a, b] = rango(inv);
  const e = (t) => String(t || "").replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Geinz//Invitaciones//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT", `UID:${inv.id || "inv"}-${a.getTime()}@geinz`, `DTSTAMP:${utcTxt(new Date())}`, `DTSTART:${utcTxt(a)}`, `DTEND:${utcTxt(b)}`,
    `SUMMARY:${e(inv.titulo)}`, `LOCATION:${e(lugarTexto(inv))}`, `DESCRIPTION:${e(descripcion(inv))}`, `URL:${enlaceGeneral(inv)}`,
    "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", `DESCRIPTION:${e(inv.titulo)}`, "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].join("\r\n");
}
function descargarIcs(inv) {
  const ics = textoIcs(inv);
  if (IOS) { location.href = "data:text/calendar;charset=utf-8," + encodeURIComponent(ics); return; } // Safari lo abre en Calendario
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  a.download = (inv.titulo || "evento").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") + ".ics";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  aviso("Abre el archivo para añadirlo a tu calendario");
}
function menuCalendario(inv) {
  const { sheet, cerrar } = hoja(`
    <h2>Añadir al calendario</h2><p class="sub">${esc(fechaLarga(inv))} · ${esc(hora(inv))}</p>
    <div class="opciones">
      <a class="opcion" href="${esc(urlGoogleCal(inv))}" target="_blank" rel="noopener" data-cierra>${I.g}<span><b>Google Calendar</b><small>Android, Gmail y web</small></span></a>
      <button class="opcion" data-ics>${I.apple}<span><b>Calendario de Apple</b><small>iPhone, iPad y Mac</small></span></button>
      <a class="opcion" href="${esc(urlOutlook(inv))}" target="_blank" rel="noopener" data-cierra>${I.outlook}<span><b>Outlook</b><small>Hotmail, Outlook.com</small></span></a>
      <button class="opcion" data-ics>${I.mas}<span><b>Otro calendario</b><small>Descargar archivo .ics</small></span></button>
    </div>`, "Añadir al calendario");
  sheet.addEventListener("click", (e) => {
    if (e.target.closest("[data-ics]")) { descargarIcs(inv); cerrar(); }
    else if (e.target.closest("[data-cierra]")) setTimeout(cerrar, 250);
  });
}

// ---------- cómo llegar ----------
function menuMapa(inv) {
  const destino = lugarTexto(inv) || inv.lugar || "";
  const propio = url(inv.mapa);
  const google = propio || "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(destino);
  const waze = "https://waze.com/ul?q=" + encodeURIComponent(destino) + "&navigate=yes";
  const apple = "https://maps.apple.com/?daddr=" + encodeURIComponent(destino);
  const { sheet, cerrar } = hoja(`
    <h2>Cómo llegar</h2><p class="sub">${esc(inv.lugar || "")}${inv.direccion ? " · " + esc(inv.direccion) : ""}</p>
    <div class="opciones">
      <a class="opcion" href="${esc(google)}" target="_blank" rel="noopener" data-cierra>${I.g}<span><b>Google Maps</b><small>Ruta desde donde estás</small></span></a>
      ${destino ? `<a class="opcion" href="${esc(waze)}" target="_blank" rel="noopener" data-cierra>${I.waze}<span><b>Waze</b><small>Navegación con tráfico</small></span></a>` : ""}
      ${APPLE && destino ? `<a class="opcion" href="${esc(apple)}" target="_blank" rel="noopener" data-cierra>${I.apple}<span><b>Mapas de Apple</b><small>iPhone y Mac</small></span></a>` : ""}
      ${destino ? `<button class="opcion" data-copiar>${I.copiar}<span><b>Copiar dirección</b><small>Para pegarla en un taxi o app</small></span></button>` : ""}
    </div>`, "Cómo llegar");
  sheet.addEventListener("click", async (e) => {
    if (e.target.closest("[data-copiar]")) {
      try { await navigator.clipboard.writeText(destino); aviso("Dirección copiada"); } catch { prompt("Copia la dirección:", destino); }
      cerrar();
    } else if (e.target.closest("[data-cierra]")) setTimeout(cerrar, 250);
  });
}

// ---------- compartir ----------
function compartir(inv) {
  const texto = `💌 Te comparto la invitación: *${inv.titulo}*\n${fechaLarga(inv)} · ${hora(inv)}\n\nÁbrela aquí 👉 ${enlaceGeneral(inv)}`;
  window.open("https://wa.me/?text=" + encodeURIComponent(texto), "_blank", "noopener");
}

// ---------- música (empieza con un toque: al abrir o con ▶) ----------
function pintarBotonMusica() {
  const on = !!musica?.sonando;
  $$("[data-musica]").forEach((b) => {
    b.classList.toggle("sonando", on); b.setAttribute("aria-pressed", String(on));
    b.setAttribute("aria-label", on ? "Pausar música" : "Reproducir música");
  });
}
function iniciarMusica(inv, demora = 0) {
  const src = url(inv.musica); if (!src) return;
  if (!musica || musicaSrc !== src) { musica?.pause(); musica = crearMusica(src); musicaSrc = src; }
  const go = () => musica.play().then(pintarBotonMusica).catch(() => { pintarBotonMusica(); });
  if (demora) { contexto(); setTimeout(go, demora); } else go();
  setTimeout(pintarBotonMusica, demora + 50);
}
function alternarMusica() {
  if (!INV) return;
  if (musica?.sonando) { musica.pause(); pintarBotonMusica(); }
  else iniciarMusica(INV);
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden && musica?.sonando) { musica.pause(); reanudar = true; }
  else if (!document.hidden && reanudar) { reanudar = false; musica?.play().then(pintarBotonMusica).catch(() => {}); }
});

// ---------- hoja (abajo en móvil, centrada en PC): arrastrable con resorte e impulso ----------
function proyectar(v, d = 0.998) { return (v / 1000) * d / (1 - d); }
function hoja(html, etiqueta) {
  sheetRoot.innerHTML = `<div class="scrim"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(etiqueta)}"><div class="grip"></div>${html}</div>`;
  const scrim = $(".scrim", sheetRoot), sheet = $(".sheet", sheetRoot);
  const pc = PC();
  let y = 0, anim = null, vivo = true;
  const dist = () => (pc ? 60 : sheet.offsetHeight);
  const pintar = (yy) => {
    y = yy; sheet.style.transform = `translateY(${yy}px)` + (pc ? ` scale(${1 - Math.max(0, yy) / dist() * 0.04})` : "");
    const k = Math.max(0, 1 - yy / dist());
    scrim.style.opacity = String(k); if (pc) sheet.style.opacity = String(k);
  };
  document.body.classList.add("bloqueado");
  pintar(dist());
  anim = resorte({ desde: dist(), hasta: 0, response: pc ? 0.34 : 0.4, alCambiar: pintar });
  function cerrar(vel = 0) {
    if (!vivo) return; vivo = false;
    anim?.parar();
    removeEventListener("keydown", tecla);
    anim = resorte({ desde: y, hasta: dist(), velocidad: vel, response: 0.32, alCambiar: pintar, alTerminar: () => {
      sheetRoot.innerHTML = ""; document.body.classList.remove("bloqueado");
    } });
  }
  const tecla = (e) => { if (e.key === "Escape") cerrar(); };
  addEventListener("keydown", tecla);
  scrim.addEventListener("click", () => cerrar());
  if (!pc) {
    let inicio = null, hist = [];
    sheet.addEventListener("pointerdown", (e) => {
      if (e.target.closest("input,textarea,button,a")) return;
      anim?.parar();
      inicio = { py: e.clientY, y }; hist = [{ t: e.timeStamp, y: e.clientY }];
      sheet.setPointerCapture(e.pointerId);
    });
    sheet.addEventListener("pointermove", (e) => {
      if (!inicio) return;
      let d = inicio.y + (e.clientY - inicio.py);
      if (d < 0) d = -(Math.abs(d) * 120) / (120 + Math.abs(d) * 0.55); // resistencia progresiva
      pintar(d);
      hist.push({ t: e.timeStamp, y: e.clientY }); if (hist.length > 6) hist.shift();
    });
    const soltar = () => {
      if (!inicio) return; inicio = null;
      const a = hist[0], b = hist[hist.length - 1];
      const v = b && a && b.t > a.t ? ((b.y - a.y) / (b.t - a.t)) * 1000 : 0;
      if (y + proyectar(v) > dist() * 0.45) cerrar(v);
      else anim = resorte({ desde: y, hasta: 0, velocidad: v, response: 0.36, alCambiar: pintar });
    };
    sheet.addEventListener("pointerup", soltar); sheet.addEventListener("pointercancel", soltar);
  }
  return { sheet, cerrar };
}

// ---------- confirmación ----------
function abrirRsvp(inv) {
  const num = soloDigitos(inv.whatsapp);
  const { sheet, cerrar } = hoja(`
    <h2 id="rs-t">Confirma tu asistencia</h2>
    <p class="sub">${esc(inv.titulo)} · ${esc(fechaCorta(inv))}</p>
    <label class="campo"><span>Tu nombre</span><input id="rs-n" autocomplete="name" maxlength="60" value="${esc(INVITADO)}" placeholder="Nombre y apellido"></label>
    <div class="campo"><span>¿Asistirás?</span><div class="seg" id="rs-a"><span class="pill"></span>
      <button type="button" aria-pressed="true" data-v="1">Sí, ahí estaré</button><button type="button" aria-pressed="false" data-v="0">No podré</button></div></div>
    <div class="campo" id="rs-pc"><span>Personas (contándote)</span><div class="stepper">
      <button type="button" data-d="-1" aria-label="Menos">−</button><output id="rs-p">1</output><button type="button" data-d="1" aria-label="Más">+</button></div></div>
    <label class="campo"><span>Mensaje (opcional)</span><textarea id="rs-m" rows="2" maxlength="300" placeholder="Unas palabras para los anfitriones"></textarea></label>
    <a class="btn pri" id="rs-go" target="_blank" rel="noopener">${I.wa} Enviar por WhatsApp</a>
    ${num ? "" : `<p class="aviso">El anfitrión aún no configuró su WhatsApp.</p>`}`, "Confirma tu asistencia");
  const nombre = $("#rs-n", sheet), seg = $("#rs-a", sheet), pill = $(".pill", seg), out = $("#rs-p", sheet), go = $("#rs-go", sheet), msj = $("#rs-m", sheet);
  let asiste = true, personas = 1;
  const actualizar = () => {
    const n = nombre.value.trim() || "un invitado";
    out.textContent = personas;
    sheet.querySelector('[data-d="-1"]').disabled = personas <= 1;
    sheet.querySelector('[data-d="1"]').disabled = personas >= MAX_P;
    $("#rs-pc", sheet).style.display = asiste ? "" : "none";
    const extra = msj.value.trim() ? `\n\n💬 ${msj.value.trim()}` : "";
    const texto = asiste
      ? `¡Hola! 👋 Soy *${n}* y confirmo mi asistencia a *${inv.titulo}* (${fechaLarga(inv).toLowerCase()}, ${hora(inv)}).\nSeremos *${personas}* ${personas === 1 ? "persona" : "personas"}. ¡Gracias por la invitación! 🎉${extra}`
      : `Hola, soy *${n}*. Lamentablemente no podré asistir a *${inv.titulo}*. ¡Muchas gracias por la invitación! 💛${extra}`;
    go.href = num ? `https://wa.me/${num}?text=${encodeURIComponent(texto)}` : "#";
    go.toggleAttribute("aria-disabled", !num);
  };
  const moverPill = (a) => {
    const tf = getComputedStyle(pill).transform;
    const desde = tf && tf !== "none" ? new DOMMatrix(tf).m41 : 0;
    resorte({ desde, hasta: a ? 0 : pill.offsetWidth, response: 0.32, alCambiar: (x) => (pill.style.transform = `translateX(${x}px)`) });
  };
  seg.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    asiste = b.dataset.v === "1";
    seg.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    moverPill(asiste); actualizar();
  });
  sheet.querySelectorAll("[data-d]").forEach((b) => b.addEventListener("click", () => {
    personas = Math.max(1, Math.min(MAX_P, personas + +b.dataset.d)); vibrar(6); actualizar();
  }));
  nombre.addEventListener("input", actualizar); msj.addEventListener("input", actualizar);
  go.addEventListener("click", (e) => {
    if (!num) { e.preventDefault(); aviso("Falta el WhatsApp del anfitrión"); return; }
    if (!nombre.value.trim()) { e.preventDefault(); nombre.focus(); sacudir(nombre); return; }
    if (!PREVIEW && INV.id) registrarRsvp(INV.id, { nombre: nombre.value.trim(), personas: asiste ? personas : 0, asiste }).catch(() => {});
    aviso("¡Gracias! Abriendo WhatsApp…");
    setTimeout(cerrar, 400);
  });
  actualizar();
  setTimeout(() => (INVITADO ? go : nombre).focus({ preventScroll: true }), 350);
}

// ---------- feedback ----------
function vibrar(ms) { try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(ms); } catch {} }
let avisoT = 0;
function aviso(t) {
  let el = $(".toast"); if (!el) { el = document.createElement("div"); el.className = "toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
  el.textContent = t; requestAnimationFrame(() => el.classList.add("si"));
  clearTimeout(avisoT); avisoT = setTimeout(() => el.classList.remove("si"), 2400);
}
function sacudir(el) {
  resorte({ desde: 0, hasta: 0, velocidad: 900, damping: 0.25, response: 0.25, alCambiar: (x) => (el.style.transform = `translateX(${x}px)`) });
}

// ---------- eventos ----------
document.addEventListener("click", (e) => {
  if (!INV) return;
  const t = e.target.closest("[data-rsvp],[data-share],[data-cal],[data-mapa],[data-musica]");
  if (!t || t.closest(".sheet")) return;
  if (t.matches("[data-rsvp]")) abrirRsvp(INV);
  else if (t.matches("[data-share]")) compartir(INV);
  else if (t.matches("[data-cal]")) menuCalendario(INV);
  else if (t.matches("[data-mapa]")) menuMapa(INV);
  else if (t.matches("[data-musica]")) alternarMusica();
});

function noEncontrada(msg) {
  document.body.classList.remove("cargando");
  cover.hidden = true;
  main.hidden = false;
  main.innerHTML = `<div class="vacio"><div style="font-size:2.4rem">💌</div><h1>${msg}</h1><p>Revisa el enlace o pídele uno nuevo a quien te invitó.</p></div>`;
}

// ---------- arranque ----------
async function iniciar() {
  if (PREVIEW) {
    document.body.classList.add("preview");
    document.body.classList.remove("cargando");
    addEventListener("message", (e) => {
      if (e.origin !== location.origin || e.data?.tipo !== "inv") return;
      const reabrir = !!e.data.reproducir || !INV;
      if (animando && !reabrir) { pendiente = e.data.inv; return; }
      if (reabrir) { abierta = false; musica?.pause(); }
      animando = false; pendiente = null;
      $$(".sello-mitad,.brillos").forEach((m) => m.remove());
      render(e.data.inv, { conPortada: reabrir || !abierta });
    });
    parent.postMessage({ tipo: "lista" }, location.origin);
    return;
  }
  if (!ID) return noEncontrada("Falta el código de la invitación");
  try {
    const inv = await obtenerInvitacion(ID);
    if (!inv) return noEncontrada("No encontramos esta invitación");
    render(inv, { conPortada: true });
  } catch (e) {
    console.error(e);
    return noEncontrada("No pudimos cargar la invitación");
  }
  document.body.classList.remove("cargando");
}
iniciar();
