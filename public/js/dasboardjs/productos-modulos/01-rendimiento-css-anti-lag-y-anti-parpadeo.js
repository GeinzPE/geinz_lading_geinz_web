// RENDIMIENTO: CSS anti-lag y anti-parpadeo  (líneas 36-399 del original)
import { tiendaDoc } from "../../rutas/rutas.js";
import { collection, doc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { comprimirAWebp, subirWebp } from "../../compresor_imagen/compresor_imagen.js";
import { storage } from "../../db/db.js";
import { compartido } from "./00-variables-compartidas.js";
import { iniciarInsumos } from "./02-super-avanzado-receta-con-insumos.js";
import { activarTabProducto } from "./05-codigo-numerico-escaner.js";
import { renderCondiciones } from "./08-productos.js";
import { pintarContadorCategoria, pintarMaxCategorias } from "./13-render-categoria-shell.js";
import { actualizarVisibilidadCarta, cartaLoaded, renderCartaColecciones } from "./15-carta-digital-solo-comida-y-restaurantes.js";
import { actualizarVisibilidadAdicionales, renderAdicionales } from "./18-adicionales-taper-bolsa-platos.js";
import { ico } from "./00-iconos.js";
/* ══════════════════════════════════════════
   RENDIMIENTO: CSS anti-lag y anti-parpadeo
   (se inyecta solo, no tienes que tocar el HTML)
══════════════════════════════════════════ */
;(() => {
  if (document.getElementById("perf-fix")) return;
  const st = document.createElement("style");
  st.id = "perf-fix";
  st.textContent = `
  /* Sin blur: es lo más pesado en celulares */
  .backdrop-blur-sm,.backdrop-blur-md,.backdrop-blur-xl,#overlay-producto{
    -webkit-backdrop-filter:none!important;backdrop-filter:none!important}
  header.sticky{background:#000!important}

  /* Modales sin parpadeo: el fondo aparece de golpe, solo se anima la ventana */
  .overlay,#overlay-producto{
    opacity:1!important;visibility:hidden;transition:none!important;
    background:rgba(0,0,0,.9)!important}
  .overlay.show,#overlay-producto.show{visibility:visible}
  body.modal-abierto{overflow:hidden}

  /* Tarjetas: ocultar = display:none directo, sin animaciones */
  .producto-card,.categoria{transition:none!important;animation:none!important}
  .producto-card.oculto,.categoria.oculta{display:none!important}
  .producto-card{content-visibility:auto;contain-intrinsic-size:auto 400px}
  body[data-vista="mediano"] .producto-card{contain-intrinsic-size:auto 270px}
  body[data-vista="pequeno"] .producto-card{contain-intrinsic-size:auto 180px}

  /* En táctil no hay hover */
  @media (hover:none){
    .producto-card img{transform:none!important;transition:opacity .25s!important}
  }
  /* Puntitos que laten sin parar = repintado constante */
  .filtros-scroll .animate-pulse{animation:none}

  /* Sombras grandes = repintado caro al hacer scroll */
  .categoria{box-shadow:none!important}
  /* Táctil: sin retraso y sin recuadro al tocar */
  .producto-card,.producto-card button,.btn-card-add,.categoria-head{
    touch-action:manipulation;-webkit-tap-highlight-color:transparent}
  html{scroll-behavior:auto!important}
  .producto-card .img-real-foto{transition:opacity .15s}
    /* Sin saltos por la barra de scroll */
  html{scrollbar-gutter:stable}
  #overlay-producto .pm-body,#overlay-producto .sheet-body,
  .sheet-overlay .sheet-body{scrollbar-gutter:stable}
  /* El fondo de todos los modales sin blur */
  .overlay,.sheet-overlay{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
  `;
  
  document.head.appendChild(st);
})();

// Marca que llegaron tarjetas nuevas (para re-pintar el resaltado del buscador)
compartido._hayCardsNuevas = false;

/* ---------------- Adaptación de textos según categoría de negocio ---------------- */
// ══════════════════════════════════════════
//  PLAN: límites y apartados de Productos
// ══════════════════════════════════════════
const RAIZ_PRODUCTOS = "operacion_ventas.produtos";

// Grupos del formulario de producto. "activo" = la sección entera; el resto = campos sueltos dentro.
const CAMPOS_PRODUCTO = {
  inventario: ["activo", "registro_ingresos", "registro_danados", "ingreso_vence", "ingreso_nota", "se_vende_por"],
  produccion: ["activo", "registro_produccion", "calcular_moldes"],
  disponibilidad: ["activo"],
  descuento: ["activo"],
  opciones: ["activo"],
};

const PLAN_PRODUCTOS = {
  camara: true,
  celular: true,
  modoBasico: true,
  modoAvanzado: true,
  superAvanzado: true,
  maxColecciones: Infinity,
  maxProductosPorColeccion: Infinity,
  carta: false,
  adicionales: false,
  maxVariantes: 5,
};

let CARTA_MAX_COLECCIONES = 5;

let CARTA_MAX_FOTOS = 5;

let ADIC_MAX = 5;

compartido.sugerenciasSeleccionadas = [];

const _nodo = (obj, ruta) => ruta.split(".").reduce((o, k) => o?.[k], obj);

const _on = (v, def) => (v === undefined ? def : v === true);

const _flag = (s, ruta, def = false) => _on(_nodo(s, ruta), def);

const _num = (v, def) => (typeof v === "number" && v >= 0 ? v : def);

const _ocultar = (el, cond) => el?.classList.toggle("plan-oculto", cond);

const tabInicialProducto = () =>
  PLAN_PRODUCTOS.modoBasico
    ? "tab-basico"
    : PLAN_PRODUCTOS.modoAvanzado
      ? "tab-avanzado"
      : PLAN_PRODUCTOS.superAvanzado
        ? "tab-super"
        : "tab-basico";

function aplicarPlanProductos(s) {
  if (!s) return;
  const P = PLAN_PRODUCTOS;

  // Busca en produtos.carta.<k> y, si no existe, en produtos.<k>
  const r = (k) => {
    const a = _nodo(s, `${RAIZ_PRODUCTOS}.carta.${k}`);
    return a !== undefined ? a : _nodo(s, `${RAIZ_PRODUCTOS}.${k}`);
  };
  // 999999 o más = "sin límite"
  const lim = (v, def) => {
    const n = _num(v, def);
    return n >= 999999 ? Infinity : n;
  };

  // Escáneres
  P.camara = _flag(s, `${RAIZ_PRODUCTOS}.uso_camara_scaner`, true);
  P.celular = _flag(s, `${RAIZ_PRODUCTOS}.uso_celular_scaner`, true);

  // Modos (aceptan ambos nombres del super avanzado)
  P.modoBasico = _on(r("modo_basico"), true);
  P.modoAvanzado = _on(r("modo_avanzado"), true);
  P.superAvanzado = _on(r("super_avanzado") ?? r("modo_super_avanzado"), true);

  // Límites
  P.carta = _flag(s, `${RAIZ_PRODUCTOS}.carta.activo`, false);
  P.maxColecciones = lim(
    r("config_avanzado.max_colecciones") ?? r("max_colecciones"),
    Infinity,
  );
  P.maxProductosPorColeccion = lim(
    r("config_avanzado.max_productos_por_colecciones") ??
      r("max_productos_por_colecciones"),
    Infinity,
  );
  P.maxVariantes = _num(r("config_avanzado.variantes_maximas"), 5);

  // Carta digital (se queda en número para que el texto no diga "Infinity")
  CARTA_MAX_COLECCIONES = lim(r("colecciones"), 5);
  CARTA_MAX_FOTOS = Math.min(_num(r("cantidad_imagenes_colecciones"), 5), 20);

  // Adicionales
  P.adicionales = _flag(s, `${RAIZ_PRODUCTOS}.adicionales.activo`, false);

  actualizarVisibilidadAdicionales();
  if (typeof renderAdicionales === "function") renderAdicionales();

  // Escáneres (visibilidad de botones)
  _ocultar(document.getElementById("btn-celular-scanner"), !P.celular);
  _ocultar(document.getElementById("btn-prod-scan-cam"), !P.camara);
  _ocultar(document.getElementById("scan-btn-cam"), !P.camara);

  // Campos del formulario de producto que el dueño de Geinz puede ocultar.
  // Ruta: operacion_ventas.produtos.campos_producto.<campo>  (si no existe = visible)
  Object.entries(CAMPOS_PRODUCTO).forEach(([grupo, claves]) =>
    claves.forEach((k) => {
      const visible = _flag(s, `${RAIZ_PRODUCTOS}.campos_producto.${grupo}.${k}`, true);
      const id = k === "activo" ? grupo : `${grupo}.${k}`;
      document
        .querySelectorAll(`#overlay-producto [data-campo="${id}"]`)
        .forEach((el) => _ocultar(el, !visible));
    }),
  );

  // Pestañas Básico / Avanzado / Súper avanzado
  const verBasico = P.modoBasico || (!P.modoAvanzado && !P.superAvanzado);
  const verAvanzado = P.modoAvanzado;
  const verSuper = P.superAvanzado;
  _ocultar(
    document.querySelector('[data-tab-target="tab-basico"]'),
    !verBasico,
  );
  _ocultar(
    document.querySelector('[data-tab-target="tab-avanzado"]'),
    !verAvanzado,
  );
  _ocultar(document.querySelector('[data-tab-target="tab-super"]'), !verSuper);
  _ocultar(
    document.querySelector(".tab-btn-form")?.parentElement,
    [verBasico, verAvanzado, verSuper].filter(Boolean).length < 2,
  );
  const tabActiva = document.querySelector(".tab-btn-form.active-tab");
  if (!tabActiva || tabActiva.classList.contains("plan-oculto"))
    activarTabProducto(tabInicialProducto());

  // Textos dinámicos
  aplicarTextosPorCategoria();
  const ayuda = document.getElementById("carta-ayuda");
  if (ayuda)
    ayuda.textContent = `Crea colecciones para tu carta digital (ej: Platos fuertes, Bebidas, Combos, Postres). ${
      Number.isFinite(CARTA_MAX_COLECCIONES)
        ? `Hasta ${CARTA_MAX_COLECCIONES} colecciones`
        : "Colecciones ilimitadas"
    }, con hasta ${CARTA_MAX_FOTOS} fotos cada una.`;

  // Carta: solo si es restaurante Y el plan la tiene activa
  actualizarVisibilidadCarta();
  if (cartaLoaded) renderCartaColecciones();
  renderCondiciones();
  document.querySelectorAll(".categoria").forEach(pintarContadorCategoria);
  pintarMaxCategorias();
}

window.addEventListener("message", (e) => {
  if (e.origin !== window.location.origin) return;
  if (e.data?.type === "SERVICIOS_UPDATE")
    aplicarPlanProductos(e.data.servicios);
});

window.parent.postMessage(
  { type: "PEDIR_DATOS_TIENDA" },
  window.location.origin,
);

// Esto NO cambia la estructura de datos ni los campos: solo adapta los textos de
// ejemplo/placeholder para que el panel se sienta natural en cualquier rubro.
const DIAS_DESCUENTO = [
  "domingo",
  "lunes",
  "martes",
  "miercoles",
  "jueves",
  "viernes",
  "sabado",
];

function parseFechaISOaMsLima(fechaISO, horaStr) {
  if (!fechaISO) return null;
  const [y, m, d] = fechaISO.split("-").map(Number);
  if (!y || !m || !d) return null;
  const [hh, mm] = (horaStr || "23:59").split(":").map(Number);
  const limaOffsetMs = -5 * 60 * 60 * 1000;
  const fechaUTC = Date.UTC(y, m - 1, d, hh || 0, mm || 0, 0);
  return fechaUTC - limaOffsetMs;
}

function obtenerDiaSemanaLima(fecha = new Date()) {
  const nombreIngles = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Lima",
    weekday: "long",
  })
    .format(fecha)
    .toLowerCase();
  const map = {
    sunday: "domingo",
    monday: "lunes",
    tuesday: "martes",
    wednesday: "miercoles",
    thursday: "jueves",
    friday: "viernes",
    saturday: "sabado",
  };
  return map[nombreIngles] || null;
}

// Devuelve { porcentaje, expiraEn } si el descuento está vigente AHORA, o null si no aplica.
function descuentoVigente(descuento, ahora = new Date()) {
  if (!descuento || !descuento.activo) return null;
  const porcentaje = Number(descuento.porcentaje) || 0;
  if (porcentaje <= 0) return null;

  if (descuento.modo === "dias_semana") {
    const dias = descuento.dias || [];
    if (!dias.includes(obtenerDiaSemanaLima(ahora))) return null;
    return { porcentaje, expiraEn: null };
  }
  if (descuento.modo === "duracion") {
    const expiraEn = Number(descuento.expiraEn) || 0;
    if (!expiraEn || ahora.getTime() >= expiraEn) return null;
    return { porcentaje, expiraEn };
  }

  if (descuento.modo === "fecha") {
    const finMs = parseFechaISOaMsLima(
      descuento.fechaFin,
      descuento.horaFin || "23:59",
    );
    if (!finMs || ahora.getTime() >= finMs) return null;
    if (descuento.fechaInicio) {
      const inicioMs = parseFechaISOaMsLima(descuento.fechaInicio, "00:00");
      if (inicioMs && ahora.getTime() < inicioMs) return null;
    }
    return { porcentaje, expiraEn: finMs };
  }
  return null;
}

function normalizarCategoria(cat) {
  return (cat || "")
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

let categoriaTienda = sessionStorage.getItem("categoriaTienda") || null;

let esRestaurante =
  normalizarCategoria(categoriaTienda) === "comida y restaurantes";

const TEXTOS_RESTAURANTE = {
  catEjemplo: "Ejemplo: Jaleas, Chaufas, Bebidas, Promociones.",
  catPlaceholder: "Ej. Platos Marinos",
  prodNombrePlaceholder: "Ej. Jalea Mixta",
  prodDescPlaceholder:
    "Ej. Acompañado de yuca frita, sarsa criolla y tártara casera.",
  condicionesLabel: "Condiciones",
  condNombrePlaceholder: "Ej. Partes",
  opcionPlaceholder: "Ej. Pecho",
};

// Textos genéricos: sirven para cualquier tipo de negocio
const TEXTOS_GENERAL = {
  catEjemplo: "Ejemplo: Ofertas, Nuevos, Más vendidos, Combos.",
  catPlaceholder: "Ej. Nombre de la categoría",
  prodNombrePlaceholder: "Ej. Nombre del producto",
  prodDescPlaceholder:
    "Ej. Marca, presentación o características del producto.",
  condicionesLabel: "Variantes",
  condNombrePlaceholder: "Ej. Talla, Color, Presentación",
  opcionPlaceholder: "Ej. M",
};

function textosActuales() {
  return esRestaurante ? TEXTOS_RESTAURANTE : TEXTOS_GENERAL;
}

function aplicarTextosPorCategoria() {
  const t = textosActuales();
  const catEjemploEl = document.getElementById("cat-ejemplo-text");
  if (catEjemploEl) catEjemploEl.textContent = t.catEjemplo;
  const catInput = document.getElementById("input-cat-nombre");
  if (catInput) catInput.placeholder = t.catPlaceholder;
  const prodNombreInput = document.getElementById("input-prod-nombre");
  if (prodNombreInput) prodNombreInput.placeholder = t.prodNombrePlaceholder;
  const prodDescInput = document.getElementById("input-prod-descripcion");
  if (prodDescInput) prodDescInput.placeholder = t.prodDescPlaceholder;
  const labelCondiciones = document.getElementById("label-condiciones");
  if (labelCondiciones)
    labelCondiciones.textContent = `${t.condicionesLabel} (máx. ${PLAN_PRODUCTOS.maxVariantes})`;
}

aplicarTextosPorCategoria();

let tiendaId = sessionStorage.getItem("tiendaId");

let localidad = sessionStorage.getItem("localidad");

window.addEventListener("message", (e) => {
  if (e.data?.tipo !== "DATOS_TIENDA") return;

  tiendaId = e.data.tiendaId;
  localidad = e.data.localidad;
  if (tiendaId) sessionStorage.setItem("tiendaId", tiendaId);
  if (localidad) sessionStorage.setItem("localidad", localidad);

  if (e.data.categoriaTienda) {
    categoriaTienda = e.data.categoriaTienda;
    sessionStorage.setItem("categoriaTienda", categoriaTienda);
    esRestaurante =
      normalizarCategoria(categoriaTienda) === "comida y restaurantes";
    aplicarTextosPorCategoria();
  }

  actualizarVisibilidadCarta();
  window.requestIdleCallback
    ? requestIdleCallback(iniciarInsumos, { timeout: 2500 })
    : setTimeout(iniciarInsumos, 1200);
});

const TIENDA_ID_STORAGE = tiendaId;

const tiendaDocRef = tiendaDoc(localidad, "tiendas", tiendaId);

const categoriasRef = collection(tiendaDocRef, "productos");

function productosRef(categoriaId) {
  return collection(doc(categoriasRef, categoriaId), categoriaId);
}

function storagePathProducto(productoId) {
  return `tiendas/${TIENDA_ID_STORAGE}/productos/${productoId}`;
}

/* ---------------- Compresión de imágenes (WebP ligero) ---------------- */
// Cuadrada para productos: 600x600, ~40 KB máx.
const OPC_PRODUCTO = {
  w: 600,
  h: 600,
  quality: 0.8,
  minQuality: 0.45,
  maxBytes: 40 * 1024,
  modo: "cover",
};

// Carta: imagen completa sin recortar, ~90 KB máx.
const OPC_CARTA = {
  w: 800,
  h: 800,
  quality: 0.8,
  minQuality: 0.45,
  maxBytes: 90 * 1024,
  modo: "contain",
};

// Adicionales: miniatura pequeña, ~20 KB máx.
const OPC_ADICIONAL = {
  w: 300,
  h: 300,
  quality: 0.8,
  minQuality: 0.45,
  maxBytes: 20 * 1024,
  modo: "cover",
};
// Miniatura pequeña para las tarjetas (~14 KB)
const OPC_THUMB = {
  w: 300,
  h: 300,
  quality: 0.75,
  minQuality: 0.4,
  maxBytes: 14 * 1024,
  modo: "cover",
};

async function subirImagenConThumb(path, file, opciones) {
  const [url, thumbUrl] = await Promise.all([
    subirImagenComprimida(path, file, opciones),
    subirImagenComprimida(path.replace(/\.webp$/, "_t.webp"), file, OPC_THUMB),
  ]);
  return { url, thumb: { url: thumbUrl } };
}
async function subirImagenComprimida(path, file, opciones) {
  const { blob } = await comprimirAWebp(file, opciones);
  return await subirWebp(storage, path, blob);
}

export { ADIC_MAX, CARTA_MAX_COLECCIONES, CARTA_MAX_FOTOS, OPC_ADICIONAL, OPC_CARTA, OPC_PRODUCTO, PLAN_PRODUCTOS, aplicarTextosPorCategoria, categoriasRef, descuentoVigente, esRestaurante, localidad, productosRef, storagePathProducto, subirImagenComprimida, subirImagenConThumb, tabInicialProducto, textosActuales, tiendaId };
