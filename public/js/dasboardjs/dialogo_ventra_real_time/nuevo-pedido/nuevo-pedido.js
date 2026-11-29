import { tiendaSubCol } from "../../../rutas/rutas.js";
import { NP_DETALLE } from "../dialogos/nuevo-pedido-detalle.js";
import { NP_OPCIONES } from "../dialogos/nuevo-pedido-opciones.js";
import { APP } from "../nucleo/estado.js";
import { escapeHtml, fmtMoney } from "../nucleo/utilidades.js";
import { NP_ESCANEO } from "./busqueda-codigo.js";
import { NP_CARRITO } from "./carrito.js";
import { NP_CATALOGO } from "./catalogo.js";
import { NP_COBRO } from "./cobro.js";
import { NP_INICIO } from "./inicio.js";
import { NP_PRECIOS } from "./precios-stock.js";
import { NP_PAGOS_PROMOS } from "./promociones.js";
import { getDocs } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════════ NUEVO PEDIDO (POS directo, para negocios NO restaurante) ══════════════ */
export const NuevoPedido = {
  productos: [],
  productosPorId: new Map(),
  carrito: new Map(),
  cartRowElements: new Map(),
  filtroCat: "Todos",
  filtroTexto: "",
  metodoPago: "Efectivo",
  cargado: false,
  catalogoCompleto: false,
  cargadoEn: 0,
  listenersListos: false,
  cargando: false,
  PAGINA_TAM: 40,
  categorias: [],
  normalizeText(s) {
    return (s || "")
      .toString()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  },
  adicionales: [],

  async cargarAdicionales() {
    try {
      const snap = await getDocs(
        tiendaSubCol(APP.localidad, "tiendas", APP.tiendaId, "adicionales"),
      );
      this.adicionales = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((a) => a.activo !== false && a.nombre);
    } catch (e) {
      console.warn("No se pudieron cargar los adicionales:", e);
      this.adicionales = [];
    }
    this.renderAdicionales();
  },

  renderAdicionales() {
    let box = document.getElementById("npAdicionales");
    if (!box) {
      box = document.createElement("div");
      box.id = "npAdicionales";
      document.querySelector(".np-cart-total")?.before(box);
      box.addEventListener("click", (e) => {
        const b = e.target.closest("[data-adic]");
        if (b) this.addAdicional(b.dataset.adic);
      });
    }
    box.style.display = this.adicionales.length ? "block" : "none";
    box.innerHTML = `
      <div class="np-adic-title">➕ Adicionales</div>
      <div class="np-adic-row">
        ${this.adicionales
          .map(
            (a) =>
              `<button type="button" class="np-adic-chip" data-adic="${a.id}">${escapeHtml(a.nombre)} · ${fmtMoney(a.precio)}</button>`,
          )
          .join("")}
      </div>`;
  },

  addAdicional(id) {
    const a = this.adicionales.find((x) => x.id === id);
    if (!a) return;
    const key = `adic__${id}`;
    const ex = this.carrito.get(key);
    if (ex) ex.cantidad += 1;
    else
      this.carrito.set(key, {
        id: key,
        cartKey: key,
        esAdicional: true,
        nombre: a.nombre,
        categoria: "",
        precio: Number(a.precio) || 0,
        imagen: a.imagen?.url || "",
        condiciones: [],
        seleccion: null,
        cantidad: 1,
      });
    this.renderCarrito();
  },
};

export function iniciarNuevoPedido() {
  Object.assign(
    NuevoPedido,
    NP_PAGOS_PROMOS,
    NP_PRECIOS,
    NP_OPCIONES,
    NP_CATALOGO,
    NP_DETALLE,
    NP_ESCANEO,
    NP_CARRITO,
    NP_COBRO,
    NP_INICIO,
  );
}
