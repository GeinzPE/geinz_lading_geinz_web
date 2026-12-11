// Solo presentación y sensación de app: tema, transiciones, pantallas de carga, selector de negocio,
// botón atrás, teclado y hojas que se cierran arrastrando. No cambia datos ni llamadas al servidor.
import { esc, state, toast } from "./core.js";

const $ = (s, r = document) => r.querySelector(s);
const vista = $("#vista");
const tactil = matchMedia("(pointer: coarse)").matches;
const reducir = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const escritorio = () => innerWidth >= 900;

/* ═══════ 1. Tema claro / oscuro ═══════ */
const raiz = document.documentElement;
function aplicarTema(t, suave) {
  if (suave && !reducir()) { raiz.classList.add("tema-cambia"); setTimeout(() => raiz.classList.remove("tema-cambia"), 450); }
  raiz.dataset.tema = t;
  const m = $('meta[name="theme-color"]'); if (m) m.content = t === "claro" ? "#f6f4fb" : "#0a0712";
  $("#btnTema")?.setAttribute("aria-label", t === "claro" ? "Cambiar a modo oscuro" : "Cambiar a modo claro");
}
aplicarTema(raiz.dataset.tema === "claro" ? "claro" : "oscuro");
const alternarTema = () => {
  const t = raiz.dataset.tema === "claro" ? "oscuro" : "claro";
  localStorage.setItem("fac_tema", t); aplicarTema(t, true);
};
$("#btnTema")?.addEventListener("click", alternarTema);
// En la pantalla de entrar también se puede cambiar el tema
function temaEnLogin(card) {
  if (card.querySelector(".tema-login")) return;
  const b = document.createElement("button");
  b.type = "button"; b.className = "ghost sm icono tema-login";
  b.setAttribute("aria-label", "Cambiar tema");
  b.innerHTML = $("#btnTema")?.innerHTML || "";
  b.addEventListener("click", alternarTema);
  card.appendChild(b);
}
matchMedia("(prefers-color-scheme: light)").addEventListener("change", (e) => {
  if (!localStorage.getItem("fac_tema")) aplicarTema(e.matches ? "claro" : "oscuro", true);
});

/* ═══════ 2. Pantallas de carga (esqueleto) ═══════ */
const S = (c) => `<span class="sk ${c}"></span>`;
const caja = (x) => `<span class="sk-card">${x}</span>`;
const dos = (a, b = a) => `<span class="sk-dos">${S(a)}${S(b)}</span>`;
const fila = () => `<span class="sk-fila">${S("m")}${S("xs")}${S("s")}${S("pill")}</span>`;
const filas = (n) => `<span class="lista">${Array.from({ length: n }, fila).join("")}</span>`;
const ESQ = {
  inicio: () => S("s") + S("t1") + `<span class="dash">${Array.from({ length: 4 }, () => `<span class="sk-card kpi">${S("xs")}${S("m")}${S("t2")}</span>`).join("")}
    <span class="sk-card span-8">${S("t2")}<span class="sk" style="height:170px;border-radius:10px"></span></span>
    <span class="pila span-4">${caja(S("t2") + S("num") + S("l"))}${caja(S("t2") + S("s"))}</span>
    <span class="sk-card span-8">${S("t2")}${S("l")}${S("l")}${S("l")}</span><span class="pila span-4">${caja(S("t2") + S("l") + S("m"))}</span></span>`,
  emitir: () => S("t1") + caja(S("s") + S("m") + S("pill")) + S("btn") + caja(S("t2") + S("campo")) + caja(S("t2") + S("campo") + dos("campo")),
  comprobantes: () => S("t1") + dos("campo") + filas(5),
  comprobante: () => S("xs") + caja(S("t1") + S("s") + S("l") + S("l") + S("l") + dos("btn")),
  diseno: () => S("t1") + caja(S("alto")) + caja(dos("campo") + dos("campo")),
  admin: () => S("t1") + S("btn") + caja(S("t2") + S("s") + S("m") + dos("campo")) + caja(S("t2") + S("s") + S("m")),
};
function esqueleto(p) {
  if (p.classList.contains("esq") || !vista.contains(p)) return;
  const padre = p.parentElement;
  let html;
  if (padre.id === "lista") html = Array.from({ length: 5 }, fila).join("");
  else if (padre.id === "aCont") html = caja(S("t2") + S("s") + S("m") + dos("campo")) + caja(S("t2") + S("s") + S("m"));
  else if (padre === vista) {
    const ruta = (location.hash || "#/inicio").split("/")[1] || "inicio";
    html = (ESQ[ruta] || ESQ.inicio)();
  } else return;
  p.classList.add("esq");
  p.setAttribute("aria-busy", "true");
  p.innerHTML = `<span class="sr">Cargando…</span>${html}`;
}

/* ═══════ 3. Entrada suave al cambiar de pantalla ═══════ */
let pendiente = true, tEntra;
const armar = () => { pendiente = true; };
addEventListener("hashchange", armar);
$("#selTienda")?.addEventListener("change", armar);
function entrada() {
  if (!pendiente) return;
  const h = vista.children;
  if (h.length === 1 && h[0].classList.contains("cargando")) return;
  pendiente = false;
  vista.classList.remove("entra"); void vista.offsetWidth; vista.classList.add("entra");
  clearTimeout(tEntra); tEntra = setTimeout(() => vista.classList.remove("entra"), 800);
}
new MutationObserver((muts) => {
  for (const m of muts) for (const n of m.addedNodes) {
    if (n.nodeType !== 1) continue;
    if (n.classList.contains("login")) temaEnLogin(n);
    if (n.classList.contains("cargando")) esqueleto(n);
    else n.querySelectorAll?.(".cargando").forEach(esqueleto);
  }
  entrada();
}).observe(vista, { childList: true, subtree: true });

/* ═══════ 4. Capas (hojas, ventanas, visor PDF) con botón atrás ═══════ */
const pila = [];
let ignorar = 0, directo = false;

// Arreglo inicial del historial: atrás desde la primera pantalla no saca de la app de golpe
if (!location.hash) history.replaceState(history.state, "", "#/inicio");
if (!history.state || !(history.state.gzBase || history.state.gzApp || history.state.gzCapa)) {
  history.replaceState({ gzBase: 1 }, "");
  history.pushState({ gzApp: 1 }, "");
} else if (history.state.gzBase) history.pushState({ gzApp: 1 }, "");
else if (history.state.gzCapa) history.replaceState({ gzApp: 1 }, ""); // recargó con una capa abierta

const esCapa = (n) => n.nodeType === 1 && (n.classList.contains("modal") || n.classList.contains("visor") || n.classList.contains("capa"));
const hojaDe = (el) => el.classList.contains("modal") ? el.firstElementChild : el.querySelector(".hoja");

function registrar(el) {
  if (pila.includes(el)) return;
  pila.push(el);
  history.pushState({ gzCapa: 1 }, "");
  document.body.classList.add("bloqueo");
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  const hoja = hojaDe(el);
  if (hoja) arrastre(el, hoja);
}
function quitado(el) {
  const i = pila.indexOf(el); if (i < 0) return;
  pila.splice(i, 1);
  if (!pila.length) document.body.classList.remove("bloqueo");
  if (!el.dataset.sinVolver && history.state?.gzCapa) { ignorar++; history.back(); }
}
function cerrar(el, { desdeHistorial = false, yaAnimado = false } = {}) {
  if (!el || el.dataset.cerrando) return;
  el.dataset.cerrando = "1";
  if (desdeHistorial) el.dataset.sinVolver = "1";
  const fin = () => {
    if (el.classList.contains("capa")) return el.remove();
    const b = el.querySelector(el.classList.contains("modal") ? "[data-n]" : '[data-x="cerrar"]');
    directo = true;
    try { b ? b.click() : el.remove(); } finally { directo = false; }
  };
  if (yaAnimado || reducir()) return fin();
  el.classList.add("sale");
  setTimeout(fin, el.classList.contains("capa") && escritorio() ? 170 : 260);
}

new MutationObserver((muts) => {
  for (const m of muts) {
    m.addedNodes.forEach((n) => esCapa(n) && registrar(n));
    m.removedNodes.forEach((n) => esCapa(n) && quitado(n));
  }
}).observe(document.body, { childList: true });

// "Cancelar" de las ventanas y "Cerrar" del visor: primero la animación de salida
document.addEventListener("click", (e) => {
  if (directo) return;
  const b = e.target.closest?.(".modal [data-n], .visor [data-x='cerrar']");
  if (b) { e.stopPropagation(); e.preventDefault(); cerrar(b.closest(".modal,.visor")); return; }
  // Tocar el fondo oscuro cierra la hoja
  if (e.target.classList?.contains("modal") || e.target.classList?.contains("capa")) cerrar(e.target);
}, true);

let ultimoAtras = 0;
addEventListener("popstate", (e) => {
  if (ignorar > 0) { ignorar--; return; }
  if (pila.length) { cerrar(pila[pila.length - 1], { desdeHistorial: true }); return; }
  if (e.state?.gzCapa) { history.back(); return; } // entrada vieja de una capa ya cerrada
  if (e.state?.gzBase) {
    if (Date.now() - ultimoAtras < 2200) { history.back(); return; }
    ultimoAtras = Date.now();
    history.pushState({ gzApp: 1 }, "");
    toast("Presiona atrás otra vez para salir");
  }
});
addEventListener("keydown", (e) => { if (e.key === "Escape" && pila.length) { e.preventDefault(); cerrar(pila[pila.length - 1]); } });

/* Arrastrar la hoja hacia abajo para cerrarla (sigue al dedo y respeta su velocidad) */
const rubber = (x, d = 300, c = 0.55) => (x * d * c) / (d + c * x);
function arrastre(capa, hoja) {
  let y0 = null, dy = 0, activo = false, hist = [];
  hoja.addEventListener("touchstart", (e) => {
    if (escritorio() || e.touches.length > 1 || e.target.closest("input,select,textarea")) return;
    y0 = e.touches[0].clientY; dy = 0; activo = false; hist = [{ y: y0, t: e.timeStamp }];
  }, { passive: true });
  hoja.addEventListener("touchmove", (e) => {
    if (y0 == null) return;
    const y = e.touches[0].clientY, d = y - y0;
    if (!activo) {
      if (hoja.scrollTop > 0 || d < -6) { y0 = null; return; }
      if (d < 8) return;
      activo = true; capa.classList.add("arrastrando");
    }
    e.preventDefault();
    dy = d;
    hoja.style.transform = `translateY(${dy >= 0 ? dy : -rubber(-dy)}px)`;
    capa.style.backgroundColor = `color-mix(in srgb, var(--velo) ${Math.max(0, 100 - (dy / hoja.offsetHeight) * 100)}%, transparent)`;
    hist.push({ y, t: e.timeStamp }); if (hist.length > 6) hist.shift();
  }, { passive: false });
  const soltar = () => {
    if (y0 == null) return;
    y0 = null;
    if (!activo) return;
    activo = false; capa.classList.remove("arrastrando");
    const a = hist[0], b = hist[hist.length - 1];
    const v = ((b.y - a.y) / Math.max(1, b.t - a.t)) * 1000; // px/s
    const proyectado = dy + (v / 1000) * 0.998 / (1 - 0.998);
    const h = hoja.offsetHeight;
    // Evita que el "toque" final se tome como clic en un botón
    const bloquea = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
    hoja.addEventListener("click", bloquea, { capture: true, once: true });
    setTimeout(() => hoja.removeEventListener("click", bloquea, { capture: true }), 60);
    if (proyectado > h * 0.45) {
      const resto = h - dy, dur = Math.round(Math.min(320, Math.max(150, (resto / Math.max(v, 900)) * 1000)));
      hoja.style.transition = `transform ${dur}ms cubic-bezier(.25,.7,.45,1)`;
      hoja.style.transform = `translateY(${h + 24}px)`;
      capa.style.transition = `background-color ${dur}ms linear`;
      capa.style.backgroundColor = "transparent";
      setTimeout(() => cerrar(capa, { yaAnimado: true }), dur);
    } else {
      hoja.style.transition = "transform .45s cubic-bezier(.2,.9,.25,1)";
      hoja.style.transform = "";
      capa.style.transition = "background-color .3s"; capa.style.backgroundColor = "";
      setTimeout(() => { hoja.style.transition = ""; capa.style.transition = ""; }, 460);
    }
  };
  hoja.addEventListener("touchend", soltar);
  hoja.addEventListener("touchcancel", soltar);
}

/* ═══════ 5. Selector de negocio (en vez del select básico) ═══════ */
const sel = $("#selTienda");
const CHEV = `<svg class="chev" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>`;
const CHECK = `<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
const iniciales = (t) => {
  const limpio = String(t).replace(/\b(S\.?A\.?C?\.?|E\.?I\.?R\.?L\.?|S\.?R\.?L\.?|S\.?A\.?A\.?)(?=\s|$)/gi, " ").trim();
  const p = limpio.split(/\s+/).filter((w) => /[a-z0-9áéíóúñ]/i.test(w));
  return ((p[0]?.[0] || "?") + (p[1]?.[0] || p[0]?.[1] || "")).toUpperCase();
};
const tono = (id) => "c" + ([...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % 5);
const datosDe = (id) => (state.tiendas || []).find((x) => x.tiendaId === id) || {};

let btnN;
if (sel) {
  btnN = document.createElement("button");
  btnN.type = "button"; btnN.className = "negocio"; btnN.hidden = true;
  btnN.setAttribute("aria-haspopup", "listbox"); btnN.setAttribute("aria-expanded", "false");
  sel.after(btnN);
  const pintar = () => {
    const o = sel.selectedOptions[0] || sel.options[0];
    btnN.hidden = sel.hidden || !o;
    if (!o) return;
    btnN.classList.toggle("uno", sel.options.length < 2);
    btnN.setAttribute("aria-label", "Negocio: " + o.textContent);
    btnN.innerHTML = `<span class="av ${tono(o.value)}">${esc(iniciales(o.textContent))}</span>
      <span class="nt"><small>Negocio</small><b>${esc(o.textContent)}</b></span>${CHEV}`;
  };
  new MutationObserver(pintar).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  sel.addEventListener("change", pintar);
  addEventListener("hashchange", pintar);
  pintar();

  btnN.addEventListener("click", () => {
    if (sel.options.length < 2) return toast("Solo tienes este negocio");
    const opts = [...sel.options].map((o) => {
      const d = datosDe(o.value), on = o.value === sel.value;
      return `<button type="button" class="opcion" role="option" aria-selected="${on}" data-v="${esc(o.value)}">
        <span class="av ${tono(o.value)}">${esc(iniciales(o.textContent))}</span>
        <span class="nt"><b>${esc(o.textContent)}</b><small>${d.ruc ? "RUC " + esc(d.ruc) : esc(o.value)}</small></span>
        <span class="ok">${CHECK}</span></button>`;
    }).join("");
    const capa = document.createElement("div");
    capa.className = "capa";
    capa.innerHTML = `<div class="hoja" role="dialog" aria-modal="true" aria-label="Elegir negocio">
      <h2>Elige el negocio</h2><p class="sub">Las boletas y facturas salen a nombre de este negocio.</p>
      <div class="opciones" role="listbox">${opts}</div></div>`;
    if (escritorio()) {
      const r = btnN.getBoundingClientRect(), hoja = capa.firstElementChild;
      hoja.style.top = r.bottom + 8 + "px"; hoja.style.left = r.left + "px";
    }
    capa.querySelectorAll(".opcion").forEach((b) => b.addEventListener("click", () => {
      const v = b.dataset.v;
      capa.querySelectorAll(".opcion").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
      setTimeout(() => cerrar(capa), 140); // deja ver el check un instante
      if (v !== sel.value) { sel.value = v; sel.dispatchEvent(new Event("change", { bubbles: true })); }
    }));
    btnN.setAttribute("aria-expanded", "true");
    new MutationObserver((_, ob) => { if (!capa.isConnected) { btnN.setAttribute("aria-expanded", "false"); ob.disconnect(); } })
      .observe(document.body, { childList: true });
    document.body.appendChild(capa);
    capa.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
  });
}

/* ═══════ 6. Teclado como en una app ═══════ */
const NO_TEXTO = ["checkbox", "radio", "file", "color", "button", "submit", "month", "date", "range"];
const esTexto = (el) => !!el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !NO_TEXTO.includes(el.type)));
const camposDe = (el) => [...(el.closest(".modal,.hoja,#vista") || document).querySelectorAll("input,textarea,select")]
  .filter((x) => esTexto(x) && !x.disabled && !x.readOnly && x.offsetParent !== null);

document.addEventListener("focusin", (e) => {
  const el = e.target;
  if (!esTexto(el)) return;
  if (el.tagName === "INPUT" && !el.getAttribute("enterkeyhint")) {
    const c = camposDe(el); el.enterKeyHint = c.indexOf(el) === c.length - 1 ? "done" : "next";
  }
  if (tactil) {
    document.body.classList.add("teclado");
    setTimeout(() => { if (document.activeElement === el) el.scrollIntoView({ block: "center", behavior: reducir() ? "auto" : "smooth" }); }, 320);
  }
});
document.addEventListener("focusout", () => setTimeout(() => {
  if (!esTexto(document.activeElement)) document.body.classList.remove("teclado");
}, 60));
// Si el teclado se cierra con el botón atrás de Android, el campo suelta el foco y vuelve la barra
let altoMax = innerHeight;
addEventListener("resize", () => {
  if (innerHeight > altoMax) altoMax = innerHeight;
  if (tactil && document.body.classList.contains("teclado") && innerHeight > altoMax * 0.9) {
    document.activeElement?.blur?.(); document.body.classList.remove("teclado");
  }
});
addEventListener("orientationchange", () => { altoMax = 0; setTimeout(() => (altoMax = innerHeight), 400); });

// Enter pasa al siguiente campo; en el último, cierra el teclado
document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || e.isComposing || e.defaultPrevented) return;
  const el = e.target;
  if (!esTexto(el) || el.tagName === "TEXTAREA" || el.onkeydown) return;
  const c = camposDe(el), i = c.indexOf(el);
  e.preventDefault();
  if (i >= 0 && i < c.length - 1) c[i + 1].focus(); else el.blur();
});
