// Código numérico / escáner  (líneas 1139-1510 del original)
import { getDocs, getDoc, doc, query, where, limit } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { iniciarCamara } from "../scan_camara.js";
import { compartido } from "./00-variables-compartidas.js";
import "./04-super-avanzado-costo-por-variante.js"; // fija el orden de carga
import { categoriasRef, productosRef } from "./01-rendimiento-css-anti-lag-y-anti-parpadeo.js";
import { iniciarInsumos } from "./02-super-avanzado-receta-con-insumos.js";
import { calcRecetaUI } from "./03-detalle-de-precios-y-presets-de-vaso.js";
import { renderRecVariantes, toast } from "./04-super-avanzado-costo-por-variante.js";
import { abrirModalEditarProducto, abrirModalNuevoProducto } from "./11-c-mayusculas-minusculas-a-toda-la-catego.js";
import { cargarTodo } from "./13-render-categoria-shell.js";
import { aplicarFiltroYMetricas } from "./14-filtro-metricas.js";
import { ico } from "./00-iconos.js";
/* ---------------- Código numérico / escáner ---------------- */
const categoriasLista = new Map();

 // id -> nombre
compartido.scanModo = "nuevo";

 // "nuevo" (desde el menú) | "campo" (desde el modal de producto)
let pararCam = null;

let scanProcesando = false;

const soloDigitos = (v) => String(v || "").replace(/\D/g, "");

// Busca el código en TODAS las secciones (ID del doc). Devuelve {categoriaId,id,data} o null
async function buscarProductoPorCodigo(codigo) {
  const cats = await getDocs(categoriasRef);
  const res = await Promise.all(
    cats.docs.map(async (c) => {
      const s = await getDoc(doc(productosRef(c.id), codigo));
      if (s.exists()) return { categoriaId: c.id, id: s.id, data: s.data() };
      const q2 = await getDocs(
        query(
          productosRef(c.id),
          where("codigo_barras", "==", codigo),
          limit(1),
        ),
      );
      if (!q2.empty) {
        const d = q2.docs[0];
        return { categoriaId: c.id, id: d.id, data: d.data() };
      }
      return null;
    }),
  );
  return res.find(Boolean) || null;
}

async function generarCodigoNumerico() {
  for (let i = 0; i < 5; i++) {
    const c = String(Date.now()) + String(Math.floor(Math.random() * 10));
    if (!(await buscarProductoPorCodigo(c))) return c;
  }
  return String(Date.now()) + String(Math.floor(Math.random() * 1000));
}

function llenarSelectCategorias() {
  const guardada = sessionStorage.getItem("scanCategoria") || "";
  ["scan-categoria", "pair-categoria"].forEach((id) => {
    const sel = document.getElementById(id);
    if (!sel) return;
    sel.innerHTML = "";
    categoriasLista.forEach((nombre, cid) => {
      const o = document.createElement("option");
      o.value = cid;
      o.textContent = nombre;
      sel.appendChild(o);
    });
    if (categoriasLista.has(guardada)) sel.value = guardada;
  });
}

;["scan-categoria", "pair-categoria"].forEach((id) => {
  document.getElementById(id).addEventListener("change", (e) => {
    sessionStorage.setItem("scanCategoria", e.target.value);
    llenarSelectCategorias();
  });
});

function abrirScanner(modo) {
  compartido.scanModo = modo;
  document
    .getElementById("scan-categoria-wrap")
    .classList.toggle("hidden", modo !== "nuevo");
  document.getElementById("scan-titulo").textContent =
    modo === "nuevo" ? "Escanear producto" : "Escanear código";
  if (modo === "nuevo") llenarSelectCategorias();
  openOverlay("overlay-scan");
  setTimeout(() => document.getElementById("scan-input-usb").focus(), 250);
}

async function encenderCamaraScan() {
  document.getElementById("scan-video-wrap").classList.remove("hidden");
  try {
    pararCam = await iniciarCamara(document.getElementById("scan-video"), (c) =>
      manejarCodigoEscaneado(c),
    );
  } catch (e) {
    console.warn(e);
    toast("No se pudo abrir la cámara (permiso o falta HTTPS).", "error");
    detenerCamaraScan();
  }
}

function detenerCamaraScan() {
  pararCam?.();
  pararCam = null;
  document.getElementById("scan-video-wrap")?.classList.add("hidden");
}

async function manejarCodigoEscaneado(raw) {
  const codigo = soloDigitos(raw);
  if (codigo.length < 3 || scanProcesando) return;
  scanProcesando = true;
  try {
    const ya = await buscarProductoPorCodigo(codigo);

    if (compartido.scanModo === "campo") {
      if (ya && ya.id !== compartido.productoEditandoId) {
        toast(`Ese código ya existe: "${ya.data.nombre}"`, "error");
        return;
      }
      document.getElementById("input-prod-codigo").value = codigo;
      closeOverlay("overlay-scan");
      toast("Código capturado.");
      return;
    }

    const catId = document.getElementById("scan-categoria").value;
    closeOverlay("overlay-scan");
    if (ya) {
      toast("Ese producto ya existe, abriéndolo para editar.");
      abrirModalEditarProducto(ya.categoriaId, ya.id, ya.data);
      return;
    }
    if (!catId) {
      toast("Primero crea una sección (categoría).", "error");
      return;
    }
    abrirModalNuevoProducto(catId, categoriasLista.get(catId) || catId, codigo);
  } finally {
    setTimeout(() => (scanProcesando = false), 800);
  }
}

document
  .getElementById("btn-escanear-producto")
  .addEventListener("click", () => abrirScanner("nuevo"));

document
  .getElementById("btn-prod-scan-cam")
  .addEventListener("click", () => abrirScanner("campo"));

document
  .getElementById("scan-btn-cam")
  .addEventListener("click", encenderCamaraScan);

// Lector USB dentro del overlay
document.getElementById("scan-input-usb").addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  const v = e.target.value;
  e.target.value = "";
  manejarCodigoEscaneado(v);
});

// Campo de código en el modal: solo dígitos, y Enter (lector USB) no envía el formulario
const inputCodigo = document.getElementById("input-prod-codigo");

inputCodigo.addEventListener("input", () => {
  if (!inputCodigo.readOnly) inputCodigo.value = soloDigitos(inputCodigo.value);
});

inputCodigo.addEventListener("keydown", async (e) => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  const codigo = soloDigitos(inputCodigo.value);
  if (!codigo || inputCodigo.readOnly) return;
  const ya = await buscarProductoPorCodigo(codigo);
  if (ya && ya.id !== compartido.productoEditandoId)
    toast(`Ese código ya existe: "${ya.data.nombre}"`, "error");
  else toast("Código listo.");
});

// Lector USB "global": escanear en la pantalla sin tener ningún campo enfocado
let _wBuf = "",
  _wLast = 0;

document.addEventListener(
  "keydown",
  (e) => {
    if (e.target.matches?.("input,textarea,select")) return;
    if (document.querySelector(".overlay.show")) return;
    const ahora = Date.now();
    if (e.key === "Enter") {
      if (_wBuf.length >= 4) {
        e.preventDefault();
        const c = _wBuf;
        _wBuf = "";
        compartido.scanModo = "nuevo";
        llenarSelectCategorias();
        manejarCodigoEscaneado(c);
      }
      _wBuf = "";
      return;
    }
    if (e.key.length !== 1) return;
    if (ahora - _wLast > 60) _wBuf = "";
    _wBuf += e.key;
    _wLast = ahora;
  },
  true,
);

/* ---------------- Modales ---------------- */
const MQ_MOVIL = window.matchMedia("(max-width:640px)");
const sinMovimiento = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const esMovil = () => MQ_MOVIL.matches;
const cierresPendientes = new Map();

// Solo el producto y las hojas (Carta / Adicionales) son bottom sheets en móvil
const hojaDe = (ov) =>
  ov?.matches?.("#overlay-producto, .sheet-overlay")
    ? ov.querySelector(":scope > .modal")
    : null;

// CSS extra (se inyecta solo): barato, solo transform/opacity/height
(() => {
  if (document.getElementById("sheet-polish-css")) return;
  const st = document.createElement("style");
  st.id = "sheet-polish-css";
  st.textContent = `
  #overlay-producto .pm-sec.pm-cerrando .pm-chev{transform:none}
  #overlay-producto .pm-body,#overlay-producto .sheet-body{overflow-x:hidden}
  /* el CSS de la ventana usa #overlay-producto: hay que igualar su especificidad
     para que el slide entre pestañas se vea */
  /* el panel activo no tiene animación propia: solo el slide (evita el reinicio/parpadeo al terminar) */
  #overlay-producto .tab-panel-form.active-tab-panel{animation:none!important}
  #overlay-producto .tab-panel-form.active-tab-panel.slide-der{animation:tabEntraDer .22s cubic-bezier(.32,.72,0,1)!important}
  #overlay-producto .tab-panel-form.active-tab-panel.slide-izq{animation:tabEntraIzq .22s cubic-bezier(.32,.72,0,1)!important}
  @media (max-width:640px){
    .pm-head,.sheet-head{touch-action:none;-webkit-user-select:none;user-select:none}
  }`;
  document.head.appendChild(st);
})();

function limpiarHoja(ov, hoja) {
  ["transform", "transition", "will-change", "animation"].forEach((p) =>
    hoja.style.removeProperty(p),
  );
  ov.style.removeProperty("background-color");
  ov.style.removeProperty("transition");
}
// Limpia sin reactivar la animación CSS de entrada (eso causaba el parpadeo)
function limpiarLigero(ov, hoja) {
  ["transform", "transition", "will-change"].forEach((p) =>
    hoja.style.removeProperty(p),
  );
  ov.style.removeProperty("background-color");
  ov.style.removeProperty("transition");
}


function resetearAlCerrar(id) {
  if (id === "overlay-scan") detenerCamaraScan();
  if (id === "overlay-producto") {
    compartido.modoMasivoCat = null;
    document.getElementById("overlay-producto").classList.remove("modo-masivo");
    document.getElementById("producto-titulo").textContent = "Nuevo producto";
  }
}

function openOverlay(id) {
  const ov = document.getElementById(id);
if (cierresPendientes.has(id)) {
  clearTimeout(cierresPendientes.get(id));
  cierresPendientes.delete(id);
}
  const hoja = hojaDe(ov);
  if (hoja) limpiarHoja(ov, hoja);
  document.body.classList.add("modal-abierto");
  if (hoja && esMovil() && !sinMovimiento()) {
    // Estado inicial fijo ANTES de mostrar: no hay primer cuadro "de golpe"
    hoja.style.animation = "none";
    hoja.style.setProperty("transition", "none", "important");
    hoja.style.transform = "translate3d(0,100%,0)";
    ov.style.setProperty("transition", "none", "important");
    ov.style.setProperty("background-color", "rgba(0,0,0,0)", "important");
    ov.classList.add("show");
    void hoja.offsetHeight;
    requestAnimationFrame(() => {
      if (!ov.classList.contains("show") || cierresPendientes.has(ov.id)) return;
      hoja.style.setProperty("transition", "transform .36s cubic-bezier(.32,.72,0,1)", "important");
      hoja.style.transform = "translate3d(0,0,0)";
      ov.style.setProperty("transition", "background-color .28s linear", "important");
      ov.style.setProperty("background-color", "rgba(0,0,0,.9)", "important");
      clearTimeout(ov._limpiar);
      ov._limpiar = setTimeout(() => limpiarLigero(ov, hoja), 400);
    });
    return;
  }
  ov.classList.add("show");
}

function cerrarYa(id) {
  document.getElementById(id).classList.remove("show");
  if (!document.querySelector(".overlay.show"))
    document.body.classList.remove("modal-abierto");
  resetearAlCerrar(id);
}

// Baja la hoja y el fondo se desvanece; luego cierra de verdad
function cerrarAnimado(ov, hoja) {
  clearTimeout(ov._limpiar);
  const id = ov.id;
  if (cierresPendientes.has(id)) return;
  hoja.style.animation = "none";
  hoja.style.setProperty(
    "transition",
    "transform .24s cubic-bezier(.4,0,1,1)",
    "important",
  );
  hoja.style.transform = "translate3d(0,100%,0)";
  ov.style.setProperty("transition", "background-color .24s linear", "important");
  ov.style.setProperty("background-color", "rgba(0,0,0,0)", "important");
  cierresPendientes.set(
    id,
    setTimeout(() => {
      cierresPendientes.delete(id);
      cerrarYa(id);
      limpiarHoja(ov, hoja);
    }, 250),
  );
}

function closeOverlay(id) {
  const ov = document.getElementById(id);
  const hoja = hojaDe(ov);
  if (
    !hoja ||
    !esMovil() ||
    sinMovimiento() ||
    !ov.classList.contains("show") ||
    cierresPendientes.has(id)
  )
    return cerrarYa(id);
  cerrarAnimado(ov, hoja);
}

/* ---- Cierres que hace el USUARIO (botón ✕, tocar afuera, arrastrar hacia abajo) ----
   Un módulo puede registrar un «guardia» por diálogo: si hay cambios sin guardar, muestra un aviso y
   devuelve true (el diálogo NO se cierra). Los cierres por código (después de guardar) no pasan por aquí. */
const guardiasCierre = {};
function cierreDelUsuario(id) {
  const g = guardiasCierre[id];
  if (g && g()) return false;
  closeOverlay(id);
  return true;
}

/* ---- Arrastrar la hoja hacia abajo para cerrar (móvil) ---- */
function activarArrastreHoja(ov) {
  const hoja = hojaDe(ov);
  if (!hoja) return;
  const cabeza = hoja.querySelector(".pm-head, .sheet-head");
  const cuerpo = hoja.querySelector(".pm-body, .sheet-body");

  let y0 = 0, x0 = 0, dy = 0, vy = 0, ly = 0, lt = 0;
  let armado = false, arrastrando = false, huboArrastre = false, timer = null;

  const hayScrollH = (el) => {
    for (let n = el; n && n !== cuerpo; n = n.parentElement) {
      if (n.scrollWidth > n.clientWidth + 2) {
        const ox = getComputedStyle(n).overflowX;
        if (ox === "auto" || ox === "scroll") return true;
      }
    }
    return false;
  };

  function down(x, y, target) {
    if (!esMovil() || cierresPendientes.has(ov.id)) return false;
    clearTimeout(timer);
    clearTimeout(ov._limpiar);
    const enCabeza = cabeza?.contains(target);
    const enCuerpo =
      cuerpo?.contains(target) &&
      cuerpo.scrollTop <= 0 &&
      !target.closest("input,textarea,select,[data-no-swipe]") &&
      !hayScrollH(target);
    armado = !!(enCabeza || enCuerpo);
    arrastrando = false;
    x0 = x; y0 = y; dy = 0; vy = 0; ly = y; lt = Date.now();
    return armado;
  }

  function move(x, y, ev) {
    if (!armado) return;
    dy = y - y0;
    if (!arrastrando) {
      if (Math.abs(x - x0) > 10 && Math.abs(x - x0) > Math.abs(dy)) return (armado = false);
      if (dy < -6) return (armado = false); // va hacia arriba: que haga scroll
      if (dy > 8) {
        arrastrando = true;
        y0 = y; dy = 0;
        hoja.style.animation = "none";
        hoja.style.willChange = "transform";
        hoja.style.setProperty("transition", "none", "important");
        ov.style.setProperty("transition", "none", "important");
      } else return;
    }
    ev.cancelable && ev.preventDefault();
    const d = Math.max(0, dy);
    hoja.style.transform = `translate3d(0,${d}px,0)`;
    const p = Math.min(1, d / (hoja.offsetHeight || 1));
    ov.style.setProperty("background-color", `rgba(0,0,0,${0.9 * (1 - p)})`, "important");
    const t = Date.now();
    vy = (y - ly) / Math.max(1, t - lt);
    ly = y; lt = t;
  }

  function up() {
    if (!armado) return;
    armado = false;
    if (!arrastrando) return;
    arrastrando = false;
    huboArrastre = true;
    setTimeout(() => (huboArrastre = false), 60);
    const d = Math.max(0, dy);
    const quiereCerrar = d > hoja.offsetHeight * 0.28 || (vy > 0.5 && d > 24);
    if (quiereCerrar && !guardiasCierre[ov.id]?.()) {
      cerrarAnimado(ov, hoja);
    } else {
      // vuelve a su lugar con un rebote suave
      hoja.style.setProperty("transition", "transform .42s cubic-bezier(.34,1.45,.64,1)", "important");
      hoja.style.transform = "translate3d(0,0,0)";
      ov.style.setProperty("transition", "background-color .3s ease", "important");
      ov.style.setProperty("background-color", "rgba(0,0,0,.9)", "important");
      timer = setTimeout(() => limpiarLigero(ov, hoja), 450);
    }
  }

  // Táctil: el touchmove se registra solo mientras hay gesto (más liviano)
  const tm = (e) => move(e.touches[0].clientX, e.touches[0].clientY, e);
  const te = () => {
    hoja.removeEventListener("touchmove", tm);
    hoja.removeEventListener("touchend", te);
    hoja.removeEventListener("touchcancel", te);
    up();
  };
  hoja.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      if (!down(t.clientX, t.clientY, e.target)) return;
      hoja.addEventListener("touchmove", tm, { passive: false });
      hoja.addEventListener("touchend", te, { passive: true });
      hoja.addEventListener("touchcancel", te, { passive: true });
    },
    { passive: true },
  );

  // Mouse: solo desde la cabecera
  const mm = (e) => move(e.clientX, e.clientY, e);
  const mu = () => {
    window.removeEventListener("mousemove", mm);
    window.removeEventListener("mouseup", mu);
    up();
  };
  cabeza?.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || e.target.closest("button")) return;
    if (!down(e.clientX, e.clientY, e.target)) return;
    window.addEventListener("mousemove", mm);
    window.addEventListener("mouseup", mu);
  });

  // Que soltar tras arrastrar no dispare un clic
  hoja.addEventListener("click", (e) => {
    if (huboArrastre) { e.stopPropagation(); e.preventDefault(); }
  }, true);
}

document
  .querySelectorAll("#overlay-producto, .sheet-overlay")
  .forEach(activarArrastreHoja);

/* ---- Secciones expansibles (<details>) con animación suave ---- */
function animarSeccion(d, abrir) {
  const body = d.querySelector(":scope > .pm-sec-body");
  if (!body || sinMovimiento()) {
    d.classList.remove("pm-cerrando");
    d.open = abrir;
    return;
  }
  const estabaAbierto = d.open;
  // estado actual (por si se toca a mitad de una animación)
  const cs0 = getComputedStyle(body);
  const ini = estabaAbierto
    ? {
        height: body.offsetHeight + "px",
        paddingTop: cs0.paddingTop,
        paddingBottom: cs0.paddingBottom,
        opacity: cs0.opacity,
      }
    : { height: "0px", paddingTop: "0px", paddingBottom: "0px", opacity: "0" };

  d._anim?.cancel();
  if (abrir) {
    d.open = true;
    d.classList.remove("pm-cerrando");
  } else d.classList.add("pm-cerrando");

  const cs = getComputedStyle(body);
  const fin = abrir
    ? {
        height: body.offsetHeight + "px",
        paddingTop: cs.paddingTop,
        paddingBottom: cs.paddingBottom,
        opacity: "1",
      }
    : { height: "0px", paddingTop: "0px", paddingBottom: "0px", opacity: "0" };

  body.style.overflow = "hidden";
  const a = body.animate([ini, fin], {
    duration: abrir ? 300 : 220,
    easing: "cubic-bezier(.32,.72,0,1)",
  });
  d._anim = a;
  a.onfinish = () => {
    d._anim = null;
    body.style.overflow = "";
    if (!abrir) {
      d.open = false;
      d.classList.remove("pm-cerrando");
    }
  };
}

document.addEventListener("click", (e) => {
  const sum = e.target.closest?.("details.pm-sec > summary");
  if (!sum) return;
  e.preventDefault();
  const d = sum.parentElement;
  animarSeccion(d, !(d.open && !d.classList.contains("pm-cerrando")));
});
document.querySelectorAll("[data-close]").forEach((btn) => {
  btn.addEventListener("click", () => cierreDelUsuario(btn.dataset.close));
});

document.querySelectorAll(".overlay").forEach((ov) => {
  ov.addEventListener("click", (e) => {
    if (e.target === ov) cierreDelUsuario(ov.id);
  });
});

/* ---------------- Tabs del modal de producto ---------------- */
// Animación de entrada al cambiar de pestaña (se inyecta sola)
(() => {
  if (document.getElementById("tab-swipe-css")) return;
  const st = document.createElement("style");
  st.id = "tab-swipe-css";
  st.textContent = `
  @keyframes tabEntraDer{from{transform:translate3d(28px,0,0)}to{transform:none}}
  @keyframes tabEntraIzq{from{transform:translate3d(-28px,0,0)}to{transform:none}}
  .tab-panel-form.slide-der{animation:tabEntraDer .2s ease-out}
  .tab-panel-form.slide-izq{animation:tabEntraIzq .2s ease-out}
  `;
  document.head.appendChild(st);
})();

function activarTabProducto(targetId, dir) {
  const previa = document.querySelector(".tab-panel-form.active-tab-panel")?.id;
  document
    .querySelectorAll(".tab-btn-form")
    .forEach((b) =>
      b.classList.toggle("active-tab", b.dataset.tabTarget === targetId),
    );
  document
    .querySelectorAll(".tab-panel-form")
    .forEach((p) => p.classList.toggle("active-tab-panel", p.id === targetId));

  // Animar solo si el modal ya está abierto y cambió de pestaña
  const abierto = document
    .getElementById("overlay-producto")
    ?.classList.contains("show");
  if (abierto && previa && previa !== targetId) {
    const orden = [...document.querySelectorAll(".tab-btn-form")].map(
      (b) => b.dataset.tabTarget,
    );
    const d = dir ?? (orden.indexOf(targetId) > orden.indexOf(previa) ? 1 : -1);
    const p = document.getElementById(targetId);
    if (p) {
      p.classList.remove("slide-izq", "slide-der");
      void p.offsetWidth;
      p.classList.add(d > 0 ? "slide-der" : "slide-izq");
      p.addEventListener(
        "animationend",
        () => p.classList.remove("slide-izq", "slide-der"),
        { once: true },
      );
    }
  }

  if (targetId === "tab-super") {
    const trabajoPesado = () => {
      if (!document.getElementById("tab-super")?.classList.contains("active-tab-panel")) return;
      iniciarInsumos();
      renderRecVariantes();
      calcRecetaUI();
    };
    if (abierto && previa && previa !== targetId)
      setTimeout(trabajoPesado, 240);
    else trabajoPesado();
  }
}

document.querySelectorAll(".tab-btn-form").forEach((btn) => {
  btn.addEventListener("click", () =>
    activarTabProducto(btn.dataset.tabTarget),
  );
});

/* ---- Deslizar para cambiar de pestaña (táctil y mouse) ---- */
// Pestañas realmente visibles según el plan (2 o 3)
function tabsVisiblesProducto() {
  return [...document.querySelectorAll(".tab-btn-form")]
    .filter((b) => !b.classList.contains("plan-oculto") && b.offsetParent !== null)
    .map((b) => b.dataset.tabTarget);
}

function irATabRelativa(paso) {
  const tabs = tabsVisiblesProducto();
  const actual = document.querySelector(".tab-btn-form.active-tab")?.dataset
    .tabTarget;
  const i = tabs.indexOf(actual);
  const j = i + paso;
  if (i < 0 || j < 0 || j >= tabs.length) return; // en los extremos no hace nada
  activarTabProducto(tabs[j], paso);
}

(() => {
  const ov = document.getElementById("overlay-producto");
  if (!ov) return;

  const BLOQUEA = "input,textarea,select,button,label,summary,a,video,canvas,[data-no-swipe],.fixed";

  // No iniciar el gesto sobre campos, botones, ni zonas con scroll horizontal
  function puedeIniciar(el) {
    if (!(el instanceof Element) || el.closest(BLOQUEA)) return false;
    for (let n = el; n && n !== ov; n = n.parentElement) {
      if (n.scrollWidth > n.clientWidth + 2) {
        const ox = getComputedStyle(n).overflowX;
        if (ox === "auto" || ox === "scroll") return false;
      }
    }
    return true;
  }

  let x0 = 0, y0 = 0, t0 = 0, activo = false;

  function empezar(x, y, target) {
    activo = puedeIniciar(target);
    x0 = x; y0 = y; t0 = Date.now();
  }

  function terminar(x, y) {
    if (!activo) return;
    activo = false;
    const dx = x - x0, dy = y - y0;
    if (Date.now() - t0 > 800) return;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    window.getSelection?.()?.removeAllRanges();
    irATabRelativa(dx < 0 ? 1 : -1); // izquierda → siguiente, derecha → anterior
  }

  // Móvil
  ov.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length !== 1) return (activo = false);
      empezar(e.touches[0].clientX, e.touches[0].clientY, e.target);
    },
    { passive: true },
  );
  ov.addEventListener(
    "touchend",
    (e) => {
      const t = e.changedTouches[0];
      terminar(t.clientX, t.clientY);
    },
    { passive: true },
  );
  ov.addEventListener("touchcancel", () => (activo = false), { passive: true });

  // PC (arrastrar con el mouse)
  ov.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    empezar(e.clientX, e.clientY, e.target);
  });
  window.addEventListener("mouseup", (e) => terminar(e.clientX, e.clientY));
})();

let confirmCallback = null;

function askConfirm(title, body, onConfirm) {
  document.getElementById("confirm-title").textContent = title;
  document.getElementById("confirm-body").textContent = body;
  confirmCallback = onConfirm;
  openOverlay("overlay-confirm");
}

document
  .getElementById("btn-confirm-action")
  .addEventListener("click", async () => {
    const btn = document.getElementById("btn-confirm-action");
    const label = document.getElementById("btn-confirm-action-label");
    const originalText = label.textContent;
    btn.disabled = true;
    label.innerHTML = '<span class="spinner"></span>';
    try {
      if (confirmCallback) await confirmCallback();
      closeOverlay("overlay-confirm");
    } catch (err) {
      console.error(err);
      toast("Ocurrió un error al intentar eliminar.", "error");
    } finally {
      btn.disabled = false;
      label.textContent = originalText;
      confirmCallback = null;
    }
  });

/* ---------------- Skeleton inicial ---------------- */
const loadedImageUrls = new Set();

function quitarSkeletonInicial() {
  document.getElementById("skeleton-inicial")?.remove();
}

function updateSplashAndCheckDismiss() {
  quitarSkeletonInicial();
}

/* ---------------- Estado de Filtros ---------------- */
let filtroEstadoActual = "todos";

const STOCK_BAJO_UMBRAL = 5;

const btnTodos = document.getElementById("btn-filter-todos");

const btnActivos = document.getElementById("btn-filter-activos");

const btnAgotados = document.getElementById("btn-filter-agotados");

const btnStockBajo = document.getElementById("btn-filter-stockbajo");

const btnAgotadoHoy = document.getElementById("btn-filter-agotadohoy");

const btnCategorias = document.getElementById("btn-filter-categorias");

const btnDescuento = document.getElementById("btn-filter-descuento");

const btnCarrito = document.getElementById("btn-filter-carrito");

function setFiltroEstado(nuevoEstado) {
  if (nuevoEstado !== "todos" && nuevoEstado !== "categorias") cargarTodo();
  filtroEstadoActual = nuevoEstado;
  const mapa = {
    todos: [btnTodos, "ring-violet-500"],
    activos: [btnActivos, "ring-emerald-500"],
    agotados: [btnAgotados, "ring-rose-500"],
    stockbajo: [btnStockBajo, "ring-amber-500"],
    agotadohoy: [btnAgotadoHoy, "ring-orange-500"],
    categorias: [btnCategorias, "ring-purple-500"],
    descuento: [btnDescuento, "ring-rose-500"],
    carrito: [btnCarrito, "ring-yellow-500"],
  };
  Object.values(mapa).forEach(([b]) =>
    b.classList.remove(
      "active-filter",
      "ring-2",
      "ring-violet-500",
      "ring-emerald-500",
      "ring-rose-500",
      "ring-amber-500",
      "ring-orange-500",
      "ring-purple-500",
      "ring-yellow-500",
    ),
  );
  const m = mapa[nuevoEstado];
  if (m) m[0].classList.add("active-filter", "ring-2", m[1]);
  compartido._hayCardsNuevas = true;
  aplicarFiltroYMetricas();
}

btnCarrito.addEventListener("click", () => setFiltroEstado("carrito"));

btnTodos.addEventListener("click", () => setFiltroEstado("todos"));

btnActivos.addEventListener("click", () => setFiltroEstado("activos"));

btnAgotados.addEventListener("click", () => setFiltroEstado("agotados"));

btnStockBajo.addEventListener("click", () => setFiltroEstado("stockbajo"));

btnAgotadoHoy.addEventListener("click", () => setFiltroEstado("agotadohoy"));

btnCategorias.addEventListener("click", () => setFiltroEstado("categorias"));

btnDescuento.addEventListener("click", () => setFiltroEstado("descuento"));

/* ---------------- Tamaño de vista ---------------- */
function setVista(v) {
  document.body.dataset.vista = v;
  try {
    localStorage.setItem("vistaProductos", v);
  } catch {}
  document
    .querySelectorAll(".vista-btn")
    .forEach((b) => b.classList.toggle("active", b.dataset.vista === v));
}

document
  .querySelectorAll(".vista-btn")
  .forEach((b) => b.addEventListener("click", () => setVista(b.dataset.vista)));

let vistaGuardada = "grande";

try {
  vistaGuardada =
    localStorage.getItem("vistaProductos") ||
    (matchMedia("(max-width:640px)").matches ? "mediano" : "grande");
} catch {}

setVista(vistaGuardada);

/* ---------------- Menú desplegable "Agregar" ---------------- */
const toggleAccionesBtn = document.getElementById("btn-acciones-toggle");

const menuAcciones = document.getElementById("panel-actions-menu");

function cerrarMenuAcciones() {
  menuAcciones.classList.add("hidden");
  toggleAccionesBtn.classList.remove("open");
}

function toggleMenuAcciones() {
  const abrir = menuAcciones.classList.contains("hidden");
  menuAcciones.classList.toggle("hidden", !abrir);
  toggleAccionesBtn.classList.toggle("open", abrir);
}

toggleAccionesBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  toggleMenuAcciones();
});

document.addEventListener("click", (e) => {
  if (!menuAcciones.contains(e.target) && e.target !== toggleAccionesBtn) {
    cerrarMenuAcciones();
  }
});

menuAcciones.addEventListener("click", (e) => {
  if (e.target.closest(".panel-actions-item")) cerrarMenuAcciones();
});

export { STOCK_BAJO_UMBRAL, guardiasCierre, activarTabProducto, askConfirm, buscarProductoPorCodigo, categoriasLista, closeOverlay, filtroEstadoActual, generarCodigoNumerico, inputCodigo, llenarSelectCategorias, loadedImageUrls, manejarCodigoEscaneado, openOverlay, quitarSkeletonInicial, soloDigitos, updateSplashAndCheckDismiss };
