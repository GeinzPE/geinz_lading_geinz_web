import { db } from "../../../db/db.js";
import { tiendaSubCol, tiendaSubDoc } from "../../../rutas/rutas.js";
import { APP } from "../nucleo/estado.js";
import { escapeHtml, showToast } from "../nucleo/utilidades.js";
import { peCargarLeaflet } from "../dialogos/punto-entrega.js"; // ajusta la ruta si punto-entrega.js está en otra carpeta
import {
  addDoc,
  deleteDoc,
  getDocs,
  setDoc,
  writeBatch,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════════ TARIFA POR CALLES ══════════════
   Generales (solo lectura):
     Tiendas/peru/departamento/{dep}/provincia/{prov}/distrito/{localidad}/calles_{localidad}/{id}
     { nombre, lat, lng, precio_delivery, coordenadas }
   Del negocio (editables):
     .../distrito/{localidad}/tiendas/{tiendaId}/calles_delivery/{id}
     { nombre, lat, lng, precio, propia, gen_id }
   Zonas dibujadas (NUEVO):
     .../distrito/{localidad}/tiendas/{tiendaId}/zonas_calles/{id}
     { nombre, precio, puntos:[{lat,lng}], creado }
   ════════════════════════════════════════════════ */

const LIMITE_LISTA = 60;
const LIMITE_DISP = 25;

const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
const aNum = (v) => {
  const n = typeof v === "string" ? parseFloat(v.replace(",", ".")) : Number(v);
  return Number.isFinite(n) ? n : null;
};

const colGeneral = () =>
  tiendaSubCol(
    APP.localidad,
    "calles_" + String(APP.localidad).toLowerCase(),
  );
const colPropia = () =>
  tiendaSubCol(APP.localidad, "tiendas", APP.tiendaId, "calles_delivery");
const docPropia = (id) =>
  tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "calles_delivery", id);
const colZonas = () =>
  tiendaSubCol(APP.localidad, "tiendas", APP.tiendaId, "zonas_calles");
const docZona = (id) =>
  tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "zonas_calles", id);

let generales = [];
let generalesOk = false;
const propias = new Map();
let propiasOk = false;
const zonas = new Map();
let zonasOk = false;

let box, buscarEl, tituloEl, listEl, dispTituloEl, dispEl;
let ov, map, capa, capaZonas, leyenda;
let marcadores = new Map();
let mapBuscarEl, mapResEl, drawBtn, hintEl;
let mapaYaEncuadrado = false;
let zonasBtn, zonasPanel, dlgEl;

/* estado del dibujo */
let dibujando = false;
let trazo = null;
let puntosTrazo = [];
let acabaDeDibujar = false;
let previo = null;

export const callesTotal = () => propias.size;

/* ── Geometría ─────────────────────────────────────────── */
function dentro(lat, lng, pts) {
  let r = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const yi = pts[i].lat,
      xi = pts[i].lng,
      yj = pts[j].lat,
      xj = pts[j].lng;
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi)
      r = !r;
  }
  return r;
}
/* Si hay zonas superpuestas, manda la más reciente */
function zonaEn(lat, lng) {
  return [...zonas.values()]
    .sort((a, b) => b.creado - a.creado)
    .find((z) => dentro(lat, lng, z.puntos));
}
function centroide(pts) {
  const n = pts.length;
  return {
    lat: pts.reduce((s, p) => s + p.lat, 0) / n,
    lng: pts.reduce((s, p) => s + p.lng, 0) / n,
  };
}
const fmtPrecio = (n) => `S/ ${Number(n).toFixed(2)}`;

/* ── Carga ─────────────────────────────────────────────── */
export async function callesCargar(forzar = false) {
  try {
    const tareas = [];
    if (forzar || !generalesOk)
      tareas.push(
        getDocs(colGeneral()).then((snap) => {
          generales = snap.docs
            .map((d) => {
              const x = d.data();
              return {
                id: d.id,
                nombre: String(x.nombre || d.id),
                lat: aNum(x.lat),
                lng: aNum(x.lng),
              };
            })
            .filter((g) => g.lat != null && g.lng != null);
          generales.forEach((g) => (g.n = norm(g.nombre)));
          generalesOk = true;
        }),
      );
    if (forzar || !propiasOk)
      tareas.push(
        getDocs(colPropia()).then((snap) => {
          propias.clear();
          snap.docs.forEach((d) => {
            const x = d.data();
            propias.set(d.id, {
              id: d.id,
              nombre: String(x.nombre || d.id),
              lat: aNum(x.lat),
              lng: aNum(x.lng),
              precio: Math.max(0, Number(x.precio) || 0),
              propia: x.propia === true,
            });
          });
          propiasOk = true;
        }),
      );
    if (forzar || !zonasOk)
      tareas.push(
        getDocs(colZonas())
          .then((snap) => {
            zonas.clear();
            snap.docs.forEach((d) => {
              const x = d.data();
              const pts = (Array.isArray(x.puntos) ? x.puntos : [])
                .map((p) => ({ lat: aNum(p.lat), lng: aNum(p.lng) }))
                .filter((p) => p.lat != null && p.lng != null);
              if (pts.length >= 3)
                zonas.set(d.id, {
                  id: d.id,
                  nombre: String(x.nombre || "Zona"),
                  precio: Math.max(0, Number(x.precio) || 0),
                  puntos: pts,
                  creado: Number(x.creado) || 0,
                });
            });
            zonasOk = true;
          })
          .catch((e) => console.warn("No se pudieron cargar las zonas", e)),
      );
    await Promise.all(tareas);
  } catch (e) {
    console.error(e);
    showToast("❌ No se pudieron cargar las calles", true);
  }
  pintarLista();
}

/* ── Escrituras ────────────────────────────────────────── */
const datosDesdeGeneral = (g, precio) => ({
  nombre: g.nombre,
  lat: g.lat,
  lng: g.lng,
  precio,
  propia: false,
  gen_id: g.id,
});

async function guardarCampos(id, campos) {
  try {
    await setDoc(docPropia(id), campos, { merge: true });
    Object.assign(propias.get(id), campos);
    showToast("💾 Guardado");
    return true;
  } catch (e) {
    console.error(e);
    showToast("❌ No se pudo guardar", true);
    return false;
  }
}

async function agregarGeneral(g, precio = 0) {
  try {
    const data = datosDesdeGeneral(g, precio);
    await setDoc(docPropia(g.id), data);
    propias.set(g.id, { id: g.id, ...data });
    return true;
  } catch (e) {
    console.error(e);
    showToast("❌ No se pudo agregar", true);
    return false;
  }
}

async function agregarPropia({ nombre, lat, lng, precio }) {
  try {
    const data = { nombre, lat, lng, precio, propia: true, gen_id: null };
    const ref = await addDoc(colPropia(), data);
    propias.set(ref.id, { id: ref.id, ...data });
    return true;
  } catch (e) {
    console.error(e);
    showToast("❌ No se pudo agregar", true);
    return false;
  }
}

async function eliminar(id) {
  try {
    await deleteDoc(docPropia(id));
    propias.delete(id);
    return true;
  } catch (e) {
    console.error(e);
    showToast("❌ No se pudo quitar", true);
    return false;
  }
}

async function importarTodas() {
  if (!generalesOk) await callesCargar();
  const faltan = generales.filter((g) => !propias.has(g.id));
  if (!faltan.length) return showToast("Ya tienes todas las calles");
  if (
    !confirm(
      `Se copiarán ${faltan.length} calles a tu lista con precio S/ 0.\nLuego les pones precio a las que uses. ¿Continuar?`,
    )
  )
    return;
  try {
    for (let i = 0; i < faltan.length; i += 400) {
      const lote = faltan.slice(i, i + 400);
      const b = writeBatch(db);
      lote.forEach((g) => b.set(docPropia(g.id), datosDesdeGeneral(g, 0)));
      await b.commit();
      lote.forEach((g) =>
        propias.set(g.id, { id: g.id, ...datosDesdeGeneral(g, 0) }),
      );
    }
    showToast(`✅ ${faltan.length} calles importadas`);
  } catch (e) {
    console.error(e);
    showToast("❌ Falló la importación (puede estar incompleta)", true);
  }
  pintarLista();
}

/* ── Zonas: guardar / aplicar precio / borrar ──────────── */
async function guardarZona(z) {
  try {
    if (z.id) {
      await setDoc(
        docZona(z.id),
        { nombre: z.nombre, precio: z.precio },
        { merge: true },
      );
      zonas.set(z.id, { ...zonas.get(z.id), nombre: z.nombre, precio: z.precio });
    } else {
      const data = {
        nombre: z.nombre,
        precio: z.precio,
        puntos: z.puntos,
        creado: z.creado,
      };
      const ref = await addDoc(colZonas(), data);
      zonas.set(ref.id, { id: ref.id, ...data });
      z.id = ref.id;
    }
    return true;
  } catch (e) {
    console.error(e);
    showToast("❌ No se pudo guardar la zona", true);
    return false;
  }
}

async function borrarZona(id) {
  try {
    await deleteDoc(docZona(id));
    zonas.delete(id);
    return true;
  } catch (e) {
    console.error(e);
    showToast("❌ No se pudo quitar la zona", true);
    return false;
  }
}

/* Pone el precio de la zona a TODAS las calles dentro del dibujo */
async function aplicarZona(z) {
  const nuevas = generales.filter(
    (g) => !propias.has(g.id) && dentro(g.lat, g.lng, z.puntos),
  );
  const ya = [...propias.values()].filter(
    (c) => c.lat != null && c.lng != null && dentro(c.lat, c.lng, z.puntos),
  );
  if (!nuevas.length && !ya.length) {
    showToast("No hay calles dentro de esa zona");
    return;
  }
  const conflictos = ya.filter((c) => c.precio > 0 && c.precio !== z.precio);
  let pisar = true;
  if (conflictos.length)
    pisar = confirm(
      `${conflictos.length} calle(s) de esta zona ya tienen otro precio.\n\nAceptar = cambiarlas a ${fmtPrecio(z.precio)}\nCancelar = dejarlas como están (solo se actualizan las demás)`,
    );
  const ops = [];
  nuevas.forEach((g) =>
    ops.push({ id: g.id, data: datosDesdeGeneral(g, z.precio), nueva: true }),
  );
  ya.forEach((c) => {
    if (c.precio === z.precio) return;
    if (c.precio > 0 && !pisar) return;
    ops.push({ id: c.id, data: { precio: z.precio }, nueva: false });
  });
  if (!ops.length) return showToast("Las calles ya tenían ese precio");
  try {
    for (let i = 0; i < ops.length; i += 400) {
      const lote = ops.slice(i, i + 400);
      const b = writeBatch(db);
      lote.forEach((o) => b.set(docPropia(o.id), o.data, { merge: true }));
      await b.commit();
      lote.forEach((o) => {
        if (o.nueva) propias.set(o.id, { id: o.id, ...o.data });
        else Object.assign(propias.get(o.id), o.data);
      });
    }
    showToast(`✅ ${ops.length} calle(s) con ${fmtPrecio(z.precio)}`);
  } catch (e) {
    console.error(e);
    showToast("❌ Falló al aplicar el precio (puede estar incompleto)", true);
  }
}

/* Calles con precio que están dentro de alguna de las zonas dadas */
function callesConPrecioEn(lista) {
  return [...propias.values()].filter(
    (c) =>
      c.precio > 0 &&
      c.lat != null &&
      c.lng != null &&
      lista.some((z) => dentro(c.lat, c.lng, z.puntos)),
  );
}

/* Quita una o varias zonas. Con borrarPrecios = true, las calles de adentro
   quedan en S/ 0, salvo que otra zona que se conserva las cubra. */
async function quitarZonas(lista, borrarPrecios) {
  const ids = new Set(lista.map((z) => z.id));
  const quedan = [...zonas.values()]
    .filter((z) => !ids.has(z.id))
    .sort((a, b) => b.creado - a.creado);
  try {
    /* primero los precios: si falla, la zona sigue ahí para reintentar */
    if (borrarPrecios) {
      const ops = callesConPrecioEn(lista)
        .map((c) => {
          const otra = quedan.find((z) => dentro(c.lat, c.lng, z.puntos));
          return { id: c.id, precio: otra ? otra.precio : 0 };
        })
        .filter((o) => o.precio !== propias.get(o.id).precio);
      for (let i = 0; i < ops.length; i += 400) {
        const lote = ops.slice(i, i + 400);
        const b = writeBatch(db);
        lote.forEach((o) =>
          b.set(docPropia(o.id), { precio: o.precio }, { merge: true }),
        );
        await b.commit();
        lote.forEach((o) => (propias.get(o.id).precio = o.precio));
      }
    }
    for (let i = 0; i < lista.length; i += 400) {
      const lote = lista.slice(i, i + 400);
      const b = writeBatch(db);
      lote.forEach((z) => b.delete(docZona(z.id)));
      await b.commit();
      lote.forEach((z) => zonas.delete(z.id));
    }
    showToast(
      `🗑 ${lista.length === 1 ? "Zona quitada" : `${lista.length} zonas quitadas`}`,
    );
  } catch (e) {
    console.error(e);
    showToast("❌ No se pudo completar (puede estar incompleto)", true);
  }
  pintarPines();
  pintarLista();
}

/* ── Diálogo: ¿conservar o borrar precios? ─────────────── */
function cerrarDialogo() {
  dlgEl.classList.remove("show");
  dlgEl.innerHTML = "";
}

function pedirQuitarZonas(lista) {
  if (!lista.length) return;
  map.closePopup();
  const n = callesConPrecioEn(lista).length;
  const titulo =
    lista.length === 1
      ? `¿Quitar la zona «${escapeHtml(lista[0].nombre)}»?`
      : `¿Quitar las ${lista.length} zonas?`;
  dlgEl.innerHTML = `
    <div class="calles-dlg-box">
      <b>${titulo}</b>
      <p>${n} calle(s) con precio dentro. ¿Qué hago con esos precios?</p>
      <button type="button" data-q="conservar">Quitar y conservar precios</button>
      ${n ? `<button type="button" data-q="borrar" class="danger">Quitar y borrar precios (S/ 0)</button>` : ""}
      <button type="button" data-q="no" class="alt">Cancelar</button>
    </div>`;
  dlgEl.classList.add("show");
  dlgEl.querySelectorAll("[data-q]").forEach((b) =>
    b.addEventListener("click", async () => {
      const q = b.dataset.q;
      if (q === "no") return cerrarDialogo();
      dlgEl.querySelectorAll("button").forEach((x) => (x.disabled = true));
      await quitarZonas(lista, q === "borrar");
      cerrarDialogo();
    }),
  );
}

/* ── Panel «Mis zonas» ─────────────────────────────────── */
const zonasOrdenadas = () =>
  [...zonas.values()].sort((a, b) => b.creado - a.creado);

function pintarPanelZonas() {
  zonasBtn.textContent = `📐 Mis zonas (${zonas.size})`;
  const lista = zonasOrdenadas();
  zonasPanel.innerHTML = lista.length
    ? lista
        .map(
          (z) => `
      <div class="calles-zrow" data-z="${escapeHtml(z.id)}">
        <button type="button" data-zver title="Ver en el mapa">
          <span>${escapeHtml(z.nombre)}</span><small>${fmtPrecio(z.precio)}</small>
        </button>
        <button type="button" data-zedit title="Editar">✏️</button>
        <button type="button" data-zdel title="Quitar">🗑</button>
      </div>`,
        )
        .join("") +
      `<button type="button" class="calles-zall" data-zall>🗑 Quitar todas las zonas</button>`
    : `<div class="calles-res-vacio">Aún no has dibujado zonas.</div>`;
}

function clickPanelZonas(e) {
  if (e.target.closest("[data-zall]")) {
    zonasPanel.classList.remove("show");
    return pedirQuitarZonas(zonasOrdenadas());
  }
  const row = e.target.closest("[data-z]");
  const z = row && zonas.get(row.dataset.z);
  if (!z || !map) return;
  zonasPanel.classList.remove("show");
  if (e.target.closest("[data-zdel]")) return pedirQuitarZonas([z]);
  setDibujo(false);
  map.fitBounds(
    z.puntos.map((p) => [p.lat, p.lng]),
    { padding: [40, 40], maxZoom: 18, animate: false },
  );
  if (e.target.closest("[data-zedit]")) abrirPopupZona(z);
}

/* ── Lista dentro del popover ──────────────────────────── */
function pintarLista() {
  if (!listEl) return;
  const q = norm(buscarEl.value);
  const todas = [...propias.values()].sort((a, b) =>
    a.nombre.localeCompare(b.nombre, "es"),
  );
  const filtradas = q ? todas.filter((c) => norm(c.nombre).includes(q)) : todas;
  const conPrecio = todas.filter((c) => c.precio > 0).length;
  tituloEl.textContent = `Mis calles (${todas.length}) · ${conPrecio} con precio`;

  listEl.innerHTML =
    filtradas
      .slice(0, LIMITE_LISTA)
      .map(
        (c) => `
      <div class="deli-zona-row" data-id="${escapeHtml(c.id)}">
        <input class="deli-inp" type="text" data-cn value="${escapeHtml(c.nombre)}" maxlength="60">
        <div class="deli-money"><span>S/</span>
          <input class="deli-inp" type="number" data-cp min="0" step="0.5" value="${c.precio}">
        </div>
        <button type="button" data-cd class="deli-trash">🗑</button>
      </div>`,
      )
      .join("") ||
    `<div class="calles-vacio">${
      todas.length
        ? "Ninguna calle coincide."
        : "Aún no tienes calles. Busca arriba para agregarlas o usa «Importar todas»."
    }</div>`;
  if (filtradas.length > LIMITE_LISTA)
    listEl.innerHTML += `<div class="calles-vacio">… y ${filtradas.length - LIMITE_LISTA} más. Usa el buscador.</div>`;

  if (q.length >= 2) {
    const disp = generales.filter((g) => !propias.has(g.id) && g.n.includes(q));
    dispTituloEl.textContent = disp.length
      ? `Calles disponibles para agregar (${disp.length})`
      : "";
    dispEl.innerHTML = disp
      .slice(0, LIMITE_DISP)
      .map(
        (g) => `
      <div class="calles-disp-row">
        <span>${escapeHtml(g.nombre)}</span>
        <button type="button" data-ca="${escapeHtml(g.id)}" class="deli-trash calles-add">＋</button>
      </div>`,
      )
      .join("");
  } else {
    dispTituloEl.textContent = "";
    dispEl.innerHTML = "";
  }
}

/* ── Popups del mapa ───────────────────────────────────── */
function popupNodo(item, esPropia) {
  const zona = !esPropia ? zonaEn(item.lat, item.lng) : null;
  const d = document.createElement("div");
  d.className = "calles-pop";
  d.innerHTML = `
    <b>${escapeHtml(item.nombre)}</b>
    ${zona ? `<div class="calles-pop-zona">📐 Zona <b>${escapeHtml(zona.nombre)}</b> · ${fmtPrecio(zona.precio)}</div>` : ""}
    <label>Precio S/
      <input type="number" min="0" step="0.5" placeholder="0" value="${esPropia ? item.precio : zona ? zona.precio : ""}">
    </label>
    <div class="calles-pop-btns">
      <button type="button" data-ok>${esPropia ? "Guardar" : "Agregar"}</button>
      ${esPropia ? `<button type="button" data-del class="danger">Quitar</button>` : ""}
    </div>`;
  const inp = d.querySelector("input");
  d.querySelector("[data-ok]").addEventListener("click", async () => {
    const precio = Math.max(0, Number(inp.value) || 0);
    const ok = esPropia
      ? await guardarCampos(item.id, { precio })
      : await agregarGeneral(item, precio);
    if (!ok) return;
    if (!esPropia) showToast("✅ Calle agregada");
    map.closePopup();
    pintarPines();
  });
  d.querySelector("[data-del]")?.addEventListener("click", async () => {
    if (await eliminar(item.id)) {
      map.closePopup();
      pintarPines();
    }
  });
  return d;
}

function popupNueva(latlng) {
  const zona = zonaEn(latlng.lat, latlng.lng);
  const d = document.createElement("div");
  d.className = "calles-pop";
  d.innerHTML = `
    <b>Nueva calle propia</b>
    <input type="text" maxlength="60" placeholder="Nombre de la calle" data-n>
    ${
      zona
        ? `<div class="calles-pop-zona">📐 Está dentro de la zona <b>${escapeHtml(zona.nombre)}</b> (${fmtPrecio(zona.precio)}).<br>¿Qué precio le pones?</div>
           <button type="button" class="calles-pop-main" data-zona>Usar precio de la zona · ${fmtPrecio(zona.precio)}</button>
           <label>Otro precio S/ <input type="number" min="0" step="0.5" placeholder="0" data-p></label>
           <div class="calles-pop-btns">
             <button type="button" data-ok>Con este precio</button>
             <button type="button" data-editz class="alt">✏️ Editar zona</button>
           </div>`
        : `<label>Precio S/ <input type="number" min="0" step="0.5" placeholder="0" data-p></label>
           <div class="calles-pop-btns"><button type="button" data-ok>Agregar</button></div>`
    }`;
  const crear = async (precio) => {
    const nombre = d.querySelector("[data-n]").value.trim();
    if (!nombre) return showToast("Falta el nombre de la calle", true);
    if (
      await agregarPropia({ nombre, lat: latlng.lat, lng: latlng.lng, precio })
    ) {
      showToast("✅ Calle agregada");
      map.closePopup();
      pintarPines();
    }
  };
  d.querySelector("[data-ok]").addEventListener("click", () =>
    crear(Math.max(0, Number(d.querySelector("[data-p]").value) || 0)),
  );
  d.querySelector("[data-zona]")?.addEventListener("click", () =>
    crear(zona.precio),
  );
  d.querySelector("[data-editz]")?.addEventListener("click", () =>
    abrirPopupZona(zona),
  );
  return d;
}

function popupZona(z, esNueva) {
  const d = document.createElement("div");
  d.className = "calles-pop";
  d.innerHTML = `
    <b>${esNueva ? "Nueva zona" : "Editar zona"}</b>
    <input type="text" maxlength="40" placeholder="Nombre (ej: Barrio San Martín)" value="${escapeHtml(z.nombre || "")}" data-zn>
    <label>Precio S/ <input type="number" min="0" step="0.5" placeholder="0" value="${z.precio === "" ? "" : z.precio}" data-zp></label>
    <div class="calles-pop-zona">Todas las calles dentro del dibujo tendrán este precio.</div>
    <div class="calles-pop-btns">
      <button type="button" data-ok>Guardar y aplicar</button>
      ${
        esNueva
          ? `<button type="button" data-cancel class="alt">Cancelar</button>`
          : `<button type="button" data-del class="danger">Quitar zona</button>`
      }
    </div>`;
  d.querySelector("[data-ok]").addEventListener("click", async () => {
    const pv = d.querySelector("[data-zp]").value;
    if (pv === "" || !Number.isFinite(Number(pv)))
      return showToast("Falta el precio de la zona", true);
    z.precio = Math.max(0, Number(pv));
    z.nombre = d.querySelector("[data-zn]").value.trim() || `Zona ${zonas.size + 1}`;
    if (!(await guardarZona(z))) return;
    const guardada = zonas.get(z.id);
    await aplicarZona(guardada);
    map.closePopup();
    pintarPines();
    pintarLista();
  });
  d.querySelector("[data-cancel]")?.addEventListener("click", () =>
    map.closePopup(),
  );
  d.querySelector("[data-del]")?.addEventListener("click", () =>
    pedirQuitarZonas([zonas.get(z.id)]),
  );
  return d;
}

function abrirPopupZona(z, esNueva = false) {
  const c = centroide(z.puntos);
  L.popup({ maxWidth: 270, closeOnClick: false })
    .setLatLng([c.lat, c.lng])
    .setContent(popupZona(z, esNueva))
    .openOn(map);
}

/* ── Pintado ───────────────────────────────────────────── */
function pintarZonas() {
  capaZonas?.remove();
  capaZonas = L.layerGroup().addTo(map);
  zonas.forEach((z) => {
    L.polygon(
      z.puntos.map((p) => [p.lat, p.lng]),
      {
        color: "#7c5cff",
        weight: 2,
        dashArray: "6 4",
        fillColor: "#7c5cff",
        fillOpacity: 0.13,
        interactive: false,
      },
    ).addTo(capaZonas);
    const c = centroide(z.puntos);
    const etiqueta = L.tooltip({
      permanent: true,
      direction: "center",
      className: "calles-zona-lbl",
      interactive: true,
    })
      .setLatLng([c.lat, c.lng])
      .setContent(`${escapeHtml(z.nombre)} · ${fmtPrecio(z.precio)}`)
      .addTo(capaZonas);
    const el = etiqueta.getElement();
    if (el) {
      L.DomEvent.disableClickPropagation(el);
      L.DomEvent.on(el, "click", () => {
        if (!dibujando) abrirPopupZona(z);
      });
    }
  });
  pintarPanelZonas();
}

function pintarPines() {
  if (!map) return;
  pintarZonas(); // primero las zonas, para que los pines queden encima
  capa?.remove();
  capa = L.layerGroup().addTo(map);
  marcadores = new Map();
  const pts = [];
  const pin = (item, esPropia) => {
    const color = !esPropia ? "#8b8b99" : item.precio > 0 ? "#7c5cff" : "#f5a524";
    const mk = L.circleMarker([item.lat, item.lng], {
      radius: esPropia ? 8 : 6,
      color,
      fillColor: color,
      fillOpacity: 0.85,
      weight: 2,
      bubblingMouseEvents: false,
    })
      .bindTooltip(
        esPropia && item.precio > 0
          ? `${escapeHtml(item.nombre)} · S/ ${item.precio}`
          : escapeHtml(item.nombre),
      )
      .bindPopup(() => popupNodo(item, esPropia))
      .addTo(capa);
    marcadores.set(item.id, mk);
    pts.push([item.lat, item.lng]);
  };
  generales.filter((g) => !propias.has(g.id)).forEach((g) => pin(g, false));
  [...propias.values()]
    .filter((c) => c.lat != null && c.lng != null)
    .forEach((c) => pin(c, true));
  if (!mapaYaEncuadrado && pts.length) {
    map.fitBounds(pts, { padding: [30, 30], maxZoom: 17 });
    mapaYaEncuadrado = true;
  }
  const conPrecio = [...propias.values()].filter((c) => c.precio > 0).length;
  leyenda.innerHTML = `
    <span class="calles-dot" style="background:#7c5cff"></span>Con precio (${conPrecio})
    <span class="calles-dot" style="background:#f5a524"></span>En tu lista sin precio (${propias.size - conPrecio})
    <span class="calles-dot" style="background:#8b8b99"></span>Disponibles (${generales.filter((g) => !propias.has(g.id)).length})
    <span class="calles-dot calles-dot-zona"></span>Zonas (${zonas.size})
    <br>Toca un pin para ponerle precio. Toca un lugar vacío para agregar una calle propia. Usa ✏️ Dibujar zona para poner un mismo precio a varias calles. Toca el nombre de una zona para editarla o quitarla.`;
}

/* ── Dibujo a mano alzada ──────────────────────────────── */
function setDibujo(on) {
  dibujando = on;
  drawBtn?.classList.toggle("on", on);
  if (drawBtn) drawBtn.textContent = on ? "✋ Cancelar dibujo" : "✏️ Dibujar zona";
  if (hintEl)
    hintEl.textContent = on
      ? "Dibuja con el dedo o el mouse alrededor de las calles. Para mover o hacer zoom, cancela el dibujo."
      : "Haz zoom a la zona y toca «Dibujar zona».";
  if (!map) return;
  const c = map.getContainer();
  c.classList.toggle("calles-dibujando", on);
  if (on) {
    zonasPanel.classList.remove("show");
    map.closePopup();
    map.dragging.disable();
    map.boxZoom.disable();
    map.doubleClickZoom.disable();
    c.style.cursor = "crosshair";
    c.style.touchAction = "none";
  } else {
    map.dragging.enable();
    map.boxZoom.enable();
    map.doubleClickZoom.enable();
    c.style.cursor = "";
    c.style.touchAction = "";
    trazo?.remove();
    trazo = null;
    puntosTrazo = [];
  }
}

function enlazarDibujo() {
  const c = map.getContainer();
  /* evita que el navegador de PC arrastre las imágenes del mapa */
  c.addEventListener("dragstart", (e) => e.preventDefault());
  c.addEventListener("pointerdown", (e) => {
    if (!dibujando) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (e.target.closest(".leaflet-control, .leaflet-popup")) return;
    e.preventDefault();
    puntosTrazo = [map.mouseEventToLatLng(e)];
    trazo?.remove();
    trazo = L.polyline(puntosTrazo, {
      color: "#2f6bff",
      weight: 3,
      interactive: false,
    }).addTo(map);
    try {
      c.setPointerCapture(e.pointerId);
    } catch {}
  });
  c.addEventListener("pointermove", (e) => {
    if (!dibujando || !trazo) return;
    const ll = map.mouseEventToLatLng(e);
    const last = puntosTrazo[puntosTrazo.length - 1];
    if (
      map.latLngToContainerPoint(ll).distanceTo(map.latLngToContainerPoint(last)) <
      4
    )
      return;
    puntosTrazo.push(ll);
    trazo.setLatLngs(puntosTrazo);
  });
  const terminar = () => {
    if (!dibujando || !trazo) return;
    const pts = puntosTrazo.map((p) => ({ lat: p.lat, lng: p.lng }));
    acabaDeDibujar = true;
    setTimeout(() => (acabaDeDibujar = false), 350);
    setDibujo(false);
    if (pts.length < 8) return showToast("Dibujo muy corto. Intenta de nuevo", true);
    const z = {
      id: null,
      nombre: "",
      precio: "",
      puntos: pts,
      creado: Date.now(),
    };
    previo?.remove();
    previo = L.polygon(
      pts.map((p) => [p.lat, p.lng]),
      { color: "#2f6bff", weight: 2, fillOpacity: 0.12, interactive: false },
    ).addTo(map);
    /* se abre cuando ya pasó el «click» que el mouse dispara al soltar */
    setTimeout(() => abrirPopupZona(z, true), 0);
  };
  c.addEventListener("pointerup", terminar);
  c.addEventListener("pointercancel", terminar);
  map.on("popupclose", () => {
    if (previo) {
      previo.remove();
      previo = null;
    }
  });
}

async function abrirMapa() {
  document.getElementById("deliPop")?.classList.remove("show");
  ov.classList.add("show");
  try {
    await peCargarLeaflet();
  } catch {
    return showToast("❌ No se pudo cargar el mapa", true);
  }
  await callesCargar();
  const centro =
    APP.bizLat != null ? [APP.bizLat, APP.bizLng] : [-12.0464, -77.0428];
  if (!map) {
    map = L.map("callesMap").setView(centro, 15);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap",
    }).addTo(map);

    map.on("click", (e) => {
      if (dibujando || acabaDeDibujar) return;
      L.popup().setLatLng(e.latlng).setContent(popupNueva(e.latlng)).openOn(map);
    });

    /* el mapa no le pasa el INICIO del toque a la hoja
       (el movimiento sí debe llegar al document, si no Leaflet no arrastra) */
    ["touchstart", "pointerdown", "mousedown"].forEach((ev) =>
      map.getContainer().addEventListener(ev, (e) => e.stopPropagation(), {
        passive: true,
      }),
    );

    enlazarDibujo();
  }
  setDibujo(false);
  pintarPines();
  setTimeout(() => map.invalidateSize(), 250);
}

/* ── Cerrar / volver / pantalla completa / buscador del mapa ── */
function cerrarMapa(volver) {
  ov.classList.remove("show");
  ov.querySelector(".calles-box").classList.remove("full");
  ov.querySelector("[data-full]").textContent = "⛶";
  mapResEl.innerHTML = "";
  mapBuscarEl.value = "";
  setDibujo(false);
  map?.closePopup();
  zonasPanel.classList.remove("show");
  cerrarDialogo();
  pintarLista();
  if (volver) document.getElementById("deliPop")?.classList.add("show");
}

function alternarPantallaCompleta() {
  const b = ov.querySelector(".calles-box");
  b.classList.toggle("full");
  ov.querySelector("[data-full]").textContent = b.classList.contains("full")
    ? "🗗"
    : "⛶";
  setTimeout(() => map?.invalidateSize(), 220);
}

function buscarEnMapa() {
  const q = norm(mapBuscarEl.value);
  if (q.length < 2) {
    mapResEl.innerHTML = "";
    return;
  }
  const res = [];
  for (const c of propias.values())
    if (c.lat != null && norm(c.nombre).includes(q))
      res.push({
        id: c.id,
        nombre: c.nombre,
        t: c.precio > 0 ? "precio" : "sin",
        tag: c.precio > 0 ? `S/ ${c.precio}` : "sin precio",
      });
  for (const g of generales)
    if (!propias.has(g.id) && g.n.includes(q))
      res.push({ id: g.id, nombre: g.nombre, t: "nuevo", tag: "sin agregar" });
  mapResEl.innerHTML =
    res
      .slice(0, 12)
      .map(
        (r) =>
          `<button type="button" class="t-${r.t}" data-go="${escapeHtml(r.id)}"><span>${escapeHtml(r.nombre)}</span><small>${escapeHtml(r.tag)}</small></button>`,
      )
      .join("") || `<div class="calles-res-vacio">Sin resultados</div>`;
}

function irACalle(id) {
  const m = marcadores.get(id);
  if (!m || !map) return;
  map.setView(m.getLatLng(), 18);
  m.openPopup();
  mapResEl.innerHTML = "";
  mapBuscarEl.value = "";
}

/* ── Construcción de la UI ─────────────────────────────── */
export function iniciarCallesDelivery() {
  ov = document.createElement("div");
  ov.className = "dlv-ov";
  ov.innerHTML = `
  <div class="dlv-box calles-box">
    <div class="dlv-head calles-head">
      <button type="button" data-back>← Volver</button>
      <span>🗺️ Calles y precios de delivery</span>
      <button type="button" data-full title="Pantalla completa">⛶</button>
      <button type="button" data-x title="Cerrar">✕</button>
    </div>
    <div class="calles-mapbar">
      <input type="text" id="callesMapBuscar" placeholder="🔍 Buscar calle en el mapa…" autocomplete="off">
      <div id="callesMapRes"></div>
    </div>
    <div class="calles-tools">
      <button type="button" class="calles-draw" data-draw>✏️ Dibujar zona</button>
      <button type="button" class="calles-zbtn" data-zonas>📐 Mis zonas (0)</button>
      <small id="callesHint">Haz zoom a la zona y toca «Dibujar zona».</small>
      <div id="callesZonas"></div>
    </div>
    <div id="callesMap"></div>
    <div class="calles-leyenda" id="callesLeyenda"></div>
    <div id="callesDlg"></div>
  </div>`;
  document.body.appendChild(ov);
  leyenda = ov.querySelector("#callesLeyenda");
  mapBuscarEl = ov.querySelector("#callesMapBuscar");
  mapResEl = ov.querySelector("#callesMapRes");
  drawBtn = ov.querySelector("[data-draw]");
  hintEl = ov.querySelector("#callesHint");
  zonasBtn = ov.querySelector("[data-zonas]");
  zonasPanel = ov.querySelector("#callesZonas");
  dlgEl = ov.querySelector("#callesDlg");
  zonasPanel.addEventListener("click", clickPanelZonas);
  mapBuscarEl.addEventListener("input", buscarEnMapa);
  mapResEl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-go]");
    if (b) irACalle(b.dataset.go);
  });
  ov.addEventListener("click", (e) => {
    if (e.target === ov || e.target.closest("[data-back]")) cerrarMapa(true);
    else if (e.target.closest("[data-x]")) cerrarMapa(false);
    else if (e.target.closest("[data-full]")) alternarPantallaCompleta();
    else if (e.target.closest("[data-draw]")) setDibujo(!dibujando);
    else if (e.target.closest("[data-zonas]")) {
      setDibujo(false);
      zonasPanel.classList.toggle("show");
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !ov.classList.contains("show")) return;
    if (dlgEl.classList.contains("show")) return cerrarDialogo();
    if (zonasPanel.classList.contains("show"))
      return zonasPanel.classList.remove("show");
    if (dibujando) return setDibujo(false);
    if (ov.querySelector(".calles-box").classList.contains("full"))
      alternarPantallaCompleta();
    else cerrarMapa(true);
  });

  box = document.createElement("div");
  box.style.display = "none";
  box.innerHTML = `
    <input type="text" id="callesBuscar" class="deli-inp" placeholder="🔍 Buscar calle…" autocomplete="off">
    <div class="calles-actions">
      <button type="button" class="oc-btn ghost" id="callesMapaBtn">🗺️ Ver mapa</button>
      <button type="button" class="oc-btn ghost" id="callesImportBtn">⬇ Importar todas</button>
    </div>
    <div class="calles-titulo" id="callesTitulo"></div>
    <div id="callesList"></div>
    <div class="calles-titulo" id="callesDispTitulo"></div>
    <div id="callesDisp"></div>`;
  buscarEl = box.querySelector("#callesBuscar");
  tituloEl = box.querySelector("#callesTitulo");
  listEl = box.querySelector("#callesList");
  dispTituloEl = box.querySelector("#callesDispTitulo");
  dispEl = box.querySelector("#callesDisp");

  buscarEl.addEventListener("input", pintarLista);
  box.querySelector("#callesMapaBtn").addEventListener("click", abrirMapa);
  box.querySelector("#callesImportBtn").addEventListener("click", importarTodas);

  listEl.addEventListener("change", async (e) => {
    const row = e.target.closest("[data-id]");
    const c = row && propias.get(row.dataset.id);
    if (!c) return;
    if (e.target.hasAttribute("data-cp")) {
      const precio = Math.max(0, Number(e.target.value) || 0);
      e.target.value = precio;
      await guardarCampos(c.id, { precio });
      tituloEl.textContent = `Mis calles (${propias.size}) · ${[...propias.values()].filter((x) => x.precio > 0).length} con precio`;
    } else if (e.target.hasAttribute("data-cn")) {
      const nombre = e.target.value.trim();
      if (!nombre) return (e.target.value = c.nombre);
      await guardarCampos(c.id, { nombre });
    }
  });
  listEl.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-cd]");
    const row = b && b.closest("[data-id]");
    if (!row) return;
    if (await eliminar(row.dataset.id)) pintarLista();
  });
  dispEl.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-ca]");
    const g = b && generales.find((x) => x.id === b.dataset.ca);
    if (!g) return;
    if (await agregarGeneral(g, 0)) pintarLista();
  });

  return box;
}

export function mostrarCalles(visible) {
  if (box) box.style.display = visible ? "block" : "none";
}