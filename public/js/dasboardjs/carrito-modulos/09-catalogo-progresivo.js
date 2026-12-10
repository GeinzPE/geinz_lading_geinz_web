// Catálogo progresivo  (líneas 2577-2775 del original)
import { getDocs, getCountFromServer, query, limit, startAfter } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { tiendaSubCol } from "../../rutas/rutas.js";
import { estadoGlobal } from "./00-variables-compartidas.js";
import { actualizarCatalogoGlobal, catalogoGlobal, localidad, productosGlobal, productosPorId, tiendaId } from "./01-config-de-enlaces.js";
import { normalizeText } from "./02-ubicacion-gps-del-cliente-opcional-para.js";
import { applyFilters, renderFiltros } from "./13-busqueda-inteligente-debounced-sin-tilde.js";
import { renderedCount, reobservarSentinel, sentinelEl } from "./14-carga-progresiva-scroll-infinito.js";
import { normalizarHorarioCategoria } from "./24-disponibilidad-por-categoria-producto.js";

/* ══════════════ Catálogo progresivo ══════════════ */
const MAX_CATS_CON_TODOS = 5;

estadoGlobal.modoSinTodos = false;

estadoGlobal.catalogoPintado = false;

estadoGlobal.todoCargadoP = Promise.resolve();

const _catsMeta = new Map();

   // id -> { id, horarioCat }
const _cargaCat = new Map();

   // id -> Promise (cada categoría se lee UNA sola vez)
const _catsListas = new Set();

 // categorías ya cargadas
const _catsVacias = new Set();

const conteoCat = new Map();

   // categoría -> cantidad

async function listarCategorias() {
  const snap = await getDocs(
    tiendaSubCol(localidad, "tiendas", tiendaId, "productos"),
  );
  snap.docs.forEach((d) =>
    _catsMeta.set(d.id, {
      id: d.id,
      horarioCat: normalizarHorarioCategoria(d.data()?.horario_categoria),
    }),
  );
  return [..._catsMeta.keys()];
}

async function contarCategorias(ids) {
  await Promise.all(
    ids.map(async (id) => {
      try {
        const r = await getCountFromServer(
          tiendaSubCol(localidad, "tiendas", tiendaId, "productos", id, id),
        );
        conteoCat.set(id, r.data().count);
      } catch {
        conteoCat.set(id, 0);
      }
    }),
  );
}

function mapearProducto(pDoc, categoria, horarioCat, biz) {
  const d = pDoc.data();
  if (d.disponible === false) return null;
  // Menú por fecha: solo se venden los platos de hoy
  if (d.menuFecha && d.menuFecha !== new Date().toLocaleDateString("en-CA", { timeZone: "America/Lima" })) return null;
  const nombre = d.nombre || "Producto";

  const gruposRaw = (d.condiciones || []).map((c) => {
    const multiple = c.tipo ? c.tipo === "multiple" : d.variantesMultiples === true;
    return {
      nombre: c.nombre,
      multiple,
      obligatoria:
        c.obligatoria !== undefined
          ? c.obligatoria !== false
          : d.variantesObligatoria !== false,
      conCantidad:
        multiple &&
        (c.conCantidad !== undefined
          ? c.conCantidad === true
          : d.variantesConCantidad === true),
      max: Number(c.max) > 0 ? Math.floor(Number(c.max)) : null,
      opciones: (c.opciones || [])
        .filter((o) => o.activo && (typeof o.stock !== "number" || o.stock > 0))
        .map((o) => ({
          exclusiva: o.exclusiva === true,
          todas: o.todas === true,
          nombre: o.nombre,
          descripcion: String(o.descripcion || "").trim(),
          imagen: o.imagen?.url || "",
          costoAdicional: Number(o.costoAdicional) || 0,
          stock: typeof o.stock === "number" ? o.stock : null,
          agotado: o.agotado === true,
        })),
    };
  });
  const grupoObligatorioAgotado = gruposRaw.some(
    (g) =>
      g.nombre &&
      g.obligatoria &&
      (!g.opciones.length || g.opciones.every((o) => o.agotado)),
  );
  const condiciones = gruposRaw.filter((g) => g.nombre && g.opciones.length > 0);

  return {
    id: pDoc.id,
    categoria,
    categoriaNorm: normalizeText(categoria),
    nombre,
    nombreNorm: normalizeText(nombre),
    descripcion: String(d.descripcion || "").trim(),
    precio: Number(d.precio) || 0,
    imagenes: (d.imagenes || []).map((im) => im?.url).filter(Boolean),
    imagen: d.imagenes?.[0]?.url || "",
    condiciones,
    sugerencias: Array.isArray(d.sugerencias) ? d.sugerencias : [],
    tuvoCondiciones: (d.condiciones || []).length > 0,
    grupoObligatorioAgotado,
    stock: typeof d.stock === "number" ? d.stock : null,
    variantesObligatoria: d.variantesObligatoria !== false,
    variantesMultiples: d.variantesMultiples === true,
    variantesConCantidad:
      d.variantesMultiples === true && d.variantesConCantidad === true,
    puntos:
      biz?.fidelizacion?.activo && d.puntos?.activo && d.puntos?.cantidad > 0
        ? { cantidad: d.puntos.cantidad, descripcion: d.puntos.descripcion || "" }
        : null,
    descuento: d.descuento || null,
    pack: d.pack && Number(d.pack.cantidad) >= 2 && Number(d.pack.precio) >= 0 ? { cantidad: Math.floor(Number(d.pack.cantidad)), precio: Number(d.pack.precio) } : null,
    horarioCat,
    horarioProd:
      d.disponibleDesde && d.disponibleHasta
        ? { desde: d.disponibleDesde, hasta: d.disponibleHasta }
        : null,
  };
}

const PRIMERA_PAGINA = 24;

const _catsCompletas = new Set();

estadoGlobal.bizListaP = Promise.resolve();

 // mapearProducto necesita bizData (puntos)

// Devuelve { primera, completa }: primera = 24 productos (pinta ya), completa = el resto
function asegurarCategoria(id) {
  if (!_catsMeta.has(id))
    return { primera: Promise.resolve(), completa: Promise.resolve() };
  if (_cargaCat.has(id)) return _cargaCat.get(id);

  const colRef = tiendaSubCol(localidad, "tiendas", tiendaId, "productos", id, id);
  const horarioCat = _catsMeta.get(id)?.horarioCat || null;
  const mapear = (snap) => {
    const arr = [];
    snap.forEach((d) => {
      const p = mapearProducto(d, id, horarioCat, estadoGlobal.bizData);
      if (p) arr.push(p);
    });
    return arr;
  };

  const primera = getDocs(query(colRef, limit(PRIMERA_PAGINA))).then(async (snap) => {
    await estadoGlobal.bizListaP;
    const arr = mapear(snap);
    _catsListas.add(id);
    if (!arr.length && snap.size < PRIMERA_PAGINA) _catsVacias.add(id);
    registrarProductos(arr);
    return snap;
  });

  const completa = primera.then(async (snap) => {
    if (snap.size >= PRIMERA_PAGINA) {
      const resto = await getDocs(
        query(colRef, startAfter(snap.docs[snap.docs.length - 1])),
      );
      registrarProductos(mapear(resto));
    }
    _catsCompletas.add(id);
    if (!productosGlobal.some((p) => p.categoria === id)) {
      _catsVacias.add(id);
      if (estadoGlobal.catalogoPintado) renderFiltros();
    }
  });

  const fallo = (e) => {
    console.warn("Categoría falló:", id, e.message);
    _cargaCat.delete(id); // permite reintentar
  };
  const entrada = { primera: primera.catch(fallo), completa: completa.catch(fallo) };
  _cargaCat.set(id, entrada);
  return entrada;
}

function registrarProductos(arr) {
  if (arr.length) {
    productosGlobal.push(...arr);
    arr.forEach((p) => productosPorId.set(p.id, p));
  }
  actualizarCatalogoGlobal();
  if (!estadoGlobal.catalogoPintado) return; // antes del primer pintado no se toca el DOM

  document.getElementById("totalCount").textContent = catalogoGlobal.length;
  renderFiltros();

  // Con búsqueda activa, o si la lista estaba vacía, se recalcula normal
  if (estadoGlobal.filtroTexto || !renderedCount) {
    applyFilters();
    return;
  }
  // Si no: se AGREGAN al final, sin reiniciar la lista ni mover el scroll
  const extra = arr.filter(
    (p) => estadoGlobal.filtroCategoria === "Todos" || p.categoria === estadoGlobal.filtroCategoria,
  );
  if (!extra.length) return;
  estadoGlobal.listaFiltrada = estadoGlobal.listaFiltrada.concat(extra);
  if (sentinelEl) sentinelEl.style.display = "block";
  reobservarSentinel();
}

// Carga lo que falta en segundo plano, 3 categorías a la vez
function cargarResto(ids) {
  const pend = ids.filter((id) => !_cargaCat.has(id));
  const worker = async () => {
    while (pend.length) await asegurarCategoria(pend.shift()).completa;
  };
  return Promise.all([worker(), worker(), worker()]);
}

export { _catsListas, _catsMeta, _catsVacias, asegurarCategoria, cargarResto, conteoCat, listarCategorias };
