// Render Categoria Shell  (líneas 3821-4266 del original)
import { getCountFromServer, query, where, orderBy, limit, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { compartido } from "./00-variables-compartidas.js";
import "./12-render-tarjeta-producto.js"; // fija el orden de carga
import { PLAN_PRODUCTOS, productosRef } from "./01-rendimiento-css-anti-lag-y-anti-parpadeo.js";
import { toast } from "./04-super-avanzado-costo-por-variante.js";
import { STOCK_BAJO_UMBRAL, askConfirm, categoriasLista, updateSplashAndCheckDismiss } from "./05-codigo-numerico-escaner.js";
import { eliminarCategoria } from "./06-categorias.js";
import { abrirModalMasivo } from "./09-produccion-stock-en-produccion.js";
import { abrirModalSugMasivo } from "./10-b-tambien-puedes-agregar-a-toda-la-categ.js";
import { abrirModalCasoMasivo, abrirModalNuevoProducto, renderSkeletons } from "./11-c-mayusculas-minusculas-a-toda-la-catego.js";
import { renderProductoCard } from "./12-render-tarjeta-producto.js";
import { aplicarFiltroYMetricas } from "./14-filtro-metricas.js";
import { abrirModalHorarioCategoria } from "./17-horario-por-categoria.js";
import { ico } from "./00-iconos.js";
import { prepararSeccionMenu, refrescarMenu } from "./20-menu-por-fecha.js";
/* ---------------- Render Categoria Shell ---------------- */
const categoriasContainer = document.getElementById("categorias-container");

const emptyGlobal = document.getElementById("empty-global");

const emptySearch = document.getElementById("empty-search");

const categoriaListeners = {};

/* ---- Expandir / colapsar categoría con animación suave (móvil) ---- */
(() => {
  if (document.getElementById("cat-anim-css")) return;
  const st = document.createElement("style");
  st.id = "cat-anim-css";
  st.textContent = `
  .categoria.cat-cerrada .productos-grid{display:none!important}
  .categoria.cat-cerrada.cat-anim .productos-grid{display:grid!important}`;
  document.head.appendChild(st);
})();

const _mqMovilCat = matchMedia("(max-width:640px)");

function animarCategoria(seccion) {
  const grid = seccion.querySelector(".productos-grid");
  const reducir = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!grid || !_mqMovilCat.matches || reducir) {
    seccion.classList.toggle("cat-cerrada");
    return;
  }
  const abrir = seccion.classList.contains("cat-cerrada");
  const desde = seccion._anim ? grid.offsetHeight : abrir ? 0 : grid.offsetHeight;
  seccion._anim?.cancel();
  seccion.classList.add("cat-anim");
  seccion.classList.toggle("cat-cerrada", !abrir);
  const hasta = abrir ? grid.offsetHeight : 0;
  grid.style.overflow = "hidden";
  const a = grid.animate(
    [
      { height: desde + "px", opacity: abrir ? 0 : 1 },
      { height: hasta + "px", opacity: abrir ? 1 : 0 },
    ],
    { duration: abrir ? 320 : 240, easing: "cubic-bezier(.32,.72,0,1)", fill: "forwards" },
  );
  seccion._anim = a;
  a.onfinish = () => {
    if (seccion._anim !== a) return;
    seccion._anim = null;
    grid.style.overflow = "";
    seccion.classList.remove("cat-anim");
    a.cancel();
  };
}

// Carga progresiva: 12 al inicio y 12 más al llegar al final de cada categoría.
// Más productos por tanda: menos re-suscripciones a Firestore
const PRODUCTOS_INICIAL = 24;
const PRODUCTOS_PASO = 24;

const LIMITE_TODO = 1000;

let modoCompleto = false;

const categoriaLimite = {};

const categoriaCardsMap = {};

let conteosGlobales = null;

let conteosTimer = null;

function claveConteo(x) {
  return `${x.disponible}|${x.agotadoHoy}|${x.stock}`;
}
async function cargarConteos() {
  const ids = [...categoriasLista.keys()];
  if (!ids.length) return;
  const todoCargado = ids.every((id) => {
  const s = document.getElementById("cat-" + id);
  return s && s.dataset.cargado && s.dataset.hayMas === "0";
});
if (todoCargado) {
  conteosGlobales = null; // 14 usa los conteos locales
  ids.forEach((id) => {
    const s = document.getElementById("cat-" + id);
    delete s.dataset.totalReal;
    pintarContadorCategoria(s);
  });
  programarFiltro();
  return;
}
  const n = async (q) => (await getCountFromServer(q)).data().count;
  try {
    const filas = await Promise.all(
      ids.map(async (id) => {
        const c = productosRef(id);
        const [t, a, h, b] = await Promise.all([
          n(c),
          n(query(c, where("disponible", "==", true))),
          n(query(c, where("agotadoHoy", "==", true))),
          n(query(c, where("stock", "<", STOCK_BAJO_UMBRAL))),
        ]);
        const sec = document.getElementById("cat-" + id);
        if (sec) {
          sec.dataset.totalReal = String(t);
          pintarContadorCategoria(sec);
        }
        return { t, a, h, b };
      }),
    );
    conteosGlobales = filas.reduce(
      (s, f) => ({
        total: s.total + f.t,
        activos: s.activos + f.a,
        agotadoHoy: s.agotadoHoy + f.h,
        stockBajo: s.stockBajo + f.b,
      }),
      { total: 0, activos: 0, agotadoHoy: 0, stockBajo: 0 },
    );
    programarFiltro();
  } catch (e) {
    console.warn("conteos:", e);
  }
}

// Debounce más largo
function programarConteos(ms = 1500) {
  clearTimeout(conteosTimer);
  conteosTimer = setTimeout(cargarConteos, ms);
}

// Junta varias llamadas en un solo frame (evita recalcular 10 veces seguidas)
let _filtroRaf = 0;

function programarFiltro() {
  if (_filtroRaf) return;
  _filtroRaf = requestAnimationFrame(() => {
    _filtroRaf = 0;
    aplicarFiltroYMetricas();
  });
}

const obsCategorias =
  "IntersectionObserver" in window
    ? new IntersectionObserver(
        (entries) => {
          entries.forEach((en) => {
            if (!en.isIntersecting) return;
            const s = en.target;
            obsCategorias.unobserve(s);
            suscribirProductos(
              s.id.replace("cat-", ""),
              s.querySelector(".productos-grid"),
              s,
            );
          });
        },
        { rootMargin: "700px 0px" },
      )
    : null;

const obsMas =
  "IntersectionObserver" in window
    ? new IntersectionObserver(
        (entries) => {
          entries.forEach((en) => {
            if (!en.isIntersecting) return;
            const el = en.target;
            obsMas.unobserve(el);
            const id = el.dataset.categoriaId;
            const s = document.getElementById("cat-" + id);
            if (!s) return;
            categoriaLimite[id] =
              (categoriaLimite[id] || PRODUCTOS_INICIAL) + PRODUCTOS_PASO;
            suscribirProductos(id, s.querySelector(".productos-grid"), s);
          });
        },
        { rootMargin: "500px 0px" },
      )
    : null;

function cargarTodo() {
  if (modoCompleto) return;
  modoCompleto = true;
  document.querySelectorAll(".categoria").forEach((s, i) => {
    obsCategorias?.unobserve(s);
    setTimeout(
      () =>
        suscribirProductos(
          s.id.replace("cat-", ""),
          s.querySelector(".productos-grid"),
          s,
        ),
      i * 120,
    );
  });
}

function suscribirProductos(categoriaId, grid, seccion) {
  if (categoriaListeners[categoriaId]) categoriaListeners[categoriaId]();
  if (!seccion.dataset.cargado) renderSkeletons(grid, 4);
  if (!categoriaCardsMap[categoriaId])
    categoriaCardsMap[categoriaId] = new Map();
  const cardsMap = categoriaCardsMap[categoriaId];

  const lim = modoCompleto
    ? LIMITE_TODO
    : categoriaLimite[categoriaId] || PRODUCTOS_INICIAL;
  categoriaLimite[categoriaId] = lim;
  const q = query(
    productosRef(categoriaId),
    orderBy("createdAt", "desc"),
    limit(lim),
  );

  categoriaListeners[categoriaId] = onSnapshot(
    q,
    (snap) => {
      const primeraCarga = !seccion.dataset.cargado;
      seccion.dataset.cargado = "1";

      if (primeraCarga) {
        grid.innerHTML = "";
        cardsMap.clear();
        const addCard = document.createElement("div");
        addCard.className =
          "btn-card-add group flex flex-col items-center justify-center gap-2 min-h-[260px] rounded-2xl border border-dashed border-purple-900/30 hover:border-violet-600 hover:bg-violet-950/10 cursor-pointer text-purple-400/50 hover:text-purple-200";
        addCard.innerHTML = `
        <div class="w-10 h-10 rounded-full bg-violet-950/50 group-hover:bg-violet-900/50 flex items-center justify-center">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 5v14M5 12h14"/></svg>
        </div>
        <span class="text-xs font-medium">Nuevo Producto</span>`;
        addCard.addEventListener("click", () =>
          abrirModalNuevoProducto(categoriaId, seccion.dataset.catNombre),
        );
        grid.appendChild(addCard);

        const frag = document.createDocumentFragment();
        snap.forEach((prodDoc) => {
          const d = prodDoc.data();
          const card = renderProductoCard(categoriaId, prodDoc.id, d);
            card._sig = JSON.stringify(d);
          card._k = claveConteo(d);
          cardsMap.set(prodDoc.id, card);
          frag.appendChild(card);
        });
        grid.appendChild(frag);
      } else {
        const sentinel = grid.querySelector(".sentinel-mas");
        snap.docChanges().forEach((change) => {
          const id = change.doc.id;
          if (change.type === "removed") {
            cardsMap.get(id)?.remove();
            cardsMap.delete(id);
            programarConteos();
            return;
          }
          const d = change.doc.data();
          const sig = JSON.stringify(d);
          const anterior = cardsMap.get(id);
          if (anterior && anterior._sig === sig) return;
          const nueva = renderProductoCard(categoriaId, id, d);
          nueva._sig = sig;
          nueva._k = claveConteo(d);
          if (anterior) {
              anterior.replaceWith(nueva);
            if (anterior._k !== nueva._k) programarConteos();
            programarConteos();
          } else {
            const ref = grid.children[change.newIndex + 1];
            if (ref && ref !== sentinel) grid.insertBefore(nueva, ref);
            else grid.insertBefore(nueva, sentinel || null);
          }
          cardsMap.set(id, nueva);
        });
      }

      grid.querySelector(".sentinel-mas")?.remove();
      if (!modoCompleto && snap.size >= lim) {
        const s = document.createElement("div");
        s.className = "sentinel-mas col-span-full flex justify-center py-3";
        s.dataset.categoriaId = categoriaId;
        s.innerHTML = '<span class="spinner" style="opacity:.5"></span>';
        grid.appendChild(s);
        obsMas?.observe(s);
      }

      seccion.dataset.total = String(snap.size);
      seccion.dataset.hayMas = snap.size >= lim ? "1" : "0";
      pintarContadorCategoria(seccion);
      refrescarMenu(seccion);
      programarFiltro();
      updateSplashAndCheckDismiss();
    },
    (err) => {
      console.error(err);
      toast("Error al cargar productos.", "error");
    },
  );
}

function renderCategoriaShell(categoriaId, data) {
  let seccion = document.getElementById(`cat-${categoriaId}`);
  if (!seccion) {
    seccion = document.createElement("section");
    seccion.className =
      "categoria rounded-2xl bg-[#0d0a17] border border-purple-900/20 p-4 sm:p-6 shadow-xl";
    seccion.id = `cat-${categoriaId}`;
    seccion.dataset.catNombre = (data.nombre || "").toLowerCase();

    const B =
      "inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-center leading-tight border active:scale-95";

    seccion.innerHTML = `
      <div class="categoria-head flex flex-col gap-3 mb-5 border-b border-purple-900/20 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div class="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
          <h2 class="categoria-titulo text-lg sm:text-xl font-bold text-white tracking-tight break-words min-w-0"></h2>
          <span class="categoria-count font-mono text-xs px-2.5 py-0.5 rounded-full bg-purple-950/50 text-purple-300 border border-purple-800/30 shrink-0"></span>
          <span class="categoria-horario-badge hidden shrink-0 font-mono text-[10px] px-2 py-0.5 rounded-full bg-amber-950/40 text-amber-300 border border-amber-500/20">${ico("horario",12)} Con horario</span>
        </div>

        <div class="categoria-actions grid grid-cols-2 gap-2 sm:flex sm:flex-wrap lg:justify-end">
          <button type="button" class="btn-horario-categoria ${B} text-amber-200 bg-amber-950/30 hover:bg-amber-900/40 border-amber-500/25">${ico("horario")} Horario</button>
          <button type="button" class="btn-masivo-categoria ${B} text-violet-200 bg-violet-950/40 hover:bg-violet-900/50 border-violet-800/30">${ico("variantes")} Variantes a todos</button>
          <button type="button" class="btn-sug-categoria ${B} text-violet-200 bg-violet-950/40 hover:bg-violet-900/50 border-violet-800/30">${ico("sugerir")} También puedes agregar</button>
          <button type="button" class="btn-caso-categoria ${B} text-violet-200 bg-violet-950/40 hover:bg-violet-900/50 border-violet-800/30">${ico("mayus")} Mayúsculas / minúsculas</button>
          <button type="button" class="btn-add-producto ${B} col-span-2 sm:col-span-1 text-purple-100 bg-violet-800/60 hover:bg-violet-700/70 border-violet-600/40">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg>
            Agregar producto
          </button>
          <button type="button" class="btn-del-categoria ${B} col-span-2 sm:col-span-1 text-rose-300 bg-rose-950/30 hover:bg-rose-900/40 border-rose-900/30">Eliminar</button>
        </div>
      </div>
      <div class="productos-grid grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4"></div>
    `;
    categoriasContainer.appendChild(seccion);
    if (matchMedia("(max-width:640px)").matches)
      seccion.classList.add("cat-cerrada");
    seccion
      .querySelector(".categoria-titulo")
      .parentElement.addEventListener("click", () => {
             animarCategoria(seccion);
      });
    seccion
      .querySelector(".btn-add-producto")
      .addEventListener("click", () =>
        abrirModalNuevoProducto(categoriaId, data.nombre),
      );
    seccion
      .querySelector(".btn-horario-categoria")
      .addEventListener("click", () =>
        abrirModalHorarioCategoria(categoriaId, seccion._catData || data),
      );
    seccion
      .querySelector(".btn-masivo-categoria")
      .addEventListener("click", () =>
        abrirModalMasivo(categoriaId, seccion._catData || data),
      );
    seccion
      .querySelector(".btn-sug-categoria")
      .addEventListener("click", () =>
        abrirModalSugMasivo(categoriaId, seccion._catData || data),
      );
    seccion
      .querySelector(".btn-caso-categoria")
      .addEventListener("click", () =>
        abrirModalCasoMasivo(categoriaId, seccion._catData || data),
      );
    seccion
      .querySelector(".btn-del-categoria")
      .addEventListener("click", () => {
        askConfirm(
          "¿Eliminar categoría?",
          `Se eliminara la categoría "${data.nombre}" y todos sus productos contenidos.`,
          () => eliminarCategoria(categoriaId, data.nombre),
        );
      });

    const grid = seccion.querySelector(".productos-grid");
    if (modoCompleto || !obsCategorias)
      suscribirProductos(categoriaId, grid, seccion);
    else {
      renderSkeletons(grid, 4);
      obsCategorias.observe(seccion);
    }
  }

  seccion.dataset.catNombre = (data.nombre || "").toLowerCase();
  seccion._catData = data;
  seccion
    .querySelector(".categoria-horario-badge")
    ?.classList.toggle("hidden", !data.horario_categoria?.activo);
  const tituloEl = seccion.querySelector(".categoria-titulo");
  if (tituloEl.textContent !== data.nombre) {
    tituloEl.textContent = data.nombre;
    compartido._hayCardsNuevas = true;
  }
  categoriasLista.set(categoriaId, data.nombre);
  prepararSeccionMenu(seccion, categoriaId);
}

/* ---------------- Contadores ---------------- */
function pintarContadorCategoria(seccion) {
  const total = Number(seccion.dataset.totalReal ?? seccion.dataset.total ?? 0);
  const max = PLAN_PRODUCTOS.maxProductosPorColeccion;
  const el = seccion.querySelector(".categoria-count");
  if (!el) return;
  const finito = Number.isFinite(max);
  el.textContent = finito
    ? `${total} / ${max} productos`
    : `${total} ${total === 1 ? "producto" : "productos"}`;
  el.style.color = finito && total >= max ? "#fda4af" : "";
}

function pintarMaxCategorias() {
  const max = PLAN_PRODUCTOS.maxColecciones;
  const finito = Number.isFinite(max);
  const suf = document.getElementById("stat-categorias-max");
  if (suf) suf.textContent = finito ? ` / ${max}` : "";
  const lbl = document.getElementById("menu-nueva-cat-label");
  if (lbl)
    lbl.textContent = finito
      ? `Nueva categoría (${categoriasLista.size}/${max})`
      : "Nueva categoría";
}

/* ---------------- Buscador ---------------- */
const inputBusqueda = document.getElementById("input-busqueda");

let debounceTimer = null;

let _ultimaQInput = "";

inputBusqueda.addEventListener("input", () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    const q = inputBusqueda.value.trim().toLowerCase();
    if (q === _ultimaQInput) return;
    _ultimaQInput = q;
    if (q) cargarTodo();
    aplicarFiltroYMetricas();
  }, 220);
});

/* ---------------- Mostrar / ocultar (sin animaciones ni timers) ---------------- */
function mostrarCard(c) {
  if (c._oculto !== false) {
    c._oculto = false;
    c.classList.remove("oculto");
  }
}

function ocultarCard(c) {
  if (c._oculto !== true) {
    c._oculto = true;
    c.classList.add("oculto");
  }
}

function mostrarCategoria(c) {
  if (c._oculta !== false) {
    c._oculta = false;
    c.classList.remove("oculta");
  }
}

function ocultarCategoria(c) {
  if (c._oculta !== true) {
    c._oculta = true;
    c.classList.add("oculta");
  }
}

function ponerNumero(el, n) {
  if (el && el.textContent !== String(n)) el.textContent = n;
}

/* ---------------- Resaltar coincidencias: solo en lo visible ---------------- */
const escRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

let _marcados = [];

let _ultimaBusq = "";

function resaltarBusqueda(q) {
  const cambio = q !== _ultimaBusq;
  if (!cambio && !compartido._hayCardsNuevas) return;
  _ultimaBusq = q;
  compartido._hayCardsNuevas = false;

  // 1) limpia solo los que estaban pintados
  for (const el of _marcados) if (el.isConnected) el.textContent = el._orig;
  _marcados = [];
  if (!q) return;

  // 2) pinta solo en tarjetas y categorías visibles
  const test = new RegExp(escRegex(q), "i");
  const reG = new RegExp(escRegex(q), "gi");
  document
    .querySelectorAll(
      ".categoria:not(.oculta) .categoria-titulo," +
        ".producto-card:not(.oculto) .pc-nombre," +
        ".producto-card:not(.oculto) .pc-desc," +
        ".producto-card:not(.oculto) .pc-code",
    )
    .forEach((el) => {
      const txt = el.textContent;
      if (!test.test(txt)) return;
      el._orig = txt;
      const frag = document.createDocumentFragment();
      let last = 0;
      txt.replace(reG, (m, i) => {
        if (i > last) frag.append(txt.slice(last, i));
        const mk = document.createElement("mark");
        mk.className = "buscar-hit";
        mk.textContent = m;
        frag.append(mk);
        last = i + m.length;
        return m;
      });
      if (last < txt.length) frag.append(txt.slice(last));
      el.replaceChildren(frag);
      _marcados.push(el);
    });

  if (cambio) {
    clearTimeout(resaltarBusqueda._t);
    resaltarBusqueda._t = setTimeout(() => {
      document
        .querySelector("mark.buscar-hit")
        ?.scrollIntoView({ block: "center" });
    }, 120);
  }
}

export { cargarTodo, categoriaCardsMap, categoriaLimite, categoriaListeners, conteosGlobales, emptyGlobal, emptySearch, inputBusqueda, modoCompleto, mostrarCard, mostrarCategoria, ocultarCard, ocultarCategoria, pintarContadorCategoria, pintarMaxCategorias, ponerNumero, programarConteos, programarFiltro, renderCategoriaShell, resaltarBusqueda };
