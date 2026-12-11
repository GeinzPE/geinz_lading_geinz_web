// Planes de la carta digital. Si guardas otros planes desde tu dashboard (/carta/control),
// la página principal y el panel usan esos; si no, usan estos.
export const WHATSAPP_GEINZ = "51958120920";
export const waGeinz = (texto) => `https://wa.me/${WHATSAPP_GEINZ}?text=${encodeURIComponent(texto)}`;

export const DIAS_PRUEBA = 15;

export const PLANES_BASE = {
  basico: { nombre: "Básico", precio: 29.9, meses: 1, productos: 40, activo: true, destacado: false, orden: 1,
    detalle: "Para empezar a vender por WhatsApp" },
  negocio: { nombre: "Negocio", precio: 39.9, meses: 1, productos: 120, activo: true, destacado: true, orden: 2,
    detalle: "Para restaurantes con carta completa" },
  pro: { nombre: "Pro", precio: 59.9, meses: 1, productos: 300, activo: true, destacado: false, orden: 3,
    detalle: "Para cartas grandes o con muchas variantes" },
};

// Lo que tienen todos los planes (solo cosas que la carta ya hace).
export const INCLUYE = [
  "Tu enlace propio y código QR",
  "Pedidos ordenados directo a tu WhatsApp",
  "Fotos, tamaños, extras y cremas con su precio",
  "Delivery, recojo o pedido en mesa",
  "Tus colores y tu logo",
  "Cambias precios y agotados al instante",
];

// Une los planes guardados con los de base. Solo usa los guardados si ya traen límite de productos.
export function planesVigentes(guardados) {
  const g = guardados && typeof guardados === "object" ? guardados : {};
  const usables = Object.entries(g).filter(([, p]) => p && Number(p.productos) > 0);
  const fuente = usables.length ? Object.fromEntries(usables) : PLANES_BASE;
  return Object.entries(fuente)
    .map(([id, p]) => ({ id, ...p }))
    .filter((p) => p.activo !== false)
    .sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99) || a.precio - b.precio);
}

// Cuántos productos puede tener una carta según su licencia. La prueba deja usar el plan más grande.
export function limiteProductos(licencia, planes, maximo) {
  if (!licencia || licencia.plan === "prueba" || licencia.plan === "demo") return maximo;
  const p = planes.find((x) => x.id === licencia.plan);
  return p ? Math.min(Number(p.productos) || maximo, maximo) : maximo;
}

export const soles = (n) => "S/ " + Number(n || 0).toFixed(2);
