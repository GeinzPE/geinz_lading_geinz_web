// Catálogo de productos del negocio (como una carta): categorías, productos, variantes y precio por variante.
// Los comprobantes se arman tocando productos de aquí, en vez de escribirlos cada vez.
//
// Dónde se guarda: en el servidor (funciones leerCatalogoFacturacion / guardarCatalogoFacturacion).
// Si esas funciones aún no están publicadas, se guarda en este dispositivo y se avisa en pantalla.
import { $, esc, state, llamarTienda, toast, mensajeError, conCarga } from "./core.js";

export const MAX_PRODUCTOS = 300;
const nuevoId = (p = "") => p + Math.random().toString(36).slice(2, 7) + Date.now().toString(36).slice(-3);
const soles = (n) => "S/ " + Number(n || 0).toFixed(2);
const llaveLocal = () => "fac_cat_" + state.tiendaId;
const SIN_SERVIDOR = /not-found|unimplemented|unavailable|internal|failed-precondition/i;

/* ───────── Datos ───────── */
const num = (v, max) => Math.min(Math.max(Math.round((parseFloat(String(v).replace(",", ".")) || 0) * 100) / 100, 0), max);
const txt = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

/** Deja el catálogo con tipos y límites seguros (igual que lo hace el servidor). */
export function limpiar(c) {
  const cats = (c?.categorias || []).map((k) => ({ id: k.id || nuevoId("c"), nombre: txt(k.nombre, 40) || "Sin nombre" }));
  if (!cats.length) cats.push({ id: nuevoId("c"), nombre: "General" });
  const ids = new Set(cats.map((k) => k.id));
  const productos = (c?.productos || []).slice(0, MAX_PRODUCTOS).map((p) => ({
    id: p.id || nuevoId("p"), categoriaId: ids.has(p.categoriaId) ? p.categoriaId : cats[0].id,
    nombre: txt(p.nombre, 60), tipo: p.tipo === "servicio" ? "servicio" : "producto", precio: num(p.precio, 99999), disponible: p.disponible !== false,
    grupos: (p.grupos || []).slice(0, 10).map((g) => {
      const opciones = (g.opciones || []).slice(0, 30).map((o) => ({ id: o.id || nuevoId("o"), nombre: txt(o.nombre, 40), precio: num(o.precio, 9999) })).filter((o) => o.nombre);
      const multiple = g.tipo === "multiple";
      return { id: g.id || nuevoId("g"), nombre: txt(g.nombre, 40), tipo: multiple ? "multiple" : "unico", obligatorio: !!g.obligatorio,
        max: multiple ? Math.min(Math.max(parseInt(g.max) || opciones.length, 1), Math.max(opciones.length, 1)) : 1, opciones };
    }).filter((g) => g.nombre && g.opciones.length),
  })).filter((p) => p.nombre);
  return { categorias: cats, productos };
}

let cache = null, cacheTienda = "";
export const catalogoLocal = () => cache && cacheTienda === state.tiendaId && cache.local;

export async function leerCatalogo(forzar = false) {
  if (!forzar && cache && cacheTienda === state.tiendaId) return cache;
  let cat, local = false;
  try { cat = (await llamarTienda("leerCatalogoFacturacion")).catalogo; }
  catch (e) {
    if (state.demo || !SIN_SERVIDOR.test(String(e.code || e.message))) throw e;
    local = true;
    try { cat = JSON.parse(localStorage.getItem(llaveLocal())); } catch {}
  }
  cache = { ...limpiar(cat), local }; cacheTienda = state.tiendaId;
  return cache;
}

async function guardarCatalogo(cat) {
  const limpio = limpiar(cat);
  let local = false;
  try { await llamarTienda("guardarCatalogoFacturacion", { catalogo: limpio }); }
  catch (e) {
    if (state.demo || !SIN_SERVIDOR.test(String(e.code || e.message))) throw e;
    local = true;
  }
  if (local || cache?.local) localStorage.setItem(llaveLocal(), JSON.stringify(limpio));
  cache = { ...limpio, local }; cacheTienda = state.tiendaId;
  return cache;
}

/** Precio de un producto con las opciones elegidas: precio base + lo que suma cada opción. */
/** Unidad de medida SUNAT: NIU para productos, ZZ para servicios. */
export const unidadDe = (p) => (p.tipo === "servicio" ? "ZZ" : "NIU");

export function precioDe(p, sel = {}) {
  let t = Number(p.precio) || 0;
  for (const g of p.grupos || []) for (const oid of sel[g.id] || []) { const o = g.opciones.find((x) => x.id === oid); if (o) t += Number(o.precio) || 0; }
  return Math.round(t * 100) / 100;
}
export function precioDesde(p) {
  let b = Number(p.precio) || 0, varia = false;
  for (const g of p.grupos || []) if (g.obligatorio && g.opciones.length) {
    const min = Math.min(...g.opciones.map((o) => o.precio));
    if (g.opciones.some((o) => o.precio !== min)) varia = true;
    b += min;
  }
  return { precio: b, desde: varia };
}
const textoPrecio = (p) => { const d = precioDesde(p); return (d.desde ? "desde " : "") + soles(d.precio); };

/* ───────── Hojas (mismo sistema que el resto de la app: ui.js se encarga del botón atrás y de arrastrar) ───────── */
function hoja(html, etiqueta) {
  const capa = document.createElement("div");
  capa.className = "capa capa-cat";
  capa.innerHTML = `<div class="hoja" role="dialog" aria-modal="true" aria-label="${esc(etiqueta)}">${html}</div>`;
  document.body.appendChild(capa);
  return { capa, h: capa.firstElementChild, cerrar: () => { capa.classList.add("sale"); setTimeout(() => capa.remove(), 260); } };
}

const X = `<svg class="ico" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>`;
const MAS = `<svg class="ico" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>`;
const BASURA = `<svg class="ico" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>`;
const BUSCAR = `<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>`;

/* ───────── PANTALLA: Catálogo ───────── */
export async function catalogo(root) {
  if (!state.tiendaId) { root.innerHTML = `<div class="card"><h1>Sin negocio activado</h1><p class="sub" style="margin-top:10px">Para armar tu catálogo primero necesitas un negocio con facturación.</p></div>`; return; }
  let cat = await leerCatalogo(true), filtro = "todos", texto = "", tf = "todos";
  const nombreCat = (id) => cat.categorias.find((k) => k.id === id)?.nombre || "";

  root.innerHTML = `<div class="pag-cab"><div><h1>Mi catálogo</h1><p class="sub">Tus productos o servicios, con sus variantes y precios. Al emitir, solo los tocas.</p></div>
      <div class="cat-acc"><button id="cNuevo" type="button">${MAS}Nuevo producto o servicio</button><button id="cCats" class="sec" type="button">Categorías</button></div></div>
    <div id="cAviso"></div>
    <div class="herramientas"><label class="buscar">${BUSCAR}<input id="cBuscar" type="search" placeholder="Buscar en tu catálogo" autocomplete="off"></label><div class="chips tipos" id="cTipos" role="group" aria-label="Tipo"></div><div class="chips" id="cChips" role="group" aria-label="Categoría"></div></div>
    <div class="lista" id="cLista"></div>`;

  const aviso = () => {
    $("#cAviso", root).innerHTML = cat.local ? `<div class="aviso">Tu catálogo se está guardando <b>solo en este dispositivo</b>. En otro celular o computadora no aparecerá. Estamos activando el guardado en la nube.</div>` : "";
  };
  const tipos = () => {
    const n = (t) => cat.productos.filter((p) => p.tipo === t).length;
    $("#cTipos", root).innerHTML = [["todos", "Todo", cat.productos.length], ["producto", "Productos", n("producto")], ["servicio", "Servicios", n("servicio")]]
      .map(([k, nm, c]) => `<button type="button" data-t="${k}" class="${k === tf ? "on" : ""}">${nm} <small>${c}</small></button>`).join("");
    root.querySelectorAll("[data-t]").forEach((b) => (b.onclick = () => { tf = b.dataset.t; tipos(); lista(); }));
  };
  const chips = () => {
    $("#cChips", root).innerHTML = [["todos", "Todos"], ...cat.categorias.map((k) => [k.id, k.nombre])]
      .map(([k, n]) => `<button type="button" data-f="${esc(k)}" class="${k === filtro ? "on" : ""}">${esc(n)}</button>`).join("");
    root.querySelectorAll("[data-f]").forEach((b) => (b.onclick = () => { filtro = b.dataset.f; chips(); lista(); }));
  };
  const lista = () => {
    const t = texto.trim().toLowerCase();
    const l = cat.productos.filter((p) => (tf === "todos" || p.tipo === tf) && (filtro === "todos" || p.categoriaId === filtro) && (!t || p.nombre.toLowerCase().includes(t)));
    $("#cLista", root).innerHTML = l.length ? l.map((p) => {
      const nv = p.grupos.length;
      return `<div class="prod ${p.disponible ? "" : "off"}"><button class="prod-cuerpo" type="button" data-e="${esc(p.id)}">
          <span class="prod-ini">${esc((p.nombre[0] || "?").toUpperCase())}</span>
          <span class="f-txt"><b>${esc(p.nombre)}</b><small><strong>${textoPrecio(p)}</strong>${p.tipo === "servicio" && tf === "todos" && !/servicio/i.test(nombreCat(p.categoriaId)) ? " · Servicio" : ""}${nombreCat(p.categoriaId) ? " · " + esc(nombreCat(p.categoriaId)) : ""}${nv ? ` · ${nv} ${nv === 1 ? "variante" : "variantes"}` : ""}${p.disponible ? "" : " · No disponible"}</small></span></button>
        <button class="prod-sw" type="button" role="switch" aria-checked="${p.disponible}" aria-label="${esc(p.nombre)}: ${p.disponible ? "disponible" : "no disponible"}" data-d="${esc(p.id)}"><i></i></button></div>`;
    }).join("") : `<div class="vacio">${cat.productos.length ? "Nada coincide con tu búsqueda." : "Aún no tienes nada en tu catálogo.<br>Agrega tu primer producto o servicio y podrás emitir en dos toques."}
      ${cat.productos.length ? "" : `<div class="acciones" style="justify-content:center"><button id="cVacioNuevo" type="button">${MAS}Agregar mi primer producto o servicio</button></div>`}</div>`;
    root.querySelectorAll("[data-e]").forEach((b) => (b.onclick = () => editor(cat.productos.find((p) => p.id === b.dataset.e))));
    root.querySelectorAll("[data-d]").forEach((b) => (b.onclick = async () => {
      const p = cat.productos.find((x) => x.id === b.dataset.d); p.disponible = !p.disponible; lista();
      try { cat = await guardarCatalogo(cat); } catch (e) { p.disponible = !p.disponible; lista(); toast(mensajeError(e), true); }
    }));
    $("#cVacioNuevo", root)?.addEventListener("click", () => editor());
  };

  const persistir = async () => { cat = await guardarCatalogo(cat); aviso(); tipos(); chips(); lista(); };

  /* Editor de un producto */
  function editor(orig) {
    if (!orig && cat.productos.length >= MAX_PRODUCTOS) return toast(`Máximo ${MAX_PRODUCTOS} productos`, true);
    const p = orig ? structuredClone(orig) : { id: nuevoId("p"), categoriaId: filtro !== "todos" ? filtro : cat.categorias[0].id, nombre: "", tipo: tf === "servicio" ? "servicio" : "producto", precio: "", disponible: true, grupos: [] };
    const { h, cerrar } = hoja(`<h2 id="eTit">${orig ? (orig.tipo === "servicio" ? "Editar servicio" : "Editar producto") : "Nuevo producto o servicio"}</h2><div id="eCuerpo"></div>`, "Producto o servicio");
    const cuerpo = $("#eCuerpo", h);
    const dibuja = () => {
      const sv = p.tipo === "servicio";
      if (orig) $("#eTit", h).textContent = sv ? "Editar servicio" : "Editar producto";
      cuerpo.innerHTML = `<div class="chips tipos" role="group" aria-label="Tipo"><button type="button" data-tp="producto" class="${sv ? "" : "on"}">Producto</button><button type="button" data-tp="servicio" class="${sv ? "on" : ""}">Servicio</button></div>
        <label class="f" style="margin-top:12px">${sv ? "Nombre del servicio" : "Nombre del producto"}</label><input id="eNom" value="${esc(p.nombre)}" placeholder="${sv ? "Ej: Corte de cabello, Instalación, Consulta" : "Ej: Pollo a la brasa"}" maxlength="60" autocomplete="off">
        <div class="row" style="margin-top:12px"><div><label class="f">Categoría</label><select id="eCat">${cat.categorias.map((k) => `<option value="${esc(k.id)}" ${k.id === p.categoriaId ? "selected" : ""}>${esc(k.nombre)}</option>`).join("")}</select></div>
          <div><label class="f">Precio base S/</label><input id="ePre" type="number" inputmode="decimal" min="0" step="any" placeholder="0.00" value="${esc(Number(p.precio) ? p.precio : "")}"></div></div>
        <p class="hint">${sv ? "Con IGV incluido. Si el servicio tiene opciones (ej. corte simple, corte + barba, revisión a domicilio), deja el base en 0 y pon el precio completo en cada opción." : "Con IGV incluido. Si cada variante tiene su propio precio completo (ej. 1/4, 1/2, entero), deja el base en 0 y pon el precio entero en cada opción."}</p>
        <div class="vbar"><h3>${sv ? "Opciones" : "Variantes"}</h3><button id="eAddG" class="sec sm" type="button">${MAS}Agregar grupo</button></div>
        <div id="eGrupos">${p.grupos.length ? p.grupos.map((g, gi) => `<div class="grupo" data-g="${gi}">
          <div class="grupo-cab"><input data-gk="nombre" value="${esc(g.nombre)}" placeholder="${sv ? "Ej: Tipo de corte, Paquete, Adicionales" : "Ej: Tamaño, Sabor, Extras"}" maxlength="40" aria-label="Nombre del grupo">
            <button class="x" type="button" data-delg aria-label="Quitar grupo">${BASURA}</button></div>
          <div class="grupo-op"><select data-gk="tipo" aria-label="Tipo"><option value="unico" ${g.tipo !== "multiple" ? "selected" : ""}>Elige una</option><option value="multiple" ${g.tipo === "multiple" ? "selected" : ""}>Elige varias</option></select>
            <label class="chk"><input type="checkbox" data-gk="obligatorio" ${g.obligatorio ? "checked" : ""}> Obligatorio</label></div>
          ${g.opciones.map((o, oi) => `<div class="opc" data-o="${oi}"><input data-ok="nombre" value="${esc(o.nombre)}" placeholder="Opción" maxlength="40" aria-label="Opción">
            <input data-ok="precio" type="number" inputmode="decimal" min="0" step="any" placeholder="+ S/ 0.00" value="${o.precio || ""}" aria-label="Precio de la opción">
            <button class="x" type="button" data-delo aria-label="Quitar opción">${X}</button></div>`).join("")}
          <button class="sec sm" type="button" data-addo>${MAS}Agregar opción</button></div>`).join("") : `<p class="hint" style="margin:0 0 4px">${sv ? "Sin opciones. Úsalas para tipos de servicio, paquetes o adicionales con precio." : "Sin variantes. Úsalas para tamaños, sabores o extras con precio."}</p>`}</div>
        <div class="acciones"><button id="eOk" type="button">${orig ? "Guardar cambios" : "Agregar al catálogo"}</button>${orig ? `<button id="eDel" class="bad" type="button">Eliminar</button>` : ""}</div>`;
      cuerpo.querySelectorAll("[data-tp]").forEach((b) => (b.onclick = () => { p.tipo = b.dataset.tp; const k = cat.categorias.find((x) => /servicio/i.test(x.nombre)); if (!orig && p.tipo === "servicio" && k) p.categoriaId = k.id; dibuja(); }));
      $("#eNom", cuerpo).oninput = (e) => (p.nombre = e.target.value);
      $("#eCat", cuerpo).onchange = (e) => (p.categoriaId = e.target.value);
      $("#ePre", cuerpo).oninput = (e) => (p.precio = e.target.value);
      $("#eAddG", cuerpo).onclick = () => { p.grupos.push({ id: nuevoId("g"), nombre: "", tipo: "unico", obligatorio: true, max: 1, opciones: [{ id: nuevoId("o"), nombre: "", precio: "" }] }); dibuja(); };
      cuerpo.querySelectorAll(".grupo").forEach((el) => {
        const g = p.grupos[el.dataset.g];
        el.querySelectorAll("[data-gk]").forEach((i) => (i.oninput = i.onchange = () => { g[i.dataset.gk] = i.type === "checkbox" ? i.checked : i.value; }));
        el.querySelector("[data-delg]").onclick = () => { p.grupos.splice(el.dataset.g, 1); dibuja(); };
        el.querySelector("[data-addo]").onclick = () => { g.opciones.push({ id: nuevoId("o"), nombre: "", precio: "" }); dibuja(); el.parentElement && cuerpo.querySelectorAll(".grupo")[el.dataset.g]?.querySelector(".opc:last-of-type [data-ok=nombre]")?.focus(); };
        el.querySelectorAll(".opc").forEach((oe) => {
          const o = g.opciones[oe.dataset.o];
          oe.querySelectorAll("[data-ok]").forEach((i) => (i.oninput = () => { o[i.dataset.ok] = i.value; }));
          oe.querySelector("[data-delo]").onclick = () => { g.opciones.splice(oe.dataset.o, 1); dibuja(); };
        });
      });
      $("#eOk", cuerpo).onclick = (ev) => conCarga(ev.currentTarget, "Guardando…", async () => {
        try {
          if (!txt(p.nombre, 60)) throw new Error("Ponle un nombre.");
          const sin = p.grupos.filter((g) => !txt(g.nombre, 40) || !g.opciones.some((o) => txt(o.nombre, 40)));
          if (sin.length) throw new Error("Cada grupo de variantes necesita un nombre y al menos una opción. Quita el que no uses.");
          if (!(num(p.precio, 99999) > 0) && !p.grupos.some((g) => g.opciones.some((o) => num(o.precio, 9999) > 0))) throw new Error("Pon un precio: en el producto/servicio o en sus opciones.");
          const lim = limpiar({ categorias: cat.categorias, productos: [p] }).productos[0];
          const i = cat.productos.findIndex((x) => x.id === p.id);
          if (i >= 0) cat.productos[i] = lim; else cat.productos.unshift(lim);
          await persistir(); cerrar(); toast(orig ? "Cambios guardados ✅" : (p.tipo === "servicio" ? "Servicio agregado ✅" : "Producto agregado ✅"));
        } catch (e) { toast(mensajeError(e), true); throw e; }
      }).catch(() => {});
      $("#eDel", cuerpo)?.addEventListener("click", async () => {
        if (!confirm(`¿Eliminar «${orig.nombre}» del catálogo?`)) return;
        const antes = cat.productos; cat.productos = antes.filter((x) => x.id !== p.id);
        try { await persistir(); cerrar(); toast("Eliminado"); } catch (e) { cat.productos = antes; toast(mensajeError(e), true); }
      });
    };
    dibuja();
    setTimeout(() => { if (!orig) $("#eNom", cuerpo)?.focus({ preventScroll: true }); }, 350);
  }

  /* Categorías */
  function categorias() {
    const copia = structuredClone(cat.categorias);
    const { h, cerrar } = hoja(`<h2>Categorías</h2><p class="sub">Agrupa tus productos o servicios (Bebidas, Platos, Cortes, Instalaciones, Reparaciones…).</p><div id="kLista"></div>
      <div class="acciones"><button id="kAdd" class="sec" type="button">${MAS}Agregar categoría</button><button id="kOk" type="button">Guardar</button></div>`, "Categorías");
    const dibuja = () => {
      $("#kLista", h).innerHTML = copia.map((k, i) => `<div class="opc" data-i="${i}"><input value="${esc(k.nombre)}" maxlength="40" aria-label="Nombre de la categoría">
        <button class="x" type="button" aria-label="Quitar categoría" ${copia.length < 2 ? "disabled" : ""}>${BASURA}</button></div>`).join("");
      h.querySelectorAll("#kLista .opc").forEach((el) => {
        el.querySelector("input").oninput = (e) => (copia[el.dataset.i].nombre = e.target.value);
        el.querySelector("button").onclick = () => { copia.splice(el.dataset.i, 1); dibuja(); };
      });
    };
    dibuja();
    $("#kAdd", h).onclick = () => { copia.push({ id: nuevoId("c"), nombre: "" }); dibuja(); h.querySelector("#kLista .opc:last-child input").focus(); };
    $("#kOk", h).onclick = (ev) => conCarga(ev.currentTarget, "Guardando…", async () => {
      try {
        const k = copia.filter((x) => txt(x.nombre, 40));
        if (!k.length) throw new Error("Deja al menos una categoría.");
        cat = await guardarCatalogo({ categorias: k, productos: cat.productos });
        if (filtro !== "todos" && !cat.categorias.some((x) => x.id === filtro)) filtro = "todos";
        aviso(); tipos(); chips(); lista(); cerrar(); toast("Categorías guardadas ✅");
      } catch (e) { toast(mensajeError(e), true); }
    });
  }

  $("#cNuevo", root).onclick = () => editor();
  $("#cCats", root).onclick = categorias;
  $("#cBuscar", root).oninput = (e) => { texto = e.target.value; lista(); };
  aviso(); tipos(); chips(); lista();
}

/* ───────── SELECTOR al emitir ───────── */
/** Abre la hoja con el catálogo. `agregar({ descripcion, precio, cantidad })` suma la línea al comprobante. */
export async function abrirSelector(agregar) {
  let cat;
  try { cat = await leerCatalogo(); } catch (e) { return toast(mensajeError(e), true); }
  const lista = cat.productos.filter((p) => p.disponible);
  const { h, capa, cerrar } = hoja(`<div id="sCont"></div>`, "Elegir productos o servicios");
  const cont = $("#sCont", h);
  let filtro = "todos", texto = "", tf = "todos", n = 0, monto = 0;
  const cuenta = {}; // cuántas veces se agregó cada producto (para la marca)

  const suma = (p, linea) => { agregar(linea); cuenta[p.id] = (cuenta[p.id] || 0) + linea.cantidad; n += linea.cantidad; monto += linea.cantidad * linea.precio; navigator.vibrate?.(8); };

  const principal = () => {
    cont.innerHTML = `<div class="sel-cab"><div><h2>Mi catálogo</h2><p class="sub">Toca un producto o servicio para agregarlo.</p></div><button class="sec sm icono" type="button" data-cerrar aria-label="Cerrar">${X}</button></div>
      ${lista.length ? `<label class="buscar">${BUSCAR}<input id="sBuscar" type="search" placeholder="Buscar producto o servicio" autocomplete="off" value="${esc(texto)}"></label>
      ${lista.some((p) => p.tipo === "servicio") && lista.some((p) => p.tipo !== "servicio") ? `<div class="chips tipos" id="sTipos" role="group" aria-label="Tipo">${[["todos", "Todo"], ["producto", "Productos"], ["servicio", "Servicios"]].map(([k, nm]) => `<button type="button" data-st="${k}" class="${k === tf ? "on" : ""}">${nm}</button>`).join("")}</div>` : ""}
      <div class="chips" id="sChips" role="group" aria-label="Categoría"></div><div class="sel-lista" id="sLista"></div>
      <div class="sel-pie"><button class="full" type="button" data-cerrar id="sListo"></button></div>`
      : `<div class="vacio">Tu catálogo está vacío.<br>Agrega tus productos o servicios una vez y luego emites en dos toques.<div class="acciones" style="justify-content:center"><a class="btn" href="#/catalogo" data-ir>Ir a mi catálogo</a></div></div>`}`;
    h.querySelectorAll("[data-cerrar]").forEach((b) => (b.onclick = cerrar));
    h.querySelector("[data-ir]")?.addEventListener("click", cerrar);
    if (!lista.length) return;
    const pintar = () => {
      const t = texto.trim().toLowerCase();
      const l = lista.filter((p) => (tf === "todos" || p.tipo === tf) && (filtro === "todos" || p.categoriaId === filtro) && (!t || p.nombre.toLowerCase().includes(t)));
      $("#sLista", h).innerHTML = l.length ? l.map((p) => `<button class="sel-fila" type="button" data-p="${esc(p.id)}"><span class="f-txt"><b>${esc(p.nombre)}</b>
        <small>${p.tipo === "servicio" ? "Servicio" + (p.grupos.length ? " · " : "") : ""}${p.grupos.length ? p.grupos.map((g) => esc(g.nombre)).join(" · ") : (p.tipo === "servicio" ? "" : "Toca para agregar")}</small></span>
        <span class="mt">${textoPrecio(p)}</span>${cuenta[p.id] ? `<span class="marca-n">${cuenta[p.id]}</span>` : `<span class="marca-n vacia">${MAS}</span>`}</button>`).join("")
        : `<p class="vacio">Nada coincide.</p>`;
      h.querySelectorAll("[data-p]").forEach((b) => (b.onclick = () => {
        const p = lista.find((x) => x.id === b.dataset.p);
        if (p.grupos.length) return variantes(p);
        suma(p, { descripcion: p.nombre, precio: precioDe(p), cantidad: 1, unidad: unidadDe(p) }); pintar(); pie();
      }));
    };
    const pie = () => { $("#sListo", h).textContent = n ? `Listo · ${n} ${n === 1 ? "ítem" : "ítems"} · ${soles(monto)}` : "Cerrar"; };
    const chips = () => {
      $("#sChips", h).innerHTML = [["todos", "Todos"], ...cat.categorias.filter((k) => lista.some((p) => p.categoriaId === k.id)).map((k) => [k.id, k.nombre])]
        .map(([k, nm]) => `<button type="button" data-f="${esc(k)}" class="${k === filtro ? "on" : ""}">${esc(nm)}</button>`).join("");
      h.querySelectorAll("[data-f]").forEach((b) => (b.onclick = () => { filtro = b.dataset.f; chips(); pintar(); }));
    };
    h.querySelectorAll("[data-st]").forEach((b) => (b.onclick = () => { tf = b.dataset.st; h.querySelectorAll("[data-st]").forEach((x) => x.classList.toggle("on", x === b)); pintar(); }));
    $("#sBuscar", h).oninput = (e) => { texto = e.target.value; pintar(); };
    chips(); pintar(); pie();
  };

  /* Paso de variantes: elegir tamaño / sabor / extras y la cantidad */
  const variantes = (p) => {
    const sel = {}; let cant = 1;
    for (const g of p.grupos) sel[g.id] = g.obligatorio && g.tipo !== "multiple" && g.opciones[0] ? [g.opciones[0].id] : [];
    const total = () => precioDe(p, sel) * cant;
    const faltan = () => p.grupos.filter((g) => g.obligatorio && !(sel[g.id] || []).length);
    cont.innerHTML = `<button class="volver" type="button" id="vBack"><svg class="ico" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>Catálogo</button>
      <h2 style="margin-top:6px">${esc(p.nombre)}</h2>
      ${p.grupos.map((g) => `<fieldset class="vgrupo" data-g="${esc(g.id)}"><legend>${esc(g.nombre)} <small>${g.tipo === "multiple" ? `hasta ${g.max}` : "elige una"}${g.obligatorio ? " · obligatorio" : ""}</small></legend>
        ${g.opciones.map((o) => `<label class="vop"><input type="${g.tipo === "multiple" ? "checkbox" : "radio"}" name="g_${esc(g.id)}" value="${esc(o.id)}" ${(sel[g.id] || []).includes(o.id) ? "checked" : ""}>
          <span class="vop-n">${esc(o.nombre)}</span><span class="vop-p">${o.precio ? (p.precio > 0 || g.tipo === "multiple" ? "+ " : "") + soles(o.precio) : "Incluido"}</span></label>`).join("")}</fieldset>`).join("")}
      <div class="cant-fila"><span>Cantidad</span><div class="paso-cant"><button type="button" id="vMenos" aria-label="Menos">−</button><b id="vCant">1</b><button type="button" id="vMas" aria-label="Más">+</button></div></div>
      <div class="sel-pie"><button class="full" type="button" id="vOk"></button></div>`;
    const pie = () => { $("#vCant", h).textContent = cant; $("#vOk", h).textContent = `Agregar · ${soles(total())}`; $("#vMenos", h).disabled = cant <= 1; };
    h.querySelectorAll(".vgrupo").forEach((fs) => {
      const g = p.grupos.find((x) => x.id === fs.dataset.g);
      fs.querySelectorAll("input").forEach((i) => (i.onchange = () => {
        if (g.tipo === "multiple") {
          const marcados = [...fs.querySelectorAll("input:checked")];
          if (marcados.length > g.max) { i.checked = false; return toast(`Máximo ${g.max} en ${g.nombre}`, true); }
          sel[g.id] = marcados.map((x) => x.value);
        } else sel[g.id] = [i.value];
        pie();
      }));
    });
    $("#vBack", h).onclick = principal;
    $("#vMenos", h).onclick = () => { if (cant > 1) { cant--; pie(); } };
    $("#vMas", h).onclick = () => { if (cant < 999) { cant++; pie(); } };
    $("#vOk", h).onclick = () => {
      const f = faltan(); if (f.length) return toast(`Elige: ${f.map((g) => g.nombre).join(", ")}`, true);
      const partes = p.grupos.flatMap((g) => (sel[g.id] || []).map((oid) => g.opciones.find((o) => o.id === oid)?.nombre).filter(Boolean));
      suma(p, { descripcion: partes.length ? `${p.nombre} (${partes.join(", ")})` : p.nombre, precio: precioDe(p, sel), cantidad: cant, unidad: unidadDe(p) });
      principal();
    };
    pie(); h.scrollTop = 0;
  };

  principal();
}
