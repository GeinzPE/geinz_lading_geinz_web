// Búsqueda inteligente (debounced, sin tildes, por palabras)  (líneas 3378-3466 del original)
import { estadoGlobal } from "./00-variables-compartidas.js";
import { catalogoGlobal } from "./01-config-de-enlaces.js";
import { normalizeText } from "./02-ubicacion-gps-del-cliente-opcional-para.js";
import { _catsListas, _catsMeta, _catsVacias, asegurarCategoria, conteoCat } from "./09-catalogo-progresivo.js";
import { paintActiveChip } from "./12-modal-inicia-sesion-registrate.js";
import { renderLista } from "./14-carga-progresiva-scroll-infinito.js";

/* ══════════════ Búsqueda inteligente (debounced, sin tildes, por palabras) ══════════════ */
const searchInput = document.getElementById("searchInput");

const searchClear = document.getElementById("searchClear");

function renderFiltros() {
  const wrap = document.getElementById("filtros");
  wrap.innerHTML = "";

  let cats = [
    ...new Set([...estadoGlobal.promosGlobal.map((p) => p.categoria), ..._catsMeta.keys()]),
  ].filter((c) => !_catsVacias.has(c));

  if (estadoGlobal.modoSinTodos) {
    cats.sort((a, b) => (conteoCat.get(b) || 0) - (conteoCat.get(a) || 0));
    if (!cats.includes(estadoGlobal.filtroCategoria) && cats.length) estadoGlobal.filtroCategoria = cats[0];
  }

  const makeChip = (label) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.className = "chip";
    b.dataset.cat = label;
    b.onclick = () => setActiveCategoria(label);
    wrap.appendChild(b);
  };

  if (!estadoGlobal.modoSinTodos) makeChip("Todos");
  cats.forEach(makeChip);
  paintActiveChip();
}

async function setActiveCategoria(cat) {
  estadoGlobal.filtroCategoria = cat;
  paintActiveChip();

  // Si esa categoría aún no llegó: skeleton y se pide al instante
  if (_catsMeta.has(cat) && !_catsListas.has(cat)) {
    const lista = document.getElementById("lista");
    lista.classList.remove("hidden");
    lista.innerHTML = '<div class="sk"></div>'.repeat(6);
    await asegurarCategoria(cat).primera;
    if (estadoGlobal.filtroCategoria !== cat) return; // el cliente ya cambió de categoría
  }
  applyFilters();
}

function applyFilters() {
  let resultado = catalogoGlobal;

  // Con texto de búsqueda y sin "Todos", se busca en todo el catálogo cargado
  const ignorarCat = estadoGlobal.modoSinTodos && !!estadoGlobal.filtroTexto;
  if (estadoGlobal.filtroCategoria !== "Todos" && !ignorarCat) {
    resultado = resultado.filter((p) => p.categoria === estadoGlobal.filtroCategoria);
  }
  if (estadoGlobal.filtroTexto) {
    const palabras = estadoGlobal.filtroTexto.split(/\s+/).filter(Boolean);
    resultado = resultado.filter((p) => {
      const nombre = p.nombreNorm ?? normalizeText(p.nombre);
      const cat = p.categoriaNorm ?? normalizeText(p.categoria);
      return palabras.every((w) => nombre.includes(w) || cat.includes(w));
    });
  }
  const resultCountEl = document.getElementById("resultCount");
  if (estadoGlobal.filtroTexto || (estadoGlobal.filtroCategoria !== "Todos" && !estadoGlobal.modoSinTodos)) {
    resultCountEl.textContent = `${resultado.length} resultado(s)`;
    resultCountEl.classList.remove("hidden");
  } else {
    resultCountEl.classList.add("hidden");
  }
  renderLista(resultado);
}

export { applyFilters, renderFiltros, searchClear, searchInput, setActiveCategoria };
