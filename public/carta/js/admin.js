// Panel del administrador: productos, variantes, categorías, datos del negocio y compartir.
import * as D from "./datos.js";
import { planesVigentes, limiteProductos, waGeinz, soles } from "./planes.js";
import { $, $$, esc, dinero, abrirHoja, aviso, vibrar, aplicarColor,
  alVolver, empujarEstado, reemplazarEstado, volverPropio, apilarCapa, desapilarCapa,
  resorte, proyectar, reducirMovimiento } from "./nucleo.js";

const I = {
  productos: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  categorias: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>',
  negocio: '<svg viewBox="0 0 24 24"><path d="M4 10 5.5 4h13L20 10M4 10v10h16V10M4 10h16M9 20v-5h6v5"/></svg>',
  compartir: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
  mas: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  buscar: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  cerrar: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  basura: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  foto: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 8"/></svg>',
  arriba: '<svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>',
  abajo: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  ojo: '<svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
  copiar: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="13" height="13" rx="3"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>',
  bajar: '<svg viewBox="0 0 24 24"><path d="M12 4v12M7 11l5 5 5-5M5 20h14"/></svg>',
  salir: '<svg viewBox="0 0 24 24"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4"/></svg>',
  facturacion: '<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>',
  wa: '<img class="logo-wa" src="/carta/img/whatsapp.webp" alt="" width="24" height="24" decoding="async" />',
};
const VISTAS = [
  ["productos", "Productos"], ["categorias", "Categorías"], ["negocio", "Negocio"], ["facturacion", "Facturación"], ["compartir", "Compartir"],
];
const COLORES = ["#ff6a2b", "#ff3b30", "#e8a100", "#00c389", "#0a84ff", "#5e5ce6", "#bf5af2", "#ff2d92", "#1d1d1f"];
const PAGOS_SUGERIDOS = ["Yape", "Plin", "Efectivo", "Tarjeta", "Transferencia"];
const PLANTILLAS = {
  Tamaño: { tipo: "unico", obligatorio: true, opciones: [["Personal", 0], ["Mediano", 5], ["Familiar", 12]] },
  Extras: { tipo: "multiple", obligatorio: false, max: 3, opciones: [["Queso extra", 2], ["Tocino", 3], ["Huevo", 2]] },
  Cremas: { tipo: "multiple", obligatorio: false, max: 4, opciones: [["Mayonesa", 0], ["Ketchup", 0], ["Mostaza", 0], ["Ají", 0]] },
  Bebida: { tipo: "unico", obligatorio: true, opciones: [["Inca Kola", 0], ["Coca-Cola", 0], ["Chicha morada", 0]] },
  Término: { tipo: "unico", obligatorio: true, opciones: [["Jugoso", 0], ["Tres cuartos", 0], ["Bien cocido", 0]] },
};

let usuario = null, carta = null, slugGuardado = "", vista = "productos", filtro = "", licencia = null;
let planes = planesVigentes(null), limite = D.MAX_PRODUCTOS, esAdminGeinz = false;
const raiz = $("#raiz");
const m = (n) => dinero(n, carta?.moneda || "S/");
aplicarColor("#00c389");

// ---------- Sesión ----------
D.alCambiarSesion(async (u) => {
  usuario = u;
  if (!u) return location.replace(D.ruta("login"));
  raiz.innerHTML = '<div class="cargando"><div class="giro"></div></div>';
  try { carta = await D.obtenerMiCarta(u.uid); }
  catch (e) { console.error(e); raiz.innerHTML = `<div class="vacio"><div class="estado-emoji">📶</div><strong>No se pudo cargar tu carta</strong>Revisa tu conexión.<br><button class="boton" onclick="location.reload()">Reintentar</button></div>`; return; }
  D.soyAdminGeinz().then((a) => { esAdminGeinz = a; pintarAccesoControl(); }).catch(() => {});
  // Las cartas las crea Geinz (con su prueba de 15 días). Solo el demo permite crearla desde aquí.
  if (!carta && !D.MODO_DEMO) return pintarSinCarta();
  if (!carta) return pintarBienvenida();
  slugGuardado = carta.slug;
  try { licencia = await D.obtenerLicencia(carta.slug); } catch (e) { console.error(e); licencia = undefined; }
  try { if (!D.MODO_DEMO) planes = planesVigentes(await D.obtenerPlanesGuardados()); } catch (e) { console.error(e); }
  limite = limiteProductos(licencia, planes, D.MAX_PRODUCTOS);
  pintarPanel();
}).catch((e) => { console.error(e); location.replace(D.ruta("login")); });

// Enlace a tu dashboard de Geinz: solo aparece si el servidor dice que esta cuenta es administradora.
function pintarAccesoControl() {
  if (!esAdminGeinz) return;
  for (const caja of document.querySelectorAll("[data-control]")) {
    caja.innerHTML = `<a class="boton boton-sec boton-peq" href="${D.ruta("control")}" style="text-decoration:none">🛡️ Dashboard Geinz</a>`;
  }
}

const MARCA = `<div class="geinz"><img class="geinz-icono" src="/carta/img/geinz-96.webp" alt="" width="34" height="34" /><span>Geinz<small>Carta digital</small></span></div>`;

function errorAuth(e) {
  const c = e?.code || "";
  if (c.includes("invalid-credential") || c.includes("wrong-password") || c.includes("user-not-found")) return "Correo o contraseña incorrectos.";
  if (c.includes("email-already-in-use")) return "Ese correo ya tiene cuenta. Inicia sesión.";
  if (c.includes("weak-password")) return "La contraseña debe tener al menos 6 caracteres.";
  if (c.includes("invalid-email")) return "Ese correo no es válido.";
  if (c.includes("too-many-requests")) return "Demasiados intentos. Espera un momento.";
  if (c.includes("network")) return "Sin conexión. Revisa tu internet.";
  return "Algo salió mal. Inténtalo de nuevo.";
}

// ---------- Licencia: aviso de prueba / vencimiento ----------
function bannerLicencia() {
  if (D.MODO_DEMO || licencia === undefined) return "";
  const { estado, dias } = D.estadoLicencia(licencia);
  const wa = `Hola Geinz, quiero activar mi carta digital (${carta?.slug || ""})`;
  const boton = `<a class="boton boton-peq" href="${waGeinz(wa)}" target="_blank" rel="noopener" style="text-decoration:none">Contactar a Geinz</a>`;
  if (estado === "suspendida") return `<div class="aviso-lic mal" role="status"><div><strong>Tu carta está suspendida</strong><span>Tus clientes no pueden verla por ahora.</span></div>${boton}</div>`;
  if (estado === "vencida") return `<div class="aviso-lic mal" role="status"><div><strong>Tu plan venció</strong><span>Tu carta está en pausa. Tus productos siguen guardados: actívala y vuelve al aire.</span></div>${boton}</div>`;
  if (estado === "sin-licencia") return `<div class="aviso-lic mal" role="status"><div><strong>Tu carta aún no está activada</strong><span>Escríbenos para activarla.</span></div>${boton}</div>`;
  if (estado === "prueba") return `<div class="aviso-lic ${dias <= 3 ? "mal" : ""}" role="status"><div><strong>Prueba gratis: te ${dias === 1 ? "queda 1 día" : `quedan ${dias} días`}</strong><span>Al terminar, tu carta se pausa. Elige un plan para seguir recibiendo pedidos.</span></div>${boton}</div>`;
  if (dias <= 5) return `<div class="aviso-lic" role="status"><div><strong>Tu plan vence ${dias <= 1 ? "mañana" : `en ${dias} días`}</strong><span>Renueva para que tu carta no se pause.</span></div>${boton}</div>`;
  return "";
}

function pintarSinCarta() {
  raiz.removeAttribute("aria-busy");
  raiz.innerHTML = `<main class="bienvenida entra-vista">${MARCA}
    <div class="estado-emoji" style="font-size:44px;margin:18px 0 6px">🍽️</div>
    <h1 class="titulo-xl">Aún no tienes una carta</h1>
    <p class="acceso-sub">Esta cuenta (${esc(usuario.email || "")}) no tiene una carta asignada. Escríbenos y te la activamos con 15 días de prueba gratis.</p>
    <a class="boton boton-ancho" href="${waGeinz("Hola Geinz, quiero activar mi carta digital")}" target="_blank" rel="noopener" style="text-decoration:none">Escribir a Geinz</a>
    <div data-control></div>
    <button class="enlace" type="button" id="salir">Cerrar sesión</button></main>`;
  $("#salir").onclick = () => D.cerrarSesion();
  pintarAccesoControl();
}

// ---------- Primera vez: crear la carta (solo demo) ----------
function pintarBienvenida() {
  raiz.removeAttribute("aria-busy");
  raiz.innerHTML = `
    <main class="bienvenida entra-vista">
      ${MARCA}
      <div class="pasos"><i class="hecho"></i><i class="hecho"></i><i></i></div>
      <h1 class="titulo-xl">Tu carta en 1 minuto</h1>
      <p class="acceso-sub">Empecemos por lo básico. Lo demás lo cambias cuando quieras.</p>
      <form id="form-nueva" class="acceso-tarjeta" style="max-width:none" novalidate>
        <label class="campo"><span>Nombre del negocio</span><input class="entrada" name="nombre" placeholder="Ej.: Pollería El Buen Sabor" required /></label>
        <label class="campo"><span>WhatsApp donde recibirás los pedidos</span>
          <div class="con-prefijo"><span>+51</span><input class="entrada" name="wa" inputmode="tel" autocomplete="tel-national" placeholder="999 888 777" required /></div>
        </label>
        <p class="estado-slug" id="estado-wa"></p>
        <div class="campo"><span>¿Cómo entregas tus pedidos?</span>
          <div class="fichas" id="entregas-nueva" role="group" aria-label="Formas de entrega">
            <button type="button" class="ficha" data-entrega="delivery" aria-pressed="true">🛵 Delivery</button>
            <button type="button" class="ficha" data-entrega="recojo" aria-pressed="true">🛍️ Recojo en local</button>
            <button type="button" class="ficha" data-entrega="mesa" aria-pressed="false">🍽️ En mesa</button>
          </div>
        </div>
        <p class="ayuda">Marca solo lo que sí haces. Los clientes verán únicamente esas opciones.</p>
        <label class="campo"><span>Enlace de tu carta</span>
          <div class="con-prefijo"><span>${location.host}/c/</span><input class="entrada" name="slug" autocapitalize="off" spellcheck="false" required /></div>
        </label>
        <p class="estado-slug" id="estado-slug"></p>
        <p class="error-form" id="error-nueva" role="alert"></p>
        <button class="boton boton-ancho" type="submit">Crear mi carta</button>
        <button class="enlace" type="button" id="salir">Salir</button>
      </form>
    </main>`;
  const f = $("#form-nueva");
  let slugTocado = false;
  f.nombre.oninput = () => { if (!slugTocado) { f.slug.value = D.slugify(f.nombre.value); revisarSlug(f.slug.value, $("#estado-slug")); } };
  f.slug.oninput = () => { slugTocado = true; f.slug.value = D.slugify(f.slug.value); revisarSlug(f.slug.value, $("#estado-slug")); };
  $("#salir").onclick = () => D.cerrarSesion();
  // En Perú basta con el celular de 9 dígitos; si pegan «51…» o «+51…» también se entiende.
  const leerWa = () => { const d = f.wa.value.replace(/\D/g, ""); return d.length === 11 && d.startsWith("51") ? d.slice(2) : d; };
  f.wa.oninput = () => { f.wa.value = f.wa.value.replace(/[^\d\s]/g, ""); f.wa.classList.remove("invalida"); $("#estado-wa").textContent = ""; };
  f.wa.onblur = () => {
    const d = leerWa(); if (!d) return;
    const ok = D.whatsappValido("51" + d);
    $("#estado-wa").className = `estado-slug ${ok ? "ok" : "mal"}`;
    $("#estado-wa").textContent = ok ? `✓ Los pedidos llegarán a ${D.formatoWhatsapp("51" + d)}` : "Debe ser un celular de 9 dígitos que empiece con 9.";
  };
  $("#entregas-nueva").onclick = (e) => {
    const b = e.target.closest("[data-entrega]"); if (!b) return;
    b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true")); vibrar(4);
  };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const err = $("#error-nueva"); err.textContent = "";
    const nombre = f.nombre.value.trim(), digitos = leerWa(), wa = D.normalizarWhatsapp(digitos), slug = D.slugify(f.slug.value);
    const entrega = Object.fromEntries($$("#entregas-nueva [data-entrega]").map((b) => [b.dataset.entrega, b.getAttribute("aria-pressed") === "true"]));
    const falla = (campo, msg) => { err.textContent = msg; campo?.classList.add("invalida"); campo?.focus(); vibrar([10, 40, 10]); };
    if (!nombre) return falla(f.nombre, "Escribe el nombre de tu negocio.");
    if (!D.whatsappValido(wa)) return falla(f.wa, "Escribe tu celular de 9 dígitos (empieza con 9). Ahí te llegarán los pedidos.");
    if (!entrega.delivery && !entrega.recojo && !entrega.mesa) return falla(null, "Elige al menos una forma de entrega.");
    const motivo = D.motivoSlugInvalido(slug); if (motivo) return falla(f.slug, motivo);
    const b = f.querySelector("[type=submit]"); b.disabled = true;
    try {
      if (!(await D.slugDisponible(slug, usuario.uid))) { err.textContent = "Ese enlace ya está en uso. Prueba con otro."; f.slug.focus(); b.disabled = false; return; }
      carta = Object.assign(D.cartaVacia(usuario.uid, nombre), { slug, whatsapp: wa, entrega });
      await D.guardarCarta(carta); slugGuardado = slug;
      vista = "productos"; pintarPanel(); aviso("¡Tu carta está lista! Agrega tu primer plato");
    } catch (x) { console.error(x); err.textContent = "No se pudo crear. Revisa tu conexión."; b.disabled = false; }
  };
}

let tSlug = 0;
function revisarSlug(slug, el, actual) {
  clearTimeout(tSlug);
  const motivo = D.motivoSlugInvalido(slug);
  if (motivo) { el.className = "estado-slug mal"; el.textContent = motivo; el.dataset.ok = ""; return; }
  if (slug === actual) { el.className = "estado-slug"; el.textContent = ""; return; }
  el.className = "estado-slug"; el.textContent = "Revisando…";
  tSlug = setTimeout(async () => {
    const ok = await D.slugDisponible(slug, usuario.uid).catch(() => false);
    el.className = `estado-slug ${ok ? "ok" : "mal"}`; el.textContent = ok ? "✓ Disponible" : "Ya está en uso";
    el.dataset.ok = ok ? "1" : "";
  }, 450);
}

// ---------- Guardado automático ----------
let tGuardar = 0, guardando = Promise.resolve();
function guardar(inmediato = false) {
  marcarGuardado("guardando");
  clearTimeout(tGuardar);
  const hacer = () => {
    guardando = guardando.then(() => D.guardarCarta(carta))
      .then(() => marcarGuardado("ok"))
      .catch((e) => {
        console.error(e); marcarGuardado("error");
        aviso(e?.code === "carta-muy-grande" ? "Tu carta es demasiado grande. Quita algunos productos." : e?.code === "permission-denied" ? "No tienes permiso para guardar. Vuelve a iniciar sesión." : "No se pudo guardar. Revisa tu conexión.", "error");
      });
    return guardando;
  };
  if (inmediato) return hacer();
  tGuardar = setTimeout(hacer, 700);
}
function marcarGuardado(estado) {
  const el = $("#guardado"); if (!el) return;
  el.className = `guardado ${estado === "guardando" ? "guardando" : estado === "error" ? "error" : ""}`;
  el.querySelector("span:last-child").textContent = estado === "guardando" ? "Guardando…" : estado === "error" ? "Sin guardar" : "Guardado";
}

// ---------- Estructura ----------
function pintarPanel() {
  raiz.removeAttribute("aria-busy");
  if (history.state?.vista && VISTAS.some(([k]) => k === history.state.vista)) vista = history.state.vista; // al recargar, sigue donde estaba
  const nav = (clase) => VISTAS.map(([k, n]) => `<button data-vista="${k}" ${vista === k ? 'aria-current="page"' : ""}>${I[k]}<span>${n}</span></button>`).join("");
  raiz.innerHTML = `
    <div class="panel">
      <aside class="lateral">
        ${MARCA}
        <nav class="nav" aria-label="Secciones">${nav()}</nav>
        <div class="lateral-pie">
          <a class="boton boton-sec boton-peq ver-carta" href="${D.enlaceCarta(carta.slug, carta.dominio)}" target="_blank" rel="noopener" style="text-decoration:none">${I.ojo} Ver mi carta</a>
          <div data-control></div>
          <div class="cuenta">${esc(usuario.email || "")}</div>
          <button class="nav-salir enlace" id="salir" style="padding-left:12px;text-align:left">Cerrar sesión</button>
        </div>
      </aside>
      <main class="principal">
        <header class="cabecera">
          <h1 class="titulo-l" id="titulo-vista"></h1>
          <span class="guardado" id="guardado" aria-live="polite"><span class="punto"></span><span>Guardado</span></span>
          <a class="boton-icono" href="${D.enlaceCarta(carta.slug, carta.dominio)}" target="_blank" rel="noopener" aria-label="Ver mi carta" id="ver-carta-movil">${I.ojo}</a>
        </header>
        ${bannerLicencia()}
        <div id="vista"></div>
      </main>
      <nav class="tabbar" aria-label="Secciones"><span class="tabbar-indicador" aria-hidden="true"></span>${nav()}</nav>
    </div>`;
  $$("[data-vista]").forEach((b) => (b.onclick = () => irA(b.dataset.vista)));
  $("#salir").onclick = () => D.cerrarSesion();
  pintarAccesoControl();
  pintarVista();
  moverIndicador();
  activarDeslizar();
}

// Pestañas como en una app nativa: «Productos» es la raíz. Desde otra pestaña, el atrás del celular
// vuelve a Productos; desde Productos, sale. Cambiar entre pestañas no apila historial.
const posScroll = {};
function irA(v, desdeSistema = false, desde = null) {
  if (v === vista) { if (!desdeSistema) scrollTo({ top: 0, behavior: "smooth" }); return; } // tocar la pestaña activa sube al inicio
  const antes = vista;
  posScroll[antes] = scrollY;
  if (!desdeSistema) {
    if (v === "productos") { if (history.state?.vista) volverPropio(); }
    else if (antes === "productos") empujarEstado({ vista: v });
    else reemplazarEstado({ vista: v });
  }
  const dir = Math.sign(indiceVista(v) - indiceVista(antes));
  vista = v; vibrar(4);
  $$("[data-vista]").forEach((b) => (b.dataset.vista === v ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  const movil = esMovil() && !reducirMovimiento();
  pintarVista(movil);
  scrollTo({ top: posScroll[v] || 0 });
  moverIndicador();
  // En el celular la sección nueva entra desde el lado hacia donde vas, como en WhatsApp.
  if (movil) entrarVista(desde ?? dir * Math.min(innerWidth * 0.3, 140), desde != null ? velDeslizar : 0);
}

// ---------- Deslizar entre pestañas (celular) ----------
const indiceVista = (k) => VISTAS.findIndex(([x]) => x === k);
const esMovil = () => innerWidth <= 860;
let animVista = null, velDeslizar = 0;
function pintarDesliz(x, ancho) {
  const el = $("#vista"); if (!el) return;
  $(".panel")?.classList.toggle("moviendo", !!x);
  el.style.transform = x ? `translate3d(${x}px,0,0)` : "";
  el.style.opacity = x ? String(1 - Math.min(0.55, (Math.abs(x) / ancho) * 0.7)) : "";
}
function entrarVista(desde, velocidad = 0) {
  const ancho = $(".principal")?.clientWidth || innerWidth;
  animVista?.parar();
  if (!desde) return pintarDesliz(0, ancho);
  pintarDesliz(desde, ancho);
  animVista = resorte({ desde, hasta: 0, velocidad, amortiguacion: 1, respuesta: 0.3,
    alCambiar: (x) => pintarDesliz(Math.abs(x) < 0.5 ? 0 : x, ancho), alTerminar: () => pintarDesliz(0, ancho) });
}
// La pastilla de la barra inferior sigue al dedo: posición = pestaña actual + avance del gesto.
function moverIndicador(avance = 0) {
  const ind = $(".tabbar-indicador"); if (!ind) return;
  ind.style.transform = `translate3d(${(indiceVista(vista) + avance) * 100}%,0,0)`;
}
function activarDeslizar() {
  const zona = $(".principal"), panel = $(".panel");
  if (!zona) return;
  let x0 = 0, y0 = 0, modo = "no", dx = 0, ancho = 1, hist = [];
  zona.addEventListener("touchstart", (e) => {
    modo = "no";
    if (!esMovil() || e.touches.length !== 1 || document.documentElement.classList.contains("sin-scroll")) return;
    // No se roba el gesto a lo que ya se arrastra de lado: campos, interruptores, carruseles y la vista previa.
    if (e.target.closest("input, textarea, select, iframe, .interruptor, .banners-fila, [data-sin-deslizar]")) return;
    const t = e.touches[0];
    x0 = t.clientX; y0 = t.clientY; dx = 0; modo = "?"; ancho = zona.clientWidth || innerWidth;
    hist = [{ x: x0, t: e.timeStamp }];
  }, { passive: true });
  zona.addEventListener("touchmove", (e) => {
    if (modo === "no") return;
    const t = e.touches[0], mx = t.clientX - x0, my = t.clientY - y0;
    if (modo === "?") {
      if (Math.abs(mx) < 10 && Math.abs(my) < 10) return;
      if (Math.abs(mx) < Math.abs(my) * 1.2) { modo = "no"; return; } // es scroll vertical
      modo = "h"; animVista?.parar(); panel.classList.add("deslizando");
    }
    e.preventDefault();
    const i = indiceVista(vista);
    const borde = (i === 0 && mx > 0) || (i === VISTAS.length - 1 && mx < 0);
    dx = borde ? mx * 0.25 : mx; // en los extremos se siente como goma
    pintarDesliz(dx, ancho);
    moverIndicador(Math.max(-1, Math.min(1, -dx / ancho)));
    hist.push({ x: t.clientX, t: e.timeStamp }); if (hist.length > 5) hist.shift();
  }, { passive: false });
  const soltar = () => {
    if (modo !== "h") { modo = "no"; return; }
    modo = "no"; panel.classList.remove("deslizando");
    const a = hist[0], b = hist[hist.length - 1];
    const v = b && a && b.t > a.t ? ((b.x - a.x) / (b.t - a.t)) * 1000 : 0;
    const destino = dx + proyectar(v, 0.99);
    const i = indiceVista(vista);
    const dir = destino < -ancho * 0.35 && i < VISTAS.length - 1 ? 1 : destino > ancho * 0.35 && i > 0 ? -1 : 0;
    if (!dir) { // vuelve a su sitio
      moverIndicador(0);
      animVista = resorte({ desde: dx, hasta: 0, velocidad: v, amortiguacion: 0.9, respuesta: 0.3,
        alCambiar: (x) => pintarDesliz(x, ancho), alTerminar: () => pintarDesliz(0, ancho) });
      return;
    }
    // Sale hacia el lado del gesto y la sección nueva entra desde el lado contrario, con la misma velocidad.
    vibrar(6);
    animVista = resorte({ desde: dx, hasta: -dir * ancho, velocidad: v, amortiguacion: 1, respuesta: 0.22,
      alCambiar: (x) => { pintarDesliz(x, ancho); if (Math.abs(x) >= ancho * 0.92) cambio(); }, alTerminar: () => cambio() });
    let hecho = false;
    function cambio() {
      if (hecho) return; hecho = true; animVista?.parar();
      velDeslizar = v;
      irA(VISTAS[i + dir][0], false, dir * ancho * 0.55);
    }
  };
  zona.addEventListener("touchend", soltar);
  zona.addEventListener("touchcancel", soltar);
}

alVolver((e) => { if (carta && $("#vista")) irA(e.state?.vista || "productos", true); });

function pintarVista(sinAnimacion = false) {
  $("#titulo-vista").textContent = { productos: carta.nombre || "Productos", categorias: "Categorías", negocio: "Tu negocio", facturacion: "Facturación", compartir: "Compartir" }[vista];
  $$(".ver-carta, #ver-carta-movil").forEach((a) => (a.href = D.enlaceCarta(carta.slug, carta.dominio)));
  const v = $("#vista");
  if (sinAnimacion) v.className = ""; else { v.className = "entra-vista"; void v.offsetWidth; }
  ({ productos: vistaProductos, categorias: vistaCategorias, negocio: vistaNegocio, facturacion: vistaFacturacion, compartir: vistaCompartir })[vista](v);
}

// Qué falta para poder compartir la carta. Cada línea lleva al lugar donde se arregla.
function avisoPendientes() {
  const p = D.pendientes(carta);
  if (!p.length) return "";
  return `<div class="pendientes" role="status">
    <div class="pendientes-titulo"><span aria-hidden="true">⚠️</span><strong>Antes de compartir tu carta</strong></div>
    ${p.map((x) => `<button class="pendiente" data-ir="${x.ir}"><span>${esc(x.texto)}</span><svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button>`).join("")}
  </div>`;
}

// ---------- Productos ----------
function vistaProductos(v) {
  const t = filtro.toLowerCase();
  const visibles = (p) => !t || (p.nombre + " " + (p.descripcion || "")).toLowerCase().includes(t);
  const sinCat = carta.productos.filter((p) => !carta.categorias.some((c) => c.id === p.categoriaId));
  const bloques = [...carta.categorias.map((c) => ({ c, ps: carta.productos.filter((p) => p.categoriaId === c.id && visibles(p)) })),
    ...(sinCat.length ? [{ c: { id: "", nombre: "Sin categoría" }, ps: sinCat.filter(visibles) }] : [])];

  v.innerHTML = `
    ${avisoPendientes()}
    ${limite < D.MAX_PRODUCTOS ? `<p class="ayuda" style="margin:0 4px 10px">${carta.productos.length} de ${limite} productos de tu plan</p>` : ""}
    ${bloqueBanners()}
    ${carta.productos.length ? `
    <div class="herramientas">
      <label class="buscar">${I.buscar}<span class="solo-lector">Buscar producto</span><input class="entrada" id="filtro" type="search" placeholder="Buscar producto" value="${esc(filtro)}" /></label>
    </div>` : ""}
    <div id="lista-productos">
    ${!carta.productos.length ? `
      <div class="vacio"><div class="estado-emoji">🍔</div><strong>Aún no tienes productos</strong>Agrega tu primer plato con foto, precio y variantes.<br>
      <button class="boton" data-nuevo>${I.mas} Agregar producto</button></div>` :
    bloques.filter((b) => b.ps.length).map(({ c, ps }) => `
      <section class="grupo-lista"><h2><span>${esc(c.nombre)}</span><span>${ps.length}</span></h2>
        <div class="tarjeta">${ps.map(filaProducto).join("")}</div>
      </section>`).join("") || `<div class="vacio"><strong>Sin resultados</strong>Prueba con otra palabra.</div>`}
    </div>
    ${carta.productos.length ? `<button class="boton fab" data-nuevo>${I.mas} Producto</button>` : ""}`;

  v.onclick = (e) => {
    if (e.target.closest(".interruptor")) return;
    if (e.target.closest("[data-nuevo]")) return editarProducto(null);
    const bn = e.target.closest("[data-banner]"); if (bn) return editarBanner(bn.dataset.banner || null);
    const ir = e.target.closest("[data-ir]"); if (ir) return irA(ir.dataset.ir);
    const f = e.target.closest("[data-editar]"); if (f) editarProducto(f.dataset.editar);
  };
  v.onkeydown = (e) => { const f = e.target.closest("[data-editar]"); if (f && (e.key === "Enter" || e.key === " ") && e.target === f) { e.preventDefault(); editarProducto(f.dataset.editar); } };
  v.onchange = (e) => {
    const sw = e.target.closest("[data-disponible]"); if (!sw) return;
    const p = carta.productos.find((x) => x.id === sw.dataset.disponible);
    p.disponible = sw.checked; vibrar(6);
    sw.closest(".fila").classList.toggle("apagada", !p.disponible);
    sw.closest(".fila").querySelector("small").innerHTML = detalleFila(p);
    guardar();
  };
  const fi = $("#filtro");
  if (fi) fi.oninput = () => { filtro = fi.value; const pos = fi.selectionStart; vistaProductos(v); const n = $("#filtro"); n.focus(); n.setSelectionRange(pos, pos); };
}

function detalleFila(p) {
  const nv = (p.grupos || []).length;
  return `<span class="precio">${m(p.precio)}</span>${nv ? ` · ${nv} ${nv === 1 ? "grupo" : "grupos"} de variantes` : ""}${p.destacado ? ' · <span class="estrella">★ Destacado</span>' : ""}${p.disponible === false ? " · Agotado" : ""}`;
}

function filaProducto(p) {
  return `
    <div class="fila fila-click ${p.disponible === false ? "apagada" : ""}" data-editar="${p.id}" role="button" tabindex="0" aria-label="Editar ${esc(p.nombre)}">
      ${p.imagen ? `<img class="mini" src="${esc(p.imagen)}" alt="" loading="lazy" />` : `<div class="mini">${I.foto}</div>`}
      <div class="fila-texto"><strong>${esc(p.nombre)}</strong><small>${detalleFila(p)}</small></div>
      <label class="interruptor" title="Disponible"><input type="checkbox" data-disponible="${p.id}" ${p.disponible !== false ? "checked" : ""} aria-label="Disponible: ${esc(p.nombre)}" /><span></span></label>
    </div>`;
}

// ---------- Banners de promociones ----------
// Fila horizontal arriba de los productos. En la carta salen como carrusel: imagen grande y poco texto al costado.
function bloqueBanners() {
  const bs = carta.banners || [];
  return `<section class="banners-admin" aria-label="Banners de promociones">
    <div class="banners-cab"><h2>Banners de promociones</h2><span>${bs.length}/${D.MAX_BANNERS}</span></div>
    <div class="banners-fila">
      ${bs.map((b) => `<button class="banner-mini ${b.activo === false ? "apagado" : ""}" data-banner="${b.id}" aria-label="Editar banner ${esc(b.titulo || "")}">
        <img src="${esc(b.imagen)}" alt="" loading="lazy" decoding="async" />
        <span>${esc(b.titulo || "Sin título")}${b.activo === false ? " · oculto" : ""}</span></button>`).join("")}
      ${bs.length < D.MAX_BANNERS ? `<button class="banner-mini banner-nuevo" data-banner="">${I.mas}<span>Agregar banner</span></button>` : ""}
    </div>
  </section>`;
}

function editarBanner(id) {
  carta.banners ||= [];
  const original = id ? carta.banners.find((b) => b.id === id) : null;
  const b = original ? structuredClone(original) : { id: D.nuevoId("b"), imagen: "", titulo: "", texto: "", productoId: "", activo: true };
  const hoja = $("#hoja-editor"), cuerpo = $("#he-cuerpo"), pie = $("#he-pie");
  const pintar = () => {
    cuerpo.innerHTML = `
      <div class="he-cabecera hoja-cabecera-arrastre">
        <h2 class="titulo-l" id="he-titulo">${original ? "Editar banner" : "Nuevo banner"}</h2>
        <button class="boton-icono" data-cerrar aria-label="Cerrar">${I.cerrar}</button>
      </div>
      <div class="he-cuerpo">
        <label class="subir subir-banner ${b.imagen ? "tiene" : ""}">
          ${b.imagen ? `<img src="${esc(b.imagen)}" alt="" />` : ""}
          <span class="subir-texto">${I.foto}Imagen del banner<small class="texto-2" style="font-weight:500">Horizontal, por ejemplo 1200 × 600</small></span>
          <input type="file" accept="image/*" aria-label="Imagen del banner" />
        </label>
        <label class="campo"><span>Título corto (opcional)</span><input class="entrada" data-b="titulo" value="${esc(b.titulo)}" maxlength="40" placeholder="Ej.: 2x1 los martes" /></label>
        <label class="campo"><span>Texto (opcional)</span><input class="entrada" data-b="texto" value="${esc(b.texto)}" maxlength="90" placeholder="Ej.: Solo por delivery, hasta las 10 p. m." /></label>
        <label class="campo"><span>Al tocarlo abre</span>
          <select class="entrada" data-b="productoId"><option value="">Nada (solo aviso)</option>
            ${carta.productos.map((p) => `<option value="${p.id}" ${p.id === b.productoId ? "selected" : ""}>${esc(p.nombre)}</option>`).join("")}</select></label>
        <div class="fila-ajuste"><div><strong>Mostrar en la carta</strong><small>Apágalo para guardarlo sin que se vea</small></div>
          <label class="interruptor"><input type="checkbox" data-b="activo" ${b.activo !== false ? "checked" : ""} aria-label="Mostrar en la carta" /><span></span></label></div>
      </div>`;
  };
  pintar();
  pie.innerHTML = `<div class="he-pie">
    ${original ? `<button class="boton boton-borrar" data-borrar aria-label="Eliminar banner">${I.basura}</button>` : ""}
    <button class="boton" data-guardar>${original ? "Guardar cambios" : "Agregar banner"}</button></div>`;
  cuerpo.oninput = (e) => { const t = e.target; if (t.dataset.b && t.type !== "checkbox") b[t.dataset.b] = t.value; };
  cuerpo.onchange = (e) => {
    const t = e.target;
    if (t.dataset.b === "activo") { b.activo = t.checked; vibrar(5); }
    if (t.dataset.b === "productoId") b.productoId = t.value;
    if (t.type === "file" && t.files[0]) subirA(t.closest(".subir"), t.files[0], (url) => { b.imagen = url; });
  };
  cuerpo.onclick = (e) => { if (e.target.closest("[data-cerrar]")) ctrl.cerrar(); };
  conectarArrastre(cuerpo, (file, zona) => subirA(zona, file, (url) => { b.imagen = url; }));
  pie.onclick = async (e) => {
    if (e.target.closest("[data-borrar]")) {
      if (!(await confirmar("¿Eliminar este banner?", "Se quitará de tu carta.", "Eliminar"))) return;
      carta.banners = carta.banners.filter((x) => x.id !== original.id);
      guardar(true); ctrl.cerrar(); pintarVista(true); aviso("Banner eliminado"); return;
    }
    if (!e.target.closest("[data-guardar]")) return;
    if (cuerpo.querySelector(".subir.subiendo")) return aviso("Espera a que termine de subir la imagen", "error");
    if (!b.imagen) { cuerpo.querySelector(".subir")?.classList.add("invalida"); vibrar([10, 40, 10]); return aviso("Sube la imagen del banner", "error"); }
    b.titulo = b.titulo.trim(); b.texto = b.texto.trim();
    if (original) Object.assign(original, b); else carta.banners.push(b);
    guardar(true); vibrar(12); ctrl.cerrar(); pintarVista(true);
    aviso(original ? "Banner guardado" : "Banner agregado");
  };
  cuerpo.scrollTop = 0;
  const ctrl = abrirHoja(hoja);
}

// ---------- Editor de producto ----------
function editarProducto(id) {
  const original = id ? carta.productos.find((p) => p.id === id) : null;
  const p = original ? structuredClone(original) : {
    id: D.nuevoId("p"), categoriaId: carta.categorias[0]?.id || "", nombre: "", descripcion: "", precio: "",
    imagen: "", disponible: true, destacado: false, grupos: [],
  };
  const hoja = $("#hoja-editor"), cuerpo = $("#he-cuerpo"), pie = $("#he-pie");

  const pintar = () => {
    const st = cuerpo.scrollTop;
    cuerpo.innerHTML = `
      <div class="he-cabecera hoja-cabecera-arrastre">
        <h2 class="titulo-l" id="he-titulo">${original ? "Editar producto" : "Nuevo producto"}</h2>
        <button class="boton-icono" data-cerrar aria-label="Cerrar">${I.cerrar}</button>
      </div>
      <div class="he-cuerpo">
        <label class="subir subir-foto ${p.imagen ? "tiene" : ""}" data-subir="imagen">
          ${p.imagen ? `<img src="${esc(p.imagen)}" alt="" />` : ""}
          <span class="subir-texto">${I.foto}Agregar foto<small class="texto-2" style="font-weight:500">Toca o arrastra una imagen</small></span>
          <input type="file" accept="image/*" aria-label="Foto del producto" />
          ${p.imagen ? `<button type="button" class="boton-icono subir-quitar" data-quitar-imagen aria-label="Quitar foto">${I.cerrar}</button>` : ""}
        </label>
        <label class="campo"><span>Nombre</span><input class="entrada" data-p="nombre" value="${esc(p.nombre)}" placeholder="Ej.: Lomo saltado" maxlength="60" /></label>
        <label class="campo"><span>Descripción</span><textarea class="entrada" data-p="descripcion" rows="2" maxlength="180" placeholder="Qué lleva, para cuántos es…">${esc(p.descripcion)}</textarea></label>
        <div class="doble">
          <label class="campo"><span>Precio base</span>
            <div class="con-prefijo"><span>${esc(carta.moneda)}</span><input class="entrada" data-p="precio" inputmode="decimal" value="${p.precio === "" ? "" : esc(p.precio)}" placeholder="0.00" /></div>
          </label>
          <label class="campo"><span>Categoría</span>
            <select class="entrada" data-p="categoriaId">${carta.categorias.map((c) => `<option value="${c.id}" ${c.id === p.categoriaId ? "selected" : ""}>${esc(c.nombre)}</option>`).join("")}</select>
          </label>
        </div>
        <div class="tarjeta" style="padding:6px 16px;box-shadow:none;background:var(--superficie-2)">
          <div class="fila-ajuste"><div><strong>Disponible</strong><small>Si lo apagas, sale como agotado</small></div><label class="interruptor"><input type="checkbox" data-p="disponible" ${p.disponible !== false ? "checked" : ""} /><span></span></label></div>
          <div class="fila-ajuste" style="border-top:1px solid var(--linea)"><div><strong>Destacado</strong><small>Aparece arriba, en grande</small></div><label class="interruptor"><input type="checkbox" data-p="destacado" ${p.destacado ? "checked" : ""} /><span></span></label></div>
        </div>

        <div>
          <h3 class="titulo-m">Variantes</h3>
          <p class="ayuda" style="margin:2px 0 10px">Tamaños, extras, cremas… El precio de cada opción se suma solo.</p>
          <div style="display:grid;gap:12px">${p.grupos.map(grupoHTML).join("")}</div>
          <div class="plantillas" style="margin-top:12px">
            <span>Agregar:</span>
            ${Object.keys(PLANTILLAS).map((k) => `<button type="button" class="ficha" data-plantilla="${k}">${k}</button>`).join("")}
            <button type="button" class="ficha" data-plantilla="">+ Otro</button>
          </div>
        </div>
      </div>`;
    cuerpo.scrollTop = st;
  };

  const grupoHTML = (g) => `
    <div class="grupo-var" data-grupo="${g.id}">
      <div class="grupo-var-cab">
        <input class="entrada" data-g="nombre" value="${esc(g.nombre)}" placeholder="Nombre del grupo (ej.: Tamaño)" aria-label="Nombre del grupo" />
        <button type="button" class="quitar" data-quitar-grupo aria-label="Quitar grupo">${I.basura}</button>
      </div>
      <div class="segmentado" role="group" aria-label="Cuántas puede elegir">
        <button type="button" data-tipo="unico" aria-pressed="${g.tipo !== "multiple"}">Elige 1</button>
        <button type="button" data-tipo="multiple" aria-pressed="${g.tipo === "multiple"}">Elige varias</button>
      </div>
      <div class="fila-ajuste"><div><strong>Obligatorio</strong><small>El cliente no puede seguir sin elegir</small></div><label class="interruptor"><input type="checkbox" data-g="obligatorio" ${g.obligatorio ? "checked" : ""} /><span></span></label></div>
      ${g.tipo === "multiple" ? `<div class="max-fila"><span>Máximo que puede elegir</span>
        <div class="contador"><button type="button" data-max="-1" aria-label="Menos">−</button><output>${g.max || g.opciones.length || 1}</output><button type="button" data-max="1" aria-label="Más">+</button></div></div>` : ""}
      <div class="opciones-var">
        ${g.opciones.map((o) => `
          <div class="opcion-var" data-opcion="${o.id}">
            <input class="entrada" data-o="nombre" value="${esc(o.nombre)}" placeholder="Opción" aria-label="Nombre de la opción" />
            <label class="mas-precio"><span>+ ${esc(carta.moneda)}</span><input class="entrada" data-o="precio" inputmode="decimal" value="${Number(o.precio) ? esc(o.precio) : ""}" placeholder="0" aria-label="Precio extra" /></label>
            <button type="button" class="quitar" data-quitar-opcion aria-label="Quitar opción">${I.cerrar}</button>
          </div>`).join("")}
      </div>
      <button type="button" class="boton-texto" data-nueva-opcion>${I.mas.replace("<svg", '<svg style="width:18px;height:18px"')} Agregar opción</button>
    </div>`;

  pintar();
  pie.innerHTML = `<div class="he-pie">
    ${original ? `<button class="boton boton-borrar" data-borrar aria-label="Eliminar producto">${I.basura}</button>` : ""}
    <button class="boton" data-guardar>${original ? "Guardar cambios" : "Agregar a la carta"}</button></div>`;

  const grupoDe = (el) => p.grupos.find((g) => g.id === el.closest("[data-grupo]")?.dataset.grupo);
  const num = (v) => { const n = parseFloat(String(v).replace(",", ".")); return isNaN(n) ? 0 : Math.round(n * 100) / 100; };

  cuerpo.oninput = (e) => {
    const t = e.target;
    if (t.dataset.p && t.type !== "checkbox") p[t.dataset.p] = t.dataset.p === "precio" ? t.value : t.value;
    const g = grupoDe(t);
    if (g && t.dataset.g === "nombre") g.nombre = t.value;
    if (g && t.dataset.o) { const o = g.opciones.find((x) => x.id === t.closest("[data-opcion]").dataset.opcion); o[t.dataset.o] = t.dataset.o === "precio" ? num(t.value) : t.value; }
    t.classList.remove("invalida");
  };
  cuerpo.onchange = (e) => {
    const t = e.target;
    if (t.type === "checkbox" && t.dataset.p) { p[t.dataset.p] = t.checked; vibrar(5); }
    if (t.type === "checkbox" && t.dataset.g) { grupoDe(t).obligatorio = t.checked; vibrar(5); }
    if (t.tagName === "SELECT") p.categoriaId = t.value;
    if (t.type === "file" && t.files[0]) subirA(t.closest(".subir"), t.files[0], (url) => { p.imagen = url; pintar(); });
  };
  cuerpo.onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.cerrar !== undefined) return ctrl.cerrar();
    if (b.dataset.quitarImagen !== undefined) { e.preventDefault(); p.imagen = ""; return pintar(); }
    if (b.dataset.plantilla !== undefined) {
      const pl = PLANTILLAS[b.dataset.plantilla];
      const g = { id: D.nuevoId("g"), nombre: b.dataset.plantilla || "", tipo: pl?.tipo || "unico", obligatorio: pl?.obligatorio ?? false, max: pl?.max || 0,
        opciones: (pl?.opciones || [["", 0]]).map(([n, pr]) => ({ id: D.nuevoId("o"), nombre: n, precio: pr })) };
      p.grupos.push(g); vibrar(6); pintar();
      const el = cuerpo.querySelector(`[data-grupo="${g.id}"]`);
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      if (!g.nombre) el.querySelector("[data-g=nombre]").focus({ preventScroll: true });
      return;
    }
    const g = grupoDe(b); if (!g) return;
    if (b.dataset.quitarGrupo !== undefined) { p.grupos = p.grupos.filter((x) => x !== g); vibrar(6); return pintar(); }
    if (b.dataset.tipo) { g.tipo = b.dataset.tipo; if (g.tipo === "multiple" && !g.max) g.max = g.opciones.length; vibrar(4); return pintar(); }
    if (b.dataset.max) { g.max = Math.max(1, Math.min(g.opciones.length || 1, (g.max || g.opciones.length) + Number(b.dataset.max))); return pintar(); }
    if (b.dataset.nuevaOpcion !== undefined) {
      const o = { id: D.nuevoId("o"), nombre: "", precio: 0 }; g.opciones.push(o); pintar();
      cuerpo.querySelector(`[data-opcion="${o.id}"] input`).focus(); return;
    }
    if (b.dataset.quitarOpcion !== undefined) { g.opciones = g.opciones.filter((o) => o.id !== b.closest("[data-opcion]").dataset.opcion); g.max = Math.min(g.max || 99, g.opciones.length) || 0; return pintar(); }
  };
  conectarArrastre(cuerpo, (file, zona) => subirA(zona, file, (url) => { p.imagen = url; pintar(); }));

  pie.onclick = async (e) => {
    if (e.target.closest("[data-borrar]")) {
      if (!(await confirmar(`¿Eliminar «${original.nombre}»?`, "Se quitará de tu carta. No se puede deshacer."))) return;
      carta.productos = carta.productos.filter((x) => x.id !== original.id);
      guardar(true); ctrl.cerrar(); pintarVista(); aviso("Producto eliminado"); return;
    }
    if (!e.target.closest("[data-guardar]")) return;
    // Validación en línea
    const errores = [];
    p.nombre = p.nombre.trim();
    if (!p.nombre) errores.push(["[data-p=nombre]", "Ponle un nombre"]);
    const precioNum = parseFloat(String(p.precio).replace(",", "."));
    if (String(p.precio).trim() === "" || isNaN(precioNum)) errores.push(["[data-p=precio]", "Escribe el precio"]);
    else if (precioNum < 0 || precioNum > 99999) errores.push(["[data-p=precio]", "Ese precio no es válido"]);
    else if (precioNum === 0 && !p.grupos.some((g) => g.obligatorio && g.opciones.some((o) => Number(o.precio) > 0)))
      errores.push(["[data-p=precio]", "El precio no puede ser 0. Si cambia según el tamaño, pon el precio más bajo."]);
    if (!original && carta.productos.length >= limite) errores.push(["[data-p=nombre]", limite < D.MAX_PRODUCTOS
      ? `Tu plan permite ${limite} productos. Escríbenos para pasarte a un plan con más.` : `Llegaste al máximo de ${limite} productos`]);
    if (p.nombre && carta.productos.some((x) => x.id !== p.id && x.categoriaId === p.categoriaId && x.nombre.trim().toLowerCase() === p.nombre.toLowerCase()))
      errores.push(["[data-p=nombre]", "Ya tienes un producto con ese nombre en esta categoría"]);
    if (!carta.categorias.length) errores.push(["[data-p=categoriaId]", "Primero crea una categoría"]);
    // Los grupos totalmente vacíos se descartan sin molestar; los a medias se marcan.
    const llenas = (g) => g.opciones.filter((o) => String(o.nombre).trim());
    p.grupos = p.grupos.filter((g) => g.nombre.trim() || llenas(g).length);
    p.grupos.forEach((g) => {
      if (!g.nombre.trim()) errores.push([`[data-grupo="${g.id}"] [data-g=nombre]`, "Ponle nombre al grupo"]);
      else if (!llenas(g).length) errores.push([`[data-grupo="${g.id}"] [data-o=nombre]`, `Agrega al menos una opción en «${g.nombre.trim()}»`]);
    });
    if (errores.length) {
      errores.forEach(([s]) => cuerpo.querySelector(s)?.classList.add("invalida"));
      const primero = cuerpo.querySelector(errores[0][0]);
      primero?.scrollIntoView({ block: "center", behavior: "smooth" }); primero?.focus({ preventScroll: true });
      aviso(errores[0][1], "error"); vibrar([10, 40, 10]); return;
    }
    p.precio = num(p.precio);
    p.grupos.forEach((g) => { g.nombre = g.nombre.trim(); g.opciones = llenas(g).map((o) => ({ ...o, nombre: o.nombre.trim() })); });
    p.grupos.forEach((g) => { if (g.tipo !== "multiple") g.max = 1; else g.max = Math.min(g.max || g.opciones.length, g.opciones.length); });
    if (original) Object.assign(original, p); else carta.productos.push(p);
    guardar(true); vibrar(12); ctrl.cerrar(); pintarVista();
    aviso(original ? "Cambios guardados" : "Producto agregado");
  };

  cuerpo.scrollTop = 0;
  const ctrl = abrirHoja(hoja);
  if (!original) setTimeout(() => cuerpo.querySelector("[data-p=nombre]")?.focus({ preventScroll: true }), 420);
}

// ---------- Subida de imágenes ----------
async function subirA(zona, file, alListo) {
  if (!file.type.startsWith("image/")) { aviso("Ese archivo no es una imagen", "error"); return; }
  if (file.size > 15 * 1024 * 1024) { aviso("La imagen pesa más de 15 MB", "error"); return; }
  zona.classList.add("subiendo");
  // vista previa inmediata mientras sube
  const previa = URL.createObjectURL(file);
  let img = zona.querySelector("img"); if (!img) { img = document.createElement("img"); img.alt = ""; zona.prepend(img); }
  img.src = previa; zona.classList.add("tiene");
  try { const url = await D.subirImagen(file, usuario.uid); alListo(url); }
  catch (e) { console.error(e); aviso("No se pudo subir la imagen", "error"); zona.classList.remove("tiene"); img.remove(); }
  finally { zona.classList.remove("subiendo"); URL.revokeObjectURL(previa); }
}
function conectarArrastre(cont, alSoltar) {
  cont.ondragover = (e) => { const z = e.target.closest(".subir"); if (!z) return; e.preventDefault(); z.classList.add("encima"); };
  cont.ondragleave = (e) => e.target.closest(".subir")?.classList.remove("encima");
  cont.ondrop = (e) => { const z = e.target.closest(".subir"); if (!z) return; e.preventDefault(); z.classList.remove("encima"); const f = e.dataTransfer.files[0]; if (f) alSoltar(f, z); };
}

// ---------- Categorías ----------
function vistaCategorias(v) {
  const cuenta = (id) => carta.productos.filter((p) => p.categoriaId === id).length;
  v.innerHTML = `
    <p class="texto-2" style="margin:4px 4px 14px">El orden de aquí es el orden en tu carta.</p>
    <div class="tarjeta">${carta.categorias.map((c, i) => `
      <div class="cat-fila" data-cat="${c.id}">
        <input class="entrada" value="${esc(c.nombre)}" aria-label="Nombre de la categoría" maxlength="40" />
        <span class="cat-conteo">${cuenta(c.id)} ${cuenta(c.id) === 1 ? "producto" : "productos"}</span>
        <button class="flecha" data-mover="-1" ${i === 0 ? "disabled" : ""} aria-label="Subir">${I.arriba}</button>
        <button class="flecha" data-mover="1" ${i === carta.categorias.length - 1 ? "disabled" : ""} aria-label="Bajar">${I.abajo}</button>
        <button class="quitar" data-borrar-cat aria-label="Eliminar categoría">${I.basura}</button>
      </div>`).join("") || '<div class="vacio">Aún no tienes categorías.</div>'}
    </div>
    <form class="nueva-cat" id="nueva-cat">
      <input class="entrada" name="nombre" placeholder="Nueva categoría (ej.: Bebidas)" maxlength="40" aria-label="Nueva categoría" />
      <button class="boton" type="submit">Agregar</button>
    </form>`;
  v.oninput = (e) => { const f = e.target.closest("[data-cat]"); if (!f) return; carta.categorias.find((c) => c.id === f.dataset.cat).nombre = e.target.value; guardar(); };
  v.onclick = async (e) => {
    const b = e.target.closest("button"); const f = b?.closest("[data-cat]"); if (!f) return;
    const i = carta.categorias.findIndex((c) => c.id === f.dataset.cat);
    if (b.dataset.mover) {
      const j = i + Number(b.dataset.mover);
      [carta.categorias[i], carta.categorias[j]] = [carta.categorias[j], carta.categorias[i]];
      vibrar(5); guardar(); vistaCategorias(v);
      v.querySelector(`[data-cat="${carta.categorias[j].id}"] [data-mover="${b.dataset.mover}"]`)?.focus();
    }
    if (b.dataset.borrarCat !== undefined) {
      const c = carta.categorias[i], n = cuenta(c.id);
      if (n) { aviso(`Primero mueve o borra sus ${n} productos`, "error"); vibrar([10, 40, 10]); return; }
      if (!(await confirmar(`¿Eliminar «${c.nombre}»?`, "La categoría está vacía."))) return;
      carta.categorias.splice(i, 1); guardar(); vistaCategorias(v);
    }
  };
  $("#nueva-cat").onsubmit = (e) => {
    e.preventDefault(); const n = e.target.nombre.value.trim(); if (!n) return e.target.nombre.focus();
    carta.categorias.push({ id: D.nuevoId("c"), nombre: n }); guardar(); vibrar(8); vistaCategorias(v); aviso("Categoría agregada");
    $("#nueva-cat input").focus();
  };
}

// ---------- Negocio ----------
function vistaNegocio(v) {
  const c = carta;
  const pagos = [...new Set([...PAGOS_SUGERIDOS, ...(c.pagos || [])])];
  v.innerHTML = `
    <section class="seccion-form"><h2>Imagen</h2><div class="tarjeta">
      <div class="imagenes-negocio">
        <label class="subir subir-logo ${c.logo ? "tiene" : ""}" data-campo-img="logo">
          ${c.logo ? `<img src="${esc(c.logo)}" alt="" />` : ""}<span class="subir-texto">${I.foto}Logo</span><input type="file" accept="image/*" aria-label="Logo" />
        </label>
        <label class="subir subir-portada ${c.portada ? "tiene" : ""}" data-campo-img="portada">
          ${c.portada ? `<img src="${esc(c.portada)}" alt="" />` : ""}<span class="subir-texto">${I.foto}Foto de portada</span><input type="file" accept="image/*" aria-label="Foto de portada" />
        </label>
      </div>
      <div class="campo"><span>Color de tu carta</span>
        <div class="colores">${COLORES.map((k) => `<button class="color" data-color="${k}" style="background:${k}" aria-label="Color ${k}" aria-pressed="${k.toLowerCase() === (c.color || "").toLowerCase()}"></button>`).join("")}
          <label class="color-propio" title="Otro color"><input type="color" value="${esc(c.color || "#00c389")}" data-color-propio aria-label="Otro color" /></label>
        </div>
      </div>
    </div></section>

    <section class="seccion-form"><h2>Datos</h2><div class="tarjeta">
      <label class="campo"><span>Nombre del negocio</span><input class="entrada" data-c="nombre" value="${esc(c.nombre)}" maxlength="50" /></label>
      <label class="campo"><span>Descripción corta</span><textarea class="entrada" data-c="descripcion" rows="2" maxlength="140" placeholder="Ej.: Pollo a la brasa al carbón desde 1998">${esc(c.descripcion)}</textarea></label>
      <div class="doble">
        <label class="campo"><span>Horario</span><input class="entrada" data-c="horario" value="${esc(c.horario)}" placeholder="Lun a dom · 12:00 – 23:00" /></label>
        <label class="campo"><span>Dirección</span><input class="entrada" data-c="direccion" value="${esc(c.direccion)}" placeholder="Av. Principal 123, distrito" /></label>
      </div>
    </div></section>

    <section class="seccion-form"><h2>Pedidos por WhatsApp</h2><div class="tarjeta">
      <label class="campo"><span>Número de WhatsApp</span>
        <div class="con-prefijo"><span>+</span><input class="entrada" data-c="whatsapp" inputmode="tel" autocomplete="tel" value="${esc(D.normalizarWhatsapp(c.whatsapp))}" placeholder="51 999 888 777" /></div>
      </label>
      <p class="estado-slug" id="estado-wa">${c.whatsapp ? (D.whatsappValido(c.whatsapp) ? `<span style="color:#1f9d48">✓ Los pedidos llegan a ${esc(D.formatoWhatsapp(c.whatsapp))}</span>` : '<span style="color:var(--peligro)">Este número no parece válido.</span>') : ""}</p>
      <p class="ayuda">En Perú puedes escribir solo los 9 dígitos de tu celular; agregamos el 51.</p>
    </div></section>

    <section class="seccion-form"><h2>Formas de entrega</h2><div class="tarjeta">
      <p class="ayuda" style="margin:0">Activa solo lo que sí haces. Tus clientes verán únicamente estas opciones.</p>
      <div class="fila-ajuste"><div><strong>🛵 Delivery</strong><small>Llevas el pedido a la dirección del cliente</small></div><label class="interruptor"><input type="checkbox" data-entrega="delivery" ${c.entrega?.delivery ? "checked" : ""} aria-label="Delivery" /><span></span></label></div>
      ${c.entrega?.delivery ? `<label class="campo"><span>Costo de delivery</span><div class="con-prefijo"><span>${esc(c.moneda)}</span><input class="entrada" data-c="costoDelivery" inputmode="decimal" value="${Number(c.costoDelivery) || ""}" placeholder="0 = lo confirmas por WhatsApp" /></div></label>` : ""}
      <div class="fila-ajuste" style="border-top:1px solid var(--linea)"><div><strong>🛍️ Recojo en local</strong><small>El cliente pasa a recoger</small></div><label class="interruptor"><input type="checkbox" data-entrega="recojo" ${c.entrega?.recojo ? "checked" : ""} aria-label="Recojo en local" /><span></span></label></div>
      <div class="fila-ajuste" style="border-top:1px solid var(--linea)"><div><strong>🍽️ Pedido en mesa</strong><small>Para clientes que escanean el QR dentro de tu local</small></div><label class="interruptor"><input type="checkbox" data-entrega="mesa" ${c.entrega?.mesa ? "checked" : ""} aria-label="Pedido en mesa" /><span></span></label></div>
    </div></section>

    <section class="seccion-form"><h2>Pagos</h2><div class="tarjeta">
      <div class="campo"><span>Formas de pago que aceptas</span>
        <div class="fichas">${pagos.map((pg) => `<button class="ficha" data-pago="${esc(pg)}" aria-pressed="${(c.pagos || []).includes(pg)}">${esc(pg)}</button>`).join("")}</div>
      </div>
      <label class="campo"><span>Moneda</span>
        <select class="entrada" data-c="moneda">${["S/", "$", "€", "Bs", "Q", "₡"].map((x) => `<option ${x === c.moneda ? "selected" : ""}>${x}</option>`).join("")}</select>
      </label>
    </div></section>

    <section class="seccion-form"><h2>Enlace</h2><div class="tarjeta">
      <label class="campo"><span>Dirección de tu carta</span>
        <div class="con-prefijo"><span>${location.host}/c/</span><input class="entrada" id="slug" value="${esc(c.slug)}" ${D.MODO_DEMO ? "" : "disabled"} autocapitalize="off" spellcheck="false" /></div>
      </label>
      <p class="estado-slug" id="estado-slug"></p>
      <button class="boton boton-sec" id="cambiar-slug" hidden>Usar este enlace</button>
      <p class="ayuda">${D.MODO_DEMO ? "Si lo cambias, el enlace y el QR anteriores dejan de funcionar." : "Tu enlace lo asigna Geinz y está ligado a tu plan. Si necesitas cambiarlo, escríbenos."}</p>
    </div></section>

    <section class="seccion-form"><h2>Estado</h2><div class="tarjeta">
      <div class="fila-ajuste"><div><strong>Carta activa</strong><small>Apágala si cierras por vacaciones</small></div><label class="interruptor"><input type="checkbox" data-c="activa" ${c.activa !== false ? "checked" : ""} /><span></span></label></div>
    </div></section>`;

  v.oninput = (e) => {
    const t = e.target, k = t.dataset.c; if (!k || t.type === "checkbox") return;
    if (k === "whatsapp") { const d = t.value.replace(/\D/g, ""); if (d !== t.value) t.value = d; c.whatsapp = d; t.classList.remove("invalida"); $("#estado-wa").innerHTML = ""; }
    else if (k === "costoDelivery") c.costoDelivery = Math.min(999, Math.max(0, parseFloat(t.value.replace(",", ".")) || 0));
    else c[k] = t.value;
    if (k === "nombre" && vista === "productos") $("#titulo-vista").textContent = c.nombre;
    guardar();
  };
  v.onchange = (e) => {
    const t = e.target;
    if (t.dataset.c === "activa") { c.activa = t.checked; vibrar(6); guardar(); aviso(t.checked ? "Tu carta está activa" : "Carta en pausa: los clientes verán un aviso"); }
    if (t.dataset.c === "moneda") { c.moneda = t.value; guardar(); }
    if (t.dataset.c === "whatsapp") {
      // Al salir del campo: se completa el 51 y se dice si el número sirve.
      c.whatsapp = D.normalizarWhatsapp(t.value); t.value = c.whatsapp;
      const ok = D.whatsappValido(c.whatsapp), el = $("#estado-wa");
      t.classList.toggle("invalida", !!c.whatsapp && !ok);
      el.innerHTML = !c.whatsapp ? '<span style="color:var(--peligro)">Sin tu WhatsApp no te pueden llegar pedidos.</span>'
        : ok ? `<span style="color:#1f9d48">✓ Los pedidos llegan a ${esc(D.formatoWhatsapp(c.whatsapp))}</span>` : '<span style="color:var(--peligro)">Este número no parece válido. En Perú es un celular de 9 dígitos que empieza con 9.</span>';
      guardar();
    }
    if (t.dataset.c === "nombre") { c.nombre = c.nombre.trim(); if (!c.nombre) { aviso("Tu negocio necesita un nombre", "error"); t.classList.add("invalida"); } guardar(); }
    if (t.dataset.entrega) {
      const nuevo = { ...c.entrega, [t.dataset.entrega]: t.checked };
      // Siempre debe quedar al menos una forma de entrega; si no, el cliente no podría terminar su pedido.
      if (!nuevo.delivery && !nuevo.recojo && !nuevo.mesa) {
        t.checked = true; vibrar([10, 40, 10]); aviso("Deja al menos una forma de entrega activa", "error");
        t.closest(".fila-ajuste").animate([{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(0)" }], { duration: 300 });
        return;
      }
      c.entrega = nuevo; vibrar(5); guardar(); vistaNegocio(v);
    }
    if (t.dataset.colorPropio !== undefined) { c.color = t.value; guardar(); $$(".color", v).forEach((b) => b.setAttribute("aria-pressed", "false")); }
    if (t.type === "file" && t.files[0]) { const z = t.closest("[data-campo-img]"); subirA(z, t.files[0], (url) => { c[z.dataset.campoImg] = url; guardar(true); }); }
  };
  v.onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.color) { c.color = b.dataset.color; vibrar(4); $$(".color", v).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); guardar(); }
    if (b.dataset.pago) {
      const on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", String(on)); vibrar(4);
      c.pagos = pagos.filter((pg) => (pg === b.dataset.pago ? on : (c.pagos || []).includes(pg)));
      guardar();
    }
  };
  conectarArrastre(v, (file, z) => subirA(z, file, (url) => { c[z.dataset.campoImg] = url; guardar(true); }));

  const sl = $("#slug"), est = $("#estado-slug"), btn = $("#cambiar-slug");
  sl.oninput = () => {
    sl.value = D.slugify(sl.value); btn.hidden = true;
    revisarSlug(sl.value, est, slugGuardado);
    clearTimeout(sl._t); sl._t = setTimeout(() => { btn.hidden = !(est.dataset.ok && sl.value !== slugGuardado); }, 900);
  };
  btn.onclick = async () => {
    const nuevo = sl.value;
    if (!(await D.slugDisponible(nuevo, usuario.uid))) { est.className = "estado-slug mal"; est.textContent = "Ya está en uso"; return; }
    if (!(await confirmar("¿Cambiar el enlace?", "El enlace y el QR anteriores dejarán de funcionar.", "Cambiar", false))) return;
    btn.disabled = true;
    try {
      clearTimeout(tGuardar); await guardando;
      carta.slug = nuevo; await D.guardarCarta(carta, slugGuardado); slugGuardado = nuevo;
      btn.hidden = true; est.textContent = ""; aviso("Enlace actualizado"); marcarGuardado("ok");
    } catch (x) { console.error(x); carta.slug = slugGuardado; aviso("No se pudo cambiar el enlace", "error"); }
    btn.disabled = false;
  };
}

// ---------- Facturación (GNZ Facturador) ----------
// Se activa solo desde Geinz. Si esta cuenta ya tiene facturador, entra con el mismo correo.
let facturadores = null;
async function vistaFacturacion(v) {
  const urlFac = D.ES_LOCAL ? "/facturador/index.html" : "/facturador";
  const tarjeta = (cuerpo) => `<section class="seccion-form" style="margin-top:0"><div class="tarjeta">${cuerpo}</div></section>`;
  if (D.MODO_DEMO) {
    v.innerHTML = tarjeta(`<h2 class="titulo-m">Boletas y facturas electrónicas</h2>
      <p class="texto-2" style="margin:0">En una cuenta real, aquí aparece tu facturador cuando Geinz lo activa. Emites boletas y facturas válidas para SUNAT y las mandas por WhatsApp.</p>
      <a class="boton boton-sec" href="${urlFac}" target="_blank" rel="noopener" style="text-decoration:none">Ver el facturador</a>`);
    return;
  }
  if (facturadores === null) {
    v.innerHTML = '<div class="cargando" style="min-height:160px"><div class="giro"></div></div>';
    try { facturadores = await D.misFacturadores(); }
    catch (e) { console.error(e); facturadores = []; }
    if (vista !== "facturacion") return;
  }
  if (facturadores.length) {
    v.innerHTML = tarjeta(`<div class="aviso-lic" style="margin:0"><div><strong>Tu facturador está activo</strong><span>Emite boletas y facturas electrónicas para SUNAT.</span></div></div>
      ${facturadores.map((t) => `<div><strong>${esc(t.razon_social || t.nombre_comercial || t.tiendaId)}</strong>${t.ruc ? `<div class="texto-2 pequeno">RUC ${esc(t.ruc)}</div>` : ""}</div>`).join("")}
      <a class="boton" href="${urlFac}" target="_blank" rel="noopener" style="text-decoration:none">${I.facturacion} Abrir facturador</a>
      <p class="ayuda" style="margin:0">Entra con el mismo correo de tu carta: <b>${esc(usuario.email || "")}</b>.</p>`);
    return;
  }
  v.innerHTML = tarjeta(`<h2 class="titulo-m">Emite boletas y facturas desde tu misma cuenta</h2>
    <p class="texto-2" style="margin:0">Con el GNZ Facturador emites comprobantes electrónicos válidos para SUNAT y los mandas por WhatsApp en PDF. Entras con el mismo correo de tu carta. Lo activamos nosotros, desde <b>${soles(30)}</b> al mes.</p>
    <a class="boton boton-wa" href="${waGeinz(`Hola Geinz, quiero activar el facturador para mi carta (${carta.slug})`)}" target="_blank" rel="noopener" style="text-decoration:none">${I.wa} Quiero activar el facturador</a>
    <a class="boton boton-sec" href="${urlFac}" target="_blank" rel="noopener" style="text-decoration:none">Ver planes del facturador</a>`);
}

// ---------- Compartir ----------
function vistaCompartir(v) {
  const url = D.enlaceCarta(carta.slug, carta.dominio);
  const textoRedes = `🍽️ ¡Ya puedes pedir desde nuestra carta digital!\nMira los platos, elige y envíanos tu pedido por WhatsApp en segundos 👇\n${url}`;
  const sug = D.sugerencias(carta);
  v.innerHTML = `
    ${avisoPendientes()}
    ${!D.pendientes(carta).length && sug.length ? `<p class="sugerencias">💡 Para que se vea mejor: ${sug.map(esc).join(" · ")}.</p>` : ""}
    <div class="compartir-grid">
        <div class="tarjeta c-enlace" style="padding:18px;display:grid;gap:14px">
          <h2 class="titulo-m">Tu enlace</h2>
          <div class="enlace-caja"><code>${esc(url.replace(/^https?:\/\//, ""))}</code><button class="boton boton-peq" data-copiar="${esc(url)}">Copiar</button></div>
          <div class="acciones-compartir">
            <a class="accion wa" href="https://wa.me/?text=${encodeURIComponent(textoRedes)}" target="_blank" rel="noopener" style="text-decoration:none">${I.wa}WhatsApp</a>
            <button class="accion" data-compartir>${I.compartir}Compartir</button>
            <a class="accion" href="${esc(url)}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit">${I.ojo}Abrir</a>
          </div>
        </div>
        <div class="tarjeta c-redes" style="padding:18px;display:grid;gap:12px">
          <h2 class="titulo-m">Texto para tus redes</h2>
          <p class="texto-redes">${esc(textoRedes)}</p>
          <button class="boton boton-sec boton-peq" data-copiar="${esc(textoRedes)}" style="justify-self:start">${I.copiar} Copiar texto</button>
        </div>
        <div class="tarjeta c-vista" style="padding:18px">
          <h2 class="titulo-m" style="margin-bottom:12px">Así se ve</h2>
          <div class="vista-movil"><div class="telefono"><div class="telefono-ventana"><iframe src="${esc(url)}" title="Vista previa de tu carta" loading="lazy"></iframe></div></div></div>
        </div>
      <div class="tarjeta qr-tarjeta c-qr">
        <h2 class="titulo-m">Código QR</h2>
        <div class="qr-marco"><canvas id="qr" width="200" height="200" aria-label="Código QR de tu carta"></canvas></div>
        <p>Imprímelo para tus mesas, mostrador o volantes.</p>
        <button class="boton boton-ancho" id="bajar-qr">${I.bajar} Descargar QR</button>
      </div>
    </div>`;
  v.onclick = async (e) => {
    const ir = e.target.closest("[data-ir]"); if (ir) return irA(ir.dataset.ir);
    const cp = e.target.closest("[data-copiar]");
    if (cp) { try { await navigator.clipboard.writeText(cp.dataset.copiar); aviso("Copiado"); vibrar(8); } catch { aviso("No se pudo copiar", "error"); } }
    if (e.target.closest("[data-compartir]")) {
      try { if (navigator.share) await navigator.share({ title: carta.nombre, text: textoRedes.replace(url, "").trim(), url }); else { await navigator.clipboard.writeText(url); aviso("Enlace copiado"); } }
      catch (x) { if (x?.name !== "AbortError") aviso("No se pudo compartir", "error"); }
    }
  };
  dibujarQR(url).catch((e) => { console.error(e); $("#qr").replaceWith(Object.assign(document.createElement("p"), { textContent: "No se pudo generar el QR. Revisa tu conexión." })); });
  $("#bajar-qr").onclick = () => bajarQR(url);
}

let libQR = null;
function cargarLibQR() {
  if (window.qrcode) return Promise.resolve(window.qrcode);
  return libQR ||= new Promise((ok, mal) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js";
    s.onload = () => ok(window.qrcode); s.onerror = mal; document.head.append(s);
  });
}
async function matrizQR(texto) {
  const qrcode = await cargarLibQR();
  // Corrección «H» (30 %): aguanta el logo de Geinz en el centro y se sigue leyendo.
  const q = qrcode(0, "H"); q.addData(texto); q.make(); return q;
}
let logoGeinz = null;
const cargarLogoGeinz = () => (logoGeinz ||= new Promise((ok) => {
  const img = new Image(); img.decoding = "async";
  img.onload = () => ok(img); img.onerror = () => ok(null);
  img.src = "/carta/img/geinz-192.png";
}));
// Dibuja el QR nítido (en píxeles reales de la pantalla) con el logo de Geinz al centro.
async function dibujarQR(texto, canvas = $("#qr"), lado = 200, margen = 0, nitido = true) {
  const [q, logo] = await Promise.all([matrizQR(texto), cargarLogoGeinz()]);
  const n = q.getModuleCount();
  const dpr = nitido ? Math.min(3, window.devicePixelRatio || 1) : 1;
  const L = Math.round(lado * dpr), M = margen * dpr;
  canvas.width = canvas.height = L;
  const ctx = canvas.getContext("2d");
  const celda = (L - M * 2) / n;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, L, L); ctx.fillStyle = "#111";
  for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (q.isDark(r, col))
    ctx.fillRect(Math.floor(M + col * celda), Math.floor(M + r * celda), Math.ceil(celda), Math.ceil(celda));
  if (!logo) return;
  // Hueco blanco redondeado + logo: ~22 % del lado, dentro de lo que la corrección H recupera.
  const tam = Math.round((L - M * 2) * 0.22), borde = Math.max(4, Math.round(tam * 0.12));
  const x = Math.round((L - tam) / 2), y = x;
  const caja = (px, py, w, r) => { ctx.beginPath(); ctx.moveTo(px + r, py); ctx.arcTo(px + w, py, px + w, py + w, r); ctx.arcTo(px + w, py + w, px, py + w, r); ctx.arcTo(px, py + w, px, py, r); ctx.arcTo(px, py, px + w, py, r); ctx.closePath(); };
  ctx.fillStyle = "#fff"; caja(x - borde, y - borde, tam + borde * 2, (tam + borde * 2) * 0.26); ctx.fill();
  ctx.save(); caja(x, y, tam, tam * 0.24); ctx.clip(); ctx.drawImage(logo, x, y, tam, tam); ctx.restore();
}
async function bajarQR(url) {
  // Póster listo para imprimir: nombre del negocio + QR grande + llamado a la acción.
  const c = document.createElement("canvas"); const W = 1200, H = 1600; c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = carta.color || "#00c389"; ctx.fillRect(0, 0, W, 18);
  ctx.fillStyle = "#1d1d1f"; ctx.textAlign = "center";
  ctx.font = "800 84px -apple-system, system-ui, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText(carta.nombre, W / 2, 210, W - 160);
  ctx.fillStyle = "#6e6e73"; ctx.font = "500 44px -apple-system, system-ui, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("Escanea, mira la carta y pide por WhatsApp", W / 2, 290, W - 160);
  const qc = document.createElement("canvas"); await dibujarQR(url, qc, 860, 0, false);
  ctx.drawImage(qc, (W - 860) / 2, 380);
  ctx.fillStyle = "#1d1d1f"; ctx.font = "600 40px ui-monospace, Menlo, Consolas, monospace";
  ctx.fillText(url.replace(/^https?:\/\//, ""), W / 2, 1340, W - 160);
  ctx.fillStyle = "#a1a1a6"; ctx.font = "600 32px -apple-system, system-ui, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("Carta digital por Geinz", W / 2, 1500);
  const a = document.createElement("a"); a.download = `qr-${carta.slug}.png`; a.href = c.toDataURL("image/png"); a.click();
  aviso("QR descargado");
}

// ---------- Confirmación ----------
function confirmar(titulo, texto, si = "Eliminar", peligro = true) {
  const a = $("#alerta");
  $("#alerta-titulo").textContent = titulo; $("#alerta-texto").textContent = texto;
  const bs = $("#alerta-si"), bn = $("#alerta-no");
  bs.textContent = si; bs.className = peligro ? "peligro" : "";
  a.hidden = false; vibrar(10);
  setTimeout(() => bn.focus(), 50);
  return new Promise((ok) => {
    const capa = (desdeSistema) => fin(false, desdeSistema); // el atrás del celular equivale a «Cancelar»
    const fin = (v, desdeSistema = false) => {
      a.hidden = true; bs.onclick = bn.onclick = a.onclick = null;
      document.removeEventListener("keydown", tec, true); desapilarCapa(capa, desdeSistema); ok(v);
    };
    const tec = (e) => { if (e.key === "Escape") { e.stopPropagation(); fin(false); } };
    bs.onclick = () => fin(true); bn.onclick = () => fin(false);
    a.onclick = (e) => { if (e.target === a) fin(false); };
    document.addEventListener("keydown", tec, true);
    apilarCapa(capa);
  });
}
