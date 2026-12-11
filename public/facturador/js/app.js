import { auth, $, esc, state, llamar, toast, mensajeError, conCarga, WHATSAPP_SOPORTE, waUrl } from "./core.js";
import { onAuthStateChanged, signOut, signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, sendPasswordResetEmail }
  from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { inicio, emitir, comprobantes, detalle, diseno } from "./v_cliente.js";
import { catalogo } from "./catalogo.js";
import { admin } from "./v_admin.js";

const RUTAS = { inicio, emitir, catalogo, comprobantes, comprobante: detalle, diseno, admin };

/* ═══════ Portada pública: planes + «Acceder a mi cuenta» ═══════ */
const PLANES = [
  { k: "basico", nombre: "Básico", precio: 30, limite: 100, para: "Para empezar a facturar" },
  { k: "normal", nombre: "Normal", precio: 40, limite: 300, para: "Para negocios con venta diaria", dest: true },
  { k: "plus", nombre: "Plus", precio: 60, limite: 1000, para: "Para mucho movimiento" },
];
const wa = (txt) => `https://wa.me/${WHATSAPP_SOPORTE}?text=${encodeURIComponent(txt)}`;
const LOGO = `<img class="logo" src="/facturador/img/logo-96.webp" alt="Geinz" width="34" height="34">`;
const TEMA_SVG = `<svg class="sol" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><svg class="luna" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>`;

function ocultarApp() { $("#top").hidden = true; $("#tabs").hidden = true; }

function pantallaPlanes() {
  ocultarApp();
  $("#vista").innerHTML = `<div class="land">
    <div class="land-top"><span class="marca">${LOGO}<b>Facturador</b></span>
      <a class="btn ghost sm land-soporte" target="_blank" rel="noopener" href="${wa("Hola, necesito soporte con el GNZ Facturador")}">Soporte</a>
      <button class="ghost sm icono" id="ptTema" type="button" aria-label="Cambiar tema">${TEMA_SVG}</button>
      <a class="btn cta" href="#/acceder" id="ptAcceder">Acceder a mi cuenta</a></div>
    <section class="hero"><div class="hero-tx"><span class="etq">Facturación electrónica SUNAT</span>
      <h1>Boletas y facturas en <em>segundos</em>, desde tu celular.</h1>
      <p>Emite comprobantes válidos ante SUNAT, mándalos por WhatsApp y lleva tus ventas al día. Guardas tus productos o servicios una vez y facturas con dos toques.</p>
      <div class="acciones"><a class="btn" href="#/acceder">Acceder a mi cuenta</a><a class="btn sec" target="_blank" rel="noopener" href="${wa("Hola, quiero contratar el GNZ Facturador")}">Quiero contratar</a></div></div>
      <div class="hero-vis" aria-hidden="true"><div class="muestra"><div class="m-cab"><span class="pill ok">Aceptado</span><small>Ejemplo</small></div>
        <b class="m-num">B001-00000012</b><div class="m-lin"><span>2 × Pollo a la brasa (1/2)</span><span>S/ 64.00</span></div><div class="m-lin"><span>1 × Chicha 1 L</span><span>S/ 8.00</span></div>
        <div class="m-tot"><span>Total</span><b>S/ 72.00</b></div><div class="m-btn">Enviar por WhatsApp</div></div>
        <div class="muestra m2"><small>Tu catálogo</small><div class="m-chips"><i>Pollería</i><i>Bebidas</i><i>Abarrotes</i></div></div></div></section>
    <section class="pasos-land" aria-label="Cómo funciona">
      <div class="card"><span class="n">1</span><b>Guarda tu catálogo</b><small>Tus productos o servicios, con opciones y precios, listos para tocar.</small></div>
      <div class="card"><span class="n">2</span><b>Emite en dos toques</b><small>Eliges lo que vendiste, el cliente y listo: boleta o factura a SUNAT.</small></div>
      <div class="card"><span class="n">3</span><b>Envía por WhatsApp</b><small>El PDF llega al cliente al instante. Tú ves tus ventas del mes.</small></div></section>
    <section><div class="sec-tit"><h2>Elige tu plan</h2><p class="sub">Precio por mes. Si te pasas del límite, no se corta: te avisamos para que subas de plan.</p></div>
      <div class="planes" style="margin-top:18px">${PLANES.map((p) => `<article class="plan ${p.dest ? "dest" : ""}">${p.dest ? `<span class="etq">Más elegido</span>` : ""}
        <h3>${p.nombre} · ${p.para}</h3><div class="precio">S/ ${p.precio}<small>/ mes</small></div>
        <ul><li><b>${p.limite} comprobantes</b> al mes</li><li>Boletas, facturas y notas de crédito</li><li>Catálogo con variantes y precios</li><li>PDF por WhatsApp, ticket o A4</li><li>Panel de ventas y descarga en Excel</li></ul>
        <a class="btn ${p.dest ? "" : "sec"}" target="_blank" rel="noopener" href="${wa(`Hola, quiero el plan ${p.nombre} (S/ ${p.precio}) del GNZ Facturador`)}">Contratar ${p.nombre}</a></article>`).join("")}</div></section>
    <section class="card land-cuenta"><div><h2 style="margin:0">¿Ya tienes cuenta?</h2><p>Entra con tu correo y contraseña, o con Google.</p></div><a class="btn" href="#/acceder">Acceder a mi cuenta</a></section>
    <p class="land-nota">Nosotros configuramos tu certificado digital y tu usuario SOL secundario. Nunca te pedimos tu clave SOL principal.<br>Geinz Facturador · geinztech.com</p></div>`;
  $("#ptTema").onclick = () => $("#btnTema").click();
}

/* ═══════ Acceder: correo + contraseña o Google ═══════ */
function textoErrorAuth(e) {
  const c = String(e?.code || e?.message || "");
  if (/invalid-credential|wrong-password|user-not-found|invalid-email|invalid-login/.test(c)) return "Correo o contraseña incorrectos";
  if (/too-many-requests/.test(c)) return "Demasiados intentos. Espera unos minutos o restablece tu contraseña";
  if (/network-request-failed/.test(c)) return "Sin conexión. Revisa tu internet e inténtalo de nuevo";
  if (/user-disabled/.test(c)) return "Esta cuenta está desactivada. Escríbenos por WhatsApp";
  if (/account-exists-with-different-credential/.test(c)) return "Ese correo ya tiene otra forma de acceso. Entra con tu contraseña";
  if (/unauthorized-domain/.test(c)) return "Este dominio no está autorizado para entrar con Google";
  return mensajeError(e);
}
const CANCELADO = /popup-closed-by-user|cancelled-popup-request|user-cancelled/;

function pantallaLogin() {
  ocultarApp();
  $("#vista").innerHTML = `<div class="land-top"><span class="marca">${LOGO}<b>Facturador</b></span>
      <a class="btn ghost sm volver-planes" href="#/"><svg class="ico" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>Ver planes</a></div>
    <div class="login card"><img class="logo" src="/facturador/img/logo-192.webp" alt="Geinz" width="60" height="60"><h1>Acceder a mi cuenta</h1>
    <p class="sub">Entra para emitir boletas y facturas electrónicas.</p>
    <label class="f" for="lg_mail">Correo</label>
    <input id="lg_mail" type="email" placeholder="tucorreo@gmail.com" autocomplete="username" inputmode="email" autocapitalize="none">
    <label class="f" for="lg_pass">Contraseña</label>
    <div class="pass"><input id="lg_pass" type="text" placeholder="Tu contraseña" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false">
    <button id="lg_ojo" type="button" aria-label="Ocultar contraseña" aria-pressed="true">👁</button></div>
    <button id="lg_ok" class="full" type="button">Entrar</button>
    <div class="o">o</div>
    <button id="lg_g" class="sec full" type="button">Entrar con Google</button>
    <button id="lg_rec" class="ghost sm" type="button">Olvidé mi contraseña</button></div>
    <p class="login-pie">¿Aún no tienes cuenta? <a target="_blank" rel="noopener" href="${wa("Hola, quiero contratar el GNZ Facturador")}">Escríbenos por WhatsApp</a></p>`;
  const ir = (p) => p.catch((e) => { if (!CANCELADO.test(String(e?.code))) toast(textoErrorAuth(e), true); });
  $("#lg_ok").onclick = () => {
    const mail = $("#lg_mail").value.trim(), pass = $("#lg_pass").value;
    if (!mail || !pass) return toast("Escribe tu correo y tu contraseña", true);
    conCarga($("#lg_ok"), "Entrando…", () => ir(signInWithEmailAndPassword(auth, mail, pass)));
  };
  // La contraseña se ve mientras la escribes; el ojo la oculta (y vuelve a mostrar)
  $("#lg_ojo").onclick = () => {
    const i = $("#lg_pass"), ver = i.type === "password";
    i.type = ver ? "text" : "password";
    $("#lg_ojo").setAttribute("aria-label", ver ? "Ocultar contraseña" : "Mostrar contraseña");
    $("#lg_ojo").setAttribute("aria-pressed", String(ver));
    i.focus();
  };
  // Enter en la contraseña = Entrar. Ojo: no devolver `false` desde el manejador, porque cancela cada tecla y no deja escribir.
  $("#lg_pass").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); $("#lg_ok").click(); } });
  $("#lg_g").onclick = () => conCarga($("#lg_g"), "Abriendo Google…", async () => {
    const prov = new GoogleAuthProvider();
    prov.setCustomParameters({ prompt: "select_account" });
    try { await signInWithPopup(auth, prov); }
    catch (e) {
      // Celulares o navegadores que bloquean la ventana emergente: se entra yendo a Google y volviendo
      if (/popup-blocked|operation-not-supported|web-storage-unsupported/.test(String(e?.code))) { await signInWithRedirect(auth, prov); return; }
      if (!CANCELADO.test(String(e?.code))) toast(textoErrorAuth(e), true);
    }
  });
  $("#lg_rec").onclick = () => {
    const m = $("#lg_mail").value.trim();
    if (!m) return toast("Escribe tu correo arriba", true);
    conCarga($("#lg_rec"), "Enviando…", () => ir(sendPasswordResetEmail(auth, m).then(() => toast("Te enviamos un correo para cambiar la contraseña"))));
  };
}

// Botones de soporte (cabecera y flotante): el mensaje lleva el negocio si ya entraste
function enlacesSoporte() {
  const t = "Hola, necesito soporte con el GNZ Facturador" + (state.user && state.tiendaId && !state.demo ? ` (${state.tiendaId})` : "");
  for (const id of ["#btnSoporte", "#waFlot"]) $(id).href = waUrl(t);
}
// El botón flotante se esconde al bajar y vuelve al subir, para no tapar el contenido
let yAnt = 0;
addEventListener("scroll", () => {
  const y = scrollY, baja = y > yAnt + 6 && y > 120;
  if (baja || y < yAnt - 6) $("#waFlot").classList.toggle("oculto", baja);
  yAnt = y;
}, { passive: true });

function pantallaPublica() {
  enlacesSoporte();
  if (location.hash === "#/acceder") pantallaLogin(); else pantallaPlanes();
  scrollTo(0, 0);
}

/* ═══════ Aplicación (con sesión) ═══════ */
let turno = 0;
async function router() {
  if (!state.user) return;
  enlacesSoporte();
  const [, ruta = "inicio", param] = (location.hash || "#/inicio").split("/");
  const nombre = RUTAS[ruta] ? ruta : "inicio";
  document.querySelectorAll("#tabs a").forEach((a) => a.classList.toggle("on", a.dataset.r === (nombre === "comprobante" ? "comprobantes" : nombre)));
  const vista = $("#vista"), mio = ++turno;
  vista.innerHTML = `<p class="cargando">Cargando…</p>`;
  // Cada pantalla se arma aparte; si mientras carga ya te fuiste a otra, la vieja no pisa a la nueva
  const pantalla = document.createElement("div");
  pantalla.className = "pantalla r-" + nombre;
  try {
    await RUTAS[nombre](pantalla, decodeURIComponent(param || ""));
    if (mio === turno) vista.replaceChildren(pantalla);
  } catch (e) {
    if (mio === turno) vista.innerHTML = `<div class="aviso mal">${esc(mensajeError(e))}</div>`;
  }
}

function pintarSelector() {
  const sel = $("#selTienda");
  sel.hidden = state.tiendas.length < 1;
  sel.innerHTML = state.tiendas.map((x) => `<option value="${esc(x.tiendaId)}">${esc(x.razon_social || x.tiendaId)}</option>`).join("");
  sel.value = state.tiendaId;
}

async function cargarTiendas() {
  const [t, a] = await Promise.all([llamar("misTiendasFacturacion"), llamar("soyAdminFacturacion").catch(() => ({ esAdmin: false }))]);
  state.tiendas = t.tiendas; state.esAdmin = a.esAdmin;
  if (!state.tiendas.some((x) => x.tiendaId === state.tiendaId)) state.tiendaId = state.tiendas[0]?.tiendaId || "";
  if (!state.demo) localStorage.setItem("fac_tienda", state.tiendaId);
  pintarSelector();
  $("#tabAdmin").hidden = !state.esAdmin;
}

/* ═══════ Modo demo (solo administrador) ═══════ */
function barraDemo(ver) {
  document.body.classList.toggle("demo", ver);
  let b = $("#demoBar");
  if (!ver) { b?.remove(); document.documentElement.style.removeProperty("--demo-h"); return; }
  if (!b) {
    b = document.createElement("div"); b.id = "demoBar"; b.setAttribute("role", "status");
    b.innerHTML = `<b>Modo demo</b><span>Simulado · sin valor tributario</span><button type="button" id="demoSalir">Salir</button>`;
    document.body.prepend(b);
    $("#demoSalir").onclick = () => salirDemo();
  }
  document.documentElement.style.setProperty("--demo-h", b.offsetHeight + "px");
}
addEventListener("resize", () => { const b = $("#demoBar"); if (b) document.documentElement.style.setProperty("--demo-h", b.offsetHeight + "px"); });

async function entrarDemo() {
  if (!state.esAdmin) return toast("El modo demo es solo para el administrador", true);
  if (!state.demo) sessionStorage.setItem("fac_tienda_real", state.tiendaId || "");
  state.demo = true; sessionStorage.setItem("fac_demo", "1");
  state.estado = null; state.tiendaId = "demo";
  await cargarTiendas();
  barraDemo(true);
  if (location.hash === "#/emitir") router(); else location.hash = "#/emitir";
  toast("Modo demo activado");
}
async function salirDemo() {
  state.demo = false; sessionStorage.removeItem("fac_demo");
  state.estado = null; state.tiendaId = sessionStorage.getItem("fac_tienda_real") || localStorage.getItem("fac_tienda") || "";
  sessionStorage.removeItem("fac_tienda_real");
  barraDemo(false);
  try { await cargarTiendas(); } catch (e) { toast(mensajeError(e), true); }
  if (location.hash === "#/inicio") router(); else location.hash = "#/inicio";
  toast("Saliste del modo demo");
}
addEventListener("fac:demo", (e) => (e.detail === "salir" ? salirDemo() : entrarDemo()));

/* ═══════ Arranque ═══════ */
$("#selTienda").onchange = (e) => { state.tiendaId = e.target.value; if (!state.demo) localStorage.setItem("fac_tienda", state.tiendaId); state.estado = null; router(); };
$("#btnSalir").onclick = () => { sessionStorage.removeItem("fac_demo"); state.demo = false; barraDemo(false); signOut(auth); };
addEventListener("hashchange", () => (state.user ? router() : pantallaPublica()));
getRedirectResult(auth).catch((e) => { if (!CANCELADO.test(String(e?.code))) { location.hash = "#/acceder"; setTimeout(() => toast(textoErrorAuth(e), true), 400); } });

onAuthStateChanged(auth, async (u) => {
  const demoPedido = state.demo;
  state.user = u;
  if (!u) { state.demo = false; state.esAdmin = false; state.tiendas = []; state.estado = null; barraDemo(false); return pantallaPublica(); }
  $("#vista").innerHTML = `<p class="cargando">Cargando…</p>`;
  // El demo solo vale si quien entra es administrador de verdad
  state.demo = false;
  try { await cargarTiendas(); } catch (e) { toast(mensajeError(e), true); }
  if (demoPedido && state.esAdmin) { state.demo = true; state.tiendaId = "demo"; try { await cargarTiendas(); } catch {} barraDemo(true); }
  else sessionStorage.removeItem("fac_demo");
  $("#top").hidden = false; $("#tabs").hidden = false;
  if (!location.hash || location.hash === "#/" || location.hash === "#/acceder") location.hash = "#/inicio"; else router();
});
