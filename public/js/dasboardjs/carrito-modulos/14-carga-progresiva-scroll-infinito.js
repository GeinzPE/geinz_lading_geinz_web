// Carga progresiva (scroll infinito)  (líneas 3469-3593 del original)
import { estadoGlobal } from "./00-variables-compartidas.js";
import { cardElements, productosGlobal } from "./01-config-de-enlaces.js";
import { productoCard } from "./15-lightbox-de-imagenes-del-producto.js";

/* ══════════════ Carga progresiva (scroll infinito) ══════════════ */
const BLOQUE_CARDS = 20;

 // cuántas tarjetas se pintan por bloque
estadoGlobal.listaFiltrada = [];

 // todo lo que coincide con el filtro (solo datos, sin DOM)
let renderedCount = 0;

 // cuántas ya están pintadas
let scrollObs = null;

let sentinelEl = null;

function renderSiguienteBloque() {
  if (renderedCount >= estadoGlobal.listaFiltrada.length) return false;
  const lista = document.getElementById("lista");
  const frag = document.createDocumentFragment();
  const fin = Math.min(renderedCount + BLOQUE_CARDS, estadoGlobal.listaFiltrada.length);
  for (let i = renderedCount; i < fin; i++) {
    const p = estadoGlobal.listaFiltrada[i];
const card = productoCard(p, i - renderedCount, i < 6);
    cardElements.set(p.id, card);
    frag.appendChild(card);
  }
  lista.appendChild(frag);
  renderedCount = fin;
  if (sentinelEl) sentinelEl.style.display = renderedCount >= estadoGlobal.listaFiltrada.length ? "none" : "block";
  return true;
}

// Fuerza a re-evaluar si el sentinel sigue visible (pantallas altas / bloque corto)
function reobservarSentinel() {
  if (!scrollObs || !sentinelEl) return;
  scrollObs.unobserve(sentinelEl);
  requestAnimationFrame(() => scrollObs.observe(sentinelEl));
}

// Se llama una sola vez (desde init, vía buildAllCards)
function buildAllCards() {
  const lista = document.getElementById("lista");
  if (!sentinelEl) {
    sentinelEl = document.createElement("div");
    sentinelEl.id = "listaSentinel";
    sentinelEl.style.cssText = "height:60px;display:none;";
    lista.after(sentinelEl);
  }
  if (!scrollObs && "IntersectionObserver" in window) {
    scrollObs = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting) return;
        if (renderSiguienteBloque()) reobservarSentinel();
      },
      { rootMargin: "800px 0px" }, // empieza a cargar ANTES de llegar al final
    );
    scrollObs.observe(sentinelEl);
  }
}

// Asegura que una tarjeta concreta esté pintada (para links ?oferta= / ?promo=)
function asegurarCardRenderizada(id) {
  const idx = estadoGlobal.listaFiltrada.findIndex((p) => p.id === id);
  if (idx < 0) return;
  while (renderedCount <= idx && renderSiguienteBloque()) {}
}

function renderLista(productosFiltrados) {
  const lista = document.getElementById("lista");
  const noResults = document.getElementById("noResultsMsg");

  estadoGlobal.listaFiltrada = productosFiltrados;
  renderedCount = 0;
  cardElements.clear();
  lista.innerHTML = "";

  const sinResultados = !productosFiltrados.length && productosGlobal.length > 0;
  noResults.classList.toggle("hidden", !sinResultados);
  noResults.classList.toggle("flex", sinResultados);
  lista.classList.toggle("hidden", sinResultados);

  if (!scrollObs && "IntersectionObserver" in window === false) {
    // navegador viejo sin IntersectionObserver: se pinta todo
    while (renderSiguienteBloque()) {}
    return;
  }
  renderSiguienteBloque();
  reobservarSentinel();
}

/* ══════════════ Placeholder de logo (sin foto / foto rota) ══════════════ */
/* ══════════════ Placeholder de logo (sin foto / foto rota) ══════════════ */
function letraNegocio() {
  return (estadoGlobal.bizNombre || "?").trim().charAt(0).toUpperCase();
}

function createLogoPlaceholderEl() {
  const div = document.createElement("div");
  div.className = "logo-ph-wrap";
  const badge = document.createElement("div");
  badge.className = "logo-ph-badge";

  if (estadoGlobal._bizLogoUrl) {
    const img = document.createElement("img");
    img.src = estadoGlobal._bizLogoUrl;
    img.alt = estadoGlobal.bizNombre;
    img.loading = "lazy";
    img.onerror = () => {
      badge.innerHTML = `<span class="ph-letter">${letraNegocio()}</span>`;
    };
    badge.appendChild(img);
  } else {
    badge.innerHTML = `<span class="ph-letter">${letraNegocio()}</span>`;
  }
  div.appendChild(badge);
  return div;
}

// Versión en string (para templates de innerHTML del carrito / pedido activo)
function logoPlaceholderHTML(imgClass) {
  const badgeInner = estadoGlobal._bizLogoUrl
    ? `<img src="${estadoGlobal._bizLogoUrl}" alt="${(estadoGlobal.bizNombre || "").replace(/"/g, "&quot;")}" loading="lazy" onerror="this.outerHTML='<span class=&quot;ph-letter&quot;>${letraNegocio()}</span>'">`
    : `<span class="ph-letter">${letraNegocio()}</span>`;
  return `<div class="${imgClass} logo-ph-wrap"><div class="logo-ph-badge">${badgeInner}</div></div>`;
}

// <img> normal con fallback automático al logo si falla la carga
function imgOrLogoHTML(src, alt, imgClass) {
  const altSafe = (alt || "").replace(/"/g, "&quot;");
  if (src) {
    return `<img src="${src}" alt="${altSafe}" class="${imgClass}" loading="lazy" decoding="async" onerror="window.__geinzImgFallback(this)">`;
  }
  return logoPlaceholderHTML(imgClass);
}

export { asegurarCardRenderizada, buildAllCards, createLogoPlaceholderEl, imgOrLogoHTML, letraNegocio, renderLista, renderedCount, reobservarSentinel, sentinelEl };
