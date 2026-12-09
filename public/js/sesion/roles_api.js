/* =========================================================
   GEINZ — roles_api.js
   Único punto por donde el navegador habla con las Cloud Functions de roles.
   La contraseña de un rol YA NO se compara aquí: la verifica el servidor.
   Todos los paneles (Inicio, Mozo, Producción, Remitente) usan este archivo.
========================================================= */
import { getFunctions, httpsCallable, connectFunctionsEmulator } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js";
import { signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { app, auth, LOCAL, EMU } from "/js/db/db.js";
import { tiendaPathStr } from "/js/rutas/rutas.js";

const REGION = "southamerica-east1";
const fns = getFunctions(app, REGION);
if (LOCAL && !fns.__emu) { fns.__emu = true; connectFunctionsEmulator(fns, EMU.host, EMU.functions); }

/** Negocio → datos que las funciones necesitan. localidad = distrito (como en todo el panel). */
export function negocio(tid, localidad) {
  const [, , , dep, , prov, , dist] = tiendaPathStr(localidad).split("/");
  return { tid, dep, prov, dist };
}

async function llamar(nombre, datos) {
  try { return (await httpsCallable(fns, nombre)(datos)).data; }
  catch (e) { const er = new Error(e?.message || "No se pudo completar."); er.code = String(e?.code || "").replace("functions/", ""); throw er; }
}

/** Los paneles de mozo/producción/remitente pueden abrirse sin cuenta de Google: se usa una cuenta anónima. */
export async function asegurarCuenta() {
  if (!auth.currentUser) { await auth.authStateReady?.(); }
  if (!auth.currentUser) await signInAnonymously(auth);
  return auth.currentUser;
}

export const rolEstado = async (n) => { await asegurarCuenta(); return llamar("rolEstado", n); };
export const rolLogin = async (n, usuario, password) => { await asegurarCuenta(); return llamar("rolLogin", { ...n, usuario, password }); };
export const rolRenovar = async (n, roleId) => { await asegurarCuenta(); return llamar("rolRenovar", { ...n, roleId }); };
// roleId: cierra SOLO ese rol (el Dashboard, Mozo y Producción pueden estar abiertos a la vez en un mismo navegador)
export const rolSalir = async (n, roleId) => { try { await asegurarCuenta(); return await llamar("rolSalir", roleId ? { ...n, roleId } : n); } catch { return null; } };
export const rolAdmin = async (n, accion, extra = {}) => { await asegurarCuenta(); return llamar("rolAdmin", { ...n, accion, ...extra }); };
export const rolRecuperar = async (n, usuario, codigo, nuevaPassword) => { await asegurarCuenta(); return llamar("rolRecuperar", { ...n, usuario, codigo, nuevaPassword }); };
export const negocioVincular = async (n) => { await asegurarCuenta(); return llamar("negocioVincular", n); };

/** Mantiene vivo el acceso (caduca a las 12 h). Llama a alPerder() si el rol ya no es válido. */
export function mantenerAcceso(n, roleId, alRenovar, alPerder) {
  const tick = async () => {
    try { const s = await rolRenovar(n, roleId); alRenovar?.(s); }
    catch (e) { if (["permission-denied", "unauthenticated", "not-found"].includes(e.code)) alPerder?.(e); }
  };
  const id = setInterval(tick, 30 * 60 * 1000);
  const vis = () => { if (document.visibilityState === "visible") tick(); };
  document.addEventListener("visibilitychange", vis);
  return () => { clearInterval(id); document.removeEventListener("visibilitychange", vis); };
}

/** Entrar con PIN o patrón de recuperación (sin contraseña). El servidor compara y limita los intentos. */
export const rolSecretoTipo = async (n, usuario) => { await asegurarCuenta(); return llamar("rolSecretoTipo", { ...n, usuario }); };
export const rolEntrarConSecreto = async (n, usuario, hash) => { await asegurarCuenta(); return llamar("rolEntrarConSecreto", { ...n, usuario, hash }); };
