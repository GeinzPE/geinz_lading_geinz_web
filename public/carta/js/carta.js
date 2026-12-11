// Carta pública: ver productos, elegir variantes, armar el pedido y enviarlo por WhatsApp.
import { obtenerCartaPublica, obtenerLicencia, licenciaVigente, enlaceCarta, slugPorDominio, whatsappValido, normalizarWhatsapp, hayEntrega } from "./datos.js";
import { $, $$, esc, dinero, abrirHoja, aviso, vibrar, aplicarColor, precioUnitario, precioDesde, reducirMovimiento } from "./nucleo.js";

const ICONOS = {
  reloj: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12Z"/><circle cx="12" cy="9" r="2.5"/></svg>',
  moto: '<svg viewBox="0 0 24 24"><circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M9 17h6l-3-7h4l2 7M12 10 10 6H7"/></svg>',
  bolsa: '<svg viewBox="0 0 24 24"><path d="M6 8h12l-1 12H7L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
  mesa: '<svg viewBox="0 0 24 24"><path d="M4 9h16M6 9v11M18 9v11M8 5h8"/></svg>',
  compartir: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
  buscar: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  cerrar: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  basura: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>',
  wa: '<img class="logo-wa" src="/carta/img/whatsapp.webp" alt="" width="24" height="24" decoding="async" />',
};

// ---------- Estado ----------
let slug = (location.pathname.match(/^\/c\/([^/?#]+)/)?.[1]) || new URLSearchParams(location.search).get("r") || "";
let carta = null;
let pedido = [];
const LS_PEDIDO = () => `geinz_pedido_${carta.slug}`;
const LS_CLIENTE = "geinz_cliente_v1";
const cliente = Object.assign({ nombre: "", direccion: "", referencia: "", mesa: "", entrega: "", pago: "", nota: "" },
  JSON.parse(localStorage.getItem(LS_CLIENTE) || "{}"));

const m = (n) => dinero(n, carta?.moneda || "S/");

// ---------- Arranque ----------
iniciar();
async function iniciar() {
  const app = $("#app");
  // Dominio propio del negocio (p. ej. polleriadonlucho.com): el slug sale del dominio.
  if (!slug) { try { slug = (await slugPorDominio(location.hostname)) || ""; } catch (e) { console.error(e); } }
  if (!slug) return estadoPagina("🍽️", "Carta no encontrada", "Revisa el enlace que te compartieron.");
  try { carta = await obtenerCartaPublica(slug); }
  catch (e) { console.error(e); return estadoPagina("📶", "No pudimos cargar la carta", "Revisa tu conexión e inténtalo de nuevo.", true); }
  if (!carta) return estadoPagina("🍽️", "Carta no encontrada", "Puede que el enlace haya cambiado. Pídele al restaurante el nuevo enlace.");
  // Licencia: la controla el administrador de Geinz. Sin licencia vigente la carta no se muestra.
  let lic;
  try { lic = await obtenerLicencia(slug); }
  catch (e) { console.error(e); return estadoPagina("📶", "No pudimos cargar la carta", "Revisa tu conexión e inténtalo de nuevo.", true); }
  if (!licenciaVigente(lic)) return estadoPagina("⏸️", `${esc(carta.nombre)} no está disponible`, "Esta carta está en pausa por ahora. Si eres el dueño, escríbenos para reactivarla.");
  if (carta.activa === false) return estadoPagina("⏸️", `${esc(carta.nombre)} está en pausa`, "Por ahora no está recibiendo pedidos. Vuelve pronto.");

  aplicarColor(carta.color);
  document.title = `${carta.nombre} · Carta`;
  try { pedido = JSON.parse(localStorage.getItem(LS_PEDIDO()) || "[]").filter((l) => carta.productos.some((p) => p.id === l.productoId)); } catch { pedido = []; }
  pintarCarta();
  app.removeAttribute("aria-busy");
  actualizarBarra(false);
}

function estadoPagina(emoji, titulo, texto, reintentar) {
  $("#app").innerHTML = `<div class="estado-pagina"><div>
    <div class="estado-emoji">${emoji}</div><h1 class="titulo-l">${titulo}</h1><p>${texto}</p>
    ${reintentar ? '<button class="boton" onclick="location.reload()">Reintentar</button>' : ""}
    <div class="pie-geinz">${firmaGeinz()}</div></div></div>`;
  $("#app").removeAttribute("aria-busy");
}

const firmaGeinz = () => `<a href="https://geinztech.com/carta" target="_blank" rel="noopener"><img class="marca-geinz" src="/carta/img/geinz-96.webp" alt="" width="18" height="18" loading="lazy" />Carta digital por <b>Geinz</b></a>`;

function foto(src, alt, clase = "") {
  if (!src) return `<div class="foto foto-vacia ${clase}" aria-hidden="true">${esc((alt || "?").trim()[0] || "?").toUpperCase()}</div>`;
  return `<img class="foto ${clase}" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async" />`;
}
// Si una foto no carga, se cambia por la inicial del producto (sin atributos onerror en línea).
addEventListener("error", (e) => {
  const i = e.target;
  if (i?.tagName !== "IMG" || !i.classList.contains("foto")) return;
  const d = document.createElement("div");
  d.className = `${i.className} foto-vacia`; d.setAttribute("aria-hidden", "true");
  d.textContent = (i.alt || "?").trim()[0]?.toUpperCase() || "?";
  i.replaceWith(d);
}, true);

// ¿Esta carta puede recibir pedidos? Si el negocio dejó algo a medias, se muestra la carta pero sin pedir.
function puedePedir() { return whatsappValido(carta.whatsapp) && hayEntrega(carta); }

function precioHTML(p) {
  const d = precioDesde(p);
  return `<span class="precio">${d.desde ? "<small>desde</small>" : ""}${m(d.precio)}</span>`;
}

// ---------- Pintar la carta ----------
function pintarCarta() {
  const c = carta;
  const cats = c.categorias.filter((k) => c.productos.some((p) => p.categoriaId === k.id));
  const destacados = c.productos.filter((p) => p.destacado && p.disponible !== false);
  const banners = (c.banners || []).filter((b) => b.activo !== false && b.imagen);
  const modos = [
    c.entrega?.delivery && `<span class="modo">${ICONOS.moto}Delivery</span>`,
    c.entrega?.recojo && `<span class="modo">${ICONOS.bolsa}Recojo</span>`,
    c.entrega?.mesa && `<span class="modo">${ICONOS.mesa}En mesa</span>`,
  ].filter(Boolean).join("");

  $("#app").innerHTML = `
    <div class="portada ${c.portada ? "" : "portada-vacia"}">
      ${c.portada ? `<img src="${esc(c.portada)}" alt="" fetchpriority="high" />` : ""}
      <div class="portada-acciones">
        <button class="boton-icono" id="btn-compartir" aria-label="Compartir carta">${ICONOS.compartir}</button>
      </div>
    </div>
    <section class="negocio">
      ${c.logo ? `<img class="negocio-logo" src="${esc(c.logo)}" alt="Logo de ${esc(c.nombre)}" />` : `<div class="negocio-logo letra" aria-hidden="true">${esc(c.nombre[0] || "G")}</div>`}
      <div class="negocio-tarjeta">
        <h1 class="titulo-xl">${esc(c.nombre)}</h1>
        ${c.descripcion ? `<p>${esc(c.descripcion)}</p>` : ""}
        <div class="negocio-datos">
          <span class="estado">Pedidos por WhatsApp</span>
          ${c.horario ? `<span>${ICONOS.reloj}${esc(c.horario)}</span>` : ""}
          ${c.direccion ? `<span>${ICONOS.pin}${esc(c.direccion)}</span>` : ""}
        </div>
        ${modos ? `<div class="modos">${modos}</div>` : ""}
        ${puedePedir() ? "" : '<p class="aviso-sin-pedidos">Por ahora esta carta es solo para ver. Consulta directamente al restaurante para pedir.</p>'}
      </div>
    </section>
    <label class="buscador">${ICONOS.buscar}<span class="solo-lector">Buscar en la carta</span>
      <input id="buscar" type="search" placeholder="Buscar en la carta" autocomplete="off" enterkeyhint="search" />
    </label>
    <div id="contenido">
      ${banners.length ? `
      <section class="seccion seccion-banners" id="sec-banners" aria-label="Promociones">
        <div class="carrusel carrusel-banners">${banners.map((b, i) => {
          const conTexto = b.titulo || b.texto;
          const etiqueta = b.productoId && c.productos.some((p) => p.id === b.productoId) ? "button" : "div";
          return `<${etiqueta} class="banner ${conTexto ? "" : "solo-imagen"}" ${etiqueta === "button" ? `data-producto="${b.productoId}"` : ""}>
            ${conTexto ? `<div class="banner-texto">${b.titulo ? `<strong>${esc(b.titulo)}</strong>` : ""}${b.texto ? `<small>${esc(b.texto)}</small>` : ""}${etiqueta === "button" ? '<span class="banner-ver">Ver</span>' : ""}</div>` : ""}
            <img class="banner-img" src="${esc(b.imagen)}" alt="${esc(b.titulo || "Promoción")}" ${i ? 'loading="lazy"' : ""} decoding="async" />
          </${etiqueta}>`; }).join("")}
        </div>
      </section>` : ""}
      ${destacados.length ? `
      <section class="seccion" id="sec-destacados" data-nombre="Destacados">
        <div class="seccion-titulo"><h2 class="titulo-l">Destacados</h2></div>
        <div class="carrusel">${destacados.map((p) => `
          <button class="destacado" data-producto="${p.id}">
            ${foto(p.imagen, p.nombre)}
            <div class="destacado-info"><strong>${esc(p.nombre)}</strong>${precioHTML(p)}</div>
          </button>`).join("")}
        </div>
      </section>` : ""}
      ${cats.map((k) => `
      <section class="seccion" id="sec-${k.id}" data-nombre="${esc(k.nombre)}">
        <div class="seccion-titulo"><h2 class="titulo-l">${esc(k.nombre)}</h2></div>
        <div class="lista">${c.productos.filter((p) => p.categoriaId === k.id).map(tarjetaProducto).join("")}</div>
      </section>`).join("")}
    </div>
    <div class="vacio-busqueda" id="vacio-busqueda" hidden></div>
    <footer class="pie-geinz">${firmaGeinz()}</footer>`;

  // Barra superior
  $("#barra-nombre").textContent = c.nombre;
  const bl = $("#barra-logo"); if (c.logo) bl.src = c.logo; else bl.hidden = true;
  $("#pestanas").innerHTML = [...(destacados.length ? [{ id: "destacados", nombre: "Destacados" }] : []), ...cats]
    .map((k, i) => `<button class="pestana" data-ir="sec-${k.id}" ${i === 0 ? 'aria-current="true"' : ""}>${esc(k.nombre)}</button>`).join("")
    + '<span class="pestanas-indicador" aria-hidden="true"></span>';
  requestAnimationFrame(() => moverIndicador(false));

  marcarEnPedido();
  conectarEventos();
}

function tarjetaProducto(p) {
  const agotado = p.disponible === false;
  return `
    <button class="producto ${p.imagen ? "" : "sin-foto"} ${agotado ? "agotado" : ""}" data-producto="${p.id}" ${agotado ? 'aria-disabled="true" tabindex="-1"' : ""}
      data-buscar="${esc(normalizar(p.nombre + " " + (p.descripcion || "")))}">
      <div class="producto-texto">
        <strong>${esc(p.nombre)}${agotado ? '<span class="etiqueta-agotado">Agotado</span>' : ""}</strong>
        ${p.descripcion ? `<p>${esc(p.descripcion)}</p>` : ""}
        ${precioHTML(p)}
      </div>
      ${p.imagen ? `<div class="producto-foto">${foto(p.imagen, p.nombre)}<span class="mas" aria-hidden="true">+</span></div>` : `<span class="mas" aria-hidden="true">+</span>`}
    </button>`;
}

const normalizar = (t) => (t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function marcarEnPedido() {
  const cuenta = {};
  for (const l of pedido) cuenta[l.productoId] = (cuenta[l.productoId] || 0) + l.cantidad;
  $$(".producto").forEach((el) => {
    el.querySelector(".en-pedido")?.remove();
    const n = cuenta[el.dataset.producto];
    if (n) (el.querySelector(".producto-foto") || el).insertAdjacentHTML("afterbegin", `<span class="en-pedido" aria-label="${n} en tu pedido">${n}</span>`);
  });
}

// ---------- Eventos de la página ----------
function conectarEventos() {
  document.addEventListener("click", (e) => {
    const p = e.target.closest("[data-producto]");
    if (p && !p.classList.contains("agotado")) abrirProducto(p.dataset.producto);
    const ir = e.target.closest("[data-ir]");
    if (ir) { e.preventDefault(); irASeccion(ir.dataset.ir); }
  });
  $("#btn-compartir").onclick = compartir;
  $("#btn-compartir-top").onclick = compartir;
  $("#btn-buscar-top").onclick = () => { scrollTo({ top: 0, behavior: reducirMovimiento() ? "auto" : "smooth" }); setTimeout(() => $("#buscar").focus(), 350); };
  $("#barra-pedido").onclick = abrirPedido;
  $("#buscar").addEventListener("input", (e) => buscar(e.target.value));

  // Barra superior + parallax de la portada
  const portada = $(".portada"), img = portada.querySelector("img"), barra = $("#barra-top");
  let ticking = false;
  const alScroll = () => {
    ticking = false;
    const y = scrollY, h = portada.offsetHeight;
    barra.classList.toggle("visible", y > h - 40);
    if (img && !reducirMovimiento()) img.style.transform = y < 0 ? `scale(${1 - y / h})` : `translate3d(0, ${y * 0.35}px, 0)`;
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(alScroll); } }, { passive: true });

  // Pestaña activa según la sección visible
  const secciones = $$(".seccion");
  const io = new IntersectionObserver((ents) => {
    for (const en of ents) if (en.isIntersecting) activarPestana(en.target.id);
  }, { rootMargin: "-120px 0px -65% 0px" });
  secciones.forEach((s) => io.observe(s));
}

let bloquearSpy = 0;
function activarPestana(id) {
  if (Date.now() < bloquearSpy) return;
  const actual = $('.pestana[aria-current="true"]');
  if (actual?.dataset.ir === id) return;
  $$(".pestana").forEach((b) => b.setAttribute("aria-current", String(b.dataset.ir === id)));
  const act = $(`.pestana[data-ir="${id}"]`);
  if (act) { const n = $("#pestanas"); n.scrollTo({ left: act.offsetLeft - n.clientWidth / 2 + act.offsetWidth / 2, behavior: "smooth" }); }
  moverIndicador(true);
}
// La pastilla viaja de una pestaña a otra, como el selector de una app nativa.
function moverIndicador(animar) {
  const ind = $(".pestanas-indicador"), act = $('.pestana[aria-current="true"]');
  if (!ind || !act) return;
  ind.classList.toggle("sin-transicion", !animar);
  ind.style.width = `${act.offsetWidth}px`;
  ind.style.transform = `translate3d(${act.offsetLeft}px, 0, 0)`;
}
addEventListener("resize", () => moverIndicador(false));
function irASeccion(id) {
  const s = document.getElementById(id); if (!s) return;
  activarPestana(id); bloquearSpy = Date.now() + 700;
  scrollTo({ top: s.getBoundingClientRect().top + scrollY - 104, behavior: reducirMovimiento() ? "auto" : "smooth" });
}

function buscar(q) {
  const t = normalizar(q.trim());
  const vacio = $("#vacio-busqueda");
  $("#sec-destacados")?.toggleAttribute("hidden", !!t);
  $("#sec-banners")?.toggleAttribute("hidden", !!t);
  let hay = 0;
  $$(".seccion:not(#sec-destacados):not(#sec-banners)").forEach((sec) => {
    let n = 0;
    sec.querySelectorAll(".producto").forEach((p) => { const ok = !t || p.dataset.buscar.includes(t); p.hidden = !ok; if (ok) n++; });
    sec.hidden = n === 0; hay += n;
  });
  vacio.hidden = hay > 0;
  vacio.innerHTML = `<div class="estado-emoji">🔎</div><strong>No encontramos “${esc(q)}”</strong><p>Prueba con otra palabra.</p>`;
}

async function compartir() {
  const url = enlaceCarta(carta.slug, carta.dominio);
  const datos = { title: carta.nombre, text: `Mira la carta de ${carta.nombre} y pide por WhatsApp 👇`, url };
  try {
    if (navigator.share) { await navigator.share(datos); return; }
    await navigator.clipboard.writeText(url); aviso("Enlace copiado");
  } catch (e) { if (e?.name !== "AbortError") aviso("No se pudo compartir", "error"); }
}

// ---------- Hoja de producto ----------
function abrirProducto(id) {
  const p = carta.productos.find((x) => x.id === id); if (!p) return;
  vibrar(5);
  const sel = {}; for (const g of p.grupos || []) sel[g.id] = [];
  let cantidad = 1;
  const hoja = $("#hoja-producto"), cuerpo = $("#hp-cuerpo"), pie = $("#hp-pie");

  cuerpo.innerHTML = `
    ${p.imagen ? `<div class="hp-foto">${foto(p.imagen, p.nombre)}<button class="boton-icono hp-cerrar" data-cerrar aria-label="Cerrar">${ICONOS.cerrar}</button></div>`
      : `<div class="hp-sin-foto hoja-cabecera-arrastre"><button class="boton-icono hp-cerrar" data-cerrar aria-label="Cerrar">${ICONOS.cerrar}</button></div>`}
    <div class="hp-info">
      <h2 class="titulo-l" id="hp-nombre">${esc(p.nombre)}</h2>
      ${p.descripcion ? `<p>${esc(p.descripcion)}</p>` : ""}
      <span class="precio">${m(p.precio)}</span>
    </div>
    ${(p.grupos || []).map((g) => {
      const multiple = g.tipo === "multiple";
      const max = multiple ? (Number(g.max) || g.opciones.length) : 1;
      const ayuda = multiple ? (g.obligatorio ? `Elige de 1 a ${max}` : `Elige hasta ${max}`) : "Elige 1";
      return `
      <fieldset class="grupo" data-grupo="${g.id}" style="border:0;margin:0;padding:18px 0 4px">
        <legend class="solo-lector">${esc(g.nombre)}</legend>
        <div class="grupo-cabecera">
          <div><strong>${esc(g.nombre)}</strong><small>${ayuda}</small></div>
          <span class="insignia ${g.obligatorio ? "falta" : ""}" data-insignia>${g.obligatorio ? "Obligatorio" : "Opcional"}</span>
        </div>
        ${g.opciones.map((o) => `
          <label class="opcion">
            <span class="opcion-nombre">${esc(o.nombre)}</span>
            ${Number(o.precio) ? `<span class="opcion-precio">+ ${m(o.precio)}</span>` : ""}
            <input type="${multiple ? "checkbox" : "radio"}" name="g-${g.id}" value="${o.id}" />
            <span class="marcador ${multiple ? "cuadro" : ""}" aria-hidden="true"></span>
          </label>`).join("")}
      </fieldset>`;
    }).join("")}
    ${puedePedir() ? `<div class="nota-producto">
      <label class="campo"><span>¿Alguna indicación?</span>
        <textarea class="entrada" id="hp-nota" rows="2" maxlength="140" placeholder="Ej.: sin cebolla, bien cocido…"></textarea>
      </label>
    </div>` : '<div style="height:20px"></div>'}`;

  // Mueve el input antes del marcador para que funcione el selector "input:checked + .marcador"
  cuerpo.querySelectorAll(".opcion").forEach((l) => { const i = l.querySelector("input"); l.insertBefore(i, l.querySelector(".marcador")); });

  const pintarPie = () => {
    const falta = (p.grupos || []).find((g) => g.obligatorio && !(sel[g.id] || []).length);
    const total = precioUnitario(p, sel) * cantidad;
    if (!puedePedir()) { pie.innerHTML = `<button class="boton boton-sec boton-ancho" disabled>Pedidos no disponibles por ahora</button>`; return; }
    pie.innerHTML = `
      <div class="hp-pie-fila">
        <div class="contador" role="group" aria-label="Cantidad">
          <button data-menos aria-label="Quitar uno" ${cantidad <= 1 ? "disabled" : ""}>−</button>
          <output aria-live="polite">${cantidad}</output>
          <button data-mas aria-label="Agregar uno">+</button>
        </div>
        <button class="boton" data-agregar ${falta ? 'data-falta="' + falta.id + '"' : ""}>
          <span>${falta ? `Elige ${esc(falta.nombre.toLowerCase())}` : "Agregar"}</span>
          <span>${m(total)}</span>
        </button>
      </div>`;
  };
  pintarPie();

  cuerpo.onchange = (e) => {
    const fs = e.target.closest("[data-grupo]"); if (!fs) return;
    const g = p.grupos.find((x) => x.id === fs.dataset.grupo);
    const marcados = [...fs.querySelectorAll("input:checked")].map((i) => i.value);
    sel[g.id] = marcados;
    vibrar(4);
    if (g.tipo === "multiple") {
      const max = Number(g.max) || g.opciones.length;
      fs.querySelectorAll("input").forEach((i) => {
        const bloquear = !i.checked && marcados.length >= max;
        i.disabled = bloquear; i.closest(".opcion").classList.toggle("bloqueada", bloquear);
      });
    }
    const ins = fs.querySelector("[data-insignia]");
    if (g.obligatorio) { ins.className = `insignia ${marcados.length ? "ok" : "falta"}`; ins.textContent = marcados.length ? "Listo" : "Obligatorio"; }
    pintarPie();
  };

  pie.onclick = (e) => {
    if (e.target.closest("[data-menos]")) { cantidad = Math.max(1, cantidad - 1); vibrar(4); pintarPie(); }
    else if (e.target.closest("[data-mas]")) { cantidad = Math.min(99, cantidad + 1); vibrar(4); pintarPie(); }
    else if (e.target.closest("[data-agregar]")) {
      const b = e.target.closest("[data-agregar]");
      if (b.dataset.falta) {
        const fs = cuerpo.querySelector(`[data-grupo="${b.dataset.falta}"]`);
        cuerpo.scrollTo({ top: fs.offsetTop - 8, behavior: reducirMovimiento() ? "auto" : "smooth" });
        fs.querySelector(".grupo-cabecera").animate([{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(0)" }], { duration: 300 });
        vibrar([10, 40, 10]); return;
      }
      agregarAlPedido(p, sel, cantidad, ($("#hp-nota")?.value || "").trim());
      ctrl.cerrar();
    }
  };
  cuerpo.querySelectorAll("[data-cerrar]").forEach((b) => (b.onclick = () => ctrl.cerrar()));
  cuerpo.scrollTop = 0;
  const ctrl = abrirHoja(hoja);
}

// ---------- Pedido ----------
function agregarAlPedido(p, sel, cantidad, nota) {
  const selLimpia = Object.fromEntries(Object.entries(sel).filter(([, v]) => v.length));
  const clave = p.id + "|" + JSON.stringify(selLimpia) + "|" + nota;
  const existente = pedido.find((l) => l.clave === clave);
  if (existente) existente.cantidad += cantidad;
  else pedido.push({ clave, productoId: p.id, sel: selLimpia, cantidad, nota });
  guardarPedido();
  vibrar(12);
  aviso(`${cantidad > 1 ? cantidad + "× " : ""}${p.nombre} agregado`);
  actualizarBarra(true);
}

function guardarPedido() { localStorage.setItem(LS_PEDIDO(), JSON.stringify(pedido)); marcarEnPedido(); }

function lineaInfo(l) {
  const p = carta.productos.find((x) => x.id === l.productoId);
  const detalles = (p.grupos || []).filter((g) => l.sel[g.id]?.length).map((g) => ({
    grupo: g.nombre,
    opciones: l.sel[g.id].map((oid) => g.opciones.find((o) => o.id === oid)).filter(Boolean),
  }));
  const unit = precioUnitario(p, l.sel);
  return { p, detalles, unit, total: unit * l.cantidad };
}

const totales = () => {
  const sub = pedido.reduce((s, l) => s + lineaInfo(l).total, 0);
  const envio = cliente.entrega === "delivery" ? Number(carta.costoDelivery) || 0 : 0;
  return { sub, envio, total: sub + envio, unidades: pedido.reduce((s, l) => s + l.cantidad, 0) };
};

function actualizarBarra(animar) {
  const b = $("#barra-pedido");
  const t = totales();
  const estabaOculta = b.hidden;
  b.hidden = t.unidades === 0 || !puedePedir();
  $("#bp-cantidad").textContent = t.unidades;
  $("#bp-total").textContent = m(t.sub);
  b.classList.remove("entra", "pulso"); void b.offsetWidth;
  if (!b.hidden && animar) b.classList.add(estabaOculta ? "entra" : "pulso");
}

function modosEntrega() {
  const e = carta.entrega || {};
  return [e.delivery && ["delivery", "Delivery"], e.recojo && ["recojo", "Recojo"], e.mesa && ["mesa", "En mesa"]].filter(Boolean);
}

let ctrlPedido = null;
function abrirPedido() {
  const modos = modosEntrega();
  if (!modos.some(([k]) => k === cliente.entrega)) cliente.entrega = modos[0]?.[0] || "";
  if (!carta.pagos?.includes(cliente.pago)) cliente.pago = "";
  pintarPedido();
  $("#hpe-cuerpo").scrollTop = 0;
  ctrlPedido = abrirHoja($("#hoja-pedido"), { alCerrar: () => { ctrlPedido = null; } });
}

function pintarPedido() {
  const cuerpo = $("#hpe-cuerpo"), pie = $("#hpe-pie");
  if (!pedido.length) { ctrlPedido?.cerrar(); return; }
  const modos = modosEntrega();
  const t = totales();
  cuerpo.innerHTML = `
    <div class="hpe-cabecera hoja-cabecera-arrastre">
      <h2 class="titulo-l" id="hpe-titulo">Tu pedido</h2>
      <button class="boton-icono" data-cerrar aria-label="Cerrar">${ICONOS.cerrar}</button>
    </div>
    <div class="items">${pedido.map((l, i) => {
      const { p, detalles, total } = lineaInfo(l);
      const txt = detalles.map((d) => `${esc(d.grupo)}: ${d.opciones.map((o) => esc(o.nombre)).join(", ")}`).join(" · ");
      return `<div class="item">
        ${foto(p.imagen, p.nombre)}
        <div class="item-texto"><strong>${esc(p.nombre)}</strong>${txt ? `<small>${txt}</small>` : ""}${l.nota ? `<small>“${esc(l.nota)}”</small>` : ""}<span class="precio">${m(total)}</span></div>
        <div class="contador" role="group" aria-label="Cantidad de ${esc(p.nombre)}">
          <button data-linea-menos="${i}" aria-label="${l.cantidad === 1 ? "Quitar" : "Quitar uno"}">${l.cantidad === 1 ? ICONOS.basura.replace('<svg', '<svg style="width:17px;height:17px"') : "−"}</button>
          <output>${l.cantidad}</output>
          <button data-linea-mas="${i}" aria-label="Agregar uno">+</button>
        </div>
      </div>`;
    }).join("")}</div>
    <button class="agregar-mas" data-cerrar>+ Agregar más productos</button>

    ${modos.length > 1 ? `<div class="bloque"><h3>Entrega</h3>
      <div class="segmentado" role="group" aria-label="Tipo de entrega">${modos.map(([k, n]) => `<button data-entrega="${k}" aria-pressed="${cliente.entrega === k}">${n}</button>`).join("")}</div>
    </div>` : modos.length === 1 ? `<div class="bloque"><h3>Entrega</h3><div class="modo" style="justify-self:start">${esc(modos[0][1])}</div></div>` : ""}

    <div class="bloque"><h3>Tus datos</h3>
      <label class="campo"><span>Nombre</span><input class="entrada" data-cliente="nombre" autocomplete="name" maxlength="60" placeholder="¿A nombre de quién?" value="${esc(cliente.nombre)}" /></label>
      ${cliente.entrega === "delivery" ? `
      <label class="campo"><span>Dirección</span><input class="entrada" data-cliente="direccion" autocomplete="street-address" maxlength="120" placeholder="Calle, número, distrito" value="${esc(cliente.direccion)}" /></label>
      <label class="campo"><span>Referencia</span><input class="entrada" data-cliente="referencia" maxlength="100" placeholder="Opcional · frente al parque, piso 3…" value="${esc(cliente.referencia)}" /></label>` : ""}
      ${cliente.entrega === "mesa" ? `
      <label class="campo"><span>Número de mesa</span><input class="entrada" data-cliente="mesa" maxlength="10" placeholder="Ej.: 7" value="${esc(cliente.mesa)}" /></label>` : ""}
    </div>

    ${carta.pagos?.length ? `<div class="bloque"><h3>Pago</h3>
      <div class="fichas">${carta.pagos.map((pg) => `<button class="ficha" data-pago="${esc(pg)}" aria-pressed="${cliente.pago === pg}">${esc(pg)}</button>`).join("")}</div>
    </div>` : ""}

    <div class="bloque">
      <label class="campo"><span>Nota para el restaurante</span><textarea class="entrada" data-cliente="nota" rows="2" maxlength="200" placeholder="Opcional">${esc(cliente.nota)}</textarea></label>
    </div>

    <div class="resumen">
      <div><span>Subtotal</span><span>${m(t.sub)}</span></div>
      ${cliente.entrega === "delivery" ? `<div><span>Delivery</span><span>${t.envio ? m(t.envio) : "Por confirmar"}</span></div>` : ""}
      <div class="total"><span>Total</span><span>${m(t.total)}</span></div>
    </div>`;

  pie.innerHTML = `<button class="boton boton-wa boton-ancho" data-enviar>${ICONOS.wa}Enviar pedido por WhatsApp</button>`;

  cuerpo.onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.cerrar !== undefined) return ctrlPedido?.cerrar();
    if (b.dataset.lineaMas) { pedido[+b.dataset.lineaMas].cantidad++; vibrar(4); }
    else if (b.dataset.lineaMenos) {
      const l = pedido[+b.dataset.lineaMenos];
      if (--l.cantidad <= 0) pedido.splice(+b.dataset.lineaMenos, 1);
      vibrar(4);
    }
    else if (b.dataset.entrega) { cliente.entrega = b.dataset.entrega; vibrar(4); }
    else if (b.dataset.pago) { cliente.pago = cliente.pago === b.dataset.pago ? "" : b.dataset.pago; vibrar(4); }
    else return;
    guardarPedido(); guardarCliente(); actualizarBarra(false);
    const st = cuerpo.scrollTop; pintarPedido(); cuerpo.scrollTop = st;
  };
  cuerpo.oninput = (e) => {
    const k = e.target.dataset.cliente; if (!k) return;
    cliente[k] = e.target.value; e.target.classList.remove("invalida"); guardarCliente();
  };
  pie.onclick = (e) => { if (e.target.closest("[data-enviar]")) enviarWhatsApp(); };
}

function guardarCliente() { localStorage.setItem(LS_CLIENTE, JSON.stringify(cliente)); }

function validar() {
  const faltan = [];
  if (!cliente.nombre.trim()) faltan.push("nombre");
  if (cliente.entrega === "delivery" && !cliente.direccion.trim()) faltan.push("direccion");
  if (cliente.entrega === "mesa" && !cliente.mesa.trim()) faltan.push("mesa");
  for (const k of faltan) $(`[data-cliente="${k}"]`)?.classList.add("invalida");
  if (faltan.length) {
    const el = $(`[data-cliente="${faltan[0]}"]`);
    el?.scrollIntoView({ block: "center", behavior: reducirMovimiento() ? "auto" : "smooth" });
    setTimeout(() => el?.focus({ preventScroll: true }), 300);
    vibrar([10, 40, 10]);
    aviso(faltan[0] === "nombre" ? "Escribe tu nombre" : faltan[0] === "direccion" ? "Escribe la dirección de entrega" : "Escribe el número de mesa", "error");
    return false;
  }
  return true;
}

function armarMensaje() {
  const t = totales();
  const codigo = Math.random().toString(36).slice(2, 6).toUpperCase();
  const L = [];
  L.push(`*Nuevo pedido · ${carta.nombre}*`, `Pedido #${codigo}`, "");
  for (const l of pedido) {
    const { p, detalles, total } = lineaInfo(l);
    L.push(`*${l.cantidad}× ${p.nombre}* — ${m(total)}`);
    for (const d of detalles) L.push(`   • ${d.grupo}: ${d.opciones.map((o) => o.nombre + (Number(o.precio) ? ` (+${m(o.precio)})` : "")).join(", ")}`);
    if (l.nota) L.push(`   ✎ ${l.nota}`);
  }
  L.push("", `Subtotal: ${m(t.sub)}`);
  if (cliente.entrega === "delivery") L.push(`Delivery: ${t.envio ? m(t.envio) : "por confirmar"}`);
  L.push(`*Total: ${m(t.total)}*`, "");
  L.push(`👤 ${cliente.nombre.trim()}`);
  if (cliente.entrega === "delivery") {
    L.push(`🛵 Delivery: ${cliente.direccion.trim()}`);
    if (cliente.referencia.trim()) L.push(`📍 Ref.: ${cliente.referencia.trim()}`);
  } else if (cliente.entrega === "recojo") L.push("🛍️ Recojo en el local");
  else if (cliente.entrega === "mesa") L.push(`🍽️ Mesa ${cliente.mesa.trim()}`);
  if (cliente.pago) L.push(`💳 Pago: ${cliente.pago}`);
  if (cliente.nota.trim()) L.push(`📝 ${cliente.nota.trim()}`);
  L.push("", `_Pedido hecho desde la carta digital_`);
  return L.join("\n");
}

function enviarWhatsApp() {
  if (!validar()) return;
  const numero = normalizarWhatsapp(carta.whatsapp);
  if (!whatsappValido(numero)) { aviso("Este restaurante aún no configuró su WhatsApp", "error"); return; }
  const url = `https://wa.me/${numero}?text=${encodeURIComponent(armarMensaje())}`;
  vibrar(15);
  const v = window.open(url, "_blank", "noopener");
  if (!v) location.href = url;
  mostrarListo();
}

function mostrarListo() {
  $("#hpe-cuerpo").innerHTML = `
    <div class="listo hoja-cabecera-arrastre">
      <div class="listo-icono">${ICONOS.check}</div>
      <h2 class="titulo-l" id="hpe-titulo">¡Tu pedido está listo en WhatsApp!</h2>
      <p>Solo toca <b>Enviar</b> en el chat de ${esc(carta.nombre)}. Te confirmarán el pedido por ahí.</p>
    </div>`;
  $("#hpe-pie").innerHTML = `
    <div style="display:grid;gap:10px">
      <button class="boton boton-ancho" data-nuevo>Hacer otro pedido</button>
      <button class="boton boton-sec boton-ancho" data-reabrir>Volver a abrir WhatsApp</button>
    </div>`;
  $("#hpe-pie").onclick = (e) => {
    if (e.target.closest("[data-nuevo]")) { pedido = []; guardarPedido(); actualizarBarra(false); ctrlPedido?.cerrar(); }
    if (e.target.closest("[data-reabrir]")) pintarPedido();
  };
}
