// Celular como escáner (QR + clave)  (líneas 4842-4986 del original)
import { tiendaSubDoc, tiendaSubCol } from "../../rutas/rutas.js";
import { getDocs, writeBatch, deleteDoc, doc, setDoc, serverTimestamp, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { db } from "../../db/db.js";
import { compartido } from "./00-variables-compartidas.js";
import "./15-carta-digital-solo-comida-y-restaurantes.js"; // fija el orden de carga
import { localidad, tiendaId } from "./01-rendimiento-css-anti-lag-y-anti-parpadeo.js";
import { toast } from "./04-super-avanzado-costo-por-variante.js";
import { closeOverlay, inputCodigo, llenarSelectCategorias, manejarCodigoEscaneado, openOverlay, soloDigitos } from "./05-codigo-numerico-escaner.js";
import { ico } from "./00-iconos.js";
/* ---------------- Celular como escáner (QR + clave) ---------------- */
let scanSesion = null;

let scanClave = "";

let unsubCodigos = null;

const scanSesRef = (sid) =>
  tiendaSubDoc(localidad, "tiendas", tiendaId, "scan_sesiones", sid);

const scanColRef = (sid) =>
  tiendaSubCol(localidad, "tiendas", tiendaId, "scan_sesiones", sid, "codigos");

async function borrarSesionScan(sid) {
  if (!sid) return;
  try {
    const snap = await getDocs(scanColRef(sid));
    if (!snap.empty) {
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  } catch (e) {
    console.warn(e);
  }
  try {
    await deleteDoc(scanSesRef(sid));
  } catch (e) {
    console.warn(e);
  }
}

function pintarEstadoCelular(conectado) {
  const el = document.getElementById("pair-estado");
  if (!el) return;
  el.innerHTML = conectado
    ? `${ico("ok")} Celular conectado, ya puedes escanear`
    : `${ico("espera")} Esperando al celular…`;
  el.className =
    "text-xs font-semibold rounded-lg px-3 py-2 mt-3 " +
    (conectado
      ? "bg-emerald-950/40 text-emerald-300"
      : "bg-amber-950/40 text-amber-300");
}

function alLlegarCodigoCelular(raw) {
  const codigo = soloDigitos(raw);
  if (codigo.length < 3) return;
  pintarEstadoCelular(true);

  if (document.getElementById("overlay-producto").classList.contains("show")) {
    if (!inputCodigo.readOnly) {
      inputCodigo.value = codigo;
      toast("Código capturado desde el celular.");
    }
    return;
  }

  closeOverlay("overlay-pair");
  compartido.scanModo = "nuevo";
  llenarSelectCategorias();
  manejarCodigoEscaneado(codigo);
}

async function abrirEmparejarCelular() {
  llenarSelectCategorias();
  openOverlay("overlay-pair");
  const body = document.getElementById("pair-body");

  if (!scanSesion) {
    body.innerHTML = `<p class="text-purple-300/60 text-xs">Generando código…</p>`;
    try {
      scanClave = String(Math.floor(100000 + Math.random() * 900000));
      const ref = doc(
        tiendaSubCol(localidad, "tiendas", tiendaId, "scan_sesiones"),
      );
      await setDoc(ref, {
        clave: scanClave,
        creado: serverTimestamp(),
        expira: Date.now() + 4 * 3600 * 1000,
      });
      scanSesion = ref.id;

      unsubCodigos = onSnapshot(scanColRef(scanSesion), (snap) => {
        snap.docChanges().forEach((ch) => {
          if (ch.type !== "added") return;
          const d = ch.doc.data();
          deleteDoc(ch.doc.ref).catch(() => {});
          if (d.tipo === "hola") {
            pintarEstadoCelular(true);
            return;
          }
          if (d.codigo) alLlegarCodigoCelular(d.codigo);
        });
      });
    } catch (e) {
      console.error(e);
      body.innerHTML = `<p class="text-rose-300 text-xs">No se pudo crear la sesión. Revisa las reglas de Firestore.</p>`;
      return;
    }
  }

  const urlScanner = new URL("./scanner_movil.html", ({ ...import.meta, url: new URL("../productos.js", import.meta.url).href }).url);
  urlScanner.search = new URLSearchParams({
    l: localidad,
    t: tiendaId,
    s: scanSesion,
  }).toString();

  const QR = (await import("https://cdn.jsdelivr.net/npm/qrcode@1.5.3/+esm"))
    .default;
  const img = await QR.toDataURL(urlScanner.href, { width: 240, margin: 1 });

  body.innerHTML = `
    <img src="${img}" alt="QR" class="mx-auto w-52 h-52 rounded-xl bg-white p-2">
    <p class="text-purple-300/70 text-xs text-left mt-3 leading-relaxed">
      1. Escanea este QR con la cámara del celular.<br>
      2. Escribe la clave de abajo.<br>
      3. Escanea productos: se abren aquí solos.
    </p>
    <div class="text-[10.5px] font-bold uppercase tracking-wider text-purple-300/60 mt-3">Clave</div>
    <div class="font-mono text-3xl font-extrabold tracking-[.25em] text-violet-300">${scanClave}</div>
    <div id="pair-estado"></div>`;
  pintarEstadoCelular(false);
}

async function terminarSesionCelular() {
  const sid = scanSesion;
  unsubCodigos?.();
  unsubCodigos = null;
  scanSesion = null;
  scanClave = "";
  closeOverlay("overlay-pair");
  await borrarSesionScan(sid);
  toast("Sesión del celular terminada.");
}

document
  .getElementById("btn-celular-scanner")
  .addEventListener("click", abrirEmparejarCelular);

document
  .getElementById("pair-fin")
  .addEventListener("click", terminarSesionCelular);

window.addEventListener("pagehide", () => {
  if (!scanSesion) return;
  unsubCodigos?.();
  deleteDoc(scanSesRef(scanSesion)).catch(() => {});
});
