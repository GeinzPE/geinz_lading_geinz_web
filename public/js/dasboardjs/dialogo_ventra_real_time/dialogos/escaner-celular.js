import { db } from "../../../db/db.js";
import { tiendaSubCol, tiendaSubDoc } from "../../../rutas/rutas.js";
import { APP } from "../nucleo/estado.js";
import { scanDispositivos } from "../nucleo/sesion.js";
import { showToast } from "../nucleo/utilidades.js";
import { NuevoPedido } from "../nuevo-pedido/nuevo-pedido.js";
import {
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════ Celular sin cable: QR + clave ══════ */
let scanSesion = null,
  scanClave = "",
  unsubCodigos = null;
const scanSesRef = (sid) =>
  tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "scan_sesiones", sid);
const scanColRef = (sid) =>
  tiendaSubCol(
    APP.localidad,
    "tiendas",
    APP.tiendaId,
    "scan_sesiones",
    sid,
    "codigos",
  );
/* Borra una sesión completa: primero sus códigos, luego el documento */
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
    console.warn("No se pudieron borrar los códigos de la sesión:", e);
  }
  try {
    await deleteDoc(scanSesRef(sid));
  } catch (e) {
    console.warn("No se pudo borrar la sesión:", e);
  }
}

/* Cierra la sesión actual y deja la base limpia */
export async function cerrarSesionCelular() {
  const sid = scanSesion;
  unsubCodigos?.();
  unsubCodigos = null;
  scanSesion = null;
  scanClave = "";
  scanDispositivos.clear();
  pintarEstadoCelular(false);
  await borrarSesionScan(sid);
}

/* Borra cualquier sesión vieja que haya quedado (pestaña cerrada de golpe, corte de internet, etc.) */
async function limpiarSesionesViejas() {
  try {
    const snap = await getDocs(
      tiendaSubCol(APP.localidad, "tiendas", APP.tiendaId, "scan_sesiones"),
    );
    await Promise.all(snap.docs.map((d) => borrarSesionScan(d.id)));
  } catch (e) {
    console.warn("No se pudieron limpiar sesiones viejas:", e);
  }
}
function pintarEstadoCelular(conectado) {
  const el = document.getElementById("npPairEstado");
  if (el) {
    el.textContent = conectado
      ? "✅ Celular conectado, ya puedes escanear"
      : "⏳ Esperando al celular…";
    el.classList.toggle("ok", conectado);
  }
  document.getElementById("npScanPhoneBtn")?.classList.toggle("on", conectado);
}

export async function abrirEmparejar() {
  const ov = document.getElementById("npPairOverlay");
  const body = document.getElementById("npPairBody");
  ov.classList.add("show");

  if (!scanSesion) {
    if (APP.scanCreando) return;
    APP.scanCreando = true;
    scanDispositivos.clear();
    body.innerHTML = `<p class="np-pair-steps">Generando código…</p>`;
    try {
      await limpiarSesionesViejas();
      scanClave = String(Math.floor(100000 + Math.random() * 900000));
      const ref = doc(
        tiendaSubCol(APP.localidad, "tiendas", APP.tiendaId, "scan_sesiones"),
      );
      await setDoc(ref, {
        clave: scanClave,
        creado: serverTimestamp(),
        expira: Date.now() + 4 * 3600 * 1000,
      });
      scanSesion = ref.id;

      unsubCodigos = onSnapshot(scanColRef(scanSesion), (snap) => {
        snap.docChanges().forEach(async (ch) => {
          if (ch.type !== "added") return;
          const d = ch.doc.data();
          deleteDoc(ch.doc.ref).catch(() => {});
          if (!d.dev) return;

          if (!scanDispositivos.has(d.dev)) {
            if (d.tipo !== "hola") return; // sin registrarse no vale
            if (scanDispositivos.size >= 5) {
              // límite máximo
              updateDoc(scanSesRef(scanSesion), {
                rechazados: arrayUnion(d.dev),
              }).catch(() => {});
              return;
            }
            scanDispositivos.add(d.dev);
          }
          pintarEstadoCelular(true);
          if (d.codigo) NuevoPedido.procesarCodigo(d.codigo);
        });
      });
    } catch (e) {
      console.error(e);
      body.innerHTML = `<p class="np-pair-steps">No se pudo crear la sesión. Revisa las reglas de Firestore.</p>`;
      return;
    } finally {
      APP.scanCreando = false;
    }
  }

  const urlScanner = new URL("../../scanner_movil.html", import.meta.url);
  const u = new URLSearchParams({
    l: APP.localidad,
    t: APP.tiendaId,
    s: scanSesion,
  });
  const dep =
    new URLSearchParams(location.search).get("departamento") ||
    sessionStorage.getItem("departamento");
  const prov =
    new URLSearchParams(location.search).get("provincia") ||
    sessionStorage.getItem("provincia");
  if (dep) u.set("departamento", dep);
  if (prov) u.set("provincia", prov);
  urlScanner.search = u.toString();
  urlScanner.hash = "k=" + scanClave;
  const url = urlScanner.href;
  const QR = (await import("https://cdn.jsdelivr.net/npm/qrcode@1.5.3/+esm"))
    .default;
  const img = await QR.toDataURL(url, { width: 240, margin: 1 });

  body.innerHTML = `
    <img class="np-pair-qr" src="${img}" alt="QR">
    <div class="np-pair-steps">1. Escanea este QR con la cámara de tu celular.<br>2. Escribe la clave que ves abajo.<br>3. Escanea productos: aparecen aquí solos.</div>
    <div class="np-pair-pin-lbl">Clave</div>
    <div class="np-pair-pin">${scanClave}</div>
    <div id="npPairEstado" class="np-pair-estado">⏳ Esperando al celular…</div>
    <button class="oc-btn ghost danger" style="width:100%;" id="npPairFin">Terminar sesión</button>`;
  document.getElementById("npPairFin").onclick = async () => {
    scanDispositivos.clear();
    unsubCodigos?.();
    unsubCodigos = null;
    try {
      await deleteDoc(scanSesRef(scanSesion));
    } catch {}
    scanSesion = null;
    pintarEstadoCelular(false);
    ov.classList.remove("show");
    showToast("📱 Sesión del celular terminada");
  };
}

export function iniciarEscanerCelular() {
  /* Al cerrar o recargar la página: borrado de último momento */
  window.addEventListener("pagehide", () => {
    if (!scanSesion) return;
    const sid = scanSesion;
    unsubCodigos?.();
    deleteDoc(scanSesRef(sid)).catch(() => {});
  });
  document
    .getElementById("npOptClose")
    ?.addEventListener("click", () => NuevoPedido.cerrarOpciones());
}
