import { auth, $, esc, state, llamar, toast, mensajeError } from "./core.js";
import { onAuthStateChanged, signOut, signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, sendPasswordResetEmail }
  from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { inicio, emitir, comprobantes, detalle, diseno } from "./v_cliente.js";
import { admin } from "./v_admin.js";

const RUTAS = { inicio, emitir, comprobantes, comprobante: detalle, diseno, admin };

function pantallaLogin() {
  $("#top").hidden = true; $("#tabs").hidden = true;
  $("#vista").innerHTML = `<div class="login card"><span class="logo">GNZ</span><h1>Facturador</h1>
    <p class="sub">Boletas y facturas SUNAT desde tu celular.</p>
    <input id="lg_mail" type="email" placeholder="Correo" autocomplete="username">
    <div style="position:relative"><input id="lg_pass" type="password" placeholder="Contraseña" autocomplete="current-password" style="padding-right:48px">
    <button id="lg_ojo" type="button" aria-label="Mostrar contraseña" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:0;font-size:20px;line-height:1;padding:8px;cursor:pointer;width:auto;color:inherit">👁</button></div>
    <button id="lg_ok" class="full" type="button">Entrar</button>
    <button id="lg_g" class="sec full" type="button">Entrar con Google</button>
    <button id="lg_rec" class="ghost sm" type="button">Olvidé mi contraseña</button></div>`;
  const ir = (p) => p.catch((e) => toast(mensajeError(e).includes("auth/") ? "Correo o contraseña incorrectos" : mensajeError(e), true));
  $("#lg_ok").onclick = () => ir(signInWithEmailAndPassword(auth, $("#lg_mail").value.trim(), $("#lg_pass").value));
  $("#lg_ojo").onclick = () => { const i = $("#lg_pass"), ver = i.type === "password"; i.type = ver ? "text" : "password"; $("#lg_ojo").textContent = ver ? "🙈" : "👁"; $("#lg_ojo").setAttribute("aria-label", ver ? "Ocultar contraseña" : "Mostrar contraseña"); i.focus(); };
  $("#lg_pass").onkeydown = (e) => e.key === "Enter" && $("#lg_ok").click();
  $("#lg_g").onclick = () => ir(signInWithPopup(auth, new GoogleAuthProvider()));
  $("#lg_rec").onclick = () => {
    const m = $("#lg_mail").value.trim();
    if (!m) return toast("Escribe tu correo arriba", true);
    ir(sendPasswordResetEmail(auth, m).then(() => toast("Te enviamos un correo para cambiar la contraseña")));
  };
}

async function router() {
  if (!state.user) return;
  const [, ruta = "inicio", param] = (location.hash || "#/inicio").split("/");
  const nombre = RUTAS[ruta] ? ruta : "inicio";
  document.querySelectorAll("#tabs a").forEach((a) => a.classList.toggle("on", a.dataset.r === (nombre === "comprobante" ? "comprobantes" : nombre)));
  const vista = $("#vista");
  vista.innerHTML = `<p class="cargando">Cargando…</p>`;
  try { await RUTAS[nombre](vista, decodeURIComponent(param || "")); }
  catch (e) { vista.innerHTML = `<div class="aviso mal">${esc(mensajeError(e))}</div>`; }
}

async function cargarTiendas() {
  const [t, a] = await Promise.all([llamar("misTiendasFacturacion"), llamar("soyAdminFacturacion").catch(() => ({ esAdmin: false }))]);
  state.tiendas = t.tiendas; state.esAdmin = a.esAdmin;
  if (!state.tiendas.some((x) => x.tiendaId === state.tiendaId)) state.tiendaId = state.tiendas[0]?.tiendaId || "";
  localStorage.setItem("fac_tienda", state.tiendaId);
  const sel = $("#selTienda");
  sel.hidden = state.tiendas.length < 1;
  sel.innerHTML = state.tiendas.map((x) => `<option value="${esc(x.tiendaId)}">${esc(x.razon_social || x.tiendaId)}</option>`).join("");
  sel.value = state.tiendaId;
  $("#tabAdmin").hidden = !state.esAdmin;
}

$("#selTienda").onchange = (e) => { state.tiendaId = e.target.value; localStorage.setItem("fac_tienda", state.tiendaId); router(); };
$("#btnSalir").onclick = () => signOut(auth);
addEventListener("hashchange", router);

onAuthStateChanged(auth, async (u) => {
  state.user = u;
  if (!u) return pantallaLogin();
  $("#vista").innerHTML = `<p class="cargando">Cargando…</p>`;
  try { await cargarTiendas(); } catch (e) { toast(mensajeError(e), true); }
  $("#top").hidden = false; $("#tabs").hidden = false;
  if (!location.hash) location.hash = "#/inicio"; else router();
});
