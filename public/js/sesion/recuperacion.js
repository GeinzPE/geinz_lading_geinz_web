/* =========================================================
   GEINZ — recuperacion.js
   PIN o patrón de recuperación para cada rol (Mozo / Producción).
   · Se configura en Ajustes y se guarda (con hash) dentro del rol: recuperacion { tipo, hash }
   · Sirve para: entrar con el usuario aunque se olvide la contraseña, y para abrir
     la sesión en OTRO celular cuando el anterior se perdió.
   · "Olvidé mi cuenta" abre el WhatsApp de soporte con los datos ya escritos.
========================================================= */
import { cargarCss, dialogoGeinz } from "/js/acceso/acceso_geinz.js";

export const WHATSAPP_SOPORTE = "51958120920";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export async function hashSecreto(roleId, secreto) {
  const b = new TextEncoder().encode(`geinz-rec:${roleId}:${secreto}`);
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export function abrirWhatsAppRecuperacion({ alias = "", usuario = "", negocio = "" } = {}) {
  const t = `Hola Geinz, olvidé mi cuenta y necesito recuperarla.\n` +
    (negocio ? `Negocio: ${negocio}\n` : "") + (alias ? `Alias: ${alias}\n` : "") + (usuario ? `Usuario: ${usuario}\n` : "") +
    `Te escribo para que verifiques mis datos.`;
  window.open(`https://wa.me/${WHATSAPP_SOPORTE}?text=${encodeURIComponent(t)}`, "_blank", "noopener");
}

/* ───────── Bloqueo por intentos (en este dispositivo) ───────── */
const LK = "gz_rec_lock";
function estadoBloqueo() { try { return JSON.parse(localStorage.getItem(LK) || "{}"); } catch { return {}; } }
export function segundosBloqueo() { const l = estadoBloqueo(); return l.until > Date.now() ? Math.ceil((l.until - Date.now()) / 1000) : 0; }
function falloIntento() { const l = estadoBloqueo(); l.n = (l.n || 0) + 1; if (l.n >= 5) l.until = Date.now() + Math.min(9e5, 3e4 * 2 ** (l.n - 5)); try { localStorage.setItem(LK, JSON.stringify(l)); } catch {} }
function okIntento() { try { localStorage.removeItem(LK); } catch {} }

/* ───────── Pantalla de PIN / patrón ───────── */
const PUNTOS = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [50 + (i % 3) * 100, 50 + Math.floor(i / 3) * 100]);

/** Pide un PIN (4–6 dígitos) o un patrón (mín. 4 puntos). Devuelve el secreto como texto, o null si cancela. */
export function pedirSecreto({ tipo = "pin", titulo = "Verifica que eres tú", texto = "", olvide = null, error = "" } = {}) {
  cargarCss();
  return new Promise((resolver) => {
    const previo = document.activeElement;
    const d = document.createElement("div");
    d.className = "agd";
    d.innerHTML = `<div class="agd-box" role="dialog" aria-modal="true" aria-labelledby="agpT">
      <h2 id="agpT">${esc(titulo)}</h2><p>${texto}</p>
      <div class="agp-body" id="agpB"></div>
      <p class="agp-msg" id="agpM" role="alert">${esc(error)}</p>
      <div class="agd-btns">
        ${olvide ? `<button type="button" class="ag-link agp-olv" id="agpO">${tipo === "pin" ? "Olvidé mi PIN" : "Olvidé mi patrón"} / mi cuenta</button>` : ""}
        <button type="button" class="ag-btn ag-soc" id="agpC">Cancelar</button>
      </div></div>`;
    document.body.appendChild(d);
    const $ = (id) => d.querySelector("#" + id), msg = (t) => { $("agpM").textContent = t || ""; };
    const cerrar = (v) => { document.removeEventListener("keydown", onKey, true); d.classList.add("out"); setTimeout(() => d.remove(), 250); previo?.isConnected && previo.focus?.({ preventScroll: true }); resolver(v); };
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); cerrar(null); } };
    document.addEventListener("keydown", onKey, true);
    $("agpC").onclick = () => cerrar(null);
    if ($("agpO")) $("agpO").onclick = () => abrirWhatsAppRecuperacion(olvide);
    d.addEventListener("pointerdown", (e) => { if (e.target === d) cerrar(null); });
    requestAnimationFrame(() => d.classList.add("on"));
    const vib = (p) => { try { navigator.vibrate?.(p); } catch {} };

    if (tipo === "pin") {
      let pin = "";
      $("agpB").innerHTML = `<div class="agp-dots" id="agpD">${"<i></i>".repeat(6)}</div>
        <div class="agp-keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" data-k="${n}">${n}</button>`).join("")}
        <button type="button" data-k="del" aria-label="Borrar">⌫</button><button type="button" data-k="0">0</button><button type="button" data-k="ok" class="ok" aria-label="Confirmar">✓</button></div>`;
      const pintar = () => [...$("agpD").children].forEach((el, i) => el.classList.toggle("on", i < pin.length));
      const enviar = () => { if (pin.length < 4) { msg("El PIN tiene entre 4 y 6 dígitos."); vib(30); return; } cerrar(pin); };
      $("agpB").onclick = (e) => { const b = e.target.closest("[data-k]"); if (!b) return; const k = b.dataset.k; msg(""); vib(6);
        if (k === "del") pin = pin.slice(0, -1); else if (k === "ok") return enviar(); else if (pin.length < 6) pin += k; pintar(); };
      const teclado = (e) => { if (!d.isConnected) return document.removeEventListener("keydown", teclado);
        if (/^\d$/.test(e.key) && pin.length < 6) { pin += e.key; msg(""); pintar(); } else if (e.key === "Backspace") { pin = pin.slice(0, -1); pintar(); } else if (e.key === "Enter") enviar(); };
      document.addEventListener("keydown", teclado);
    } else {
      $("agpB").innerHTML = `<svg class="agp-pad" id="agpP" viewBox="0 0 300 300" aria-label="Dibuja tu patrón" role="img">
        <g id="agpL"></g><polyline id="agpPoly" fill="none"/><line id="agpLive" x1="0" y1="0" x2="0" y2="0" opacity="0"/>
        ${PUNTOS.map(([x, y], i) => `<circle class="agp-n" data-i="${i}" cx="${x}" cy="${y}" r="13"/><circle class="agp-h" cx="${x}" cy="${y}" r="26"/>`).join("")}</svg>
        <p class="agp-hint">Une al menos 4 puntos con el dedo o el mouse</p>`;
      const svg = $("agpP"), poly = $("agpPoly"), live = $("agpLive"), nodos = [...svg.querySelectorAll(".agp-n")];
      let ruta = [], activo = false;
      const pos = (e) => { const r = svg.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 300, ((e.clientY - r.top) / r.height) * 300]; };
      const dibujar = () => { poly.setAttribute("points", ruta.map((i) => PUNTOS[i].join(",")).join(" ")); nodos.forEach((n, i) => n.classList.toggle("on", ruta.includes(i))); };
      const tocar = (x, y) => { const i = PUNTOS.findIndex(([px, py]) => Math.hypot(px - x, py - y) < 34); if (i >= 0 && !ruta.includes(i)) { ruta.push(i); vib(8); dibujar(); } };
      svg.addEventListener("pointerdown", (e) => { activo = true; ruta = []; msg(""); live.setAttribute("opacity", "1"); svg.setPointerCapture(e.pointerId); const [x, y] = pos(e); tocar(x, y); dibujar(); });
      svg.addEventListener("pointermove", (e) => { if (!activo) return; const [x, y] = pos(e); tocar(x, y);
        const u = PUNTOS[ruta[ruta.length - 1]]; if (u) { live.setAttribute("x1", u[0]); live.setAttribute("y1", u[1]); live.setAttribute("x2", x); live.setAttribute("y2", y); } });
      const fin = () => { if (!activo) return; activo = false; live.setAttribute("opacity", "0");
        if (ruta.length < 4) { if (ruta.length) { msg("Une al menos 4 puntos."); vib(30); svg.classList.remove("mal"); void svg.getBoundingClientRect(); svg.classList.add("mal"); } ruta = []; dibujar(); return; }
        cerrar(ruta.join("-")); };
      svg.addEventListener("pointerup", fin); svg.addEventListener("pointercancel", fin);
    }
  });
}

/* ───────── Verificar contra lo guardado en el rol ───────── */
/** data = documento del rol (con data.recuperacion). Devuelve true si acierta. Si el rol no tiene recuperación, devuelve null. */
export async function verificarRecuperacion(data, roleId, { titulo = "Verifica que eres tú", texto = "", olvide = null } = {}) {
  const rec = data?.recuperacion;
  if (!rec?.hash) return null;
  let error = "";
  for (;;) {
    const bl = segundosBloqueo();
    if (bl) { await dialogoGeinz({ titulo: "Demasiados intentos", texto: `Espera <b>${bl} s</b> e inténtalo de nuevo, o usa «Olvidé mi cuenta».`, botones: [{ t: "Entendido", valor: true, tipo: "primary" }] }); return false; }
    const s = await pedirSecreto({ tipo: rec.tipo, titulo, olvide, error,
      texto: texto || (rec.tipo === "pin" ? "Escribe tu <b>PIN de recuperación</b>." : "Dibuja tu <b>patrón de recuperación</b>.") });
    if (s === null) return false;
    if ((await hashSecreto(roleId, s)) === rec.hash) { okIntento(); return true; }
    falloIntento(); error = rec.tipo === "pin" ? "PIN incorrecto." : "Patrón incorrecto.";
  }
}

/* ───────── Configurar / quitar (desde Ajustes) ───────── */
/** Devuelve { tipo, hash } o null si cancela. */
export async function crearRecuperacion(roleId) {
  const tipo = await dialogoGeinz({ titulo: "PIN o patrón de recuperación", texto: "Sirve para entrar en otro celular si pierdes el que tenías, o si olvidas tu contraseña. Tú eliges cómo quieres confirmarlo.",
    botones: [{ t: "Cancelar", valor: null, tipo: "soft" }, { t: "Dibujar un patrón", valor: "patron", tipo: "primary" }, { t: "Usar un PIN (4–6 números)", valor: "pin", tipo: "primary" }] });
  if (!tipo) return null;
  const a = await pedirSecreto({ tipo, titulo: tipo === "pin" ? "Crea tu PIN" : "Dibuja tu patrón", texto: tipo === "pin" ? "Elige un PIN de 4 a 6 dígitos." : "Une al menos 4 puntos." });
  if (a === null) return null;
  let b = null, error = "";
  for (;;) {
    b = await pedirSecreto({ tipo, titulo: "Confírmalo", texto: tipo === "pin" ? "Escribe el mismo PIN otra vez." : "Dibuja el mismo patrón otra vez.", error });
    if (b === null) return null;
    if (b === a) break;
    error = "No coincide. Inténtalo de nuevo.";
  }
  return { tipo, hash: await hashSecreto(roleId, a), en: Date.now() };
}
