// Cupones: estado y helpers  (líneas 1794-2031 del original)
import { estadoGlobal } from "./00-variables-compartidas.js";
import { carrito, productosPorId } from "./01-config-de-enlaces.js";
import { getStockInfo } from "./08-datos-una-sola-carga.js";
import { calcPrecioOriginal, cartKeyFor, pintarDeliveryInfo } from "./16-logica-del-carrito-map-o-1.js";
import { syncMainListCard } from "./19-pintar-sugeridos.js";
import { updateCartUI } from "./20-drawer-mobile.js";
import { showToast } from "./23-chips-de-con-cuanto-paga.js";

/* ══════════════ Cupones: estado y helpers ══════════════
   cuponAplicado   = UN cupón de descuento (manual / global / banner)
   cuponesProducto = cupones de PRODUCTO (catálogo), pueden ser varios.
   Los "activos" se derivan del carrito: si la línea se va, el cupón se va. */
const cuponesProducto = new Map();

 // codigo -> data (con _ref)

function cuponesProductoActivos() {
  const out = [];
  carrito.forEach((it) => {
    if (!it.esCanje) return;
    (it.cuponCodigos || [it.cuponCodigo]).forEach((c) => {
      const d = cuponesProducto.get(c);
      if (d) out.push(d);
    });
  });
  return out;
}

/* ══ Opciones de un canje: las elige el cliente en el carrito ══ */
const varianteCanje = new Map();

 // codigo -> selección elegida en el carrito
estadoGlobal.canjesPanelAbierto = false;

const CANJES_VISIBLES = 3;

estadoGlobal.canjeEditCtx = null;

 // { key, codigo } mientras se editan las opciones de un canje

const fijoPorDueno = (c) =>
  !!c?.varianteElegida && Object.keys(c.varianteElegida).length > 0;

const selCanje = (c) =>
  fijoPorDueno(c) ? c.varianteElegida : varianteCanje.get(c?.codigo) || null;

const extrasDeSeleccion = (p, sel) =>
  sel ? +(calcPrecioOriginal(p, sel) - (Number(p.precio) || 0)).toFixed(2) : 0;

function puedeEditarOpciones(it) {
  const p = productosPorId.get(it.id);
  if (it.esCanje)
    return (
      !!p?.condiciones?.length &&
      !fijoPorDueno(cuponesProducto.get((it.cuponCodigos || [])[0]))
    );
  return !!(it.seleccion || p?.condiciones?.length);
}

/* cantidad y total que aporta UN cupón de producto */
function calcCanje(cupon, producto) {
  const tipo = cupon.tipoBeneficio || "gratis";
  const base = Number(producto.precio) || 0;
  // los extras solo se cobran si la variante la eligió el cliente
  const extraUnit = fijoPorDueno(cupon)
    ? 0
    : extrasDeSeleccion(producto, selCanje(cupon));
  if (tipo === "cantidad") {
    const compra = Number(cupon.descuento?.compraUnidades) || 1;
    const paga = Number(cupon.descuento?.pagaUnidades) || compra;
    return {
      cantidad: compra,
      total: +(paga * base + extraUnit * compra).toFixed(2),
      tipo,
    };
  }
  return {
    cantidad: 1,
    total: +(Number(cupon.precioFinalEstimado ?? base) + extraUnit).toFixed(2),
    tipo,
  };
}

/* Un cupón de PRODUCTO → suma a una línea agrupada (mismo producto + opciones + beneficio) */
async function agregarProductoDeCupon(cupon) {
  const producto = productosPorId.get(cupon.productoId);
  if (!producto) {
    showToast("⚠️ El producto de este cupón ya no está disponible");
    return false;
  }
  const sel = selCanje(cupon);
  const { cantidad, total, tipo } = calcCanje(cupon, producto);
  const key = `cupon__${cupon.productoId}__${tipo}__${cartKeyFor(cupon.productoId, sel)}`;
  const ex = carrito.get(key);

  if (ex) {
    if (ex.cuponCodigos.includes(cupon.codigo)) return true;
    ex.cantidad += cantidad;
    ex.totalCanje += total;
    ex.precio = ex.totalCanje / ex.cantidad;
    ex.cuponCodigos.push(cupon.codigo);
  } else {
    carrito.set(key, {
      ...producto,
      precio: total / cantidad,
      totalCanje: total,
      cantidad,
      cartKey: key,
      seleccion: sel,
      cuponCodigo: cupon.codigo,
      cuponCodigos: [cupon.codigo],
      esCanje: true,
      variantesEnCarrito: !fijoPorDueno(cupon) && !!sel,
      canjeTipoBeneficio: tipo,
      canjeDetalle: cupon.descuento || null,
    });
  }
  cuponesProducto.set(cupon.codigo, cupon);
  return true;
}

function recalcularLineaCanje(key, codigos) {
  const it = carrito.get(key);
  if (!it) return;
  const prod = productosPorId.get(it.id) || it;
  let cant = 0,
    tot = 0;
  codigos.forEach((c) => {
    const r = calcCanje(cuponesProducto.get(c) || {}, prod);
    cant += r.cantidad;
    tot += r.total;
  });
  it.cuponCodigos = codigos;
  it.cuponCodigo = codigos[0];
  it.cantidad = cant;
  it.totalCanje = tot;
  it.precio = tot / cant;
}

/* quita códigos de una línea agrupada y recalcula (o la borra si queda vacía) */
function quitarCodigosDeLinea(key, codigos) {
  const it = carrito.get(key);
  if (!it) return;
  const resto = (it.cuponCodigos || []).filter((c) => !codigos.includes(c));
  codigos.forEach((c) => {
    cuponesProducto.delete(c);
    varianteCanje.delete(c);
  });
  if (!resto.length) {
    carrito.delete(key);
    return;
  }
  recalcularLineaCanje(key, resto);
}

function lineaDeCodigo(c) {
  for (const [k, it] of carrito)
    if (it.esCanje && (it.cuponCodigos || []).includes(c)) return k;
  return null;
}

/* Cambia las opciones de UN cupón: lo saca de su línea y lo re-agrupa con las nuevas */
function aplicarVarianteCanje(key, codigo, sel) {
  const it = carrito.get(key);
  const cupon = cuponesProducto.get(codigo);
  const p = it && productosPorId.get(it.id);
  if (!it || !cupon || !p) return false;
  const nueva = sel && Object.keys(sel).length ? sel : null;
  const sig = cartKeyFor(p.id, nueva);
  if (sig === cartKeyFor(p.id, selCanje(cupon))) return true; // sin cambios

  if (nueva) {
    const { stock, label } = getStockInfo(p, nueva);
    if (stock !== null) {
      const yaHay = [...carrito.values()]
        .filter((x) => x.id === p.id && cartKeyFor(x.id, x.seleccion) === sig)
        .reduce((s, x) => s + x.cantidad, 0);
      const { cantidad } = calcCanje(cupon, p);
      if (yaHay + cantidad > stock) {
        const det = label ? ` de "${label}"` : "";
        showToast(
          stock <= 0
            ? `Sin stock disponible${det}`
            : `Solo hay ${stock} disponible(s)${det}`,
        );
        return false;
      }
    }
  }
  const resto = (it.cuponCodigos || []).filter((c) => c !== codigo);
  if (resto.length) recalcularLineaCanje(key, resto);
  else carrito.delete(key);
  if (nueva) varianteCanje.set(codigo, nueva);
  else varianteCanje.delete(codigo);
  agregarProductoDeCupon(cupon);
  return true;
}

function quitarGrupoCanje(key) {
  const it = carrito.get(key);
  if (!it) return;
  quitarCodigosDeLinea(key, [...(it.cuponCodigos || [])]);
  syncMainListCard(it.id);
  updateCartUI();
  showToast("Canje removido");
}

function quitarTodosLosCanjes() {
  [...carrito.entries()].forEach(([k, it]) => {
    if (it.esCanje) {
      quitarCodigosDeLinea(k, [...(it.cuponCodigos || [])]);
      syncMainListCard(it.id);
    }
  });
  updateCartUI();
  showToast("Canjes removidos");
}

function quitarCupon(codigo) {
  if (codigo && cuponesProducto.has(codigo)) {
    for (const [k, it] of carrito) {
      if (it.esCanje && (it.cuponCodigos || []).includes(codigo)) {
        quitarCodigosDeLinea(k, [codigo]);
        syncMainListCard(it.id);
        break;
      }
    }
  } else if (estadoGlobal.cuponAplicado && (!codigo || estadoGlobal.cuponAplicado.codigo === codigo)) {
    estadoGlobal.cuponAplicado = null;
  } else {
    return;
  }
  updateCartUI();
  pintarDeliveryInfo();
  showToast("Cupón removido");
}

function todosLosCupones() {
  return [
    ...(estadoGlobal.cuponAplicado ? [estadoGlobal.cuponAplicado] : []),
    ...cuponesProductoActivos(),
  ];
}

function resumenCupon(c) {
  return {
    codigo: c.codigo,
    tipo: c.tipo,
    origen: c.origen || null,
    costoPuntos: c.costoPuntos ?? null,
    productoId: c.productoId || null,
    productoNombre: c.productoNombre || c.nombre || null,
    tipoBeneficio: c.tipoBeneficio || null,
    descuento: c.descuento || null,
    precioOriginal: c.precioOriginal ?? null,
    precioFinalEstimado: c.precioFinalEstimado ?? null,
    tipoDescuentoManual: c.tipoDescuentoManual || null,
    porcentajeManual: c.porcentajeManual ?? null,
    montoManual: c.montoManual ?? null,
    compraMinima: c.compraMinima ?? null,
    envioGratis: c.envioGratis === true,
  };
}

export { CANJES_VISIBLES, agregarProductoDeCupon, aplicarVarianteCanje, extrasDeSeleccion, lineaDeCodigo, puedeEditarOpciones, quitarCupon, quitarGrupoCanje, quitarTodosLosCanjes, todosLosCupones, varianteCanje };
