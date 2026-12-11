/* =========================================================
   GEINZ — libro_stock.js
   LIBRO DE MOVIMIENTOS DE STOCK (solo se escribe, nunca se edita ni se borra).
   Cada vez que el stock de un producto (o de una variante) cambia —venta, ingreso,
   ajuste a mano, anulación, producción, borrado— se agrega UNA fila aquí con:
   quién, cuándo, qué producto, stock antes, stock después y el motivo.

   Dónde vive:  Tiendas/…/tiendas/{tienda}/movimientos_stock/{id}
   Las reglas de Firestore (firestore.rules) impiden editar o borrar estas filas:
   cualquier documento con `libro: true` queda sellado, ni el administrador puede tocarlo.

   Regla de oro: el libro NUNCA debe impedir una venta. Fuera de una transacción,
   si escribir falla solo se avisa en consola.
========================================================= */
import { db, auth } from "../db/db.js";
import { tiendaSubCol } from "../rutas/rutas.js";
import {
  doc,
  writeBatch,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

export const COLECCION_LIBRO = "movimientos_stock";

/* ---------- fecha / hora de Lima ---------- */
const fechaLima = (t = Date.now()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
const horaLima = (t = Date.now()) =>
  new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", hour: "2-digit", minute: "2-digit", hour12: true }).format(t);

/* ---------- quién lo hizo ---------- */
/** Rol activo (trabajador o administrador) o, si entró directo, la cuenta propietaria. */
export function autorActual() {
  let r = null;
  try {
    const raw = sessionStorage.getItem("rolActivo") || localStorage.getItem("rolActivo_pwa");
    r = raw ? JSON.parse(raw) : null;
  } catch {
    r = null;
  }
  const u = auth?.currentUser || null;
  const base = { uid: u?.uid || null, email: u?.email || null };
  if (r?.nombre) {
    return { ...base, id: r.roleId || null, nombre: String(r.nombre).slice(0, 60), usuario: r.usuario || "", esAdmin: !!r.esAdmin };
  }
  return { ...base, id: null, nombre: u?.email ? `Propietario (${u.email})` : "Propietario", usuario: "", esAdmin: true };
}

/* ---------- construir filas ---------- */
const colLibro = (ctx) => tiendaSubCol(ctx.localidad, "tiendas", ctx.tiendaId, COLECCION_LIBRO);
const numOrNull = (v) => (typeof v === "number" && isFinite(v) ? v : null);

/**
 * ctx  = { localidad, tiendaId }
 * f    = { tipo, productoId, producto, categoriaId, categoria?, opcion?, antes, despues, motivo?, ref? }
 * tipo: venta | venta_mostrador | anulacion | edicion_venta | ajuste_manual | ingreso | ingreso_quitado |
 *       ingreso_editado | danado | porcion_menu | produccion | producto_creado | producto_eliminado | importacion
 */
export function armarFila(ctx, f) {
  const antes = numOrNull(f.antes);
  const despues = numOrNull(f.despues);
  const t = Date.now();
  return {
    libro: true, // sello: las reglas impiden editar o borrar cualquier documento con esta marca
    tipo: String(f.tipo || "ajuste_manual"),
    productoId: f.productoId || null,
    producto: String(f.producto || "Sin nombre").slice(0, 120),
    categoriaId: f.categoriaId || null,
    categoria: f.categoria ? String(f.categoria).slice(0, 80) : null,
    opcion: f.opcion ? String(f.opcion).slice(0, 120) : null, // variante: «Grupo · Opción»
    antes,
    despues,
    delta: antes !== null && despues !== null ? despues - antes : null,
    cantidad: numOrNull(f.cantidad), // para ingresos / dañados (monto del evento)
    motivo: f.motivo ? String(f.motivo).slice(0, 200) : null,
    ref: f.ref ? String(f.ref).slice(0, 80) : null, // p. ej. id del pedido
    por: autorActual(),
    fecha: fechaLima(t),
    hora: horaLima(t),
    creadoMs: t,
    creado: serverTimestamp(),
  };
}

/** Referencia nueva (id automático) para escribir dentro de una transacción o batch. */
export function refNueva(ctx) {
  return doc(colLibro(ctx));
}

/** Dentro de una transacción: agrega las filas junto con el cambio de stock (todo o nada). */
export function escribirEnTx(tx, ctx, filas) {
  (filas || []).forEach((f) => tx.set(refNueva(ctx), f));
}

/** Para escribir filas con la misma transacción que cambia el stock, a partir del antes y después del documento. */
export function filasPorDiferencia(ctx, antesData, despuesData, meta) {
  const filas = [];
  const base = {
    productoId: meta.productoId,
    categoriaId: meta.categoriaId,
    categoria: meta.categoria,
    producto: despuesData?.nombre || antesData?.nombre || meta.producto,
    tipo: meta.tipo,
    motivo: meta.motivo,
    ref: meta.ref,
  };
  if (typeof antesData?.stock === "number" || typeof despuesData?.stock === "number") {
    if (antesData?.stock !== despuesData?.stock)
      filas.push(armarFila(ctx, { ...base, antes: antesData?.stock, despues: despuesData?.stock }));
  }
  const mapa = (d) => {
    const m = new Map();
    (d?.condiciones || []).forEach((c) =>
      (c.opciones || []).forEach((o) => {
        if (typeof o.stock === "number") m.set(`${c.nombre} · ${o.nombre}`, o.stock);
      }),
    );
    return m;
  };
  const a = mapa(antesData);
  const b = mapa(despuesData);
  b.forEach((v, k) => {
    if (a.has(k) && a.get(k) !== v) filas.push(armarFila(ctx, { ...base, opcion: k, antes: a.get(k), despues: v }));
  });
  return filas;
}

/** Fuera de transacción: escribe varias filas de una vez. Nunca lanza: el libro no debe frenar la operación. */
export async function registrarFilas(ctx, filas) {
  const lista = (filas || []).filter(Boolean);
  if (!lista.length) return true;
  try {
    const batch = writeBatch(db);
    lista.forEach((f) => batch.set(refNueva(ctx), f));
    await batch.commit();
    return true;
  } catch (e) {
    console.error("[libro_stock] No se pudo guardar el movimiento:", e);
    return false;
  }
}

/** Para unirlo a un batch propio (misma escritura que cambia el stock). */
export function agregarABatch(batch, ctx, filas) {
  (filas || []).forEach((f) => batch.set(refNueva(ctx), f));
}

export const TIPOS_LIBRO = {
  venta: "Venta (pedido)",
  venta_mostrador: "Venta de mostrador",
  anulacion: "Anulación / devolución",
  edicion_venta: "Edición de venta",
  ajuste_manual: "Ajuste manual",
  ingreso: "Ingreso",
  ingreso_quitado: "Ingreso quitado",
  ingreso_editado: "Ingreso corregido",
  danado: "Dañado",
  danado_quitado: "Dañado quitado",
  danado_editado: "Dañado corregido",
  porcion_menu: "Porción de menú",
  produccion: "Producción",
  producto_creado: "Producto creado",
  producto_eliminado: "Producto eliminado",
  importacion: "Importación",
};
