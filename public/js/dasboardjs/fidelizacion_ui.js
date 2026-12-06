/* ═══════════════════════════════════════════════════════════════
   Fidelización · capa de interfaz
   - Junta pestañas parecidas en una sola con un switch (menos menús).
   - Pagina las listas largas sin tocar el código que las dibuja:
     observa el contenedor y muestra solo una página a la vez.
   No lee ni escribe datos: solo ordena lo que ya está en pantalla.
   ═══════════════════════════════════════════════════════════════ */

const $ = (s, r = document) => r.querySelector(s);

/* ── 1) Switch «Saldos | Canjes» (une Clientes con Historial de canjes) ── */
function switchClientesCanjes() {
  const defs = [
    ["panel-clientes", "clientes"],
    ["panel-historial", "historial"],
  ];
  defs.forEach(([panelId, actual]) => {
    const panel = document.getElementById(panelId);
    if (!panel || panel.querySelector(":scope > .seg")) return;
    const seg = document.createElement("div");
    seg.className = "seg";
    seg.innerHTML = `
      <button type="button" data-go="clientes" class="${actual === "clientes" ? "on" : ""}">Saldos</button>
      <button type="button" data-go="historial" class="${actual === "historial" ? "on" : ""}">Canjes</button>`;
    seg.addEventListener("click", (e) => {
      const b = e.target.closest("[data-go]");
      if (!b || b.dataset.go === actual) return;
      $(`.nav-item[data-panel="${b.dataset.go}"]`)?.click();
    });
    panel.prepend(seg);
  });

  // La pestaña visible «Clientes» queda marcada también cuando se está en «Canjes»
  const nav = $(".tabs-scroll");
  if (!nav) return;
  const sync = () => {
    const enCanjes = $('.nav-item[data-panel="historial"]')?.classList.contains("active");
    $('.nav-item[data-panel="clientes"]')?.classList.toggle("tab-on", !!enCanjes);
  };
  new MutationObserver(sync).observe(nav, {
    attributes: true,
    attributeFilter: ["class"],
    subtree: true,
  });
  sync();
}

/* ── 2) Switch «Canjear | Ganar puntos» dentro de Recompensas ── */
function switchRecompensas() {
  const panel = document.getElementById("panel-descuentos");
  const ganar = document.getElementById("ppSeccion");
  const canjear = panel?.querySelector(":scope > .grid");
  if (!panel || !ganar || !canjear || panel.querySelector(":scope > .seg")) return;

  const seg = document.createElement("div");
  seg.className = "seg";
  seg.innerHTML = `
    <button type="button" data-v="canjear" class="on">Se canjean con puntos</button>
    <button type="button" data-v="ganar">Regalan puntos</button>`;
  const mostrar = (v) => {
    canjear.style.display = v === "canjear" ? "" : "none";
    ganar.style.display = v === "ganar" ? "" : "none";
    seg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === v));
  };
  seg.addEventListener("click", (e) => {
    const b = e.target.closest("[data-v]");
    if (b) mostrar(b.dataset.v);
  });
  panel.prepend(seg);
  ganar.style.marginTop = "0";
  mostrar("canjear");
}

/* ── 3) Vencimiento: se atenúa cuando está apagado ── */
function vencimientoAtenuado() {
  const sw = document.getElementById("toggleVencimiento");
  const caja = document.getElementById("progVence");
  if (!sw || !caja) return;
  const aplicar = () => {
    caja.style.opacity = sw.checked ? "1" : ".45";
    caja.querySelectorAll("input").forEach((i) => (i.disabled = !sw.checked));
  };
  // fidelizacion.js lanza «change» también cuando carga el valor desde Firestore
  sw.addEventListener("change", aplicar);
  aplicar();
}

/* ── 4) Paginador genérico ── */
function paginar({ selector, porPagina, esItem, anclaje, etiqueta = "resultados" }) {
  const cont = $(selector);
  if (!cont || cont.dataset.pg) return;
  cont.dataset.pg = "1";

  let pagina = 0;
  const barra = document.createElement("div");
  barra.className = "pg";
  barra.hidden = true;
  (anclaje ? anclaje(cont) : cont).after(barra);

  const items = () => [...cont.children].filter(esItem);

  function pintar() {
    const todos = items();
    const total = todos.length;
    const paginas = Math.max(1, Math.ceil(total / porPagina));
    pagina = Math.min(pagina, paginas - 1);
    const desde = pagina * porPagina;
    todos.forEach((el, i) => el.classList.toggle("pg-hide", i < desde || i >= desde + porPagina));

    if (total <= porPagina) {
      barra.hidden = true;
      return;
    }
    barra.hidden = false;
    barra.innerHTML = `
      <span>${desde + 1}–${Math.min(total, desde + porPagina)} de ${total} ${etiqueta}</span>
      <div class="pg-btns">
        <button type="button" data-d="-1" aria-label="Anterior" ${pagina === 0 ? "disabled" : ""}>‹</button>
        <button type="button" disabled>${pagina + 1} / ${paginas}</button>
        <button type="button" data-d="1" aria-label="Siguiente" ${pagina >= paginas - 1 ? "disabled" : ""}>›</button>
      </div>`;
  }

  barra.addEventListener("click", (e) => {
    const b = e.target.closest("[data-d]");
    if (!b) return;
    pagina += Number(b.dataset.d);
    pintar();
    (anclaje ? anclaje(cont) : cont).scrollIntoView({ behavior: "smooth", block: "nearest" });
  });

  // Cada vez que el código de la página vuelve a dibujar la lista, se reaplica la página
  let pendiente = false;
  new MutationObserver(() => {
    if (pendiente) return;
    pendiente = true;
    queueMicrotask(() => {
      pendiente = false;
      pintar();
    });
  }).observe(cont, { childList: true });

  // Al buscar o filtrar, se vuelve a la primera página
  const reiniciar = () => {
    pagina = 0;
  };
  document.addEventListener("input", (e) => e.target.closest?.(".search-bar") && reiniciar(), true);
  document.addEventListener("click", (e) => e.target.closest?.(".hist-chips") && reiniciar(), true);
  document.addEventListener("change", (e) => e.target.closest?.(".search-bar") && reiniciar(), true);

  pintar();
}

const noVacio = (el) =>
  !el.classList.contains("empty-state") &&
  !el.classList.contains("cp-empty") &&
  !el.querySelector?.("td[colspan], .sk-row");

function iniciarPaginadores() {
  paginar({
    selector: "#tablaHistorial",
    porPagina: 10,
    esItem: noVacio,
    anclaje: (tbody) => tbody.closest(".table-wrap"),
    etiqueta: "canjes",
  });
  paginar({ selector: "#listaDescuentos", porPagina: 6, esItem: noVacio, etiqueta: "recompensas" });
  paginar({ selector: "#ppLista", porPagina: 6, esItem: noVacio, etiqueta: "productos" });
}

/* La lista de cupones se crea después (la dibuja creacion_cupones.js) */
function esperarCupones() {
  const intentar = () => {
    if (!$("#cpList") || $("#cpList").dataset.pg) return !!$("#cpList");
    paginar({ selector: "#cpList", porPagina: 6, esItem: noVacio, etiqueta: "cupones" });
    return true;
  };
  if (intentar()) return;
  const obs = new MutationObserver(() => {
    if (intentar()) obs.disconnect();
  });
  obs.observe(document.body, { childList: true, subtree: true });
}

function iniciar() {
  switchClientesCanjes();
  switchRecompensas();
  vencimientoAtenuado();
  iniciarPaginadores();
  esperarCupones();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
else iniciar();
