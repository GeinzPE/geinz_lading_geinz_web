/* =========================================================
   GEINZ — un_dispositivo.js
   Una cuenta (o un rol) = UN solo dispositivo a la vez.
   El dispositivo que entra deja un "candado" (sesionActiva) en Firestore y todos
   los demás lo ven en tiempo real: si el candado cambia de dueño, el dispositivo
   anterior se cierra solo. Así nadie abre el panel en 2 o 3 celulares gastando
   lecturas. Costo: 1 lectura + 1 escritura al entrar, y 1 escucha de un solo doc.
   Usos:
     · Dashboard (cuentas Firebase):  iniciarCandado(user)
     · Roles de Mozo / Producción:    tomarCandado(refRol) + vigilarCandado(refRol, alKick)
========================================================= */
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp, deleteField } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { db, auth } from "/js/db/db.js";
import { dialogoGeinz } from "/js/acceso/acceso_geinz.js";
import { verificarRecuperacion } from "/js/sesion/recuperacion.js";

const DKEY = "gz_dispositivo";
export const deviceId = (() => {
  try {
    let v = localStorage.getItem(DKEY);
    if (!v) { v = (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36)); localStorage.setItem(DKEY, v); }
    return v;
  } catch { return "sin-storage-" + Math.random().toString(36).slice(2); }
})();

export function nombreDispositivo() {
  const u = navigator.userAgent || "";
  const so = /Android/.test(u) ? "Android" : /iPhone|iPad|iPod/.test(u) ? "iPhone/iPad" : /Windows/.test(u) ? "Windows" : /Mac/.test(u) ? "Mac" : /Linux/.test(u) ? "Linux" : "otro dispositivo";
  const nav = /Edg\//.test(u) ? "Edge" : /OPR\//.test(u) ? "Opera" : /Chrome\//.test(u) ? "Chrome" : /Safari\//.test(u) ? "Safari" : /Firefox\//.test(u) ? "Firefox" : "Navegador";
  const app = matchMedia("(display-mode: standalone)").matches || navigator.standalone ? " (app instalada)" : "";
  return `${nav} en ${so}${app}`;
}
const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
function hace(f) {
  const d = f?.toDate?.(); if (!d) return "";
  const s = (d - Date.now()) / 1000, a = Math.abs(s);
  if (a < 60) return "hace un momento"; if (a < 3600) return rtf.format(Math.round(s / 60), "minute");
  if (a < 86400) return rtf.format(Math.round(s / 3600), "hour"); return rtf.format(Math.round(s / 86400), "day");
}
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const esMio = (data) => !data?.sesionActiva?.dispositivo || data.sesionActiva.dispositivo === deviceId;

/** Toma el candado de un doc. Si otro dispositivo lo tiene, pregunta. Devuelve true si este dispositivo puede entrar. */
export async function tomarCandado(ref, { quien = "Esta cuenta", olvide = null, yaVerificado = false } = {}) {
  let snap;
  try { snap = await getDoc(ref); } catch (e) { console.warn("[candado] no se pudo leer:", e); return true; }
  const otro = snap.exists() && !esMio(snap.data()) ? snap.data().sesionActiva : null;
  if (otro) {
    const r = await dialogoGeinz({
      titulo: "Sesión abierta en otro dispositivo",
      texto: `${esc(quien)} ya está abierta en <b>${esc(otro.nombre || "otro dispositivo")}</b>${otro.en ? ` (${esc(hace(otro.en))})` : ""}. Solo se permite <b>un dispositivo a la vez</b>. Si continúas aquí, el otro se cerrará.`,
      botones: [{ t: "Cancelar", valor: null, tipo: "soft" }, { t: "Entrar aquí y cerrar el otro", valor: "aqui", tipo: "primary" }],
    });
    if (r !== "aqui") return false;
    // Si el rol tiene PIN o patrón de recuperación, se pide antes de abrir la sesión aquí
    if (!yaVerificado && snap.data().recuperacion?.hash) {
      const ok = await verificarRecuperacion(snap.data(), ref.id, {
        titulo: "Confirma que eres tú",
        texto: "Este usuario está abierto en otro dispositivo. Para abrirlo aquí, confirma con tu <b>PIN o patrón de recuperación</b>.",
        olvide,
      });
      if (ok !== true) return false;
    }
  }
  // Las copias de rol (perfiles_rol) las crea el servidor: si no existe, no se inventa una vacía
  if (!snap.exists() && String(ref.path).includes("/perfiles_rol/")) return true;
  try { await setDoc(ref, { sesionActiva: { dispositivo: deviceId, nombre: nombreDispositivo(), en: serverTimestamp() } }, { merge: true }); }
  catch (e) { console.warn("[candado] no se pudo tomar:", e); }
  return true;
}

/** Toma el candado sin preguntar (p. ej. al crear el primer administrador). */
export async function reclamarCandado(ref) {
  if (String(ref.path).includes("/perfiles_rol/") && !(await getDoc(ref).catch(() => null))?.exists()) return;
  try { await setDoc(ref, { sesionActiva: { dispositivo: deviceId, nombre: nombreDispositivo(), en: serverTimestamp() } }, { merge: true }); } catch {}
}

/** Escucha el candado: si otro dispositivo lo toma, llama a alKick() una sola vez. */
export function vigilarCandado(ref, alKick) {
  let avisado = false;
  return onSnapshot(ref, (s) => {
    if (avisado || !s.exists() || s.metadata.hasPendingWrites) return;
    if (esMio(s.data())) return;
    avisado = true;
    alKick(s.data().sesionActiva);
  }, () => {});
}

export async function liberarCandado(ref) {
  try {
    const s = await getDoc(ref);
    if (s.exists() && s.data().sesionActiva?.dispositivo === deviceId) await setDoc(ref, { sesionActiva: deleteField() }, { merge: true });
  } catch {}
}

export async function avisarCerrado(otro) {
  await dialogoGeinz({
    titulo: "Tu sesión se cerró",
    texto: `Se abrió en <b>${esc(otro?.nombre || "otro dispositivo")}</b>. Solo se permite un dispositivo a la vez.`,
    botones: [{ t: "Entendido", valor: true, tipo: "primary" }],
  });
}

/* ───────── Dashboard: candado por cuenta Firebase ───────── */
const refCuenta = (uid) => doc(db, "sesiones_panel", uid);
let cuentaActiva = null;

export async function iniciarCandado(user) {
  if (!user || user.isAnonymous || cuentaActiva === user.uid) return;
  cuentaActiva = user.uid;
  const ref = refCuenta(user.uid);
  if (!(await tomarCandado(ref, { quien: "Tu cuenta" }))) {
    cuentaActiva = null;
    await signOut(auth).catch(() => {});
    return;
  }
  vigilarCandado(ref, async (otro) => {
    await avisarCerrado(otro);
    await signOut(auth).catch(() => {});
  });
}
export const liberarCandadoCuenta = (uid = auth.currentUser?.uid) => (uid ? liberarCandado(refCuenta(uid)) : Promise.resolve());
