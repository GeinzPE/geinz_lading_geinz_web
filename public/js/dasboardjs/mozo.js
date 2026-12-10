import { app, db } from "../db/db.js";
import { exigirSesion, usuarioGeinz, cerrarSesionGeinz, dialogoGeinz } from "/js/acceso/acceso_geinz.js";
import { tomarCandado, vigilarCandado, liberarCandado, avisarCerrado } from "/js/sesion/un_dispositivo.js";
import { verificarRecuperacion, crearRecuperacion, abrirWhatsAppRecuperacion, pedirSecreto, hashSecreto } from "/js/sesion/recuperacion.js";
import { negocio as negocioRol, rolLogin, rolRenovar, rolSalir, rolSecretoTipo, rolEntrarConSecreto } from "/js/sesion/roles_api.js";
import { tiendaDoc, tiendaSubDoc, tiendaSubCol, setUbicacion } from "../rutas/rutas.js";
import {
  abrirModalComprobante,
  armarSolicitud,
  htmlEstadoCliente,
  esc as escCm,
} from "../dasboardjs/comprobante_mesa.js";
import {
  doc,
  getDoc,
  getDocs,
  updateDoc,
  onSnapshot,
  query,
  where,
  writeBatch,
  arrayUnion,
  serverTimestamp,
  setDoc,
  deleteField,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import {
  getMessaging,
  getToken,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging.js";

/* ══════════════ Helpers de DOM (nunca revientan si falta un id) ══════════════ */
const $ = (id) => document.getElementById(id);
function on(id, ev, fn) {
  const el = $(id);
  if (el) el.addEventListener(ev, fn);
  else console.warn(`[mozo] falta #${id} en el HTML`);
}
function setText(id, txt) {
  const el = $(id);
  if (el) el.textContent = txt;
}

/* ══════════════ Identificación del negocio ══════════════ */
let tiendaId = null;
let localidad = null;
// true cuando el panel está embebido dentro del dashboard del dueño
const esAdmin =
  window.parent !== window && !!sessionStorage.getItem("tiendaId");

const mesasColRef = () => tiendaSubCol(localidad, "tiendas", tiendaId, "mesas");
const gruposColRef = () =>
  tiendaSubCol(localidad, "tiendas", tiendaId, "grupos_mesas");
const pedidosColRef = () =>
  tiendaSubCol(localidad, "tiendas", tiendaId, "pedidos");
const llamadosColRef = () =>
  tiendaSubCol(localidad, "tiendas", tiendaId, "llamados_mesa");
const mozosColRef = () => tiendaSubCol(localidad, "tiendas", tiendaId, "mozos");
const productosColRef = () =>
  tiendaSubCol(localidad, "tiendas", tiendaId, "productos");

/* ══════════════ Utilidades ══════════════ */
function escapeHtml(str) {
  return String(str ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}
function fmtMoney(n) {
  return "S/ " + Number(n || 0).toFixed(2);
}
function estItem(it, ped) {
  return (
    it.estadoItem ||
    (["en_preparacion", "entregado"].includes(ped?.estadoMesa)
      ? ped.estadoMesa
      : "aceptado")
  );
}
function derivarEstadoMesa(productos, fb) {
  const e = (productos || []).map((i) => i.estadoItem).filter(Boolean);
  if (!e.length) return fb || null;
  if (e.includes("aceptado")) return "aceptado";
  if (e.includes("en_preparacion")) return "en_preparacion";
  return "entregado";
}
function toDate(ts) {
  return ts && typeof ts.toDate === "function" ? ts.toDate() : null;
}
function timeAgoCorto(date) {
  if (!date) return "—";
  const min = Math.floor((Date.now() - date.getTime()) / 60000);
  if (min < 1) return "recién";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const restMin = min % 60;
  return `${h}h ${restMin}m`;
}
// alTocar: qué hacer al tocar el aviso. Devuelve una función para quitarlo.
function toast(msg, type = "", { alTocar = null, duracion = 3200 } = {}) {
  const wrap = $("toastWrap");
  if (!wrap) return;
  const el = document.createElement("div");
  el.className = "mz-toast" + (type === "error" ? " err" : "");
  el.textContent = msg;
  Object.assign(el.style, {
    pointerEvents: "auto", // permite tocarlo aunque el contenedor no reciba toques
    touchAction: "pan-y", // el gesto horizontal lo maneja el aviso
    userSelect: "none",
    webkitUserSelect: "none",
    cursor: alTocar ? "pointer" : "grab",
  });
  wrap.appendChild(el);
  return activarDeslizar(el, duracion, alTocar);
}
// Como en Android: se arrastra a un costado para quitarlo; si no, se va solo
function activarDeslizar(el, duracion, alTocar) {
  const suave = "translate .2s ease-out, opacity .2s ease-out";
  let timer = 0;
  let dedo = null; // id del puntero que está arrastrando
  let x0 = 0;
  let t0 = 0;
  let dx = 0;
  let cerrado = false;

  const cerrar = (x, y) => {
    if (cerrado) return;
    cerrado = true;
    clearTimeout(timer);
    el.style.pointerEvents = "none";
    el.style.transition = suave;
    el.style.translate = `${x}px ${y}px`;
    el.style.opacity = "0";
    setTimeout(() => el.remove(), 220);
  };
  const programar = () => (timer = setTimeout(() => cerrar(0, 6), duracion));

  el.addEventListener("pointerdown", (e) => {
    if (cerrado || dedo !== null || e.button > 0) return;
    clearTimeout(timer); // mientras lo toca, no desaparece
    dedo = e.pointerId;
    x0 = e.clientX;
    t0 = e.timeStamp;
    dx = 0;
    el.setPointerCapture(dedo);
    el.style.animation = "none";
    el.style.transition = "none";
  });
  el.addEventListener("pointermove", (e) => {
    if (cerrado || e.pointerId !== dedo) return;
    dx = e.clientX - x0;
    el.style.translate = `${dx}px 0px`;
    el.style.opacity = String(Math.max(0.2, 1 - Math.abs(dx) / el.offsetWidth));
  });
  const soltar = (e) => {
    if (cerrado || e.pointerId !== dedo) return;
    dedo = null;
    const lejos = Math.abs(dx) > el.offsetWidth * 0.35;
    const rapido = Math.abs(dx) > 30 && Math.abs(dx) / (e.timeStamp - t0) > 0.5;
    if (e.type === "pointerup" && (lejos || rapido))
      return cerrar(Math.sign(dx) * window.innerWidth, 0);
    // no llegó lo suficiente: vuelve a su lugar
    el.style.transition = suave;
    el.style.translate = "0px 0px";
    el.style.opacity = "";
    programar();
  };
  el.addEventListener("pointerup", soltar);
  el.addEventListener("pointercancel", soltar);
  // un toque (sin arrastrar) ejecuta la acción
  el.addEventListener("click", () => {
    if (!alTocar || cerrado || Math.abs(dx) > 8) return;
    cerrar(0, 0);
    alTocar();
  });
  programar();
  return () => cerrar(0, 6);
}
function openOverlay(id) {
  $(id)?.classList.add("show");
}
function closeOverlay(id) {
  $(id)?.classList.remove("show");
}
const detalleAbierto = () => $("overlay-detalle")?.classList.contains("show");

document
  .querySelectorAll("[data-close]")
  .forEach((btn) =>
    btn.addEventListener("click", () => closeOverlay(btn.dataset.close)),
  );
document.querySelectorAll(".overlay").forEach((ov) =>
  ov.addEventListener("click", (e) => {
    // el login no se puede cerrar tocando afuera
    if (e.target === ov && ov.id !== "mozoSelectOverlay") closeOverlay(ov.id);
  }),
);

let confirmCallback = null;
function askConfirm(title, body, onConfirm, confirmLabel = "Sí, continuar") {
  setText("confirm-title", title);
  setText("confirm-body", body);
  setText("btn-confirm-action-label", confirmLabel);
  confirmCallback = onConfirm;
  openOverlay("overlay-confirm");
}
on("btn-confirm-action", "click", async () => {
  const btn = $("btn-confirm-action");
  const label = $("btn-confirm-action-label");
  const original = label.textContent;
  btn.disabled = true;
  label.innerHTML = '<span class="spinner"></span>';
  try {
    if (confirmCallback) await confirmCallback();
    closeOverlay("overlay-confirm");
  } catch (err) {
    console.error(err);
    toast("Ocurrió un error, intenta de nuevo.", "error");
  } finally {
    btn.disabled = false;
    label.textContent = original;
    confirmCallback = null;
  }
});

/* ══════════════ Tema claro / oscuro ══════════════ */
function paintTema() {
  const t = document.documentElement.getAttribute("data-theme");
  setText("btnTema", t === "light" ? "☀️" : "🌙");
}
paintTema();
on("btnTema", "click", () => {
  const actual = document.documentElement.getAttribute("data-theme");
  const nuevo = actual === "light" ? "dark" : "light";
  const h = document.documentElement;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    h.classList.add("tt");
    setTimeout(() => h.classList.remove("tt"), 350);
  }
  h.setAttribute("data-theme", nuevo);
  try {
    localStorage.setItem("mozo_tema", nuevo);
  } catch {}
  paintTema();
});

/* ══════════════ Sonido ══════════════ */
let soundEnabled = localStorage.getItem("mozo_sound") !== "0";
let audioCtx = null;
function ensureAudio() {
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}
document.addEventListener("click", () => ensureAudio(), {
  once: true,
  capture: true,
});
function playTone(freqs, type = "sine") {
  if (!soundEnabled) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  freqs.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const start = now + i * 0.12;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.22, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.52);
  });
}
const soundPedidoNuevo = () => playTone([660, 880], "square");
const soundLlamado = () => playTone([740, 622, 740], "triangle");
const soundListo = () => playTone([880, 1108, 1318], "sine");
function paintSonido() {
  setText("sonidoEstado", soundEnabled ? "Activado" : "Desactivado");
}
paintSonido();
on("btnSonido", "click", () => {
  soundEnabled = !soundEnabled;
  localStorage.setItem("mozo_sound", soundEnabled ? "1" : "0");
  paintSonido();
  if (soundEnabled) {
    ensureAudio();
    playTone([880], "sine");
  }
  toast(soundEnabled ? "🔔 Sonido activado" : "🔕 Sonido desactivado");
});
function bellRing() {
  const b = $("btnAjustes");
  if (!b) return;
  b.classList.remove("ring-anim");
  void b.offsetWidth;
  b.classList.add("ring-anim");
}

/* ══════════════ Recarga forzada (limpia caché) ══════════════ */

async function recargaForzada() {
  if (!navigator.onLine) return toast("Sin internet, no se puede actualizar", "error");
  if (edicionSucia && detalleAbierto() && !confirm("Hay cambios sin guardar. ¿Actualizar igual?")) return;

  const btn = $("btnRecargar");
  btn.disabled = true;
  btn.textContent = "⏳ Actualizando…";
  try {
    // 1) Borra Cache Storage
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    // 2) Quita el service worker de esta página
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.unregister();

    // 3) Vuelve a descargar HTML, JS (incluye imports) y CSS
    const archivos = performance
      .getEntriesByType("resource")
      .map((r) => r.name)
      .filter((u) => u.startsWith(location.origin) && /\.(js|css)(\?|$)/.test(u));
    await Promise.allSettled(
      [...new Set([location.href, ...archivos])].map((u) => fetch(u, { cache: "reload" })),
    );
  } catch (e) {
    console.warn("No se pudo limpiar la caché:", e);
  }
  location.reload();
}
on("btnRecargar", "click", recargaForzada);
/* ══════════════ Ajustes (tema, sonido, avisos, instalación) ══════════════ */
const VAPID =
  "BHZ1cDOCNN3vIm8tUtSrvCgn-e4jIgR8wl8XloY-pLClHf3JrJpm2J29MPAQscFIM4SHzQtg_lkfo_P1ALeEuWQ";
const NKEY = "mozo_notif_ok";
const notifOk = () =>
  "Notification" in window &&
  Notification.permission === "granted" &&
  !!localStorage.getItem(NKEY);

function temaGuardado() {
  try {
    return localStorage.getItem("mozo_tema") || "auto";
  } catch {
    return "auto";
  }
}
function pintarTemaSeg() {
  const t = temaGuardado();
  document
    .querySelectorAll("#ajTema [data-t]")
    .forEach((b) => b.classList.toggle("on", b.dataset.t === t));
}
function aplicarTema(v) {
  const h = document.documentElement;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    h.classList.add("tt");
    setTimeout(() => h.classList.remove("tt"), 350);
  }
  try {
    if (v === "auto") localStorage.removeItem("mozo_tema");
    else localStorage.setItem("mozo_tema", v);
  } catch {}
  const real =
    v === "auto"
      ? matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark"
      : v;
  h.setAttribute("data-theme", real);
  paintTema();
  pintarBarra();
  pintarTemaSeg();
}
$("ajTema")?.addEventListener("click", (e) => {
  const b = e.target.closest("[data-t]");
  if (b) aplicarTema(b.dataset.t);
});

function pintarAvisos() {
  const ok = notifOk();
  setText("btnAvisos", ok ? "Avisos activados ✓" : "Activar avisos en este dispositivo");
  $("btnAjustes")?.classList.toggle("dot", ok);
}
async function registrarDispositivo(silencioso) {
  try {
    if (!("Notification" in window) || !("serviceWorker" in navigator))
      return "Este navegador no permite notificaciones.";
    if (!mozoActivo?.id || !tiendaId) return "Entra con tu usuario primero.";
    let p = Notification.permission;
    if (p === "default" && !silencioso) p = await Notification.requestPermission();
    if (p !== "granted")
      return silencioso ? false : "Permiso denegado. Actívalo en los ajustes del navegador.";
    const reg = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
    const token = await getToken(getMessaging(app), {
      vapidKey: VAPID,
      serviceWorkerRegistration: reg,
    });
    if (!token) return "No se pudo obtener el permiso de notificaciones.";
    const id = mozoActivo.id + "_" + (await hashPass(token)).slice(0, 24);
    await setDoc(
      tiendaSubDoc(localidad, "tiendas", tiendaId, "mozo_dispositivos", id),
      {
        rolId: mozoActivo.id,
        nombre: mozoActivo.nombre || "",
        token,
        activo: true,
        actualizadoEn: serverTimestamp(),
      },
      { merge: true },
    );
    localStorage.setItem(NKEY, "1");
    localStorage.setItem("mozo_disp_id", id);
    pintarAvisos();
    return true;
  } catch (e) {
    console.error(e);
    return silencioso ? false : "No se pudieron activar los avisos.";
  }
}
async function pintarRecMozo() {
  try {
    const rd = (await getDoc(doc(rolesColRef(), mozoActivo.id))).data() || {};
    const rec = rd.recuperacion;
    setText("rcT", rec?.hash
      ? `Activa: ${rec.tipo === "pin" ? "PIN" : "patrón"}. Te lo pedimos para entrar en otro celular o si olvidas tu contraseña.`
      : "Crea un PIN o un patrón para poder entrar en otro celular si pierdes el tuyo, o si olvidas tu contraseña.");
    setText("rcB", rec?.hash ? "Cambiar PIN o patrón" : "Crear PIN o patrón");
    if ($("rcB")) $("rcB").disabled = false;
    $("rcQ")?.classList.toggle("hidden", !rec?.hash);
    return rd;
  } catch {
    setText("rcT", "No se pudo revisar. Intenta de nuevo.");
    return {};
  }
}
const datosOlvide = () => ({ alias: localStorage.getItem("mozo_alias") || "", usuario: "" });
on("rcB", "click", async () => {
  const ref = doc(rolesColRef(), mozoActivo.id);
  const rd = (await getDoc(ref)).data() || {};
  if (rd.recuperacion?.hash && (await verificarRecuperacion(rd, mozoActivo.id, { titulo: "Confirma el actual", olvide: { ...datosOlvide(), usuario: rd.usuario || "" } })) !== true) return;
  const rec = await crearRecuperacion(mozoActivo.id);
  if (!rec) return;
  try {
    await updateDoc(ref, { recuperacion: rec });
    toast("Listo. Guardamos tu " + (rec.tipo === "pin" ? "PIN" : "patrón"));
  } catch (e) {
    console.error(e);
    toast("No se pudo guardar. Revisa tu conexión.", "error");
  }
  pintarRecMozo();
});
on("rcQ", "click", async () => {
  const ref = doc(rolesColRef(), mozoActivo.id);
  const rd = (await getDoc(ref)).data() || {};
  if (rd.recuperacion?.hash && (await verificarRecuperacion(rd, mozoActivo.id, { titulo: "Confirma para quitarlo", olvide: { ...datosOlvide(), usuario: rd.usuario || "" } })) !== true) return;
  try {
    await updateDoc(ref, { recuperacion: deleteField() });
    toast("Recuperación quitada");
  } catch (e) {
    console.error(e);
    toast("No se pudo quitar.", "error");
  }
  pintarRecMozo();
});
on("btnAvisos", "click", async () => {
  const b = $("btnAvisos");
  b.disabled = true;
  setText("avisoMsg", "Activando…");
  const r = await registrarDispositivo(false);
  b.disabled = false;
  setText("avisoMsg", r === true ? "Listo. Este dispositivo recibirá los avisos." : r);
  pintarAvisos();
});
on("btnAjustes", "click", () => {
  setText("ajCuenta", usuarioGeinz()?.email || "");
  if (!esAdmin && mozoActivo?.id) pintarRecMozo();
  setText(
    "ajSub",
    esAdmin
      ? "Modo Mozo"
      : `${mozoActivo?.nombre || "Mozo"} · ${localStorage.getItem("mozo_alias") || ""}`.replace(/ · $/, ""),
  );
  pintarTemaSeg();
  pintarAvisos();
  setText("avisoMsg", "");
  openOverlay("overlay-ajustes");
});
if (esAdmin) {
  $("ajRecBox")?.classList.add("hidden");
  $("ajAvisos")?.classList.add("hidden");
  $("ajApp")?.classList.add("hidden");
}
pintarTemaSeg();
pintarAvisos();

/* ══════════════ Instalar como app (sin barra del navegador) ══════════════ */
let promptInstalar = null;
const esApp = () =>
  navigator.standalone === true ||
  matchMedia("(display-mode: standalone)").matches;

// Usa la misma Cloud Function del perfil: logo del negocio + insignia Geinz
function ponerManifest(aliasManual) {
  const manual = /^[a-z0-9_.-]{2,60}$/i.test(String(aliasManual || "").trim())
    ? String(aliasManual).trim().toLowerCase()
    : null;
  const alias =
    manual ||
    location.pathname.match(/^\/perfil\/([^/]+)\/trabajadores/)?.[1] ||
    aliasSesion;
  // sin alias ni tienda conocida no hay manifest válido que generar
  // En dominio propio la Cloud Function resuelve el negocio por el host
  const hostPropio =
    !["geinztech.com", "www.geinztech.com", "localhost"].includes(location.hostname) &&
    !location.hostname.startsWith("127.");
  if (!alias && !(tiendaId && localidad) && !hostPropio) return;
  const q = new URLSearchParams();
  if (alias) q.set("a", decodeURIComponent(alias));
  else if (tiendaId && localidad) {
    q.set("id", tiendaId);
    q.set("l", localidad);
    const d = localStorage.getItem("departamento_pwa");
    const pv = localStorage.getItem("provincia_pwa");
    if (d) q.set("d", d);
    if (pv) q.set("pv", pv);
  }
  q.set("panel", "1");
  q.set("app", "mozo");
  // Igual que Producción: el acceso directo abre /perfil/{alias}/trabajadores
  q.set(
    "s",
    alias
      ? `/perfil/${encodeURIComponent(decodeURIComponent(alias))}/trabajadores`
      : location.pathname,
  );

  const poner = (rel, href) => {
    let link = document.querySelector(`link[rel="${rel}"]`);
    if (!link) {
      link = document.createElement("link");
      link.rel = rel;
      document.head.appendChild(link);
    }
    link.href = href;
  };
  poner("manifest", `/api/manifest?${q}`); // debe coincidir con tu firebase.json
  // Diagnóstico: avisa en consola si el manifest no se puede instalar
  fetch(`/api/manifest?${q}`)
    .then(async (r) => {
      if (!r.ok) return console.warn("[mozo] /api/manifest respondió", r.status, "(no se encontró el negocio o la función no está desplegada)");
      const j = await r.json();
      if (!j.icons?.length) console.warn("[mozo] manifest sin íconos: el negocio no tiene logo_tienda, Chrome no dejará instalar");
      else if (!j.start_url) console.warn("[mozo] manifest sin start_url");
      else console.info("[mozo] manifest OK", j.name, j.scope);
    })
    .catch((e) => console.warn("[mozo] no se pudo leer /api/manifest", e));
  q.set("p", "1");
  q.set("s", "180");
  poner("apple-touch-icon", `/api/icon?${q}`);
}

// Color de la barra de la hora según el tema
function pintarBarra() {
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.appendChild(meta);
  }
  meta.content =
    document.documentElement.getAttribute("data-theme") === "light"
      ? "#f2f2f7"
      : "#000000";
}

pintarBarra();
on("btnTema", "click", pintarBarra);

if (esApp() || esAdmin) $("btnInstalar")?.classList.add("hidden");

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  promptInstalar = e;
});
window.addEventListener("appinstalled", () =>
  $("btnInstalar")?.classList.add("hidden"),
);

on("mzInstalar", "click", () => $("btnInstalar")?.click?.() ?? 0);
if (esApp()) $("mzInstalar")?.classList.add("hidden");
window.addEventListener("appinstalled", () => $("mzInstalar")?.classList.add("hidden"));

on("btnInstalar", "click", async () => {
  if (!promptInstalar)
    return toast(
      /iphone|ipad|ipod/i.test(navigator.userAgent)
        ? "Toca Compartir y luego «Añadir a pantalla de inicio»"
        : "En el menú ⋮ del navegador elige «Instalar app» o «Añadir a pantalla de inicio»",
      "",
      { duracion: 6000 },
    );
  promptInstalar.prompt();
  await promptInstalar.userChoice;
  promptInstalar = null;
});

/* ══════════════ Estado en memoria ══════════════ */
const mesasMap = new Map();
const gruposMap = new Map();
const llamadosMap = new Map();
const mozosMap = new Map();
let mesasCfg = {};
let metodosPago = {};
const METODOS_LABEL = {
  efectivo: ["💵", "Efectivo"],
  yape: ["📱", "Yape"],
  plin: ["📱", "Plin"],
  visa_mastercard: ["💳", "Visa / Mastercard"],
  agora: ["🏦", "Agora"],
};
const metodosActivos = () =>
  Object.entries(metodosPago)
    .filter(([, v]) => v?.enable === true)
    .map(([clave]) => {
      const [ico, label] = METODOS_LABEL[clave] || ["💳", clave];
      return { clave, ico, label };
    });
let edicionSucia = false; // evita que un snapshot borre lo que el mozo está armando
let hayPendienteCliente = false;
const puedeGestionar = () => esAdmin || mesasCfg.mozoPermisos === true;
// Logo y nombre del negocio en la cabecera (igual que Producción)
function pintarMarca(data) {
  const nom = data.nombre_tienda || data.nombre || "";
  if ($("mzNegocio")) $("mzNegocio").textContent = nom || "Mi negocio";
  if (nom) document.title = "Modo Mozo · " + nom;
  const u = data.img_tienda?.logo_tienda;
  const cont = $("mzLogo");
  if (cont && typeof u === "string" && /^https:\/\//.test(u) && cont.dataset.src !== u) {
    cont.dataset.src = u;
    const img = new Image();
    img.alt = "";
    img.onload = () => {
      cont.replaceChildren(img);
      cont.classList.add("logo");
    };
    img.src = u;
  }
}
const enLinea = (on) => {
  $("mzLive")?.classList.toggle("off", !on);
  setText("mzLiveT", on ? "En vivo" : "Sin conexión");
};
addEventListener("online", () => enLinea(true));
addEventListener("offline", () => enLinea(false));
function iniciarListenerConfig() {
  onSnapshot(tiendaDoc(localidad, "tiendas", tiendaId), (s) => {
    const data = s.data() || {};
    pintarMarca(data);
    mesasCfg = data.mesas_config || {};
    metodosPago = data.metodos_pago || {};
    if (typeof pintarUnirBar === "function") pintarUnirBar();
    if (mesaAbiertaId && !edicionSucia && detalleAbierto())
      pintarDetalleMesa(mesaAbiertaId);
  });
}
let catalogo = [];
let catalogoListo = false;
let mozoActivo = null; // {id, nombre}
let mesaAbiertaId = null;
let grupoAbiertoId = null;
let pedidoEnEdicion = null;
let firstMesasSnapshot = true;
let firstLlamadosSnapshot = true;
const mesaPedidoFirma = new Map();
let filtroActual = "todas";

/* ══════════════ Ubicación (solo modo admin embebido) ══════════════ */
function aplicarUbicacion(src = {}) {
  const q = new URLSearchParams(location.search);
  const departamento =
    src.departamento || q.get("departamento") ||
    sessionStorage.getItem("departamento") || localStorage.getItem("departamento_pwa");
  const provincia =
    src.provincia || q.get("provincia") ||
    sessionStorage.getItem("provincia") || localStorage.getItem("provincia_pwa");
  if (departamento && provincia) setUbicacion({ departamento, provincia });
}

// Solo para el panel embebido en el dashboard del dueño.
// Los trabajadores entran con alias + usuario + contraseña (ver más abajo).
async function resolverTienda() {
  aplicarUbicacion(); // URL o sessionStorage
  if (esAdmin) {
    tiendaId = sessionStorage.getItem("tiendaId");
    localidad = sessionStorage.getItem("localidad");
    return !!(tiendaId && localidad);
  }
  return false;
}

// Un mozo ve las mesas sin asignar y las asignadas a él. El admin ve todo.
function visibleParaMozo(m) {
  if (esAdmin || !mozoActivo) return true;
  return !m.mozoAsignado || m.mozoAsignado.id === mozoActivo.id;
}

/* ══════════════ Login: alias del negocio + usuario + contraseña ══════════════ */
const SES_KEY = "mozo_sess";
let aliasSesion = null;

// "roles" (con contraseñas) ya no se lee desde el navegador. Se usa la copia pública "perfiles_rol"
// (candado de 1 dispositivo y PIN/patrón); el login lo verifica el servidor.
const rolesColRef = () => tiendaSubCol(localidad, "tiendas", tiendaId, "perfiles_rol");
const NEGM = () => negocioRol(tiendaId, localidad);
const hashPass = async (p) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(p)))]
    .map((x) => x.toString(16).padStart(2, "0")).join("");
const permisoMozo = (d) =>
  d.activo !== false && (d.esAdmin === true || (d.permisos || []).includes("mozo"));

// /alias_tiendas/{alias} -> { id, localidad/distrito, provincia, departamento, pais }
async function resolverAlias(alias) {
  const s = await getDoc(doc(db, "alias_tiendas", alias));
  if (!s.exists()) return null;
  const d = s.data();
  const loc = String(d.localidad || d.distrito || "").trim().toLowerCase();
  if (!d.id || !loc || !d.departamento || !d.provincia) return null;
  return {
    alias,
    id: d.id,
    localidad: loc,
    departamento: d.departamento,
    provincia: d.provincia,
    pais: d.pais || "peru",
  };
}

// Deja listas las rutas:
// Tiendas/peru/departamento/X/provincia/Y/distrito/Z/tiendas/{id}
function fijarTienda(t) {
  tiendaId = t.id;
  localidad = t.localidad;
  aliasSesion = t.alias || null;
  setUbicacion({
    pais: t.pais,
    departamento: t.departamento,
    provincia: t.provincia,
  });
  try {
    localStorage.setItem("departamento_pwa", t.departamento);
    localStorage.setItem("provincia_pwa", t.provincia);
  } catch {}
}

let desvigilarRol = null;
function seleccionarMozo(id, nombre) {
  mozoActivo = { id, nombre };
  // Si otro dispositivo abre este mismo usuario, este se cierra solo
  desvigilarRol?.();
  desvigilarRol = vigilarCandado(doc(rolesColRef(), id), async (otro) => {
    await avisarCerrado(otro);
    localStorage.removeItem(SES_KEY);
    localStorage.removeItem("mozo_notif_ok");
    localStorage.removeItem("mozo_disp_id");
    location.reload();
  });
  setText("mozoActivoNombre", nombre);
  closeOverlay("mozoSelectOverlay");
  $("app")?.classList.remove("hidden");
  if (localStorage.getItem("mozo_notif_ok")) registrarDispositivo(true);
  iniciarApp();
  renderMesaGrid();
}

async function loginMozo() {
  const err = $("mzError");
  err.classList.add("hidden");
  const alias = $("mzAlias").value.trim().toLowerCase();
  const usuario = $("mzUser").value.trim().toLowerCase();
  const pass = $("mzPin").value;
  const fallo = (t) => {
    err.textContent = t;
    err.classList.remove("hidden");
    const c = document.querySelector(".mz-login");
    if (c) {
      c.classList.remove("shake");
      void c.offsetWidth;
      c.classList.add("shake");
    }
    try { navigator.vibrate?.([30, 40, 30]); } catch {}
  };
  if (!alias || !usuario || !pass)
    return fallo("Completa alias, usuario y contraseña");

  const btn = $("mzLoginBtn");
  btn.disabled = true;
  try {
    const t = await resolverAlias(alias);
    if (!t) return fallo("No existe un negocio con ese alias");
    fijarTienda(t);

    // El servidor verifica usuario y contraseña (el navegador ya no los compara)
    let r;
    try { r = await rolLogin(NEGM(), usuario, pass); }
    catch (e) { return fallo(e.code === "resource-exhausted" ? e.message : "Usuario o contraseña incorrectos"); }
    if (!permisoMozo({ activo: true, esAdmin: r.esAdmin, permisos: r.permisos })) {
      rolSalir(NEGM(), r.roleId);
      return fallo("Tu cuenta no tiene permiso de Mozo");
    }
    // Un usuario = un dispositivo: si está abierto en otro, se pregunta antes de cerrarlo
    if (!(await tomarCandado(doc(rolesColRef(), r.roleId), { quien: "Este usuario", olvide: { alias, usuario } }))) {
      rolSalir(NEGM(), r.roleId);
      return fallo("Sesión no iniciada: ese usuario sigue abierto en otro dispositivo.");
    }

    localStorage.setItem(
      SES_KEY,
      JSON.stringify({ id: r.roleId, hash: "srv", tienda: t, uid: usuarioGeinz()?.uid || "" }),
    );
    try { localStorage.setItem("mozo_alias", alias); } catch {}
    ponerManifest(alias);
    seleccionarMozo(r.roleId, r.nombre);
  } catch (e) {
    console.error(e);
    fallo("No se pudo iniciar sesión");
  } finally {
    btn.disabled = false;
  }
}

async function restaurarSesion() {
  try {
    const s = JSON.parse(localStorage.getItem(SES_KEY) || "null");
    // La sesión del negocio pertenece a la cuenta Geinz que la abrió
    if (!s?.tienda || !s.uid || s.uid !== usuarioGeinz()?.uid) {
      localStorage.removeItem(SES_KEY);
      return false;
    }
    fijarTienda(s.tienda);
    // El servidor confirma que el rol sigue activo y renueva su acceso
    try { await rolRenovar(NEGM(), s.id); } catch { localStorage.removeItem(SES_KEY); return false; }
    const d = await getDoc(doc(rolesColRef(), s.id));
    if (!d.exists() || !permisoMozo(d.data())) {
      localStorage.removeItem(SES_KEY);
      return false;
    }
    if (!(await tomarCandado(doc(rolesColRef(), d.id), { quien: "Este usuario", olvide: { alias: s.tienda.alias, usuario: d.data().usuario } }))) return false;
    seleccionarMozo(d.id, d.data().nombre);
    return true;
  } catch {
    return false;
  }
}
// Entrar con alias + usuario + PIN/patrón (sin contraseña). El usuario siempre se escribe.
async function loginMozoRec() {
  const err = $("mzError");
  err.classList.add("hidden");
  const alias = $("mzAlias").value.trim().toLowerCase();
  const usuario = $("mzUser").value.trim().toLowerCase();
  const fallo = (t) => {
    err.textContent = t;
    err.classList.remove("hidden");
    const c = document.querySelector(".mz-login");
    if (c) { c.classList.remove("shake"); void c.offsetWidth; c.classList.add("shake"); }
    try { navigator.vibrate?.([30, 40, 30]); } catch {}
  };
  if (!alias || !usuario) return fallo("Escribe el alias del negocio y tu usuario");
  const btn = $("mzRec");
  btn.disabled = true;
  try {
    const t = await resolverAlias(alias);
    if (!t) return fallo("No existe un negocio con ese alias");
    fijarTienda(t);
    let info;
    try { info = await rolSecretoTipo(NEGM(), usuario); } catch { return fallo("Ese usuario no tiene PIN ni patrón. Usa «Olvidé mi cuenta»."); }
    const secreto = await pedirSecreto({ tipo: info.tipo, titulo: "Entrar con PIN o patrón", olvide: { alias, usuario } });
    if (secreto === null) return;
    let r;
    try { r = await rolEntrarConSecreto(NEGM(), usuario, await hashSecreto(info.roleId, secreto)); }
    catch (e) { return fallo(e.message || "PIN o patrón incorrecto"); }
    if (!permisoMozo({ activo: true, esAdmin: r.esAdmin, permisos: r.permisos })) { rolSalir(NEGM(), r.roleId); return fallo("Tu cuenta no tiene permiso de Mozo"); }
    if (!(await tomarCandado(doc(rolesColRef(), r.roleId), { quien: "Este usuario", yaVerificado: true }))) { rolSalir(NEGM(), r.roleId); return fallo("Sesión no iniciada: ese usuario sigue abierto en otro dispositivo."); }
    localStorage.setItem(SES_KEY, JSON.stringify({ id: r.roleId, hash: "srv", tienda: t, uid: usuarioGeinz()?.uid || "" }));
    try { localStorage.setItem("mozo_alias", alias); } catch {}
    ponerManifest(alias);
    seleccionarMozo(r.roleId, r.nombre);
  } catch (e) {
    console.error(e);
    fallo("No se pudo iniciar sesión");
  } finally {
    btn.disabled = false;
  }
}
on("mzRec", "click", loginMozoRec);
on("mzOlv", "click", () =>
  abrirWhatsAppRecuperacion({ alias: $("mzAlias").value.trim().toLowerCase(), usuario: $("mzUser").value.trim().toLowerCase() }),
);
on("mzLoginBtn", "click", loginMozo);
on("mzPin", "keydown", (e) => e.key === "Enter" && loginMozo());

on("btnCuentaGeinz", "click", async () => {
  const r = await dialogoGeinz({
    titulo: "¿Cambiar de cuenta Geinz?",
    texto: `Se cerrará la sesión de <b>${escapeHtml(usuarioGeinz()?.email || "tu cuenta")}</b> en este dispositivo y podrás entrar con otra.`,
    botones: [
      { t: "Cancelar", valor: null, tipo: "soft" },
      { t: "Cerrar sesión y cambiar", valor: "ok", tipo: "danger" },
    ],
  });
  if (r !== "ok") return;
  desactivarDispositivo();
  localStorage.removeItem(SES_KEY);
  localStorage.removeItem("mozo_notif_ok");
  localStorage.removeItem("mozo_disp_id");
  await cerrarSesionGeinz();
});
// Este dispositivo deja de recibir avisos de la cuenta que sale
async function desactivarDispositivo() {
  try {
    const id = localStorage.getItem("mozo_disp_id");
    if (id && tiendaId)
      await Promise.race([
        setDoc(tiendaSubDoc(localidad, "tiendas", tiendaId, "mozo_dispositivos", id), { activo: false }, { merge: true }),
        new Promise((r) => setTimeout(r, 1500)),
      ]);
  } catch {}
  localStorage.removeItem("mozo_notif_ok");
  localStorage.removeItem("mozo_disp_id");
}
on("btnCambiarMozo", "click", async () => {
  const nom = $("mzNegocio")?.textContent || "este negocio";
  const r = await dialogoGeinz({
    titulo: "¿Salir del Modo Mozo?",
    texto: `Saldrás de <b>${escapeHtml(nom)}</b>. Tu cuenta Geinz (<b>${escapeHtml(usuarioGeinz()?.email || "")}</b>) <b>seguirá iniciada</b> en este dispositivo.`,
    botones: [
      { t: "Cancelar", valor: null, tipo: "soft" },
      { t: "Salir del negocio", valor: "neg", tipo: "danger" },
      { t: "Salir y cerrar sesión Geinz", valor: "todo", tipo: "soft" },
    ],
  });
  if (!r) return;
  await desactivarDispositivo();
  desvigilarRol?.();
  if (mozoActivo?.id && mozoActivo.id !== "admin") await liberarCandado(doc(rolesColRef(), mozoActivo.id));
  rolSalir(NEGM(), mozoActivo?.id && mozoActivo.id !== "admin" ? mozoActivo.id : undefined);
  localStorage.removeItem(SES_KEY);
  if (r === "todo") return cerrarSesionGeinz();
  location.reload();
});

function iniciarListenerMozos() {
  onSnapshot(
    mozosColRef(),
    (snap) => {
      mozosMap.clear();
      snap.forEach((d) => mozosMap.set(d.id, d.data()));
    },
    (err) => console.error("Error escuchando mozos:", err),
  );
}

/* ══════════════ Catálogo ══════════════ */
async function cargarCatalogo() {
  try {
    const catSnap = await getDocs(productosColRef());
    const porCategoria = await Promise.all(
      catSnap.docs.map(async (catDoc) => {
        const categoria = catDoc.id;
        const subSnap = await getDocs(
          tiendaSubCol(
            localidad,
            "tiendas",
            tiendaId,
            "productos",
            categoria,
            categoria,
          ),
        );
        const arr = [];
        subSnap.forEach((pDoc) => {
          const d = pDoc.data();
          if (d.disponible === false) return;
          const condiciones = (d.condiciones || [])
            .map((c) => ({
              nombre: c.nombre,
              opciones: (c.opciones || [])
                .filter(
                  (o) =>
                    o.activo && (typeof o.stock !== "number" || o.stock > 0),
                )
                .map((o) => ({
                  nombre: o.nombre,
                  costoAdicional: Number(o.costoAdicional) || 0,
                  stock: typeof o.stock === "number" ? o.stock : null,
                })),
            }))
            .filter((c) => c.nombre && c.opciones.length > 0);

          arr.push({
            id: pDoc.id,
            categoria,
            nombre: d.nombre || "Producto",
            precio: Number(d.precio) || 0,
            imagen: d.imagenes?.[0]?.url || "",
            stock: typeof d.stock === "number" ? d.stock : null,
            condiciones,
            variantesObligatoria: d.variantesObligatoria !== false,
            variantesMultiples: d.variantesMultiples === true,
            variantesConCantidad:
              d.variantesMultiples === true && d.variantesConCantidad === true,
            descuento: d.descuento || null,
            pack: d.pack && Number(d.pack.cantidad) >= 2 && Number(d.pack.precio) >= 0 ? { cantidad: Math.floor(Number(d.pack.cantidad)), precio: Number(d.pack.precio) } : null,
          });
        });
        return arr;
      }),
    );
    catalogo = porCategoria.flat();
    catalogoListo = true;
  } catch (err) {
    console.error("Error cargando catálogo:", err);
  }
}

/* ══════════════ Pedido activo por mesa (individual o agrupada) ══════════════ */
function getPedidoDeMesa(mesaDocId) {
  const m = mesasMap.get(mesaDocId);
  if (!m) return null;
  if (m.grupoId) {
    const grupo = gruposMap.get(m.grupoId);
    if (
      !grupo ||
      !["activo", "pedido_pendiente"].includes(grupo.estado) ||
      !grupo.pedido
    )
      return null;
    return {
      pedido: grupo.pedido,
      pedidoDocId: grupo.pedidoGrupoDocId || null,
      esGrupo: true,
      grupoId: m.grupoId,
      grupoRef: doc(gruposColRef(), m.grupoId),
    };
  }
  if (!["ocupado", "pedido_pendiente"].includes(m.estado) || !m.pedido)
    return null;
  return {
    pedido: m.pedido,
    pedidoDocId: m.pedidoMesaDocId || null,
    esGrupo: false,
    mesaDocId,
  };
}

function numsDeMesa(m) {
  if (!m) return [];
  if (!m.grupoId) return [m.numero_mesa];
  return [...mesasMap.values()]
    .filter((x) => x.grupoId === m.grupoId)
    .map((x) => x.numero_mesa);
}

function getLlamadoActivo(nums) {
  const lista = (Array.isArray(nums) ? nums : [nums]).map(Number);
  const l = [...llamadosMap.values()].filter(
    (x) => lista.includes(Number(x.mesaNumero)) && x.estado === "pendiente",
  );
  return l.find((x) => x.motivo === "cuenta") || l[0] || null;
}

function computeEstadoVisual(mesaDocId) {
  const m = mesasMap.get(mesaDocId);
  if (!m) return "libre";
  const info = getPedidoDeMesa(mesaDocId);
  const llamado = getLlamadoActivo(numsDeMesa(m));

  if (llamado && llamado.motivo === "cuenta") return "cuenta";
  if (llamado && llamado.motivo === "ayuda") return "ayuda";
  if (m.estado === "reservada") return "reservada";
  if (!info) return m.estado === "ocupado" ? "ocupada" : "libre";

  const pedido = info.pedido;
  if (pedido.estadoMozo !== "confirmado" || pedido.pendienteMozo?.length)
    return "pendiente";
  if (pedido.estado === "listo") return "listo";
  if (pedido.estadoMesa === "entregado") return "entregado";
  if (pedido.estadoMesa === "en_preparacion") return "preparacion";
  return "cola";
}

/* ══════════════ Estado visual de una mesa ══════════════ */
const MOTIVO_LABEL = {
  confirmar_pedido: "Confirmar pedido",
  agregar_productos: "Agregar productos",
  cuenta: "Solicita la cuenta",
  ayuda: "Necesita ayuda",
};

const ESTADO_META = {
  libre: { label: "Libre", ico: "🪑", cls: "st-libre" },
  pendiente: { label: "Por confirmar", ico: "⏳", cls: "st-pendiente" },
  preparacion: { label: "En preparación", ico: "🔥", cls: "st-preparacion" },
  listo: { label: "Listo", ico: "✅", cls: "st-listo" },
  cola: { label: "En cola · cocina", ico: "📋", cls: "st-cola" },
  entregado: { label: "Entregado", ico: "🍽️", cls: "st-entregado" },
  cuenta: { label: "Pide la cuenta", ico: "💳", cls: "st-cuenta" },
  reservada: { label: "Reservada", ico: "📅", cls: "st-reservada" },
  ayuda: { label: "Llama al mozo", ico: "🙋", cls: "st-ayuda" },
  ocupada: { label: "Ocupada", ico: "🍽️", cls: "st-ocupada" },
};

(function estilosEstadosExtra() {
  const st = document.createElement("style");
  st.textContent = `
.mz-mesa.st-cola{border-color:#f59e0b !important;background:rgba(245,158,11,.14) !important}
.mz-mesa.st-entregado{border-color:#22c55e !important;background:rgba(34,197,94,.14) !important}
`;
  document.head.appendChild(st);
})();

/* ══════════════ Filtros del tablero ══════════════ */
function pasaFiltro(estado) {
  switch (filtroActual) {
    case "atender":
      return ["pendiente", "cuenta", "ayuda", "listo", "cola"].includes(estado);    case "ocupadas":
      return !["libre", "reservada"].includes(estado);
    case "libres":
      return estado === "libre";
    default:
      return true;
  }
}
$("mzFiltros")
  ?.querySelectorAll("[data-f]")
  .forEach((b) =>
    b.addEventListener("click", () => {
      filtroActual = b.dataset.f;
      animarGrid = true;
      $("mzFiltros")
        .querySelectorAll("[data-f]")
        .forEach((x) => x.classList.toggle("active", x === b));
      renderMesaGrid();
    }),
  );

/* ══════════════ Tablero de mesas ══════════════ */
let cuadroPendiente = 0;
let animarGrid = true; // anima la entrada de las mesas al filtrar y en la primera carga
let firmaGrid = "";
let firmaDetalle = "";
// Varios listeners pueden pedir repintar a la vez: se hace una sola vez
function renderMesaGrid() {
  if (cuadroPendiente) return;
  cuadroPendiente = requestAnimationFrame(() => {
    cuadroPendiente = 0;
    pintarMesaGrid();
  });
}
// Repinta el detalle abierto solo si sus datos cambiaron
function refrescarDetalle() {
  if (!mesaAbiertaId || edicionSucia || !detalleAbierto()) return;
  const m = mesasMap.get(mesaAbiertaId);
  const info = getPedidoDeMesa(mesaAbiertaId);
  const ts = info ? toDate(info.pedido.timestamp) : null;
  const firma = JSON.stringify(
    [
      mesaAbiertaId,
      m,
      info?.pedido,
      getLlamadoActivo(numsDeMesa(m)),
      timeAgoCorto(ts),
    ],
    (k, v) => (k === "url" ? undefined : v), // sin las fotos: pesan mucho
  );
  if (firma === firmaDetalle) return;
  firmaDetalle = firma;
  pintarDetalleMesa(mesaAbiertaId);
}
function pintarMesaGrid() {
  const grid = $("mesaGrid");
  const empty = $("emptyMesas");
  if (!grid || !empty) return;
  const todas = [...mesasMap.entries()]
    .filter(([, m]) => visibleParaMozo(m))
    .sort((a, b) => (a[1].numero_mesa || 0) - (b[1].numero_mesa || 0));

  const yaRenderizadas = new Set();
  const bloques = [];
  todas.forEach(([mesaDocId, m]) => {
    if (yaRenderizadas.has(m.numero_mesa)) return;
    if (m.grupoId) {
      const delMismoGrupo = todas.filter(([, mm]) => mm.grupoId === m.grupoId);
      delMismoGrupo.forEach(([, mm]) => yaRenderizadas.add(mm.numero_mesa));
      bloques.push({
        tipo: "grupo",
        grupoId: m.grupoId,
        integrantes: delMismoGrupo,
      });
    } else {
      yaRenderizadas.add(m.numero_mesa);
      bloques.push({ tipo: "single", mesaDocId, m });
    }
  });

  // aplicar filtro por estado visual
  const visibles = bloques.filter((b) => {
    const id = b.tipo === "single" ? b.mesaDocId : b.integrantes[0][0];
    return pasaFiltro(computeEstadoVisual(id));
  });

  if (!visibles.length) {
    grid.innerHTML = "";
    firmaGrid = "";
    empty.classList.remove("hidden");
    empty.classList.add("flex");
    actualizarIndicadores();
    refrescarDetalle();
    return;
  }
  empty.classList.add("hidden");
  empty.classList.remove("flex");

  const frag = document.createDocumentFragment();
  let firma = "";
  visibles.forEach((bloque) => {
    const card = document.createElement("button");
    card.type = "button";
    if (bloque.tipo === "single") {
      const { mesaDocId, m } = bloque;
      const estado = computeEstadoVisual(mesaDocId);
      const meta = ESTADO_META[estado];
      const info = getPedidoDeMesa(mesaDocId);
      const total = info ? Number(info.pedido.total || 0) : 0;
      const tsMs = info ? toDate(info.pedido.timestamp)?.getTime() : null;
      const mozoNombre = m.mozoAsignado?.nombre || null;

      card.className = `mz-mesa ${meta.cls}`;
      card.innerHTML = `
        <div class="mz-mesa-top">
          <span class="mz-mesa-name">${escapeHtml(m.nombre_alias || "Mesa " + m.numero_mesa)}</span>
          <span class="mz-mesa-ico">${meta.ico}</span>
        </div>
        <span class="mz-mesa-state">${meta.label}</span>
        ${tsMs ? `<span class="mz-mesa-meta">⏱ ${timeAgoCorto(new Date(tsMs))}</span>` : ""}
        ${mozoNombre ? `<span class="mz-mesa-meta">👤 ${escapeHtml(mozoNombre)}</span>` : ""}
        ${info ? `<span class="mz-mesa-total mono">${fmtMoney(total)}</span>` : `<span class="mz-mesa-meta" style="margin-top:auto;">Sin pedido</span>`}
      `;
      card.addEventListener("click", () => clickMesa(mesaDocId));
    } else {
      const grupo = gruposMap.get(bloque.grupoId);
      const nombres = bloque.integrantes
        .map(([, mm]) => mm.nombre_alias || `Mesa ${mm.numero_mesa}`)
        .join(" + ");
      const estado = computeEstadoVisual(bloque.integrantes[0][0]);
      const meta = ESTADO_META[estado];
      const total = grupo?.pedido ? Number(grupo.pedido.total || 0) : 0;
      const tsMs = grupo?.pedido
        ? toDate(grupo.pedido.timestamp)?.getTime()
        : null;

      card.className = `mz-mesa ${meta.cls}`;
      card.style.gridColumn = `span ${Math.min(bloque.integrantes.length, 2)}`;
      card.innerHTML = `
        <div class="mz-mesa-top">
          <span class="mz-mesa-name">${escapeHtml(nombres)}</span>
          <span class="mz-mesa-ico">${meta.ico}</span>
        </div>
        <span class="mz-mesa-state">${meta.label} · Grupo</span>
        ${tsMs ? `<span class="mz-mesa-meta">⏱ ${timeAgoCorto(new Date(tsMs))}</span>` : ""}
        ${grupo?.pedido ? `<span class="mz-mesa-total mono">${fmtMoney(total)}</span>` : `<span class="mz-mesa-meta" style="margin-top:auto;">Sin pedido</span>`}
      `;
      card.addEventListener("click", () => clickMesa(bloque.integrantes[0][0]));
    }
    const idsCard =
      bloque.tipo === "single"
        ? [bloque.mesaDocId]
        : bloque.integrantes.map((x) => x[0]);
    if (modoUnir && idsCard.every((i) => selUnir.has(i)))
      card.classList.add("sel");
    firma += idsCard.join() + card.outerHTML;
    frag.appendChild(card);
  });
  if (firma !== firmaGrid) {
    firmaGrid = firma;
    grid.innerHTML = "";
    grid.appendChild(frag);
  }
  if (animarGrid) {
    animarGrid = false;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      [...grid.children].forEach((c, i) => c.style.setProperty("--i", Math.min(i, 14)));
      grid.classList.remove("ent");
      void grid.offsetWidth;
      grid.classList.add("ent");
      clearTimeout(grid._entT);
      grid._entT = setTimeout(() => grid.classList.remove("ent"), 900);
    }
  }

  actualizarIndicadores();
  refrescarDetalle();
}

function actualizarIndicadores() {
  let ocupadas = 0,
    pendientes = 0,
    listos = 0;
  const idsVistos = new Set();
  mesasMap.forEach((m, mesaDocId) => {
    if (!visibleParaMozo(m)) return;
    if (m.grupoId) {
      if (idsVistos.has(m.grupoId)) return;
      idsVistos.add(m.grupoId);
    }
    const info = getPedidoDeMesa(mesaDocId);
    if (!info) return;
    ocupadas++;
    if (
      info.pedido.estadoMozo !== "confirmado" ||
      info.pedido.pendienteMozo?.length
    )
      pendientes++;
    if (info.pedido.estado === "listo") listos++;
  });
  const llamadosPendientes = [...llamadosMap.values()].filter(
    (l) => l.estado === "pendiente",
  );
  const cuentaPendientes = llamadosPendientes.filter(
    (l) => l.motivo === "cuenta",
  ).length;
  const ayudaPendientes = llamadosPendientes.filter(
    (l) => l.motivo === "ayuda",
  ).length;

  const setNum = (id, v) => {
    const el = $(id);
    if (!el || el.textContent === String(v)) return;
    const primero = el.dataset.v === undefined;
    el.dataset.v = v;
    el.textContent = v;
    if (!primero) {
      el.classList.remove("bump");
      void el.offsetWidth;
      el.classList.add("bump");
    }
  };
  setNum("ind-ocupadas", ocupadas);
  setNum("ind-pendientes", pendientes);
  setNum("ind-llamados", ayudaPendientes);
  setNum("ind-listos", listos);
  setNum("ind-cuenta", cuentaPendientes);
}

/* ══════════════ Borrador temporal (si el mozo baja el diálogo sin querer) ══════════════ */
const BORRADOR_MS = 20000; // tiempo que se conserva lo que estaba armando
const borradores = new Map(); // por mesa o grupo
let firmaBase = ""; // datos del servidor sobre los que se está editando

const claveBorrador = (mesaDocId) =>
  mesasMap.get(mesaDocId)?.grupoId || mesaDocId;

// Si esto cambia mientras el diálogo está cerrado, el borrador ya no sirve
function firmaServidor(mesaDocId) {
  const m = mesasMap.get(mesaDocId);
  const info = getPedidoDeMesa(mesaDocId);
  const p = info?.pedido;
  return JSON.stringify([
    m?.estado, m?.grupoId || null, m?.personas ?? null,
    info?.pedidoDocId || null,
    p?.estadoMozo, p?.estadoMesa, p?.productos, p?.pendienteMozo, p?.notaInterna,
  ]);
}

function borrarBorrador(clave) {
  const b = borradores.get(clave);
  clearTimeout(b?.timer);
  b?.quitarAviso?.();
  borradores.delete(clave);
}

function guardarBorrador() {
  if (!edicionSucia || !mesasMap.has(mesaAbiertaId)) return;
  const clave = claveBorrador(mesaAbiertaId);
  const m = mesasMap.get(mesaAbiertaId);
  const nombre = m.nombre_alias || `Mesa ${m.numero_mesa}`;
  const mesaDocId = mesaAbiertaId;
  const alTocar = () => irAMesa(mesaDocId);
  borrarBorrador(clave);
  borradores.set(clave, {
    pedido: pedidoEnEdicion,
    personas: $("det-personas").value,
    nota: $("det-nota-interna").value,
    firma: firmaBase,
    expira: Date.now() + BORRADOR_MS,
    timer: setTimeout(() => {
      borrarBorrador(clave);
      toast(`🗑️ ${nombre}: se descartaron los cambios. Toca para abrirla`, "", { alTocar });
    }, BORRADOR_MS),
    quitarAviso: toast(
      `📝 ${nombre}: toca aquí para volver y recuperar los cambios (${BORRADOR_MS / 1000} s)`,
      "",
      { alTocar, duracion: BORRADOR_MS },
    ),
  });
}

function restaurarBorrador(mesaDocId) {
  const clave = claveBorrador(mesaDocId);
  const b = borradores.get(clave);
  if (!b) return;
  borrarBorrador(clave);
  // el celular puede pausar los temporizadores: se verifica también la hora
  if (Date.now() > b.expira) return;
  if (b.firma !== firmaServidor(mesaDocId))
    return toast("La mesa cambió mientras estaba cerrada. Revisa el pedido.", "error");
  pedidoEnEdicion = b.pedido;
  $("det-personas").value = b.personas;
  $("det-nota-interna").value = b.nota;
  pintarPersonas();
  pintarProductosEdicion();
  refrescarBotonConfirmar();
  edicionSucia = true;
  toast("↩️ Cambios recuperados");
}

// Detecta el cierre del diálogo, sea cual sea la forma de cerrarlo
{
  const ov = $("overlay-detalle");
  if (ov) {
    let estabaAbierto = false;
    new MutationObserver(() => {
      const abierto = ov.classList.contains("show");
      if (estabaAbierto && !abierto) guardarBorrador();
      estabaAbierto = abierto;
    }).observe(ov, { attributes: true, attributeFilter: ["class"] });
  }
}

/* ══════════════ Abrir una mesa desde un aviso ══════════════ */
function irAMesa(mesaDocId) {
  const m = mesasMap.get(mesaDocId);
  if (!m || !visibleParaMozo(m))
    return toast("Esa mesa ya no está disponible", "error");
  if (detalleAbierto()) {
    // ya está abierta: no se repinta para no borrar lo que se está armando
    if (claveBorrador(mesaAbiertaId) === claveBorrador(mesaDocId)) return;
    guardarBorrador(); // conserva lo de la mesa que se deja
  }
  ["overlay-confirm", "overlay-picker-opciones", "overlay-picker"].forEach(closeOverlay);
  confirmCallback = null;
  abrirDetalleMesa(mesaDocId);
}
const idMesaPorNumero = (numero) =>
  [...mesasMap].find(([, m]) => Number(m.numero_mesa) === Number(numero))?.[0];
const idMesaDeGrupo = (grupoId) =>
  [...mesasMap].find(([, m]) => m.grupoId === grupoId)?.[0];

/* ══════════════ Detalle de mesa ══════════════ */
function abrirDetalleMesa(mesaDocId) {
  mesaAbiertaId = mesaDocId;
  const m = mesasMap.get(mesaDocId);
  grupoAbiertoId = m?.grupoId || null;
  edicionSucia = false;
  firmaDetalle = "";
  gruposAbiertos.clear();
  pintarDetalleMesa(mesaDocId);
  restaurarBorrador(mesaDocId);
  openOverlay("overlay-detalle");
  const cuerpo = $("overlay-detalle")?.querySelector(".mz-body");
  if (cuerpo) cuerpo.scrollTop = 0;
}

function pintarPersonas() {
  const v = $("det-personas").value;
  setText("det-pers-val", v === "" ? "—" : v);
}
function cambiarPersonas(delta) {
  const inp = $("det-personas");
  const actual = parseInt(inp.value, 10);
  inp.value = Math.max(0, (isNaN(actual) ? 0 : actual) + delta);
  edicionSucia = true;
  pintarPersonas();
}
on("det-pers-menos", "click", () => cambiarPersonas(-1));
on("det-pers-mas", "click", () => cambiarPersonas(+1));

function pintarDetalleMesa(mesaDocId) {
  const m = mesasMap.get(mesaDocId);
  if (!m) {
    closeOverlay("overlay-detalle");
    return;
  }
  const info = getPedidoDeMesa(mesaDocId);
  const estado = computeEstadoVisual(mesaDocId);
  const meta = ESTADO_META[estado];
  const llamado = getLlamadoActivo(numsDeMesa(m));

  $("det-head").className = `mz-sheet-head ${meta.cls}`;
  setText("det-titulo", m.nombre_alias || `Mesa ${m.numero_mesa}`);
  setText(
    "det-subtitulo",
    info ? `Pedido a las ${info.pedido.hora || "—"}` : "Mesa sin pedido activo",
  );
  setText("det-chip-estado", `${meta.ico} ${meta.label}`);
  const tsMs = info ? toDate(info.pedido.timestamp)?.getTime() : null;
  setText(
    "det-chip-tiempo",
    tsMs ? `⏱ ${timeAgoCorto(new Date(tsMs))} ocupada` : "⏱ —",
  );

  $("det-personas").value = m.personas ?? "";
  pintarPersonas();

  const banner = $("det-llamado-banner");
  if (llamado) {
    banner.classList.remove("hidden");
    setText(
      "det-llamado-motivo",
      MOTIVO_LABEL[llamado.motivo] || llamado.motivo,
    );
    $("det-llamado-atender").onclick = () => marcarLlamadoAtendido(llamado);
  } else {
    banner.classList.add("hidden");
  }

  pedidoEnEdicion = info
    ? JSON.parse(JSON.stringify(info.pedido))
    : {
        cliente: { nombre: "", tipo_entrega: "Mesa" },
        pago: { metodo: "En mesa" },
        estado: "pendiente",
        estadoMozo: "pendiente_revision",
        productos: [],
        nota: "",
        notaInterna: "",
        total: 0,
        total_items: 0,
        fecha: new Date().toLocaleDateString("es-PE"),
        hora: new Date().toLocaleTimeString("es-PE", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
  if (!pedidoEnEdicion.productos) pedidoEnEdicion.productos = [];
  {
    const baseEst = ["en_preparacion", "entregado"].includes(
      pedidoEnEdicion.estadoMesa,
    )
      ? pedidoEnEdicion.estadoMesa
      : "aceptado";
    pedidoEnEdicion.productos.forEach((i) => {
      if (!i.estadoItem) i.estadoItem = baseEst;
    });
  }
  const pend = pedidoEnEdicion.pendienteMozo || [];
  hayPendienteCliente = pend.length > 0;
  if (hayPendienteCliente) {
    pend.forEach((b) =>
      (b.items || []).forEach((it) => {
        const ex = pedidoEnEdicion.productos.find(
          (x) =>
            x.id === it.id &&
            claveSel(x.opciones) === claveSel(it.opciones) &&
            x.estadoItem === "aceptado",
        );
        if (ex) {
          ex.cantidad += it.cantidad;
          ex.subtotal = subtotalItem(ex);
        } else
          pedidoEnEdicion.productos.push({
            ...it,
            estadoItem: "aceptado",
            observacion: it.observacion || "",
          });
      }),
    );
    recalcularTotales();
    pedidoEnEdicion.estadoMozo = "pendiente_revision";
  }
  setText(
    "det-nota-cliente",
    (hayPendienteCliente
      ? "🆕 El cliente agregó productos: revísalos y confirma. "
      : "") + (pedidoEnEdicion.nota || "Sin especificaciones"),
  );
  $("det-nota-interna").value = pedidoEnEdicion.notaInterna || "";

  pintarProductosEdicion();

  refrescarBotonConfirmar();

  const gestion = puedeGestionar();
  const confirmado = !!info && pedidoEnEdicion.estadoMozo === "confirmado";
  $("det-btn-cancelar-pedido").style.display = info && gestion ? "" : "none";
  $("det-btn-liberar").style.display = info && gestion ? "" : "none";
  $("det-btn-prep").style.display = confirmado && gestion ? "" : "none";
  $("det-btn-entregado").style.display = confirmado && gestion ? "" : "none";
  pintarCobroMozo(info);
  firmaBase = firmaServidor(mesaDocId);
  edicionSucia = false;
}

/* ── Comprobante + voucher (el mozo solo envía; el dashboard decide) ── */
async function escribirCampoPedido(info, campos) {
  const pref = {};
  Object.entries(campos).forEach(([k, v]) => (pref["pedido." + k] = v));
  const tareas = [
    updateDoc(
      info.esGrupo ? info.grupoRef : doc(mesasColRef(), info.mesaDocId),
      pref,
    ),
  ];
  if (info.pedidoDocId)
    tareas.push(updateDoc(doc(pedidosColRef(), info.pedidoDocId), campos));
  await Promise.all(tareas);
}
// Convierte la foto ya comprimida en texto (data URL) para guardarla en el pedido.
// Solución temporal: funciona ya, sin servicio de subida.
function subirImagen(blob) {
  return new Promise((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = () => ko(new Error("No se pudo leer la foto"));
    r.readAsDataURL(blob);
  });
}
function pintarCobroMozo(info) {
  const box = $("det-cobro");
  if (!box) return;
  if (!info || mesasCfg.compMozo === false) {
    box.innerHTML = "";
    delete box.dataset.firma;
    return;
  }
  const comp = info.pedido.comprobante;
  const vou = info.pedido.pago_voucher;
  const foto = info.pedido.comprobante_foto;
  const mp = info.pedido.pago_metodo;
  const metodos = metodosActivos();
  const firmaCobro = JSON.stringify([
    mesaAbiertaId, info.pedidoDocId, info.grupoId, info.pedido.total,
    comp, vou?.ts, foto?.ts, mp, metodos,
  ]);
  if (box.dataset.firma === firmaCobro) return;
  box.dataset.firma = firmaCobro;
  const metodosHtml = metodos.length
    ? `<span class="mz-label" style="margin:8px 0 4px;">¿Cómo pagó? ${mp ? "✔ " + escapeHtml(mp.label) : "(sin elegir)"}</span>
     <div class="mz-optbox">
       ${metodos.map((m) => `<button type="button" class="toggle-opt${mp?.clave === m.clave ? " active" : ""}" data-mp="${m.clave}">${m.ico} ${escapeHtml(m.label)}</button>`).join("")}
     </div>
     ${mp && mp.clave !== "efectivo" && !vou ? `<p style="margin:0;font-size:12px;color:var(--faint);">📸 Sube la foto del voucher para que el negocio lo valide.</p>` : ""}`
    : "";
  box.innerHTML = `
    <div class="mz-card mz-cobro">
      <span class="mz-label" style="margin:0;">Cobro</span>
      ${comp ? htmlEstadoCliente(comp) : ""}
      ${metodosHtml}
      <div class="mz-row">
        <button type="button" id="det-btn-comp" class="mz-btn mz-btn-soft">🧾 ${comp ? "Cambiar comprobante" : "Boleta / Factura"}</button>
        <button type="button" id="det-btn-voucher" class="mz-btn mz-btn-soft">💸 ${vou ? "Cambiar voucher / foto" : "Subir voucher / foto de pago"}</button>
      </div>
    
      ${
        vou
          ? `<img src="${escCm(vou.url)}" alt="voucher" decoding="async">
      <p style="margin:0;font-size:12px;color:var(--faint);">Enviado al negocio, ellos confirman el pago.</p>`
          : ""
      }
    </div>`;
  $("det-btn-comp").onclick = async () => {
    await abrirModalComprobante({
      titulo: "🧾 Comprobante de la mesa",
      total: info.pedido.total || 0,
      previo: comp || null,
      onSubmit: async (r) => {
        await escribirCampoPedido(info, {
          comprobante: armarSolicitud(r, "mozo", mozoActivo?.nombre || "Mozo"),
        });
        toast("📄 Enviado al negocio");
      },
    });
  };
  box.querySelectorAll("[data-mp]").forEach((b) => {
    b.onclick = async () => {
      const m = metodos.find((x) => x.clave === b.dataset.mp);
      if (!m) return;
      try {
        await escribirCampoPedido(info, {
          pago_metodo: {
            clave: m.clave,
            label: m.label,
            por: mozoActivo?.nombre || "Mozo",
            ts: Date.now(),
          },
        });
        toast(`${m.ico} Pago con ${m.label}`);
      } catch (e) {
        console.error(e);
        toast("No se pudo guardar el método", "error");
      }
    };
  });

  $("det-btn-voucher").onclick = async () => {
    const url = await elegirFotoMozo(subirImagen, "Voucher de pago");
    if (!url) return;
    try {
      await escribirCampoPedido(info, {
        pago_voucher: {
          url,
          por: mozoActivo?.nombre || "Mozo",
          ts: Date.now(),
        },
      });
      toast("💸 Voucher enviado al negocio");
    } catch (e) {
      console.error(e);
      toast("No se pudo subir el voucher", "error");
    }
  };
}

function recalcularTotales() {
  const items = pedidoEnEdicion.productos;
  pedidoEnEdicion.total = +items
    .reduce((s, it) => s + Number(it.subtotal || 0), 0)
    .toFixed(2);
  pedidoEnEdicion.total_items = items.reduce(
    (s, it) => s + Number(it.cantidad || 0),
    0,
  );
}

// Convierte opciones (string, array u objeto {opcion: cantidad}) en texto
function opcionesATexto(opciones) {
  if (!opciones) return "";
  return Object.entries(opciones)
    .map(([k, v]) => {
      let txt;
      if (Array.isArray(v)) txt = v.join(", ");
      else if (v && typeof v === "object")
        txt = Object.entries(v)
          .map(([n, c]) => (c > 1 ? `${n} x${c}` : n))
          .join(", ");
      else txt = v;
      return txt ? `${k}: ${txt}` : null;
    })
    .filter(Boolean)
    .join(" · ");
}

/* ── Productos del pedido, agrupados por estado ── */
function grupoDeItem(it) {
  const est = it.estadoItem || "aceptado";
  if (it.porEnviar)
    return {
      key: "nuevo",
      cls: "g-nuevo",
      titulo: "🆕 Por enviar a cocina",
      sub: "toca el botón verde de abajo",
    };
  if (est === "entregado")
    return { key: "ent", cls: "g-ent", titulo: "✅ Entregado", sub: "" };
  if (est === "en_preparacion")
    return { key: "prep", cls: "g-prep", titulo: "🔥 En preparación", sub: "" };
  if (pedidoEnEdicion.estadoMozo !== "confirmado")
    return {
      key: "nuevo",
      cls: "g-nuevo",
      titulo: "🆕 Por confirmar",
      sub: "aún no va a cocina",
    };
  return {
    key: "conf",
    cls: "g-conf",
    titulo: "📋 Enviado a cocina",
    sub: "en cola",
  };
}

const gruposAbiertos = new Map(); // grupo -> abierto/cerrado (se recuerda entre repintados)

(function estilosGruposPlegables() {
  const st = document.createElement("style");
  st.textContent = `
.mz-grp-h{cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent;display:flex;align-items:center;gap:8px}
.mz-grp-h .mz-chev{margin-left:auto;font-style:normal;transition:transform .2s ease}
.mz-grp.abierto .mz-chev{transform:rotate(180deg)}
.mz-grp-wrap{display:grid;grid-template-rows:0fr;transition:grid-template-rows .22s ease}
.mz-grp.abierto .mz-grp-wrap{grid-template-rows:1fr}
.mz-grp-inner{overflow:hidden;min-height:0}
.mz-grp.g-nuevo{scroll-margin-top:12px}
@media (prefers-reduced-motion:reduce){.mz-grp-wrap,.mz-grp-h .mz-chev{transition:none}}
`;
  document.head.appendChild(st);
})();

on("det-productos", "click", (e) => {
  const h = e.target.closest("[data-tog]");
  if (!h) return;
  const box = h.closest(".mz-grp");
  const abierto = box.classList.toggle("abierto");
  gruposAbiertos.set(h.dataset.tog, abierto);
});

/* Sube hasta el grupo "Por enviar" (siempre es el primero) y lo abre si estaba cerrado */
function irAlNuevo() {
  setTimeout(() => {
    const g = $("det-productos")?.querySelector(".g-nuevo");
    if (!g) return;
    if (!g.classList.contains("abierto")) {
      g.classList.add("abierto");
      gruposAbiertos.set("nuevo", true);
    }
    g.scrollIntoView({ behavior: "smooth", block: "start" });
  }, 80);
}

function pintarProductosEdicion() {
  const wrap = $("det-productos");
  const sinProductos = $("det-sin-productos");
  wrap.innerHTML = "";
  const items = pedidoEnEdicion.productos;
  sinProductos.classList.toggle("hidden", items.length > 0);

  const orden = ["nuevo", "conf", "prep", "ent"];
  const grupos = new Map();
  items.forEach((it, idx) => {
    const g = grupoDeItem(it);
    if (!grupos.has(g.key)) grupos.set(g.key, { ...g, items: [] });
    grupos.get(g.key).items.push([it, idx]);
  });

  orden.forEach((key) => {
    const g = grupos.get(key);
    if (!g) return;
    const box = document.createElement("div");
    box.className = `mz-grp ${g.cls}`;
    const abierto = gruposAbiertos.has(g.key)
      ? gruposAbiertos.get(g.key)
      : g.key === "nuevo" || g.key === "conf";
    if (abierto) box.classList.add("abierto");
    box.innerHTML = `<div class="mz-grp-h" data-tog="${g.key}" role="button" tabindex="0"><span>${g.titulo} (${g.items.length})</span><small>${g.sub}</small><i class="mz-chev">▾</i></div><div class="mz-grp-wrap"><div class="mz-grp-inner"></div></div>`;
    const inner = box.querySelector(".mz-grp-inner");

    g.items.forEach(([it, idx]) => {
      const row = document.createElement("div");
      row.className = "mz-item";
      const opcionesTxt = opcionesATexto(it.opciones);
      const tieneVar = !!catalogo.find((c) => c.id === it.id)?.condiciones
        ?.length;
      row.innerHTML = `
        <div class="mz-item-top">
          <div class="mz-item-main">
            <div class="mz-item-name">${escapeHtml(it.nombre)}</div>
            ${opcionesTxt ? `<div class="mz-item-opts">${escapeHtml(opcionesTxt)}</div>` : ""}
            <div class="mz-item-opts mono">${fmtMoney(it.precio_unitario)} c/u</div>
          </div>
          <div class="mz-item-price mono">${fmtMoney(it.subtotal)}</div>
        </div>
        <div class="mz-item-ctrl">
          <div class="mz-qty">
            <button type="button" data-minus="${idx}" class="mz-qbtn">−</button>
            <b>${it.cantidad}</b>
            <button type="button" data-plus="${idx}" class="mz-qbtn">+</button>
          </div>
          <span class="mz-grow"></span>
          ${tieneVar ? `<button type="button" data-edit="${idx}" class="mz-mini">✎ Variantes</button>` : ""}
          <button type="button" data-remove="${idx}" class="mz-mini red">Quitar</button>
        </div>
        <input data-obs="${idx}" type="text" placeholder="Observación (ej. sin cebolla)" value="${escapeHtml(it.observacion || "")}" class="field-input">
      `;
      inner.appendChild(row);
    });
    wrap.appendChild(box);
  });

  wrap
    .querySelectorAll("[data-plus]")
    .forEach((b) =>
      b.addEventListener("click", () => cambiarCantidad(+b.dataset.plus, +1)),
    );
  wrap
    .querySelectorAll("[data-minus]")
    .forEach((b) =>
      b.addEventListener("click", () => cambiarCantidad(+b.dataset.minus, -1)),
    );
  wrap
    .querySelectorAll("[data-remove]")
    .forEach((b) =>
      b.addEventListener("click", () => quitarProducto(+b.dataset.remove)),
    );
  wrap.querySelectorAll("[data-edit]").forEach((b) =>
    b.addEventListener("click", () => {
      const it = pedidoEnEdicion.productos[+b.dataset.edit];
      const p = catalogo.find((c) => c.id === it.id);
      if (p) abrirOpcionesProducto(p, it.opciones, +b.dataset.edit);
    }),
  );
  wrap.querySelectorAll("[data-obs]").forEach((inp) =>
    inp.addEventListener("input", () => {
      edicionSucia = true;
      pedidoEnEdicion.productos[+inp.dataset.obs].observacion = inp.value;
    }),
  );

  setText("det-total", fmtMoney(pedidoEnEdicion.total));
}

function cambiarCantidad(idx, delta) {
  const it = pedidoEnEdicion.productos[idx];
  if (!it) return;
  if (delta > 0 && pedidoEnEdicion.estadoMozo === "confirmado" && !it.porEnviar) {
    edicionSucia = true;
    const k = claveSel(it.opciones);
    const nuevo = pedidoEnEdicion.productos.find(
      (x) => x.id === it.id && claveSel(x.opciones) === k && x.porEnviar,
    );
    if (nuevo) {
      nuevo.cantidad += 1;
      nuevo.subtotal = subtotalItem(nuevo);
    } else
      pedidoEnEdicion.productos.push({
        ...it,
        cartKey: it.cartKey + "_n" + Date.now(),
        cantidad: 1,
        subtotal: +Number(it.precio_unitario || 0).toFixed(2),
        estadoItem: "aceptado",
        porEnviar: true,
        observacion: "",
      });
    recalcularTotales();
    pintarProductosEdicion();
    refrescarBotonConfirmar();
    irAlNuevo();
    return;
  }
  edicionSucia = true;
  it.cantidad = Math.max(1, (it.cantidad || 1) + delta);
  it.subtotal = subtotalItem(it);
  recalcularTotales();
  pintarProductosEdicion();
  refrescarBotonConfirmar();
}
function quitarProducto(idx) {
  edicionSucia = true;
  pedidoEnEdicion.productos.splice(idx, 1);
  recalcularTotales();
  pintarProductosEdicion();
  refrescarBotonConfirmar();
}

function refrescarBotonConfirmar() {
  const btn = $("det-btn-confirmar");
  const yaConf = pedidoEnEdicion.estadoMozo === "confirmado";
  const nuevos = pedidoEnEdicion.productos.filter((i) => i.porEnviar).length;
  setText(
    "det-btn-confirmar-label",
    yaConf
      ? nuevos
        ? `Enviar ${nuevos} plato(s) nuevo(s) a cocina`
        : "Ya enviado a cocina ✓"
      : "Confirmar y enviar a cocina",
  );
  btn.disabled = pedidoEnEdicion.productos.length === 0 || (yaConf && !nuevos);
}

/* ══════════════ Agregar producto desde catálogo ══════════════ */
let pickerFiltroCategoria = "Todos";

/* Estilos del selector (grid de categorías y productos) */
(function estilosPicker() {
  if (document.getElementById("mz-picker-css")) return;
  const st = document.createElement("style");
  st.id = "mz-picker-css";
  st.textContent = `
#picker-search::-webkit-search-cancel-button,#picker-search::-webkit-search-decoration{-webkit-appearance:none;appearance:none}
#picker-lista.pk-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:10px 12px 96px;align-content:start;grid-auto-rows:max-content}
@media(min-width:560px){#picker-lista.pk-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(min-width:900px){#picker-lista.pk-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
@keyframes pkShim{0%{background-position:200% 0}100%{background-position:-200% 0}}
.pk-shim{background:linear-gradient(100deg,var(--surface2,#1b2130) 30%,var(--line,#2a3140) 50%,var(--surface2,#1b2130) 70%);background-size:200% 100%;animation:pkShim 1.4s linear infinite}
.pk-cat{position:relative;display:block;width:100%;border-radius:18px;overflow:hidden;border:1px solid var(--line,#2a3140);padding:0;text-align:left;cursor:pointer;color:#fff;-webkit-tap-highlight-color:transparent}
.pk-cat::before{content:"";display:block;padding-top:100%}
.pk-cat:active{transform:scale(.98)}
.pk-cat img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .25s}
.pk-cat img.ok{opacity:1}
.pk-cat .pk-ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:46px;opacity:.55}
.pk-cat .pk-shade{position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,.80),rgba(0,0,0,0) 62%)}
.pk-cat .pk-txt{position:absolute;left:12px;right:12px;bottom:10px}
.pk-cat b{display:block;font-size:16px;line-height:1.15;word-break:break-word}
.pk-cat small{font-size:12px;opacity:.85}
.pk-prod{display:flex;flex-direction:column;width:100%;border-radius:16px;overflow:hidden;border:1px solid var(--line,#2a3140);background:var(--surface,#161b26);padding:0;text-align:left;cursor:pointer;color:inherit;-webkit-tap-highlight-color:transparent}
.pk-prod:active{transform:scale(.98)}
.pk-prod.off{opacity:.55}
.pk-prod .pk-img{position:relative;width:100%;flex-shrink:0;background:var(--surface2,#1b2130)}
.pk-prod .pk-img .pk-ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:40px;opacity:.45}
.pk-prod .pk-img::before{content:"";display:block;padding-top:100%}
.pk-prod .pk-img img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .25s}
.pk-prod .pk-img img.ok{opacity:1}
.pk-prod .pk-info{padding:8px 10px 10px;display:flex;flex-direction:column;gap:3px;min-height:74px}
.pk-prod .pk-name{font-weight:700;font-size:14px;line-height:1.2;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pk-prod .pk-sub{font-size:11px;color:var(--faint,#8b93a7);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pk-prod .pk-price{margin-top:auto;font-weight:800;font-size:15px}
`;
  document.head.appendChild(st);
})();

/* ── Carga diferida de imágenes: solo se descargan las que se ven en pantalla ── */
const imgObs =
  "IntersectionObserver" in window
    ? new IntersectionObserver(
        (ents) => {
          ents.forEach((e) => {
            if (!e.isIntersecting) return;
            imgObs.unobserve(e.target);
            cargarImg(e.target);
          });
        },
        { rootMargin: "300px" },
      )
    : null;

function cargarImg(im) {
  const s = im.dataset.src;
  if (!s) return;
  delete im.dataset.src;
  im.onload = () => {
    im.classList.add("ok");
    im.parentElement?.classList.remove("pk-shim");
  };
  im.onerror = () => {
    im.parentElement?.classList.remove("pk-shim");
    im.remove();
  };
  im.src = s;
}

function crearImgLazy(url) {
  const im = document.createElement("img");
  im.alt = "";
  im.decoding = "async";
  im.loading = "lazy";
  im.dataset.src = url;
  if (imgObs) imgObs.observe(im);
  else cargarImg(im);
  return im;
}

/* ── Render por tandas: no bloquea el hilo aunque haya cientos de productos ── */
let pkToken = 0;
let pkSiguiente = null;
let pkSentObs = null;

function renderEnTandas(wrap, items, crearNodo, tam = 16) {
  const token = ++pkToken;
  let i = 0;
  pkSiguiente = null;
  pkSentObs?.disconnect();

  const sent = document.createElement("div");
  sent.style.cssText = "grid-column:1/-1;height:1px;";
  wrap.appendChild(sent);

  const siguiente = () => {
    if (token !== pkToken) return;
    const frag = document.createDocumentFragment();
    const fin = Math.min(i + tam, items.length);
    for (; i < fin; i++) frag.appendChild(crearNodo(items[i]));
    wrap.insertBefore(frag, sent);
    if (i >= items.length) {
      sent.remove();
      pkSentObs?.disconnect();
      pkSiguiente = null;
    } else if (pkSentObs) {
      // vuelve a medir: si el centinela sigue a la vista, pide otra tanda
      pkSentObs.unobserve(sent);
      pkSentObs.observe(sent);
    } else {
      requestAnimationFrame(siguiente);
    }
  };
  pkSiguiente = siguiente;

  if ("IntersectionObserver" in window) {
    pkSentObs = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) pkSiguiente?.();
      },
      { rootMargin: "500px" },
    );
    pkSentObs.observe(sent);
  }
  siguiente();
}

/* ── Categorías (cuadros grandes) ── */
function categoriasDelCatalogo() {
  const m = new Map();
  catalogo.forEach((p) => {
    const c = m.get(p.categoria) || { nombre: p.categoria, n: 0, img: "" };
    c.n++;
    if (!c.img && p.imagen) c.img = p.imagen;
    m.set(p.categoria, c);
  });
  return [...m.values()];
}

function crearTarjetaCategoria(c) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "pk-cat pk-shim";
  if (c.img) b.appendChild(crearImgLazy(c.img));
  else {
    b.classList.remove("pk-shim");
    b.style.background = "var(--surface2,#1b2130)";
    b.insertAdjacentHTML("beforeend", `<span class="pk-ph">🍽️</span>`);
  }
  b.insertAdjacentHTML(
    "beforeend",
    `<span class="pk-shade"></span>
     <span class="pk-txt"><b>${escapeHtml(c.nombre)}</b><small>${c.n} producto${c.n === 1 ? "" : "s"}</small></span>`,
  );
  b.addEventListener("click", () => {
    pickerFiltroCategoria = c.nombre;
    pintarCategoriasPicker();
    aplicarFiltroPicker();
  });
  return b;
}

/* ── Productos (grid) ── */
function crearTarjetaProducto(p) {
  const agotado = typeof p.stock === "number" && p.stock <= 0;
  const condTxt = (p.condiciones || []).map((c) => c.nombre).join(" · ");
  const b = document.createElement("button");
  b.type = "button";
  b.className = "pk-prod" + (agotado ? " off" : "");
  const img = document.createElement("div");
  img.className = "pk-img" + (p.imagen ? " pk-shim" : "");
  if (p.imagen) img.appendChild(crearImgLazy(p.imagen));
  else img.insertAdjacentHTML("beforeend", '<span class="pk-ph">🍽️</span>');
  b.appendChild(img);
  b.insertAdjacentHTML(
    "beforeend",
    `<div class="pk-info">
       <span class="pk-name">${escapeHtml(p.nombre)}</span>
       <span class="pk-sub">${escapeHtml(p.categoria)}${condTxt ? " · " + escapeHtml(condTxt) : ""}</span>
       <div>${stockBadgeHtml(p.stock)}</div>
       <span class="pk-price mono">${fmtMoney(calcPrecioFinal(p, null))}</span>
     </div>`,
  );
  b.addEventListener("click", () => elegirProductoPicker(p));
  return b;
}

function elegirProductoPicker(p) {
  const agotado = typeof p.stock === "number" && p.stock <= 0;
  if (agotado) {
    toast("Este producto está agotado", "error");
    return;
  }
  if (p.condiciones && p.condiciones.length) {
    abrirOpcionesProducto(p);
  } else {
    agregarProductoAlPedido(p);
    closeOverlay("overlay-picker");
  }
}

/* ── Vista del selector: categorías (inicio) o productos (categoría / búsqueda) ── */
function pintarPickerVista() {
  const wrap = $("picker-lista");
  if (!wrap) return;
  const q = $("picker-search").value.trim().toLowerCase();

  imgObs?.disconnect();
  pkToken++; // cancela tandas pendientes
  wrap.innerHTML = "";
  wrap.scrollTop = 0;

  const verCategorias = pickerFiltroCategoria === "Todos" && !q;
  if (verCategorias) {
    const cats = categoriasDelCatalogo();
    if (!cats.length) {
      wrap.classList.remove("pk-grid");
      wrap.innerHTML = `<p class="mz-note" style="text-align:center;">No hay productos disponibles</p>`;
      return;
    }
    wrap.classList.add("pk-grid");
    renderEnTandas(wrap, cats, crearTarjetaCategoria, 12);
    return;
  }

  let lista = catalogo;
  if (pickerFiltroCategoria !== "Todos")
    lista = lista.filter((p) => p.categoria === pickerFiltroCategoria);
  if (q) lista = lista.filter((p) => p.nombre.toLowerCase().includes(q));

  if (!lista.length) {
    wrap.classList.remove("pk-grid");
    wrap.innerHTML = `<p class="mz-note" style="text-align:center;">Sin resultados</p>`;
    return;
  }
  wrap.classList.add("pk-grid");
  renderEnTandas(wrap, lista, crearTarjetaProducto, 16);
}

on("btn-agregar-producto", "click", async () => {
  if (!catalogoListo) {
    toast("Cargando catálogo, un momento…");
    await cargarCatalogo();
  }
  $("picker-search").value = "";
  $("picker-search-clear")?.classList.add("hidden");
  pickerFiltroCategoria = "Todos";
  pintarCategoriasPicker();
  pintarPickerVista();
  openOverlay("overlay-picker");
});

let esperaBusqueda = 0;
on("picker-search", "input", () => {
  $("picker-search-clear")?.classList.toggle(
    "hidden",
    !$("picker-search").value,
  );
  clearTimeout(esperaBusqueda);
  esperaBusqueda = setTimeout(aplicarFiltroPicker, 180);
});
$("picker-search-clear")?.addEventListener("click", () => {
  $("picker-search").value = "";
  $("picker-search-clear").classList.add("hidden");
  aplicarFiltroPicker();
});

function pintarCategoriasPicker() {
  const categorias = [...new Set(catalogo.map((p) => p.categoria))];
  const wrap = $("picker-categorias");
  wrap.innerHTML = "";
  const makeChip = (label) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.className =
      "cat-chip" + (label === pickerFiltroCategoria ? " active" : "");
    b.addEventListener("click", () => {
      pickerFiltroCategoria = label;
      pintarCategoriasPicker();
      aplicarFiltroPicker();
    });
    wrap.appendChild(b);
  };
  makeChip("Todos");
  categorias.forEach(makeChip);
  wrap
    .querySelector(".cat-chip.active")
    ?.scrollIntoView({ inline: "center", block: "nearest" });
}
function aplicarFiltroPicker() {
  pintarPickerVista();
}

function stockBadgeHtml(stock) {
  if (typeof stock !== "number") return "";
  const cls =
    stock <= 0 ? "stock-agotado" : stock < 5 ? "stock-bajo" : "stock-ok";
  const txt = stock <= 0 ? "Agotado" : `Stock: ${stock}`;
  return `<span class="stock-badge ${cls}">${txt}</span>`;
}

/* ══════════════ Variantes / precio / stock (igual que el carrito) ══════════════ */
function entradasDe(v) {
  if (v && typeof v === "object" && !Array.isArray(v))
    return Object.entries(v).filter(([, c]) => (Number(c) || 0) > 0);
  if (Array.isArray(v)) return v.map((n) => [n, 1]);
  return v ? [[v, 1]] : [];
}

function claveSel(sel) {
  return Object.keys(sel || {})
    .filter((k) => entradasDe(sel[k]).length)
    .sort()
    .map(
      (k) =>
        `${k}:${entradasDe(sel[k])
          .map(([n, c]) => `${n}*${c}`)
          .sort()
          .join("+")}`,
    )
    .join("|");
}

function descuentoVigente(d, ahora = new Date()) {
  if (!d || !d.activo) return null;
  const pct = Number(d.porcentaje) || 0;
  if (pct <= 0) return null;
  const dias = {
    sunday: "domingo",
    monday: "lunes",
    tuesday: "martes",
    wednesday: "miercoles",
    thursday: "jueves",
    friday: "viernes",
    saturday: "sabado",
  };
  const hoy =
    dias[
      new Intl.DateTimeFormat("en-US", {
        timeZone: "America/Lima",
        weekday: "long",
      })
        .format(ahora)
        .toLowerCase()
    ];
  if (d.modo === "dias_semana")
    return (d.dias || []).includes(hoy) ? { porcentaje: pct } : null;
  if (d.modo === "duracion")
    return Number(d.expiraEn) > ahora.getTime() ? { porcentaje: pct } : null;
  if (d.modo === "fecha") {
    const ms = (f, h) => {
      const [y, mo, dd] = (f || "").split("-").map(Number);
      if (!y) return null;
      const [hh, mm] = (h || "23:59").split(":").map(Number);
      return Date.UTC(y, mo - 1, dd, hh || 0, mm || 0) + 5 * 3600 * 1000;
    };
    const fin = ms(d.fechaFin, d.horaFin);
    const ini = d.fechaInicio ? ms(d.fechaInicio, "00:00") : null;
    if (!fin || ahora.getTime() >= fin || (ini && ahora.getTime() < ini))
      return null;
    return { porcentaje: pct };
  }
  return null;
}

/* Subtotal de una línea con precio por pack ("2 por S/ 1.50") */
function subtotalItem(it) {
  const cant = Number(it.cantidad) || 0;
  const unit = Number(it.precio_unitario) || 0;
  const pk = it.pack;
  if (!pk || it.opciones || !(pk.cantidad >= 2) || cant < pk.cantidad)
    return +(cant * unit).toFixed(2);
  return +(Math.floor(cant / pk.cantidad) * pk.precio + (cant % pk.cantidad) * unit).toFixed(2);
}

function calcPrecioFinal(p, sel) {
  const d = descuentoVigente(p.descuento);
  let precio = Number(p.precio) || 0;
  if (d) precio = +(precio * (1 - d.porcentaje / 100)).toFixed(2);
  (p.condiciones || []).forEach((cond) =>
    entradasDe(sel?.[cond.nombre]).forEach(([n, c]) => {
      const op = cond.opciones.find((o) => o.nombre === n);
      if (op?.costoAdicional) precio += op.costoAdicional * c;
    }),
  );
  return +precio.toFixed(2);
}

function stockMax(p, sel) {
  if (sel && p.condiciones?.length) {
    let min = null;
    p.condiciones.forEach((cond) =>
      entradasDe(sel[cond.nombre]).forEach(([n, c]) => {
        const op = cond.opciones.find((o) => o.nombre === n);
        if (op && typeof op.stock === "number") {
          const l = Math.floor(op.stock / (c || 1));
          min = min === null ? l : Math.min(min, l);
        }
      }),
    );
    return min;
  }
  return typeof p.stock === "number" ? p.stock : null;
}

/* ══════════════ Popup de variantes (nuevo / editar línea) ══════════════ */
let productoParaOpciones = null;
let seleccionOpcionesActual = {};
let opcionesEditIdx = null;

function refrescarBtnOpciones() {
  const p = productoParaOpciones;
  const btn = $("opciones-btn-agregar");
  const falta =
    p.variantesObligatoria !== false &&
    p.condiciones.some(
      (c) => !entradasDe(seleccionOpcionesActual[c.nombre]).length,
    );
  btn.disabled = falta;
  btn.textContent = `${opcionesEditIdx != null ? "Guardar cambios" : "Agregar"} · ${fmtMoney(calcPrecioFinal(p, seleccionOpcionesActual))}`;
}

function abrirOpcionesProducto(p, selEx = null, editIdx = null) {
  productoParaOpciones = p;
  opcionesEditIdx = editIdx;
  const multi = p.variantesMultiples === true;
  const conCant = multi && p.variantesConCantidad === true;
  const oblig = p.variantesObligatoria !== false;

  seleccionOpcionesActual = {};
  Object.entries(selEx || {}).forEach(([k, v]) => {
    if (conCant) {
      const o = {};
      entradasDe(v).forEach(([n, c]) => (o[n] = c));
      seleccionOpcionesActual[k] = o;
    } else if (multi)
      seleccionOpcionesActual[k] = entradasDe(v).map(([n]) => n);
    else seleccionOpcionesActual[k] = entradasDe(v)[0]?.[0];
  });
  if (!multi && oblig)
    p.condiciones.forEach((c) => {
      if (!seleccionOpcionesActual[c.nombre] && c.opciones.length)
        seleccionOpcionesActual[c.nombre] = c.opciones[0].nombre;
    });

  setText("opciones-prod-nombre", p.nombre);
  const body = $("opciones-body");

  const pintar = () => {
    body.innerHTML = "";
    p.condiciones.forEach((cond) => {
      const wrap = document.createElement("div");
      wrap.innerHTML = `<span class="mz-label">${escapeHtml(cond.nombre)}${multi ? " (varias)" : ""}</span>`;
      const box = document.createElement("div");
      box.className = "mz-optbox";

      cond.opciones.forEach((op) => {
        const extra = op.costoAdicional
          ? ` (+S/ ${op.costoAdicional.toFixed(2)})`
          : "";

        if (conCant) {
          const sel = (seleccionOpcionesActual[cond.nombre] ||= {});
          const c = sel[op.nombre] || 0;
          const row = document.createElement("div");
          row.className = "mz-optrow";
          row.innerHTML = `<span>${escapeHtml(op.nombre)}${extra}</span>
            <div class="mz-qty"><button type="button" class="mz-qbtn" data-m>−</button>
            <b>${c}</b>
            <button type="button" class="mz-qbtn" data-p>+</button></div>`;
          row.querySelector("[data-m]").onclick = () => {
            if (c <= 1) delete sel[op.nombre];
            else sel[op.nombre] = c - 1;
            pintar();
          };
          row.querySelector("[data-p]").onclick = () => {
            if (typeof op.stock === "number" && c + 1 > op.stock)
              return toast(
                `Solo quedan ${op.stock} de "${op.nombre}"`,
                "error",
              );
            sel[op.nombre] = c + 1;
            pintar();
          };
          inner.appendChild(row);
          return;
        }

        const activa = entradasDe(seleccionOpcionesActual[cond.nombre]).some(
          ([n]) => n === op.nombre,
        );
        const b = document.createElement("button");
        b.type = "button";
        b.className = "toggle-opt" + (activa ? " active" : "");
        b.textContent = op.nombre + extra;
        b.onclick = () => {
          if (multi) {
            const arr = entradasDe(seleccionOpcionesActual[cond.nombre]).map(
              ([n]) => n,
            );
            const i = arr.indexOf(op.nombre);
            if (i >= 0) arr.splice(i, 1);
            else arr.push(op.nombre);
            if (arr.length) seleccionOpcionesActual[cond.nombre] = arr;
            else delete seleccionOpcionesActual[cond.nombre];
          } else if (activa && !oblig)
            delete seleccionOpcionesActual[cond.nombre];
          else seleccionOpcionesActual[cond.nombre] = op.nombre;
          pintar();
        };
        box.appendChild(b);
      });
      wrap.appendChild(box);
      body.appendChild(wrap);
    });
    refrescarBtnOpciones();
  };
  pintar();
  openOverlay("overlay-picker-opciones");
}

on("opciones-btn-agregar", "click", () => {
  if (!productoParaOpciones) return;
  const sel = JSON.parse(JSON.stringify(seleccionOpcionesActual));
  Object.keys(sel).forEach((k) => {
    if (!entradasDe(sel[k]).length) delete sel[k];
  });
  const seleccion = Object.keys(sel).length ? sel : null;
  if (opcionesEditIdx != null)
    reemplazarLinea(opcionesEditIdx, productoParaOpciones, seleccion);
  else agregarProductoAlPedido(productoParaOpciones, seleccion);
  closeOverlay("overlay-picker-opciones");
  closeOverlay("overlay-picker");
});

function reemplazarLinea(idx, p, seleccion) {
  const it = pedidoEnEdicion.productos[idx];
  if (!it) return;
  edicionSucia = true;
  const precio = calcPrecioFinal(p, seleccion);
  it.opciones = seleccion;
  it.precio_unitario = precio;
  it.pack = null;
  it.subtotal = subtotalItem(it);
  recalcularTotales();
  pintarProductosEdicion();
  refrescarBotonConfirmar();
  toast("Variantes actualizadas");
}

function agregarProductoAlPedido(p, seleccion = null) {
  edicionSucia = true;
  const key = claveSel(seleccion);
  const items = pedidoEnEdicion.productos;
  const existente = items.find(
    (it) =>
      it.id === p.id &&
      claveSel(it.opciones) === key &&
      (it.estadoItem || "aceptado") === "aceptado" &&
      (pedidoEnEdicion.estadoMozo !== "confirmado" || it.porEnviar),
  );
  const max = stockMax(p, seleccion);
  const enPedido =
    seleccion && p.condiciones?.length
      ? existente?.cantidad || 0
      : items
          .filter((it) => it.id === p.id)
          .reduce((s, i) => s + i.cantidad, 0);
  if (max !== null && enPedido + 1 > max)
    return toast(
      max <= 0 ? "Sin stock" : `Solo quedan ${max} disponible(s)`,
      "error",
    );

  if (existente) {
    existente.cantidad += 1;
    existente.subtotal = subtotalItem(existente);
  } else {
    const precio = calcPrecioFinal(p, seleccion);
    items.push({
      id: p.id,
      cartKey: p.id + "_" + Date.now() + Math.random().toString(36).slice(2, 6),
      nombre: p.nombre,
      categoria: p.categoria,
      precio_unitario: precio,
      cantidad: 1,
      subtotal: precio,
      pack: !seleccion && !p.condiciones?.length && !descuentoVigente(p.descuento) ? p.pack || null : null,
      imagen: p.imagen || "",
      opciones: seleccion,
      porEnviar: pedidoEnEdicion.estadoMozo === "confirmado",
      estadoItem: "aceptado",
      observacion: "",
    });
  }
  recalcularTotales();
  pintarProductosEdicion();
  refrescarBotonConfirmar();
  toast(`${p.nombre} agregado`);
  irAlNuevo();
}

/* ══════════════ Guardar cambios ══════════════ */
async function persistirPedido({ marcarConfirmado = false } = {}) {
  const m = mesasMap.get(mesaAbiertaId);
  if (!m) throw new Error("Mesa no encontrada");

  pedidoEnEdicion.notaInterna = $("det-nota-interna").value.trim();
  const personasVal = $("det-personas").value;
  recalcularTotales();
  delete pedidoEnEdicion.timestamp; // no pisar la hora original del pedido
  {
    const previo = getPedidoDeMesa(mesaAbiertaId)?.pedido?.productos || [];
    const kk = (it) => it.id + "|" + claveSel(it.opciones);
    const antes = new Map();
    previo.forEach((it) =>
      antes.set(kk(it), (antes.get(kk(it)) || 0) + Number(it.cantidad || 0)),
    );
    const total = new Map();
    pedidoEnEdicion.productos.forEach((it) => {
      const k = kk(it);
      const e = total.get(k) || { it, cant: 0 };
      e.cant += Number(it.cantidad || 0);
      total.set(k, e);
    });
    const agregados = [];
    total.forEach(({ it, cant }, k) => {
      const dif = cant - (antes.get(k) || 0);
      if (dif > 0)
        agregados.push({
          nombre: it.nombre,
          cantidad: dif,
          opciones: opcionesATexto(it.opciones),
          observacion: it.observacion || "",
        });
    });
    const quitados = [];
    const confPrev =
      getPedidoDeMesa(mesaAbiertaId)?.pedido?.estadoMozo === "confirmado";
    if (confPrev)
      antes.forEach((cantAntes, k) => {
        const dif = (total.get(k)?.cant || 0) - cantAntes;
        if (dif < 0) {
          const ref = previo.find((x) => kk(x) === k);
          quitados.push({
            nombre: ref?.nombre || "Producto",
            cantidad: -dif,
            opciones: opcionesATexto(ref?.opciones),
            estado: ref?.estadoItem || "aceptado",
          });
        }
      });
    if ((agregados.length && marcarConfirmado) || quitados.length)
      pedidoEnEdicion.novedad = {
        quitados,
        visto: false,
        ts: Date.now(),
        hora: new Date().toLocaleTimeString("es-PE", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        por: mozoActivo?.nombre || "Mozo",
        mesa: m.nombre_alias || `Mesa ${m.numero_mesa}`,
        items: marcarConfirmado ? agregados : [],
      };
    pedidoEnEdicion.estadoMesa = derivarEstadoMesa(
      pedidoEnEdicion.productos,
      pedidoEnEdicion.estadoMesa,
    );
  }  // comprobante y voucher se escriben aparte: no pisar lo que haya cambiado el dashboard
  delete pedidoEnEdicion.comprobante;
  delete pedidoEnEdicion.pago_voucher;
  delete pedidoEnEdicion.comprobante_foto;
  delete pedidoEnEdicion.pago_metodo;
  if (getPedidoDeMesa(mesaAbiertaId)) pedidoEnEdicion.editadoPorMozo = true;
  if (marcarConfirmado) {
    pedidoEnEdicion.productos.forEach((i) => {
      if (!i.estadoItem) i.estadoItem = "aceptado";
      i.porEnviar = false; // false, no delete: Firestore con merge no borra claves
    });
    pedidoEnEdicion.estadoMesa = derivarEstadoMesa(
      pedidoEnEdicion.productos,
      "aceptado",
    );
    pedidoEnEdicion.estadoMozo = "confirmado";
    pedidoEnEdicion.mozoConfirmo = mozoActivo;
    pedidoEnEdicion.pendienteMozo = [];
    pedidoEnEdicion.historial = arrayUnion({
      accion: "confirmado",
      quien: mozoActivo?.nombre || "Mozo",
      cuando: new Date().toISOString(),
    });
    pedidoEnEdicion.caja = {
      notificado: true,
      notificadoEn: new Date().toISOString(),
    };
  }

  // Ya no hay select de mozo en el detalle: se conserva la asignación actual.
  // Si nadie la tiene y un mozo (no admin) confirma el pedido, la mesa queda a su nombre.
  let mozoAsignadoObj = m.mozoAsignado || null;
  if (!mozoAsignadoObj && marcarConfirmado && !esAdmin && mozoActivo)
    mozoAsignadoObj = { id: mozoActivo.id, nombre: mozoActivo.nombre };

  const personas =
    personasVal === "" ? null : Math.max(0, parseInt(personasVal, 10) || 0);

  const batch = writeBatch(db);
  const info = getPedidoDeMesa(mesaAbiertaId);
  const grupoSinPedido =
    !info && m.grupoId && gruposMap.get(m.grupoId)?.estado === "activo"
      ? gruposMap.get(m.grupoId)
      : null;

  if (info && info.esGrupo) {
    batch.set(
      info.grupoRef,
      {
        pedido: pedidoEnEdicion,
        ...(marcarConfirmado ? { estado: "activo" } : {}),
      },
      { merge: true },
    );
    if (info.pedidoDocId) {
      batch.set(
        doc(pedidosColRef(), info.pedidoDocId),
        { ...pedidoEnEdicion, mozoAsignado: mozoAsignadoObj },
        { merge: true },
      );
    }
    const grupo = gruposMap.get(grupoAbiertoId);
    (grupo?.mesas || []).forEach((mm) => {
      batch.set(
        doc(mesasColRef(), mm.id),
        {
          mozoAsignado: mozoAsignadoObj,
          personas,
          ...(marcarConfirmado ? { estado: "ocupado" } : {}),
        },
        { merge: true },
      );
    });
  } else if (info) {
    batch.set(
      doc(mesasColRef(), mesaAbiertaId),
      {
        pedido: pedidoEnEdicion,
        mozoAsignado: mozoAsignadoObj,
        personas,
        ...(marcarConfirmado ? { estado: "ocupado" } : {}),
      },
      { merge: true },
    );
    if (info.pedidoDocId) {
      batch.set(
        doc(pedidosColRef(), info.pedidoDocId),
        { ...pedidoEnEdicion, mozoAsignado: mozoAsignadoObj },
        { merge: true },
      );
    }
  } else if (!pedidoEnEdicion.productos.length) {
    batch.set(
      doc(mesasColRef(), mesaAbiertaId),
      { mozoAsignado: mozoAsignadoObj, personas },
      { merge: true },
    );
  } else if (grupoSinPedido) {
    // mesas unidas que todavía no tenían pedido
    const nuevoRef = doc(pedidosColRef());
    const pedidoFinal = {
      ...pedidoEnEdicion,
      mesas: grupoSinPedido.mesas || [],
      negocio: { id: tiendaId, nombre: "", localidad },
      mozoAsignado: mozoAsignadoObj,
      timestamp: serverTimestamp(),
    };
    batch.set(
      doc(gruposColRef(), m.grupoId),
      { pedido: pedidoFinal, pedidoGrupoDocId: nuevoRef.id, estado: "activo" },
      { merge: true },
    );
    (grupoSinPedido.mesas || []).forEach((mm) =>
      batch.set(
        doc(mesasColRef(), mm.id),
        {
          estado: "ocupado",
          pago: "pendiente",
          pedidoMesaDocId: nuevoRef.id,
          mozoAsignado: mozoAsignadoObj,
          personas,
        },
        { merge: true },
      ),
    );
    batch.set(nuevoRef, { ...pedidoFinal, grupoId: m.grupoId });
  } else {
    const nuevoPedidoRef = doc(pedidosColRef());
    const pedidoFinal = {
      ...pedidoEnEdicion,
      mesa: {
        id: mesaAbiertaId,
        nombre: m.nombre_alias || null,
        numero: m.numero_mesa,
      },
      negocio: { id: tiendaId, nombre: "", localidad },
      mozoAsignado: mozoAsignadoObj,
      timestamp: serverTimestamp(),
    };
    batch.set(
      doc(mesasColRef(), mesaAbiertaId),
      {
        estado: "ocupado",
        pago: "pendiente",
        pedido: pedidoFinal,
        pedidoMesaDocId: nuevoPedidoRef.id,
        mozoAsignado: mozoAsignadoObj,
        personas,
      },
      { merge: true },
    );
    batch.set(nuevoPedidoRef, { ...pedidoFinal, mesaId: mesaAbiertaId });
  }

  await batch.commit();
  edicionSucia = false;
}

/* ══════════════ Descuento de inventario (disponible, no se llama automáticamente) ══════════════ */
async function descontarInventario(productos) {
  for (const it of productos) {
    if (!it.id || !it.categoria) continue;
    try {
      const prodRef = tiendaSubDoc(
        localidad,
        "tiendas",
        tiendaId,
        "productos",
        it.categoria,
        it.categoria,
        it.id,
      );
      const snap = await getDoc(prodRef);
      if (!snap.exists()) continue;
      const data = snap.data();
      if (typeof data.stock !== "number") continue;
      const nuevoStock = Math.max(0, data.stock - Number(it.cantidad || 0));
      const patch = { stock: nuevoStock };
      if (data.autoDesactivar && nuevoStock === 0) patch.disponible = false;
      await updateDoc(prodRef, patch);
    } catch (err) {
      console.warn("No se pudo descontar stock de", it.nombre, err);
    }
  }
}
void descontarInventario;

/* ══════════════ Botones del modal ══════════════ */
on("det-btn-guardar", "click", async () => {
  if (hayPendienteCliente)
    return toast(
      "Confirma (o quita) los productos nuevos del cliente primero",
      "error",
    );
  const btn = $("det-btn-guardar");
  btn.disabled = true;
  const original = btn.textContent;
  btn.textContent = "Guardando…";
  try {
    await persistirPedido({ marcarConfirmado: false });
    toast("Cambios guardados");
  } catch (err) {
    console.error(err);
    toast("No se pudo guardar.", "error");
  } finally {
    btn.disabled = false;
    btn.textContent = original;
  }
});

on("det-btn-confirmar", "click", () => {
  if (!pedidoEnEdicion.productos.length) return;
  askConfirm(
    "¿Confirmar y enviar a cocina?",
    "El pedido pasará a cocina y no podrás editarlo desde aquí después.",
    async () => {
      await persistirPedido({ marcarConfirmado: true });
      toast("✅ Pedido enviado a cocina");
      closeOverlay("overlay-detalle");
    },
    "Confirmar y enviar",
  );
});

on("det-btn-cancelar-pedido", "click", () => {
  askConfirm(
    "¿Cancelar pedido completo?",
    "Se eliminará el pedido de esta mesa. Esta acción no se puede deshacer.",
    async () => {
      const info = getPedidoDeMesa(mesaAbiertaId);
      const batch = writeBatch(db);
      if (info?.esGrupo) {
        batch.set(
          info.grupoRef,
          { pedido: null, estado: "cerrado" },
          { merge: true },
        );
        const grupo = gruposMap.get(grupoAbiertoId);
        (grupo?.mesas || []).forEach((mm) =>
          batch.set(
            doc(mesasColRef(), mm.id),
            { estado: "cancelado", grupoId: null, pago: "pendiente" },
            { merge: true },
          ),
        );
        if (info.pedidoDocId)
          batch.set(
            doc(pedidosColRef(), info.pedidoDocId),
            { estado: "cancelado" },
            { merge: true },
          );
      } else {
        batch.set(
          doc(mesasColRef(), mesaAbiertaId),
          { estado: "cancelado", pago: "pendiente", pedido: null },
          { merge: true },
        );
        if (info?.pedidoDocId)
          batch.set(
            doc(pedidosColRef(), info.pedidoDocId),
            { estado: "cancelado" },
            { merge: true },
          );
      }
      await batch.commit();
      toast("Pedido cancelado");
      edicionSucia = false; // ya no hay nada que recuperar
      closeOverlay("overlay-detalle");
    },
  );
});

on("det-btn-liberar", "click", () => {
  askConfirm(
    "¿Liberar mesa?",
    "Se marcará como pagada y quedará libre para el siguiente cliente.",
    async () => {
      const info = getPedidoDeMesa(mesaAbiertaId);
      const batch = writeBatch(db);
      if (info?.esGrupo) {
        const grupo = gruposMap.get(grupoAbiertoId);
        batch.set(info.grupoRef, { estado: "cerrado" }, { merge: true });
        (grupo?.mesas || []).forEach((mm) =>
          batch.set(
            doc(mesasColRef(), mm.id),
            {
              estado: "libre",
              grupoId: null,
              pago: "pagado",
              pedido: null,
              mozoAsignado: null,
              personas: null,
            },
            { merge: true },
          ),
        );
        if (info.pedidoDocId)
          batch.set(
            doc(pedidosColRef(), info.pedidoDocId),
            { estado: "entregado" },
            { merge: true },
          );
      } else {
        batch.set(
          doc(mesasColRef(), mesaAbiertaId),
          {
            estado: "libre",
            pago: "pagado",
            pedido: null,
            mozoAsignado: null,
            personas: null,
          },
          { merge: true },
        );
        if (info?.pedidoDocId)
          batch.set(
            doc(pedidosColRef(), info.pedidoDocId),
            { estado: "entregado" },
            { merge: true },
          );
      }
      await batch.commit();
      toast("🍽️ Mesa liberada");
      edicionSucia = false; // ya no hay nada que recuperar
      closeOverlay("overlay-detalle");
    },
  );
});

/* ══════════════ Llamados del cliente ══════════════ */
async function marcarLlamadoAtendido(llamado) {
  try {
    await updateDoc(doc(llamadosColRef(), llamado.id), {
      estado: "atendido",
      atendidoPor: mozoActivo?.nombre || null,
      atendidoEn: serverTimestamp(),
    });
    toast("Solicitud marcada como atendida");
  } catch (err) {
    console.error(err);
    toast("No se pudo actualizar el llamado.", "error");
  }
}
function iniciarListenerLlamados() {
  onSnapshot(
    llamadosColRef(),
    (snap) => {
      const nuevos = [];
      snap.docChanges().forEach((change) => {
        const data = { id: change.doc.id, ...change.doc.data() };
        if (change.type === "removed") {
          llamadosMap.delete(change.doc.id);
          return;
        }
        if (
          change.type === "added" &&
          !firstLlamadosSnapshot &&
          data.estado === "pendiente"
        )
          nuevos.push(data);
        llamadosMap.set(change.doc.id, data);
      });
      firstLlamadosSnapshot = false;
      renderMesaGrid();
      if (nuevos.length) {
        soundLlamado();
        bellRing();
        nuevos.forEach((l) =>
          toast(
            `🔔 Mesa ${l.mesaNumero}: ${MOTIVO_LABEL[l.motivo] || l.motivo}`,
            "",
            { alTocar: () => irAMesa(idMesaPorNumero(l.mesaNumero)) },
          ),
        );
      }
    },
    (err) => console.error("Error escuchando llamados:", err),
  );
}

/* ══════════════ Listeners de mesas y grupos ══════════════ */
function iniciarListenerMesas() {
  onSnapshot(
    mesasColRef(),
    (snap) => {
      const nuevosPedidos = [];
      const listosNuevos = [];
      snap.forEach((d) => {
        const data = d.data();
        const anterior = mesasMap.get(d.id);
        if (
          ["ocupado", "pedido_pendiente"].includes(data.estado) &&
          data.pedido
        ) {
          const firma = `${data.pedido.hora || ""}|${data.pedido.total_items || 0}|${data.pedido.pendienteMozo?.length || 0}`;
          const firmaAnterior = mesaPedidoFirma.get(d.id);
          if (
            !firstMesasSnapshot &&
            firma !== firmaAnterior &&
            (data.pedido.estadoMozo !== "confirmado" ||
              data.pedido.pendienteMozo?.length) &&
            visibleParaMozo(data)
          )
            nuevosPedidos.push({ ...data, docId: d.id });
          if (
            anterior?.pedido?.estado !== "listo" &&
            data.pedido.estado === "listo" &&
            visibleParaMozo(data)
          )
            listosNuevos.push({ ...data, docId: d.id });
          mesaPedidoFirma.set(d.id, firma);
        } else {
          mesaPedidoFirma.delete(d.id);
        }
        mesasMap.set(d.id, data);
      });
      // limpiar mesas eliminadas
      const idsActuales = new Set();
      snap.forEach((d) => idsActuales.add(d.id));
      [...mesasMap.keys()].forEach((id) => {
        if (!idsActuales.has(id)) mesasMap.delete(id);
      });

      firstMesasSnapshot = false;
      renderMesaGrid();
      hideLoader();

      if (nuevosPedidos.length) {
        soundPedidoNuevo();
        bellRing();
        nuevosPedidos.forEach((p) =>
          toast(
            `🍽️ Pedido nuevo en ${p.pedido?.mesa?.nombre || p.nombre_alias || "Mesa " + (p.numero_mesa ?? "")}`,
            "",
            { alTocar: () => irAMesa(p.docId) },
          ),
        );
      }
      if (listosNuevos.length) {
        soundListo();
        bellRing();
        listosNuevos.forEach((p) =>
          toast(
            `✅ Pedido listo en ${p.pedido?.mesa?.nombre || p.nombre_alias || "una mesa"}`,
            "",
            { alTocar: () => irAMesa(p.docId) },
          ),
        );
      }
    },
    (err) => {
      console.error(err);
      toast("Conexión interrumpida, reintentando…", "error");
      hideLoader();
    },
  );
}
const grupoFirma = new Map();
let primerGrupos = true;
function iniciarListenerGrupos() {
  onSnapshot(
    gruposColRef(),
    (snap) => {
      gruposMap.clear();
      snap.forEach((d) => {
        const g = { id: d.id, ...d.data() };
        gruposMap.set(d.id, g);
        const p = g.pedido;
        if (p && ["activo", "pedido_pendiente"].includes(g.estado)) {
          const f = `${p.total_items || 0}|${p.pendienteMozo?.length || 0}|${p.estadoMozo}`;
          const necesita =
            p.estadoMozo !== "confirmado" || p.pendienteMozo?.length;
          const visible =
            !g.mozoAsignado || esAdmin || g.mozoAsignado?.id === mozoActivo?.id;
          if (
            !primerGrupos &&
            grupoFirma.get(d.id) !== f &&
            necesita &&
            visible
          ) {
            soundPedidoNuevo();
            bellRing();
            toast(
              `🍽️ Pedido nuevo en ${(g.mesas || []).map((m) => m.nombre).join(" + ")}`,
              "",
              { alTocar: () => irAMesa(idMesaDeGrupo(d.id)) },
            );
          }
          grupoFirma.set(d.id, f);
        }
      });
      primerGrupos = false;
      renderMesaGrid();
    },
    (err) => console.error("Error escuchando grupos:", err),
  );
}
function hideLoader() {
  const loader = $("pageLoader");
  if (loader) loader.remove();
}

async function setEstadoMesa(nuevo) {
  if (!puedeGestionar()) return toast("No tienes permiso para cambiar estados", "error");
  const info = getPedidoDeMesa(mesaAbiertaId);
  if (!info) return;
  const productos = (info.pedido.productos || []).map((it) => {
    const cur = estItem(it, info.pedido);
    return cur === "entregado" || cur === nuevo
      ? { ...it, estadoItem: cur }
      : { ...it, estadoItem: nuevo };
  });
  const p = {
    ...info.pedido,
    productos,
    estadoMesa: derivarEstadoMesa(productos, nuevo),
  };
  const batch = writeBatch(db);
  if (info.esGrupo) batch.set(info.grupoRef, { pedido: p }, { merge: true });
  else
    batch.set(
      doc(mesasColRef(), mesaAbiertaId),
      { pedido: p },
      { merge: true },
    );
  if (info.pedidoDocId)
    batch.set(
      doc(pedidosColRef(), info.pedidoDocId),
      { estadoMesa: p.estadoMesa, productos },
      { merge: true },
    );
  try {
    await batch.commit();
    toast(
      nuevo === "entregado" ? "🍽️ Marcado como entregado" : "🔥 En preparación",
    );
  } catch (e) {
    console.error(e);
    toast("No se pudo actualizar.", "error");
  }
}
on("det-btn-prep", "click", () => setEstadoMesa("en_preparacion"));
on("det-btn-entregado", "click", () => setEstadoMesa("entregado"));

/* Si el mozo toca notas/personas, no se le repinta encima */
["det-nota-interna", "det-personas"].forEach((id) => {
  const el = $(id);
  if (!el) return;
  el.addEventListener("input", () => (edicionSucia = true));
  el.addEventListener("change", () => (edicionSucia = true));
});

/* ══════════════ Unir / separar mesas ══════════════ */
let modoUnir = false;
const selUnir = new Set();

document.body.insertAdjacentHTML(
  "beforeend",
  `
<button id="unirToggle" type="button" class="mz-fab">🔗 Unir mesas</button>
<div id="unirBar" class="mz-unirbar">
  <span id="unirTxt"></span>
  <button id="unirOk" type="button" style="background:var(--ok);color:#fff;">Unir</button>
  <button id="unirSep" type="button" style="background:#f59e0b;color:#1c1200;">Separar</button>
  <button id="unirX" type="button" style="background:var(--surface2);border:1px solid var(--line);">✕</button>
</div>`,
);

function pintarUnirBar() {
  $("unirBar").style.display = modoUnir ? "flex" : "none";
  $("unirToggle").style.display = modoUnir || !puedeGestionar() ? "none" : "";
  setText("unirTxt", `${selUnir.size} mesa(s) seleccionada(s)`);
}
function salirModoUnir() {
  modoUnir = false;
  selUnir.clear();
  pintarUnirBar();
  renderMesaGrid();
}
$("unirToggle").onclick = () => {
  if (!puedeGestionar()) return toast("No tienes permiso para unir mesas", "error");
  modoUnir = true;
  pintarUnirBar();
  renderMesaGrid();
};
$("unirX").onclick = salirModoUnir;

function clickMesa(mesaDocId) {
  if (!modoUnir) return abrirDetalleMesa(mesaDocId);
  const m = mesasMap.get(mesaDocId);
  const ids = m?.grupoId
    ? [...mesasMap.entries()]
        .filter(([, x]) => x.grupoId === m.grupoId)
        .map(([id]) => id)
    : [mesaDocId];
  const todas = ids.every((i) => selUnir.has(i));
  ids.forEach((i) => (todas ? selUnir.delete(i) : selUnir.add(i)));
  pintarUnirBar();
  renderMesaGrid();
}

$("unirOk").onclick = async () => {
  const mesas = [...selUnir].map((id) => ({ id, ...mesasMap.get(id) }));
  if (mesas.length < 2) return toast("Selecciona al menos 2 mesas", "error");
  const gids = [...new Set(mesas.map((m) => m.grupoId).filter(Boolean))];
  if (gids.length > 1)
    return toast("Hay más de un grupo en la selección", "error");
  const sueltasConPedido = mesas.filter(
    (m) => !m.grupoId && getPedidoDeMesa(m.id),
  );
  if (sueltasConPedido.length > 1 || (gids.length && sueltasConPedido.length))
    return toast("Solo una de las mesas puede tener pedido", "error");

  const base = gids[0] ? gruposMap.get(gids[0]) : null;
  const grupoId = gids[0] || doc(gruposColRef()).id;
  const lista = base ? [...(base.mesas || [])] : [];
  mesas.forEach((m) => {
    if (!lista.some((x) => x.id === m.id))
      lista.push({
        id: m.id,
        nombre: m.nombre_alias || `Mesa ${m.numero_mesa}`,
        numero: m.numero_mesa,
      });
  });
  const suelto = sueltasConPedido[0]
    ? getPedidoDeMesa(sueltasConPedido[0].id)
    : null;
  const pedDocId = suelto?.pedidoDocId || base?.pedidoGrupoDocId || null;

  const batch = writeBatch(db);
  const g = { estado: "activo", mesas: lista };
  if (!base) {
    g.creado_en = serverTimestamp();
    g.pedido = null;
    g.pedidoGrupoDocId = null;
  }
  if (suelto) {
    g.pedido = { ...suelto.pedido, mesas: lista };
    g.pedidoGrupoDocId = suelto.pedidoDocId;
  }
  batch.set(doc(gruposColRef(), grupoId), g, { merge: true });

  mesas.forEach((m) => {
    const patch = {
      estado: "ocupado",
      grupoId,
      grupo_color: "#f59e0b",
      reservado_en: null,
      hora_reservada: null,
    };
    if (pedDocId) patch.pedidoMesaDocId = pedDocId;
    if (suelto && m.id === sueltasConPedido[0].id) patch.pedido = null;
    batch.set(doc(mesasColRef(), m.id), patch, { merge: true });
  });
  if (suelto?.pedidoDocId)
    batch.set(
      doc(pedidosColRef(), suelto.pedidoDocId),
      { mesas: lista, grupoId },
      { merge: true },
    );

  try {
    await batch.commit();
    toast("🔗 Mesas unidas");
    salirModoUnir();
  } catch (e) {
    console.error(e);
    toast("No se pudo unir", "error");
  }
};

$("unirSep").onclick = async () => {
  const gids = [
    ...new Set(
      [...selUnir].map((id) => mesasMap.get(id)?.grupoId).filter(Boolean),
    ),
  ];
  if (!gids.length)
    return toast("No hay mesas unidas en la selección", "error");
  if (gids.some((g) => gruposMap.get(g)?.pedido))
    return toast("Ese grupo tiene pedido: libéralo o cóbralo primero", "error");
  const batch = writeBatch(db);
  gids.forEach((gid) => {
    (gruposMap.get(gid)?.mesas || []).forEach((mm) =>
      batch.set(
        doc(mesasColRef(), mm.id),
        {
          estado: "libre",
          grupoId: null,
          grupo_color: null,
          pedidoMesaDocId: null,
        },
        { merge: true },
      ),
    );
    batch.set(doc(gruposColRef(), gid), { estado: "cerrado" }, { merge: true });
  });
  try {
    await batch.commit();
    toast("⇱ Mesas separadas");
    salirModoUnir();
  } catch (e) {
    console.error(e);
    toast("No se pudo separar", "error");
  }
};
pintarUnirBar();

/* ══════════════ Foto: cámara o galería ══════════════ */
async function comprimirFoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    let lado = 1280,
      calidad = 0.75,
      blob;
    for (let i = 0; i < 7; i++) {
      const k = Math.min(1, lado / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", calidad));
      if (blob.size <= 150 * 1024) break; // Firestore: máx. 1 MB por documento
      lado *= 0.85;
      calidad = Math.max(0.5, calidad - 0.07);
    }
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function elegirFotoMozo(subir, titulo) {
  return new Promise((resolve) => {
    const ov = document.createElement("div");
    ov.className = "overlay mz-foto";
    ov.innerHTML = `
      <div class="mz-sheet sm">
        <div class="mz-sheet-head"><h2>${escapeHtml(titulo)}</h2><p>Elige de dónde sacar la imagen</p></div>
        <div class="mz-body">
          <label class="mz-btn mz-btn-xl mz-btn-brand">📷 Tomar foto
            <input type="file" accept="image/*" capture="environment" hidden></label>
          <label class="mz-btn mz-btn-xl mz-btn-soft">🖼️ Abrir galería
            <input type="file" accept="image/*" hidden></label>
          <button type="button" class="mz-btn mz-btn-soft" data-x>Cancelar</button>
        </div>
      </div>`;
    document.body.appendChild(ov);
    void ov.offsetWidth; // fuerza la animación de entrada
    ov.classList.add("show");

    let cerrado = false;
    const cerrar = (valor) => {
      if (cerrado) return;
      cerrado = true;
      ov.classList.remove("show");
      setTimeout(() => ov.remove(), 320);
      resolve(valor);
    };
    ov.querySelector("[data-x]").onclick = () => cerrar(null);
    ov.addEventListener("click", (e) => e.target === ov && cerrar(null));
    ov.querySelectorAll("input").forEach((inp) => {
      inp.onchange = async () => {
        const file = inp.files?.[0];
        if (!file) return;
        ov.querySelector("p").textContent = "Procesando foto…";
        ov.querySelector(".mz-body").style.pointerEvents = "none";
        try {
          cerrar(await subir(await comprimirFoto(file)));
        } catch (e) {
          console.error(e);
          toast("No se pudo leer esa imagen", "error");
          cerrar(null);
        }
      };
    });
  });
}

/* ══════════════ Arranque ══════════════ */
// Los listeners arrancan SOLO cuando ya se conoce la tienda
// (modo admin: al abrir; trabajador: después de alias + usuario + contraseña).
let appIniciada = false;
function iniciarApp() {
  if (appIniciada) return;
  appIniciada = true;
  if (!esAdmin) ponerManifest();
  iniciarListenerConfig();
  iniciarListenerMozos();
  iniciarListenerMesas();
  iniciarListenerGrupos();
  iniciarListenerLlamados();
  cargarCatalogo();
}

async function arrancar() {
  // Modo admin embebido: la tienda viene del dashboard del dueño
  if (esAdmin) {
    if (!(await resolverTienda())) {
      hideLoader();
      toast("No se pudo identificar el negocio.", "error");
      return;
    }
    mozoActivo = { id: "admin", nombre: "Administrador" };
    setText("mozoActivoNombre", "Administrador");
    $("btnCambiarMozo")?.classList.add("hidden");
    $("app")?.classList.remove("hidden");
    iniciarApp();
    return;
  }

  // Primero la cuenta Geinz (Google, Facebook, GitHub o correo); recién después el alias del negocio
  await exigirSesion({
    titulo: "Modo Mozo",
    subtitulo: "Primero inicia sesión con tu cuenta Geinz. Después elegirás el negocio.",
  });

  // Trabajador: sesión guardada, o pantalla de login (alias + usuario + contraseña)
  if (await restaurarSesion()) return;

  // Si entra por /perfil/{alias}/trabajadores, el alias ya viene rellenado
  const a = location.pathname.match(/^\/perfil\/([^/]+)\/trabajadores/)?.[1];
  if (a && $("mzAlias")) $("mzAlias").value = decodeURIComponent(a);
  else if ($("mzAlias") && !$("mzAlias").value)
    $("mzAlias").value = localStorage.getItem("mozo_alias") || localStorage.getItem("prod_alias") || "";
  // Al escribir el alias, el acceso directo ya apunta a ese negocio
  on("mzAlias", "change", () => ponerManifest($("mzAlias").value));

  // El manifest debe existir YA (antes del login) para que el navegador permita instalar
  ponerManifest($("mzAlias")?.value);

  hideLoader();
  openOverlay("mozoSelectOverlay");
}
arrancar();