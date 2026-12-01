// Carta digital (solo Comida y Restaurantes)  (líneas 4417-4840 del original)
import { getCountFromServer, query, orderBy, startAfter, limit, getDocs, updateDoc, deleteDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { tiendaSubCol, tiendaSubDoc } from "../../rutas/rutas.js";
import { deleteObject, ref as storageRef } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js";
import { storage } from "../../db/db.js";
import "./14-filtro-metricas.js"; // fija el orden de carga
import { CARTA_MAX_COLECCIONES, CARTA_MAX_FOTOS, OPC_CARTA, PLAN_PRODUCTOS, esRestaurante, localidad, subirImagenComprimida, tiendaId } from "./01-rendimiento-css-anti-lag-y-anti-parpadeo.js";
import { escR } from "./02-super-avanzado-receta-con-insumos.js";
import { toast } from "./04-super-avanzado-costo-por-variante.js";
import { askConfirm, closeOverlay, openOverlay } from "./05-codigo-numerico-escaner.js";
import { ico } from "./00-iconos.js";
/* ---------------- Carta digital (solo Comida y Restaurantes) ---------------- */

let cartaColecciones = {};

let cartaLoaded = false;

let cartaTotal = null,
  cartaAbierta = false,
  cartaUltimoDoc = null,
  cartaHayMas = false,
  cartaCargando = false;

const CARTA_PAGINA = 20;

const cartaCantidad = () => cartaTotal ?? Object.keys(cartaColecciones).length;

const sentinelCartaHTML = `<div data-carta-mas class="flex justify-center py-3"><span class="spinner" style="opacity:.5"></span></div>`;

const obsCartaMas =
  "IntersectionObserver" in window
    ? new IntersectionObserver(
        (es) =>
          es.forEach((en) => {
            if (en.isIntersecting) {
              obsCartaMas.unobserve(en.target);
              cargarCartaColecciones();
            }
          }),
        { rootMargin: "200px" },
      )
    : null;

function pintarSubCarta() {
  const sub = document.getElementById("carta-sub");
  if (!sub) return;
  sub.textContent = Number.isFinite(CARTA_MAX_COLECCIONES)
    ? `${cartaCantidad()} de ${CARTA_MAX_COLECCIONES} colecciones`
    : `${cartaCantidad()} colecciones`;
}

async function contarCarta() {
  try {
    cartaTotal = (await getCountFromServer(cartaRef())).data().count;
    pintarSubCarta();
  } catch (e) {
    console.warn(e);
  }
}

function actualizarVisibilidadCarta() {
  const section = document.getElementById("carta-digital-section");
  if (!section) return;
  if (esRestaurante && PLAN_PRODUCTOS.carta) {
    section.classList.remove("hidden");
    if (!cartaLoaded) {
      cartaLoaded = true;
      contarCarta();
    }
  } else section.classList.add("hidden");
}

async function cargarCartaColecciones() {
  if (cartaCargando) return;
  cartaCargando = true;
  try {
    const q = cartaUltimoDoc
      ? query(
          cartaRef(),
          orderBy("nombre"),
          startAfter(cartaUltimoDoc),
          limit(CARTA_PAGINA),
        )
      : query(cartaRef(), orderBy("nombre"), limit(CARTA_PAGINA));
    const snap = await getDocs(q);
    const nuevos = [];
    snap.forEach((d) => {
      const data = d.data() || {};
      if (!cartaColecciones[d.id]) nuevos.push(d.id);
      cartaColecciones[d.id] = {
        nombre: data.nombre || d.id,
        imagenes: Array.isArray(data.imagenes) ? data.imagenes : [],
        texto: data.texto || "",
      };
    });
    cartaUltimoDoc = snap.docs[snap.docs.length - 1] || cartaUltimoDoc;
    cartaHayMas = snap.size >= CARTA_PAGINA;
    const list = document.getElementById("carta-colecciones-list");
    if (!list.querySelector("[data-carta-id]")) renderCartaColecciones();
    else {
      list.querySelector("[data-carta-mas]")?.remove();
      list.insertAdjacentHTML(
        "beforeend",
        nuevos.map((id) => htmlColeccion(id, cartaColecciones[id])).join("") +
          (cartaHayMas ? sentinelCartaHTML : ""),
      );
      const mas = list.querySelector("[data-carta-mas]");
      if (mas) obsCartaMas?.observe(mas);
    }
  } catch (err) {
    console.error(err);
    toast("No se pudo cargar la carta digital.", "error");
  } finally {
    cartaCargando = false;
  }
}

function cartaRef() {
  return tiendaSubCol(localidad, "tiendas", tiendaId, "carta");
}

function cartaDocRef(id) {
  return tiendaSubDoc(localidad, "tiendas", tiendaId, "carta", id);
}

function htmlColeccion(id, coleccion) {
  const totalFotos = coleccion.imagenes.filter(Boolean).length;
  const tieneTexto = !!(coleccion.texto && coleccion.texto.trim());
  return `
    <div class="carta-coleccion-card" data-carta-id="${id}">
      <div class="carta-coleccion-head" data-carta-toggle>
        <div style="min-width:0;flex:1;">
          <p class="carta-coleccion-name">${escR(coleccion.nombre)}</p>
          <p class="carta-coleccion-preview ${tieneTexto ? "" : "empty"}">${tieneTexto ? escR(coleccion.texto) : "Sin descripción"}</p>
        </div>
        <span class="carta-coleccion-count">${totalFotos}/${CARTA_MAX_FOTOS}</span>
        <button type="button" class="carta-del-btn" data-carta-del title="Eliminar colección">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6h16Z"/></svg>
        </button>
        <svg class="carta-arrow" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
      </div>
      <div class="carta-coleccion-body">
        <div class="carta-body-inner">
          <textarea class="carta-textarea" rows="2" data-carta-textarea placeholder="Descripción (opcional)...">${escR(coleccion.texto || "")}</textarea>
          <button type="button" class="carta-save-text-btn" data-carta-save-texto>Guardar descripción</button>
          <div class="carta-photo-grid" data-carta-grid></div>
        </div>
      </div>
    </div>`;
}

function htmlFotoSlot(collId, i, url) {
  if (url) {
    return `
      <div class="carta-photo-item carga" data-carta-slot="${i}" data-carta-coll="${collId}">
        <img src="${url}" loading="lazy" decoding="async" onload="this.parentElement.classList.remove('carga');this.parentElement.classList.add('cargada')" onerror="this.parentElement.classList.remove('carga')">
        <button type="button" class="carta-photo-del" data-carta-foto-del title="Eliminar foto">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>`;
  }
  return `
    <div class="carta-photo-item carta-photo-add" data-carta-slot="${i}" data-carta-coll="${collId}">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
      <span>Agregar</span>
    </div>`;
}

function renderCartaGridHTML(collId) {
  const coleccion = cartaColecciones[collId];
  const urls = [...(coleccion.imagenes || [])].slice(0, CARTA_MAX_FOTOS);
  while (urls.length < CARTA_MAX_FOTOS) urls.push(null);
  return urls.map((url, i) => htmlFotoSlot(collId, i, url)).join("");
}

function renderCartaColecciones() {
  const list = document.getElementById("carta-colecciones-list");
  if (!list) return;
  pintarSubCarta();
  const ids = Object.keys(cartaColecciones);
  if (!ids.length) {
    list.innerHTML = `<p class="text-purple-300/40 text-xs italic py-2">Aún no tienes colecciones. Crea la primera con el botón de abajo.</p>`;
    return;
  }
  list.innerHTML =
    ids.map((id) => htmlColeccion(id, cartaColecciones[id])).join("") +
    (cartaHayMas ? sentinelCartaHTML : "");
  const mas = list.querySelector("[data-carta-mas]");
  if (mas) obsCartaMas?.observe(mas);
}

function actualizarContadorColeccion(collId) {
  const coleccion = cartaColecciones[collId];
  const card = document.querySelector(
    `[data-carta-id="${collId}"] .carta-coleccion-count`,
  );
  if (coleccion && card) {
    card.textContent = `${coleccion.imagenes.filter(Boolean).length}/${CARTA_MAX_FOTOS}`;
  }
}

async function guardarTextoColeccion(collId, valor, btn) {
  const coleccion = cartaColecciones[collId];
  if (!coleccion) return;
  btn.disabled = true;
  const original = btn.textContent;
  btn.textContent = "Guardando…";
  try {
    await updateDoc(cartaDocRef(collId), { texto: valor });
    coleccion.texto = valor;
    const preview = document.querySelector(
      `[data-carta-id="${collId}"] .carta-coleccion-preview`,
    );
    if (preview) {
      const tiene = !!valor.trim();
      preview.textContent = tiene ? valor : "Sin descripción";
      preview.classList.toggle("empty", !tiene);
    }
    btn.classList.remove("visible");
    toast("Descripción guardada.");
  } catch (err) {
    console.error(err);
    toast("No se pudo guardar.", "error");
  } finally {
    btn.disabled = false;
    btn.textContent = original;
  }
}

async function subirFotoCarta(collId, slotIndex, file) {
  const coleccion = cartaColecciones[collId];
  if (!coleccion) return;
  try {
    toast("Subiendo foto…");
    const path = `tiendas/${tiendaId}/carta/${collId}/slot_${slotIndex}.webp`;
    const urlBase = await subirImagenComprimida(path, file, OPC_CARTA);
    const finalURL = `${urlBase}${urlBase.includes("?") ? "&" : "?"}v=${Date.now()}`;

    const nuevasImagenes = [...coleccion.imagenes];
    while (nuevasImagenes.length <= slotIndex) nuevasImagenes.push(null);
    nuevasImagenes[slotIndex] = finalURL;

    await updateDoc(cartaDocRef(collId), { imagenes: nuevasImagenes });
    coleccion.imagenes = nuevasImagenes;

    const grid = document.querySelector(
      `[data-carta-id="${collId}"] [data-carta-grid]`,
    );
    if (grid) grid.innerHTML = renderCartaGridHTML(collId);
    actualizarContadorColeccion(collId);
    toast("Foto guardada.");
  } catch (err) {
    console.error(err);
    toast("No se pudo subir la foto.", "error");
  }
}

async function eliminarFotoCarta(collId, slotIndex) {
  const coleccion = cartaColecciones[collId];
  if (!coleccion) return;
  try {
    const path = `tiendas/${tiendaId}/carta/${collId}/slot_${slotIndex}.webp`;
    await deleteObject(storageRef(storage, path)).catch(() => {});
    const nuevasImagenes = [...coleccion.imagenes];
    nuevasImagenes[slotIndex] = null;
    await updateDoc(cartaDocRef(collId), { imagenes: nuevasImagenes });
    coleccion.imagenes = nuevasImagenes;
    const grid = document.querySelector(
      `[data-carta-id="${collId}"] [data-carta-grid]`,
    );
    if (grid) grid.innerHTML = renderCartaGridHTML(collId);
    actualizarContadorColeccion(collId);
    toast("Foto eliminada.");
  } catch (err) {
    console.error(err);
    toast("No se pudo eliminar.", "error");
  }
}

async function eliminarColeccionCarta(collId) {
  const coleccion = cartaColecciones[collId];
  if (!coleccion) return;
  try {
    await Promise.all(
      (coleccion.imagenes || []).map((url, i) => {
        if (!url) return Promise.resolve();
        const path = `tiendas/${tiendaId}/carta/${collId}/slot_${i}.webp`;
        return deleteObject(storageRef(storage, path)).catch(() => {});
      }),
    );
    await deleteDoc(cartaDocRef(collId));
    const prev = cartaCantidad();
    delete cartaColecciones[collId];
    cartaTotal = Math.max(0, prev - 1);
    renderCartaColecciones();
    toast("Colección eliminada.");
  } catch (err) {
    console.error(err);
    toast("No se pudo eliminar la colección.", "error");
  }
}

document.getElementById("carta-toggle")?.addEventListener("click", () => {
  openOverlay("overlay-sheet-carta");
  if (!cartaAbierta) {
    cartaAbierta = true;
    document.getElementById("carta-colecciones-list").innerHTML =
      '<p class="text-purple-300/40 text-xs italic py-2">Cargando…</p>';
    cargarCartaColecciones();
  }
});

document
  .getElementById("btn-nueva-coleccion")
  ?.addEventListener("click", () => {
    if (cartaCantidad() >= CARTA_MAX_COLECCIONES) {
      toast(`Máximo ${CARTA_MAX_COLECCIONES} colecciones.`, "error");
      return;
    }
    openOverlay("overlay-carta");
  });

async function subirImagenesOpciones() {
  return true;
}

function enlazarImagenesNuevasAOpciones(pendientes, archivos, subidas) {
  pendientes.forEach(({ ref, file }) => {
    const i = archivos.indexOf(file);
    ref.imagen = i >= 0 ? subidas[i] : null;
  });
}

document.getElementById("form-carta")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = document.getElementById("input-carta-nombre");
  const nombre = input.value.trim();
  if (!nombre) return;
  if (cartaCantidad() >= CARTA_MAX_COLECCIONES) {
    toast(`Máximo ${CARTA_MAX_COLECCIONES} colecciones.`, "error");
    return;
  }
  const slug =
    nombre
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || `coleccion_${Date.now()}`;
  if (cartaColecciones[slug]) {
    toast("Ya existe una colección con ese nombre.", "error");
    return;
  }
  const btn = document.getElementById("btn-guardar-carta");
  const label = document.getElementById("btn-guardar-carta-label");
  const originalText = label.textContent;
  btn.disabled = true;
  label.innerHTML = '<span class="spinner"></span>';
  try {
    await setDoc(cartaDocRef(slug), { nombre, imagenes: [], texto: "" });
    const prev = cartaCantidad();
    cartaColecciones[slug] = { nombre, imagenes: [], texto: "" };
    cartaTotal = prev + 1;
    renderCartaColecciones();
    input.value = "";
    closeOverlay("overlay-carta");
    toast(`Colección "${nombre}" creada.`);
  } catch (err) {
    console.error(err);
    toast("No se pudo crear.", "error");
  } finally {
    btn.disabled = false;
    label.textContent = originalText;
  }
});

const cartaListaEl = document.getElementById("carta-colecciones-list");

cartaListaEl?.addEventListener("click", (e) => {
  if (e.target.closest("[data-carta-mas]")) return;
  const card = e.target.closest("[data-carta-id]");
  if (!card) return;
  const collId = card.dataset.cartaId;

  if (e.target.closest("[data-carta-del]")) {
    const coleccion = cartaColecciones[collId];
    askConfirm(
      "¿Eliminar colección?",
      `"${coleccion?.nombre}" y todas sus fotos se eliminarán permanentemente.`,
      () => eliminarColeccionCarta(collId),
    );
    return;
  }

  if (e.target.closest("[data-carta-save-texto]")) {
    const textarea = card.querySelector("[data-carta-textarea]");
    guardarTextoColeccion(
      collId,
      textarea.value,
      e.target.closest("[data-carta-save-texto]"),
    );
    return;
  }

  const fotoDel = e.target.closest("[data-carta-foto-del]");
  if (fotoDel) {
    const slot = fotoDel.closest("[data-carta-slot]");
    askConfirm("¿Eliminar foto?", "Esta foto se quitará de la colección.", () =>
      eliminarFotoCarta(collId, parseInt(slot.dataset.cartaSlot, 10)),
    );
    return;
  }

  const slotEl = e.target.closest("[data-carta-slot]");
  if (slotEl) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/webp";
    input.onchange = (ev) => {
      const file = ev.target.files[0];
      if (file)
        subirFotoCarta(collId, parseInt(slotEl.dataset.cartaSlot, 10), file);
    };
    input.click();
    return;
  }

  if (e.target.closest("[data-carta-toggle]")) {
    const head = card.querySelector("[data-carta-toggle]");
    const body = card.querySelector(".carta-coleccion-body");
    body.classList.toggle("open");
    head.classList.toggle("open");
    if (body.classList.contains("open")) {
      const g = card.querySelector("[data-carta-grid]");
      if (g && !g.children.length) g.innerHTML = renderCartaGridHTML(collId);
    }
  }
});

cartaListaEl?.addEventListener("input", (e) => {
  if (!e.target.matches("[data-carta-textarea]")) return;
  const card = e.target.closest("[data-carta-id]");
  const collId = card.dataset.cartaId;
  const coleccion = cartaColecciones[collId];
  const btn = card.querySelector("[data-carta-save-texto]");
  btn.classList.toggle("visible", e.target.value !== (coleccion?.texto || ""));
});

actualizarVisibilidadCarta();

export { actualizarVisibilidadCarta, cartaLoaded, enlazarImagenesNuevasAOpciones, renderCartaColecciones, subirImagenesOpciones };
