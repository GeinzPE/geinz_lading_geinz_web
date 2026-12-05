import { tiendaSubCol } from "../../../rutas/rutas.js";
import { APP } from "../nucleo/estado.js";
import { escapeHtml, showToast } from "../nucleo/utilidades.js";
import { NPAdicionales } from "./adicionales.js";
import { precioCardHtml } from "./ofertas.js";
import {
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

export const NP_CATALOGO = {
  async cargarPaginaCategoria(categoria, cursor) {
    const subRef = tiendaSubCol(
      APP.localidad,
      "tiendas",
      APP.tiendaId,
      "productos",
      categoria,
      categoria,
    );
    const base = cursor
      ? query(
          subRef,
          orderBy("nombre"),
          startAfter(cursor),
          limit(this.PAGINA_TAM),
        )
      : query(subRef, orderBy("nombre"), limit(this.PAGINA_TAM));
    const snap = await getDocs(base);
    const items = [];
    snap.forEach((pDoc) => {
      const d = pDoc.data();
      if (d.disponible === false) return;
      items.push(this.mapearProducto(pDoc, categoria, d));
    });
    return {
      items,
      agotada: snap.size < this.PAGINA_TAM,
      cursor: snap.docs[snap.docs.length - 1] || null,
    };
  },

  async cargarCatalogo(forceReload = false) {
    NPAdicionales.iniciar();
    if ((this.cargado && !forceReload) || this.cargando) return;
    this.cargando = true;
    this.catalogoCompleto = false;
    let huboError = false;
    if (forceReload) {
      this.productos = [];
      this.productosPorId = new Map();
    }
    this.mostrarSkeletons();
    this.setProgreso(null, "Buscando categorías…");
    try {
      const catRef = tiendaSubCol(
        APP.localidad,
        "tiendas",
        APP.tiendaId,
        "productos",
      );
      const catSnap = await getDocs(catRef);
      this.categorias = catSnap.docs.map((d) => d.id);

      const totalCats = this.categorias.length || 1;
      let hechas = 0;
      this.setProgreso(5, `Cargando productos (0/${totalCats})…`);

      // Primera página de cada categoría, en paralelo
      const primeras = await Promise.all(
        this.categorias.map((categoria) =>
          this.cargarPaginaCategoria(categoria, null)
            .catch((err) => {
              console.warn(`No se pudo cargar "${categoria}":`, err);
              huboError = true;
              return { items: [], agotada: true, cursor: null };
            })
            .then((r) => {
              hechas++;
              this.setProgreso(
                5 + (hechas / totalCats) * 85,
                `Cargando productos (${hechas}/${totalCats})…`,
              );
              return r;
            }),
        ),
      );

      this.setProgreso(92, "Cargando promociones…");
      const promos = await this.cargarPromos();
      this.productos = [...promos, ...primeras.flatMap((r) => r.items)];
      this.productosPorId = new Map(this.productos.map((p) => [p.id, p]));
      this.cargado = true;
      this.renderFiltros();
      this.renderGrid();

      const pendientes = this.categorias.filter((_, i) => !primeras[i].agotada);
      if (pendientes.length) {
        this.setProgreso(null, "Cargando más productos…");
        Promise.all(
          this.categorias.map((categoria, i) =>
            !primeras[i].agotada
              ? this.seguirCargandoCategoria(categoria, primeras[i].cursor)
              : true,
          ),
        )
          .then((rs) => {
            if (!huboError && rs.every(Boolean)) {
              this.catalogoCompleto = true;
              this.cargadoEn = Date.now();
            }
          })
          .finally(() => this.ocultarProgreso());
      } else {
        if (!huboError) {
          this.catalogoCompleto = true;
          this.cargadoEn = Date.now();
        }
        this.ocultarProgreso();
      }
    } catch (err) {
      console.error("Error cargando catálogo:", err);
      this.ocultarProgreso();
      document.getElementById("npGrid").innerHTML = "";
      showToast("❌ No se pudo cargar el catálogo", true);
    } finally {
      this.cargando = false;
    }
  },

  async seguirCargandoCategoria(categoria, cursor) {
    let agotada = false;
    while (!agotada && cursor) {
      let res;
      try {
        res = await this.cargarPaginaCategoria(categoria, cursor);
      } catch (err) {
        console.warn(`Error paginando "${categoria}":`, err);
        return false;
      }
      res.items.forEach((p) => {
        if (!this.productosPorId.has(p.id)) {
          this.productos.push(p);
          this.productosPorId.set(p.id, p);
        }
      });
      if (res.items.length) this.renderGrid();
      agotada = res.agotada;
      cursor = res.cursor;
    }
    return true;
  },

  async refrescar() {
    if (this.cargando) return;
    const btn = document.getElementById("npRefreshBtn");
    btn?.classList.add("spinning");
    if (btn) btn.disabled = true;
    try {
      await this.cargarCatalogo(true);
      showToast("🔄 Productos actualizados");
    } catch (err) {
      console.error("Error refrescando catálogo:", err);
      showToast("❌ No se pudo actualizar el catálogo", true);
    } finally {
      btn?.classList.remove("spinning");
      if (btn) btn.disabled = false;
    }
  },

  renderFiltros() {
    const wrap = document.getElementById("npFiltros");
    const cats = ["Todos", ...new Set(this.productos.map((p) => p.categoria))];
    wrap.innerHTML = cats
      .map(
        (c) =>
          `<div class="np-chip${c === this.filtroCat ? " active" : ""}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</div>`,
      )
      .join("");
    wrap.querySelectorAll(".np-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        this.filtroCat = chip.dataset.cat;
        this.renderFiltros();
        this.renderGrid();
      });
    });
  },

  getFiltrados() {
    const cat = this.filtroCat;
    const q = this.filtroTexto;
    const words = q ? q.split(/\s+/).filter(Boolean) : null;
    return this.productos.filter((p) => {
      if (cat !== "Todos" && p.categoria !== cat) return false;
      if (!words) return true;
      return (
        words.every((w) => p.nombreNorm.includes(w)) ||
        (p.codigoBarras || "").includes(q) ||
        (p.id || "").toLowerCase() === q
      );
    });
  },
  // Menú por fecha: etiqueta con el día del plato (Hoy / Sáb 5 dic)
  etiquetaMenu(p) {
    if (!p.menuFecha) return "";
    const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Lima" });
    let txt = "Hoy";
    if (p.menuFecha !== hoy) {
      txt = new Date(p.menuFecha + "T12:00:00Z")
        .toLocaleDateString("es-PE", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })
        .replace(/\./g, "")
        .replace(",", "");
      txt = txt.charAt(0).toUpperCase() + txt.slice(1);
    }
    const col = p.menuFecha === hoy ? "#34d399" : "#a1a1aa";
    return `<div class="np-menu-dia" style="font-size:10.5px;font-weight:700;color:${col};margin-top:2px">📅 ${txt}</div>`;
  },
  imgTag(p) {
    return p.imagen
      ? `<img data-fade src="${p.imagen}" alt="${escapeHtml(p.nombre)}" loading="lazy" decoding="async" decoding="async" decoding="async" decoding="async" decoding="async" decoding="async" onload="this.classList.add('loaded')" onerror="this.parentElement.classList.add('np-noimg');this.outerHTML='<div class=&quot;np-logo-circle&quot;><img src=&quot;../img/logo geinz.png&quot; alt=&quot;&quot;></div>';">`
      : `<div class="np-logo-circle"><img src="../img/logo geinz.png" alt=""></div>`;
  },
  cantEnCarrito(id) {
    return [...this.carrito.values()]
      .filter((i) => i.id === id)
      .reduce((s, i) => s + i.cantidad, 0);
  },

  updateCardQty(id) {
    const card = document.querySelector(
      `.np-card[data-id="${CSS.escape(id)}"]`,
    );
    if (!card) return;
    const n = this.cantEnCarrito(id);
    card.classList.toggle("in-cart", n > 0);
    let b = card.querySelector(".np-badge");
    if (n > 0) {
      if (!b) {
        b = document.createElement("span");
        b.className = "np-badge";
        card.querySelector(".np-img-wrap").appendChild(b);
      }
      b.textContent = n;
      b.classList.remove("np-bump");
      void b.offsetWidth;
      b.classList.add("np-bump");
    } else b?.remove();
  },

  cardEls: new Map(), // id -> <div> de la tarjeta (se crea UNA sola vez)

  crearCard(p) {
    const tieneVar = p.condiciones?.length > 0;
    const sinStock =
      p.agotado || (typeof p.stock === "number" && p.stock <= 0 && !tieneVar);
    const el = document.createElement("div");
    el.className = "np-card" + (sinStock ? " sin-stock" : "");
    el.dataset.id = p.id;
    el.title = p.nombre;
    el.innerHTML = `
      <div class="np-img-wrap${p.imagen ? "" : " np-noimg"}">${this.imgTag(p)}${sinStock ? `<span class="np-tag-agotado">Agotado</span>` : ""}</div>
      <div class="np-name">${escapeHtml(p.nombre)}</div>${this.etiquetaMenu(p)}
      <div class="np-price">${precioCardHtml(p)}</div>`;
    el.querySelectorAll("img[data-fade]").forEach((i) => {
      if (i.complete && i.naturalWidth) i.classList.add("loaded");
    });
    return el;
  },

  // Solo actualiza el badge y el borde, sin tocar la imagen
  sincronizarCard(el, p) {
    const n = this.cantEnCarrito(p.id);
    el.classList.toggle("in-cart", n > 0);
    let b = el.querySelector(".np-badge");
    if (n > 0) {
      if (!b) {
        b = document.createElement("span");
        b.className = "np-badge";
        el.querySelector(".np-img-wrap").appendChild(b);
      }
      b.textContent = n;
    } else b?.remove();
  },

  PASO_GRID: 36,
  _lista: [],
  _pintados: 0,
  _io: null,
  _sentinel: null,
  _firma: "",
  _tBusca: null,

  _asegurarSentinel() {
    const grid = document.getElementById("npGrid");
    if (!this._sentinel) {
      this._sentinel = document.createElement("div");
      this._sentinel.className = "np-sentinel";
    }
    if (!this._io && "IntersectionObserver" in window) {
      this._io = new IntersectionObserver(
        (es) => {
          if (es.some((e) => e.isIntersecting)) this.pintarMas();
        },
        { root: grid, rootMargin: "700px 0px" },
      );
      this._io.observe(this._sentinel);
    }
    if (this._sentinel.parentElement !== grid) grid.appendChild(this._sentinel);
  },

  pintarMas() {
    const grid = document.getElementById("npGrid");
    if (!grid || !this._sentinel || this._sentinel.parentElement !== grid)
      return;
    if (this._pintados >= this._lista.length) return;
    const fin = this._io
      ? Math.min(this._pintados + this.PASO_GRID, this._lista.length)
      : this._lista.length;
    const frag = document.createDocumentFragment();
    for (let i = this._pintados; i < fin; i++) {
      const p = this._lista[i];
      let el = this.cardEls.get(p.id);
      if (!el) {
        el = this.crearCard(p);
        this.cardEls.set(p.id, el);
      }
      this.sincronizarCard(el, p);
      frag.appendChild(el);
    }
    this._pintados = fin;
    grid.insertBefore(frag, this._sentinel);
    // si todavía queda espacio visible, vuelve a avisar para pintar otra tanda
    if (this._io && this._pintados < this._lista.length) {
      this._io.unobserve(this._sentinel);
      this._io.observe(this._sentinel);
    }
  },

  renderGrid() {
    const grid = document.getElementById("npGrid");
    const empty = document.getElementById("npEmpty");
    if (!grid) return;

    const firma = this.filtroCat + "|" + this.filtroTexto;
    const reset = !!grid.querySelector(".np-skel") || firma !== this._firma;
    this._firma = firma;

    this._lista = this.getFiltrados();

    if (reset) {
      this._pintados = 0;
      grid.replaceChildren();
      grid.scrollTop = 0;
    }
    this._asegurarSentinel();

    // refresca badges/borde solo de lo que ya está pintado
    grid.querySelectorAll(".np-card").forEach((el) => {
      const p = this.productosPorId.get(el.dataset.id);
      if (p) this.sincronizarCard(el, p);
    });

    if (reset || this._pintados < this.PASO_GRID) this.pintarMas();
    if (empty) empty.style.display = this._lista.length ? "none" : "block";
  },
};
