import { estadoItemTag } from "../mesas/estado-visual.js";

/* ══════════════ Utilidades ══════════════ */
export function escapeHtml(str) {
  return String(str ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c],
  );
}

// Convierte el valor de una opción del pedido guardado en pares [nombreOpcion, cantidad].
// Soporta los 3 formatos que puede traer un pedido según cuándo se hizo:
//   - string viejo: "Helada"
//   - array (multi-select sin cantidad): ["Papas extras", "Doble carne"]
//   - objeto con cantidad: { "Papas extras": 2, "Doble carne": 1 }
export function entradasDeOpcion(v) {
  if (v && typeof v === "object" && !Array.isArray(v)) {
    return Object.entries(v).filter(([, c]) => (Number(c) || 0) > 0);
  }
  if (Array.isArray(v)) return v.map((n) => [n, 1]);
  return v ? [[v, 1]] : [];
}

// Arma las líneas de detalle (una por opción marcada) para un producto del pedido
export function opcionesDetalleLineas(it) {
  if (!it.opciones || !Object.keys(it.opciones).length) return [];
  const lineas = [];
  Object.entries(it.opciones).forEach(([condNombre, v]) => {
    entradasDeOpcion(v).forEach(([nombreOp, cant]) => {
      const cantTxt = cant > 1 ? ` x${cant}` : "";
      lineas.push(`${condNombre}: ${nombreOp}${cantTxt}`);
    });
  });
  return lineas;
}

// Versión en HTML lista para insertar, con cada línea en su propio <div>
export function opcionesDetalleHtmlLineas(it, color = "#a78bfa") {
  const tag = estadoItemTag(it);
  const lineas = opcionesDetalleLineas(it);
  if (!lineas.length) return tag;
  return (
    tag +
    lineas
      .map(
        (l) =>
          `<div class="dm-prod-cat" style="color:${color};">• ${escapeHtml(l)}</div>`,
      )
      .join("")
  );
}

export function fmtMoney(n) {
  return "S/ " + Number(n || 0).toFixed(2);
}
export function toDate(ts) {
  return ts && typeof ts.toDate === "function" ? ts.toDate() : null;
}

export function timeAgo(date) {
  if (!date) return "—";
  const diffMs = Date.now() - date.getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return "ahora mismo";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return `hace ${d} d`;
}

export function showToast(msg, danger) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.toggle("danger", !!danger);
  el.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove("show"), 2600);
}

/* Anima un valor monetario en un elemento de texto, sin saltos bruscos */
export function animateMoney(el, end) {
  if (!el) return;
  const start = parseFloat((el.textContent || "").replace(/[^\d.]/g, "")) || 0;
  if (Math.abs(end - start) < 0.005) {
    el.textContent = fmtMoney(end);
    return;
  }
  const duration = 420;
  const t0 = performance.now();
  function step(now) {
    const p = Math.min((now - t0) / duration, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = fmtMoney(start + (end - start) * eased);
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

/* Total de una línea con precio por pack ("2 por S/ 1.50").
   Packs completos al precio del pack + sobrantes al precio unitario.
   El pack solo aplica a productos sin variantes con costo extra. */
export function totalLinea(it) {
  const cant = Number(it.cantidad) || 0;
  const unit = Number(it.precio) || 0;
  const pk = it.pack;
  const base = pk && !it.condiciones?.length && !it.precioOriginal;
  if (!base || !(pk.cantidad >= 2) || !(pk.precio >= 0) || cant < pk.cantidad)
    return +(cant * unit).toFixed(2);
  const packs = Math.floor(cant / pk.cantidad);
  return +(packs * pk.precio + (cant % pk.cantidad) * unit).toFixed(2);
}
