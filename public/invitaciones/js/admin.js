// Panel de invitaciones: lista, editor con vista previa en vivo, diseño, programa e invitados.
import * as N from "./nucleo.js";
import { TIPOS, FUENTES, PALETAS, PLANTILLAS, ENTRADAS, cargarFuente, plantilla } from "./temas.js";
import { DEMOS } from "./demo.js";
import { MUSICAS_INCLUIDAS, crearMusica } from "./musica.js";
import { resorte } from "./resorte.js";

const { esc } = N;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const S = { user: null, lista: [], inv: null, invitados: [], rsvp: [], tab: "contenido", busca: "", musicaPropia: false, probando: false };
let prueba = null;

// ======================= utilidades =======================
let toastT = 0;
function toast(t) {
  const el = $("#toast"); el.textContent = t; el.classList.add("si");
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("si"), 2600);
}
const fechaCorta = (f) => { const d = new Date(f); return isNaN(d) ? "Sin fecha" : d.toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric" }); };
const fechaLarga = (f) => { const d = new Date(f); return d.toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long" }) + " · " + d.toLocaleTimeString("es-PE", { hour: "numeric", minute: "2-digit", hour12: true }); };
const norm = (t) => N.slug(t).replace(/-/g, " ").trim();
const LOCAL = /^(localhost|127\.|\[::1\])/.test(location.hostname);
const dominio = () => (localStorage.getItem("geinz_inv_base") || location.origin).replace(/\/+$/, "");
function enlace(inv, g) {
  // Producción: https://tu-dominio/invitacion/<id>  ·  Local: i.html?id=<id>
  const u = LOCAL ? new URL("i.html", location.href) : new URL(`${dominio()}/invitacion/${encodeURIComponent(inv.id)}`);
  if (LOCAL) u.searchParams.set("id", inv.id);
  if (g?.nombre) u.searchParams.set("g", g.nombre);
  if (g?.personas > 1) u.searchParams.set("p", g.personas);
  return u.toString();
}
async function copiar(t) {
  try { await navigator.clipboard.writeText(t); toast("Enlace copiado"); }
  catch { prompt("Copia el enlace:", t); }
}
function get(o, ruta) { return ruta.split(".").reduce((a, k) => a?.[k], o); }
function set(o, ruta, v) { const k = ruta.split("."); const u = k.pop(); k.reduce((a, x) => (a[x] ||= {}), o)[u] = v; }

// ======================= sesión =======================
N.alCambiarSesion(async (u) => {
  S.user = u;
  if (!u) { $("#app").hidden = true; $("#login").hidden = false; return; }
  $("#login").hidden = true; $("#app").hidden = false;
  $("#quien").textContent = u.email; $("#modo-tag").hidden = !N.MODO_DEMO;
  await cargarLista();
  if (N.MODO_DEMO && !S.lista.length) await cargarEjemplos(true);
  if (innerWidth > 760 && S.lista[0]) abrirInv(S.lista[0].id);
});

$("#login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = $("#l-btn"), err = $("#l-error");
  err.textContent = ""; btn.disabled = true; btn.textContent = "Entrando…";
  try { await N.entrar($("#l-correo").value.trim(), $("#l-clave").value); }
  catch (x) {
    const m = { "auth/invalid-credential": "Correo o contraseña incorrectos.", "auth/invalid-email": "Ese correo no es válido.",
      "auth/too-many-requests": "Demasiados intentos. Espera un momento.", "auth/network-request-failed": "Sin conexión." };
    err.textContent = m[x.code] || "No se pudo entrar (" + (x.code || x.message) + ").";
  } finally { btn.disabled = false; btn.textContent = "Entrar"; }
});
$("#salir").addEventListener("click", () => N.salir());
$("#dominio").addEventListener("click", () => {
  const v = prompt("Dominio para los enlaces de invitación (ej. https://geinztech.com o https://invitaciones.geinztech.com)", dominio());
  if (v === null) return;
  const limpio = v.trim().replace(/\/+$/, "");
  if (limpio && !/^https:\/\/[a-z0-9.-]+$/i.test(limpio)) return toast("Usa el formato https://dominio.com");
  limpio ? localStorage.setItem("geinz_inv_base", limpio) : localStorage.removeItem("geinz_inv_base");
  toast("Enlaces con " + dominio()); if (S.inv) { pintarCabecera(); if (S.tab === "invitados") pintarPanel(); }
});

// ======================= lista =======================
async function cargarLista() {
  try { S.lista = await N.listar(S.user.uid); }
  catch (e) { console.error(e); toast("No se pudo cargar la lista: " + (e.code || e.message)); S.lista = []; }
  pintarLista();
}
function pintarLista() {
  const q = norm(S.busca);
  const items = S.lista.filter((i) => !q || norm(i.titulo + " " + i.cliente).includes(q))
    .sort((a, b) => (b.actualizado || 0) - (a.actualizado || 0));
  const grupos = new Map();
  for (const i of items) { const k = i.cliente?.trim() || "Sin cliente"; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(i); }
  $("#lista").innerHTML = items.length ? [...grupos].map(([g, arr]) => `<div class="grupo">${esc(g)}</div>` + arr.map((i) => `
    <button class="item" data-id="${esc(i.id)}" aria-current="${S.inv?.id === i.id}">
      <span class="item-ic" style="background:${esc(i.colores?.fondo || "#eee")}">${TIPOS[i.tipo]?.emoji || "✨"}</span>
      <span style="min-width:0"><div class="item-t">${esc(i.titulo || "Sin título")}</div><div class="item-sub">${fechaCorta(i.fecha)} · ${esc(TIPOS[i.tipo]?.nombre || "")}</div></span>
    </button>`).join("")).join("")
    : `<p class="muted" style="padding:16px 10px;font-size:13px">${S.busca ? "Nada coincide con tu búsqueda." : "Aún no tienes invitaciones."}</p>`;
  $("#vacio-ed").hidden = !!S.inv;
}
$("#lista").addEventListener("click", (e) => { const b = e.target.closest(".item"); if (b) abrirInv(b.dataset.id); });
$("#buscar").addEventListener("input", (e) => { S.busca = e.target.value; pintarLista(); });

// ======================= crear / abrir / duplicar / eliminar =======================
async function nueva() {
  const inv = N.invitacionVacia(S.user.uid);
  aplicarPlantilla(inv, "marfil");
  const nombre = prompt("Nombre del evento (se usa en el enlace)", "Cumpleaños de ");
  if (nombre === null) return;
  inv.titulo = nombre.trim() || "Nueva invitación";
  inv.id = N.nuevoId(inv.titulo);
  try { await N.guardar(inv); } catch (e) { return toast("No se pudo crear: " + (e.code || e.message)); }
  S.lista.push(N.clon(inv));
  await abrirInv(inv.id, "contenido");
  setTimeout(() => { const t = $('[data-k="titulo"]'); t?.focus(); t?.select(); }, 60);
}
async function cargarEjemplos(silencio) {
  for (const d of DEMOS) {
    const inv = N.clon(d);
    inv.ownerUid = S.user.uid;
    inv.id = N.MODO_DEMO ? d.id : N.nuevoId(d.titulo);
    if (!N.MODO_DEMO) inv.cliente = inv.cliente.replace(" (demo)", "");
    inv.creado = inv.actualizado = Date.now();
    try { await N.guardar(inv); } catch (e) { return toast("No se pudo guardar: " + (e.code || e.message)); }
    if (!S.lista.some((x) => x.id === inv.id)) S.lista.push(inv);
    await N.guardarInvitados(inv.id, S.user.uid, [
      { id: N.nuevoId(), nombre: "María Torres", personas: 2, tel: "", estado: "pendiente" },
      { id: N.nuevoId(), nombre: "Familia Rojas", personas: 4, tel: "", estado: "si" },
      { id: N.nuevoId(), nombre: "Pedro Salas", personas: 1, tel: "", estado: "pendiente" },
    ]);
  }
  pintarLista();
  if (!silencio) toast("Se cargaron 3 invitaciones de ejemplo");
}
async function abrirInv(id, tab) {
  const i = S.lista.find((x) => x.id === id); if (!i) return;
  await guardarYa();
  pararPrueba(); S.musicaPropia = false;
  S.inv = N.clon(i); S.tab = tab || S.tab; S.invitados = []; S.rsvp = [];
  S.inv.stickers ||= []; S.inv.galeria ||= [];
  $("#ed").hidden = false; $("#vacio-ed").hidden = true;
  $("#app").classList.add("editando");
  $("#ver-previa").hidden = false;
  pintarLista(); pintarCabecera(); pintarPestanas(false); pintarPanel(); enviarPrevia(true);
  $("#editor").scrollTop = 0;
  try {
    S.invitados = await N.obtenerInvitados(id);
    S.rsvp = await N.listarRsvp(id);
    if (aplicarRsvp()) programarInvitados();
  } catch (e) { console.warn(e); }
  if (S.inv?.id === id) { pintarBadge(); if (S.tab === "invitados") pintarPanel(); }
}
async function duplicar() {
  await guardarYa();
  const c = N.clon(S.inv);
  c.id = N.nuevoId(c.titulo); c.titulo += " (copia)"; c.creado = c.actualizado = Date.now(); c.ownerUid = S.user.uid;
  try { await N.guardar(c); } catch (e) { return toast("No se pudo duplicar: " + (e.code || e.message)); }
  S.lista.push(c); await abrirInv(c.id); toast("Invitación duplicada");
}
async function eliminarInv() {
  if (!confirm(`¿Eliminar "${S.inv.titulo}"?\nSe borrará la invitación y su lista de invitados. No se puede deshacer.`)) return;
  clearTimeout(tGuardar); sucio = false;
  try { await N.eliminar(S.inv.id); } catch (e) { return toast("No se pudo eliminar: " + (e.code || e.message)); }
  S.lista = S.lista.filter((x) => x.id !== S.inv.id); S.inv = null;
  $("#ed").hidden = true; $("#app").classList.remove("editando"); $("#ver-previa").hidden = true;
  pintarLista(); toast("Invitación eliminada");
}
$("#nueva").addEventListener("click", nueva);
$("#ejemplos").addEventListener("click", () => cargarEjemplos());
$("#editor").addEventListener("click", (e) => {
  const a = e.target.closest("[data-accion]")?.dataset.accion;
  if (a === "nueva") nueva(); if (a === "ejemplos") cargarEjemplos();
});
$("#duplicar").addEventListener("click", duplicar);
$("#eliminar").addEventListener("click", eliminarInv);
$("#atras").addEventListener("click", async () => { await guardarYa(); $("#app").classList.remove("editando"); });
$("#copiar-enlace").addEventListener("click", () => copiar(enlace(S.inv)));

// ======================= guardado automático =======================
let tGuardar = 0, sucio = false, tInvitados = 0;
function marcar(estado, texto) { const el = $("#estado-guardado"); el.className = "estado " + estado; el.textContent = texto; }
function programarGuardado() {
  sucio = true; marcar("sucio", "Cambios sin guardar");
  clearTimeout(tGuardar); tGuardar = setTimeout(guardarYa, 800);
}
async function guardarYa() {
  clearTimeout(tGuardar);
  if (!sucio || !S.inv) return;
  sucio = false; marcar("", "Guardando…");
  const copia = N.clon(S.inv);
  try {
    await N.guardar(copia);
    const k = S.lista.findIndex((x) => x.id === copia.id); if (k >= 0) S.lista[k] = copia;
    marcar("ok", "Guardado"); pintarLista();
  } catch (e) { sucio = true; marcar("mal", "No se guardó: " + (e.code || e.message)); }
}
function programarInvitados() {
  clearTimeout(tInvitados);
  const id = S.inv.id, lista = N.clon(S.invitados);
  tInvitados = setTimeout(() => N.guardarInvitados(id, S.user.uid, lista).catch((e) => toast("Invitados sin guardar: " + (e.code || e.message))), 600);
}
addEventListener("beforeunload", (e) => { if (sucio) { guardarYa(); e.preventDefault(); } });
addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); guardarYa(); } });

// ======================= cabecera y pestañas =======================
function pintarCabecera() {
  $("#ed-titulo").textContent = S.inv.titulo || "Sin título";
  $("#abrir-enlace").href = enlace(S.inv);
  if (!sucio) marcar("", "Actualizado " + new Date(S.inv.actualizado || Date.now()).toLocaleTimeString("es-PE", { hour: "numeric", minute: "2-digit" }));
}
const TABS = ["contenido", "diseno", "programa", "invitados"];
let pillAnim = null;
function pintarPestanas(animar = true) {
  const i = TABS.indexOf(S.tab), pill = $("#pestanas .pill"), w = pill.offsetWidth;
  $$("#pestanas [role=tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === S.tab)));
  const tf = getComputedStyle(pill).transform;
  const desde = tf && tf !== "none" ? new DOMMatrix(tf).m41 : 0;
  pillAnim?.parar();
  if (!animar) { pill.style.transform = `translateX(${i * w}px)`; return; }
  pillAnim = resorte({ desde, hasta: i * w, response: 0.34, alCambiar: (x) => (pill.style.transform = `translateX(${x}px)`) });
}
$("#pestanas").addEventListener("click", (e) => {
  const b = e.target.closest("[role=tab]"); if (!b || b.dataset.tab === S.tab) return;
  S.tab = b.dataset.tab; pararPrueba(); pintarPestanas(); pintarPanel();
});
addEventListener("resize", () => S.inv && pintarPestanas(false));
function pintarBadge() {
  const n = S.invitados.filter((g) => g.estado === "si").length;
  $("#badge-conf").textContent = n ? n : "";
}

// ======================= paneles =======================
function campo(k, label, tipo = "text", extra = "") {
  const v = get(S.inv, k) ?? "";
  if (tipo === "textarea") return `<label class="f"><span>${label}</span><textarea data-k="${k}" ${extra}>${esc(v)}</textarea></label>`;
  return `<label class="f"><span>${label}</span><input type="${tipo}" data-k="${k}" value="${esc(v)}" ${extra}></label>`;
}
function pintarPanel() {
  const p = $("#paneles");
  p.innerHTML = `<div class="panel">${({ contenido: panelContenido, diseno: panelDiseno, programa: panelPrograma, invitados: panelInvitados })[S.tab]()}</div>`;
  if (S.tab === "diseno") FUENTES.forEach((f) => cargarFuente(f.id));
}

function panelContenido() {
  const i = S.inv;
  return `
  <div class="bloque"><h3>Evento</h3>
    <div class="dos">${campo("cliente", "Cliente", "text", 'placeholder="Para quién es (solo lo ves tú)"')}
      <label class="f"><span>Tipo de evento</span><select data-k="tipo">${Object.entries(TIPOS).map(([k, t]) => `<option value="${k}" ${i.tipo === k ? "selected" : ""}>${t.emoji} ${t.nombre}</option>`).join("")}</select></label></div>
    <div class="dos">${campo("titulo", "Título", "text", 'maxlength="60" placeholder="Ana & Luis"')}${campo("subtitulo", "Frase corta", "text", 'maxlength="60" placeholder="Nos casamos"')}</div>
    ${campo("anfitriones", "Anfitriones", "text", 'placeholder="Quién invita"')}
  </div>
  <div class="bloque"><h3>Fecha y lugar</h3>
    <div class="dos">${campo("fecha", "Fecha y hora", "datetime-local")}${campo("duracionHoras", "Duración (horas)", "number", 'min="1" max="48" step="0.5"')}</div>
    <div class="dos">${campo("lugar", "Lugar", "text", 'placeholder="Hacienda Los Ficus"')}${campo("direccion", "Dirección", "text", 'placeholder="Av. ..., distrito, ciudad"')}</div>
    ${campo("mapa", "Enlace de Google Maps (opcional)", "url", 'placeholder="https://maps.app.goo.gl/..."')}
  </div>
  <div class="bloque"><h3>Mensaje y detalles</h3>
    ${campo("mensaje", "Mensaje de invitación", "textarea", 'maxlength="600"')}
    <div class="dos">${campo("vestimenta", "Código de vestimenta", "text", 'placeholder="Formal, cóctel, temático..."')}${campo("whatsapp", "WhatsApp para confirmar", "tel", 'placeholder="51987654321" inputmode="tel"')}</div>
    ${campo("notas", "Notas", "textarea", 'maxlength="400" placeholder="Regalos, estacionamiento, niños..."')}
  </div>
  <div class="bloque"><h3>Portada y galería</h3>
    <div class="medio">
      <div class="miniatura" style="${i.portada ? `background-image:url('${esc(i.portada)}')` : ""}">${i.portada ? "" : "🖼️"}</div>
      <div class="fila-b"><label class="b sec chico subir">${i.portada ? "Cambiar portada" : "Subir portada"}<input type="file" accept="image/*" data-subir="portada"></label>
      ${i.portada ? `<button class="b peligro chico" data-quitar="portada">Quitar</button>` : ""}</div>
      ${i.portada ? `<label class="campo">Fondo de la portada <span class="ayuda">(para imágenes sin fondo, PNG)</span>
        <select data-k="fondoPortada">${[["normal","Normal (foto completa)"],["blanco","Fondo blanco"],["sin","Transparente, sin fondo"],["brillo","Brillo circular con sus colores"],["difuminado","Difuminado (blur) con sus colores"]].map(([v,t]) => `<option value="${v}" ${(i.fondoPortada || "normal") === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>` : ""}
    </div>
    <p class="desc" style="margin:0">Sin portada se usa el adorno de la plantilla. Las fotos se reducen a 1000 px en WebP antes de subirse.</p>
    <div class="galeria">${(i.galeria || []).map((g, k) => `<div class="g" style="background-image:url('${esc(g)}')"><button data-quitar-g="${k}" aria-label="Quitar foto">×</button></div>`).join("")}
      <label class="g subir agregar">+ Fotos<input type="file" accept="image/*" multiple data-subir="galeria"></label></div>
  </div>
  <div class="bloque"><h3>Stickers que se asoman</h3>
    <p class="desc">Imágenes que aparecen por los costados al bajar (globos, personajes, logos…). Mejor en PNG con fondo transparente. Máximo 8.</p>
    <div class="galeria stickers">${(i.stickers || []).map((g, k) => `<div class="g" style="background-image:url('${esc(g)}')"><button data-quitar-s="${k}" aria-label="Quitar sticker">×</button></div>`).join("")}
      ${(i.stickers || []).length < 8 ? `<label class="g subir agregar">+ Stickers<input type="file" accept="image/png,image/webp,image/gif,image/svg+xml,image/*" multiple data-subir="stickers"></label>` : ""}</div>
  </div>
  <div class="bloque"><h3>Música</h3>
    <div class="musicas">
      <button class="op-m" data-mu="" aria-pressed="${!i.musica && !S.musicaPropia}"><b>🔇</b><span>Sin música</span></button>
      ${MUSICAS_INCLUIDAS.map((m) => `<button class="op-m" data-mu="${m.id}" aria-pressed="${i.musica === m.id}"><b>${{ "builtin:caja": "🎼", "builtin:fiesta": "🎉", "builtin:neon": "🌃" }[m.id]}</b><span>${m.nombre}</span><small>${m.desc}</small></button>`).join("")}
      <button class="op-m" data-mu="propia" aria-pressed="${(!!i.musica && !i.musica.startsWith("builtin:")) || S.musicaPropia}"><b>🎵</b><span>Mi canción</span><small>mp3 propio</small></button>
    </div>
    ${i.musica && !i.musica.startsWith("builtin:") || S.musicaPropia ? `<div class="dos">${campo("musica", "Enlace del audio (mp3)", "url", 'placeholder="https://.../cancion.mp3"')}
      <div class="f"><span>o sube el archivo</span><div class="fila-b"><label class="b sec chico subir">${i.musicaNombre ? "Cambiar audio" : "Subir audio"}<input type="file" accept="audio/*" data-subir="musica"></label>
      ${i.musicaNombre ? `<small>${esc(i.musicaNombre)}</small>` : ""}</div></div></div>` : ""}
    <div class="fila-b">
      ${i.musica ? `<button class="b sec chico" data-probar-musica>${S.probando ? "⏸ Parar" : "▶ Escuchar"}</button>` : ""}
      <label class="check"><input type="checkbox" data-kb="musicaAlAbrir" ${i.musicaAlAbrir !== false ? "checked" : ""}> Empieza al abrir la invitación</label>
      <label class="check"><input type="checkbox" data-kb="sonidoApertura" ${i.sonidoApertura !== false ? "checked" : ""}> Campanita al abrir</label>
    </div>
    <p class="desc" style="margin:0">Nunca suena sola: empieza cuando el invitado toca "Abrir" y se puede pausar con ▶.</p>
  </div>`;
}

function panelDiseno() {
  const i = S.inv, c = i.colores || {};
  return `
  <div class="bloque"><h3>Plantilla</h3><p class="desc">Cada plantilla trae su tipografía, colores y entrada. Luego puedes ajustarlas.</p>
    <div class="plantillas">${PLANTILLAS.map((p) => { const pa = PALETAS.find((x) => x.id === p.paleta); const f = FUENTES.find((x) => x.id === p.fuente);
      return `<button class="op" data-pl="${p.id}" aria-pressed="${i.plantilla === p.id}">
        <div class="pl-mini" style="background:${pa.fondo};color:${pa.texto}"><div class="d" style="color:${pa.acento}">${p.deco}</div><b style="font-family:${f.css}">${p.nombre}</b></div>
        <span class="n">${p.nombre}</span><span class="s">${p.desc}</span></button>`; }).join("")}</div>
  </div>
  <div class="bloque"><h3>Tipografía del título</h3>
    <div class="chips">${FUENTES.map((f) => `<button class="chip" data-fu="${f.id}" aria-pressed="${i.fuente === f.id}"><b style="font-family:${f.css}">Aa</b><span>${f.nombre}</span></button>`).join("")}</div>
  </div>
  <div class="bloque"><h3>Colores</h3>
    <div class="paletas">${PALETAS.map((p) => `<button class="pal" data-pa="${p.id}" title="${p.nombre}" aria-label="${p.nombre}"
      aria-pressed="${c.fondo === p.fondo && c.acento === p.acento}" style="background:${p.fondo}"><i style="background:${p.acento}"></i></button>`).join("")}</div>
    <div class="colores">${[["fondo", "Fondo"], ["texto", "Texto"], ["acento", "Acento"]].map(([k, n]) =>
      `<label class="color"><input type="color" data-k="colores.${k}" value="${esc(c[k] || "#000000")}"><span>${n}<br><code>${esc(c[k] || "")}</code></span></label>`).join("")}</div>
  </div>
  <div class="bloque"><h3>Animación de entrada</h3>
    <div class="entradas">${ENTRADAS.map((e) => `<button class="chip" data-en="${e.id}" aria-pressed="${i.entrada === e.id}" title="${e.desc}">
      <b>${{ sobre: "✉️", sello: "🔴", telon: "🎭", fundido: "✨" }[e.id]}</b><span>${e.nombre}</span></button>`).join("")}</div>
    <button class="b sec chico" data-accion-previa style="justify-self:start">↻ Ver la entrada en la vista previa</button>
  </div>`;
}

function panelPrograma() {
  const cr = S.inv.cronograma || [];
  return `<div class="bloque"><h3>Programa del evento</h3><p class="desc">Agrega, quita y reordena las actividades. Se animan al hacer scroll.</p>
    <div class="lista-act">${cr.map((a, k) => `
      <div class="act" data-i="${k}">
        <input type="time" data-ck="hora" value="${esc(a.hora)}" aria-label="Hora">
        <input data-ck="titulo" value="${esc(a.titulo)}" placeholder="Actividad" aria-label="Actividad">
        <input class="det" data-ck="detalle" value="${esc(a.detalle)}" placeholder="Detalle (opcional)" aria-label="Detalle">
        <div class="act-b"><button data-mv="-1" ${k === 0 ? "disabled" : ""} aria-label="Subir">↑</button><button data-mv="1" ${k === cr.length - 1 ? "disabled" : ""} aria-label="Bajar">↓</button><button class="x" data-del aria-label="Quitar">✕</button></div>
      </div>`).join("") || `<p class="muted" style="font-size:14px">Sin actividades todavía.</p>`}</div>
    <div class="fila-b"><button class="b pri chico" data-act-add>+ Agregar actividad</button>${cr.length > 1 ? `<button class="b sec chico" data-act-sort>Ordenar por hora</button>` : ""}</div>
  </div>`;
}

function panelInvitados() {
  const g = S.invitados;
  const si = g.filter((x) => x.estado === "si"), no = g.filter((x) => x.estado === "no");
  const personas = si.reduce((a, x) => a + (+x.personas || 1), 0);
  return `
  <div class="contadores">
    <div class="cont"><b>${g.length}</b><span>Invitados</span></div>
    <div class="cont si"><b>${si.length}</b><span>Confirmados</span></div>
    <div class="cont"><b>${personas}</b><span>Personas que vienen</span></div>
    <div class="cont no"><b>${no.length}</b><span>No asistirán</span></div>
  </div>
  <div class="bloque"><h3>Agregar invitados</h3><p class="desc">Uno por línea. Opcional: personas y celular separados por coma. Ej.: <code>María Torres, 2, 987654321</code></p>
    <textarea id="pegar" placeholder="María Torres, 2&#10;Familia Rojas, 4, 51987654321&#10;Pedro Salas"></textarea>
    <button class="b pri chico" data-inv-add style="justify-self:start">Agregar a la lista</button>
  </div>
  <div class="bloque"><h3>Lista</h3>
    <div>${g.map((x) => `
      <div class="inv-fila" data-g="${esc(x.id)}">
        <input data-gk="nombre" value="${esc(x.nombre)}" aria-label="Nombre">
        <input data-gk="personas" type="number" min="1" max="20" value="${esc(x.personas || 1)}" aria-label="Personas" title="Personas permitidas">
        <input class="tel" data-gk="tel" type="tel" value="${esc(x.tel || "")}" placeholder="Celular" aria-label="Celular">
        <div class="inv-acc">
          <button class="estado-inv" data-e="${x.estado || "pendiente"}" data-estado title="Cambiar estado">${{ si: "✓ Confirmado", no: "✕ No asiste" }[x.estado] || "Pendiente"}</button>
          <button class="b sec chico" data-copiar>Enlace</button>
          <a class="b verde chico" data-wa href="${esc(waInvitado(x))}" target="_blank" rel="noopener">WhatsApp</a>
          <button class="x-inv" data-quitar-inv aria-label="Quitar">×</button>
        </div>
      </div>`).join("") || `<p class="muted" style="font-size:14px">Agrega nombres arriba para generar un enlace personalizado por invitado.</p>`}</div>
  </div>
  <div class="bloque"><div class="fila-b" style="justify-content:space-between"><h3>Respuestas recibidas</h3><button class="b sec chico" data-rsvp-recargar>Actualizar</button></div>
    <p class="desc">Cuando alguien confirma desde la invitación, aparece aquí y se marca en la lista si el nombre coincide.</p>
    <div>${S.rsvp.length ? [...S.rsvp].sort((a, b) => b.fecha - a.fecha).map((r) => `<div class="resp"><span><b>${esc(r.nombre)}</b> · ${r.asiste ? `viene${r.personas > 1 ? ` con ${r.personas} personas` : ""}` : "no podrá ir"}</span><span class="muted">${new Date(r.fecha).toLocaleDateString("es-PE", { day: "numeric", month: "short" })}</span></div>`).join("")
      : `<p class="muted" style="font-size:14px">Aún no hay respuestas.</p>`}</div>
  </div>`;
}

function waInvitado(g) {
  const i = S.inv;
  const texto = `Hola ${g.nombre} 👋\nTienes una invitación especial: *${i.titulo}* 💌\n${fechaLarga(i.fecha)}\n\nÁbrela aquí 👉 ${enlace(i, g)}`;
  let tel = N.soloDigitos(g.tel);
  if (tel.length === 9 && tel.startsWith("9")) tel = "51" + tel; // celular peruano sin código de país
  return `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`;
}
function parsearLista(txt) {
  return txt.split(/\n+/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const partes = l.split(/[,;\t|]+/).map((s) => s.trim()).filter(Boolean);
    let nombre = [], personas = 1, tel = "";
    for (const p of partes) {
      const d = N.soloDigitos(p);
      if (d.length >= 7 && d.length === p.replace(/[\s+()-]/g, "").length) tel = d;
      else if (/^\d{1,2}$/.test(p)) personas = Math.max(1, Math.min(20, +p));
      else nombre.push(p);
    }
    return { id: N.nuevoId(), nombre: nombre.join(" ").slice(0, 60), personas, tel, estado: "pendiente" };
  }).filter((g) => g.nombre);
}
function aplicarRsvp() {
  let cambio = false;
  for (const r of [...S.rsvp].sort((a, b) => a.fecha - b.fecha)) {
    const n = norm(r.nombre); if (!n) continue;
    const g = S.invitados.find((x) => norm(x.nombre) === n) || S.invitados.find((x) => { const m = norm(x.nombre); return m && (n.startsWith(m) || m.startsWith(n)); });
    if (!g) continue;
    const e = r.asiste ? "si" : "no";
    if (g.estado !== e) { g.estado = e; cambio = true; }
    if (r.asiste && r.personas && g.personas !== r.personas) { g.personas = r.personas; cambio = true; }
  }
  return cambio;
}

// ======================= eventos del editor =======================
function aplicarPlantilla(inv, id) {
  const p = plantilla(id), pa = PALETAS.find((x) => x.id === p.paleta);
  inv.plantilla = p.id; inv.fuente = p.fuente; inv.entrada = p.entrada;
  inv.colores = { fondo: pa.fondo, texto: pa.texto, acento: pa.acento };
}
function cambio({ repintar = false, reproducir = false } = {}) {
  programarGuardado(); enviarPrevia(reproducir);
  if (repintar) pintarPanel();
}

$("#paneles").addEventListener("input", (e) => {
  const t = e.target;
  if (t.dataset.kb) { S.inv[t.dataset.kb] = t.checked; cambio(); return; }
  if (t.dataset.k) {
    let v = t.value;
    if (t.type === "number") v = v === "" ? "" : +v;
    if (t.dataset.k === "whatsapp") v = N.soloDigitos(v);
    set(S.inv, t.dataset.k, v);
    if (t.dataset.k === "titulo") $("#ed-titulo").textContent = v || "Sin título";
    if (t.type === "color") { t.nextElementSibling.querySelector("code").textContent = v; $$(".pal").forEach((b) => b.setAttribute("aria-pressed", "false")); }
    cambio();
  } else if (t.dataset.ck) {
    const k = +t.closest(".act").dataset.i;
    S.inv.cronograma[k][t.dataset.ck] = t.value; cambio();
  } else if (t.dataset.gk) {
    const g = S.invitados.find((x) => x.id === t.closest(".inv-fila").dataset.g);
    g[t.dataset.gk] = t.dataset.gk === "personas" ? Math.max(1, Math.min(20, +t.value || 1)) : t.value;
    t.closest(".inv-fila").querySelector("[data-wa]").href = waInvitado(g);
    programarInvitados();
  }
});
$("#paneles").addEventListener("change", (e) => {
  const t = e.target;
  if (t.dataset.subir) subir(t);
});

$("#paneles").addEventListener("click", async (e) => {
  const t = e.target.closest("button,a"); if (!t) return;
  const d = t.dataset, i = S.inv;
  if (d.pl) { aplicarPlantilla(i, d.pl); cambio({ repintar: true, reproducir: true }); }
  else if (d.fu) { i.fuente = d.fu; cambio({ repintar: true }); }
  else if (d.pa) { const p = PALETAS.find((x) => x.id === d.pa); i.colores = { fondo: p.fondo, texto: p.texto, acento: p.acento }; cambio({ repintar: true }); }
  else if (d.en) { i.entrada = d.en; cambio({ repintar: true, reproducir: true }); }
  else if ("accionPrevia" in d) { enviarPrevia(true); abrirPreviaMovil(); }
  else if (d.quitar) { i[d.quitar] = ""; cambio({ repintar: true }); }
  else if (d.quitarG !== undefined) { i.galeria.splice(+d.quitarG, 1); cambio({ repintar: true }); }
  else if (d.quitarS !== undefined) { i.stickers.splice(+d.quitarS, 1); cambio({ repintar: true }); }
  else if (d.mu !== undefined) {
    pararPrueba();
    if (d.mu === "propia") { S.musicaPropia = true; if ((i.musica || "").startsWith("builtin:")) i.musica = ""; }
    else { S.musicaPropia = false; i.musica = d.mu; i.musicaNombre = ""; }
    cambio({ repintar: true });
  }
  else if ("probarMusica" in d) {
    if (S.probando) pararPrueba();
    else { prueba = crearMusica(i.musica); prueba?.play().catch(() => toast("No se pudo reproducir ese audio")); S.probando = !!prueba; }
    pintarPanel();
  }
  else if ("actAdd" in d) {
    const ult = i.cronograma.at(-1)?.hora || (i.fecha || "").slice(11, 16) || "18:00";
    const [h, m] = ult.split(":").map(Number);
    i.cronograma.push({ hora: `${String(Math.min(23, h + (i.cronograma.length ? 1 : 0))).padStart(2, "0")}:${String(m || 0).padStart(2, "0")}`, titulo: "", detalle: "" });
    cambio({ repintar: true });
    $$(".act [data-ck=titulo]").at(-1)?.focus();
  }
  else if ("actSort" in d) { i.cronograma.sort((a, b) => (a.hora || "").localeCompare(b.hora || "")); cambio({ repintar: true }); }
  else if (d.mv) { const k = +t.closest(".act").dataset.i, j = k + +d.mv; [i.cronograma[k], i.cronograma[j]] = [i.cronograma[j], i.cronograma[k]]; cambio({ repintar: true }); }
  else if ("del" in d) { i.cronograma.splice(+t.closest(".act").dataset.i, 1); cambio({ repintar: true }); }
  else if ("invAdd" in d) {
    const nuevos = parsearLista($("#pegar").value);
    if (!nuevos.length) return toast("Escribe al menos un nombre");
    S.invitados.push(...nuevos); programarInvitados(); pintarPanel(); pintarBadge();
    toast(`${nuevos.length} ${nuevos.length === 1 ? "invitado agregado" : "invitados agregados"}`);
  }
  else if (t.closest(".inv-fila")) {
    const g = S.invitados.find((x) => x.id === t.closest(".inv-fila").dataset.g);
    if ("copiar" in d) copiar(enlace(i, g));
    else if ("estado" in d) { g.estado = { pendiente: "si", si: "no", no: "pendiente" }[g.estado || "pendiente"]; programarInvitados(); pintarPanel(); pintarBadge(); }
    else if ("quitarInv" in d) { S.invitados = S.invitados.filter((x) => x !== g); programarInvitados(); pintarPanel(); pintarBadge(); }
  }
  else if ("rsvpRecargar" in d) {
    try { S.rsvp = await N.listarRsvp(i.id); if (aplicarRsvp()) programarInvitados(); pintarPanel(); pintarBadge(); toast("Respuestas actualizadas"); }
    catch (x) { toast("No se pudieron leer: " + (x.code || x.message)); }
  }
});

function pararPrueba() { prueba?.pause(); prueba = null; S.probando = false; }
async function subir(input) {
  const tipo = input.dataset.subir, archivos = [...input.files]; if (!archivos.length) return;
  const etiqueta = input.parentElement; const txt = etiqueta.firstChild.textContent;
  etiqueta.firstChild.textContent = "Subiendo…"; etiqueta.classList.add("cargando");
  const id = S.inv.id;
  try {
    if (tipo === "musica") {
      const u = await N.subirAudio(archivos[0], S.user.uid, id);
      if (S.inv.id === id) { S.inv.musica = u; S.inv.musicaNombre = archivos[0].name; }
    } else if (tipo === "portada") {
      const u = await N.subirImagen(archivos[0], S.user.uid, id);
      if (S.inv.id === id) S.inv.portada = u;
    } else if (tipo === "stickers") {
      for (const f of archivos.slice(0, 8 - (S.inv.stickers || []).length)) {
        const u = await N.subirImagen(f, S.user.uid, id, 600);
        if (S.inv.id === id) (S.inv.stickers ||= []).push(u);
      }
    } else {
      for (const f of archivos.slice(0, 12)) {
        const u = await N.subirImagen(f, S.user.uid, id);
        if (S.inv.id === id) (S.inv.galeria ||= []).push(u);
      }
    }
    if (S.inv.id === id) { cambio({ repintar: true }); toast("Listo"); }
  } catch (e) {
    console.error(e); toast(e.message || "No se pudo subir");
    etiqueta.firstChild.textContent = txt;
  }
}

// ======================= vista previa =======================
const frame = $("#frame");
let previaRaf = 0, pendienteReproducir = false;
function enviarPrevia(reproducir = false) {
  if (!S.inv) return;
  pendienteReproducir ||= reproducir;
  cancelAnimationFrame(previaRaf);
  previaRaf = requestAnimationFrame(() => {
    frame.contentWindow?.postMessage({ tipo: "inv", inv: N.clon(S.inv), reproducir: pendienteReproducir }, location.origin);
    pendienteReproducir = false;
  });
}
addEventListener("message", (e) => { if (e.origin === location.origin && e.data?.tipo === "lista") enviarPrevia(true); });
$("#reproducir").addEventListener("click", () => enviarPrevia(true));
let tNombre = 0;
$("#prev-nombre").addEventListener("input", (e) => {
  clearTimeout(tNombre);
  tNombre = setTimeout(() => { const g = e.target.value.trim(); frame.src = "i.html?preview=1" + (g ? "&g=" + encodeURIComponent(g) : ""); }, 500);
});
frame.src = "i.html?preview=1&g=María";

// escala el teléfono para que entre completo
const zona = $("#tel-zona"), tel = $("#telefono");
function escalar() {
  const pc = tel.classList.contains("pc");
  const w = pc ? 1366 + 28 : 414, h = pc ? 820 + 28 : 868;
  const s = Math.min(1, (zona.clientHeight - 28) / h, (zona.clientWidth - 24) / w);
  tel.style.transform = `translate(-50%, -50%) scale(${Math.max(0.2, s)})`;
}
new ResizeObserver(escalar).observe(zona);
$("#modo-previa").addEventListener("click", (e) => {
  const b = e.target.closest("[data-dev]"); if (!b) return;
  tel.classList.toggle("pc", b.dataset.dev === "pc");
  $$("#modo-previa [data-dev]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  escalar(); enviarPrevia(true);
});

// hoja de vista previa en pantallas pequeñas (resorte, interrumpible)
const previa = $("#previa");
let previaAnim = null, previaY = 1;
function moverPrevia(hasta) {
  previaAnim?.parar();
  previa.classList.add("abierta");
  previaAnim = resorte({ desde: previaY, hasta, response: 0.42, alCambiar: (v) => { previaY = v; previa.style.transform = `translateY(${v * 100}%)`; },
    alTerminar: () => { if (hasta === 1) previa.classList.remove("abierta"); } });
}
function abrirPreviaMovil() { if (matchMedia("(max-width: 1180px)").matches) moverPrevia(0); }
$("#ver-previa").addEventListener("click", () => { abrirPreviaMovil(); enviarPrevia(true); });
$("#cerrar-previa").addEventListener("click", () => moverPrevia(1));
matchMedia("(max-width: 1180px)").addEventListener("change", (m) => { if (!m.matches) { previa.style.transform = ""; previa.classList.remove("abierta"); previaY = 1; } });
