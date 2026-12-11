// /carta/login: entrada al panel de la carta. Con sesión, pasa directo al panel.
// Las cuentas las crea Geinz (desde /carta/control); aquí no hay registro.
import * as D from "./datos.js";
import { $, aviso, vibrar, aplicarColor } from "./nucleo.js";
import { waGeinz } from "./planes.js";

const raiz = $("#raiz");
aplicarColor("#00c389");
const MARCA = `<a class="geinz" href="${D.ruta()}" style="text-decoration:none;color:inherit"><img class="geinz-icono" src="/carta/img/geinz-96.webp" alt="" width="34" height="34" /><span>Geinz<small>Carta digital</small></span></a>`;

function errorAuth(e) {
  const c = String(e?.code || e?.message || "");
  if (/invalid-credential|wrong-password|user-not-found|invalid-email|invalid-login/.test(c)) return "Correo o contraseña incorrectos.";
  if (c.includes("too-many-requests")) return "Demasiados intentos. Espera un momento.";
  if (c.includes("network")) return "Sin conexión. Revisa tu internet.";
  return "Algo salió mal. Inténtalo de nuevo.";
}

function pintarLogin() {
  raiz.removeAttribute("aria-busy");
  raiz.innerHTML = `
    <main class="acceso"><form class="acceso-tarjeta entra-vista" id="form-acceso" novalidate>
      ${MARCA}
      <h1 class="titulo-xl">Hola de nuevo</h1>
      <p class="acceso-sub">Entra para editar tu carta.</p>
      <label class="campo"><span>Correo</span><input class="entrada" type="email" name="email" autocomplete="username" inputmode="email" autocapitalize="none" required /></label>
      <label class="campo"><span>Contraseña</span><input class="entrada" type="password" name="pass" autocomplete="current-password" minlength="6" required /></label>
      <p class="error-form" id="error-acceso" role="alert"></p>
      <button class="boton boton-ancho" type="submit">Entrar</button>
      <div class="acceso-pie">
        <a class="enlace" href="${waGeinz("Hola Geinz, quiero mi carta digital")}" target="_blank" rel="noopener" style="text-decoration:none">¿Aún no tienes cuenta?</a>
        <button type="button" class="enlace" id="olvide">Olvidé mi contraseña</button>
      </div>
      <div class="separador">o</div>
      <button type="button" class="boton boton-sec boton-ancho" id="google">Entrar con Google</button>
      <a class="boton boton-sec boton-ancho" href="${D.ruta("admin")}?demo" style="text-decoration:none">Probar el panel sin cuenta</a>
      <a class="enlace" href="${D.ruta()}" style="justify-self:center;text-decoration:none">Ver planes</a>
    </form></main>`;
  const f = $("#form-acceso"), err = $("#error-acceso");
  $("#olvide").onclick = async () => {
    const email = f.email.value.trim();
    if (!email) { err.textContent = "Escribe tu correo y vuelve a tocar «Olvidé mi contraseña»."; f.email.focus(); return; }
    try { await D.recuperarClave(email); aviso("Te enviamos un correo para cambiarla"); } catch (e) { err.textContent = errorAuth(e); }
  };
  $("#google").onclick = async () => {
    err.textContent = "";
    try { await D.entrarConGoogle(); }
    catch (x) { if (!/popup-closed-by-user|cancelled-popup-request|user-cancelled/.test(String(x?.code))) err.textContent = errorAuth(x); }
  };
  f.onsubmit = async (e) => {
    e.preventDefault(); err.textContent = "";
    const email = f.email.value.trim(), pass = f.pass.value;
    if (!email || !pass) { err.textContent = "Escribe tu correo y tu contraseña."; return; }
    const b = f.querySelector("[type=submit]"); b.disabled = true; b.textContent = "Entrando…";
    try { await D.iniciarSesion(email, pass); } // al entrar, alCambiarSesion lleva al panel
    catch (x) { err.textContent = errorAuth(x); b.disabled = false; b.textContent = "Entrar"; vibrar([10, 40, 10]); }
  };
}

// El demo vive aparte: si alguien llega aquí desde el demo, se limpia para entrar con su cuenta real.
sessionStorage.removeItem("geinz_carta_modo");
if (D.MODO_DEMO) location.replace(D.ruta("login"));
else D.alCambiarSesion((u) => (u ? location.replace(D.ruta("admin")) : pintarLogin())).catch(() => pintarLogin());
