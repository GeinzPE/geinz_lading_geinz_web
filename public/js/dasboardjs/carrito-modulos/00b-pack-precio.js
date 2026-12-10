/* Precio por pack ("2 por S/ 1.50"). El pack vive en el producto (productosPorId).
   Aplica solo a líneas sin variantes, sin descuento, sin canje/promo/adicional. */
import { productosPorId } from "./01-config-de-enlaces.js";

export function packDeItem(it) {
  const p = productosPorId.get(it.id);
  const pk = p?.pack;
  if (!pk || !(pk.cantidad >= 2)) return null;
  if (it.precioOriginal || it.esAdicional || it.esCanje || it.esPromo) return null;
  if (it.seleccion || p.condiciones?.length) return null;
  return pk;
}

export function totalLinea(it, precio = it.precio, pack = packDeItem(it)) {
  const cant = Number(it.cantidad) || 0;
  const unit = Number(precio) || 0;
  if (!pack || cant < pack.cantidad) return +(cant * unit).toFixed(2);
  const packs = Math.floor(cant / pack.cantidad);
  return +(packs * pack.precio + (cant % pack.cantidad) * unit).toFixed(2);
}
