import { entradasDeOpcion, fmtMoney } from "../nucleo/utilidades.js";

/* ══════ Helpers copiados del carrito (descuentos / ofertas) ══════ */
function parseFechaISOaMsLima(fechaISO, horaStr) {
  if (!fechaISO) return null;
  const [y, m, d] = fechaISO.split("-").map(Number);
  if (!y || !m || !d) return null;
  const [hh, mm] = (horaStr || "23:59").split(":").map(Number);
  return Date.UTC(y, m - 1, d, hh || 0, mm || 0, 0) + 5 * 3600 * 1000;
}
export function parseFechaHoraLimaOferta(fechaStr, horaStr) {
  const [d, m, y] = (fechaStr || "").split("/").map(Number);
  if (!d || !m || !y) return null;
  const [hh, mm] = (horaStr || "23:59").split(":").map(Number);
  return Date.UTC(y, m - 1, d, hh || 0, mm || 0, 0) + 5 * 3600 * 1000;
}
function obtenerDiaSemanaLima(fecha = new Date()) {
  const n = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Lima",
    weekday: "long",
  })
    .format(fecha)
    .toLowerCase();
  return (
    {
      sunday: "domingo",
      monday: "lunes",
      tuesday: "martes",
      wednesday: "miercoles",
      thursday: "jueves",
      friday: "viernes",
      saturday: "sabado",
    }[n] || null
  );
}
export function descuentoVigente(descuento, ahora = new Date()) {
  if (!descuento || !descuento.activo) return null;
  const porcentaje = Number(descuento.porcentaje) || 0;
  if (porcentaje <= 0) return null;
  if (descuento.modo === "dias_semana") {
    if (!(descuento.dias || []).includes(obtenerDiaSemanaLima(ahora)))
      return null;
    return { porcentaje, expiraEn: null };
  }
  if (descuento.modo === "duracion") {
    const exp = Number(descuento.expiraEn) || 0;
    if (!exp || ahora.getTime() >= exp) return null;
    return { porcentaje, expiraEn: exp };
  }
  if (descuento.modo === "fecha") {
    const fin = parseFechaISOaMsLima(
      descuento.fechaFin,
      descuento.horaFin || "23:59",
    );
    if (!fin || ahora.getTime() >= fin) return null;
    if (descuento.fechaInicio) {
      const ini = parseFechaISOaMsLima(descuento.fechaInicio, "00:00");
      if (ini && ahora.getTime() < ini) return null;
    }
    return { porcentaje, expiraEn: fin };
  }
  return null;
}
export function seleccionATexto(sel) {
  return Object.entries(sel || {})
    .map(([k, v]) => {
      const e = entradasDeOpcion(v).map(([n, c]) => (c > 1 ? `${n} x${c}` : n));
      return e.length ? `${k}: ${e.join(", ")}` : null;
    })
    .filter(Boolean)
    .join(" · ");
}
export function precioCardHtml(p) {
  const d = descuentoVigente(p.descuento);
  if (!d) return fmtMoney(p.precio);
  const nuevo = +(p.precio * (1 - d.porcentaje / 100)).toFixed(2);
  return `<span style="text-decoration:line-through;color:var(--ink-faint);font-size:11px;margin-right:6px;">${fmtMoney(p.precio)}</span><span style="color:#fb7185;">${fmtMoney(nuevo)}</span> <span style="font-size:10px;color:#fb7185;">-${d.porcentaje}%</span>`;
}
