// /carta/control: dashboard de Geinz. Solo para cuentas administradoras.
// La pantalla se esconde si el servidor dice que no eres admin, y además cada acción
// (cartas-*) vuelve a revisar tu token en el servidor: aunque alguien abra esta página, no puede hacer nada.
import * as D from "./datos.js";
import { $, $$, esc, aviso, aplicarColor } from "./nucleo.js";
import { PLANES_BASE, planesVigentes, soles } from "./planes.js";

const raiz = $("#raiz");
aplicarColor("#00c389");
const MARCA = `<a class="geinz" href="${D.ruta()}" style="text-decoration:none;color:inherit"><img class="geinz-icono" src="/carta/img/geinz-96.webp" alt="" width="34" height="34" /><span>Geinz<small>Dashboard de cartas</small></span></a>`;
const urlFac = D.ES_LOCAL ? "/facturador/index.html#/admin" : "/facturador#/admin";
const ESTADOS = { prueba: "En prueba", activa: "Activa", vencida: "Vencida", suspendida: "Suspendida" };

let usuario = null, cartas = [], planesGuardados = {}, planes = [], filtro = "", estadoFiltro = "todas", seccion = "negocios";

const fecha = (t) => (t ? new Date(t).toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric" }) : "—");
const nombrePlan = (id) => (id === "prueba" ? "Prueba" : planes.find((p) => p.id === id)?.nombre || planesGuardados[id]?.nombre || id || "—");

// ---------- Entrada ----------
if (D.MODO_DEMO) { sessionStorage.removeItem("geinz_carta_modo"); location.replace(D.ruta("control")); }
else D.alCambiarSesion(async (u) => {
  usuario = u;
  if (!u) return location.replace(D.ruta("login"));
  let esAdmin = false;
  try { esAdmin = await D.soyAdminGeinz(); } catch (e) { console.error(e); }
  if (!esAdmin) return pintarSinAcceso();
  await cargar();
});

function pintarSinAcceso() {
  raiz.removeAttribute("aria-busy");
  raiz.innerHTML = `<main class="bienvenida entra-vista">${MARCA}
    <div class="estado-emoji" style="font-size:44px;margin:18px 0 6px">🔒</div>
    <h1 class="titulo-xl">Sin acceso</h1>
    <p class="acceso-sub">Esta página es solo para el administrador de Geinz.</p>
    <a class="boton boton-ancho" href="${D.ruta("admin")}" style="text-decoration:none">Ir a mi carta</a>
    <button class="enlace" type="button" id="salir">Cerrar sesión</button></main>`;
  $("#salir").onclick = () => D.cerrarSesion();
}

async function cargar() {
  raiz.innerHTML = '<div class="cargando"><div class="giro"></div></div>';
  try {
    const [l, p] = await Promise.all([D.llamarAdmin("cartas-listar"), D.llamarAdmin("cartas-planesGet")]);
    cartas = l.cartas || [];
    planesGuardados = p.planes || {};
    planes = planesVigentes(planesGuardados);
    pintar();
  } catch (e) {
    console.error(e);
    raiz.removeAttribute("aria-busy");
    const sinPermiso = e.status === 401 || e.status === 403;
    raiz.innerHTML = `<main class="bienvenida entra-vista">${MARCA}
      <div class="estado-emoji" style="font-size:44px;margin:18px 0 6px">${sinPermiso ? "🔒" : "📶"}</div>
      <h1 class="titulo-l">${sinPermiso ? "El servidor no te reconoce como administrador" : "No se pudo cargar"}</h1>
      <p class="acceso-sub">${sinPermiso ? "Falta publicar la actualización de las funciones de cartas (entrar con tu cuenta en vez de la clave)." : esc(e.message)}</p>
      <button class="boton" onclick="location.reload()">Reintentar</button></main>`;
  }
}

// ---------- Estructura ----------
function pintar() {
  raiz.removeAttribute("aria-busy");
  const activas = cartas.filter((c) => c.estado === "activa");
  const mensual = activas.reduce((s, c) => { const p = planes.find((x) => x.id === c.plan); return s + (p ? p.precio / (p.meses || 1) : 0); }, 0);
  const porVencer = cartas.filter((c) => ["prueba", "activa"].includes(c.estado) && c.dias <= 5).length;
  raiz.innerHTML = `
    <div class="ctl">
      <header class="ctl-top">
        ${MARCA}
        <div class="ctl-top-der">
          <span class="cuenta">${esc(usuario.email || "")}</span>
          <button class="boton boton-sec boton-peq" id="salir">Salir</button>
        </div>
      </header>
      <section class="ctl-resumen">
        <div class="kpi"><span>Negocios</span><b>${cartas.length}</b></div>
        <div class="kpi"><span>Pagando</span><b>${activas.length}</b></div>
        <div class="kpi"><span>En prueba</span><b>${cartas.filter((c) => c.estado === "prueba").length}</b></div>
        <div class="kpi ${porVencer ? "kpi-alerta" : ""}"><span>Vencen en 5 días</span><b>${porVencer}</b></div>
        <div class="kpi"><span>Ingreso mensual</span><b>${soles(mensual)}</b></div>
      </section>
      <nav class="segmentado ctl-tabs" aria-label="Secciones">
        ${[["negocios", "Negocios"], ["nuevo", "Nuevo negocio"], ["planes", "Planes y precios"]]
          .map(([k, n]) => `<button data-sec="${k}" aria-pressed="${seccion === k}">${n}</button>`).join("")}
      </nav>
      <div id="sec"></div>
    </div>`;
  $("#salir").onclick = () => D.cerrarSesion();
  $$("[data-sec]").forEach((b) => (b.onclick = () => { seccion = b.dataset.sec; pintar(); }));
  ({ negocios: secNegocios, nuevo: secNuevo, planes: secPlanes })[seccion]($("#sec"));
}

// ---------- Negocios ----------
function secNegocios(el) {
  const t = filtro.toLowerCase();
  const lista = cartas.filter((c) => (estadoFiltro === "todas" || c.estado === estadoFiltro)
    && (!t || `${c.nombre} ${c.slug} ${c.email} ${c.distrito || ""}`.toLowerCase().includes(t)));
  el.innerHTML = `
    <div class="ctl-filtros">
      <input class="entrada" id="buscar" type="search" placeholder="Buscar por nombre, enlace o correo" value="${esc(filtro)}" />
      <select class="entrada" id="estado">
        ${[["todas", "Todas"], ...Object.entries(ESTADOS)].map(([k, n]) => `<option value="${k}" ${estadoFiltro === k ? "selected" : ""}>${n}</option>`).join("")}
      </select>
    </div>
    ${!lista.length ? `<div class="vacio"><strong>${cartas.length ? "Sin resultados" : "Aún no hay negocios"}</strong>${cartas.length ? "" : "Crea el primero en «Nuevo negocio»."}</div>` : ""}
    <div class="ctl-lista">${lista.map(tarjetaNegocio).join("")}</div>`;
  const b = $("#buscar");
  b.oninput = () => { filtro = b.value; const pos = b.selectionStart; secNegocios(el); const nb = $("#buscar"); nb.focus(); nb.setSelectionRange(pos, pos); };
  $("#estado").onchange = (e) => { estadoFiltro = e.target.value; secNegocios(el); };
  el.onclick = accionNegocio;
}

function tarjetaNegocio(c) {
  const enlace = D.enlaceCarta(c.slug, c.dominio);
  const dias = c.estado === "vencida" ? `venció el ${fecha(c.venceEn)}` : c.estado === "suspendida" ? (c.motivo ? esc(c.motivo) : "suspendida") : `${c.dias} ${c.dias === 1 ? "día" : "días"} · vence ${fecha(c.venceEn)}`;
  return `
    <article class="tarjeta negocio" data-slug="${esc(c.slug)}">
      <div class="neg-cab">
        <div style="min-width:0">
          <strong class="neg-nombre">${esc(c.nombre)}</strong>
          <a class="neg-enlace" href="${esc(enlace)}" target="_blank" rel="noopener">${esc(enlace.replace(/^https?:\/\//, ""))}</a>
        </div>
        <span class="estado est-${c.estado}">${ESTADOS[c.estado] || c.estado}</span>
      </div>
      <dl class="neg-datos">
        <div><dt>Plan</dt><dd>${esc(nombrePlan(c.plan))}</dd></div>
        <div><dt>Vigencia</dt><dd>${dias}</dd></div>
        <div><dt>Correo</dt><dd>${esc(c.email || "—")}</dd></div>
        <div><dt>WhatsApp</dt><dd>${c.whatsapp ? `<a href="https://wa.me/${esc(c.whatsapp)}" target="_blank" rel="noopener">+${esc(c.whatsapp)}</a>` : "—"}</dd></div>
        <div><dt>Lugar</dt><dd>${esc([c.distrito, c.provincia].filter(Boolean).join(", ") || "—")}</dd></div>
        <div><dt>Creado</dt><dd>${fecha(c.creado)}</dd></div>
        <div><dt>Dominio propio</dt><dd>${c.dominio ? esc(c.dominio) : "—"}</dd></div>
      </dl>
      ${c.notas ? `<p class="neg-notas">${esc(c.notas)}</p>` : ""}
      <div class="neg-acciones">
        <select class="entrada entrada-peq" data-plan-sel aria-label="Plan para ${esc(c.nombre)}">
          ${planes.map((p) => `<option value="${esc(p.id)}" ${p.id === c.plan ? "selected" : ""}>${esc(p.nombre)} · ${soles(p.precio)}</option>`).join("")}
        </select>
        <button class="boton boton-peq" data-acc="plan">Cobrar plan</button>
        <button class="boton boton-sec boton-peq" data-acc="extender">+ Días</button>
        ${c.suspendida ? '<button class="boton boton-sec boton-peq" data-acc="reactivar">Reactivar</button>'
          : '<button class="boton boton-sec boton-peq" data-acc="suspender">Suspender</button>'}
        <button class="boton boton-sec boton-peq" data-acc="clave">Nueva clave</button>
        <button class="boton boton-sec boton-peq" data-acc="facturador">Facturador</button>
        <button class="boton boton-sec boton-peq" data-acc="dominio">Dominio</button>
        <button class="boton boton-sec boton-peq" data-acc="notas">Notas</button>
        <button class="boton boton-sec boton-peq peligro-txt" data-acc="eliminar">Eliminar</button>
      </div>
      ${(c.historial || []).length ? `<details class="neg-hist"><summary>Historial</summary><ul>${c.historial.slice().reverse()
        .map((h) => `<li><span>${fecha(h.t)}</span>${esc(h.e)}</li>`).join("")}</ul></details>` : ""}
    </article>`;
}

async function actualizar(slug, body, ok, boton) {
  if (boton) boton.disabled = true;
  try { const r = await D.llamarAdmin("cartas-actualizar", { slug, ...body }); aviso(ok); await cargar(); return r; }
  catch (e) { aviso(e.message, "error"); if (boton) boton.disabled = false; return null; }
}

async function accionNegocio(e) {
  const b = e.target.closest("[data-acc]"); if (!b) return;
  const art = b.closest("[data-slug]"), slug = art.dataset.slug, c = cartas.find((x) => x.slug === slug);
  switch (b.dataset.acc) {
    case "plan": {
      const id = art.querySelector("[data-plan-sel]").value, p = planes.find((x) => x.id === id);
      if (!p || !confirm(`¿Registrar el pago del plan ${p.nombre} (${soles(p.precio)}) para ${c.nombre}?\nSe suman ${p.meses || 1} mes(es) de vigencia.`)) return;
      if (!planesGuardados[id]) { aviso("Primero guarda los planes en «Planes y precios»", "error"); seccion = "planes"; return pintar(); }
      return actualizar(slug, { accion: "plan", plan: id }, `Plan ${p.nombre} activado`, b);
    }
    case "extender": {
      const d = parseInt(prompt(`¿Cuántos días le sumas a ${c.nombre}?`, "15"), 10);
      if (d >= 1) return actualizar(slug, { accion: "extender", dias: d }, `Se sumaron ${d} días`, b);
      return;
    }
    case "suspender": {
      const motivo = prompt(`Motivo para suspender ${c.nombre} (opcional):`, "Falta de pago");
      if (motivo !== null) return actualizar(slug, { accion: "suspender", motivo }, "Carta suspendida", b);
      return;
    }
    case "reactivar": return actualizar(slug, { accion: "reactivar" }, "Carta reactivada", b);
    case "clave": {
      if (!confirm(`¿Crear una clave nueva para ${c.email}? La anterior deja de funcionar.`)) return;
      const r = await actualizar(slug, { accion: "clave" }, "Clave nueva creada", b);
      if (r?.claveTemporal) mostrarClave(r.email, r.claveTemporal, c);
      return;
    }
    case "facturador": {
      try { await navigator.clipboard.writeText(c.email || ""); } catch {}
      alert(`Para darle boletas y facturas a ${c.nombre}:\n\n1. Se abre el facturador (pestaña Admin).\n2. En «Alta de cliente» usa este correo como dueño: ${c.email}\n   (ya está copiado).\n\nAsí entra al facturador con la misma cuenta de su carta y le aparece activo en su panel.`);
      window.open(urlFac, "_blank", "noopener");
      return;
    }
    case "dominio": return abrirDominio(c);
    case "notas": {
      const n = prompt(`Notas internas de ${c.nombre}:`, c.notas || "");
      if (n !== null) return actualizar(slug, { accion: "datos", notas: n }, "Notas guardadas", b);
      return;
    }
    case "eliminar": {
      const conf = prompt(`Esto borra la carta de ${c.nombre} y no se puede deshacer.\nEscribe el enlace exacto para confirmar: ${slug}`);
      if (conf === slug) return actualizar(slug, { accion: "eliminar", confirmar: slug }, "Carta eliminada", b);
      if (conf !== null) aviso("El enlace no coincide. No se borró nada.", "error");
      return;
    }
  }
}

function mostrarClave(email, clave, c) {
  const login = `${location.origin}${D.ruta("login")}`;
  const texto = `Hola${c?.nombre ? " " + c.nombre : ""}, tu carta digital ya está lista.\nEntra aquí: ${login}\nCorreo: ${email}\nContraseña: ${clave}\nTe recomendamos cambiarla con «Olvidé mi contraseña».`;
  const caja = document.createElement("div");
  caja.className = "alerta-velo"; caja.innerHTML = `
    <div class="alerta" role="alertdialog" aria-modal="true" style="text-align:left">
      <h2>Datos de acceso</h2>
      <p>Envíaselos al dueño. La contraseña no se vuelve a mostrar.</p>
      <pre class="clave-caja">${esc(texto)}</pre>
      <div class="alerta-botones">
        <button id="cl-copiar">Copiar</button>
        <button id="cl-wa" class="peligro" style="color:#25d366">WhatsApp</button>
      </div>
      <button class="enlace" id="cl-cerrar" style="display:block;margin:6px auto 12px">Cerrar</button>
    </div>`;
  document.body.append(caja);
  caja.hidden = false; requestAnimationFrame(() => caja.classList.add("abierta"));
  caja.querySelector("#cl-copiar").onclick = async () => { try { await navigator.clipboard.writeText(texto); aviso("Copiado"); } catch { aviso("No se pudo copiar", "error"); } };
  caja.querySelector("#cl-wa").onclick = () => window.open(`https://wa.me/${c?.whatsapp || ""}?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
  caja.querySelector("#cl-cerrar").onclick = () => caja.remove();
}

// ---------- Dominio propio ----------
// 1) Registrar: Cloudflare (mismo sistema que las tiendas) da los nameservers que el cliente pone en su proveedor.
// 2) Revisar estado hasta que diga «activo». 3) Enlazar: desde ahí su carta abre en su dominio.
const ESTADO_DOM = { pending_nameservers: "Esperando nameservers", pending_validation: "Validando certificado", active: "Activo", released: "Liberado" };
function abrirDominio(c) {
  const caja = document.createElement("div");
  caja.className = "alerta-velo";
  caja.innerHTML = `
    <div class="alerta dominio-caja" role="dialog" aria-modal="true" aria-labelledby="dom-tit">
      <h2 id="dom-tit">Dominio de ${esc(c.nombre)}</h2>
      <p>Sin dominio propio, su carta abre en <b>geinztech.com/c/${esc(c.slug)}</b>.</p>
      <div class="dom-cuerpo">
        <input class="entrada" id="dom-in" placeholder="polleriadonlucho.com" value="${esc(c.dominio || "")}" autocapitalize="off" spellcheck="false" inputmode="url" />
        <div class="dom-estado" id="dom-estado" aria-live="polite"></div>
        <div class="dom-botones">
          <button class="boton boton-sec boton-peq" data-d="registrar">1. Registrar</button>
          <button class="boton boton-sec boton-peq" data-d="revisar">2. Revisar estado</button>
          <button class="boton boton-peq" data-d="enlazar">3. Enlazar a la carta</button>
          ${c.dominio ? '<button class="boton boton-sec boton-peq peligro-txt" data-d="quitar">Quitar dominio</button>' : ""}
        </div>
      </div>
      <button class="enlace" data-d="cerrar" style="display:block;margin:4px auto 12px">Cerrar</button>
    </div>`;
  document.body.append(caja);
  const $in = caja.querySelector("#dom-in"), $est = caja.querySelector("#dom-estado");
  const dominio = () => $in.value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
  const pintarEstado = (d) => {
    if (!d) { $est.innerHTML = ""; return; }
    const ns = (d.nameservers || []).map((x) => `<code>${esc(x)}</code>`).join("<br>");
    $est.innerHTML = `<div><b>${esc(ESTADO_DOM[d.status] || d.status || "—")}</b></div>
      ${d.status !== "active" && ns ? `<div class="texto-2 pequeno">En el proveedor del dominio (Hostinger, GoDaddy, etc.) cambia los nameservers a:</div><div class="dom-ns">${ns}</div>` : ""}
      ${d.status === "active" ? '<div class="texto-2 pequeno">Listo: ya puedes enlazarlo a la carta.</div>' : '<div class="texto-2 pequeno">El cambio de nameservers tarda de minutos a unas horas. Se revisa solo cada 10 minutos.</div>'}`;
  };
  const ocupado = async (btn, fn) => {
    btn.disabled = true;
    try { await fn(); } catch (e) { $est.innerHTML = `<div class="peligro-txt">${esc(e.message)}</div>`; } finally { btn.disabled = false; }
  };
  if (c.dominio) D.llamarAdmin("domains-getDomain", { domain: c.dominio }).then((r) => pintarEstado(r.domain)).catch(() => {});
  caja.onclick = (e) => {
    const b = e.target.closest("[data-d]");
    if (!b) { if (e.target === caja) caja.remove(); return; }
    const d = dominio();
    const accion = b.dataset.d;
    if (accion === "cerrar") return caja.remove();
    if (accion !== "quitar" && !/^([a-z0-9-]+\.)+[a-z]{2,24}$/.test(d)) { $est.innerHTML = '<div class="peligro-txt">Escribe un dominio válido, por ejemplo polleriadonlucho.com</div>'; return; }
    if (accion === "registrar") return ocupado(b, async () => { const r = await D.llamarAdmin("domains-addDomain", { domain: d, includeWww: true }); pintarEstado(r.domain); });
    if (accion === "revisar") return ocupado(b, async () => { const r = await D.llamarAdmin("domains-checkDomain", { domain: d }); pintarEstado(r.domain); });
    if (accion === "enlazar") return ocupado(b, async () => {
      await D.llamarAdmin("cartas-actualizar", { slug: c.slug, accion: "dominio", dominio: d });
      aviso(`Carta enlazada a ${d}`); caja.remove(); await cargar();
    });
    if (accion === "quitar") {
      if (!confirm(`¿Quitar ${c.dominio} de la carta? Volverá a abrir en geinztech.com/c/${c.slug}.`)) return;
      return ocupado(b, async () => {
        await D.llamarAdmin("cartas-actualizar", { slug: c.slug, accion: "dominio", dominio: "" });
        aviso("Dominio quitado"); caja.remove(); await cargar();
      });
    }
  };
  setTimeout(() => $in.focus(), 60);
}

// ---------- Nuevo negocio ----------
function secNuevo(el) {
  el.innerHTML = `
    <form class="tarjeta ctl-form" id="f-nuevo" novalidate>
      <h2 class="titulo-m">Crear carta con prueba gratis</h2>
      <p class="ayuda" style="margin:0">Se crea la cuenta del dueño, su carta vacía y la prueba. Al final te muestro la contraseña para enviársela.</p>
      <div class="ctl-rejilla">
        <label class="campo"><span>Nombre del negocio</span><input class="entrada" name="nombre" required /></label>
        <label class="campo"><span>Enlace</span><div class="con-prefijo"><span>/c/</span><input class="entrada" name="slug" autocapitalize="off" spellcheck="false" required /></div></label>
        <label class="campo"><span>WhatsApp del negocio</span><input class="entrada" name="whatsapp" inputmode="tel" placeholder="9XX XXX XXX" required /></label>
        <label class="campo"><span>Correo del dueño</span><input class="entrada" name="email" type="email" autocapitalize="none" required /></label>
        <label class="campo"><span>Días de prueba</span><input class="entrada" name="dias" type="number" min="1" max="365" value="15" /></label>
        <label class="campo"><span>País</span><input class="entrada" name="pais" value="Perú" required /></label>
        <label class="campo"><span>Departamento</span><input class="entrada" name="departamento" required /></label>
        <label class="campo"><span>Provincia</span><input class="entrada" name="provincia" required /></label>
        <label class="campo"><span>Distrito</span><input class="entrada" name="distrito" required /></label>
        <label class="campo"><span>Notas (opcional)</span><input class="entrada" name="notas" /></label>
      </div>
      <p class="error-form" id="err-nuevo" role="alert"></p>
      <button class="boton" type="submit">Crear carta</button>
    </form>`;
  const f = $("#f-nuevo"), err = $("#err-nuevo");
  let slugTocado = false;
  f.slug.oninput = () => (slugTocado = true);
  f.nombre.oninput = () => { if (!slugTocado) f.slug.value = D.slugify(f.nombre.value); };
  f.onsubmit = async (e) => {
    e.preventDefault(); err.textContent = "";
    const v = Object.fromEntries(new FormData(f));
    for (const k of Object.keys(v)) v[k] = String(v[k]).trim();
    v.slug = D.slugify(v.slug);
    if (v.nombre.length < 2) return (err.textContent = "Falta el nombre del negocio.");
    const motivo = D.motivoSlugInvalido(v.slug); if (motivo) return (err.textContent = `Enlace: ${motivo}`);
    if (!D.whatsappValido(v.whatsapp)) return (err.textContent = "WhatsApp: celular de 9 dígitos que empiece con 9.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email)) return (err.textContent = "Correo del dueño inválido.");
    for (const [k, n] of [["pais", "país"], ["departamento", "departamento"], ["provincia", "provincia"], ["distrito", "distrito"]])
      if (!v[k]) return (err.textContent = `Falta el ${n}.`);
    const b = f.querySelector("[type=submit]"); b.disabled = true; b.textContent = "Creando…";
    try {
      const r = await D.llamarAdmin("cartas-crear", { ...v, whatsapp: D.normalizarWhatsapp(v.whatsapp), dias: +v.dias || 15 });
      aviso("Carta creada");
      seccion = "negocios"; await cargar();
      if (r.claveTemporal) mostrarClave(r.email, r.claveTemporal, { nombre: v.nombre, whatsapp: D.normalizarWhatsapp(v.whatsapp) });
      else aviso(`Ese correo ya tenía cuenta: entra con su contraseña de siempre`);
    } catch (x) { err.textContent = x.message; b.disabled = false; b.textContent = "Crear carta"; }
  };
}

// ---------- Planes ----------
function secPlanes(el) {
  const usandoBase = !Object.values(planesGuardados).some((p) => Number(p.productos) > 0);
  const filas = usandoBase ? Object.entries(PLANES_BASE).map(([id, p]) => ({ id, ...p }))
    : Object.entries(planesGuardados).map(([id, p]) => ({ id, ...p })).sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99));
  el.innerHTML = `
    <div class="tarjeta ctl-form">
      <h2 class="titulo-m">Planes y precios</h2>
      <p class="ayuda" style="margin:0">Se muestran en <a href="${D.ruta()}" target="_blank" rel="noopener">la página de la carta</a> y marcan cuántos productos puede subir cada negocio.
        ${usandoBase ? "<b>Aún no están guardados en el servidor:</b> guárdalos para poder cobrar planes." : ""}</p>
      <div class="planes-tabla" id="planes-tabla">
        <div class="pt-cab"><span>Id</span><span>Nombre</span><span>Precio S/</span><span>Productos</span><span>Meses</span><span>Detalle</span><span>Destacado</span><span>Activo</span><span></span></div>
        ${filas.map(filaPlan).join("")}
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="boton boton-sec boton-peq" id="pl-agregar">+ Agregar plan</button>
        <button class="boton boton-peq" id="pl-guardar">Guardar planes</button>
      </div>
      <p class="ayuda" style="margin:0">La prueba gratis deja usar hasta 300 productos. Cambiar un precio no cambia lo que ya pagó cada negocio.</p>
    </div>
    <div class="tarjeta ctl-form" style="margin-top:14px">
      <h2 class="titulo-m">Facturador</h2>
      <p class="ayuda" style="margin:0">Las altas de boletas y facturas se hacen en el facturador, con el mismo correo del dueño de la carta.</p>
      <a class="boton boton-sec boton-peq" href="${urlFac}" target="_blank" rel="noopener" style="text-decoration:none;justify-self:start">Abrir admin del facturador</a>
    </div>`;
  $("#pl-agregar").onclick = () => $("#planes-tabla").insertAdjacentHTML("beforeend", filaPlan({ id: "", nombre: "", precio: "", productos: "", meses: 1, activo: true }));
  $("#planes-tabla").onclick = (e) => { if (e.target.closest("[data-quitar]")) e.target.closest(".pt-fila").remove(); };
  $("#pl-guardar").onclick = guardarPlanes;
}
const filaPlan = (p) => `
  <div class="pt-fila">
    <input class="entrada entrada-peq" data-k="id" value="${esc(p.id)}" placeholder="basico" aria-label="Id" />
    <input class="entrada entrada-peq" data-k="nombre" value="${esc(p.nombre)}" placeholder="Básico" aria-label="Nombre" />
    <input class="entrada entrada-peq" data-k="precio" value="${esc(p.precio)}" inputmode="decimal" aria-label="Precio" />
    <input class="entrada entrada-peq" data-k="productos" value="${esc(p.productos)}" inputmode="numeric" aria-label="Productos" />
    <input class="entrada entrada-peq" data-k="meses" value="${esc(p.meses || 1)}" inputmode="numeric" aria-label="Meses" />
    <input class="entrada entrada-peq" data-k="detalle" value="${esc(p.detalle || "")}" aria-label="Detalle" />
    <label class="pt-check"><input type="checkbox" data-k="destacado" ${p.destacado ? "checked" : ""} /><span class="solo-lector">Destacado</span></label>
    <label class="pt-check"><input type="checkbox" data-k="activo" ${p.activo !== false ? "checked" : ""} /><span class="solo-lector">Activo</span></label>
    <button class="boton-icono" data-quitar aria-label="Quitar plan">✕</button>
  </div>`;

async function guardarPlanes(e) {
  const b = e.currentTarget, nuevo = {};
  const filas = $$("#planes-tabla .pt-fila");
  for (const [i, f] of filas.entries()) {
    const g = (k) => f.querySelector(`[data-k=${k}]`);
    const id = D.slugify(g("id").value).replace(/-/g, "_");
    if (!id) continue;
    if (id === "prueba") return aviso("«prueba» está reservado", "error");
    const precio = Number(String(g("precio").value).replace(",", ".")), productos = parseInt(g("productos").value, 10), meses = parseInt(g("meses").value, 10) || 1;
    if (!g("nombre").value.trim()) return aviso(`Falta el nombre del plan ${id}`, "error");
    if (!(precio >= 0)) return aviso(`Precio inválido en ${id}`, "error");
    if (!(productos >= 1 && productos <= D.MAX_PRODUCTOS)) return aviso(`Productos de ${id}: entre 1 y ${D.MAX_PRODUCTOS}`, "error");
    nuevo[id] = { nombre: g("nombre").value.trim(), precio, productos, meses, detalle: g("detalle").value.trim(),
      destacado: g("destacado").checked, activo: g("activo").checked, orden: i + 1 };
  }
  if (!Object.keys(nuevo).length) return aviso("Agrega al menos un plan", "error");
  b.disabled = true;
  try {
    const r = await D.llamarAdmin("cartas-planesSet", { planes: nuevo });
    planesGuardados = r.planes || nuevo; planes = planesVigentes(planesGuardados);
    if (Object.values(planesGuardados).some((p) => p.productos === undefined)) aviso("Guardado, pero el servidor aún no guarda «productos»: falta publicar las funciones", "error");
    else aviso("Planes guardados");
    pintar();
  } catch (x) { aviso(x.message, "error"); b.disabled = false; }
}
