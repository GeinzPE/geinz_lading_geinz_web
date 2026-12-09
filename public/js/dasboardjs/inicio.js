import {
  onSnapshot,
  query,
  where,
  getDocs,
  getDocsFromServer,
  getDoc,
  setDoc,
  addDoc,
  deleteDoc,
  updateDoc,
  serverTimestamp,
  doc,
  arrayUnion,
  deleteField,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

import { auth, db } from "../db/db.js";
import { crearRecuperacion } from "../sesion/recuperacion.js";
import { dialogoGeinz } from "../acceso/acceso_geinz.js";
import { tomarCandado, vigilarCandado, liberarCandado, reclamarCandado, avisarCerrado } from "../sesion/un_dispositivo.js";
import {
  negocio as _negocio, rolEstado, rolLogin, rolRenovar, rolSalir, rolAdmin, rolRecuperar, negocioVincular, mantenerAcceso,
} from "../sesion/roles_api.js";
import {
  tiendaDoc,
  tiendaSubDoc,
  tiendaSubCol,
  tiendaServiciosDoc,
  setUbicacion,
} from "../rutas/rutas.js";
import {
  seccionDelPlan,
  resumenPlan,
  htmlDetallePlan,
} from "../../js/structure/structure_min.js";
// ── ¿Es app instalada (PWA)? (tiene que ir ANTES de usar ES_PWA) ──
const ES_PWA =
  sessionStorage.getItem("esPWA") === "1" ||
  matchMedia("(display-mode: standalone)").matches ||
  navigator.standalone === true;

// ── Detección dinámica de tienda/localidad (vía postMessage del padre) ──
let tiendaId =
  sessionStorage.getItem("tiendaId") ||
  (ES_PWA ? localStorage.getItem("tiendaId_pwa") : null);
let localidad =
  sessionStorage.getItem("localidad") ||
  (ES_PWA ? localStorage.getItem("localidad_pwa") : null);

function guardarTienda() {
  if (!tiendaId || !localidad) return;
  sessionStorage.setItem("tiendaId", tiendaId);
  sessionStorage.setItem("localidad", localidad);
  if (ES_PWA) {
    localStorage.setItem("tiendaId_pwa", tiendaId);
    localStorage.setItem("localidad_pwa", localidad);
  }
}
// ── Ubicación (departamento/provincia): URL → sessionStorage → localStorage ──
function resolverUbicacion() {
  const leerParams = (w) => {
    try {
      return new URLSearchParams(w.location.search);
    } catch (e) {
      return new URLSearchParams();
    }
  };
  const propios = leerParams(window);
  const padre = leerParams(window.parent);

  let departamento =
    propios.get("departamento") ||
    padre.get("departamento") ||
    sessionStorage.getItem("departamento") ||
    (tiendaId && localStorage.getItem(`departamento_pwa:${tiendaId}`)) ||
    localStorage.getItem("departamento_pwa");
  let provincia =
    propios.get("provincia") ||
    padre.get("provincia") ||
    sessionStorage.getItem("provincia") ||
    (tiendaId && localStorage.getItem(`provincia_pwa:${tiendaId}`)) ||
    localStorage.getItem("provincia_pwa");

  if (departamento && provincia) {
    sessionStorage.setItem("departamento", departamento);
    sessionStorage.setItem("provincia", provincia);
    localStorage.setItem("departamento_pwa", departamento);
    localStorage.setItem("provincia_pwa", provincia);
    // Copia por negocio: otra app instalada no la pisa
    if (tiendaId) {
      localStorage.setItem(`departamento_pwa:${tiendaId}`, departamento);
      localStorage.setItem(`provincia_pwa:${tiendaId}`, provincia);
    }
    setUbicacion({ departamento, provincia });
  }
}
resolverUbicacion();

if (!tiendaId || !localidad) {
  window.addEventListener("message", (e) => {
    if (e.data?.tipo !== "DATOS_TIENDA") return;
    tiendaId = e.data.tiendaId;
    localidad = e.data.localidad;
    guardarTienda();
  });
}

let LOCALIDAD, NEGOCIO_ID;

function esperarDatosTienda() {
  return new Promise((resolve) => {
    if (tiendaId && localidad) {
      resolve();
      return;
    }
    window.addEventListener("message", function handler(e) {
      if (e.data?.tipo !== "DATOS_TIENDA") return;
      tiendaId = e.data.tiendaId;
      localidad = e.data.localidad;
      guardarTienda();
      window.removeEventListener("message", handler);
      resolve();
    });
  });
}
window.PanelNegocio = window.PanelNegocio || {};

const CREDITO_A_SOLES = 0.012;
let MAX_ROLES = 5;
let SERVICIOS = null; // último snapshot de tiendas_servicios_geinz_activos

// ══════════════════════════════════════════════════════════════
//  FUENTE ÚNICA DE VERDAD: secciones del panel
//  key   = mismo nombre que los ids del sidebar (sbb-<key> / mmb-<key>)
//  campos = campos de apartados_dasboard que la habilitan (basta 1 en true)
//           null = no depende del plan
// ══════════════════════════════════════════════════════════════
// Por si algún botón de inicio.html usa otro nombre en data-perm
const ALIAS = {
  comprobante: "comprobantes",
  resenas: "mispublicaciones",
  review: "mispublicaciones",
  miweb: "qr",
  web: "qr",
};
const resolverClave = (k) => ALIAS[k] || k;

const GRUPOS_ROL = [
  { id: "mi_negocio", titulo: "Mi negocio" },
  { id: "operacion", titulo: "Operación y ventas" },
  { id: "clientes", titulo: "Clientes y fidelización" },
];

const SECCIONES = [
  { key: "perfil", label: "Perfil", grupo: "mi_negocio" },
  { key: "comprobantes", label: "Comprobante", grupo: "mi_negocio" },
  { key: "trabajadores", label: "Mis trabajadores", grupo: "mi_negocio" },
  { key: "legal", label: "Legal", grupo: "mi_negocio" },

  { key: "pedidos", label: "Pedidos en vivo", grupo: "operacion" },
  { key: "productos", label: "Productos", grupo: "operacion" },
  { key: "historial", label: "Historial de ventas", grupo: "operacion" },
  { key: "historialgasto", label: "Historial de gastos", grupo: "operacion" },
  { key: "avisoinsumo", label: "Aviso de insumos", grupo: "operacion" },

  { key: "usuarios", label: "Mis usuarios", grupo: "clientes" },
  { key: "fidelizacion", label: "Cupones y Puntos", grupo: "clientes" },
  { key: "publicidad", label: "Publicidad/Ofertas", grupo: "clientes" },
  { key: "mispublicaciones", label: "Reseñas", grupo: "clientes" },
  { key: "qr", label: "Mi QR", grupo: "clientes" },
  { key: "formularios", label: "Formularios", grupo: "clientes" },

  { key: "recargas", label: "Recargas" },
];
const PERMISOS_ESPECIALES = [
  { key: "ventas_editar", label: "Editar sus ventas" },
  { key: "ventas_anular", label: "Anular sus ventas" },
  { key: "ventas_ver_todas", label: "Ver las ventas de todos" },
  { key: "inventario_ver_ventas", label: "Ver cuánto vendió por producto (inventario avanzado)" },
  { key: "ventas_dias_atras", label: "Ver ventas de días anteriores (con fechas)" },
];
const KEYS_ESPECIALES = new Set(PERMISOS_ESPECIALES.map((p) => p.key));
// Accesos especiales: NO abren el dashboard, abren otros paneles
const ACCESOS_ESPECIALES = [
  { key: "mozo", label: "Mozo (panel de mozos)" },
  { key: "remitente_insumos", label: "Remitente de insumos" },
  { key: "produccion_ver", label: "Producción: solo lectura (stock en vivo)" },
  { key: "produccion_editar", label: "Producción: lectura y escritura (stock y producción)" },
  { key: "produccion_editar_stock", label: "Producción: solo modificar stock" },
  { key: "produccion_editar_prod", label: "Producción: solo modificar producción" },
];
// Colección aparte dentro de la tienda por cada acceso especial
const COL_ESPECIAL = {
  mozo: "mozos",
  remitente_insumos: "remitentes_insumos",
  produccion_ver: "produccion_lectores",
  produccion_editar: "produccion_editores",
};

// Permisos que SÍ abren el dashboard
const KEYS_DASHBOARD = SECCIONES.filter((s) => s.grupo).map((s) => s.key);
const tieneAccesoDashboard = (s) =>
  !!s &&
  (!!s.esAdmin || (s.permisos || []).some((p) => KEYS_DASHBOARD.includes(p)));
const TODOS_LOS_PERMISOS = [
  ...SECCIONES.map((s) => s.key),
  ...PERMISOS_ESPECIALES.map((p) => p.key),
];
// Mapa directo a tu JSON de plan (nota: "produtos" es como está en la DB)
const MAPA_PLAN = {
  perfil: "mi_negocio.perfil",
  comprobantes: "mi_negocio.comprobantes",
  trabajadores: "mi_negocio.mis_trabajadores",
  legal: "mi_negocio.legal",
  pedidos: "operacion_ventas.pedidos_vivos",
  productos: "operacion_ventas.produtos",
  historial: "operacion_ventas.historial_ventas",
  historialgasto: "operacion_ventas.historial_gastos",
  avisoinsumo: "operacion_ventas.insumos",
  usuarios: "cliente_y_fidelizacion.mis_usuarios",
  fidelizacion: "cliente_y_fidelizacion.cupones_puntos",
  publicidad: "cliente_y_fidelizacion.publicidad_ofertas",
  qr: "cliente_y_fidelizacion.miqr",
  formularios: "cliente_y_fidelizacion.formulario",
};

const nodoActivo = (v) =>
  v === true ||
  (!!v &&
    typeof v === "object" &&
    (v.activo === true || Object.values(v).some(nodoActivo)));

const leerRuta = (ruta) =>
  ruta.split(".").reduce((o, k) => (o == null ? undefined : o[k]), SERVICIOS);
function buscarActivo(obj, re, depth = 0) {
  if (!obj || typeof obj !== "object" || depth > 6) return false;
  return Object.entries(obj).some(
    ([k, v]) => (re.test(k) && nodoActivo(v)) || buscarActivo(v, re, depth + 1),
  );
}

function planPermite(key) {
  if (!SERVICIOS) return false;
  if (key === "recargas") return true;
  if (key === "mozo") {
    const mesa = SERVICIOS.operacion_ventas?.pedidos_vivos?.mesa;
    return nodoActivo(mesa?.activo) && nodoActivo(mesa?.mozos);
  }
  if (key === "remitente_insumos") return planPermite("avisoinsumo");
  if (key.startsWith("produccion_")) return planPermite("productos");
  if (key === "mispublicaciones") {
    return SERVICIOS.cliente_y_fidelizacion?.review?.activo === true;
  }
  if (MAPA_PLAN[key]) return nodoActivo(leerRuta(MAPA_PLAN[key]));
  return seccionDelPlan(SERVICIOS, key);
}
// Reseñas anidadas (respaldo)
function resenasActivo(obj, depth = 0) {
  if (!obj || typeof obj !== "object" || depth > 6) return false;
  return Object.entries(obj).some(([k, v]) => {
    if (/^(rese|review)/i.test(k) && (v === true || v?.activo === true))
      return true;
    return resenasActivo(v, depth + 1);
  });
}
// 2) ROL: admin ve todo lo del plan; los demás solo lo que el admin les marcó
function rolPermite(key, sesion = getSession()) {
  if (!sesion) return false;
  return !!sesion.esAdmin || (sesion.permisos || []).includes(key);
}
// 3) Visible = plan Y rol
function seccionVisible(key, sesion = getSession()) {
  return planPermite(key) && rolPermite(key, sesion);
}
// Lo que el admin puede asignar a un rol = solo lo que el plan tiene activo
function permisosDelPlan() {
  return SECCIONES.filter((s) => s.grupo && planPermite(s.key));
}

const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
// 999999 en la base significa "sin límite"
const ilim = (n, txt = "Ilimitado") => (Number(n) >= 999999 ? txt : n);
const oculto = (id) =>
  document.getElementById(id)?.classList.contains("hidden") ?? true;

function aplicarVisibilidad() {
  const sesion = getSession();
  const esAdmin = !!sesion?.esAdmin;
  const cargando = SERVICIOS === null;

  document.querySelectorAll(".action-btn[data-perm]").forEach((btn) => {
    const p = btn.dataset.perm;
    let ok;
    if (p === "__admin__" || p === "__ajustes__") ok = esAdmin;
    else if (cargando)
      ok =
        !COL_ESPECIAL[resolverClave(p)] && rolPermite(resolverClave(p), sesion);
    else ok = seccionVisible(resolverClave(p), sesion);

    btn.style.display = ok ? "" : "none";
    btn.classList.toggle("sk-load", cargando && ok);
  });

  // Refresca el buscador si cambió el plan o el rol
  renderBusqueda();
}

function serviciosParaPadre() {
  if (!SERVICIOS) return null;
  const secciones = {};
  SECCIONES.forEach((s) => (secciones[s.key] = planPermite(s.key)));
  secciones.historialgasto_tienda = secciones.historialgasto;
  secciones.comprobante = secciones.comprobantes;

  // Copia limpia (evita DataCloneError con Timestamps de Firestore)
  const arbol = JSON.parse(JSON.stringify(SERVICIOS));

  return {
    ...arbol, // cliente_y_fidelizacion, panel_admin, mi_negocio, etc.
    plan: resumenPlan(SERVICIOS).plan,
    secciones,
    apartados_dasboard: { ...(SERVICIOS.apartados_dasboard || {}) },
  };
}

// Avisa al padre qué rol está activo (con alias para el sidebar)
function broadcastRolActivo(sesion) {
  try {
    let rol = sesion;
    if (rol?.permisos?.includes("historialgasto")) {
      rol = {
        ...rol,
        permisos: [...new Set([...rol.permisos, "historialgasto_tienda"])],
      };
    }
    window.parent.postMessage(
      { type: "ROL_ACTIVO_UPDATE", rol },
      window.location.origin,
    );
  } catch (e) {}
}

let avisadoListo = false;
function avisarListo() {
  if (avisadoListo) return;
  avisadoListo = true;
  try {
    window.parent.postMessage({ tipo: "INICIO_LISTO" }, window.location.origin);
  } catch (e) {}
}

let unsubServicios = null;
function listenServicios() {
  if (unsubServicios) unsubServicios();
  const ref = tiendaServiciosDoc(LOCALIDAD, NEGOCIO_ID);
  unsubServicios = onSnapshot(
    ref,
    (snap) => {
      SERVICIOS = snap.exists() ? snap.data() : {};
      MAX_ROLES = resumenPlan(SERVICIOS).rolesMax;
      broadcastServicios();
      aplicarVisibilidad();
      requestAnimationFrame(() => requestAnimationFrame(avisarListo));

      if (!oculto("view-roles")) {
        initPermGrid();
        if (ultimosRoles) renderRoles(ultimosRoles);
      }
      if (!oculto("view-edit-permisos")) initEditPermGrid();
      if (!oculto("view-ajustes")) renderAjustes();
    },
    (err) => console.error("Error escuchando servicios:", err),
  );
}

// Envía al padre el resumen de servicios del plan
function broadcastServicios() {
  try {
    const servicios = serviciosParaPadre();
    if (!servicios) return;
    window.parent.postMessage(
      { type: "SERVICIOS_UPDATE", servicios },
      window.location.origin,
    );
  } catch (e) {}
}

// "roles" (con contraseñas) ya no se lee desde el navegador: solo lo toca el servidor.
// Aquí se usa la copia pública "perfiles_rol" (nombre, permisos, candado, PIN/patrón).
function rolesRef() {
  return tiendaSubCol(LOCALIDAD, "tiendas", NEGOCIO_ID, "perfiles_rol");
}
const NEG = () => _negocio(NEGOCIO_ID, LOCALIDAD);
// Mensaje legible de un error de las funciones
const msgErr = (e, def) => (e?.message && !/^internal$/i.test(e.message) ? e.message : def);
const colEspecial = (n) => tiendaSubCol(LOCALIDAD, "tiendas", NEGOCIO_ID, n);
const docEspecial = (n, id) =>
  tiendaSubDoc(LOCALIDAD, "tiendas", NEGOCIO_ID, n, id);

// Lee el rol y deja las colecciones "mozos" / "remitentes_insumos" igual que sus permisos
// (Ahora lo hace la función rolAdmin en el servidor, al crear / editar / borrar el rol.)
async function sincronizarEspeciales(_roleId) {}
async function hashPassword(plain) {
  const enc = new TextEncoder().encode(plain);
  const buf = await crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// ══════════════════════════════════════════
//  Router de vistas
// ══════════════════════════════════════════
const VIEWS = [
  "view-loading",
  "view-bootstrap",
  "view-recovery",
  "view-login",
  "view-forgot",
  "view-panel",
  "view-roles",
  "view-ajustes",
];
let recoveryContext = null; // 'bootstrap' | 'forgot'
let pendingSesion = null;

function randomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(9));
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 18)}`;
}
function showView(id) {
  VIEWS.forEach((v) =>
    document.getElementById(v).classList.toggle("hidden", v !== id),
  );
  if (id !== "view-loading" && id !== "view-panel") {
    requestAnimationFrame(() => requestAnimationFrame(avisarListo));
  }

  // Siempre iniciar desde arriba al cambiar de vista
  irArriba();

  // Roles y Ajustes: el botón atrás los cierra y vuelve al panel
  if (id === "view-roles" || id === "view-ajustes") {
    window.ModalBack?.abrir(id, () => showView("view-panel"));
  } else {
    window.ModalBack?.cerrado("view-roles");
    window.ModalBack?.cerrado("view-ajustes");
  }
}

function irArriba() {
  const subir = () => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    try {
      window.parent.scrollTo(0, 0);
    } catch (e) {}
  };
  subir();
  requestAnimationFrame(subir);
  setTimeout(subir, 60);
}
function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove("show"), 2600);
}
function setTextPulse(el, newText) {
  if (el.textContent === newText) return;
  el.textContent = newText;
  el.classList.remove("value-pulse");
  void el.offsetWidth;
  el.classList.add("value-pulse");
}
function setMsg(boxId, text, type) {
  const box = document.getElementById(boxId);
  box.textContent = text;
  box.className = text ? `msg ${type}` : "msg";
}

function saveSession(rolData) {
  const s = JSON.stringify(rolData);
  sessionStorage.setItem("rolActivo", s);
  if (ES_PWA) {
    localStorage.setItem("rolActivo_pwa", s);
    // Rol guardado con el id del negocio: cada app instalada tiene el suyo
    if (tiendaId) localStorage.setItem(`rolActivo_pwa:${tiendaId}`, s);
  }
}
// Borra el rol guardado de ESTE negocio (no toca el de otras apps)
function borrarRolPWA() {
  localStorage.removeItem("rolActivo_pwa");
  if (tiendaId) {
    localStorage.removeItem(`rolActivo_pwa:${tiendaId}`);
    // Copia que deja "Cambiar de negocio": si cierras sesión aquí, no debe revivir al volver
    sessionStorage.removeItem(`rolActivo:${tiendaId}`);
  }
}
function getSession() {
  let raw = sessionStorage.getItem("rolActivo");
  if (!raw && ES_PWA && tiendaId) {
    // Solo el rol de este negocio, nunca el último de otra app
    raw = localStorage.getItem(`rolActivo_pwa:${tiendaId}`);
    if (raw) sessionStorage.setItem("rolActivo", raw);
  }
  try {
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}
function resetAuthForms() {
  const loBtn = document.getElementById("loSubmit");
  if (loBtn) {
    loBtn.disabled = false;
    loBtn.textContent = "Ingresar";
  }
  document.getElementById("loginForm")?.reset();
  setMsg("loMsg", "", "");

  const bsBtn = document.getElementById("bsSubmit");
  if (bsBtn) {
    bsBtn.disabled = false;
    bsBtn.textContent = "Crear cuenta de administrador";
  }

  const fgBtn = document.getElementById("fgSubmit");
  if (fgBtn) {
    fgBtn.disabled = false;
    fgBtn.textContent = "Restablecer contraseña";
  }
}

// ══════════════════════════════════════════
//  Arranque
// ══════════════════════════════════════════
let unsubNegocio = null,
  unsubPedidos = null,
  unsubMiRol = null,
  unsubRoles = null,
  statusTimer = null;
let ultimosRoles = null;
let unsubCandado = null;
// Candado de "un solo dispositivo" por ROL: se toma al entrar con usuario y contraseña,
// no por tener abierta la cuenta de Google/Facebook/GitHub.
const refRol = (id) => tiendaSubDoc(LOCALIDAD, "tiendas", NEGOCIO_ID, "perfiles_rol", id);
let detenerRenovar = null;

async function boot() {
  showView("view-loading");
  await esperarDatosTienda();

  LOCALIDAD = localidad;
  NEGOCIO_ID = tiendaId;
  window.PanelNegocio.TIENDA_ID = NEGOCIO_ID;
  window.PanelNegocio.LOCALIDAD_TIENDA = LOCALIDAD;

  let sesion = getSession();
  // La sesión guardada en el navegador NO basta: el servidor confirma que el rol sigue activo
  // y renueva su acceso (así Firebase sabe qué permisos tiene esta persona).
  if (sesion) {
    try {
      const f = await rolRenovar(NEG(), sesion.roleId);
      sesion = { ...sesion, nombre: f.nombre, esAdmin: f.esAdmin, permisos: f.esAdmin ? TODOS_LOS_PERMISOS : f.permisos || [], v: f.v };
      saveSession(sesion);
    } catch (e) {
      console.warn("[roles] sesión guardada ya no es válida:", e.message);
      sessionStorage.removeItem("rolActivo");
      borrarRolPWA();
      sesion = null;
    }
  }
  if (sesion && tieneAccesoDashboard(sesion)) {
    // Sesión guardada de este rol: si está abierto en otro dispositivo, se pregunta
    if (await tomarCandado(refRol(sesion.roleId), { quien: "Este usuario", olvide: { usuario: sesion.usuario } })) {
      enterPanel(sesion);
      return;
    }
    sessionStorage.removeItem("rolActivo");
    borrarRolPWA();
    broadcastRolActivo(null);
    resetAuthForms();
    showView("view-login");
    setMsg("loMsg", "Sesión no iniciada: este usuario sigue abierto en otro dispositivo.", "error");
    return;
  }
  if (sesion) {
    sessionStorage.removeItem("rolActivo");
    borrarRolPWA();
  }
  broadcastRolActivo(null);
  resetAuthForms();

  try {
    // Pregunta al servidor si ya hay administrador. Tope de 8 s por si la conexión quedó dormida.
    const est = await Promise.race([
      rolEstado(NEG()),
      new Promise((_, rej) => setTimeout(() => rej(new Error("Tiempo de espera agotado")), 8000)),
    ]);
    // Solo si no hay admin Y esta cuenta es propietaria del negocio, ofrece crearlo
    showView(!est.hayAdmin && est.propietario ? "view-bootstrap" : "view-login");
    if (!est.hayAdmin && !est.propietario)
      setMsg("loMsg", "Este negocio aún no tiene administrador. Entra con la cuenta del propietario para crearlo.", "info");
  } catch (err) {
    console.error(err);
    // Ante cualquier error o falta de conexión: login, nunca crear cuenta
    showView("view-login");
  }
}

function cerrarRol() {
  // Libera el candado de este rol (solo si es de este dispositivo)
  const antes = getSession();
  unsubCandado?.();
  unsubCandado = null;
  if (antes?.roleId) liberarCandado(refRol(antes.roleId));
  detenerRenovar?.();
  detenerRenovar = null;
  rolSalir(NEG(), antes?.roleId); // el servidor borra el acceso de ESTE rol (no el de Mozo/Producción)
  sessionStorage.removeItem("rolActivo");
  borrarRolPWA();
  broadcastRolActivo(null);
  [unsubNegocio, unsubPedidos, unsubServicios, unsubMiRol, unsubRoles].forEach(
    (u) => u && u(),
  );
  unsubNegocio = unsubPedidos = unsubServicios = unsubMiRol = unsubRoles = null;
  ultimosRoles = null;
  SERVICIOS = null;
  clearInterval(statusTimer);
  limpiarBusqueda(false);
  boot();
}

// Si el admin cambia los permisos de un rol (o lo elimina) mientras está conectado,
// se actualiza en vivo
function listenMiRol(sesion) {
  if (unsubMiRol) {
    unsubMiRol();
    unsubMiRol = null;
  }
  unsubMiRol = onSnapshot(
    tiendaSubDoc(LOCALIDAD, "tiendas", NEGOCIO_ID, "perfiles_rol", sesion.roleId),
    (snap) => {
      if (!snap.exists() || snap.data().activo === false) {
        cerrarRol();
        return;
      }
      const d = snap.data();
      const nueva = {
        ...getSession(),
        nombre: d.nombre,
        permisos: sesion.esAdmin ? TODOS_LOS_PERMISOS : d.permisos || [],
        v: d.v,
      };
      if (!tieneAccesoDashboard(nueva)) {
        showToast("Tu cuenta ya no tiene acceso al dashboard.");
        cerrarRol();
        return;
      }
      // El administrador cambió este rol: el servidor cerró su acceso; se renueva con los permisos nuevos
      const actual = getSession();
      if (d.v && actual?.v && d.v !== actual.v) {
        rolRenovar(NEG(), sesion.roleId).then((f) => {
          const n2 = { ...nueva, esAdmin: f.esAdmin, permisos: f.esAdmin ? TODOS_LOS_PERMISOS : f.permisos || [], v: f.v };
          saveSession(n2);
          broadcastRolActivo(n2);
          aplicarVisibilidad();
        }).catch((e) => {
          // Solo se cierra si el servidor rechazó el rol; un error de red no saca al usuario
          if (["permission-denied", "unauthenticated", "not-found"].includes(e?.code)) { showToast("Tu acceso fue cambiado por el administrador."); cerrarRol(); }
        });
        return;
      }
      saveSession(nueva);
      broadcastRolActivo(nueva);
      aplicarVisibilidad();
    },
    (err) => console.error("Error escuchando rol:", err),
  );
}

// ══════════════════════════════════════════
//  Crear administrador (primer uso)
// ══════════════════════════════════════════
document
  .getElementById("bootstrapForm")
  .addEventListener("submit", async (e) => {
    e.preventDefault();
    setMsg("bsMsg", "", "");
    const btn = document.getElementById("bsSubmit");
    btn.disabled = true;
    btn.textContent = "Creando…";
    try {
      const nombre = document.getElementById("bsNombre").value.trim();
      const usuario = document
        .getElementById("bsUsuario")
        .value.trim()
        .toLowerCase();
      const password = document.getElementById("bsPassword").value;

      // El servidor crea el administrador (solo si esta cuenta es propietaria del negocio)
      const r = await rolAdmin(NEG(), "bootstrap", { nombre, usuario, password });

      const sesion = {
        roleId: r.sesion.roleId,
        nombre,
        usuario,
        esAdmin: true,
        permisos: TODOS_LOS_PERMISOS,
        v: r.sesion.v,
      };
      saveSession(sesion);
      reclamarCandado(refRol(sesion.roleId));
      pendingSesion = sesion;
      recoveryContext = "bootstrap";
      document.getElementById("recoveryCodeText").textContent = r.codigoRecuperacion;
      showView("view-recovery");
    } catch (err) {
      console.error(err);
      setMsg("bsMsg", msgErr(err, "No se pudo crear la cuenta. Intenta de nuevo."), "error");
      btn.disabled = false;
      btn.textContent = "Crear cuenta de administrador";
    }
  });

// ══════════════════════════════════════════
//  Login normal
// ══════════════════════════════════════════
document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  setMsg("loMsg", "", "");
  const btn = document.getElementById("loSubmit");
  btn.disabled = true;
  btn.textContent = "Ingresando…";
  try {
    const usuario = document
      .getElementById("loUsuario")
      .value.trim()
      .toLowerCase();
    const password = document.getElementById("loPassword").value;

    // El servidor verifica usuario y contraseña (el navegador ya no los compara)
    let r;
    try {
      r = await rolLogin(NEG(), usuario, password);
    } catch (e) {
      setMsg("loMsg", msgErr(e, "Usuario o contraseña incorrectos."), "error");
      btn.disabled = false;
      btn.textContent = "Ingresar";
      return;
    }
    const sesion = {
      roleId: r.roleId,
      nombre: r.nombre,
      usuario: r.usuario,
      esAdmin: !!r.esAdmin,
      permisos: r.esAdmin ? TODOS_LOS_PERMISOS : r.permisos || [],
      v: r.v,
    };
    if (!tieneAccesoDashboard(sesion)) {
      rolSalir(NEG(), r.roleId);
      setMsg(
        "loMsg",
        "Tu cuenta no tiene permiso para entrar al dashboard. Pide al administrador que te active un apartado.",
        "error",
      );
      btn.disabled = false;
      btn.textContent = "Ingresar";
      return;
    }
    // Un usuario = un dispositivo: si está abierto en otro, se pregunta antes de cerrarlo
    if (!(await tomarCandado(refRol(r.roleId), { quien: "Este usuario", olvide: { usuario } }))) {
      rolSalir(NEG(), r.roleId);
      setMsg("loMsg", "Sesión no iniciada: este usuario sigue abierto en otro dispositivo.", "error");
      btn.disabled = false;
      btn.textContent = "Ingresar";
      return;
    }
    saveSession(sesion);

    setMsg("loMsg", `Bienvenido, ${r.nombre}. Ingresando…`, "info");
    setTimeout(() => enterPanel(sesion), 400);
  } catch (err) {
    console.error(err);
    setMsg("loMsg", "Ocurrió un error al iniciar sesión.", "error");
    btn.disabled = false;
    btn.textContent = "Ingresar";
  }
});

document.getElementById("recoveryContinueBtn").addEventListener("click", () => {
  if (recoveryContext === "bootstrap" && pendingSesion) {
    enterPanel(pendingSesion);
  } else {
    showView("view-login");
  }
  recoveryContext = null;
  pendingSesion = null;
});

document.getElementById("forgotLink").addEventListener("click", (e) => {
  e.preventDefault();
  setMsg("fgMsg", "", "");
  showView("view-forgot");
});
document.getElementById("backToLoginLink").addEventListener("click", (e) => {
  e.preventDefault();
  showView("view-login");
});
document.getElementById("bootToLoginLink")?.addEventListener("click", (e) => {
  e.preventDefault();
  showView("view-login");
});
document.getElementById("forgotForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  setMsg("fgMsg", "", "");
  const btn = document.getElementById("fgSubmit");
  btn.disabled = true;
  btn.textContent = "Verificando…";
  try {
    const usuario = document
      .getElementById("fgUsuario")
      .value.trim()
      .toLowerCase();
    const codigo = document
      .getElementById("fgCodigo")
      .value.trim()
      .toUpperCase();
    const nuevaPassword = document.getElementById("fgPassword").value;

    // El servidor valida el código y cambia la contraseña
    let rr;
    try {
      rr = await rolRecuperar(NEG(), usuario, codigo, nuevaPassword);
    } catch (e) {
      setMsg("fgMsg", msgErr(e, "Usuario o código de recuperación incorrectos."), "error");
      btn.disabled = false;
      btn.textContent = "Restablecer contraseña";
      return;
    }

    recoveryContext = "forgot";
    document.getElementById("recoveryCodeText").textContent = rr.codigoRecuperacion;
    e.target.reset();
    btn.disabled = false;
    btn.textContent = "Restablecer contraseña";
    showView("view-recovery");
  } catch (err) {
    console.error(err);
    setMsg("fgMsg", "Ocurrió un error. Intenta de nuevo.", "error");
    btn.disabled = false;
    btn.textContent = "Restablecer contraseña";
  }
});

// ══════════════════════════════════════════
//  Cerrar sesión (con diálogo propio)
// ══════════════════════════════════════════
function abrirDialogoLogout() {
  const dlg = document.getElementById("dlgLogout");
  dlg.classList.remove("hidden");

  const cerrar = () => dlg.classList.add("hidden");

  document.getElementById("dlgNo").onclick = cerrar;
  dlg.onclick = (e) => {
    if (e.target === dlg) cerrar();
  };
  document.getElementById("dlgSi").onclick = () => {
    cerrar();
    cerrarRol();
  };
}
document
  .getElementById("logoutBtn")
  .addEventListener("click", abrirDialogoLogout);

// ══════════════════════════════════════════
//  Entrar al panel según la sesión activa
// ══════════════════════════════════════════
function enterPanel(sesion) {
  broadcastRolActivo(sesion);
  document.getElementById("sessionNombre").textContent = sesion.nombre;
  document.getElementById("sessionRoleBadge").textContent = sesion.esAdmin
    ? "Admin"
    : "Rol asignado";

  aplicarVisibilidad();
  showView("view-panel");
  armarGuardaAtras();
  listenNegocio();
  listenServicios();
  listenPedidos();
  listenMiRol(sesion);
  // Mantiene vivo el acceso (caduca a las 12 h) mientras el rol siga activo
  detenerRenovar?.();
  detenerRenovar = mantenerAcceso(NEG(), sesion.roleId, null, () => { showToast("Tu acceso ya no es válido."); cerrarRol(); });
  // Si otro dispositivo abre este mismo usuario, este se cierra solo
  unsubCandado?.();
  unsubCandado = vigilarCandado(refRol(sesion.roleId), (otro) => {
    unsubCandado?.();
    unsubCandado = null;
    // El aviso lo muestra el panel completo (no solo Inicio) y bloquea todas las secciones
    let enPanel = false;
    try {
      if (window.parent !== window) {
        window.parent.postMessage(
          { tipo: "SESION_CERRADA_OTRO", otro: { nombre: otro?.nombre || "" }, esAdmin: !!sesion.esAdmin },
          window.location.origin,
        );
        enPanel = true;
      }
    } catch (e) {}
    cerrarRol(); // quita el rol al instante: sin rol no se puede usar nada
    if (!enPanel) avisarCerrado(otro);
  });
}

// ══════════════════════════════════════════
//  HORARIO
// ══════════════════════════════════════════
const DAY_KEYS = [
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
  "domingo",
];
function normalizeSchedule(h) {
  return DAY_KEYS.map((key) => {
    const diaData = h?.[key];
    if (!diaData || diaData.cerrado === true)
      return { cerrado: true, motivo: diaData?.motivo || null, bloques: [] };
    const bloques = (diaData.bloques || []).filter(
      (b) => b.h_apertura && b.h_cierre,
    );
    return { cerrado: false, motivo: null, bloques };
  });
}
function calcOpenNow(horarioMap) {
  if (!horarioMap) return false;
  const horario = normalizeSchedule(horarioMap);
  const now = new Date();
  const map = [6, 0, 1, 2, 3, 4, 5];
  const today = horario[map[now.getDay()]];
  if (!today || today.cerrado || !today.bloques.length) return false;
  const toMin = (t) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  const nowMin = now.getHours() * 60 + now.getMinutes();
  return today.bloques.some(
    (b) => nowMin >= toMin(b.h_apertura) && nowMin < toMin(b.h_cierre),
  );
}

function setStatus(isOpen) {
  const pill = document.getElementById("statusPill");
  const text = document.getElementById("statusText");
  pill.className = "status-pill " + (isOpen ? "open" : "closed");
  text.textContent = isOpen ? "TIENDA ABIERTA" : "TIENDA CERRADA";
}
function setLogo(url) {
  const img = document.getElementById("logoImg");
  const fallback = document.getElementById("logoFallback");
  if (!url) {
    img.classList.remove("loaded");
    fallback.style.opacity = "1";
    return;
  }
  img.onload = () => {
    img.classList.add("loaded");
    fallback.style.opacity = "0";
  };
  img.onerror = () => {
    img.classList.remove("loaded");
    fallback.style.opacity = "1";
  };
  img.src = url;
}

let bizHorario = null;
function listenNegocio() {
  if (unsubNegocio) unsubNegocio();
  const ref = tiendaDoc(LOCALIDAD, "tiendas", NEGOCIO_ID);
  unsubNegocio = onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      const biz = snap.data();
      document.getElementById("bizName").textContent =
        biz.nombre_tienda || biz.nombre || "Mi negocio";
      setLogo(biz.img_tienda?.logo_tienda || null);
      bizHorario = biz.horario_atencion;
      setStatus(calcOpenNow(bizHorario));
      const balEl = document.getElementById("balanceValue");
      const balSub = document.getElementById("balanceSub");
      if (balEl) {
        const puntos = Number(biz.puntos_tienda) || 0;
        setTextPulse(balEl, `S/ ${(puntos * CREDITO_A_SOLES).toFixed(2)}`);
        if (balSub) balSub.textContent = `${puntos} créditos`;
      }
    },
    (err) => console.error("Error escuchando negocio:", err),
  );

  // Recalcula abierto/cerrado sin crear listeners nuevos
  clearInterval(statusTimer);
  statusTimer = setInterval(() => setStatus(calcOpenNow(bizHorario)), 30000);
}

function todayStr() {
  const d = new Date();
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

function listenPedidos() {
  if (unsubPedidos) unsubPedidos();
  const ref = tiendaSubCol(LOCALIDAD, "tiendas", NEGOCIO_ID, "pedidos");
  unsubPedidos = onSnapshot(
    ref,
    (snap) => {
      const hoy = todayStr();
      let ventas = 0,
        atendidos = 0,
        nuevos = 0,
        anulados = 0;
      snap.forEach((docSnap) => {
        const raw = docSnap.data();
        // Los pedidos de mesa guardan los datos reales dentro de `pedido`
        const p = raw.pedido
          ? {
              ...raw.pedido,
              vendedor: raw.vendedor || raw.pedido.vendedor,
              anulada: raw.anulada ?? raw.pedido.anulada,
              estado: raw.estado ?? raw.pedido.estado,
            }
          : raw;
        const estado = (p.estado || "").toLowerCase();

        // Pedidos nuevos por atender -> bolita en "Pedidos en vivo"
        if (estado.includes("pendient") || estado.includes("nuevo")) nuevos++;

        if (p.fecha !== hoy) return;
        const yo = getSession();
        const verTodo =
          yo?.esAdmin || (yo?.permisos || []).includes("ventas_ver_todas");
        const esMio = verTodo || p.vendedor?.id === yo?.roleId;
        if (!esMio) return;

        const anulado = !!p.anulada || estado === "anulado";
        const rechazado =
          estado.includes("rechaz") || estado.includes("cancel");
        const entregado = estado === "entregado";

        if (anulado) {
          anulados++;
          return; // no suma a nada
        }
        if (rechazado) return;

        if (entregado) {
          atendidos++;
          ventas += Number(p.total) || 0; // solo suma lo aprobado/entregado
        }
      });

      contadores.pedidos = nuevos;
      pintarBadges();

      setTextPulse(
        document.getElementById("ventasValue"),
        `S/ ${ventas.toFixed(2)}`,
      );
      setTextPulse(
        document.getElementById("atendidosValue"),
        String(atendidos),
      );
      const anuEl = document.getElementById("anuladosValue");
      if (anuEl) setTextPulse(anuEl, String(anulados));
    },
    (err) => console.error("Error escuchando pedidos:", err),
  );
}

// ══════════════════════════════════════════
//  Acciones rápidas — navegación
// ══════════════════════════════════════════
function navigateTo(seccionRaw) {
  const seccion = resolverClave(seccionRaw);
  if (seccion === "ajustes") {
    openAjustes();
    return;
  }
  if (seccion === "roles") {
    openRoles();
    return;
  }

  if (!seccionVisible(seccion)) {
    showToast("No tienes acceso a esta sección.");
    return;
  }

  try {
    window.parent.postMessage(
      { tipo: "NAVEGAR", seccion },
      window.location.origin,
    );
  } catch (e) {
    console.error("No se pudo navegar:", e);
  }
}
window.navigateTo = navigateTo;

const on = (id, fn) =>
  document.getElementById(id)?.addEventListener("click", fn);

document.getElementById("actionsGrid").addEventListener("click", (e) => {
  const btn = e.target.closest(".action-btn[data-perm]");
  if (!btn || btn.classList.contains("sk-load")) return;
  const p = btn.dataset.perm;
  if (p === "__admin__") return navigateTo("roles");
  if (p === "__ajustes__") return navigateTo("ajustes");
  navigateTo(p);
});

on("backToPanel", () => showView("view-panel"));
on("backToPanelAjustes", () => showView("view-panel"));
// Tarjetas de resumen que llevan al historial (igual que el botón "Historial de ventas")
document.querySelectorAll(".stat-card[data-goto]").forEach((card) => {
  const ir = () => navigateTo(card.dataset.goto);
  card.addEventListener("click", ir);
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      ir();
    }
  });
});
// ══════════════════════════════════════════
//  Gestión de roles (solo admin)
// ══════════════════════════════════════════

// Reconstruye la grilla con SOLO lo que el plan tiene activo, conservando lo marcado
function buildPermGrid(gridId) {
  const grid = document.getElementById(gridId);
  if (!grid) return;
  const marcados = new Set(
    [...grid.querySelectorAll("input:checked")].map((i) => i.value),
  );
  const disponibles = permisosDelPlan();

  grid.innerHTML = disponibles.length
    ? GRUPOS_ROL.map((g) => {
        const items = disponibles.filter((p) => p.grupo === g.id);
        if (!items.length) return "";
        return (
          `<p class="perm-grupo-t">${esc(g.titulo)}</p>` +
          items
            .map(
              (p) =>
                `<label class="perm-chip"><input type="checkbox" value="${p.key}"> ${esc(p.label)}</label>`,
            )
            .join("")
        );
      }).join("")
    : `<p class="empty" style="grid-column:1/-1;">Tu plan no tiene secciones para asignar.</p>`;
  grid.insertAdjacentHTML(
    "beforeend",
    `<p class="perm-grupo-t">Ventas</p>` +
      PERMISOS_ESPECIALES.map(
        (p) =>
          `<label class="perm-chip"><input type="checkbox" value="${p.key}"> ${esc(p.label)}</label>`,
      ).join(""),
  );
  const especiales = ACCESOS_ESPECIALES.filter((p) => planPermite(p.key));
  if (especiales.length) {
    grid.insertAdjacentHTML(
      "beforeend",
      `<p class="perm-grupo-t">Accesos especiales</p>` +
        especiales
          .map(
            (p) =>
              `<label class="perm-chip"><input type="checkbox" value="${p.key}"> ${esc(p.label)}</label>`,
          )
          .join("") +
        (especiales.some((p) => p.key.startsWith("produccion_"))
          ? `<p class="perm-grupo-t" style="text-transform:none;letter-spacing:0;grid-column:1/-1;">Enlace de Producción: <b>https://geinztech.com/produccion/produccion</b> (entran con el alias del negocio, su usuario y contraseña)</p>`
          : ""),
    );
  }
  grid
    .querySelectorAll("input")
    .forEach((i) => (i.checked = marcados.has(i.value)));
}
function initPermGrid() {
  buildPermGrid("permGrid");
}
function initEditPermGrid() {
  buildPermGrid("editPermGrid");
}

function contarNoAdmin() {
  return (ultimosRoles || []).filter((d) => !d.data().esAdmin).length;
}

function renderRoles(docs) {
  ultimosRoles = docs;
  const list = document.getElementById("rolesList");
  const yo = getSession();
  const noAdmin = docs.filter((d) => !d.data().esAdmin);
  document.getElementById("countPill").textContent =
    `${noAdmin.length} / ${ilim(MAX_ROLES, "∞")}`;
  document.getElementById("formSubmit").disabled = noAdmin.length >= MAX_ROLES;

  if (!docs.length) {
    list.innerHTML = `<p class="empty">Aún no hay roles creados.</p>`;
    return;
  }

  list.innerHTML = docs
    .map((d) => {
      const data = d.data();
      const esYo = d.id === yo?.roleId;
      const ini = esc((data.nombre || "?").trim().slice(0, 2).toUpperCase());
      const perms = data.esAdmin
        ? `<span class="admin-tag">Acceso total</span>`
        : (data.permisos || [])
            .filter((p) => !COL_ESPECIAL[p] || planPermite(p))
            .map((p) => {
              const found = [
                ...SECCIONES,
                ...PERMISOS_ESPECIALES,
                ...ACCESOS_ESPECIALES,
              ].find((x) => x.key === p);
              return `<span class="perm-tag">${esc(found ? found.label : p)}</span>`;
            })
            .join("");

      const btnPw = `<button class="rb" data-reset-id="${d.id}" data-reset-nombre="${esc(data.nombre)}">Nueva contraseña</button>`;
      const btnDel = `<button class="rb delete-btn" data-id="${d.id}">Eliminar</button>`;
      const btnEdit = `<button class="rb" data-edit-id="${d.id}" data-edit-nombre="${esc(data.nombre)}"
          data-edit-permisos="${esc(JSON.stringify(data.permisos || []))}">Editar permisos</button>`;

      // PIN / patrón de recuperación de este rol (entrar en otro celular o si olvida la contraseña)
      const rec = data.recuperacion?.hash ? data.recuperacion.tipo : "";
      const btnRec = `<button class="rb" data-rec-id="${d.id}" data-rec-nombre="${esc(data.nombre)}" data-rec-tipo="${rec}">${rec ? "Cambiar PIN / patrón" : "Crear PIN / patrón"}</button>`;

      let acciones = "";
      if (data.esAdmin) {
        acciones = esYo ? btnRec : btnRec + btnPw + btnDel;
      } else {
        acciones = btnEdit + btnRec + btnPw + btnDel;
      }

      return `
        <div class="role-card">
          <div class="rc-top">
            <div class="rc-av${data.esAdmin ? " adm" : ""}">${ini}</div>
            <div>
              <p class="rc-name">${esc(data.nombre)}${esYo ? ' <span class="role-badge">Tú</span>' : ""}</p>
              <p class="rc-user">@${esc(data.usuario)}</p>
            </div>
          </div>
          <div class="role-perms">${perms}${rec ? `<span class="perm-tag">🔒 ${rec === "pin" ? "PIN" : "Patrón"} de recuperación</span>` : ""}</div>
          ${acciones ? `<div class="rc-acts">${acciones}</div>` : ""}
        </div>`;
    })
    .join("");

  list.querySelectorAll(".delete-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("¿Eliminar este rol? La persona ya no podrá ingresar."))
        return;
      try {
        await rolAdmin(NEG(), "borrar", { roleId: btn.dataset.id });
      } catch (e) {
        showToast(msgErr(e, "No se pudo eliminar el rol."));
      }
    });
  });
  list.querySelectorAll("[data-rec-id]").forEach((btn) => {
    btn.addEventListener("click", () =>
      gestionarRecuperacion(btn.dataset.recId, btn.dataset.recNombre, btn.dataset.recTipo),
    );
  });
  list.querySelectorAll("[data-reset-id]").forEach((btn) => {
    btn.addEventListener("click", () =>
      openResetWorker(btn.dataset.resetId, btn.dataset.resetNombre),
    );
  });
  list.querySelectorAll("[data-edit-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const permisosActuales = JSON.parse(btn.dataset.editPermisos || "[]");
      openEditPermisos(
        btn.dataset.editId,
        btn.dataset.editNombre,
        permisosActuales,
      );
    });
  });
}

// ── PIN o patrón de recuperación de un rol ──
async function gestionarRecuperacion(roleId, nombre, tipoActual) {
  const ref = tiendaSubDoc(LOCALIDAD, "tiendas", NEGOCIO_ID, "perfiles_rol", roleId);
  let crear = true;
  if (tipoActual) {
    const r = await dialogoGeinz({
      titulo: `Recuperación de ${nombre}`,
      texto: `Hoy tiene un <b>${tipoActual === "pin" ? "PIN" : "patrón"}</b>. Se pide para entrar desde otro celular o si olvida su contraseña.`,
      botones: [
        { t: "Cancelar", valor: null, tipo: "soft" },
        { t: "Cambiar PIN / patrón", valor: "cambiar", tipo: "primary" },
        { t: "Quitar", valor: "quitar", tipo: "danger" },
      ],
    });
    if (!r) return;
    if (r === "quitar") {
      try {
        await updateDoc(ref, { recuperacion: deleteField() });
        showToast("Recuperación quitada.");
      } catch (e) {
        console.error(e);
        showToast("No se pudo quitar. Intenta de nuevo.");
      }
      return;
    }
    crear = true;
  }
  if (!crear) return;
  const rec = await crearRecuperacion(roleId);
  if (!rec) return;
  try {
    await updateDoc(ref, { recuperacion: rec });
    showToast(`Listo: ${rec.tipo === "pin" ? "PIN" : "patrón"} guardado para ${nombre}.`);
  } catch (e) {
    console.error(e);
    showToast("No se pudo guardar. Intenta de nuevo.");
  }
}

// ── Restablecer contraseña de un trabajador ──
let resetWorkerId = null;

// ── Editar permisos de un trabajador ──
let editPermRoleId = null;
let editPermActuales = [];

function openEditPermisos(roleId, nombre, permisosActuales) {
  editPermRoleId = roleId;
  editPermActuales = permisosActuales;
  document.getElementById("editPermNombre").textContent = nombre;
  setMsg("epMsg", "", "");
  initEditPermGrid();
  document.querySelectorAll("#editPermGrid input").forEach((input) => {
    input.checked = permisosActuales.includes(input.value);
  });
  document.getElementById("view-edit-permisos").classList.remove("hidden");
  document.querySelector("#view-edit-permisos .sheet-body")?.scrollTo(0, 0);
  window.ModalBack?.abrir("edit-permisos", cerrarEditPermisos);
}

function cerrarEditPermisos() {
  document.getElementById("view-edit-permisos").classList.add("hidden");
  editPermRoleId = null;
  window.ModalBack?.cerrado("edit-permisos");
}
document
  .getElementById("epCancel")
  .addEventListener("click", cerrarEditPermisos);
document.getElementById("view-edit-permisos").addEventListener("click", (e) => {
  if (e.target.id === "view-edit-permisos") cerrarEditPermisos();
});
document
  .getElementById("editPermisosForm")
  .addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!editPermRoleId) return;

    const marcados = Array.from(
      document.querySelectorAll("#editPermGrid input:checked"),
    ).map((i) => i.value);
    // Conserva permisos que hoy el plan no ofrece (por si el plan se reactiva)
    const fueraDelPlan = editPermActuales.filter(
      (k) => !planPermite(k) && !KEYS_ESPECIALES.has(k),
    );
    const nuevosPermisos = [...new Set([...marcados, ...fueraDelPlan])];

    if (!marcados.length) {
      setMsg("epMsg", "Debe tener al menos una sección permitida.", "error");
      return;
    }

    const btn = document.getElementById("epSubmit");
    btn.disabled = true;
    btn.textContent = "Guardando…";
    try {
      await rolAdmin(NEG(), "editar", { roleId: editPermRoleId, permisos: nuevosPermisos });
      showToast("Permisos actualizados correctamente.");
      cerrarEditPermisos();
    } catch (err) {
      console.error(err);
      setMsg("epMsg", msgErr(err, "No se pudo guardar. Intenta de nuevo."), "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Guardar permisos";
    }
  });

function openResetWorker(roleId, nombre) {
  resetWorkerId = roleId;
  document.getElementById("resetWorkerNombre").textContent = nombre;
  document.getElementById("rwPassword").value = "";
  setMsg("rwMsg", "", "");
  document.getElementById("view-reset-worker").classList.remove("hidden");
  document.getElementById("rwPassword").type = "password";
  window.ModalBack?.abrir("reset-worker", cerrarResetWorker);
}
function cerrarResetWorker() {
  document.getElementById("view-reset-worker").classList.add("hidden");
  resetWorkerId = null;
  window.ModalBack?.cerrado("reset-worker");
}
document
  .getElementById("rwCancel")
  .addEventListener("click", cerrarResetWorker);
document.getElementById("view-reset-worker").addEventListener("click", (e) => {
  if (e.target.id === "view-reset-worker") cerrarResetWorker();
});
document.getElementById("rwEye").addEventListener("click", () => {
  const i = document.getElementById("rwPassword");
  i.type = i.type === "password" ? "text" : "password";
});
document
  .getElementById("resetWorkerForm")
  .addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!resetWorkerId) return;
    const btn = document.getElementById("rwSubmit");
    btn.disabled = true;
    btn.textContent = "Guardando…";
    try {
      const nuevaPassword = document.getElementById("rwPassword").value;
      await rolAdmin(NEG(), "password", { roleId: resetWorkerId, password: nuevaPassword });
      showToast("Contraseña actualizada. Compártela con el trabajador.");
      cerrarResetWorker();
    } catch (err) {
      console.error(err);
      setMsg("rwMsg", msgErr(err, "No se pudo guardar. Intenta de nuevo."), "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Guardar nueva contraseña";
    }
  });

function openRoles() {
  const sesion = getSession();
  showView("view-roles");
  const denied = document.getElementById("deniedView");
  const content = document.getElementById("rolesContent");

  if (!sesion || !sesion.esAdmin) {
    denied.classList.remove("hidden");
    content.classList.add("hidden");
    return;
  }
  denied.classList.add("hidden");
  content.classList.remove("hidden");
  initPermGrid();
  if (!unsubRoles) {
    unsubRoles = onSnapshot(rolesRef(), (snap) => renderRoles(snap.docs));
  }
  // Roles del sistema anterior: el servidor publica su copia para que aparezcan en la lista (una vez por visita)
  if (!rolesSincronizados) {
    rolesSincronizados = true;
    rolAdmin(NEG(), "sincronizar").catch(() => {
      rolesSincronizados = false;
    });
  }
}
var rolesSincronizados = false;

// Si marcan "Administrador", se ocultan las secciones (tendrá todo)
document.getElementById("fEsAdmin")?.addEventListener("change", (e) => {
  document
    .getElementById("permGrid")
    .classList.toggle("hidden", e.target.checked);
});

document.getElementById("roleForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  setMsg("formMsg", "", "");
  const sesion = getSession();
  if (!sesion?.esAdmin) return;

  const nombre = document.getElementById("fNombre").value.trim();
  const usuario = document
    .getElementById("fUsuario")
    .value.trim()
    .toLowerCase();
  const password = document.getElementById("fPassword").value;
  const esAdminNuevo = document.getElementById("fEsAdmin").checked;
  const permisos = esAdminNuevo
    ? TODOS_LOS_PERMISOS
    : Array.from(document.querySelectorAll("#permGrid input:checked")).map(
        (i) => i.value,
      );

  if (!esAdminNuevo) {
    if (!permisos.length) {
      setMsg("formMsg", "Selecciona al menos una sección.", "error");
      return;
    }
    if (contarNoAdmin() >= MAX_ROLES) {
      setMsg("formMsg", `Tu plan permite máximo ${MAX_ROLES} roles.`, "error");
      return;
    }
  }

  const btn = document.getElementById("formSubmit");
  btn.disabled = true;
  btn.textContent = "Creando…";
  try {
    // El servidor crea el rol (guarda la contraseña con sal y arma sus permisos)
    const res = await rolAdmin(NEG(), "crear", { nombre, usuario, password, esAdmin: esAdminNuevo, permisos });
    const codigo = res.codigoRecuperacion;

    setMsg(
      "formMsg",
      esAdminNuevo
        ? `Administrador "${nombre}" creado. Código de recuperación (guárdalo, no se vuelve a mostrar): ${codigo}`
        : `Rol "${nombre}" creado correctamente.`,
      "info",
    );
    e.target.reset();
    document.getElementById("permGrid").classList.remove("hidden");
    document
      .querySelectorAll("#permGrid input")
      .forEach((i) => (i.checked = false));
  } catch (err) {
    console.error(err);
    setMsg("formMsg", msgErr(err, "No se pudo crear el rol. Intenta de nuevo."), "error");
  } finally {
    btn.disabled = contarNoAdmin() >= MAX_ROLES;
    btn.textContent = "Crear rol";
  }
});

// ══════════════════════════════════════════
//  Ajustes (solo admin)
// ══════════════════════════════════════════
const SONIDOS_LOCALES = {
  campana: "🔔 Campana",
  timbre: "🔊 Timbre",
  notificacion: "📳 Notificación",
};
const SONIDO_KEYS = ["productos", "pedidos", "legal"];

function cargarSonidoGuardado(key) {
  return localStorage.getItem(`sonidoAlerta_${key}`) || "campana";
}
function guardarSonido(key, valor) {
  localStorage.setItem(`sonidoAlerta_${key}`, valor);
}

function renderAjustes() {
  if (!SERVICIOS) return;

  // ── Plan ──
  const r = resumenPlan(SERVICIOS);
  document.getElementById("ajPlan").textContent = r.plan || "—";
  document.getElementById("ajCreditos").textContent = ilim(r.creditos);
  document.getElementById("ajFechaFin").textContent = r.fechaFin || "—";
  document.getElementById("ajRolesMax").textContent = ilim(r.rolesMax);

  const dominioRow = document.getElementById("ajDominioRow");
  if (r.dominio && r.dominioPersonalizado) {
    dominioRow.classList.remove("hidden");
    document.getElementById("ajDominio").textContent = r.dominio;
  } else {
    dominioRow.classList.add("hidden");
  }

  // ── Apartados disponibles (detalle tal cual de la DB) ──
  document.getElementById("ajApartadosList").innerHTML =
    htmlDetallePlan(SERVICIOS);
}

function openAjustes() {
  const sesion = getSession();
  showView("view-ajustes");
  const denied = document.getElementById("ajDeniedView");
  const content = document.getElementById("ajContent");
  if (!sesion || !sesion.esAdmin) {
    denied.classList.remove("hidden");
    content.classList.add("hidden");
    return;
  }
  denied.classList.add("hidden");
  content.classList.remove("hidden");
  renderAjustes();
  prepararAgregarNegocio();
}

// ══════════════════════════════════════════════════════════════
//  AJUSTES → AGREGAR OTRO NEGOCIO (sin volver al login)
//  1) ID + ubicación (por defecto, la de este negocio)
//  2) Se muestra el nombre del negocio encontrado
//  3) Vincular: se suma a "mis_negocios" (no quita los demás)
// ══════════════════════════════════════════════════════════════
const slugUbic = (t) =>
  String(t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
const capUbic = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

let negEncontrado = null;

function ubicacionDeEsteNegocio() {
  let padre = new URLSearchParams();
  try {
    padre = new URLSearchParams(window.parent.location.search);
  } catch (e) {}
  return {
    dep: padre.get("departamento") || sessionStorage.getItem("departamento") || "",
    prov: padre.get("provincia") || sessionStorage.getItem("provincia") || "",
    dist: LOCALIDAD || "",
  };
}

function prepararAgregarNegocio() {
  const u = ubicacionDeEsteNegocio();
  const $ = (id) => document.getElementById(id);
  $("ajNegUbicTxt").textContent =
    "Ubicación: " + [u.dist, u.prov, u.dep].filter(Boolean).map(capUbic).join(" · ");
  // Solo se precarga la primera vez (no pisa lo que el usuario escribió)
  if (!$("ajNegDep").value) $("ajNegDep").value = capUbic(u.dep);
  if (!$("ajNegProv").value) $("ajNegProv").value = capUbic(u.prov);
  if (!$("ajNegDist").value) $("ajNegDist").value = capUbic(u.dist);

  if ($("ajNegocioForm").dataset.listo) return;
  $("ajNegocioForm").dataset.listo = "1";

  const resetVista = () => {
    negEncontrado = null;
    $("ajNegEncontrado").classList.add("hidden");
    $("ajNegListo").classList.add("hidden");
    $("ajNegocioForm").classList.remove("hidden");
  };

  $("ajNegocioForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    setMsg("ajNegMsg", "", "");
    const id = $("ajNegId").value.trim();
    const dep = slugUbic($("ajNegDep").value);
    const prov = slugUbic($("ajNegProv").value);
    const dist = slugUbic($("ajNegDist").value);
    if (id.length < 4) return setMsg("ajNegMsg", "Ingresa un ID válido.", "error");
    if (!dep || !prov || !dist)
      return setMsg("ajNegMsg", "Completa departamento, provincia y distrito.", "error");
    if (id === NEGOCIO_ID)
      return setMsg("ajNegMsg", "Ese es el negocio en el que estás ahora.", "info");

    const btn = $("ajNegBuscar");
    btn.disabled = true;
    btn.textContent = "Buscando…";
    try {
      const snap = await getDoc(
        doc(db, "Tiendas", "peru", "departamento", dep, "provincia", prov,
          "distrito", dist, "tiendas", id),
      );
      if (!snap.exists()) {
        setMsg("ajNegMsg", "No encontramos ese negocio. Revisa el ID y la ubicación.", "error");
        return;
      }
      const t = snap.data() || {};
      const uid = auth.currentUser?.uid;
      negEncontrado = {
        id_negocio: id,
        departamento: dep,
        provincia: prov,
        distrito: dist,
        nombre: t.nombre_tienda || "",
        yaVinculado: !!uid && (t.propietario_id || []).includes(uid),
      };
      $("ajNegNombre").textContent = negEncontrado.nombre || "Negocio " + id.slice(0, 6);
      $("ajNegLoc").textContent = [dist, prov, dep].map(capUbic).join(" · ");
      $("ajNegVincular").textContent = negEncontrado.yaVinculado
        ? "Ya está vinculado · Agregarlo a mi lista"
        : "Vincular a mi cuenta";
      $("ajNegocioForm").classList.add("hidden");
      $("ajNegEncontrado").classList.remove("hidden");
    } catch (err) {
      console.error("Buscar negocio:", err);
      setMsg("ajNegMsg", "No se pudo buscar. Revisa tu conexión e intenta de nuevo.", "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Buscar negocio";
    }
  });

  $("ajNegCancelar").addEventListener("click", () => {
    setMsg("ajNegMsg", "", "");
    resetVista();
  });

  $("ajNegVincular").addEventListener("click", async () => {
    const n = negEncontrado;
    const uid = auth.currentUser?.uid;
    if (!n) return;
    if (!uid)
      return setMsg("ajNegMsg", "Tu sesión expiró. Vuelve a iniciar sesión.", "error");

    const btn = $("ajNegVincular");
    btn.disabled = true;
    btn.textContent = "Vinculando…";
    try {
      const { yaVinculado, ...datos } = n;
      if (!yaVinculado) {
        // Para vincular un negocio hay que demostrar que eres su ADMINISTRADOR:
        // el servidor verifica usuario y contraseña (ya no basta con conocer el ID).
        const nNeg = { tid: n.id_negocio, dep: n.departamento, prov: n.provincia, dist: n.distrito };
        const adminUser = (window.prompt("Usuario del ADMINISTRADOR de ese negocio:") || "").trim().toLowerCase();
        const adminPass = adminUser ? window.prompt("Contraseña del administrador:") || "" : "";
        if (!adminUser || !adminPass) {
          setMsg("ajNegMsg", "Se necesita el usuario y la contraseña del administrador de ese negocio.", "error");
          return;
        }
        let s;
        try { s = await rolLogin(nNeg, adminUser, adminPass); }
        catch (e) { setMsg("ajNegMsg", msgErr(e, "Usuario o contraseña incorrectos."), "error"); return; }
        if (!s.esAdmin) {
          rolSalir(nNeg, s.roleId);
          setMsg("ajNegMsg", "Solo el administrador del negocio puede vincularlo a una cuenta.", "error");
          return;
        }
        await negocioVincular(nNeg);
      }
      // Se SUMA a la lista; tienda_propietario (principal) no se toca
      await setDoc(
        doc(db, "Trabajadores_Usuarios_Drivers", "users", "users", uid),
        { mis_negocios: { [n.id_negocio]: datos } },
        { merge: true },
      );
      // El menú "Cambiar de negocio" del panel se actualiza al instante
      window.parent.postMessage({ tipo: "MIS_NEGOCIOS_ACTUALIZAR" }, window.location.origin);

      setMsg("ajNegMsg", `✅ "${datos.nombre || "Negocio"}" quedó vinculado. Ya aparece en Cambiar de negocio.`, "info");
      $("ajNegEncontrado").classList.add("hidden");
      $("ajNegocioForm").classList.remove("hidden"); // por si quiere agregar otro
      $("ajNegListo").classList.remove("hidden");
      $("ajNegAbrir").onclick = () =>
        window.parent.postMessage({ tipo: "CAMBIAR_NEGOCIO", negocio: datos }, window.location.origin);
      $("ajNegId").value = "";
    } catch (err) {
      console.error("Vincular negocio:", err);
      setMsg("ajNegMsg", "No se pudo vincular. Intenta de nuevo.", "error");
    } finally {
      btn.disabled = false;
    }
  });

  // Escribir otro ID vuelve al formulario
  $("ajNegId").addEventListener("input", () => {
    if (!$("ajNegListo").classList.contains("hidden")) resetVista();
  });
}

let pwa = { instalable: false, ios: false, instalada: false };
function pintarInstall() {
  const b = document.getElementById("installBtn");
  if (!b) return;
  b.classList.toggle("hidden", !!pwa.instalada);
}
window.addEventListener("message", (e) => {
  if (e.origin !== window.location.origin || e.data?.tipo !== "PWA_ESTADO")
    return;
  pwa = e.data;
  pintarInstall();
});
window.parent.postMessage({ tipo: "PEDIR_PWA_ESTADO" }, window.location.origin);

on("installBtn", () => {
  if (pwa.instalable) {
    window.parent.postMessage({ tipo: "INSTALAR_APP" }, window.location.origin);
  } else if (pwa.ios) {
    showToast("Toca Compartir ⬆️ y luego «Añadir a pantalla de inicio».");
  } else {
    showToast(
      "Este navegador aún no permite instalar. Abre el menú ⋮ → Instalar app.",
    );
  }
});

// ══════════════════════════════════════════
//  Buscador de apartados
//  Solo muestra lo que el plan Y el rol permiten
// ══════════════════════════════════════════
const BUSQUEDA = [
  {
    key: "perfil",
    btn: "perfil",
    label: "Perfil",
    grupo: "Mi negocio",
    desc: "Logo, descripción, horario, redes, fotos, colores, ubicación",
    kw: "imagen tienda foto logo descripcion horario redes sociales instagram facebook tiktok fotos categorias colores web diseno dias especiales feriados ubicacion direccion mapa metodos pago yape plin efectivo editar tienda",
  },
  {
    key: "comprobantes",
    btn: "comprobantes",
    label: "Comprobante",
    grupo: "Mi negocio",
    desc: "Diseña tu comprobante de pago",
    kw: "comprobante boleta factura ticket recibo diseno editar formato imprimir ruc sunat",
  },
  {
    key: "trabajadores",
    btn: "trabajadores",
    label: "Mis trabajadores",
    grupo: "Mi negocio",
    desc: "Gestiona a tu equipo",
    kw: "trabajadores empleados personal equipo staff cocineros mozos",
  },
  {
    key: "legal",
    btn: "legal",
    label: "Legal",
    grupo: "Mi negocio",
    desc: "Libro de reclamaciones, términos, políticas y seguimiento de reclamos",
    kw: "legal libro reclamaciones reclamos quejas terminos condiciones politica privacidad seguimiento cookies",
  },

  {
    key: "pedidos",
    btn: "pedidos",
    label: "Pedidos en vivo",
    grupo: "Operación",
    desc: "Registra una venta y mira los pedidos en tiempo real",
    kw: "pedidos vivo en vivo registrar venta vender nueva venta caja cocina delivery ordenes atender tiempo real",
  },
  {
    key: "productos",
    btn: "productos",
    label: "Productos",
    grupo: "Operación",
    desc: "Stock, nombres, fotos, variantes, agregar o agotar productos",
    kw: "productos stock inventario nombre foto imagen agregar nuevo variantes variante agotar agotado carta menu precio adicionales catalogo",
  },
  {
    key: "historial",
    btn: "historial",
    label: "Historial de ventas",
    grupo: "Operación",
    desc: "Métricas de ventas, mejores pedidos e historial",
    kw: "historial ventas metricas estadisticas reportes mejores pedidos mas vendidos ingresos ganancias vendido grafico",
  },
  {
    key: "historialgasto",
    btn: "historialgasto",
    label: "Historial de gastos",
    grupo: "Operación",
    desc: "Revisa todos tus gastos",
    kw: "historial gastos gasto egresos salidas compras caja pagos",
  },
  {
    key: "avisoinsumo",
    btn: "avisoinsumo",
    label: "Aviso de insumos",
    grupo: "Operación",
    desc: "Lo que tu equipo avisa que falta",
    kw: "aviso insumos insumo falta faltante faltan reponer compras almacen avisos alertas",
  },

  {
    key: "usuarios",
    btn: "usuarios",
    label: "Mis usuarios",
    grupo: "Clientes",
    desc: "Clientes registrados y configuración de su registro/login",
    kw: "usuarios clientes registrados registro login ingreso datos dni telefono correo base clientes",
  },
  {
    key: "fidelizacion",
    btn: "fidelizacion",
    label: "Cupones y Puntos",
    grupo: "Clientes",
    desc: "Crea cupones, puntos y mira tus clientes más fieles",
    kw: "cupones cupon descuento puntos fidelizacion fidelidad clientes fieles frecuentes mas compraron premios canje promociones",
  },
  {
    key: "publicidad",
    btn: "publicidad",
    label: "Publicidad/Ofertas",
    grupo: "Clientes",
    desc: "Publica ofertas, banners y campañas",
    kw: "publicidad ofertas oferta publicar banner anuncio promocion campana redes perfil popup publicaciones",
  },
  {
    key: "mispublicaciones",
    btn: "mispublicaciones",
    label: "Reseñas",
    grupo: "Clientes",
    desc: "Mira las reseñas de tus clientes",
    kw: "resenas reseña opiniones comentarios estrellas calificaciones review valoraciones publicaciones",
  },
  {
    key: "qr",
    btn: "qr",
    label: "Mi QR",
    grupo: "Clientes",
    desc: "QR de tu perfil, libro de reclamaciones y carrito",
    kw: "qr codigo perfil libro reclamaciones carrito mi web enlace link compartir imprimir",
  },
  {
    key: "formularios",
    btn: "formularios",
    label: "Formularios",
    grupo: "Clientes",
    desc: "Formularios para tus clientes",
    kw: "formularios formulario encuesta registro fichas",
  },

  {
    key: "roles",
    btn: "__admin__",
    label: "Gestionar roles",
    grupo: "Admin",
    admin: true,
    desc: "Crea roles y asigna permisos a tu equipo",
    kw: "roles rol permisos trabajadores asignar acceso administrador contrasena usuarios equipo cuentas",
  },
  {
    key: "ajustes",
    btn: "__ajustes__",
    label: "Ajustes",
    grupo: "Admin",
    admin: true,
    desc: "Tu plan completo, créditos y vencimiento",
    kw: "ajustes plan planes creditos vence vencimiento suscripcion dominio configuracion apartados disponibles",
  },
];

const normBusq = (s) =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

function busquedaVisible(item, sesion) {
  if (!sesion) return false;
  if (item.admin) return !!sesion.esAdmin;
  // Mientras carga el plan solo se mira el rol (igual que los botones)
  return SERVICIOS === null
    ? rolPermite(item.key, sesion)
    : seccionVisible(item.key, sesion);
}

function buscarSecciones(texto) {
  const tokens = normBusq(texto).split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  const sesion = getSession();
  return BUSQUEDA.filter((i) => busquedaVisible(i, sesion))
    .map((i) => {
      const label = normBusq(i.label);
      const kw = " " + normBusq(i.kw);
      const hay = label + kw + " " + normBusq(i.desc);
      let score = 0;
      for (const t of tokens) {
        if (!hay.includes(t)) return null; // todas las palabras deben coincidir
        score += label.startsWith(t)
          ? 5
          : label.includes(t)
            ? 4
            : kw.includes(" " + t)
              ? 3
              : 1;
      }
      return { i, score };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.i);
}

let busqIdx = -1;
function renderBusqueda() {
  const input = document.getElementById("buscadorInput");
  const box = document.getElementById("buscadorRes");
  const clear = document.getElementById("buscadorClear");
  if (!input || !box) return;

  const texto = input.value;
  clear?.classList.toggle("hidden", !texto);
  if (!texto.trim()) {
    box.classList.add("hidden");
    box.innerHTML = "";
    busqIdx = -1;
    return;
  }

  const res = buscarSecciones(texto);
  box.classList.remove("hidden");
  busqIdx = res.length ? 0 : -1;

  if (!res.length) {
    box.innerHTML = `<p class="search-empty">No encontramos ese apartado en tu panel.<br>Prueba con otra palabra, por ejemplo «stock», «cupones» o «horario».</p>`;
    return;
  }

  box.innerHTML = res
    .map((i, n) => {
      const ico =
        document.querySelector(`.action-btn[data-perm="${i.btn}"] .icon`)
          ?.innerHTML || "📂";
      return `<button type="button" class="search-item${n === 0 ? " active" : ""}" role="option" data-go="${esc(i.key)}">
        <span class="search-ico">${ico}</span>
        <span class="search-txt">
          <span class="search-name">${esc(i.label)}</span>
          <span class="search-desc">${esc(i.desc)}</span>
        </span>
        <span class="search-grp">${esc(i.grupo)}</span>
      </button>`;
    })
    .join("");
}

function limpiarBusqueda(enfocar) {
  const input = document.getElementById("buscadorInput");
  if (!input) return;
  input.value = "";
  renderBusqueda();
  if (enfocar) input.focus();
}

function irDesdeBusqueda(key) {
  limpiarBusqueda(false);
  navigateTo(key);
}

(function initBuscador() {
  const input = document.getElementById("buscadorInput");
  const box = document.getElementById("buscadorRes");
  if (!input || !box) return;

  input.addEventListener("input", renderBusqueda);
  document
    .getElementById("buscadorClear")
    ?.addEventListener("click", () => limpiarBusqueda(true));

  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-go]");
    if (b) irDesdeBusqueda(b.dataset.go);
  });

  input.addEventListener("keydown", (e) => {
    const items = [...box.querySelectorAll(".search-item")];
    if (e.key === "Escape") {
      limpiarBusqueda(false);
      return;
    }
    if (!items.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      busqIdx =
        (busqIdx + (e.key === "ArrowDown" ? 1 : -1) + items.length) %
        items.length;
      items.forEach((el, n) => el.classList.toggle("active", n === busqIdx));
      items[busqIdx].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      const el = items[busqIdx] || items[0];
      if (el) irDesdeBusqueda(el.dataset.go);
    }
  });
})();

// ══════════════════════════════════════════
//  Botón "atrás" en el inicio
//  Web: pregunta si cerrar sesión · App instalada: no interfiere
// ══════════════════════════════════════════
let guardaPendiente = false;

function ponerGuarda() {
  if (history.state?.inicioGuard) return;
  history.pushState({ inicioGuard: true }, "");
}

function armarGuardaAtras() {
  if (ES_PWA) return; // app: atrás se comporta normal (cierra la app)
  if (history.state?.inicioGuard || guardaPendiente) return;

  // Si el usuario ya tocó la pantalla, se puede poner ya
  if (navigator.userActivation?.hasBeenActive) {
    ponerGuarda();
    return;
  }
  // Si no, esperar al primer toque (Chrome ignora las guardas sin gesto)
  guardaPendiente = true;
  const evs = ["pointerdown", "touchstart", "keydown"];
  const poner = () => {
    evs.forEach((ev) => window.removeEventListener(ev, poner, true));
    guardaPendiente = false;
    if (!oculto("view-panel")) ponerGuarda();
  };
  evs.forEach((ev) =>
    window.addEventListener(ev, poner, { capture: true, passive: true }),
  );
}

window.addEventListener("popstate", (e) => {
  if (ES_PWA) return;
  if (e.state?.inicioGuard) return; // volvimos a la guarda (cerró Roles/Ajustes/modal)
  if (oculto("view-panel")) return; // solo cuando está en el inicio

  const dlg = document.getElementById("dlgLogout");
  if (dlg.classList.contains("hidden")) abrirDialogoLogout();
  else dlg.classList.add("hidden"); // segundo "atrás" = cancelar
  ponerGuarda(); // vuelve a armar la guarda
});
// ══════════════════════════════════════════
//  Contadores en accesos directos (Legal e Insumos)
// ══════════════════════════════════════════
const contadores = { legal: 0, avisoinsumo: 0, pedidos: 0 };

function pintarBadges() {
  Object.entries(contadores).forEach(([perm, n]) => {
    document
      .querySelectorAll(`.action-btn[data-perm="${perm}"]`)
      .forEach((btn) => {
        let b = btn.querySelector(".btn-badge");
        if (n > 0) {
          if (!b) {
            b = document.createElement("span");
            b.className = "btn-badge";
            btn.appendChild(b);
          }
          b.textContent = n > 99 ? "99+" : String(n);
        } else {
          b?.remove();
        }
      });
  });
}

window.addEventListener("message", (e) => {
  if (e.origin !== window.location.origin) return;
  if (e.data?.tipo === "RECLAMOS_PENDIENTES") {
    contadores.legal = Number(e.data.cantidad) || 0;
    pintarBadges();
  }
  if (e.data?.tipo === "INSUMOS_NUEVOS") {
    contadores.avisoinsumo = Number(e.data.cantidad) || 0;
    pintarBadges();
  }
});
window.parent.postMessage(
  { tipo: "PEDIR_RECLAMOS_PENDIENTES" },
  window.location.origin,
);
// ── Init ──
boot();
