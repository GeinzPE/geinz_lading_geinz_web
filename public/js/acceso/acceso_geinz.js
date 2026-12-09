/* =========================================================
   GEINZ — acceso_geinz.js
   Puerta de entrada para /produccion y /mozo: ANTES de pedir alias, usuario y
   contraseña del negocio, la persona debe tener sesión real de Firebase
   (Google, Facebook, GitHub o correo), igual que en /logindata/login.
   Réplica de login.js: mismos proveedores, mismas validaciones y las mismas
   Cloud Functions (getSession, registerEmailUser, completeSocialProfile).
   Uso:  const { user } = await exigirSesion({ titulo: "Producción" });
========================================================= */
import {
  getAuth, GoogleAuthProvider, FacebookAuthProvider, GithubAuthProvider,
  signInWithPopup, signInWithRedirect, getRedirectResult, getAdditionalUserInfo,
  onAuthStateChanged, signInWithEmailAndPassword, sendPasswordResetEmail, signOut,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js";
import { app } from "/js/db/db.js";

const auth = getAuth(app);
const functions = getFunctions(app, "southamerica-east1");
const call = (name) => async (data) => (await httpsCallable(functions, name)(data || {})).data;
const api = {
  checkEmail: call("checkEmail"),
  registerEmailUser: call("registerEmailUser"),
  completeSocialProfile: call("completeSocialProfile"),
  getSession: call("getSession"),
};

const NOMBRE_PROV = { google: "Google", facebook: "Facebook", github: "GitHub" };
const PROVIDERS = { google: new GoogleAuthProvider(), facebook: new FacebookAuthProvider(), github: new GithubAuthProvider() };
PROVIDERS.google.setCustomParameters({ prompt: "select_account" }); // siempre deja elegir la cuenta
PROVIDERS.facebook.addScope("email");
PROVIDERS.github.addScope("user:email");

const esWebviewEmbebido = () => /FBAN|FBAV|Instagram|Line\//i.test(navigator.userAgent || "");
const esMobile = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
const slugify = (t) =>
  String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ───────── Ubicación (departamento → provincia → distrito) ───────── */
const UBIGEO_BASE = "https://cdn.jsdelivr.net/gh/joseluisq/ubigeos-peru/json";
let ubigeoPromise = null;
function crearLookup(data) {
  const valores = Array.isArray(data) ? data : Object.values(data || {});
  if (!Array.isArray(data) && valores.length && Array.isArray(valores[0])) return (id) => data[id] || data[String(id)] || [];
  return (id) => valores.filter((i) => String(i.id_padre_ubigeo) === String(id));
}
function cargarUbigeo() {
  ubigeoPromise ??= Promise.all(
    ["departamentos", "provincias", "distritos"].map((n) => fetch(`${UBIGEO_BASE}/${n}.json`).then((r) => r.json())),
  ).then(([dep, prov, dist]) => {
    const norm = (arr) => arr.slice().sort((a, b) => a.nombre_ubigeo.localeCompare(b.nombre_ubigeo)).map((x) => ({ id: x.id_ubigeo, nombre: x.nombre_ubigeo }));
    const provDe = crearLookup(prov), distDe = crearLookup(dist);
    return {
      departamentos: () => norm(Array.isArray(dep) ? dep : Object.values(dep)),
      provincias: (id) => norm(provDe(id)),
      distritos: (id) => norm(distDe(id)),
    };
  });
  return ubigeoPromise;
}
async function detectarUbicacion(texto) {
  const t = ` ${slugify(texto).replace(/-/g, " ")} `;
  if (!t.trim()) return null;
  const U = await cargarUbigeo();
  const tiene = (n) => { const s = slugify(n).replace(/-/g, " "); return s.length >= 4 && t.includes(` ${s} `); };
  let mejor = null;
  for (const d of U.departamentos()) for (const p of U.provincias(d.id)) {
    for (const di of U.distritos(p.id)) if (tiene(di.nombre) && (!mejor || di.nombre.length > mejor.len)) mejor = { departamento: slugify(d.nombre), provincia: slugify(p.nombre), distrito: slugify(di.nombre), len: di.nombre.length };
    if (!mejor && tiene(p.nombre)) mejor = { departamento: slugify(d.nombre), provincia: slugify(p.nombre), len: 0 };
  }
  return mejor;
}

/* ───────── Estilos de la puerta ───────── */
export function cargarCss() {
  if (document.getElementById("agCss")) return;
  const l = document.createElement("link");
  l.id = "agCss"; l.rel = "stylesheet"; l.href = "/style/acceso_geinz.css?v=3";
  document.head.appendChild(l);
}

const ICONOS = {
  google: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.5 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.8V6.5H1.4a12 12 0 0 0 0 11z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.5l4 3.1C6.3 6.9 8.9 4.8 12 4.8z"/></svg>',
  facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#1877F2" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z"/></svg>',
  github: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>',
  mark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8"/></svg>',
};

/* ───────── Diálogo elegante (reemplaza confirm/alert nativos) ─────────
   dialogoGeinz({ titulo, texto, botones:[{ t, valor, tipo:"primary|danger|soft" }] }) → valor elegido (o null) */
export function dialogoGeinz({ titulo, texto = "", botones = [{ t: "Aceptar", valor: true, tipo: "primary" }] }) {
  cargarCss();
  return new Promise((resolver) => {
    const previo = document.activeElement;
    const d = document.createElement("div");
    d.className = "agd";
    d.innerHTML = `<div class="agd-box" role="alertdialog" aria-modal="true" aria-labelledby="agdT" aria-describedby="agdP">
      <h2 id="agdT">${esc(titulo)}</h2><p id="agdP">${texto}</p>
      <div class="agd-btns">${botones.map((b, i) => `<button type="button" class="ag-btn ${b.tipo === "danger" ? "agd-danger" : b.tipo === "soft" ? "ag-soc" : "ag-primary"}" data-i="${i}">${esc(b.t)}</button>`).join("")}</div></div>`;
    document.body.appendChild(d);
    const cerrar = (v) => {
      document.removeEventListener("keydown", onKey, true);
      d.classList.add("out");
      setTimeout(() => d.remove(), 250);
      previo?.isConnected && previo.focus?.({ preventScroll: true });
      resolver(v);
    };
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); cerrar(null); } };
    document.addEventListener("keydown", onKey, true);
    d.addEventListener("click", (e) => {
      if (e.target === d) return cerrar(null);
      const b = e.target.closest("[data-i]");
      if (b) cerrar(botones[Number(b.dataset.i)].valor);
    });
    requestAnimationFrame(() => d.classList.add("on"));
    d.querySelector("[data-i]:last-child")?.focus({ preventScroll: true });
  });
}

/* ───────── API pública ───────── */
let puertaActiva = null;

export function usuarioGeinz() {
  const u = auth.currentUser;
  return u && !u.isAnonymous ? u : null;
}
export async function cerrarSesionGeinz() {
  await signOut(auth);
  location.reload();
}

/** Bloquea la página hasta tener una sesión real de Firebase con perfil Geinz. */
export function exigirSesion({ titulo = "Geinz", subtitulo = "Primero inicia sesión con tu cuenta Geinz." } = {}) {
  if (puertaActiva) return puertaActiva;
  puertaActiva = new Promise((resolver) => montar({ titulo, subtitulo }, resolver));
  return puertaActiva;
}

function montar({ titulo, subtitulo }, resolver) {
  cargarCss();
  const root = document.createElement("div");
  root.className = "ag";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "Iniciar sesión en Geinz");
  root.innerHTML = `
  <div class="ag-wrap">
    <div class="ag-load" id="agLoad"><div class="ag-spin"></div><p id="agLoadT">Verificando tu sesión…</p></div>

    <section class="ag-card" id="agCuenta" hidden>
      <div class="ag-mark"><img src="/img/icons/apple-touch-icon.png" alt="Geinz" width="64" height="64" decoding="async"></div>
      <h1>${esc(titulo)}</h1>
      <p class="ag-sub">Ya tienes una sesión de Geinz iniciada en este dispositivo. ¿Es la cuenta correcta?</p>
      <div class="ag-acc"><span class="ag-av" id="agAv"></span><span class="ag-acct"><b id="agAccN"></b><small id="agAccE"></small><small id="agAccP"></small></span></div>
      <button type="button" class="ag-btn ag-primary" id="agCont">Continuar</button>
      <button type="button" class="ag-btn ag-soc" id="agOtra" style="margin-top:8px">Usar otra cuenta</button>
    </section>

    <section class="ag-card" id="agLogin" hidden>
      <div class="ag-mark"><img src="/img/icons/apple-touch-icon.png" alt="Geinz" width="64" height="64" decoding="async"></div>
      <h1>${esc(titulo)}</h1>
      <p class="ag-sub">${esc(subtitulo)}</p>
      <div class="ag-social">
        <button type="button" class="ag-btn ag-soc" data-p="google">${ICONOS.google}<span>Continuar con Google</span></button>
        <button type="button" class="ag-btn ag-soc" data-p="facebook">${ICONOS.facebook}<span>Continuar con Facebook</span></button>
        <button type="button" class="ag-btn ag-soc" data-p="github">${ICONOS.github}<span>Continuar con GitHub</span></button>
      </div>
      <div class="ag-or"><span>o con tu correo</span></div>
      <form id="agLf" novalidate>
        <label class="ag-lb" for="agEmail">Correo</label>
        <input id="agEmail" type="email" inputmode="email" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="tucorreo@gmail.com">
        <p class="ag-err" id="agEmailE"></p>
        <label class="ag-lb" for="agPass">Contraseña</label>
        <input id="agPass" type="password" autocomplete="current-password" placeholder="Tu contraseña">
        <p class="ag-err" id="agPassE"></p>
        <button class="ag-btn ag-primary" id="agDo" type="submit">Ingresar</button>
      </form>
      <div class="ag-links">
        <button type="button" class="ag-link" id="agForgot">¿Olvidaste tu contraseña?</button>
        <button type="button" class="ag-link" id="agToReg">Crear cuenta gratis</button>
      </div>
    </section>

    <section class="ag-card" id="agReg" hidden>
      <button type="button" class="ag-back" id="agBack" aria-label="Volver">‹ Volver</button>
      <h1 id="agRegT">Crear cuenta</h1>
      <p class="ag-sub" id="agRegS">Completa tus datos para entrar a Geinz.</p>
      <form id="agRf" novalidate>
        <label class="ag-lb" for="agNombre">Nombre completo</label>
        <input id="agNombre" autocomplete="name" placeholder="Ej: Juan Pérez" maxlength="80">
        <p class="ag-err" id="errNombre"></p>

        <label class="ag-lb" for="agTel">Teléfono</label>
        <input id="agTel" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="987 654 321" maxlength="15">
        <p class="ag-err" id="errTelefono"></p>

        <span class="ag-lb">Género</span>
        <div class="ag-radios" role="radiogroup">
          <label><input type="radio" name="agG" value="Masculino"><span>Masculino</span></label>
          <label><input type="radio" name="agG" value="Femenino"><span>Femenino</span></label>
          <label><input type="radio" name="agG" value="Otro"><span>Otro</span></label>
        </div>
        <p class="ag-err" id="errGenero"></p>

        <label class="ag-lb" for="agDep">Departamento</label>
        <select id="agDep"><option value="">Cargando…</option></select>
        <label class="ag-lb" for="agProv">Provincia</label>
        <select id="agProv" disabled><option value="">Elige departamento</option></select>
        <label class="ag-lb" for="agDist">Distrito</label>
        <select id="agDist" disabled><option value="">Elige provincia</option></select>
        <p class="ag-err" id="errDistrito"></p>

        <label class="ag-lb" for="agCorreo">Correo electrónico</label>
        <input id="agCorreo" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" placeholder="tucorreo@gmail.com">
        <p class="ag-err" id="errCorreo"></p>

        <div id="agPassRow">
          <label class="ag-lb" for="agPass1">Contraseña</label>
          <input id="agPass1" type="password" autocomplete="new-password" placeholder="Mín. 8 caracteres" maxlength="100">
          <p class="ag-err" id="errPass"></p>
        </div>

        <label class="ag-terms"><input type="checkbox" id="agTerms">
          <span>Acepto los <a href="/seguridad_geinz/terminos_y_condiciones.html" target="_blank" rel="noopener">Términos de servicio</a> y la <a href="/seguridad_geinz/politicas_devoluciones.html" target="_blank" rel="noopener">Política de privacidad</a></span></label>
        <p class="ag-err" id="errTerminos"></p>
        <button class="ag-btn ag-primary" id="agRegBtn" type="submit">Crear cuenta</button>
      </form>
    </section>
    <div class="ag-toast" id="agToast" role="status" aria-live="polite"></div>
  </div>`;
  document.body.appendChild(root);
  const $ = (id) => root.querySelector("#" + id);
  document.documentElement.style.overflow = "hidden";

  let modoSocial = false, usuarioSocial = null, ocupado = false, terminado = false, redirigiendo = false;
  const sel = { dep: "", prov: "", dist: "" };

  /* ── pequeñas utilidades de la puerta ── */
  let tt;
  const aviso = (m, mal) => { const t = $("agToast"); t.textContent = m; t.classList.toggle("mal", !!mal); t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 4200); };
  const setErr = (id, m) => { const e = root.querySelector("#" + id); if (e) { e.textContent = m || ""; e.classList.toggle("on", !!m); } };
  const vista = (cual, texto) => {
    $("agLoad").hidden = cual !== "load";
    $("agCuenta").hidden = cual !== "cuenta";
    $("agLogin").hidden = cual !== "login";
    $("agReg").hidden = cual !== "reg";
    if (texto) $("agLoadT").textContent = texto;
    root.scrollTop = 0;
  };
  const vib = (p) => { try { navigator.vibrate?.(p); } catch {} };
  const sacude = (el) => { el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); vib([30, 40, 30]); };
  const bloquear = (on) => { ocupado = on; root.querySelectorAll("button").forEach((b) => { if (!b.dataset.keep) b.disabled = on; }); };

  function terminar(user) {
    if (terminado) return;
    terminado = true;
    try { localStorage.setItem("ag_ok_" + user.uid, String(Date.now())); } catch {}
    document.documentElement.style.overflow = "";
    root.classList.add("out");
    setTimeout(() => root.remove(), 400);
    resolver({ user });
    // Si cierran la sesión en otra pestaña, esta página deja de ser válida
    onAuthStateChanged(auth, (u) => { if (!u) location.reload(); });
  }

  /* ── sesión: ¿ya tiene perfil Geinz? ── */
  let procesandoUid = null; // evita procesar dos veces la misma sesión (login manual + detección automática)
  async function procesar(user, extra = null) {
    if (!user || user.isAnonymous) return vista("login");
    if (procesandoUid === user.uid) return;
    procesandoUid = user.uid;
    vista("load", "Cargando tu perfil…");
    let ses;
    try { ses = await api.getSession(); }
    catch (e) {
      console.error("getSession:", e);
      procesandoUid = null;
      vista("login"); aviso("No se pudo cargar tu perfil. Intenta de nuevo.", true); return;
    }
    if (ses?.existe) return terminar(user);
    abrirRegistro(user, extra);
  }

  /* ── login social ── */
  async function loginSocial(tipo) {
    if (ocupado) return;
    if (tipo === "google" && esWebviewEmbebido()) return aviso("Abre este enlace en Chrome o Safari para continuar con Google.", true);
    // Si ya hay una sesión real abierta (p. ej. iniciada en el dashboard u otra pestaña), se usa esa
    // en vez de pedir otro login con Google/Facebook/GitHub.
    const ya = usuarioGeinz();
    if (ya) { bloquear(true); try { await procesar(ya); } finally { bloquear(false); } return; }
    const prov = PROVIDERS[tipo];
    bloquear(true);
    try {
      if (esMobile()) {
        redirigiendo = true;
        vista("load", `Conectando con ${NOMBRE_PROV[tipo]}…`);
        await signInWithRedirect(auth, prov);
        return;
      }
      const r = await signInWithPopup(auth, prov);
      await procesar(r.user, getAdditionalUserInfo(r)?.profile);
    } catch (err) {
      console.error(err);
      redirigiendo = false;
      vista("login");
      const c = err?.code;
      if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") return;
      if (c === "auth/account-exists-with-different-credential") return aviso("Ese correo ya tiene una cuenta con otro método. Inicia sesión con ese método.", true);
      if (c === "auth/popup-blocked") return aviso("Tu navegador bloqueó la ventana. Permite los popups e intenta de nuevo.", true);
      if (c === "auth/network-request-failed") return aviso("Sin conexión. Revisa tu internet e intenta de nuevo.", true);
      aviso(`Error al iniciar sesión con ${NOMBRE_PROV[tipo]}.`, true);
    } finally { bloquear(false); }
  }
  root.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => loginSocial(b.dataset.p)));

  /* ── login con correo ── */
  async function explicarFallo(correo) {
    try {
      const { existe, tipo } = await api.checkEmail({ correo });
      if (!existe) setErr("agEmailE", "Este correo no está registrado. Puedes crear una cuenta gratis.");
      else if (tipo !== "email") setErr("agEmailE", `Esta cuenta fue creada con ${NOMBRE_PROV[tipo] || tipo}. Usa "Continuar con ${NOMBRE_PROV[tipo] || tipo}".`);
      else setErr("agPassE", "Contraseña incorrecta. Inténtalo de nuevo.");
    } catch { setErr("agPassE", "Correo o contraseña incorrectos."); }
  }
  $("agLf").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (ocupado) return;
    setErr("agEmailE", ""); setErr("agPassE", "");
    const correo = $("agEmail").value.trim().toLowerCase(), pass = $("agPass").value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return setErr("agEmailE", "Ingresa un correo válido.");
    if (!pass) return setErr("agPassE", "Ingresa tu contraseña.");
    const b = $("agDo"); bloquear(true); b.textContent = "Ingresando…";
    try {
      const { user } = await signInWithEmailAndPassword(auth, correo, pass);
      await procesar(user);
    } catch (err) {
      console.error("login email:", err);
      const c = err?.code || "";
      if (["auth/wrong-password", "auth/invalid-credential", "auth/user-not-found"].includes(c)) await explicarFallo(correo);
      else if (c === "auth/too-many-requests") setErr("agPassE", "Demasiados intentos. Espera unos minutos.");
      else if (c === "auth/user-disabled") setErr("agPassE", "Esta cuenta fue suspendida.");
      else setErr("agPassE", "Error inesperado. Intenta de nuevo.");
      sacude($("agLogin"));
    } finally { bloquear(false); b.textContent = "Ingresar"; }
  });
  $("agForgot").addEventListener("click", async () => {
    setErr("agEmailE", "");
    const correo = $("agEmail").value.trim().toLowerCase();
    if (!correo) { setErr("agEmailE", "Ingresa tu correo para recuperar la contraseña."); return $("agEmail").focus(); }
    if (!/^[^\s@]+@gmail\.com$/.test(correo)) return setErr("agEmailE", "Ingresa un correo @gmail.com válido.");
    const si = await dialogoGeinz({ titulo: "Recuperar contraseña", texto: `Te enviaremos un correo de recuperación a <b>${esc(correo)}</b>.`,
      botones: [{ t: "Cancelar", valor: false, tipo: "soft" }, { t: "Enviar correo", valor: true, tipo: "primary" }] });
    if (!si) return;
    try { await sendPasswordResetEmail(auth, correo); aviso(`Correo enviado a ${correo}. Revisa también la carpeta de spam.`); }
    catch (err) {
      aviso({ "auth/user-not-found": "No existe una cuenta con ese correo.", "auth/too-many-requests": "Demasiados intentos. Espera unos minutos.", "auth/invalid-email": "Correo inválido." }[err?.code] || "Error al enviar. Intenta de nuevo.", true);
    }
  });

  /* ── registro / completar perfil ── */
  async function iniciarSelectores() {
    const dep = $("agDep"), prov = $("agProv"), dist = $("agDist");
    if (dep._listo) return; dep._listo = true;
    const op = (lista, ph) => `<option value="">${ph}</option>` + lista.map((x) => `<option value="${esc(x.id)}">${esc(x.nombre)}</option>`).join("");
    try { const U = await cargarUbigeo(); dep.innerHTML = op(U.departamentos(), "Selecciona"); }
    catch { dep.innerHTML = '<option value="">Error al cargar</option>'; dep._listo = false; return; }
    dep.onchange = async () => {
      const U = await cargarUbigeo();
      Object.assign(sel, { dep: slugify(dep.selectedOptions[0]?.textContent), prov: "", dist: "" });
      prov.innerHTML = op(dep.value ? U.provincias(dep.value) : [], "Selecciona"); prov.disabled = !dep.value;
      dist.innerHTML = '<option value="">Elige provincia</option>'; dist.disabled = true;
    };
    prov.onchange = async () => {
      const U = await cargarUbigeo();
      Object.assign(sel, { prov: slugify(prov.selectedOptions[0]?.textContent), dist: "" });
      dist.innerHTML = op(prov.value ? U.distritos(prov.value) : [], "Selecciona"); dist.disabled = !prov.value;
    };
    dist.onchange = () => { sel.dist = slugify(dist.selectedOptions[0]?.textContent); };
  }
  async function prefillUbicacion(u) {
    const esperar = (fn) => new Promise((r) => { const i = setInterval(() => fn() && (clearInterval(i), r()), 80); setTimeout(() => (clearInterval(i), r()), 4000); });
    const elegir = async (id, nombre, sig) => {
      const s = $(id); const o = [...s.options].find((x) => x.value && slugify(x.textContent) === nombre); if (!o) return;
      s.value = o.value; s.dispatchEvent(new Event("change"));
      if (sig) await esperar(() => !$(sig).disabled && $(sig).options.length > 1);
    };
    await elegir("agDep", u.departamento, "agProv"); await elegir("agProv", u.provincia, "agDist"); await elegir("agDist", u.distrito);
  }
  async function abrirRegistro(user = null, extra = null) {
    modoSocial = !!user; usuarioSocial = user;
    vista("reg");
    $("agRegT").textContent = modoSocial ? "Completa tu perfil" : "Crear cuenta";
    $("agRegS").textContent = modoSocial ? "Falta poco para entrar a Geinz." : "Completa tus datos para entrar a Geinz.";
    $("agPassRow").hidden = modoSocial;
    $("agBack").hidden = modoSocial;
    iniciarSelectores();
    if (!modoSocial) return;
    const pd = user.providerData?.[0] || {};
    const gh = extra?.login || user.reloadUserInfo?.screenName || "";
    $("agNombre").value = (extra?.given_name || extra?.first_name
      ? `${extra.given_name || extra.first_name} ${extra.family_name || extra.last_name || ""}`
      : user.displayName || pd.displayName || extra?.name || gh || "").trim();
    const mail = user.email || pd.email || extra?.email || "";
    $("agCorreo").value = mail; $("agCorreo").readOnly = !!mail;
    const tel = (user.phoneNumber || pd.phoneNumber || "").replace(/\D/g, "");
    if (tel) $("agTel").value = tel.replace(/^51/, "").slice(-9);
    const g = String(extra?.gender || "").toLowerCase();
    const gv = g === "male" ? "Masculino" : g === "female" ? "Femenino" : "";
    if (gv) { const r = root.querySelector(`input[name="agG"][value="${gv}"]`); if (r) r.checked = true; }
    const tu = typeof extra?.location === "string" ? extra.location : extra?.location?.name || "";
    if (tu) { try { const u = await detectarUbicacion(tu); if (u) await prefillUbicacion(u); } catch (e) { console.warn("ubicación:", e); } }
  }
  $("agToReg").addEventListener("click", () => abrirRegistro());
  $("agBack").addEventListener("click", () => vista("login"));
  $("agCorreo").addEventListener("input", () => {
    const v = $("agCorreo").value.trim().toLowerCase(); setErr("errCorreo", "");
    if (modoSocial || !v) return;
    if (v.includes("@") && !v.endsWith("@gmail.com")) setErr("errCorreo", "Solo se permiten correos @gmail.com.");
  });

  const CAMPO = { nombre: "errNombre", telefono: "errTelefono", genero: "errGenero", distrito: "errDistrito", correo: "errCorreo", password: "errPass" };
  $("agRf").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (ocupado) return;
    const nombre = $("agNombre").value.trim().replace(/\s+/g, " ");
    const telefono = $("agTel").value.replace(/\D/g, "");
    const genero = root.querySelector('input[name="agG"]:checked')?.value || "";
    const { dep, prov, dist } = sel;
    const correo = $("agCorreo").value.trim().toLowerCase();
    const password = modoSocial ? "" : $("agPass1").value;
    Object.values(CAMPO).concat("errTerminos").forEach((id) => setErr(id, ""));
    let ok = true;
    const fallo = (id, m) => { setErr(id, m); ok = false; };
    if (nombre.length < 2) fallo("errNombre", "Ingresa tu nombre.");
    if (!/^\d{7,15}$/.test(telefono)) fallo("errTelefono", "Número inválido.");
    if (!genero) fallo("errGenero", "Selecciona tu género.");
    if (!dep || !prov || !dist) fallo("errDistrito", "Selecciona departamento, provincia y distrito.");
    if (!correo) fallo("errCorreo", "Ingresa tu correo.");
    else if (modoSocial ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) : !/^[^\s@]+@gmail\.com$/.test(correo)) fallo("errCorreo", modoSocial ? "Correo inválido." : "Solo se permiten correos @gmail.com.");
    if (!modoSocial && password.length < 8) fallo("errPass", "La contraseña debe tener al menos 8 caracteres.");
    if (!$("agTerms").checked) fallo("errTerminos", "Debes aceptar los términos para continuar.");
    if (!ok) { sacude($("agReg")); return; }

    const b = $("agRegBtn"); bloquear(true); b.textContent = "Creando cuenta…";
    try {
      let user;
      if (modoSocial) {
        if (!usuarioSocial) { aviso("No se encontró tu sesión. Vuelve a iniciar sesión.", true); return vista("login"); }
        user = usuarioSocial;
        await api.completeSocialProfile({ nombre, telefono, genero, dep, prov, dist, correo });
      } else {
        await api.registerEmailUser({ nombre, telefono, genero, dep, prov, dist, correo, password });
        user = (await signInWithEmailAndPassword(auth, correo, password)).user;
      }
      aviso("¡Cuenta creada! Bienvenido a Geinz");
      terminar(user);
    } catch (err) {
      console.error("registro:", err);
      const campo = err?.details?.campo;
      if (err?.code === "functions/invalid-argument" && CAMPO[campo]) setErr(CAMPO[campo], err.message);
      else aviso("Error al crear la cuenta. Intenta de nuevo.", true);
      sacude($("agReg"));
    } finally { bloquear(false); b.textContent = "Crear cuenta"; }
  });

  /* ── confirmar cuenta existente ── */
  const PROV_TXT = { "google.com": "Google", "facebook.com": "Facebook", "github.com": "GitHub", password: "Correo y contraseña" };
  function mostrarCuenta(user) {
    const pd = user.providerData?.[0] || {};
    const nombre = user.displayName || pd.displayName || (user.email || "").split("@")[0] || "Tu cuenta";
    $("agAccN").textContent = nombre;
    $("agAccE").textContent = user.email || pd.email || "";
    $("agAccP").textContent = "Con " + (PROV_TXT[pd.providerId] || "tu cuenta");
    const foto = user.photoURL || pd.photoURL || "";
    const av = $("agAv");
    av.textContent = (nombre[0] || "?").toUpperCase();
    if (/^https:\/\//.test(foto)) { const im = new Image(); im.alt = ""; im.referrerPolicy = "no-referrer"; im.onload = () => av.replaceChildren(im); im.src = foto; }
    $("agCont").textContent = "Continuar como " + nombre.split(" ")[0];
    $("agCont").onclick = async () => { bloquear(true); try { await procesar(user); } finally { bloquear(false); } };
    $("agOtra").onclick = async () => {
      bloquear(true);
      try { localStorage.removeItem("ag_ok_" + user.uid); await signOut(auth); } catch (e) { console.error(e); }
      bloquear(false);
      vista("login");
      aviso("Sesión cerrada. Inicia sesión con la cuenta que quieras usar.");
    };
    vista("cuenta");
  }

  /* ── arranque: redirect móvil / sesión existente ── */
  const redirectPromise = getRedirectResult(auth).catch((err) => {
    console.error("redirect:", err);
    aviso(err?.code === "auth/account-exists-with-different-credential" ? "Ese correo ya tiene una cuenta con otro método. Inicia sesión con ese método." : "Error al iniciar sesión.", true);
    return null;
  });
  // Se escucha TODO el tiempo que la puerta está abierta (no solo al cargar): si en otra pestaña
  // (dashboard, otro panel) se inicia sesión con Google/Facebook/GitHub/correo, esta puerta lo
  // detecta y entra sola. La sesión que ya existe se mantiene: no se vuelve a pedir login.
  let primero = true;
  onAuthStateChanged(auth, async (user) => {
    if (terminado) return;
    const esPrimero = primero; primero = false;
    const red = esPrimero ? await redirectPromise : null;
    if (!user || user.isAnonymous) {
      procesandoUid = null;
      if (esPrimero || !ocupado) vista("login");
      return;
    }
    if (!esPrimero && ocupado) return; // login manual en curso: lo procesa su propio flujo
    return procesar(user, red ? getAdditionalUserInfo(red)?.profile : null);
  });
  // Móvil: volvió atrás desde Google/Facebook/GitHub sin terminar
  addEventListener("pageshow", (e) => { if (e.persisted && redirigiendo && !terminado) { redirigiendo = false; bloquear(false); vista("login"); } });
}
