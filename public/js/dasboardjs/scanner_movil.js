import {
  addDoc,
  onSnapshot,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { tiendaSubCol, tiendaSubDoc } from "../rutas/rutas.js";
import { iniciarCamara } from "./scan_camara.js";

const q = new URLSearchParams(location.search);
const L = q.get("l"),
  T = q.get("t"),
  S = q.get("s");
const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MSG_FIN_DEFAULT =
  "La sesión se cerró desde la computadora y la cámara se apagó.";

let clave = "";
let total = 0;
let pararCamara = null;
let unsubSesion = null;
let sesionTerminada = false;
let track = null;
let linternaOn = false;

const deviceId = (() => {
  let d = localStorage.getItem("geinz_dev");
  if (!d) {
    d = crypto.randomUUID();
    localStorage.setItem("geinz_dev", d);
  }
  return d;
})();

const enviar = (codigo, tipo = "scan") =>
  addDoc(tiendaSubCol(L, "tiendas", T, "scan_sesiones", S, "codigos"), {
    codigo,
    tipo,
    clave,
    dev: deviceId,
    ts: serverTimestamp(),
  });

/* ══════ UI: pasos (0 carga · 1 clave · 2 escáner · 3 terminada) ══════ */
function mostrar(paso) {
  $("paso1").hidden = paso !== 1;
  $("pasoCarga").hidden = paso !== 0;
  $("paso2").hidden = paso !== 2;
  $("paso3").hidden = paso !== 3;
}
function marcarPaso(id, estado) {
  const el = $(id);
  el.classList.remove("act", "ok");
  if (estado) el.classList.add(estado);
}
const progreso = (pct) => ($("skBar").style.width = pct + "%");

/* ══════ UI: snackbar estilo Material ══════ */
let snackT = null;
function snack(texto, ms = 2800) {
  const s = $("snack");
  s.textContent = texto;
  s.classList.add("show");
  clearTimeout(snackT);
  snackT = setTimeout(() => s.classList.remove("show"), ms);
}

/* ══════ UI: celdas de la clave ══════ */
const celdas = [...document.querySelectorAll("#cells .cell")];
function pintarPin() {
  const v = $("pin").value;
  const enfocado = document.activeElement === $("pin");
  celdas.forEach((c, i) => {
    c.textContent = v[i] || "";
    c.classList.toggle("fill", !!v[i]);
    c.classList.toggle("cur", enfocado && i === Math.min(v.length, 5));
    c.classList.toggle("blink", enfocado && i === v.length && !v[i]);
  });
}
function sacudirPin() {
  const b = $("pinBox");
  b.classList.remove("shake");
  void b.offsetWidth;
  b.classList.add("shake");
  navigator.vibrate?.(120);
}
function mostrarError(msg) {
  $("err").textContent = msg;
}
$("pin").addEventListener("input", () => {
  $("pin").value = $("pin").value.replace(/\D/g, "").slice(0, 6);
  mostrarError("");
  pintarPin();
});
$("pin").addEventListener("focus", pintarPin);
$("pin").addEventListener("blur", pintarPin);
$("pin").addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("conectar").click();
});
pintarPin();

/* ══════ Sesión terminada: apaga todo ══════ */
async function terminarSesion(motivo) {
  if (sesionTerminada) return;
  sesionTerminada = true;

  try {
    unsubSesion?.();
  } catch {}
  unsubSesion = null;

  // apaga la linterna y la cámara por completo
  try {
    if (linternaOn)
      await track?.applyConstraints({ advanced: [{ torch: false }] });
  } catch {}
  linternaOn = false;
  try {
    pararCamara?.();
  } catch {}
  pararCamara = null;
  try {
    $("v")
      .srcObject?.getTracks()
      .forEach((t) => t.stop());
  } catch {}
  $("v").srcObject = null;
  $("flash").hidden = true;
  $("flash").classList.remove("on");

  navigator.vibrate?.([80, 60, 80]);
  $("finMsg").textContent =
    typeof motivo === "string" && motivo ? motivo : MSG_FIN_DEFAULT;
  $("finTotal").textContent = total
    ? `${total} código${total === 1 ? "" : "s"} escaneado${total === 1 ? "" : "s"} en esta sesión`
    : "";
  $("finTotal").hidden = !total;
  mostrar(3);
}

function vigilarSesion() {
  let vistaUnaVez = false;
  unsubSesion = onSnapshot(
    tiendaSubDoc(L, "tiendas", T, "scan_sesiones", S),
    (snap) => {
      if (snap.exists()) {
        vistaUnaVez = true;
        if ((snap.data().rechazados || []).includes(deviceId)) {
          terminarSesion(
            "Ya hay 5 dispositivos conectados. Desconecta uno e intenta de nuevo.",
          );
        }
        return;
      }
      if (vistaUnaVez && !snap.metadata.fromCache) terminarSesion();
    },
    (err) => console.warn("No se pudo vigilar la sesión:", err?.code || err),
  );
}

/* ══════ Escaneo ══════ */
const ICO_OK =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';

function agregarHistorial(code) {
  const hora = new Date().toLocaleTimeString("es-PE", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const row = document.createElement("div");
  row.className = "row";
  row.innerHTML = ICO_OK;
  const b = document.createElement("b");
  b.textContent = code; // textContent: nunca interpreta HTML
  const s = document.createElement("span");
  s.textContent = hora;
  row.append(b, s);
  $("hist").prepend(row);
}

async function alEscanear(code) {
  if (sesionTerminada) return;
  try {
    await enviar(code);
    navigator.vibrate?.(60);
    total++;
    $("contador").textContent = `${total} escaneado${total === 1 ? "" : "s"}`;
    $("lastLbl").textContent = "Último código enviado";
    $("lastCode").textContent = code;
    const last = $("last");
    last.classList.remove("show");
    void last.offsetWidth; // reinicia la animación del check
    last.classList.add("show");
    $("histN").textContent = total;
    agregarHistorial(code);
    const f = $("frame");
    f.classList.add("ok");
    setTimeout(() => f.classList.remove("ok"), 600);
  } catch (e) {
    console.error("Fallo al enviar:", e?.code, e?.message);
    const code2 = e?.code || "";
    // Sesión cerrada / sin permiso → terminar. Fallo de red → solo avisar.
    if (code2 === "permission-denied" || code2 === "unauthenticated") {
      terminarSesion("La sesión ya no es válida. Genera un nuevo QR.");
    } else {
      snack("No se pudo enviar. Revisa tu conexión e inténtalo otra vez.");
    }
  }
}

/* ══════ Cámara confiable ══════ */
async function pedirPermisoCamara() {
  if (!navigator.mediaDevices?.getUserMedia)
    throw {
      tipo: "cam",
      msg: "Tu navegador no permite usar la cámara (se necesita HTTPS).",
    };
  try {
    const s = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false,
    });
    s.getTracks().forEach((t) => t.stop());
    await sleep(250);
  } catch (e) {
    const denegado = e?.name === "NotAllowedError";
    throw {
      tipo: "cam",
      msg: denegado
        ? "Permiso de cámara denegado. Actívalo en los ajustes del navegador y vuelve a intentar."
        : "No se pudo acceder a la cámara. Cierra otras apps que la usen e intenta de nuevo.",
    };
  }
}

async function esperarVideoListo(timeout = 4000) {
  const v = $("v");
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (v.readyState >= 2 && v.videoWidth > 0) return true;
    v.play?.().catch(() => {});
    await sleep(120);
  }
  return false;
}

async function abrirCamara() {
  try {
    pararCamara?.();
  } catch {}
  pararCamara = null;
  for (let i = 0; i < 3; i++) {
    try {
      pararCamara = await iniciarCamara($("v"), alEscanear);
      if (await esperarVideoListo()) return;
      throw new Error("video sin imagen");
    } catch (e) {
      console.warn(`Intento de cámara ${i + 1} falló`, e);
      try {
        pararCamara?.();
      } catch {}
      pararCamara = null;
      await sleep(400 * (i + 1));
    }
  }
  throw {
    tipo: "cam",
    msg: "La cámara no arrancó. Toca Conectar para reintentar.",
  };
}

document.addEventListener("visibilitychange", async () => {
  if (sesionTerminada) return;
  if (document.visibilityState !== "visible" || $("paso2").hidden) return;
  const v = $("v");
  const tk = v.srcObject?.getVideoTracks?.()[0];
  if (v.paused || !tk || tk.readyState === "ended") {
    try {
      await abrirCamara();
      await prepararLinterna();
    } catch {}
  }
});

// Al cerrar la pestaña del celular, apaga la cámara
window.addEventListener("pagehide", () => {
  try {
    pararCamara?.();
  } catch {}
  try {
    unsubSesion?.();
  } catch {}
});

/* ══════ Linterna ══════ */
async function esperarTrack() {
  for (let i = 0; i < 20; i++) {
    const t = $("v").srcObject?.getVideoTracks?.()[0];
    if (t) return t;
    await sleep(150);
  }
  return null;
}
async function prepararLinterna() {
  linternaOn = false;
  $("flash").classList.remove("on");
  track = await esperarTrack();
  const caps = track?.getCapabilities?.() || {};
  if (caps.torch) {
    $("flash").hidden = false;
    $("hintFlash").textContent = "Centra el código de barras dentro del marco";
  } else {
    $("flash").hidden = true;
    $("hintFlash").textContent =
      "Centra el código de barras dentro del marco · este celular no permite usar la linterna desde la web";
  }
}
async function alternarLinterna() {
  if (!track) return;
  try {
    linternaOn = !linternaOn;
    await track.applyConstraints({ advanced: [{ torch: linternaOn }] });
    $("flash").classList.toggle("on", linternaOn);
    $("hintFlash").textContent = linternaOn
      ? "Linterna encendida"
      : "Centra el código de barras dentro del marco";
  } catch (e) {
    console.warn(e);
    linternaOn = false;
    $("flash").classList.remove("on");
    snack("No se pudo encender la linterna");
  }
}
$("flash").onclick = alternarLinterna;

/* ══════ Conectar ══════ */
$("conectar").onclick = async () => {
  clave = $("pin").value.trim();
  mostrarError("");
  if (!L || !T || !S) {
    sacudirPin();
    return mostrarError("QR inválido. Genera uno nuevo en tu panel.");
  }
  if (clave.length !== 6) {
    sacudirPin();
    return mostrarError("La clave tiene 6 dígitos");
  }

  $("conectar").disabled = true;
  sesionTerminada = false;
  mostrar(0);
  progreso(8);
  marcarPaso("stClave", "act");
  marcarPaso("stCam", null);
  $("cargaTxt").textContent = "Verificando clave…";
  const t0 = Date.now();

  try {
    // Permiso de cámara PRIMERO, pegado al toque del usuario
    const permisoP = pedirPermisoCamara();
    permisoP.catch(() => {}); // evita aviso de promesa sin capturar si la clave falla antes

    progreso(30);
    try {
      await enviar("", "hola"); // las reglas rechazan si la clave está mal
    } catch (e) {
      console.warn(e);
      throw { tipo: "clave", msg: "Clave incorrecta o sesión vencida." };
    }
    progreso(55);
    marcarPaso("stClave", "ok");
    marcarPaso("stCam", "act");
    $("cargaTxt").textContent = "Abriendo cámara…";

    await permisoP;
    progreso(75);

    // La carga se ve al menos ~1 segundo para que se note, aunque la red sea rápida
    const falta = 1000 - (Date.now() - t0);
    if (falta > 0) await sleep(falta);

    mostrar(2); // el video debe estar visible para que arranque bien
    irA(1, false); // panel en posición media
    await abrirCamara();
    await prepararLinterna();
    vigilarSesion(); // desde aquí el celular se entera si el dashboard cierra la sesión
  } catch (e) {
    console.warn(e);
    try {
      pararCamara?.();
    } catch {}
    pararCamara = null;
    mostrar(1);
    mostrarError(e?.msg || "No se pudo conectar. Intenta de nuevo.");
    sacudirPin();
  } finally {
    $("conectar").disabled = false;
  }
};

/* ══════ Panel inferior arrastrable (3 posiciones) ══════ */
const sheet = document.querySelector(".sheet");
const grab = $("grab");
let sheetPos = 1; // 0 = solo cámara · 1 = último código + campo manual · 2 = historial
let snaps = [0, 0, 0];
let curT = 0;

function medir() {
  const H = sheet.offsetHeight;
  if (!H) return false; // oculto todavía
  const man = sheet.querySelector(".manual");
  const padB = parseFloat(getComputedStyle(sheet).paddingBottom) || 16;
  const midVis = man.offsetTop + man.offsetHeight + padB;
  const minVis = grab.offsetHeight + Math.max(0, padB - 16) + 6;
  snaps = [H - minVis, H - midVis, 0];
  return true;
}
function irA(i, animar = true) {
  if (!medir()) return;
  sheetPos = i;
  curT = snaps[i];
  sheet.classList.toggle("drag", !animar);
  sheet.style.transform = `translateY(${curT}px)`;
  if (!animar) requestAnimationFrame(() => sheet.classList.remove("drag"));
}

let y0 = 0, t0 = 0, yLast = 0, tLast = 0, vel = 0, arrastrando = false, movido = false;
grab.addEventListener("pointerdown", (e) => {
  if (!medir()) return;
  arrastrando = true;
  movido = false;
  y0 = yLast = e.clientY;
  tLast = e.timeStamp;
  t0 = curT = snaps[sheetPos];
  vel = 0;
  sheet.classList.add("drag");
  grab.setPointerCapture(e.pointerId);
});
grab.addEventListener("pointermove", (e) => {
  if (!arrastrando) return;
  const dy = e.clientY - y0;
  if (Math.abs(dy) > 4) movido = true;
  vel = (e.clientY - yLast) / (e.timeStamp - tLast || 1);
  yLast = e.clientY;
  tLast = e.timeStamp;
  curT = Math.min(snaps[0], Math.max(0, t0 + dy));
  sheet.style.transform = `translateY(${curT}px)`;
});
const soltar = () => {
  if (!arrastrando) return;
  arrastrando = false;
  sheet.classList.remove("drag");
  if (!movido) return irA(sheetPos === 1 ? 2 : sheetPos === 0 ? 1 : 1); // toque: alterna
  const destino = curT + vel * 180; // inercia
  let mejor = 0;
  snaps.forEach((s, i) => {
    if (Math.abs(s - destino) < Math.abs(snaps[mejor] - destino)) mejor = i;
  });
  irA(mejor);
};
grab.addEventListener("pointerup", soltar);
grab.addEventListener("pointercancel", soltar);
window.addEventListener("resize", () => irA(sheetPos, false));
$("manual").addEventListener("focus", () => {
  if (sheetPos === 0) irA(1);
});
// Si aparece el teclado, el panel sube con él
if (window.visualViewport) {
  const vv = window.visualViewport;
  const ajustar = () => {
    sheet.style.bottom =
      Math.max(0, window.innerHeight - vv.height - vv.offsetTop) + "px";
  };
  vv.addEventListener("resize", ajustar);
  vv.addEventListener("scroll", ajustar);
}

/* ══════ Forzar actualización: limpia cachés y recarga lo último ══════ */
async function forzarActualizacion() {
  $("dlg").hidden = true;
  $("actualizar").classList.add("busy");
  snack("Actualizando…", 8000);
  sesionTerminada = true; // evita reintentos de cámara mientras se recarga

  // apaga cámara, linterna y escucha de la sesión
  try {
    unsubSesion?.();
  } catch {}
  try {
    if (linternaOn)
      await track?.applyConstraints({ advanced: [{ torch: false }] });
  } catch {}
  try {
    pararCamara?.();
  } catch {}
  try {
    $("v")
      .srcObject?.getTracks()
      .forEach((t) => t.stop());
  } catch {}

  // 1) Service workers  2) Cache Storage  3) sessionStorage (se conserva el id del dispositivo)
  try {
    const regs = (await navigator.serviceWorker?.getRegistrations?.()) || [];
    await Promise.all(regs.map((r) => r.unregister()));
  } catch {}
  try {
    const keys = (await window.caches?.keys?.()) || [];
    await Promise.all(keys.map((k) => caches.delete(k)));
  } catch {}
  try {
    sessionStorage.clear();
  } catch {}

  // 4) Caché HTTP del navegador: vuelve a descargar los archivos de esta pantalla
  const archivos = [
    location.href,
    import.meta.url,
    new URL("./scan_camara.js", import.meta.url).href,
    new URL("../rutas/rutas.js", import.meta.url).href,
    ...[...document.querySelectorAll('link[rel="stylesheet"],script[src]')].map(
      (el) => el.href || el.src,
    ),
  ];
  await Promise.allSettled(
    [...new Set(archivos)].map((u) => fetch(u, { cache: "reload" })),
  );

  // 5) Recarga con un parámetro nuevo para saltarse cualquier caché intermedio
  const url = new URL(location.href);
  url.searchParams.set("_v", Date.now());
  url.hash = "";
  location.replace(url.toString());
}
$("actualizar").onclick = () => ($("dlg").hidden = false);
$("dlgNo").onclick = () => ($("dlg").hidden = true);
$("dlgSi").onclick = forzarActualizacion;
$("dlg").addEventListener("click", (e) => {
  if (e.target === $("dlg")) $("dlg").hidden = true;
});

/* ══════ Envío manual ══════ */
$("enviarManual").onclick = () => {
  const c = $("manual").value.trim();
  if (c) {
    alEscanear(c);
    $("manual").value = "";
  }
};
$("manual").addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("enviarManual").click();
});

/* ══════ Auto-conexión si el QR trae la clave ══════ */
const kHash = new URLSearchParams(location.hash.slice(1)).get("k");
if (kHash && /^\d{6}$/.test(kHash)) {
  $("pin").value = kHash;
  pintarPin();
  history.replaceState(null, "", location.pathname + location.search); // borra la clave de la URL
  $("conectar").click();
}