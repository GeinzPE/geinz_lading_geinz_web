import { APP } from "../nucleo/estado.js";

export function getDateFilterRange() {
  const off = -5 * 60 * 60 * 1000; // Lima UTC-5
  const l = new Date(Date.now() + off);
  const y = l.getUTCFullYear(),
    m = l.getUTCMonth(),
    d = l.getUTCDate();
  const ini = (yy, mm, dd) => new Date(Date.UTC(yy, mm, dd, 0, 0, 0) - off);
  const fin = (yy, mm, dd) =>
    new Date(Date.UTC(yy, mm, dd, 23, 59, 59, 999) - off);
  const parse = (s) => s.split("-").map(Number); // "YYYY-MM-DD"

  if (APP.dateFilter.type === "ayer")
    return [ini(y, m, d - 1), fin(y, m, d - 1)];
  if (APP.dateFilter.type === "anteayer")
    return [ini(y, m, d - 2), fin(y, m, d - 2)];
  if (APP.dateFilter.type === "ultimos") {
    const n = Math.max(1, APP.dateFilter.dias || 1);
    return [ini(y, m, d - (n - 1)), fin(y, m, d)];
  }
  if (
    APP.dateFilter.type === "rango" &&
    APP.dateFilter.desde &&
    APP.dateFilter.hasta
  ) {
    const [y1, m1, d1] = parse(APP.dateFilter.desde);
    const [y2, m2, d2] = parse(APP.dateFilter.hasta);
    return [ini(y1, m1 - 1, d1), fin(y2, m2 - 1, d2)];
  }
  if (APP.dateFilter.type === "custom" && APP.dateFilter.day) {
    const [yy, mm, dd] = parse(APP.dateFilter.day);
    return [ini(yy, mm - 1, dd), fin(yy, mm - 1, dd)];
  }
  return [ini(y, m, d), fin(y, m, d)];
}

export function labelDateFilter() {
  const corto = (s) => {
    const [, mm, dd] = s.split("-");
    return `${dd}/${mm}`;
  };
  if (APP.dateFilter.type === "ayer") return "Ayer";
  if (APP.dateFilter.type === "anteayer") return "Anteayer";
  if (APP.dateFilter.type === "ultimos") return `${APP.dateFilter.dias} días`;
  if (APP.dateFilter.type === "rango")
    return `${corto(APP.dateFilter.desde)} – ${corto(APP.dateFilter.hasta)}`;
  if (APP.dateFilter.type === "custom" && APP.dateFilter.day)
    return corto(APP.dateFilter.day);
  return "Hoy";
}
